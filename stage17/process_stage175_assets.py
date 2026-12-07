#!/usr/bin/env python3
# ORBIT 第 17.5 阶段：新住宅资产（别苑/庄园）入库管线。
# 生成图是纯黑底，改用连通域抠图（scipy label：与边界连通的近黑区域 = 背景），
# 内存占用远低于 rembg/onnx（本机 cell 限额下 rembg 会被 OOM 杀）。
# 之后按既有规格归一化：1024 画布、底边中心锚点 (512, 992)，
# PNG 存 ~/workspace/orbit-assets/stage175/assets，缩到宽 384 WebP q88 入 src/assets
# （与 building_house_starter/garden 的 src 尺寸 384x384 对齐）。
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.expanduser("~/workspace/orbit-assets/stage175/raw")
MID = os.path.expanduser("~/workspace/orbit-assets/stage175/assets")
OUT = os.path.join(ROOT, "src", "assets")
os.makedirs(MID, exist_ok=True)

JOBS = [
    ("media-generation-building-house-villa-01-0-491332b5-b582-4bd4-aa88-fb69278cdef2.webp", "building_house_villa_01"),
    ("media-generation-building-house-manor-01-0-730aa5bc-216a-4e4a-bab4-26f2487dbe7d.webp", "building_house_manor_01"),
]
CANVAS = 1024
ANCHOR_Y = 992
TARGET_W = 384
DARK = 42          # 近黑阈值（max 通道）
RAMP_LO, RAMP_HI = 30, 110  # 边缘去黑边的亮度斜坡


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
    # 边缘 3px 内按亮度斜坡压 alpha，去掉黑边光晕；内部暗部不受影响。
    near = ndimage.binary_dilation(bg, iterations=3) & ~bg
    ramp = np.clip((peak - RAMP_LO) / (RAMP_HI - RAMP_LO), 0.0, 1.0)
    alpha = np.where(near, alpha * ramp, alpha)
    alpha = ndimage.gaussian_filter(alpha, 0.7)
    out = np.dstack([arr.astype(np.uint8), np.clip(alpha, 0, 255).astype(np.uint8)])
    return Image.fromarray(out, "RGBA")


def main():
    only = sys.argv[1] if len(sys.argv) > 1 else ""
    for raw_name, asset_id in JOBS:
        if only and asset_id != only:
            continue
        src = Image.open(os.path.join(RAW, raw_name)).convert("RGB")
        cut = cutout(src)
        bbox = cut.getbbox()
        if not bbox:
            raise SystemExit("empty cutout: " + raw_name)
        cut = cut.crop(bbox)
        scale = min((CANVAS * 0.94) / cut.width, (CANVAS * 0.96) / cut.height)
        nw = max(1, round(cut.width * scale))
        nh = max(1, round(cut.height * scale))
        cut = cut.resize((nw, nh), Image.LANCZOS)
        canvas = Image.new("RGBA", (CANVAS, CANVAS), (0, 0, 0, 0))
        canvas.alpha_composite(cut, (round((CANVAS - nw) / 2), ANCHOR_Y - nh))
        png_path = os.path.join(MID, asset_id + ".png")
        canvas.save(png_path)
        webp = canvas.resize((TARGET_W, TARGET_W), Image.LANCZOS)
        webp_path = os.path.join(OUT, asset_id + ".webp")
        webp.save(webp_path, "WEBP", quality=88, method=6)
        print(asset_id, "ok", webp_path, webp.size)


if __name__ == "__main__":
    sys.exit(main())
