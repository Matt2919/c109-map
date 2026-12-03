"""Build the static Pages site from the public catalog and circle artwork."""

import argparse
import hashlib
import json
import shutil
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
TILE = 4
PREVIEW_COLS = 64
PREVIEW_W, PREVIEW_H = 20, 30


def read_json(name):
    return json.loads((DATA / name).read_bytes())


def write_catalog(output):
    atlas = read_json("cuts_atlas.json")
    cuts = atlas.pop("m")
    halls = defaultdict(list)
    for source in ("ba_circles.json", "all_circles.json"):
        for circle in read_json(source)["circles"]:
            hall = circle.get("l") or "d1-e123"
            day = hall[1:].split("-")[0]
            cut = cuts.get(f"{day}:{circle['s']}")
            if cut:
                circle["cut"] = cut
            halls[hall].append(circle)

    catalog = output / "catalog"
    catalog.mkdir(exist_ok=True)
    files = {}
    overviews, preview_slots = {}, {}
    areas = read_json("map_areas.json")
    search = {}
    for hall, circles in halls.items():
        slots = {}
        for circle in circles:
            if circle.get("p") and circle.get("cut"):
                cut = tuple(circle["cut"])
                circle["cutPreview"] = slots.setdefault(cut, len(slots))
        if slots:
            preview_slots[hall] = slots
            digest = hashlib.sha256(json.dumps(list(slots)).encode()).hexdigest()[:12]
            overviews[hall] = {
                "file": f"previews/{hall}-{digest}.webp",
                "cols": PREVIEW_COLS,
                "rows": (len(slots) + PREVIEW_COLS - 1) // PREVIEW_COLS,
            }
        search[hall] = [[c["s"], c.get("n"), c.get("ne"), c.get("w"), c.get("we"),
                         (c.get("x") or {}).get("h"), c.get("g"), c.get("wc"), c.get("cut")]
                        for c in circles if c.get("p")]
        payload = json.dumps({"circles": circles, "area": areas.get(hall)}, ensure_ascii=False, separators=(",", ":")).encode()
        digest = hashlib.sha256(payload).hexdigest()[:12]
        files[hall] = f"{hall}-{digest}.json"
        (catalog / files[hall]).write_bytes(payload)
    payload = json.dumps(search, ensure_ascii=False, separators=(",", ":")).encode()
    search_file = f"search-{hashlib.sha256(payload).hexdigest()[:12]}.json"
    (catalog / search_file).write_bytes(payload)
    (catalog / "index.json").write_text(json.dumps({"halls": files, "search": search_file,
                                                   "atlas": atlas, "tile": TILE, "overviews": overviews}))
    return atlas, overviews, preview_slots


def thumbnail_tiles(sheet, atlas, dest, hi_dest):
    cols, rows = atlas["cols"], atlas["rows"]
    with Image.open(DATA / "cuts" / sheet) as image:
        # Downsample the whole sheet once. Four-by-four tiles limit each grid request to 16 cuts.
        cw, ch = 98, 140
        small = image.resize((cols * cw, rows * ch), Image.Resampling.LANCZOS)
        for y in range(0, rows, TILE):
            for x in range(0, cols, TILE):
                name = f"{sheet[:-5]}-{x // TILE}-{y // TILE}.webp"
                tile = small.crop((x * cw, y * ch, (x + TILE) * cw, (y + TILE) * ch))
                tile.save(dest / name, quality=72, method=2)
                source_w, source_h = atlas["cw"], atlas["ch"]
                full = image.crop((x * source_w, y * source_h, (x + TILE) * source_w, (y + TILE) * source_h))
                full.save(hi_dest / name, quality=88, method=2)
        return image.resize((cols * PREVIEW_W, rows * PREVIEW_H), Image.Resampling.LANCZOS)


def write_cut_previews(output, atlas, overviews, slots_by_hall, mini_sheets):
    (output / "previews").mkdir(exist_ok=True)
    for hall, slots in slots_by_hall.items():
        meta = overviews[hall]
        preview = Image.new("RGB", (meta["cols"] * PREVIEW_W, meta["rows"] * PREVIEW_H))
        for (sheet, index), slot in slots.items():
            x, y = index % atlas["cols"] * PREVIEW_W, index // atlas["cols"] * PREVIEW_H
            cut = mini_sheets[sheet].crop((x, y, x + PREVIEW_W, y + PREVIEW_H))
            preview.paste(cut, (slot % PREVIEW_COLS * PREVIEW_W, slot // PREVIEW_COLS * PREVIEW_H))
        preview.save(output / meta["file"], quality=66, method=2)


def main(output):
    output.mkdir(exist_ok=True, parents=True)
    for name in ("index.html", "map.html", "isometric.js", "README.md", ".nojekyll"):
        shutil.copy2(ROOT / name, output / name)
    shutil.copytree(DATA, output / "data", dirs_exist_ok=True)
    atlas, overviews, preview_slots = write_catalog(output)
    thumbs = output / "thumbs"
    thumbs.mkdir(exist_ok=True)
    hi_thumbs = output / "thumbs-hi"
    hi_thumbs.mkdir(exist_ok=True)
    with ThreadPoolExecutor(max_workers=3) as pool:
        mini_sheets = list(pool.map(lambda sheet: thumbnail_tiles(sheet, atlas, thumbs, hi_thumbs), atlas["sheets"]))
    write_cut_previews(output, atlas, overviews, preview_slots, mini_sheets)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    main(parser.parse_args().output)
