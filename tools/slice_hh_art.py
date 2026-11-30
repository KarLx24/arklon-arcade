"""Slice the OpenArt sheets into Harvest Hollow sprites.

Plot strips -> 4 sprites each on one fixed canvas, all lined up so the
tile's diamond center lands on the same pixel (ANCHOR). Sheets (icons,
scenery) are cut on a 3x2 grid and trimmed.
"""
import json
import os
import sys

import numpy as np
from PIL import Image

RAW = sys.argv[1]
OUT = sys.argv[2]
os.makedirs(OUT, exist_ok=True)

SLAB_W = 160            # plot width in output pixels (tile is 64 wide in game units -> 2.5x)
CANVAS = (220, 300)
ANCHOR = (110, 230)     # diamond center inside the canvas

CROPS = ["radish", "carrot", "blueberry", "strawberry", "tomato", "corn", "moonberry",
         "lavender", "sunflower", "pumpkin", "coffee", "ube", "rice"]


def alpha(im):
    return np.array(im)[:, :, 3]


def runs(mask_cols, min_gap=6):
    """Column runs of non-empty columns; merges gaps smaller than min_gap."""
    idx = np.where(mask_cols)[0]
    out = []
    if len(idx) == 0:
        return out
    s = p = idx[0]
    for i in idx[1:]:
        if i - p > min_gap:
            out.append((s, p + 1))
            s = i
        p = i
    out.append((s, p + 1))
    return out


def split_strip(im):
    a = alpha(im)
    cols = (a > 40).sum(axis=0) > 2
    rs = runs(cols, 8)
    rs = sorted(rs, key=lambda r: r[1] - r[0], reverse=True)[:4]
    rs.sort()
    if len(rs) != 4:
        raise SystemExit(f"expected 4 parts, got {len(rs)}")
    parts = []
    for x0, x1 in rs:
        sub = im.crop((x0, 0, x1, im.height))
        bb = sub.getbbox()
        parts.append(sub.crop(bb))
    return parts


def bottom_center_x(part):
    a = alpha(part)
    h = a.shape[0]
    rows = a[int(h * 0.8):]
    xs = np.where((rows > 40).any(axis=0))[0]
    return (xs[0] + xs[-1] + 1) / 2.0


def place(part, scale, thickness_src):
    w = max(1, round(part.width * scale))
    h = max(1, round(part.height * scale))
    p = part.resize((w, h), Image.LANCZOS)
    cx = bottom_center_x(part) * scale
    # bottom of the sprite is the slab's lowest point; diamond center sits above it
    center_y_in_part = h - thickness_src * scale - SLAB_W / 4.0
    canvas = Image.new("RGBA", CANVAS, (0, 0, 0, 0))
    canvas.alpha_composite(p, (round(ANCHOR[0] - cx), round(ANCHOR[1] - center_y_in_part)))
    return canvas


def do_strip(name, out_names):
    im = Image.open(os.path.join(RAW, f"{name}.png")).convert("RGBA")
    parts = split_strip(im)
    base = parts[0]                       # stage 1 has no plants: gives slab size
    w1, h1 = base.size
    scale = SLAB_W / w1
    thickness = max(0.0, h1 - w1 / 2.0)
    for part, out in zip(parts, out_names):
        place(part, scale, thickness).save(os.path.join(OUT, out), optimize=True)


def do_grid(name, names, cols=3, rows=2, max_side=None):
    im = Image.open(os.path.join(RAW, f"{name}.png")).convert("RGBA")
    cw, ch = im.width / cols, im.height / rows
    for i, n in enumerate(names):
        if not n:
            continue
        c, r = i % cols, i // cols
        cell = im.crop((round(c * cw), round(r * ch), round((c + 1) * cw), round((r + 1) * ch)))
        cell = cell.crop(cell.getbbox())
        if max_side and max(cell.size) > max_side:
            f = max_side / max(cell.size)
            cell = cell.resize((round(cell.width * f), round(cell.height * f)), Image.LANCZOS)
        cell.save(os.path.join(OUT, n), optimize=True)


for c in CROPS:
    do_strip(c, [f"{c}_{i}.png" for i in range(4)])
do_strip("plots", ["plowed_0.png", "plowed_1.png", "withered_0.png", "withered_1.png"])
do_grid("icons", ["coin.png", "acorn.png", "star.png", "can.png", "shovel.png", "seeds.png"], max_side=96)
do_grid("scenery", ["tree_apple.png", "tree_pine.png", "tree_oak.png", "bush.png", "hay.png", "sign.png"], max_side=260)

barn = Image.open(os.path.join(RAW, "barn.png")).convert("RGBA")
barn = barn.crop(barn.getbbox())
f = 340 / barn.width
barn.resize((340, round(barn.height * f)), Image.LANCZOS).save(os.path.join(OUT, "barn.png"), optimize=True)

grass = Image.open(os.path.join(RAW, "grass.png")).convert("RGB").resize((512, 512), Image.LANCZOS)
grass.save(os.path.join(OUT, "grass.png"), optimize=True)

json.dump({"canvas": CANVAS, "anchor": ANCHOR, "slab_w": SLAB_W}, open(os.path.join(OUT, "layout.json"), "w"))
print("ok", len(os.listdir(OUT)), "files")
