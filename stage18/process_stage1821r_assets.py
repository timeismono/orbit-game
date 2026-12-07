#!/usr/bin/env python3
# ORBIT 第 18.2.1 第二轮：新植被素材入库管线（芦苇/蕨）。
# 与 stage182 同法：生成图纯黑底 → 连通域抠图 → 1024 画布底边中心锚点
# (512, 992) → 缩宽 384 WebP 入 src/assets。芦苇供河岸装饰层专用
# （plant_reed_01），蕨供普通地表装饰群落（plant_fern_01）。
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.expanduser("~/workspace/orbit-assets/stage1821r/raw")
OUT = os.path.join(ROOT, "src", "assets")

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


def place(tag, asset_id, target_w=384):
    src = Image.open(raw_file(tag)).convert("RGB")
    cut = cutout(src)
    bbox = cut.getbbox()
    if not bbox:
        raise SystemExit("empty cutout: " + asset_id)
    cut = cut.crop(bbox)
    scale = min(CANVAS / cut.width, (ANCHOR_Y - 20) / cut.height, 1.6)
    if scale != 1.0:
        cut = cut.resize((max(1, round(cut.width * scale)), max(1, round(cut.height * scale))), Image.LANCZOS)
    canvas = Image.new("RGBA", (CANVAS, CANVAS), (0, 0, 0, 0))
    canvas.alpha_composite(cut, ((CANVAS - cut.width) // 2, ANCHOR_Y - cut.height))
    final = canvas.resize((target_w, target_w), Image.LANCZOS)
    dest = os.path.join(OUT, asset_id + ".webp")
    final.save(dest, "WEBP", quality=88)
    print(asset_id, "->", os.path.getsize(dest), "bytes", final.size)


if __name__ == "__main__":
    place("reed", "plant_reed_01")
    place("fern", "plant_fern_01")
