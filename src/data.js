// Static game data: elements, rarities, roles, levels, resonance, skill tree graph.
export const ELEMENTS = ['light', 'fire', 'dark', 'tree', 'rock'];
export const ELEM_COL = { light: '#f8e4a8', fire: '#f88848', dark: '#b878f8', tree: '#68c858', rock: '#b8a898' };
export const RARITIES = ['rare', 'epic', 'legendary', 'mythical'];
export const RAR_COL = { rare: '#5890c8', epic: '#a070dc', legendary: '#e8c058', mythical: '#fae28c' };
export const RAR_MUL = { rare: 1, epic: 1.8, legendary: 3.2, mythical: 5.5 };
export const RAR_W = { rare: 70, epic: 22, legendary: 7, mythical: 1 };
export const SALVAGE = { rare: 1, epic: 3, legendary: 8, mythical: 20 };
export const ROLES = ['melee', 'ranged', 'healer', 'support'];
export const ROLE_BASE = {
  melee:   { dmg: 17, rate: 1.1, range: 54 },
  ranged:  { dmg: 11, rate: 1.5, range: 112 },
  healer:  { dmg: 0,  rate: 1,   range: 0, heal: 2.2 },
  support: { dmg: 2,  rate: 1,   range: 70, buff: 0.06 },
};
export const VAR_MUL = [1, 1, 1.1, 1.22];
export const BRANCH_COL = { bastion: '#78b8e8', mint: '#d4d2dc', crimson: '#d85862', mine: '#b888e8', relic: '#f0b848', forge: '#48c8b8' };
export const BRANCH_DIM = { bastion: '#2c465c', mint: '#484550', crimson: '#4a2227', mine: '#443059', relic: '#59431d', forge: '#21524c' };
export const UI = { void: '#090608', obs: '#120b0e', plum: '#1a1114', panel: '#22161b', slot: '#140d10', gold: '#f0c858', goldHi: '#fae28c', goldLip: '#a87e28', goldSh: '#7c5a24', txt: '#f2eadc', txt2: '#b5a69e', danger: '#e05a64', good: '#68c858' };
export const BANDS = ['#f8e4a8', '#c8a868', '#786848', '#4a4030', '#2c2420', '#1c1416'];

export const LEVELS = [
  { id: 1, name: 'CHAPEL CRYPT', key: 'level1_crypt', pre: 'l1', mech: 'candle_snuffer', mechId: 'l1_mechanic_snuffer', boss: 'boss_l1_ashen_deacon', bossName: 'ASHEN DEACON', hpMul: 1, dmgMul: 1, coinMul: 1, bossHp: 900 },
  { id: 2, name: 'RIME BELFRY', key: 'level2_belfry', pre: 'l2', mech: 'frost_bell', mechId: 'l2_mechanic_bell_acolyte', boss: 'boss_l2_bell_keeper_warden', bossName: 'BELL KEEPER', hpMul: 2.4, dmgMul: 1.8, coinMul: 2.4, bossHp: 2600 },
  { id: 3, name: 'OBSIDIAN BASTION', key: 'level3_bastion', pre: 'l3', mech: 'mason_golem', mechId: 'l3_mechanic_mason_golem', boss: 'boss_l3_sovereign_of_vaults', bossName: 'VAULT SOVEREIGN', hpMul: 5, dmgMul: 3.2, coinMul: 5, bossHp: 7000 },
];
// enemy archetypes (sprite id = `${pre}_${type}`)
export const ENEMY = {
  small:      { id: 'small',  hp: 18, spd: 22, dmg: 4, size: 16, coin: 1 },
  fast:       { id: 'fast',   hp: 12, spd: 40, dmg: 3, size: 16, coin: 1 },
  tanky:      { id: 'tanky',  hp: 80, spd: 14, dmg: 9, size: 24, coin: 3 },
  longrange:  { id: 'longrange', hp: 24, spd: 18, dmg: 5, size: 20, coin: 2, range: 74 },
  gold:       { id: 'gold',   hp: 30, spd: 20, dmg: 2, size: 20, coin: 8 },
  mechanic:   { id: 'mechanic', hp: 48, spd: 18, dmg: 4, size: 20, coin: 5 },
};
export function enemySprite(level, type) {
  if (type === 'mechanic') return level.mechId;
  return `${level.pre}_${type}`;
}

// Elemental resonance: thresholds 1 / 3 / 5 / 7
export const RES_TEXT = {
  light: ['+8% CURSOR COOLDOWN SPEED', '+16% CURSOR CD, RADIANT +10%', 'RADIANT PULSE EVERY 6S', 'STRONG PULSE + TOWER REGEN'],
  fire:  ['+10% SOLDIER DMG', '+25% SOLDIER DMG', 'HITS IGNITE (BURN)', 'BURN SPREADS, +20% ALL DMG'],
  dark:  ['+6% CRIT', '+12% CRIT, +50% CRIT DMG', 'EXECUTE BELOW 15% HP', 'LIFESTEAL TO TOWER'],
  tree:  ['+1 TOWER REGEN/S', '+3 TOWER REGEN/S', 'ROOTS SLOW NEAR TOWER', '+6 REGEN, STRONG SLOW'],
  rock:  ['-6% DAMAGE TAKEN', '-15% DAMAGE TAKEN', 'STONE SHIELD (EVERY 8S)', '+30% TOWER HP, BIG SHIELD'],
};
export function tier(n) { return n >= 7 ? 4 : n >= 5 ? 3 : n >= 3 ? 2 : n >= 1 ? 1 : 0; }

// Skill tree: 6 orthogonal branches from CITADEL CORE. col = lane offset, row = depth.
// hub: x of branch trunk (root arms), dir: -1 up / +1 down.
const H = 3.2; // hub distance in lane units
export const LANE = 36, STEP = 44;
export const BRANCHES = [
  { id: 'A', key: 'A_tower',   color: 'bastion', label: 'TOWER',         hub: 0,  dir: -1 },
  { id: 'B', key: 'B_coins',   color: 'mint',    label: 'COINS',         hub: H,  dir: -1 },
  { id: 'C', key: 'C_damage',  color: 'crimson', label: 'OVERALL DMG',   hub: -H, dir: -1 },
  { id: 'D', key: 'D_soldiers',color: 'mine',    label: 'SOLDIERS',      hub: -H, dir: 1 },
  { id: 'E', key: 'E_cursor',  color: 'relic',   label: 'CURSOR CIRCLE', hub: H,  dir: 1 },
  { id: 'F', key: 'F_synergy', color: 'forge',   label: 'SYNERGY & WARD',hub: 0,  dir: 1 },
];
// n(id, name, parent, col, row, max, baseCost, desc(lvl)->string, [shape])
const N = (b, id, name, parent, col, row, max, cost, desc, shape = 'square', shards = 0) => ({ b, id, name, parent, col, row, max, cost, desc, shape, shards });
const pct = (v) => `+${Math.round(v * 100)}%`;
export const NODES = [
  N('A', 'A1', 'REINFORCED WALLS', 'root', 0, 1, 5, 20, (l) => `TOWER HP ${pct(0.15 * l)}`),
  N('A', 'A2', 'TOWER BOLT', 'A1', -1, 2, 5, 30, (l) => `TOWER DMG ${pct(0.25 * l)}`),
  N('A', 'A3', 'STAGE II KEEP', 'A1', 0, 2, 1, 90, (l) => l ? 'TOWER STAGE 2 ACTIVE' : 'EVOLVE TOWER TO STAGE 2'),
  N('A', 'A4', 'STAGE III KEEP', 'A3', 0, 3, 1, 260, (l) => l ? 'TOWER STAGE 3 ACTIVE' : 'EVOLVE TOWER TO STAGE 3'),
  N('A', 'A5', 'HARDENED STONE', 'A3', 1, 3, 4, 120, (l) => `TOWER HP ${pct(0.2 * l)}`),
  N('A', 'A6', 'STAGE IV KEEP', 'A4', 0, 4, 1, 700, (l) => l ? 'TOWER STAGE 4 ACTIVE' : 'EVOLVE TOWER TO STAGE 4'),
  N('A', 'A7', 'OBSIDIAN HEART', 'A6', 0, 5, 1, 1800, (l) => l ? 'TOWER HP +50%, DMG +50%' : 'TOWER HP +50%, DMG +50%', 'diamond', 6),

  N('B', 'B1', 'COIN CHANCE', 'root', 0, 1, 5, 20, (l) => `COIN DROP ${pct(0.1 * l)}`),
  N('B', 'B2', 'COIN PURSE', 'B1', 0, 2, 5, 40, (l) => `COIN AMOUNT ${pct(0.15 * l)}`),
  N('B', 'B3', 'GILDED SPOILS', 'B2', -1, 3, 3, 120, (l) => `GOLD CARRIER COINS ${pct(0.4 * l)}`),
  N('B', 'B4', 'CROWN SEEKER', 'B2', 1, 3, 3, 150, (l) => `BOSS COINS ${pct(0.5 * l)}`),
  N('B', 'B5', 'MIDAS VAULT', 'B2', 0, 4, 1, 900, (l) => 'ALL COINS +40%', 'diamond', 4),

  N('C', 'C1', 'WAR CRY', 'root', 0, 1, 5, 25, (l) => `GLOBAL DMG ${pct(0.08 * l)}`),
  N('C', 'C2', 'KEEN EDGE', 'C1', 0, 2, 5, 50, (l) => `CRIT CHANCE ${pct(0.04 * l)}`),
  N('C', 'C3', 'EXECUTIONER', 'C2', -1, 3, 3, 140, (l) => `DMG VS ELITES ${pct(0.12 * l)}`),
  N('C', 'C4', 'FEROCITY', 'C2', 1, 3, 4, 140, (l) => `GLOBAL DMG ${pct(0.06 * l)}`),
  N('C', 'C5', 'CATACLYSM', 'C2', 0, 4, 1, 1200, (l) => 'GLOBAL DMG +25%', 'diamond', 5),

  N('D', 'D1', 'DRILL MASTER', 'root', 0, 1, 5, 25, (l) => `SOLDIER DMG ${pct(0.1 * l)}`),
  N('D', 'D2', 'SOLDIER LUCK', 'D1', 0, 2, 5, 45, (l) => `HIGH RARITY DROPS ${pct(0.12 * l)}`),
  N('D', 'D3', 'QUICK DRAW', 'D2', -1, 3, 4, 110, (l) => `SOLDIER ATK SPEED ${pct(0.06 * l)}`),
  N('D', 'D4', 'SPOILS OF WAR', 'D2', 1, 3, 4, 110, (l) => `SOLDIER DROP CHANCE ${pct(0.2 * l)}`),
  N('D', 'D5', 'LEGION BANNER', 'D2', 0, 4, 1, 1000, (l) => 'SOLDIER DMG +25%', 'diamond', 5),

  N('E', 'E1', 'SHARP CIRCLE', 'root', 0, 1, 5, 20, (l) => `CIRCLE DMG ${pct(0.15 * l)}`),
  N('E', 'E2', 'WIDE CIRCLE', 'E1', 0, 2, 5, 40, (l) => `CIRCLE RADIUS ${pct(0.08 * l)}`),
  N('E', 'E3', 'QUICK RECOVERY', 'E2', -1, 3, 5, 70, (l) => `CURSOR COOLDOWN -${Math.round(l * 6)}%`),
  N('E', 'E4', 'DOUBLE-TAP BURST', 'E2', 0, 3, 1, 150, (l) => l ? 'BURST UNLOCKED: DOUBLE-TAP / R-CLICK / SPACE' : 'UNLOCK ACTIVE SKILL: BURST'),
  N('E', 'E5', 'BURST POWER', 'E4', 0, 4, 4, 160, (l) => `BURST DMG ${pct(0.25 * l)}`),
  N('E', 'E6', 'BURST NOVA', 'E4', 1, 4, 3, 180, (l) => `BURST RADIUS ${pct(0.12 * l)}`),
  N('E', 'E7', 'ECLIPSE', 'E5', 0, 5, 1, 1500, (l) => 'BURST CD -30%, DMG +30%', 'diamond', 5),

  N('F', 'F1', 'RESONANCE', 'root', 0, 1, 5, 30, (l) => `ELEMENT POWER ${pct(0.1 * l)}`),
  N('F', 'F2', 'WARD PLATING', 'F1', -1, 2, 5, 50, (l) => `DAMAGE TAKEN -${Math.round(l * 4)}%`),
  N('F', 'F3', 'MENDING', 'F1', 1, 2, 5, 50, (l) => `TOWER REGEN +${l}/S`),
  N('F', 'F4', 'FORTUNE', 'F1', 0, 3, 4, 100, (l) => `DROP LUCK ${pct(0.1 * l)}`),
  N('F', 'F5', 'RESONANT CORE', 'F4', 0, 4, 1, 1100, (l) => 'ALL ELEMENT BONUSES +25%', 'diamond', 5),
];
export const NODE_BY_ID = Object.fromEntries(NODES.map((n) => [n.id, n]));
export const ROOT = { id: 'root', name: 'CITADEL CORE' };
export function nodeCost(n, lvl) { return { c: Math.round(n.cost * Math.pow(1.55, lvl)), s: n.shards && lvl === 0 ? n.shards : 0 }; }
export function nodePos(n) {
  const b = BRANCHES.find((x) => x.id === n.b);
  return { x: Math.round((b.hub * LANE * 2.2) + n.col * LANE), y: b.dir * n.row * STEP };
}
export function nodeSprite(n) {
  const b = BRANCHES.find((x) => x.id === n.b);
  return `${n.shape === 'diamond' ? 'diamond' : 'square'}_${b.key}`;
}
