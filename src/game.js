// Battle simulation + pixel renderer. World units are native sprite pixels; z = device px per native px (integer).
import { A, spr, disc, ring } from './assets.js';
import { LEVELS, ENEMY, enemySprite, BANDS, ELEM_COL, UI } from './data.js';
import { S, treeMods, towerStage, cardMeta, addCard, save, elementCounts } from './state.js';
import { cardStats, resonance, slotCards, countsOf, rollCard } from './stats.js';
import { SOCKETS, txt, twidth, sheet, sfx } from './ui.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const WAVES = 8, WAVE_LEN = 7.5, TOWER_R = 40;

export class Game {
  constructor(canvas, hooks) {
    this.cv = canvas; this.ctx = canvas.getContext('2d'); this.hooks = hooks; this.mode = 'idle'; this.paused = false; this.speed = 1;
    this.ptr = { x: 0, y: 0, has: false, touch: false }; this.lastTap = { t: 0, x: 0, y: 0 }; this.t = 0; this.fx = []; this.idleT = 0;
    this.resize(); this.bindInput(); this.lv = LEVELS[0]; this.reset();
  }
  // ---------- layout ----------
  resize() {
    const cv = this.cv; const dpr = window.devicePixelRatio || 1; const cw = cv.clientWidth, ch = cv.clientHeight;
    this.dpr = dpr; this.k = Math.max(1, Math.round(dpr)); cv.width = Math.max(1, Math.floor(cw * dpr)); cv.height = Math.max(1, Math.floor(ch * dpr));
    this.zc = (cw / 3 >= 230 && ch / 3 >= 180) ? 3 : 2; this.z = this.zc * this.k; const z = this.z;
    this.W = Math.floor(cv.width / z); this.H = Math.floor(cv.height / z);
    this.cssToNat = (cv.width / cw) / z; const f = this.hooks.freeRect ? this.hooks.freeRect() : { l: 0, t: 0, r: cw, b: ch };
    const ox = this.cx, oy = this.cy; this.free = f; this.cx = Math.round((f.l + f.r) / 2 * this.cssToNat); this.cy = Math.round((f.t + f.b) / 2 * this.cssToNat);
    if (ox != null && this.enemies) { const dx = this.cx - ox, dy = this.cy - oy; for (const L of [this.enemies, this.proj, this.candles, this.zones, this.rings, this.wards, this.pillars, this.drops, this.floaters, this.strikeFx]) for (const o of L) { o.x += dx; o.y += dy; } }
    this.bg = null; this.ctx.imageSmoothingEnabled = false;
  }
  buildBg() {
    const z = this.z; const c = document.createElement('canvas'); c.width = this.W * z; c.height = this.H * z; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    x.fillStyle = '#120b0e'; x.fillRect(0, 0, c.width, c.height);
    const props = ['rune_tiles_1', 'rune_tiles_2', 'rune_tiles_3', 'rubble_1', 'rubble_2', 'rubble_3', 'floor_spikes_1'];
    let seed = 7 + this.lv.id * 131; const r = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let gy = 0; gy < Math.ceil(this.H / 16); gy++) for (let gx = 0; gx < Math.ceil(this.W / 16); gx++) {
      x.fillStyle = (gx + gy) % 2 ? '#140d10' : '#160e12'; x.fillRect(gx * 16 * z, gy * 16 * z, 16 * z, 16 * z);
      const v = r(); if (v < 0.16) { x.globalAlpha = 0.55; spr(x, props[Math.floor(r() * props.length)], 0, gx * 16, gy * 16, z); x.globalAlpha = 1; }
    }
    this.bg = c;
  }
  // ---------- run lifecycle ----------
  reset() {
    Object.assign(this, { enemies: [], proj: [], coinsRun: 0, drops: [], kills: 0, wave: 0, waveT: 0, spawnLeft: 0, spawnT: 0, boss: null, bossSpawned: false, floaters: [], zones: [], rings: [], wards: [], pillars: [], candles: [], cdT: 0, cdMax: 1.3, burstCd: 0, flash: 0, towerFlash: 0, shield: 0, shieldT: 0, pulseT: 0, boltT: 0, healAcc: 0, elapsed: 0, result: null, burstFx: 0, strikeFx: [] });
    this.sol = []; this.dim = 0;
  }
  loadout() {
    const tm = treeMods(); const cards = slotCards(); const res = resonance(countsOf(cards), tm.resPow);
    const supportBuff = cards.reduce((a, c) => a + (c && cardMeta(c.id).type === 'support' ? cardStats(c.id).buff : 0), 0);
    this.tm = tm; this.res = res; this.sol = [];
    cards.forEach((c, i) => {
      if (!c) return; const m = cardMeta(c.id); const st = cardStats(c.id);
      this.sol.push({ i, id: c.id, m, st, cd: rnd(0, 0.8), dmg: st.dmg * tm.soldierDmg * (1 + supportBuff) * res.sdmg * res.allDmg * tm.dmg, rate: st.rate * tm.soldierSpd, kick: 0 });
    });
    this.maxHp = Math.round(420 * tm.towerHp * res.hpMul); this.hp = this.maxHp; this.regen = res.regen + tm.regen;
    this.stageMul = [1, 1.3, 1.7, 2.2][towerStage() - 1];
  }
  startRun(levelId) {
    this.lv = LEVELS[levelId - 1]; this.reset(); this.loadout(); this.mode = 'run'; this.bg = null;
    this.waveT = 2; this.spawnLeft = 0; this.wave = 0; this.cdMax = 1.3 * this.tm.cdMul / this.res.cdSpd;
    if (this.lv.id === 1) { for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * 2.0944; this.candles.push({ x: this.cx + Math.cos(a) * 78, y: this.cy + Math.sin(a) * 62, lvl: 5, relight: 0, sprite: 'candles_' + (i + 1) }); } }
    this.hooks.onState && this.hooks.onState('run');
  }
  stop() { this.mode = 'idle'; this.reset(); this.loadout(); this.hooks.onState && this.hooks.onState('idle'); }
  // ---------- input ----------
  bindInput() {
    const cv = this.cv; const toNat = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * this.cssToNat * (cv.width / cv.clientWidth) / (cv.width / cv.clientWidth), y: (e.clientY - r.top) * this.cssToNat }; };
    const setP = (e) => { const p = toNat(e); const touch = e.pointerType === 'touch' || e.pointerType === 'pen'; this.ptr.x = p.x; this.ptr.y = p.y - (touch ? 36 * this.cssToNat : 0); this.ptr.has = true; this.ptr.touch = touch; };
    cv.addEventListener('pointerdown', (e) => {
      e.preventDefault(); cv.setPointerCapture(e.pointerId); setP(e);
      if (e.button === 2) { this.burst(); return; }
      if (e.pointerType === 'touch') { const n = performance.now(); const lt = this.lastTap; if (n - lt.t <= 320 && Math.hypot(e.clientX - lt.x, e.clientY - lt.y) <= 28) { this.burst(); lt.t = 0; } else { lt.t = n; lt.x = e.clientX; lt.y = e.clientY; } }
    });
    cv.addEventListener('pointermove', (e) => { setP(e); });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => { if (e.code === 'Space' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); this.burst(); } });
  }
  burst() {
    if (this.mode !== 'run' || this.paused) return; if (!this.tm.burst) { this.hooks.toast && this.hooks.toast('BURST LOCKED: UNLOCK DOUBLE-TAP BURST IN SKILLS'); return; }
    if (this.burstCd > 0) return; const p = this.ptr; if (!p.has) return;
    this.burstCd = 9 * this.tm.burstCd; this.burstFx = 0.45; this.burstAt = { x: p.x, y: p.y }; sfx('burst');
    const R = 56 * this.tm.circleRad * this.tm.burstRad; const dmg = 70 * this.tm.circleDmg * this.tm.burstDmg * this.tm.dmg;
    this.areaHit(p.x, p.y, R, dmg, true);
  }
  // ---------- spawning ----------
  pickType(w) {
    const t = [['small', 40], ['fast', w >= 1 ? 20 : 0], ['tanky', w >= 2 ? 15 : 0], ['longrange', w >= 2 ? 15 : 0], ['gold', w >= 1 ? 8 : 0]];
    let x = Math.random() * t.reduce((a, b) => a + b[1], 0); for (const [n, wt] of t) { if ((x -= wt) <= 0) return n; } return 'small';
  }
  spawnPos() {
    const a = Math.random() * Math.PI * 2; const dx = Math.cos(a), dy = Math.sin(a); const m = 14;
    const tx = dx > 0 ? (this.W + m - this.cx) / dx : dx < 0 ? (-m - this.cx) / dx : 1e9; const ty = dy > 0 ? (this.H + m - this.cy) / dy : dy < 0 ? (-m - this.cy) / dy : 1e9;
    const t = Math.min(tx, ty); return { x: this.cx + dx * t, y: this.cy + dy * t, a };
  }
  spawn(type, extra = {}) {
    const d = ENEMY[type]; const lv = this.lv; const p = extra.pos || this.spawnPos(); const sc = 1 + 0.2 * this.wave;
    const e = { type, d, sprite: extra.sprite || enemySprite(lv, type), x: p.x, y: p.y, hp: d.hp * lv.hpMul * sc, spd: d.spd * rnd(0.9, 1.1), t: Math.random(), cdA: rnd(0, 1), flash: 0, burn: 0, slowT: 0, size: d.size, tint: extra.tint || 0, mechT: rnd(1, 3) };
    e.max = e.hp; this.enemies.push(e); return e;
  }
  spawnBoss() {
    const lv = this.lv; const p = this.spawnPos(); this.bossSpawned = true;
    const b = { boss: true, type: 'boss', sprite: lv.boss, x: p.x, y: p.y, hp: lv.bossHp * (1 + 0.1 * 0), max: lv.bossHp, spd: 11, size: 32, t: 0, flash: 0, burn: 0, slowT: 0, castT: 3, phase: 'walk', phT: 0, d: { dmg: 12, coin: 60 }, shielded: false, reraised: false };
    this.enemies.push(b); this.boss = b; sfx('boss'); this.hooks.toast && this.hooks.toast(lv.bossName + ' APPROACHES');
    if (lv.id === 3) this.raisePillars(b);
  }
  raisePillars(b) {
    this.pillars = []; for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; this.pillars.push({ x: b.x + Math.cos(a) * 34, y: b.y + Math.sin(a) * 34, a, hp: 120, max: 120, sprite: 'obelisks_' + (1 + (i % 3)), flash: 0 }); }
    b.shielded = true;
  }
  // ---------- damage ----------
  hurtTower(d) {
    d *= this.lv.dmgMul * this.res.taken * this.tm.taken; if (this.shield > 0) { const a = Math.min(this.shield, d); this.shield -= a; d -= a; }
    if (d <= 0) return; this.hp -= d; this.towerFlash = 0.12; if (this.hp <= 0 && this.mode === 'run') this.end(false);
  }
  dealDamage(e, amt, o = {}) {
    if (e.dead) return; if (e.boss && e.shielded) { this.floaters.push({ x: e.x, y: e.y - 14, t: 0.6, s: 'WARDED', c: '#78b8e8' }); return; }
    let crit = false; const cc = (this.tm.crit + this.res.crit); if (!o.noCrit && Math.random() < cc) { amt *= this.res.critDmg; crit = true; }
    if (e.boss || e.type === 'tanky') amt *= this.tm.elite;
    e.hp -= amt; e.flash = 0.08;
    if (o.burn && this.res.burn && !e.boss) e.burn = 3;
    if (this.res.execute && !e.boss && e.hp > 0 && e.hp < e.max * 0.15) e.hp = 0;
    if (amt >= 4 && (crit || o.cursor)) this.floaters.push({ x: e.x + rnd(-4, 4), y: e.y - e.size / 2 - 2, t: 0.55, s: String(Math.round(amt)), c: crit ? UI.gold : '#f2eadc' });
    if (this.res.steal && o.soldier) this.hp = Math.min(this.maxHp, this.hp + amt * this.res.steal);
    if (e.hp <= 0) this.kill(e);
  }
  kill(e) {
    if (e.dead) return; e.dead = true; this.kills++; const tm = this.tm; const lv = this.lv;
    if (this.res.spread && e.burn > 0) this.enemies.forEach((o) => { if (!o.dead && !o.boss && dist(o, e) < 26) o.burn = 3; });
    if (e.boss) { this.pillars = []; this.bossDead(e); return; }
    const chance = Math.min(1, 0.55 * tm.coinChance) + (e.type === 'gold' ? 1 : 0);
    if (Math.random() < chance) {
      let amt = Math.ceil(e.d.coin * lv.coinMul * tm.coinAmt * (e.type === 'gold' ? tm.goldBonus : 1)); this.coinsRun += amt; S.coins += amt; sfx('coin');
      this.drops.push({ x: e.x, y: e.y, t: 0.7, v: amt });
    }
    if (Math.random() < 0.014 * tm.dropChance) this.dropCard(e.x, e.y);
  }
  dropCard(x, y) {
    const id = rollCard(this.tm.rarityLuck); const c = addCard(id); (this.result_drops = this.result_drops || []).push(id);
    this.floaters.push({ x, y: y - 10, t: 1.3, s: 'NEW CARD', c: ELEM_COL[cardMeta(id).element] }); this.hooks.toast && this.hooks.toast('DROP: ' + id.replace(/_/g, ' ').toUpperCase()); return c;
  }
  bossDead(e) {
    const i = this.lv.id - 1; const first = !S.bossDown[i];
    let amt = Math.ceil(300 * this.lv.coinMul * this.tm.bossCoin * this.tm.coinAmt); this.coinsRun += amt; S.coins += amt;
    for (let n = 0; n < 3; n++) this.dropCard(e.x + n * 6, e.y);
    if (first) { S.bossDown[i] = true; S.crowns++; S.unlocked = Math.max(S.unlocked, Math.min(3, this.lv.id + 1)); }
    this.end(true, first);
  }
  end(win, first) {
    if (this.mode !== 'run') return; this.mode = win ? 'win' : 'lose'; sfx(win ? 'win' : 'lose');
    const prevBest = (S.best && S.best[this.lv.id]) || 0; const wv = win ? WAVES + 1 : Math.min(this.wave, WAVES); S.best = S.best || {}; if (wv > prevBest) S.best[this.lv.id] = wv;
    this.result = { newBest: wv > prevBest, best: S.best[this.lv.id], win, first: !!first, coins: this.coinsRun, kills: this.kills, level: this.lv.id, drops: this.result_drops || [], time: this.elapsed };
    this.result_drops = []; save(); this.hooks.onEnd && this.hooks.onEnd(this.result);
  }
  areaHit(x, y, R, dmg, isBurst) {
    this.strikeFx.push({ x, y, R, t: isBurst ? 0.4 : 0.18, burst: !!isBurst });
    for (const e of this.enemies) if (!e.dead && Math.hypot(e.x - x, e.y - y) <= R + e.size / 3) this.dealDamage(e, dmg, { cursor: true, burn: false });
    for (const p of this.pillars) if (Math.hypot(p.x - x, p.y - y) <= R + 8) { p.hp -= dmg * 0.6; p.flash = 0.1; }
    for (const w of this.wards) if (Math.hypot(w.x - x, w.y - y) <= R + 6) { w.hp -= dmg * 0.7; w.flash = 0.1; }
    if (this.pillars.length) { const before = this.pillars.length; this.pillars = this.pillars.filter((p) => p.hp > 0); if (before !== this.pillars.length) sfx('strike'); if (!this.pillars.length && this.boss) { this.boss.shielded = false; this.floaters.push({ x: this.boss.x, y: this.boss.y - 22, t: 1, s: 'SHIELD DOWN', c: UI.gold }); } }
    this.wards = this.wards.filter((w) => w.hp > 0);
  }
  // ---------- simulation ----------
  update(rdt) {
    if (this.paused) return; const dt = Math.min(rdt, 0.05) * this.speed; this.t += dt; this.idleT += dt;
    for (const f of this.floaters) { f.t -= dt; f.y -= 8 * dt; } this.floaters = this.floaters.filter((f) => f.t > 0);
    for (const d of this.drops) d.t -= dt; this.drops = this.drops.filter((d) => d.t > 0);
    for (const f of this.strikeFx) f.t -= dt; this.strikeFx = this.strikeFx.filter((f) => f.t > 0);
    this.towerFlash = Math.max(0, this.towerFlash - dt); this.burstFx = Math.max(0, this.burstFx - dt);
    if (this.mode !== 'run') return; this.elapsed += dt; const lv = this.lv, tm = this.tm, res = this.res; const C = { x: this.cx, y: this.cy };
    // regen / shield / pulse
    this.hp = Math.min(this.maxHp, this.hp + this.regen * dt);
    if (res.shield) { this.shieldT += dt; if (this.shieldT >= 8) { this.shieldT = 0; this.shield = res.shield; } }
    if (res.pulse) { this.pulseT += dt; if (this.pulseT >= 6) { this.pulseT = 0; this.rings.push({ x: C.x, y: C.y, r: 6, max: 84, kind: 'pulse', hit: false }); this.enemies.forEach((e) => { if (!e.dead && dist(e, C) < 84) this.dealDamage(e, res.pulse * tm.dmg, { noCrit: true }); }); } }
    // waves
    if (!this.bossSpawned) {
      this.waveT -= dt;
      if (this.spawnLeft > 0) { this.spawnT -= dt; if (this.spawnT <= 0) { this.spawn(this.pickType(this.wave - 1)); this.spawnLeft--; this.spawnT = WAVE_LEN * 0.8 / Math.max(1, 5 + 2 * (this.wave - 1)); } }
      if (this.waveT <= 0) {
        if (this.wave >= WAVES) { this.spawnBoss(); }
        else { this.wave++; this.waveT = WAVE_LEN; this.spawnLeft = 5 + 2 * (this.wave - 1); this.spawnT = 0; if (this.wave >= 2) this.spawn('mechanic'); if (this.wave === 5 && lv.id !== 1) this.spawn('mechanic'); }
      }
    } else if (this.boss && !this.boss.dead) { this.spawnT -= dt; if (this.spawnT <= 0) { this.spawn(this.pickType(3)); this.spawnT = 2.6; } }
    // candles (L1)
    if (lv.id === 1) { for (const c of this.candles) { if (c.lvl < 5) { c.relight += dt; if (c.relight > 14) { c.relight = 0; c.lvl++; } } } this.dim = this.boss && !this.boss.dead && this.bossDim ? Math.min(0.8, this.dim + dt * 0.5) : Math.max(0, this.dim - dt * 0.4); }
    // zones / rings
    for (const z of this.zones) z.t -= dt; this.zones = this.zones.filter((z) => z.t > 0);
    for (const r of this.rings) { r.r += (r.kind === 'frost' ? 38 : 70) * dt; } this.rings = this.rings.filter((r) => r.r < r.max);
    // cursor cooldown
    let rate = 1; const P = this.ptr;
    if (P.has) { for (const z of this.zones) if (Math.hypot(P.x - z.x, P.y - z.y) < z.r) rate = Math.min(rate, 0.4); for (const r of this.rings) if (r.kind === 'frost' && Math.abs(Math.hypot(P.x - r.x, P.y - r.y) - r.r) < 7) rate = 0; }
    this.cdRate = rate; this.cdT = Math.max(0, this.cdT - dt * rate); this.burstCd = Math.max(0, this.burstCd - dt);
    if (this.cdT <= 0 && P.has) {
      const R = 28 * tm.circleRad; const hit = this.enemies.some((e) => !e.dead && Math.hypot(e.x - P.x, e.y - P.y) <= R + e.size / 3) || this.pillars.some((p) => Math.hypot(p.x - P.x, p.y - P.y) <= R + 8) || this.wards.some((w) => Math.hypot(w.x - P.x, w.y - P.y) <= R + 6);
      if (hit) { let d = 22 * tm.circleDmg * tm.dmg; if (lv.id === 1 && this.candles.some((c) => c.lvl > 0 && Math.hypot(P.x - c.x, P.y - c.y) < this.candleR(c))) d *= 1.35; this.areaHit(P.x, P.y, R, d, false); this.cdT = this.cdMax; sfx('strike'); }
    }
    // tower bolt
    this.boltT -= dt; if (this.boltT <= 0) { const t = this.nearest(C, 120); if (t) { this.proj.push({ x: C.x, y: C.y - 10, tg: t, spd: 190, dmg: 11 * tm.towerDmg * this.stageMul * tm.dmg * res.allDmg, col: '#f8e4a8', from: 'tower' }); } this.boltT = 1.8; }
    // soldiers
    const T0 = { x: C.x - 48, y: C.y - 48 };
    for (const s of this.sol) {
      s.kick = Math.max(0, s.kick - dt); s.cd -= dt; const sx = T0.x + SOCKETS[s.i][0] + 12, sy = T0.y + SOCKETS[s.i][1] + 12;
      if (s.m.type === 'healer') { if (s.cd <= 0) { this.hp = Math.min(this.maxHp, this.hp + s.st.heal * s.rate * (1 + 0)); s.cd = 1; s.kick = 0.15; } continue; }
      if (s.cd > 0) continue; const tg = this.nearest({ x: sx, y: sy }, s.st.range + 8); if (!tg) { s.cd = 0.15; continue; }
      s.cd = 1 / s.rate; s.kick = 0.12; const col = ELEM_COL[s.m.element];
      if (s.m.type === 'melee') { this.dealDamage(tg, s.dmg, { soldier: true, burn: true }); this.enemies.forEach((e) => { if (e !== tg && !e.dead && dist(e, tg) < 12) this.dealDamage(e, s.dmg * 0.4, { soldier: true, burn: true, noCrit: true }); }); this.fxSlash(tg.x, tg.y, col); }
      else this.proj.push({ x: sx, y: sy, tg, spd: 170, dmg: s.dmg, col, from: 'sol', burn: true });
    }
    // projectiles
    for (const p of this.proj) {
      if (!p.tg || p.tg.dead) { const n = this.nearest(p, 140); if (!n) { p.dead = true; continue; } p.tg = n; }
      const dx = p.tg.x - p.x, dy = p.tg.y - p.y; const d = Math.hypot(dx, dy) || 1; const st = p.spd * dt; p.x += dx / d * Math.min(st, d); p.y += dy / d * Math.min(st, d);
      if (lv.id === 3 && p.from === 'sol') for (const w of this.wards) if (Math.hypot(p.x - w.x, p.y - w.y) < w.r) { p.dead = true; w.hp -= p.dmg * 0.5; w.flash = 0.08; }
      if (!p.dead && d <= st + p.tg.size / 3) { p.dead = true; this.dealDamage(p.tg, p.dmg, { soldier: p.from === 'sol', burn: p.burn }); }
    }
    this.proj = this.proj.filter((p) => !p.dead); this.wards = this.wards.filter((w) => w.hp > 0);
    // enemies
    for (const e of this.enemies) {
      if (e.dead) continue; e.t += dt; e.flash = Math.max(0, e.flash - dt);
      if (e.burn > 0) { e.burn -= dt; this.dealDamage(e, (3 + this.wave * 0.5) * dt * 2, { noCrit: true }); if (e.dead) continue; }
      let spd = e.spd; const dT = dist(e, C); if (res.root < 1 && dT < 70) spd *= res.root;
      if (e.boss) { this.bossAI(e, dt, dT); continue; }
      if (e.type === 'mechanic') { this.mechAI(e, dt, dT, spd); continue; }
      const range = e.d.range || TOWER_R - 2; let tx = C.x, ty = C.y;
      if (dT > range) { e.x += (tx - e.x) / dT * spd * dt; e.y += (ty - e.y) / dT * spd * dt; }
      else { e.cdA -= dt; if (e.cdA <= 0) { e.cdA = e.d.range ? 1.6 : 1; this.hurtTower(e.d.dmg * (1 + 0.06 * this.wave)); if (e.d.range) this.fxSlash(C.x + rnd(-10, 10), C.y + rnd(-10, 10), '#e05a64'); } }
    }
    this.enemies = this.enemies.filter((e) => !e.dead);
    if (this.mode === 'run' && this.bossSpawned && !this.enemies.some((e) => e.boss)) { /* handled in kill */ }
  }
  candleR(c) { return c.lvl <= 0 ? 0 : 12 + c.lvl * 9; }
  mechAI(e, dt, dT, spd) {
    const lv = this.lv, C = { x: this.cx, y: this.cy };
    if (lv.id === 1) { // candle snuffer: hunts lit candles
      const tgt = this.candles.filter((c) => c.lvl > 0).sort((a, b) => dist(a, e) - dist(b, e))[0];
      if (tgt) { const d = dist(tgt, e); if (d > 5) { e.x += (tgt.x - e.x) / d * spd * dt; e.y += (tgt.y - e.y) / d * spd * dt; } else { e.mechT -= dt; if (e.mechT <= 0) { tgt.lvl = Math.max(0, tgt.lvl - 1); tgt.relight = 0; e.mechT = 1.4; this.floaters.push({ x: tgt.x, y: tgt.y - 14, t: 0.7, s: 'SNUFFED', c: '#b5a69e' }); } } return; }
    } else if (lv.id === 2) { // frost bell: leaves quantized frost zones
      e.mechT -= dt; if (e.mechT <= 0) { e.mechT = 4; this.zones.push({ x: e.x, y: e.y, r: 24, t: 8 }); }
    } else { // mason golem: plants ward then keeps walking
      e.mechT -= dt; if (e.mechT <= 0 && dT < 140) { e.mechT = 6; this.wards.push({ x: e.x + (C.x - e.x) * 0.15, y: e.y + (C.y - e.y) * 0.15, hp: 60, r: 11, sprite: 'barricades_' + (1 + Math.floor(Math.random() * 3)), flash: 0 }); e.pause = 1.1; }
      if (e.pause > 0) { e.pause -= dt; return; }
    }
    const range = TOWER_R - 2; if (dT > range) { e.x += (C.x - e.x) / dT * spd * dt; e.y += (C.y - e.y) / dT * spd * dt; } else { e.cdA -= dt; if (e.cdA <= 0) { e.cdA = 1; this.hurtTower(e.d.dmg); } }
  }
  bossAI(b, dt, dT) {
    const lv = this.lv, C = { x: this.cx, y: this.cy }; b.t += dt;
    if (dT > 62) { b.x += (C.x - b.x) / dT * b.spd * dt; b.y += (C.y - b.y) / dT * b.spd * dt; }
    else { b.cdA = (b.cdA ?? 1) - dt; if (b.cdA <= 0) { b.cdA = 1.2; this.hurtTower(b.d.dmg); } }
    if (lv.id === 3 && b.shielded) this.pillars.forEach((p, i) => { const a = p.a + b.t * 0.0; p.x = b.x + Math.cos(a) * 34; p.y = b.y + Math.sin(a) * 34; });
    if (lv.id === 3 && !b.reraised && b.hp < b.max * 0.5 && !b.shielded) { b.reraised = true; this.raisePillars(b); this.hooks.toast && this.hooks.toast('PILLARS RISE AGAIN'); }
    b.phT += dt;
    if (b.phase === 'walk') { b.castT -= dt; if (b.castT <= 0) { b.phase = 'tele'; b.phT = 0; } }
    else if (b.phase === 'tele') { if (b.phT >= 1.1) { b.phase = 'cast'; b.phT = 0; this.bossCast(b); } }
    else if (b.phase === 'cast') { if (b.phT >= 0.45) { b.phase = 'walk'; b.castT = 5; } }
  }
  bossCast(b) {
    const lv = this.lv; this.hurtTower(10); sfx('boss');
    if (lv.id === 1) { this.bossDim = true; for (let i = 0; i < 4; i++) this.spawn('fast', { pos: { x: b.x + rnd(-14, 14), y: b.y + rnd(-14, 14) }, sprite: 'l1_fast' }); this.candles.forEach((c, i) => { if (i > 1) c.lvl = 0; else c.lvl = Math.max(2, Math.min(c.lvl, 3)); c.relight = -9999; }); this.candles.forEach((c) => { if (c.lvl > 0) c.lvl = Math.max(1, c.lvl - 1); }); }
    if (lv.id === 2) this.rings.push({ x: b.x, y: b.y, r: 10, max: 110, kind: 'frost' });
    if (lv.id === 3) { this.rings.push({ x: b.x, y: b.y, r: 10, max: 70, kind: 'pulse' }); if (!b.shielded && !this.pillars.length) { /* vulnerable window */ } }
  }
  nearest(p, range) { let best = null, bd = range; for (const e of this.enemies) { if (e.dead) continue; const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < bd) { bd = d; best = e; } } return best; }
  fxSlash(x, y, col) { this.strikeFx.push({ x, y, R: 5, t: 0.12, col, small: true }); }
  // ---------- render ----------
  glow(cx, cy, R, alpha, z) {
    const c = this.ctx; c.globalAlpha = alpha;
    for (let i = 0; i < 6; i++) disc(c, cx, cy, Math.round(R * (1 - i * 0.15)), z, BANDS[5 - i]);
    c.globalAlpha = 1; c.globalAlpha = Math.min(1, alpha * 2.5); ring(c, cx, cy, R, z, BANDS[0], 1); c.globalAlpha = 1;
  }
  render() {
    const c = this.ctx, z = this.z; c.imageSmoothingEnabled = false; if (!this.bg) this.buildBg();
    c.drawImage(this.bg, 0, 0); const cx = this.cx, cy = this.cy; const lv = this.lv;
    // static props + zones
    if (lv.id === 1) for (const cd of this.candles) { const r = this.candleR(cd); if (r > 0) this.glow(cd.x, cd.y - 2, r, 0.14, z); spr(c, cd.sprite, 0, cd.x - 8, cd.y - 8, z); }
    for (const zn of this.zones) { const a = Math.min(1, zn.t / 2) * 0.5; c.globalAlpha = a; for (let i = 0; i < 4; i++) disc(c, zn.x, zn.y, zn.r * (1 - i * 0.2), z, ['#265c96', '#68c8f8', '#a8e0ff', '#e4f8ff'][i]); c.globalAlpha = 1; ring(c, zn.x, zn.y, zn.r, z, '#e4f8ff', 1); }
    for (const r of this.rings) { const col = r.kind === 'frost' ? '#a8e0ff' : BANDS[0]; c.globalAlpha = 0.9 * (1 - r.r / r.max); ring(c, r.x, r.y, r.r, z, col, r.kind === 'frost' ? 5 : 2); c.globalAlpha = 1; }
    // tower aura + tower
    this.glow(cx, cy, 58, 0.09 + (this.towerFlash > 0 ? 0.1 : 0), z);
    const stage = this.mode === 'idle' || !this.tm ? towerStage() : towerStage();
    spr(c, 'tower_stage_' + stage, 0, cx - 48, cy - 48, z);
    if (this.towerFlash > 0) { c.globalAlpha = 0.25; c.fillStyle = '#e05a64'; c.fillRect((cx - 20) * z, (cy - 24) * z, 40 * z, 44 * z); c.globalAlpha = 1; }
    const cards = slotCards(); const solByI = Object.fromEntries(this.sol.map((s) => [s.i, s]));
    cards.forEach((cd, i) => { if (!cd) return; const s = solByI[i]; const k = s && s.kick > 0 ? -1 : 0; spr(c, cd.id, 0, cx - 48 + SOCKETS[i][0], cy - 48 + SOCKETS[i][1] + k, z); });
    if (this.shield > 0) ring(c, cx, cy, 46, z, '#b8a898', 1);
    if (!cards.some(Boolean)) txt(c, 'TOWER EMPTY - RECRUIT A HERO', cx * z, (cy + 54) * z, z, UI.gold, { align: 'center' });
    // wards / pillars
    for (const w of this.wards) { spr(c, w.sprite, 0, w.x - 8, w.y - 8, z); if (w.flash > 0) w.flash -= 0.016; }
    // enemies (y-sorted)
    const list = this.enemies.slice().sort((a, b) => a.y - b.y);
    for (const e of list) this.drawEnemy(e);
    for (const p of this.pillars) { spr(c, p.sprite, 0, p.x - 8, p.y - 8, z); c.fillStyle = UI.void; c.fillRect(Math.round(p.x - 8) * z, Math.round(p.y + 9) * z, 16 * z, 2 * z); c.fillStyle = '#b8a898'; c.fillRect(Math.round(p.x - 8) * z, Math.round(p.y + 9) * z, Math.round(16 * Math.max(0, p.hp / p.max)) * z, 2 * z); }
    // projectiles
    for (const p of this.proj) { c.fillStyle = UI.void; c.fillRect((Math.round(p.x) - 1) * z, (Math.round(p.y) - 1) * z, 4 * z, 4 * z); c.fillStyle = p.col; c.fillRect(Math.round(p.x) * z, Math.round(p.y) * z, 2 * z, 2 * z); }
    // strikes
    for (const f of this.strikeFx) { if (f.small) { c.fillStyle = f.col; c.globalAlpha = Math.min(1, f.t * 8); c.fillRect((Math.round(f.x) - 2) * z, (Math.round(f.y) - 2) * z, 5 * z, 5 * z); c.globalAlpha = 1; } else { c.globalAlpha = Math.min(1, f.t * (f.burst ? 2.4 : 5)); ring(c, f.x, f.y, f.R, z, BANDS[0], f.burst ? 3 : 1); if (f.burst) disc(c, f.x, f.y, Math.round(f.R * (1 - f.t / 0.4)), z, BANDS[2]); c.globalAlpha = 1; } }
    for (const d of this.drops) spr(c, 'coin', 0, d.x - 5, d.y - 5 - (0.7 - d.t) * 14, z, { alpha: Math.min(1, d.t * 3) });
    // boss telegraph (quantized bands)
    const b = this.boss; if (b && !b.dead && (b.phase === 'tele' || b.phase === 'cast')) { const k = b.phase === 'tele' ? Math.min(1, b.phT / 1.1) : 1; this.glow(b.x, b.y, Math.round(14 + 40 * k), 0.12 + 0.16 * k, z); }
    // darkness (L1; the boss dims the arena down to its remaining candle halos)
    if (lv.id === 1 && (this.mode === 'run' || this.mode === 'win' || this.mode === 'lose')) this.drawDark(0.42 + this.dim * 0.5);
    // reticle
    if (this.ptr.has && this.mode !== 'win' && this.mode !== 'lose') this.drawReticle();
    for (const f of this.floaters) { const ts = 1; txt(c, f.s, f.x * z - twidth(c, f.s, ts * z) / 2, f.y * z, z, f.c, { shadow: true }); }
    this.drawHud();
  }
  drawDark(a) {
    const z = this.z; if (!this._dk || this._dk.width !== this.cv.width || this._dk.height !== this.cv.height) { this._dk = document.createElement('canvas'); this._dk.width = this.cv.width; this._dk.height = this.cv.height; }
    const d = this._dk.getContext('2d'); d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, this._dk.width, this._dk.height); d.fillStyle = '#090608'; d.globalAlpha = a; d.fillRect(0, 0, this._dk.width, this._dk.height); d.globalAlpha = 1; d.globalCompositeOperation = 'destination-out';
    const holes = [{ x: this.cx, y: this.cy, r: 50 }, ...this.candles.map((c) => ({ x: c.x, y: c.y, r: this.candleR(c) }))];
    for (const h of holes) { if (h.r <= 0) continue; for (let i = 0; i < 6; i++) { d.globalAlpha = 0.24; disc(d, h.x, h.y, Math.round(h.r * (1 - i * 0.16)), z, '#000'); } }
    d.globalAlpha = 1; d.globalCompositeOperation = 'source-over'; this.ctx.drawImage(this._dk, 0, 0);
    for (const cd of this.candles) { const r = this.candleR(cd); if (r > 0) { this.ctx.globalAlpha = 0.5; ring(this.ctx, cd.x, cd.y - 2, r, z, BANDS[1], 1); this.ctx.globalAlpha = 1; } }
  }
  drawEnemy(e) {
    const c = this.ctx, z = this.z; const w = e.size; const fl = e.flash > 0; const frames = e.boss ? 3 : 2;
    let fr = e.boss ? (e.phase === 'tele' ? 1 : e.phase === 'cast' ? 2 : 0) : (Math.floor(e.t * 4) % 2);
    const flip = e.x > this.cx; const x = e.x - w / 2, y = e.y - w / 2 + (e.boss ? 0 : (fr ? -1 : 0));
    if (fl) { c.save(); c.globalAlpha = 1; }
    spr(c, e.sprite, fr, x, y, z, { flip: !flip });
    if (fl) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.55; spr(c, e.sprite, fr, x, y, z, { flip: !flip }); c.restore(); }
    if (e.burn > 0) { c.fillStyle = '#f88848'; c.fillRect(Math.round(e.x - 1) * z, Math.round(e.y - w / 2 - 3) * z, 2 * z, 2 * z); }
    if (e.hp < e.max || e.boss) { const bw = Math.max(10, Math.min(w, 24)); const bx = Math.round(e.x - bw / 2), by = Math.round(e.y - w / 2 - (e.boss ? 5 : 3)); c.fillStyle = UI.void; c.fillRect((bx - 1) * z, (by - 1) * z, (bw + 2) * z, 3 * z); c.fillStyle = e.boss ? '#e05a64' : '#c8545e'; c.fillRect(bx * z, by * z, Math.round(bw * Math.max(0, e.hp) / e.max) * z, 1 * z); }
    if (e.boss && e.shielded) ring(c, e.x, e.y, 20, z, '#78b8e8', 1);
  }
  drawReticle() {
    const c = this.ctx, z = this.z, p = this.ptr; const ready = this.mode === 'run' ? this.cdT <= 0 : true; const id = this.burstFx > 0 ? 'cursor_burst' : ready ? 'cursor_ready' : 'cursor_cooldown';
    const R = 28 * (this.tm ? this.tm.circleRad : 1);
    spr(c, id, 0, p.x - 32, p.y - 32, z, { alpha: ready ? 1 : 0.85 }); if (R > 32) { c.globalAlpha = 0.6; ring(c, p.x, p.y, R, z, '#f0c858', 1); c.globalAlpha = 1; }
    if (this.mode === 'run' && !ready) { const pr = 1 - this.cdT / this.cdMax; c.fillStyle = UI.void; c.fillRect((Math.round(p.x) - 11) * z, (Math.round(p.y) + 35) * z, 22 * z, 4 * z); c.fillStyle = '#f0c858'; c.fillRect((Math.round(p.x) - 10) * z, (Math.round(p.y) + 36) * z, Math.round(20 * pr) * z, 2 * z); }
  }
  drawHud() {
    const c = this.ctx, k = this.k, f = this.free, u = 3 * k; // UI pixel = 3 css px
    if (this.mode === 'idle' && !S.slots.some(Boolean)) { const m = S.inv.length ? 'TOWER EMPTY: OPEN SLOTS AND EQUIP A HERO' : 'NO HEROES YET: OPEN SLOTS TO RECRUIT YOUR FIRST'; txt(c, m, Math.round((f.l + f.r) / 2 * this.dpr), Math.round((f.b - 14) * this.dpr) - 16 * k, k * 2, UI.gold, { align: 'center' }); }
    if (this.mode !== 'run') return; const cxd = Math.round((f.l + f.r) / 2 * (this.cv.width / this.cv.clientWidth)); let y = Math.round((f.t + 6) * this.dpr);
    const bar = (frac, col, label, ww = 80) => { const w = ww * u; const x = cxd - Math.round(w / 2); c.drawImage(sheet.bar, 0, 0, sheet.bar.width, sheet.bar.height, x, y, w, 10 * u); c.fillStyle = col; c.fillRect(x + 2 * u, y + 2 * u, Math.round((ww - 4) * u * Math.max(0, Math.min(1, frac))), 6 * u); if (label) txt(c, label, cxd, y + 2 * u, k * 2, '#f2eadc', { align: 'center' }); y += 11 * u; };
    bar(this.hp / this.maxHp, sheet.hpCol, `${Math.max(0, Math.ceil(this.hp))}/${this.maxHp}`);
    const lab = this.boss && !this.boss.dead ? this.lv.bossName : `WAVE ${Math.min(this.wave, WAVES)}/${WAVES}`; txt(c, lab, cxd, y + 1, k * 2, UI.gold, { align: 'center' }); y += 20 * k;
    if (this.boss && !this.boss.dead) bar(this.boss.hp / this.boss.max, '#e05a64', '', 80);
    // bottom-left cooldown meters
    const bx = Math.round((f.l + 8) * this.dpr), by = Math.round((f.b - 8) * this.dpr) - 22 * u * 0 - 10 * u;
    const w = 40 * u; c.drawImage(sheet.bar, 0, 0, sheet.bar.width, sheet.bar.height, bx, by, w, 10 * u); c.fillStyle = sheet.cdCol; c.fillRect(bx + 2 * u, by + 2 * u, Math.round((40 - 4) * u * (1 - this.cdT / this.cdMax)), 6 * u); txt(c, 'CIRCLE', bx + 2 * u, by - 7 * k * 2 / 1.5, k * 2, '#b5a69e');
    if (this.tm.burst) { const by2 = by - 24 * k * 2; c.drawImage(sheet.bar, 0, 0, sheet.bar.width, sheet.bar.height, bx, by2, w, 10 * u); c.fillStyle = sheet.xpCol; c.fillRect(bx + 2 * u, by2 + 2 * u, Math.round((40 - 4) * u * (1 - this.burstCd / (9 * this.tm.burstCd))), 6 * u); txt(c, 'BURST', bx + 2 * u, by2 - 7 * k * 2 / 1.5, k * 2, '#b5a69e'); }
  }
  frame(dt) { this.update(dt); this.render(); }
}
