#!/usr/bin/env python3
"""Render the 6-branch orthogonal skill tree reference PNG from src/data.js using the real node sprites in assets/3x."""
import argparse, json, subprocess, sys
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
DUMP = """
import {BRANCHES,NODES,nodePos,nodeSprite,BRANCH_COL,BRANCH_DIM} from './src/data.js';
const out={branches:BRANCHES.map(b=>({...b,col:BRANCH_COL[b.color]})),nodes:NODES.map(n=>({id:n.id,name:n.name,parent:n.parent,b:n.b,max:n.max,cost:n.cost,sprite:nodeSprite(n),...nodePos(n)}))};
console.log(JSON.stringify(out));
"""

def hexc(h): h = h.lstrip('#'); return tuple(int(h[i:i+2], 16) for i in (0, 2, 4)) + (255,)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=str(ROOT / 'docs' / 'skill_tree.png')); ap.add_argument('--scale', type=int, default=3)
    a = ap.parse_args()
    g = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', DUMP], cwd=ROOT))
    s = a.scale; pad = 60
    xs = [n['x'] for n in g['nodes']]; ys = [n['y'] for n in g['nodes']]
    x0, x1, y0, y1 = min(xs) - pad, max(xs) + pad, min(ys) - pad, max(ys) + pad
    img = Image.new('RGBA', ((x1 - x0) * s, (y1 - y0) * s), hexc('#0d0709')); d = ImageDraw.Draw(img)
    P = lambda x, y: ((x - x0) * s, (y - y0) * s)
    pos = {n['id']: (n['x'], n['y']) for n in g['nodes']}; pos['root'] = (0, 0)
    col = {b['id']: hexc(b['col']) for b in g['branches']}
    def seg(p, q, th, c):
        (ax, ay), (bx, by) = P(*p), P(*q); h = th * s // 2
        d.rectangle([min(ax, bx) - h, min(ay, by) - h, max(ax, bx) + h + s - 1, max(ay, by) + h + s - 1], fill=c)
    def route(p, q): return [(p, q)] if p[0] == q[0] else [(p, (q[0], p[1])), ((q[0], p[1]), q)]
    for n in g['nodes']:
        for sg in route(pos[n['parent']], pos[n['id']]): seg(*sg, 4, hexc('#090608'))
    for n in g['nodes']:
        for sg in route(pos[n['parent']], pos[n['id']]): seg(*sg, 2, col[n['b']])
    def blit(rel, x, y):
        im = Image.open(ROOT / 'assets' / '3x' / rel).convert('RGBA')
        if s != 3: im = im.resize((im.width // 3 * s, im.height // 3 * s), Image.NEAREST)
        img.alpha_composite(im, (int(P(x, y)[0] - im.width // 2), int(P(x, y)[1] - im.height // 2)))
    blit('ui/frames/plaque_landmark.png', 0, 0)
    man = {m['id']: m for m in json.loads((ROOT / 'assets' / 'manifest.json').read_text())['assets']}
    for n in g['nodes']:
        blit(man[n['sprite']]['file_1x'], n['x'], n['y'])
        px0 = n['x'] - (n['max'] * 3 - 1) // 2
        for i in range(n['max']):
            X, Y = P(px0 + i * 3, n['y'] + 14); d.rectangle([X, Y, X + 2 * s - 1, Y + 2 * s - 1], fill=hexc('#3a2930'))
    out = Path(a.out); out.parent.mkdir(parents=True, exist_ok=True); img.save(out)
    print(json.dumps({'png': str(out), 'size': list(img.size), 'nodes': len(g['nodes']), 'branches': len(g['branches'])}))

if __name__ == '__main__': sys.exit(main())
