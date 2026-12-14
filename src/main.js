import { loadAssets, A } from './assets.js';
import { LEVELS, RAR_COL } from './data.js';
import { S, load, save, reset, cardMeta } from './state.js';
import { initUI, imgTag, sfx, toast, audio } from './ui.js';
import { Game } from './game.js';
import { initEquip, render as renderEquip, summon } from './equip.js';
import { initTree, showTree, hideTree, resize as resizeTree, setZoom, getZoom, center, renderCard } from './tree.js';

const $ = (s) => document.querySelector(s);
let game, drawer = null, rstArm = 0;

function refreshTop() {
  $('#coins').textContent = S.coins; $('#crowns').textContent = S.crowns; $('#shards').textContent = S.shards;
  const L = $('#levels'); const run = game && game.mode === 'run';
  L.innerHTML = LEVELS.map((lv) => { const lock = S.unlocked < lv.id; const on = S.level === lv.id; return `<button class="lvl ${on ? 'on' : ''} ${lock ? 'lock' : ''}" data-l="${lv.id}">${on ? lv.name : ['I', 'II', 'III'][lv.id - 1]}</button>`; }).join('');
  const sb = $('#btn-siege'); sb.textContent = run ? 'RETREAT' : 'SIEGE'; sb.classList.toggle('run', run);
  $('#btn-snd').textContent = audio.mute ? 'MUTE' : 'SND';
  $('#btn-slots').classList.toggle('hint', S.inv.length === 0 || S.slots.every((u) => !u));
}
function freeRect() {
  const W = innerWidth, H = innerHeight; const top = $('#top').getBoundingClientRect().bottom; const dk = $('#dock').getBoundingClientRect(); const land = innerWidth > innerHeight;
  return land ? { l: 0, t: top, r: dk.left - 4, b: H - 6 } : { l: 0, t: top, r: W, b: dk.top - 4 };
}
function openDrawer(name) {
  if (drawer === name) return closeDrawer(); closeDrawer(true); drawer = name; const d = $('#drawer-' + name); d.classList.add('open'); d.setAttribute('aria-hidden', 'false'); game.paused = true;
  if (name === 'slots') renderEquip(); else { resizeTree(); showTree(); } sfx('equip');
}
function closeDrawer(silent) {
  if (!drawer) return; $('#drawer-' + drawer).classList.remove('open'); $('#drawer-' + drawer).setAttribute('aria-hidden', 'true'); if (drawer === 'skills') hideTree(); drawer = null; game.paused = false;
  if (!silent) { game.loadout && game.mode === 'idle' && game.loadout(); refreshTop(); }
}
function onChange() { if (game.mode === 'idle') game.loadout(); refreshTop(); }
function showResult(r) {
  const lv = LEVELS[r.level - 1]; const drops = r.drops.map((id) => `<div class="tip" style="padding:0;border-width:3px;border-image:none;border:3px solid ${RAR_COL[cardMeta(id).tier]}">${imgTag(id)}</div>`).join('');
  const next = r.win && r.level < 3;
  $('#result-box').innerHTML = `<h2 class="${r.win ? '' : 'bad'}">${r.win ? 'VICTORY' : 'TOWER FALLEN'}</h2><div>${lv.name}</div>
    <div class="row"><span>${imgTag('coin', 'ic')} +${r.coins}</span><span style="color:#f0c858">${r.newBest ? 'NEW BEST ' : 'BEST '}${r.win ? 'BOSS' : 'WAVE ' + r.best}</span><span>KILLS ${r.kills}</span><span>${Math.round(r.time)}S</span></div>
    ${r.win && r.first ? `<div class="row" style="color:#f0c858">${imgTag('crown', 'ic')} BOSS DOWN +1 CROWN${next ? ' - NEXT LEVEL UNLOCKED' : ''}</div>` : ''}
    ${!r.win ? '<div class="row">DEFEAT THE BOSS TO UNLOCK THE NEXT LEVEL</div>' : ''}
    ${drops ? `<div class="drops">${drops}</div>` : ''}
    <div class="row"><button class="cta sm" data-r="retry">RETRY</button>${next ? '<button class="cta sm" data-r="next">NEXT LEVEL</button>' : ''}<button class="cta sm alt" data-r="close">CLOSE</button></div>`;
  $('#result').classList.add('on'); refreshTop();
}
function welcome() {
  if (S.inv.length || S.summoned) return;
  $('#result-box').innerHTML = `<h2>YOUR TOWER IS EMPTY</h2><div class="row">YOU START WITH NO HEROES. RECRUIT YOUR FIRST HERO FOR FREE, THEN PLACE IT IN ONE OF THE 7 SOCKETS.</div><div class="row"><button class="cta sm" data-r="first">RECRUIT FIRST HERO</button><button class="cta sm alt" data-r="later">LATER</button></div><div class="by">CREATED BY IKHSAM FADILAH</div>`;
  $('#result').classList.add('on');
}
function bind() {
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  $('#btn-slots').onclick = () => openDrawer('slots'); $('#btn-skills').onclick = () => openDrawer('skills');
  document.querySelectorAll('[data-close]').forEach((b) => { b.onclick = () => closeDrawer(); });
  $('#btn-siege').onclick = () => { closeDrawer(true); game.paused = false; sfx('equip'); if (game.mode === 'run') { game.stop(); } else { if (!S.slots.some(Boolean)) toast('TOWER EMPTY - ONLY THE TOWER BOLT FIGHTS. RECRUIT A HERO IN SLOTS', 2600); game.startRun(S.level); } refreshTop(); };
  $('#levels').onclick = (e) => { const b = e.target.closest('.lvl'); if (!b) return; const id = +b.dataset.l; if (game.mode === 'run') return toast('RETREAT FIRST TO SWITCH LEVEL'); if (S.unlocked < id) return toast('DEFEAT THE BOSS OF THE PREVIOUS LEVEL'), sfx('err'); S.level = id; game.lv = LEVELS[id - 1]; game.bg = null; save(); refreshTop(); sfx('equip'); };
  $('#btn-snd').onclick = () => { audio.mute = !audio.mute; S.mute = audio.mute; save(); refreshTop(); sfx('equip'); };
  $('#btn-rst').onclick = () => { if (!rstArm) { rstArm = 1; $('#btn-rst').textContent = 'SURE?'; setTimeout(() => { rstArm = 0; $('#btn-rst').textContent = 'RST'; }, 3000); return; } reset(); location.reload(); };
  document.querySelectorAll('.zc').forEach((b) => { b.onclick = () => setZoom(+b.dataset.z); });
  $('#btn-center').onclick = () => { center(); sfx('equip'); };
  $('#result').onclick = (e) => { const b = e.target.closest('[data-r]'); if (!b) return; $('#result').classList.remove('on'); const r = b.dataset.r;
    if (r === 'first') { $('#result').classList.remove('on'); openDrawer('slots'); summon(); return; }
    if (r === 'later') { $('#result').classList.remove('on'); return; }
    if (r === 'retry') { game.startRun(game.lv.id); } else if (r === 'next') { S.level = Math.min(3, game.lv.id + 1); game.lv = LEVELS[S.level - 1]; game.bg = null; game.startRun(S.level); } else game.stop(); save(); refreshTop(); };
  addEventListener('resize', onResize); addEventListener('orientationchange', () => setTimeout(onResize, 120));
}
function onResize() { game.resize(); if (drawer === 'skills') resizeTree(); }
async function boot() {
  const msg = $('#splash-msg'), bar = $('#splash-bar');
  load(); audio.mute = !!S.mute; S.level = Math.min(S.level, S.unlocked);
  try { await document.fonts.load('16px Pix45'); } catch (e) { /* font optional */ }
  await loadAssets((p) => { bar.style.width = Math.round(p * 100) + '%'; });
  if (A.missing.length) { msg.textContent = 'MISSING ASSETS: ' + A.missing.length; console.error('missing assets', A.missing); }
  initUI();
  game = new Game($('#arena'), { freeRect, toast, onEnd: showResult, onState: refreshTop });
  game.lv = LEVELS[S.level - 1]; game.loadout();
  initEquip($('#slots-body'), { onChange });
  initTree($('#treecv'), $('#nodecard'), { onChange, onZoom: (z) => document.querySelectorAll('.zc').forEach((b) => b.classList.toggle('on', +b.dataset.z === z)) });
  bind(); refreshTop(); game.resize();
  welcome(); window.__game = game; window.__S = S; window.__ready = true;
  $('#splash').classList.add('off');
  let last = performance.now(), acc = 0;
  const loop = (t) => { const dt = (t - last) / 1000; last = t; game.frame(dt); acc += dt; if (acc > 0.25) { acc = 0; $('#coins').textContent = S.coins; $('#shards').textContent = S.shards; $('#crowns').textContent = S.crowns; } requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  if ('serviceWorker' in navigator && location.protocol.startsWith('http') && location.hostname !== 'localhost') navigator.serviceWorker.register('sw.js').catch(() => {});
}
boot().catch((e) => { console.error(e); const m = document.getElementById('splash-msg'); if (m) m.textContent = 'ERROR ' + e.message; });
