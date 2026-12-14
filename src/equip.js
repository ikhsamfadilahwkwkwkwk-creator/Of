// SLOTS (7) panel: radial socket diagram + resonance + card drawer with tap / drag-and-drop equip.
import { A } from './assets.js';
import { ELEMENTS, ELEM_COL, RAR_COL, RARITIES, ROLES, RAR_MUL, RES_TEXT, SALVAGE, tier } from './data.js';
import { S, cardMeta, cardByUid, save, towerStage, treeMods } from './state.js';
import { cardStats, power, resonance, countsOf, slotCards, autoEquip } from './stats.js';
import { SOCKETS, imgTag, sfx, toast } from './ui.js';
import { addCard } from './state.js';
import { rollCard } from './stats.js';
export const SUMMON_COST = 40;

const F = { el: 'ALL', role: null, sort: 'RARITY' };
let sel = null;          // {k:'card',uid} | {k:'slot',i}
let active = 0;          // active socket used for stat comparison
let salvArm = 0, root, api, drag = null;
const ROM = ['', 'I', 'II', 'III'];
const nm = (id) => { const m = cardMeta(id); return `${m.tier} ${m.type} ${ROM[m.variant]}`.toUpperCase(); };
const slotOf = (uid) => S.slots.indexOf(uid);
const dsz = () => (window.innerHeight >= 600 ? 3 : 2);
const dir = (ds) => (ds === 3 ? '3x' : '1x');
const cimg = (id, ds = 3) => `<img class="px" src="assets/${dir(ds)}/${A.byId[id].file_1x}" alt="" draggable="false" style="width:${24 * ds}px;height:${24 * ds}px">`;

export function initEquip(el, a) { root = el; api = a; render(); root.addEventListener('click', onClick); root.addEventListener('pointerdown', onDown); window.addEventListener('resize', () => root.offsetParent && render()); }
export const equipState = () => ({ sel, active, F });

function sortedInv() {
  let l = S.inv.filter((c) => { const m = cardMeta(c.id); return (F.el === 'ALL' || m.element === F.el.toLowerCase()) && (!F.role || m.type === F.role.toLowerCase()); });
  const rar = (c) => RARITIES.indexOf(cardMeta(c.id).tier);
  if (F.sort === 'RARITY') l.sort((a, b) => rar(b) - rar(a) || power(b.id) - power(a.id));
  else if (F.sort === 'DMG') l.sort((a, b) => power(b.id) - power(a.id));
  else l.sort((a, b) => b.uid - a.uid);
  return l;
}
function selCard() { if (!sel) return null; if (sel.k === 'card') return cardByUid(sel.uid); const u = S.slots[sel.i]; return u ? cardByUid(u) : null; }

function statLine(c, base) {
  const s = cardStats(c.id), m = cardMeta(c.id), b = base ? cardStats(base.id) : null; const mb = base ? cardMeta(base.id) : null;
  const d = (v, bv, f = 1, inv) => { if (!b) return ''; const x = +(v - bv).toFixed(f); if (!x) return ''; const good = inv ? x < 0 : x > 0; return `<i class="${good ? 'up' : 'dn'}">${x > 0 ? '+' : ''}${x}</i>`; };
  if (m.type === 'healer') return `<span>HEAL ${s.heal}/S ${d(s.heal, b ? b.heal : 0)}</span>`;
  if (m.type === 'support') return `<span>BUFF +${Math.round(s.buff * 100)}% ${d(s.buff * 100, b ? b.buff * 100 : 0, 0)}</span><span>DMG ${s.dmg}</span>`;
  return `<span>DMG ${s.dmg} ${d(s.dmg, b ? b.dmg : 0)}</span><span>SPD ${s.rate}/S ${d(s.rate, b ? b.rate : 0, 2)}</span><span>RNG ${s.range} ${d(s.range, b ? b.range : 0, 0)}</span>`;
}

export function render() {
  const ds = dsz(); const cards = slotCards(); const counts = countsOf(cards); const res = resonance(counts, treeMods().resPow);
  const st = towerStage(); const w = 96 * ds;
  const chip = (cls, k, v, label, on) => `<button class="chip ${on ? 'on' : ''}" data-act="${k}" data-v="${v}">${label}</button>`;
  const elChips = ['ALL', ...ELEMENTS.map((e) => e.toUpperCase())].map((e) => chip('', 'fel', e, e === 'ALL' ? 'ALL' : `${imgTag('badge_' + e.toLowerCase(), 'bdg')}${e}`, F.el === e)).join('');
  const roleChips = ROLES.map((r) => chip('', 'frole', r.toUpperCase(), r.toUpperCase(), F.role === r.toUpperCase())).join('');
  const sortChips = ['RARITY', 'DMG', 'NEW'].map((s) => chip('', 'fsort', s, s, F.sort === s)).join('');
  const socks = SOCKETS.map(([x, y], i) => {
    const c = cards[i]; const isSel = sel && sel.k === 'slot' && sel.i === i; const cls = isSel ? 'slot_selected_gold' : 'slot_inactive';
    return `<div class="sock ${active === i ? 'act' : ''}" data-slot="${i}" style="left:${x * ds}px;top:${y * ds}px;width:${24 * ds}px;height:${24 * ds}px">
      <img class="px bgs" src="assets/${dir(ds)}/${A.byId[cls].file_1x}" alt="" draggable="false" style="width:${24 * ds}px;height:${24 * ds}px">
      ${c ? cimg(c.id, ds).replace('<img class="px"', '<img class="px cc"') : ''}<b class="sn">${i + 1}</b>${c && c.locked ? '<b class="lk">L</b>' : ''}</div>`;
  }).join('');
  const resChips = ELEMENTS.map((e) => { const n = counts[e], t = res.tiers[e]; const pips = [1, 3, 5, 7].map((th) => `<u class="${n >= th ? 'lit' : ''}" style="${n >= th ? `background:${ELEM_COL[e]}` : ''}"></u>`).join('');
    return `<div class="res ${t ? 'on' : ''}" data-act="res" data-v="${e}" style="${t ? `border-color:${ELEM_COL[e]}` : ''}">${imgTag('badge_' + e, 'bdg')}<em>${n}</em><span class="pips">${pips}</span></div>`; }).join('');
  const inv = sortedInv();
  const grid = inv.map((c) => { const m = cardMeta(c.id); const sl = slotOf(c.uid); const on = sel && sel.k === 'card' && sel.uid === c.uid;
    return `<div class="card ${on ? 'sel' : ''}" data-uid="${c.uid}" title="${nm(c.id)}">${cimg(c.id, 3)}${on ? imgTag('slot_selected_gold', 'selfr') : ''}${sl >= 0 ? `<b class="eq">${sl + 1}</b>` : ''}${c.locked ? '<b class="lk">L</b>' : ''}${c.isNew ? '<b class="nw"></b>' : ''}</div>`; }).join('') || (S.inv.length ? '<p class="mut">NO CARDS MATCH</p>' : `<div class="recruit"><b>YOUR TOWER IS EMPTY</b><span>YOU HAVE NO HEROES YET. RECRUIT YOUR FIRST ONE FOR FREE, THEN TAP A SOCKET TO EQUIP IT.</span><button class="cta" data-act="summon">RECRUIT FIRST HERO (FREE)</button></div>`);
  const sc = selCard(); const base = cards[active];
  let info = '<p class="mut">TAP A CARD, THEN A SOCKET - OR DRAG IT ONTO A SOCKET</p>', btns = '';
  if (sc) {
    const m = cardMeta(sc.id); const eqIdx = slotOf(sc.uid);
    info = `<div class="ihead"><span class="nm" style="color:${RAR_COL[m.tier]}">${nm(sc.id)}</span><span class="el" style="color:${ELEM_COL[m.element]}">${imgTag('badge_' + m.element, 'bdg')}${m.element.toUpperCase()}</span></div><div class="stats">${statLine(sc, eqIdx === active ? null : base)}</div>`;
    if (sel.k === 'card') btns += `<button class="cta sm" data-act="equip">${eqIdx >= 0 || cards[active] ? 'SWAP' : 'EQUIP'} #${active + 1}</button>`;
    if (eqIdx >= 0) btns += `<button class="cta sm alt" data-act="unequip">UNEQUIP</button>`;
    btns += `<button class="cta sm alt" data-act="lock">${sc.locked ? 'UNLOCK' : 'LOCK'}</button>`;
  }
  const salv = S.inv.filter((c) => !c.locked && slotOf(c.uid) < 0);
  root.innerHTML = `<div class="eqcols"><section class="eqL"><div class="dia" style="width:${w}px;height:${w}px"><img class="px tw" src="assets/${dir(ds)}/tower/tower_stage_${st}.png" alt="" draggable="false" style="width:${w}px;height:${w}px"><canvas class="lines" width="${w}" height="${w}"></canvas>${socks}</div><div class="resrow">${resChips}</div></section>
  <section class="eqR"><div class="filters"><div class="frow">${elChips}</div><div class="frow">${roleChips}${sortChips}</div></div><div class="acts"><button class="cta sm" data-act="auto">AUTO EQUIP</button>${S.inv.length ? `<button class="cta sm" data-act="summon">SUMMON ${S.summoned ? SUMMON_COST : 'FREE'}</button>` : ''}<button class="cta sm alt ${salvArm ? 'warn' : ''}" data-act="salvage">${salvArm ? `CONFIRM +${salvArm}` : 'SALVAGE UNLOCKED'}</button></div><div class="grid" id="eqgrid">${grid}</div>
  <div class="info">${info}<div class="btns">${btns}</div></div></section></div>`;
  drawLines(ds);
}
function drawLines(ds) {
  const cv = root.querySelector('canvas.lines'); if (!cv) return; const x = cv.getContext('2d'); x.imageSmoothingEnabled = false;
  const T = [48, 50];
  SOCKETS.forEach(([sx, sy]) => {
    let x0 = sx + 12, y0 = sy + 12, x1 = T[0], y1 = T[1]; const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0); const sxn = x0 < x1 ? 1 : -1, syn = y0 < y1 ? 1 : -1; let err = dx - dy;
    for (let n = 0; n < 200; n++) { x.fillStyle = '#090608'; x.fillRect((x0 - 1) * ds, y0 * ds, 3 * ds, ds); x.fillRect(x0 * ds, (y0 - 1) * ds, ds, 3 * ds); x.fillStyle = '#f0c858'; x.fillRect(x0 * ds, y0 * ds, ds, ds); if ((x0 === x1 && y0 === y1) || (x0 > 38 && x0 < 58 && y0 > 40 && y0 < 62)) break; const e2 = 2 * err; if (e2 > -dy) { err -= dy; x0 += sxn; } if (e2 < dx) { err += dx; y0 += syn; } }
  });
}
// ---- actions ----
export function equipTo(uid, i) {
  const j = slotOf(uid); const prev = S.slots[i];
  if (j >= 0) S.slots[j] = prev; S.slots[i] = uid; active = i; sel = null; sfx('equip'); save(); api.onChange(); render();
  const c = cardByUid(uid); if (c) c.isNew = false;
}
function moveSlot(a, b) { if (a === b) return; const t = S.slots[a]; S.slots[a] = S.slots[b]; S.slots[b] = t; active = b; sel = null; sfx('equip'); save(); api.onChange(); render(); }
function unequip(i) { S.slots[i] = null; sel = null; sfx('equip'); save(); api.onChange(); render(); }
export function summon() {
  const first = !S.summoned; if (!first && S.coins < SUMMON_COST) { sfx('err'); return toast(`NEED ${SUMMON_COST} COINS TO SUMMON`); }
  if (!first) S.coins -= SUMMON_COST; const id = first ? `${Math.random() < 0.5 ? 'melee' : 'ranged'}_rare_${1 + Math.floor(Math.random() * 3)}_${ELEMENTS[Math.floor(Math.random() * 5)]}` : rollCard(treeMods().rarityLuck);
  const c = addCard(id); S.summoned++; sel = { k: 'card', uid: c.uid }; active = Math.max(0, S.slots.findIndex((u) => !u)); sfx('buy'); save(); api.onChange(); toast('RECRUITED: ' + nm(id)); render();
}
function onClick(e) {
  if (drag && drag.moved) return;
  const t = e.target.closest('[data-act],[data-slot],[data-uid]'); if (!t) return; const act = t.dataset.act;
  if (act === 'fel') { F.el = t.dataset.v; return render(); } if (act === 'frole') { F.role = F.role === t.dataset.v ? null : t.dataset.v; return render(); } if (act === 'fsort') { F.sort = t.dataset.v; return render(); }
  if (act === 'res') { const el = t.dataset.v; const tr = resonance(countsOf(slotCards()), treeMods().resPow).tiers[el]; toast(`${el.toUpperCase()}: ${tr ? RES_TEXT[el][tr - 1] : 'EQUIP 1/3/5/7 TO IGNITE'}`, 2400); return; }
  if (act === 'summon') return summon();
  if (act === 'auto') { if (!S.inv.length) return toast('RECRUIT A HERO FIRST'), sfx('err'); S.slots = autoEquip(); sel = null; sfx('equip'); save(); api.onChange(); toast('AUTO EQUIP: BEST SYNERGY SET'); return render(); }
  if (act === 'salvage') { const l = S.inv.filter((c) => !c.locked && slotOf(c.uid) < 0); const v = l.reduce((a, c) => a + SALVAGE[cardMeta(c.id).tier], 0);
    if (!l.length) return toast('NOTHING TO SALVAGE'); if (!salvArm) { salvArm = v; setTimeout(() => { salvArm = 0; root.offsetParent && render(); }, 3500); return render(); }
    S.inv = S.inv.filter((c) => c.locked || slotOf(c.uid) >= 0); S.shards += v; salvArm = 0; sfx('buy'); save(); api.onChange(); toast(`SALVAGED ${l.length} CARDS +${v} SHARDS`); return render(); }
  if (act === 'equip' && sel && sel.k === 'card') return equipTo(sel.uid, active);
  if (act === 'unequip') { const c = selCard(); const i = c ? slotOf(c.uid) : -1; if (i >= 0) unequip(i); return; }
  if (act === 'lock') { const c = selCard(); if (c) { c.locked = !c.locked; save(); render(); } return; }
  if (t.dataset.slot != null) { const i = +t.dataset.slot;
    if (sel && sel.k === 'card') return equipTo(sel.uid, i);
    if (sel && sel.k === 'slot' && sel.i !== i) return moveSlot(sel.i, i);
    active = i; sel = S.slots[i] ? { k: 'slot', i } : null; return render(); }
  if (t.dataset.uid) { const uid = +t.dataset.uid; const c = cardByUid(uid); if (c) c.isNew = false; sel = sel && sel.k === 'card' && sel.uid === uid ? null : { k: 'card', uid }; return render(); }
}
// ---- drag & drop (mouse: instant; touch: long-press) ----
function onDown(e) {
  const src = e.target.closest('[data-uid],[data-slot]'); if (!src || e.button > 0) return; if (src.dataset.slot != null && !S.slots[+src.dataset.slot]) return;
  const from = src.dataset.uid ? { k: 'card', uid: +src.dataset.uid } : { k: 'slot', i: +src.dataset.slot };
  drag = { from, x0: e.clientX, y0: e.clientY, moved: false, ghost: null, touch: e.pointerType === 'touch', ready: e.pointerType !== 'touch', timer: null };
  if (drag.touch) drag.timer = setTimeout(() => { if (drag) drag.ready = true; }, 190);
  window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp); window.addEventListener('touchmove', onTouchMove, { passive: false });
}
function onTouchMove(e) { if (drag && drag.moved) e.preventDefault(); }
function hoverSlot(x, y) { const els = document.elementsFromPoint(x, y); const s = els.find((n) => n.dataset && n.dataset.slot != null); return s ? +s.dataset.slot : -1; }
function onMove(e) {
  if (!drag) return; const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
  if (!drag.moved) { if (Math.hypot(dx, dy) < 8) return; if (!drag.ready) { cleanup(); return; } drag.moved = true; const id = drag.from.k === 'card' ? cardByUid(drag.from.uid).id : cardByUid(S.slots[drag.from.i]).id; const g = document.createElement('div'); g.className = 'ghost'; g.innerHTML = cimg(id, 3); document.body.appendChild(g); drag.ghost = g; }
  drag.ghost.style.transform = `translate(${e.clientX - 36}px,${e.clientY - 36 - (drag.touch ? 40 : 0)}px)`;
  const h = hoverSlot(e.clientX, e.clientY - (drag.touch ? 40 : 0)); root.querySelectorAll('.sock').forEach((s) => s.classList.toggle('hov', +s.dataset.slot === h));
}
function onUp(e) {
  if (!drag) return; const d = drag; const moved = d.moved; const y = e.clientY - (d.touch ? 40 : 0);
  if (moved) { const h = hoverSlot(e.clientX, y); if (h >= 0) { if (d.from.k === 'card') equipTo(d.from.uid, h); else moveSlot(d.from.i, h); } else if (d.from.k === 'slot') { const over = document.elementsFromPoint(e.clientX, y).some((n) => n.id === 'eqgrid'); if (over) unequip(d.from.i); else render(); } else render(); }
  cleanup(); if (moved) { setTimeout(() => { drag = null; }, 0); drag = d; setTimeout(() => { if (drag === d) drag = null; }, 30); }
}
function cleanup() { if (!drag) return; clearTimeout(drag.timer); if (drag.ghost) drag.ghost.remove(); const m = drag.moved; window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp); window.removeEventListener('touchmove', onTouchMove); if (!m) drag = null; root.querySelectorAll('.sock.hov').forEach((s) => s.classList.remove('hov')); }
