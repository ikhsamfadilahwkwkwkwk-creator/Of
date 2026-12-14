// Persistent save (localStorage) + derived stats.
import { NODES, NODE_BY_ID, ELEMENTS } from './data.js';
const KEY = 'obsidian-tower-save-v2'; // v2: new players start with 0 heroes and an empty tower
export const S = { coins: 0, shards: 0, crowns: 0, level: 1, unlocked: 1, bossDown: [false, false, false], tree: {}, inv: [], slots: Array(7).fill(null), nextUid: 1, best: {}, mute: false, summoned: 0 };

export function cardMeta(id) { const [type, tier, variant, element] = id.split('_'); return { type, tier, variant: +variant, element }; }
export function addCard(id) { const c = { uid: S.nextUid++, id, locked: false, isNew: true }; S.inv.push(c); return c; }
export function cardByUid(uid) { return S.inv.find((c) => c.uid === uid) || null; }

export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ } }
export function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) { Object.assign(S, JSON.parse(raw)); sanitize(); return true; } } catch (e) { /* ignore */ }
  sanitize(); return false;
}
export function reset() { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } }
// Defensive repair: never trust a save (null slots, dangling uids, missing arrays).
export function sanitize() {
  if (!Array.isArray(S.inv)) S.inv = []; S.inv = S.inv.filter((c) => c && typeof c.id === 'string' && A_OK(c.id));
  if (!Array.isArray(S.slots)) S.slots = []; S.slots = Array.from({ length: 7 }, (_, i) => { const u = S.slots[i]; return u && S.inv.some((c) => c.uid === u) ? u : null; });
  const seen = new Set(); S.slots = S.slots.map((u) => (u && !seen.has(u) && seen.add(u) ? u : null));
  if (!S.tree || typeof S.tree !== 'object') S.tree = {}; if (!Array.isArray(S.bossDown)) S.bossDown = [false, false, false];
  S.nextUid = Math.max(S.nextUid || 1, ...S.inv.map((c) => c.uid + 1), 1); S.summoned = S.summoned || 0; S.unlocked = Math.min(3, Math.max(1, S.unlocked || 1)); S.level = Math.min(S.level || 1, S.unlocked);
}
const A_OK = (id) => id.split('_').length === 4;
export const heroCount = () => S.inv.length;
export const lvl = (id) => S.tree[id] || 0;
export function towerStage() { return lvl('A6') ? 4 : lvl('A4') ? 3 : lvl('A3') ? 2 : 1; }
export function treeMods() {
  const L = lvl;
  return {
    towerHp: 1 + 0.15 * L('A1') + 0.2 * L('A5') + (L('A7') ? 0.5 : 0),
    towerDmg: 1 + 0.25 * L('A2') + (L('A7') ? 0.5 : 0),
    coinChance: 1 + 0.1 * L('B1'), coinAmt: 1 + 0.15 * L('B2') + (L('B5') ? 0.4 : 0),
    goldBonus: 1 + 0.4 * L('B3'), bossCoin: 1 + 0.5 * L('B4'),
    dmg: (1 + 0.08 * L('C1') + 0.06 * L('C4') + (L('C5') ? 0.25 : 0)) * (1 + 0.05 * S.crowns),
    crit: 0.04 * L('C2'), elite: 1 + 0.12 * L('C3'),
    soldierDmg: 1 + 0.1 * L('D1') + (L('D5') ? 0.25 : 0), rarityLuck: 1 + 0.12 * L('D2') + 0.1 * L('F4'),
    soldierSpd: 1 + 0.06 * L('D3'), dropChance: 1 + 0.2 * L('D4') + 0.1 * L('F4'),
    circleDmg: 1 + 0.15 * L('E1'), circleRad: 1 + 0.08 * L('E2'), cdMul: Math.max(0.3, 1 - 0.06 * L('E3')),
    burst: !!L('E4'), burstDmg: 1 + 0.25 * L('E5') + (L('E7') ? 0.3 : 0), burstRad: 1 + 0.12 * L('E6'), burstCd: L('E7') ? 0.7 : 1,
    resPow: 1 + 0.1 * L('F1') + (L('F5') ? 0.25 : 0), taken: Math.max(0.3, 1 - 0.04 * L('F2')), regen: L('F3'),
  };
}
export function canBuy(n) {
  const l = lvl(n.id); if (l >= n.max) return false;
  if (n.parent !== 'root' && !lvl(n.parent)) return false;
  return true;
}
export function elementCounts() {
  const cnt = Object.fromEntries(ELEMENTS.map((e) => [e, 0]));
  S.slots.forEach((u) => { const c = u && cardByUid(u); if (c) cnt[cardMeta(c.id).element]++; });
  return cnt;
}
export { NODES, NODE_BY_ID };
