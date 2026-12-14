// Skill tree canvas: CITADEL CORE root, 6 orthogonal (Manhattan) branches, pan / zoom / pinch, node cards.
import { A } from './assets.js';
import { BRANCHES, NODES, NODE_BY_ID, BRANCH_COL, BRANCH_DIM, nodePos, nodeSprite, nodeCost, UI } from './data.js';
import { S, lvl, canBuy, save } from './state.js';
import { txt, twidth, sfx, toast, imgTag } from './ui.js';

const ZOOMS = [{ n: '0.75X', s: 3 }, { n: '1X', s: 4 }, { n: '1.5X', s: 6 }];
let cv, ctx, api, card, k = 1, zi = 0, vx = 0, vy = -10, selId = null, fx = [], raf = 0, running = false, ptrs = new Map(), pinch0 = 0, down = null, lastWheel = 0;
const NB = Object.fromEntries(BRANCHES.map((b) => [b.id, b]));
const pos = (n) => (n.id === 'root' ? { x: 0, y: 0 } : nodePos(NODE_BY_ID[n.id || n]));
const P = (id) => (id === 'root' ? { x: 0, y: 0 } : nodePos(NODE_BY_ID[id]));

export function initTree(canvas, cardEl, a) {
  cv = canvas; ctx = cv.getContext('2d'); card = cardEl; api = a;
  cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerup', onUp); cv.addEventListener('pointercancel', onUp);
  cv.addEventListener('wheel', (e) => { e.preventDefault(); const n = performance.now(); if (n - lastWheel < 110) return; lastWheel = n; setZoom(zi + (e.deltaY < 0 ? 1 : -1)); }, { passive: false });
  card.addEventListener('click', (e) => { const b = e.target.closest('[data-act="buy"]'); if (b && selId) buy(selId); const c = e.target.closest('[data-act="closecard"]'); if (c) { selId = null; renderCard(); } });
}
export function setZoom(i, silent) { zi = Math.max(0, Math.min(2, i)); api.onZoom && api.onZoom(zi); }
export const getZoom = () => zi;
export function center() { vx = 0; vy = -8; }
export function showTree() { resize(); if (!running) { running = true; loop(); } renderCard(); }
export function hideTree() { running = false; cancelAnimationFrame(raf); }
export function resize() { const d = window.devicePixelRatio || 1; k = Math.max(1, Math.round(d)); cv.width = Math.floor(cv.clientWidth * d); cv.height = Math.floor(cv.clientHeight * d); ctx.imageSmoothingEnabled = false; d0 = d; }
let d0 = 1;
const sc = () => ZOOMS[zi].s * k;
const toScr = (x, y) => ({ x: Math.round(cv.width / 2 + (x - vx) * sc()), y: Math.round(cv.height / 2 + (y - vy) * sc()) });
function blit(id, frame, wx, wy, w, h) {
  const e = A.byId[id]; if (!e) return; const s = sc(); const t3 = s % 3 === 0; const m = t3 ? 3 : 1; const img = t3 ? A.img3[id] : A.img1[id]; const q = toScr(wx - w / 2, wy - h / 2);
  ctx.drawImage(img, frame * w * m, 0, w * m, h * m, q.x, q.y, w * s, h * s);
}
function seg(x0, y0, x1, y1, th, col) { // axis-aligned world segment, th in native px
  const s = sc(); const a = toScr(Math.min(x0, x1), Math.min(y0, y1)); const w = Math.abs(x1 - x0) * s + th * s, h = Math.abs(y1 - y0) * s + th * s;
  ctx.fillStyle = col; ctx.fillRect(a.x - Math.floor(th / 2) * s, a.y - Math.floor(th / 2) * s, w, h);
}
function route(p, c) { // horizontal first, then vertical => orthogonal elbow
  if (p.x === c.x) return [[p.x, p.y, c.x, c.y]]; return [[p.x, p.y, c.x, p.y], [c.x, p.y, c.x, c.y]];
}
function nodeState(n) { const l = lvl(n.id); if (l > 0) return 'unlocked'; const par = n.parent === 'root' || lvl(n.parent) > 0; return par ? 'reachable' : 'locked'; }

function draw() {
  const W = cv.width, Hh = cv.height, s = sc(); ctx.imageSmoothingEnabled = false; ctx.fillStyle = '#0d0709'; ctx.fillRect(0, 0, W, Hh);
  // faint dot grid for depth
  ctx.fillStyle = '#1a1114'; const g = 24 * s; const o = toScr(0, 0); for (let x = ((o.x % g) + g) % g; x < W; x += g) for (let y = ((o.y % g) + g) % g; y < Hh; y += g) ctx.fillRect(x, y, s, s);
  const ts = Math.max(1, Math.round(s / 2));
  // edges: outline pass then color pass then core pass
  const edges = NODES.map((n) => ({ n, segs: route(P(n.parent), P(n.id)), st: nodeState(n) }));
  for (const e of edges) for (const sg of e.segs) seg(...sg, 4, UI.void);
  for (const e of edges) { const col = e.st === 'locked' ? '#2c2420' : BRANCH_COL[NB[e.n.b].color]; for (const sg of e.segs) seg(...sg, 2, col); }
  for (const e of edges) if (e.st === 'unlocked') for (const sg of e.segs) seg(sg[0], sg[1], sg[2], sg[3], 1, UI.gold);
  // root
  const r = toScr(0, 0); blit('plaque_landmark', 0, 0, 0, 32, 32); txt(ctx, 'CITADEL CORE', r.x, r.y + 20 * s, ts, UI.gold, { align: 'center' });
  // branch headers
  for (const b of BRANCHES) { const ns = NODES.filter((n) => n.b === b.id); const mr = Math.max(...ns.map((n) => n.row)); const hx = b.hub * 79.2; const q = toScr(hx, b.dir * (mr + 1) * 44 - (b.dir < 0 ? 8 : -8)); const w = twidth(ctx, b.label, ts); ctx.fillStyle = '#0d0709'; ctx.fillRect(q.x - w / 2 - 4 * ts, q.y - 2 * ts, w + 8 * ts, 10 * ts); txt(ctx, b.label, q.x, q.y, ts, BRANCH_COL[b.color], { align: 'center' }); }
  // nodes
  for (const n of NODES) {
    const p = P(n.id); const st = nodeState(n); const spr = nodeSprite(n); ctx.globalAlpha = st === 'locked' ? 0.4 : st === 'reachable' ? 0.85 : 1; blit(spr, 0, p.x, p.y, 24, 24); ctx.globalAlpha = 1;
    const q = toScr(p.x, p.y); const l = lvl(n.id);
    txt(ctx, n.b, q.x, q.y - 3 * ts, ts * 2, st === 'locked' ? '#6e5d61' : BRANCH_COL[NB[n.b].color], { align: 'center', shadow: false });
    // pip row (2x2 gold / dim)
    const pw = (n.max * 3 - 1) * s; const px0 = q.x - Math.round(pw / 2), py = q.y + 14 * s; ctx.fillStyle = UI.void; ctx.fillRect(px0 - s, py - s, pw + 2 * s, 4 * s);
    for (let i = 0; i < n.max; i++) { ctx.fillStyle = i < l ? UI.gold : '#3a2930'; ctx.fillRect(px0 + i * 3 * s, py, 2 * s, 2 * s); }
    if (l < n.max) { const c = nodeCost(n, l); const label = String(c.c) + (c.s ? '' : ''); const w = twidth(ctx, label, ts); const ty = q.y + 19 * s; const can = S.coins >= c.c && S.shards >= c.s && canBuy(n);
      ctx.fillStyle = UI.void; ctx.fillRect(q.x - Math.round(w / 2) - 7 * s, ty - s, w + 14 * s + (c.s ? 16 * s : 0), 8 * ts / 2 * 1.3 + 2 * s);
      const ci = A.img3.coin; ctx.drawImage(ci, 0, 0, ci.width, ci.height, q.x - Math.round(w / 2) - 7 * s, ty, 5 * s, 5 * s);
      txt(ctx, label, q.x - Math.round(w / 2) + 0, ty - s, ts, can ? UI.gold : '#6e5d61', { shadow: false, align: 'left' });
      if (c.s) { const si = A.img3.shard; ctx.drawImage(si, 0, 0, si.width, si.height, q.x + Math.round(w / 2) + 2 * s, ty, 5 * s, 5 * s); txt(ctx, String(c.s), q.x + Math.round(w / 2) + 8 * s, ty - s, ts, S.shards >= c.s ? '#b888e8' : '#6e5d61', { shadow: false }); } }
    if (n.id === selId) { const o = 14; const a = toScr(p.x - o, p.y - o); ctx.strokeStyle = UI.goldHi; ctx.lineWidth = s; ctx.strokeRect(a.x + s / 2, a.y + s / 2, 2 * o * s - s, 2 * o * s - s); }
  }
  // purchase flashes
  for (const f of fx) { const q = toScr(f.x, f.y); const a = f.t / 0.5; ctx.globalAlpha = Math.max(0, a); ctx.fillStyle = '#fff6d6'; const R = (1 - a) * 22 * s; if (a > 0.6) ctx.fillRect(q.x - 14 * s, q.y - 14 * s, 28 * s, 28 * s); for (const pt of f.pts) { ctx.fillStyle = pt.c; ctx.fillRect(Math.round(q.x + pt.dx * (1 - a) * 26 * s), Math.round(q.y + pt.dy * (1 - a) * 26 * s), 2 * s, 2 * s); } ctx.globalAlpha = 1; }
}
let lastT = 0;
function loop(t = 0) { if (!running) return; const dt = Math.min(0.05, (t - lastT) / 1000 || 0.016); lastT = t; fx.forEach((f) => { f.t -= dt; }); fx = fx.filter((f) => f.t > 0); draw(); raf = requestAnimationFrame(loop); }
export const _draw = draw;

function worldAt(px, py) { const s = sc(); const r = cv.getBoundingClientRect(); const dx = (px - r.left) * (cv.width / r.width), dy = (py - r.top) * (cv.height / r.height); return { x: vx + (dx - cv.width / 2) / s, y: vy + (dy - cv.height / 2) / s }; }
function hit(px, py) { const w = worldAt(px, py); for (const n of NODES) { const p = P(n.id); if (Math.abs(w.x - p.x) <= 14 && Math.abs(w.y - p.y) <= 14) return n.id; } return null; }
function onDown(e) { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); down = { x: e.clientX, y: e.clientY, moved: false, vx, vy }; if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); down.moved = true; } }
function onMove(e) {
  if (!ptrs.has(e.pointerId)) return; const prev = ptrs.get(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch0 && d / pinch0 > 1.3) { setZoom(zi + 1); pinch0 = d; } else if (pinch0 && d / pinch0 < 0.77) { setZoom(zi - 1); pinch0 = d; } return; }
  if (!down) return; if (!down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 7) return; down.moved = true;
  const s = sc(); const r = cv.getBoundingClientRect(); const f = cv.width / r.width; vx -= (e.clientX - prev.x) * f / s; vy -= (e.clientY - prev.y) * f / s;
  vx = Math.max(-420, Math.min(420, vx)); vy = Math.max(-330, Math.min(330, vy));
}
function onUp(e) { const wasTap = down && !down.moved && ptrs.size === 1; ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch0 = 0; if (wasTap) { const id = hit(e.clientX, e.clientY); selId = id; renderCard(); sfx('equip'); } if (!ptrs.size) down = null; }

export function renderCard() {
  if (!selId) { card.classList.remove('on'); card.innerHTML = ''; return; }
  const n = NODE_BY_ID[selId]; const l = lvl(n.id); const par = n.parent === 'root' ? 'CITADEL CORE' : NODE_BY_ID[n.parent].name; const b = NB[n.b];
  const maxed = l >= n.max; const c = nodeCost(n, l); const can = canBuy(n);
  const ok = can && S.coins >= c.c && S.shards >= c.s;
  const lock = !can && !maxed ? `<div class="req">REQUIRES: ${par}</div>` : '';
  card.innerHTML = `<div class="nc-h"><b style="color:${BRANCH_COL[b.color]}">${n.name} <span class="lv">LV ${l}/${n.max}</span></b><button class="chip" data-act="closecard">X</button></div>
    <div class="nc-b"><div class="now">NOW: ${n.desc(l)}</div>${maxed ? '<div class="nxt">MAXED</div>' : `<div class="nxt">NEXT: ${n.desc(l + 1)}</div>`}${lock}</div>
    ${maxed ? '' : `<button class="cta sm" data-act="buy" ${ok ? '' : 'data-off="1"'}>${l === 0 ? 'UNLOCK' : 'UPGRADE'} ${imgTag('coin', 'ic')}${c.c}${c.s ? ` ${imgTag('shard', 'ic')}${c.s}` : ''}</button>`}`;
  card.classList.add('on');
}
export function buy(id) {
  const n = NODE_BY_ID[id]; const l = lvl(id); if (l >= n.max) return; if (!canBuy(n)) return toast('UNLOCK THE PREVIOUS NODE FIRST'), sfx('err');
  const c = nodeCost(n, l); if (S.coins < c.c || S.shards < c.s) return toast(S.coins < c.c ? 'NOT ENOUGH COINS' : 'NOT ENOUGH SHARDS'), sfx('err');
  S.coins -= c.c; S.shards -= c.s; S.tree[id] = l + 1; save(); sfx('buy'); const p = P(id);
  const pts = Array.from({ length: 12 }, (_, i) => ({ dx: Math.cos(i / 12 * 6.283), dy: Math.sin(i / 12 * 6.283), c: i % 2 ? UI.gold : UI.goldHi }));
  fx.push({ x: p.x, y: p.y, t: 0.5, pts }); api.onChange(); renderCard();
}
export const treeState = () => ({ selId, zi, vx, vy });
export function selectNode(id) { selId = id; renderCard(); }
