"""Cut the farmer sprite sheet (4x3 grid from OpenArt) into frames.

Row 1: walk toward camera (4), row 2: walk away (4), row 3: hoe, seeds, basket, wave.
All frames get one shared scale and one shared canvas, feet at the same spot.
Usage: python3 slice_hh_hero.py sheet.png out_dir prefix
"""
import json
import os
import sys

import numpy as np
from PIL import Image

src, out, prefix = sys.argv[1], sys.argv[2], sys.argv[3]
NAMES = ["walk_front_0", "walk_front_1", "walk_front_2", "walk_front_3",
         "walk_back_0", "walk_back_1", "walk_back_2", "walk_back_3",
         "act_hoe", "act_seeds", "act_basket", "act_wave"]
CANVAS_H = 190

im = Image.open(src).convert("RGBA")
cw, ch = im.width / 4, im.height / 3
cells = []
for i, n in enumerate(NAMES):
    c, r = i % 4, i // 4
    cell = im.crop((round(c * cw), round(r * ch), round((c + 1) * cw), round((r + 1) * ch)))
    a = np.array(cell)[:, :, 3]
    a[a < 24] = 0                      # drop faint haze so bboxes are tight
    cell.putalpha(Image.fromarray(a))
    cell = cell.crop(cell.getbbox())
    # feet x = centre of the lowest 8% of the sprite (the shadow / boots)
    aa = np.array(cell)[:, :, 3]
    rows = aa[int(cell.height * 0.92):]
    xs = np.where((rows > 40).any(axis=0))[0]
    fx = (xs[0] + xs[-1] + 1) / 2.0
    cells.append((n, cell, fx))

ref = max(c.height for n, c, _ in cells if n.startswith("walk"))
tallest = max(c.height for _, c, _ in cells)
k = (CANVAS_H - 4) / tallest
half_w = max(max(fx, c.width - fx) for _, c, fx in cells) * k
W = int(half_w * 2) + 4
os.makedirs(out, exist_ok=True)
for n, cell, fx in cells:
    w, h = round(cell.width * k), round(cell.height * k)
    p = cell.resize((w, h), Image.LANCZOS)
    cv = Image.new("RGBA", (W, CANVAS_H), (0, 0, 0, 0))
    cv.alpha_composite(p, (round(W / 2 - fx * k), CANVAS_H - 2 - h))
    cv.save(os.path.join(out, f"{prefix}_{n}.png"), optimize=True)
json.dump({"w": W, "h": CANVAS_H, "walk_h": round(ref * k)}, open(os.path.join(out, f"{prefix}.json"), "w"))
print(prefix, W, CANVAS_H, "walk height", round(ref * k))
