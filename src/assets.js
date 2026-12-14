// Manifest-driven sprite loader. Everything comes from assets/manifest.json.
export const A = { man: null, byId: {}, img1: {}, img3: {}, missing: [] };
const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(src); i.src = src; });
export async function loadAssets(onProgress) {
  const man = await (await fetch('assets/manifest.json')).json();
  A.man = man; man.assets.forEach((e) => { A.byId[e.id] = e; });
  let done = 0; const total = man.assets.length * 2;
  const tick = () => { done++; if (onProgress) onProgress(done / total); };
  const jobs = [];
  for (const e of man.assets) {
    jobs.push(loadImg('assets/3x/' + e.file_1x).then((i) => { A.img3[e.id] = i; tick(); }).catch((s) => { A.missing.push(s); tick(); }));
    jobs.push(loadImg('assets/1x/' + e.file_1x).then((i) => { A.img1[e.id] = i; tick(); }).catch((s) => { A.missing.push(s); tick(); }));
  }
  await Promise.all(jobs);
  return A;
}
export const url3 = (id) => 'assets/3x/' + A.byId[id].file_1x;
export const url1 = (id) => 'assets/1x/' + A.byId[id].file_1x;
export const fsize = (id) => A.byId[id].frame_size;
// z = device px per native px (integer). Uses 3x sprites when z%3==0, else 1x sprites (both are pixel-exact).
export function spr(ctx, id, frame, x, y, z, o = {}) {
  const e = A.byId[id]; if (!e) return;
  const { w, h } = e.frame_size; const t3 = z % 3 === 0; const m = t3 ? 3 : 1; const img = t3 ? A.img3[id] : A.img1[id];
  if (!img) return;
  const dx = Math.round(x) * z, dy = Math.round(y) * z;
  if (o.alpha != null) ctx.globalAlpha = o.alpha;
  if (o.flip) { ctx.save(); ctx.translate(dx + w * z, dy); ctx.scale(-1, 1); ctx.drawImage(img, frame * w * m, 0, w * m, h * m, 0, 0, w * z, h * z); ctx.restore(); }
  else ctx.drawImage(img, frame * w * m, 0, w * m, h * m, dx, dy, w * z, h * z);
  if (o.alpha != null) ctx.globalAlpha = 1;
}
// Pixel-exact discs / rings (scanline rects, zero anti-aliasing).
export function disc(ctx, cx, cy, r, z, color) {
  ctx.fillStyle = color; cx = Math.round(cx); cy = Math.round(cy); r = Math.round(r);
  for (let dy = -r; dy <= r; dy++) { const hw = Math.floor(Math.sqrt(r * r - dy * dy + 0.5)); ctx.fillRect((cx - hw) * z, (cy + dy) * z, (2 * hw + 1) * z, z); }
}
export function ring(ctx, cx, cy, r, z, color, th = 1) {
  ctx.fillStyle = color; cx = Math.round(cx); cy = Math.round(cy); r = Math.round(r); const ri = Math.max(0, r - th);
  for (let dy = -r; dy <= r; dy++) {
    const ho = Math.floor(Math.sqrt(r * r - dy * dy + 0.5)); const hi = Math.abs(dy) <= ri ? Math.floor(Math.sqrt(ri * ri - dy * dy + 0.5)) - 0 : -1;
    if (hi < 0 || Math.abs(dy) > ri) ctx.fillRect((cx - ho) * z, (cy + dy) * z, (2 * ho + 1) * z, z);
    else { ctx.fillRect((cx - ho) * z, (cy + dy) * z, (ho - hi) * z, z); ctx.fillRect((cx + hi + 1) * z, (cy + dy) * z, (ho - hi) * z, z); }
  }
}
