// Card stats, power rating, elemental resonance (1/3/5/7), auto-equip scoring.
import { ROLE_BASE, RAR_MUL, VAR_MUL, ELEMENTS, tier, RAR_W, RARITIES, ROLES } from './data.js';
import { cardMeta, S, cardByUid, treeMods } from './state.js';

export function cardStats(id) {
  const m = cardMeta(id); const b = ROLE_BASE[m.type]; const mul = RAR_MUL[m.tier] * VAR_MUL[m.variant];
  return { dmg: +(b.dmg * mul).toFixed(1), rate: b.rate, range: b.range, heal: b.heal ? +(b.heal * mul).toFixed(1) : 0, buff: b.buff ? +(b.buff * mul) : 0, mul };
}
export function power(id) {
  const m = cardMeta(id); const s = cardStats(id);
  if (m.type === 'healer') return s.heal * 6;
  if (m.type === 'support') return s.buff * 160 + s.dmg * s.rate;
  return s.dmg * s.rate;
}
export function resonance(counts, pow = 1) {
  const r = { sdmg: 1, crit: 0, critDmg: 1.5, cdSpd: 1, regen: 0, taken: 1, hpMul: 1, burn: false, spread: false, execute: false, steal: 0, pulse: 0, root: 1, shield: 0, allDmg: 1, tiers: {} };
  for (const e of ELEMENTS) r.tiers[e] = tier(counts[e] || 0);
  const t = r.tiers;
  if (t.light >= 1) r.cdSpd += 0.08 * pow; if (t.light >= 2) r.cdSpd += 0.08 * pow; if (t.light >= 3) r.pulse = 18 * pow; if (t.light >= 4) { r.pulse = 45 * pow; r.regen += 2 * pow; }
  if (t.fire >= 1) r.sdmg += 0.10 * pow; if (t.fire >= 2) r.sdmg += 0.15 * pow; if (t.fire >= 3) r.burn = true; if (t.fire >= 4) { r.spread = true; r.allDmg += 0.2 * pow; }
  if (t.dark >= 1) r.crit += 0.06 * pow; if (t.dark >= 2) { r.crit += 0.06 * pow; r.critDmg += 0.5; } if (t.dark >= 3) r.execute = true; if (t.dark >= 4) r.steal = 0.04 * pow;
  if (t.tree >= 1) r.regen += [1, 3, 3, 6][t.tree - 1] * pow; if (t.tree >= 3) r.root = 0.7; if (t.tree >= 4) r.root = 0.5;
  if (t.rock >= 1) r.taken *= 1 - 0.06 * pow; if (t.rock >= 2) r.taken *= (1 - 0.15 * pow) / (1 - 0.06 * pow); if (t.rock >= 3) r.shield = 30; if (t.rock >= 4) { r.shield = 80; r.hpMul = 1.3; }
  return r;
}
export function slotCards(slots = S.slots) { return slots.map((u) => (u ? cardByUid(u) : null)); }
export function countsOf(cards) { const c = Object.fromEntries(ELEMENTS.map((e) => [e, 0])); cards.forEach((x) => { if (x) c[cardMeta(x.id).element]++; }); return c; }
export function setScore(cards) {
  const tm = treeMods(); const r = resonance(countsOf(cards), tm.resPow); const act = cards.filter(Boolean);
  const buff = act.reduce((a, c) => a + (cardMeta(c.id).type === 'support' ? cardStats(c.id).buff : 0), 0);
  let s = 0;
  for (const c of act) s += power(c.id) * (1 + buff) * r.sdmg * r.allDmg * (1 + r.crit * (r.critDmg - 1));
  s *= 1 + r.cdSpd * 0.02 + (r.burn ? 0.1 : 0) + (r.execute ? 0.08 : 0) + r.regen * 0.01 + (1 - r.taken) * 0.8 + (r.shield ? 0.05 : 0) + (r.pulse ? 0.05 : 0);
  return s;
}
// choose the best 7 from the inventory (synergy-aware greedy over every primary element)
export function autoEquip() {
  const inv = S.inv.slice(); const best = { s: -1, set: [] };
  const roleNeed = ['healer', 'support'];
  for (const pe of [null, ...ELEMENTS]) {
    const pool = inv.map((c) => ({ c, v: power(c.id) * (pe && cardMeta(c.id).element === pe ? 1.5 : 1) })).sort((a, b) => b.v - a.v);
    const set = [];
    for (const role of roleNeed) { const f = pool.find((p) => cardMeta(p.c.id).type === role && !set.includes(p.c)); if (f) set.push(f.c); }
    for (const p of pool) { if (set.length >= 7) break; if (!set.includes(p.c)) set.push(p.c); }
    const sc = setScore(set); if (sc > best.s) { best.s = sc; best.set = set; }
  }
  const out = Array(7).fill(null); best.set.slice(0, 7).forEach((c, i) => { out[i] = c.uid; });
  return out;
}
export function rollCard(luck = 1) {
  const w = RARITIES.map((r) => (r === 'rare' ? RAR_W[r] : RAR_W[r] * luck));
  let x = Math.random() * w.reduce((a, b) => a + b, 0); let rar = 'rare';
  for (let i = 0; i < w.length; i++) { if ((x -= w[i]) <= 0) { rar = RARITIES[i]; break; } }
  const type = ROLES[Math.floor(Math.random() * 4)]; const variant = 1 + Math.floor(Math.random() * 3); const el = ELEMENTS[Math.floor(Math.random() * 5)];
  return `${type}_${rar}_${variant}_${el}`;
}
