// UI helpers: 9-slice sources cleaned of baked-in text, pixel text, audio, toasts.
import { A, url3 } from './assets.js';
import { ELEM_COL, UI } from './data.js';

export const SOCKETS = [[36, 0], [64, 14], [72, 44], [52, 68], [20, 68], [2, 44], [8, 14]]; // top-left of each 24x24 socket in tower_stage_N (96x96)

function cleaned(id, cap, srcCol) {
  const img = A.img3[id]; const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(img, 0, 0);
  const w = img.width / 3, h = img.height / 3;
  x.drawImage(img, srcCol * 3, 0, 3, h * 3, cap * 3, 0, (w - cap * 2) * 3, h * 3);
  return c;
}
export const sheet = {}; // cleaned canvases for HUD use
export function initUI() {
  const root = document.documentElement.style;
  const set = (name, c) => root.setProperty(name, `url(${c.toDataURL()})`);
  const cta = cleaned('cta_primary', 5, 8); set('--cta', cta);
  set('--tabA', cleaned('tab_active', 5, 6)); set('--tabI', cleaned('tab_inactive', 5, 6));
  const bar = cleaned('bar_xp', 3, 46); sheet.bar = bar; set('--bar', bar);
  ['panel_dark', 'plaque_landmark', 'tooltip_box', 'slot_inactive', 'slot_hover', 'slot_selected_gold'].forEach((id) => root.setProperty('--' + id.replace(/_/g, '-'), `url(${new URL(url3(id), document.baseURI).href})`));
  // sample bar fill colors from the real sprites
  const px = (id) => { const c = document.createElement('canvas'); c.width = 1; c.height = 1; const x = c.getContext('2d'); x.drawImage(A.img1[id], 10, 5, 1, 1, 0, 0, 1, 1); const d = x.getImageData(0, 0, 1, 1).data; return `rgb(${d[0]},${d[1]},${d[2]})`; };
  sheet.hpCol = px('bar_hp'); sheet.cdCol = px('bar_cooldown'); sheet.xpCol = px('bar_xp');
}
// Canvas text with the bundled 4x5 pixel font. ts = integer scale (font px = 8*ts*k).
export function txt(ctx, s, x, y, ts, color, o = {}) {
  const px = 8 * ts; ctx.font = `${px}px Pix45`; ctx.textBaseline = 'alphabetic'; ctx.textAlign = o.align || 'left';
  const by = Math.round(y) + 6 * ts;
  if (o.shadow !== false) { ctx.fillStyle = UI.void; ctx.fillText(s, Math.round(x) + ts, by + ts); }
  ctx.fillStyle = color; ctx.fillText(s, Math.round(x), by);
}
export const twidth = (ctx, s, ts) => { ctx.font = `${8 * ts}px Pix45`; return Math.ceil(ctx.measureText(s).width); };
export function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
export const imgTag = (id, cls = '', size3 = true) => `<img class="px ${cls}" src="${size3 ? 'assets/3x/' : 'assets/1x/'}${A.byId[id].file_1x}" alt="" draggable="false">`;
export const elemBadge = (e) => imgTag('badge_' + e, 'badge');
export function toast(msg, ms = 1600) {
  const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('on'), ms);
}
export { ELEM_COL };

// ---- audio (square-wave blips, no files) ----
let ac = null; export const audio = { mute: false };
export function sfx(kind) {
  if (audio.mute) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
    const P = { hit: [180, 0.04, 'square', 0.04], strike: [90, 0.12, 'square', 0.08], coin: [880, 0.07, 'square', 0.05], buy: [660, 0.18, 'square', 0.07], equip: [440, 0.1, 'square', 0.06], burst: [60, 0.35, 'sawtooth', 0.1], win: [784, 0.5, 'square', 0.07], lose: [110, 0.6, 'sawtooth', 0.08], boss: [70, 0.4, 'square', 0.09], err: [140, 0.1, 'square', 0.05] }[kind];
    if (!P) return; const o = ac.createOscillator(), g = ac.createGain(); o.type = P[2]; o.frequency.value = P[0];
    if (kind === 'buy' || kind === 'win') o.frequency.setValueAtTime(P[0] * 1.5, ac.currentTime + P[1] * 0.4);
    g.gain.setValueAtTime(P[3], ac.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + P[1]);
    o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + P[1]);
  } catch (e) { /* audio unavailable */ }
}
