#!/usr/bin/env python3
# ORBIT 第 18.2 阶段：美术重构素材入库管线。
# - 草地纹理：生成图全幅即纹理，缩到 512 直接转 WebP（c2 替换旧 c 的点阵纹理）。
# - 物体/植被/家具：生成图为纯黑底，用连通域抠图（与 stage181 同法），归一化到
#   1024 画布底边中心锚点 (512, 992)，再缩宽转 WebP 入 src/assets。
# - 装饰合成图：一张图四簇，按连通域分件、按质心位置分类（左上草簇/右上花丛/
#   左下碎石/右下落叶），各自抠图后小尺寸入库。
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.expanduser("~/workspace/orbit-assets/stage182/raw")
MID = os.path.expanduser("~/workspace/orbit-assets/stage182/assets")
OUT = os.path.join(ROOT, "src", "assets")
os.makedirs(MID, exist_ok=True)

CANVAS = 1024
ANCHOR_Y = 992
DARK = 42
RAMP_LO, RAMP_HI = 30, 110


def raw_file(tag):
    for name in sorted(os.listdir(RAW)):
        if ("-" + tag + "-") in name and name.endswith(".webp"):
            return os.path.join(RAW, name)
    raise SystemExit("raw not found: " + tag)


def cutout(img):
    arr = np.asarray(img).astype(np.int32)
    peak = arr.max(axis=2)
    dark = peak < DARK
    labels, count = ndimage.label(dark)
    border = set(np.unique(np.concatenate([
        labels[0, :], labels[-1, :], labels[:, 0], labels[:, -1]
    ]))) - {0}
    bg = np.isin(labels, list(border)) if border else np.zeros_like(dark)
    alpha = np.where(bg, 0, 255).astype(np.float32)
    near = ndimage.binary_dilation(bg, iterations=3) & ~bg
    ramp = np.clip((peak - RAMP_LO) / (RAMP_HI - RAMP_LO), 0.0, 1.0)
    alpha = np.where(near, alpha * ramp, alpha)
    alpha = ndimage.gaussian_filter(alpha, 0.7)
    out = np.dstack([arr.astype(np.uint8), np.clip(alpha, 0, 255).astype(np.uint8)])
    return Image.fromarray(out, "RGBA")


def place_on_canvas(cut, target_w, asset_id):
    bbox = cut.getbbox()
    if not bbox:
        raise SystemExit("empty cutout: " + asset_id)
    cut = cut.crop(bbox)
    scale = min(CANVAS / cut.width, (ANCHOR_Y - 20) / cut.height, 1.6)
    if scale != 1.0:
        cut = cut.resize((max(1, round(cut.width * scale)), max(1, round(cut.height * scale))), Image.LANCZOS)
    canvas = Image.new("RGBA", (CANVAS, CANVAS), (0, 0, 0, 0))
    canvas.alpha_composite(cut, ((CANVAS - cut.width) // 2, ANCHOR_Y - cut.height))
    canvas.save(os.path.join(MID, asset_id + ".png"))
    final = canvas.resize((target_w, target_w), Image.LANCZOS)
    dest = os.path.join(OUT, asset_id + ".webp")
    final.save(dest, "WEBP", quality=88)
    print(asset_id, "->", os.path.getsize(dest), "bytes")


def grass(tag, asset_id, replace=False):
    src = Image.open(raw_file(tag)).convert("RGB")
    tex = src.resize((512, 512), Image.LANCZOS)
    tex.save(os.path.join(MID, asset_id + ".png"))
    dest = os.path.join(OUT, asset_id + ".webp")
    tex.save(dest, "WEBP", quality=86)
    print(asset_id, "->", os.path.getsize(dest), "bytes", "(replace)" if replace else "")


def decor_sheet():
    # 合成图四簇彼此分离、各自落在一个象限内（落叶/碎石由多个小件组成，
    # 连通域会拆碎，故按象限切分后逐象限抠图，象限内再取 alpha 包围盒）。
    src = Image.open(raw_file("decor-sheet")).convert("RGB")
    hw, hh = src.width // 2, src.height // 2
    quads = {
        "tuft": (0, 0, hw, hh), "flower": (hw, 0, src.width, hh),
        "pebble": (0, hh, hw, src.height), "leaf": (hw, hh, src.width, src.height),
    }
    ids = {"tuft": "decor_tuft_01", "flower": "decor_flower_01",
           "pebble": "decor_pebble_01", "leaf": "decor_leaf_01"}
    for key, box in quads.items():
        cut = cutout(src.crop(box))
        bbox = cut.getbbox()
        if not bbox:
            raise SystemExit("empty decor: " + key)
        cut = cut.crop(bbox)
        cut.save(os.path.join(MID, ids[key] + ".png"))
        target = 176
        scale = target / cut.width
        final = cut.resize((target, max(1, round(cut.height * scale))), Image.LANCZOS)
        dest = os.path.join(OUT, ids[key] + ".webp")
        final.save(dest, "WEBP", quality=88)
        print(ids[key], "->", os.path.getsize(dest), "bytes", final.size)


def main():
    only = sys.argv[1] if len(sys.argv) > 1 else ""
    jobs = []
    def add(name, fn):
        if not only or only == name:
            jobs.append(fn)
    add("grass", lambda: (grass("grass-c2", "terrain_top_grass_c", replace=True),
                          grass("grass-d", "terrain_top_grass_d"),
                          grass("grass-e", "terrain_top_grass_e"),
                          grass("grass-f", "terrain_top_grass_f")))
    add("decor", decor_sheet)
    for tag, asset_id, width in [
        ("prop-bed", "prop_bed_01", 384),
        ("prop-sofa", "prop_sofa_01", 384),
        ("prop-shelf", "prop_shelf_01", 384),
        ("prop-kitchen", "prop_kitchen_01", 384),
        ("plant-oak", "plant_tree_oak_01", 512),
        ("plant-bush", "plant_bush_01", 384),
        ("prop-rock", "prop_rock_01", 384),
    ]:
        add(asset_id, (lambda t, a, w: lambda: place_on_canvas(cutout(Image.open(raw_file(t)).convert("RGB")), w, a))(tag, asset_id, width))
    for fn in jobs:
        fn()


if __name__ == "__main__":
    main()
