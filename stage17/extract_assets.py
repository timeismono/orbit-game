#!/usr/bin/env python3
# ORBIT 第 17.2 阶段：从 stage17/iso-standalone.html 的 ASSET_DATA 提取内嵌 WebP，
# 拆分为 src/assets/<name>.webp 独立资源，并生成 src/assets/manifest.json。
# 另从 ~/workspace/orbit-assets/batch1/assets 补转 standalone 未含的 3 张
# （仓库、桌椅、邮箱），供引擎 shape 映射使用，manifest 里以 source 字段区分。
import base64
import io
import json
import os
import re

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STANDALONE = os.path.join(ROOT, "stage17", "iso-standalone.html")
BATCH1 = os.path.expanduser("~/workspace/orbit-assets/batch1/assets")
OUT = os.path.join(ROOT, "src", "assets")
os.makedirs(OUT, exist_ok=True)

# id -> (footprint_w, footprint_h, layer, blocks, deck, iw, animation, extra)
SPEC = {
    "terrain_grass_flat_01":    (1, 1, "terrain",   False, False, 1.0, "static", {}),
    "terrain_grass_flower_01":  (1, 1, "terrain",   False, False, 1.0, "static", {}),
    "terrain_grass_plain_01":   (1, 1, "terrain",   False, False, 1.0, "static", {}),
    "terrain_path_stone_01":    (1, 1, "terrain",   False, False, 1.0, "static", {}),
    "building_house_starter_01": (4, 3, "building", True,  False, 4.6, "static", {}),
    "building_house_garden_01":  (4, 3, "building", True,  False, 4.6, "static", {}),
    "building_postoffice_01":    (2, 2, "building", True,  False, 2.5, "static", {}),
    "building_workshop_01":      (4, 2, "building", True,  False, 4.6, "static", {}),
    "building_warehouse_01":     (2, 2, "building", True,  False, 2.3, "static", {}),
    "plant_tree_fruit_round_01": (1, 1, "plant",    True,  False, 1.5, "static", {}),
    "plant_tree_pine_01":        (1, 1, "plant",    True,  False, 1.3, "static", {}),
    "plant_tree_willow_01":      (1, 1, "plant",    True,  False, 1.7, "static", {}),
    "plant_flowerbed_01":        (1, 1, "plant",    True,  False, 1.6, "static", {}),
    "prop_fence_wood_01":        (1, 1, "furniture", True, False, 1.1, "static", {}),
    "prop_bench_01":             (2, 1, "furniture", True, False, 1.9, "static", {}),
    "prop_lamp_garden_01":       (1, 1, "furniture", True, False, 0.7, "static", {}),
    "prop_catbed_01":            (1, 1, "furniture", True, False, 1.0, "static", {}),
    "prop_mailbox_01":           (1, 1, "furniture", True, False, 0.8, "static", {}),
    "prop_table_chair_01":       (1, 1, "furniture", True, False, 1.4, "static", {}),
    "prop_bridge_wood_01":       (3, 1, "furniture", False, True, 2.7, "static",
                                  {"deckLine": {"base": 0.655, "dip": 0.14}}),
    "char_boy_idle_front":  (1, 1, "character", False, False, 0.9, "static-frame",
                             {"character": "boy", "frameRole": "idle"}),
    "char_boy_walk_front":  (1, 1, "character", False, False, 0.9, "static-frame",
                             {"character": "boy", "frameRole": "walk"}),
    "char_girl_idle_front": (1, 1, "character", False, False, 0.9, "static-frame",
                             {"character": "girl", "frameRole": "idle"}),
    "char_girl_walk_front": (1, 1, "character", False, False, 0.9, "static-frame",
                             {"character": "girl", "frameRole": "walk"}),
    "char_cat_sit_front":   (1, 1, "character", False, False, 0.7, "static-frame",
                             {"character": "cat", "frameRole": "sit"}),
}
EXTRA_FROM_BATCH1 = ["building_warehouse_01", "prop_table_chair_01", "prop_mailbox_01"]


def entry(asset_id, file_name, width, height, source):
    fw, fh, layer, blocks, deck, iw, animation, extra = SPEC[asset_id]
    item = {
        "id": asset_id,
        "file": file_name,
        "href": "/world/assets/" + file_name,
        "width": width,
        "height": height,
        "footprint": {"w": fw, "h": fh},
        "iw": iw,
        "anchor": "bottom-center",
        "layer": layer,
        "facing": "south",
        "collision": {"blocks": blocks, "deck": deck},
        "animation": animation,
        "source": source,
    }
    item.update(extra)
    return item


def main():
    html = open(STANDALONE, encoding="utf-8").read()
    m = re.search(r"const ASSET_DATA = (\{.*?\});\n", html, re.S)
    data = json.loads(m.group(1))
    manifest = []
    for png_name in sorted(data):
        raw = base64.b64decode(data[png_name].split(",", 1)[1])
        asset_id = png_name[:-4] if png_name.endswith(".png") else png_name
        file_name = asset_id + ".webp"
        with open(os.path.join(OUT, file_name), "wb") as fh:
            fh.write(raw)
        im = Image.open(io.BytesIO(raw))
        manifest.append(entry(asset_id, file_name, im.width, im.height, "standalone"))
    for asset_id in EXTRA_FROM_BATCH1:
        src_png = os.path.join(BATCH1, asset_id + ".png")
        im = Image.open(src_png).convert("RGBA")
        im.thumbnail((384, 384))
        buf = io.BytesIO()
        im.save(buf, "WEBP", quality=82, method=6)
        file_name = asset_id + ".webp"
        with open(os.path.join(OUT, file_name), "wb") as fh:
            fh.write(buf.getvalue())
        manifest.append(entry(asset_id, file_name, im.width, im.height, "batch1"))
    manifest.sort(key=lambda it: it["id"])
    with open(os.path.join(OUT, "manifest.json"), "w", encoding="utf-8") as fh:
        json.dump({"version": 1, "stage": "17.2", "assets": manifest}, fh,
                  ensure_ascii=False, indent=1)
    print("wrote", len(manifest), "assets to", OUT)


if __name__ == "__main__":
    main()
