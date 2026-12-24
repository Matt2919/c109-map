"""Build the static Pages site from the public catalog and circle artwork."""

import argparse
import hashlib
import json
import shutil
from collections import defaultdict
from contextlib import nullcontext
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
TILE = 4
THUMB_SIZE = (98, 140)
FULL_SIZE = (180, 256)
PREVIEW_COLS = 64
PREVIEW_W, PREVIEW_H = 30, 42


def read_json(name):
    return json.loads((DATA / name).read_bytes())


def hall_number(hall, x):
    """East 1, 2, 3 and so on, from where the booth is on the plan of the whole building."""
    if hall.endswith("e7"):
        return 7
    if hall.endswith("e123"):
        return 3 if x < 490 else 2 if x < 1010 else 1
    return 1 if x < (500 if hall.endswith("w12") else 400) else 2


def write_catalog(output, atlas, cut_size):
    cuts = atlas["m"]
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
    readings = json.loads((DATA / "readings.json").read_text()) if (DATA / "readings.json").exists() else {}
    for hall, circles in halls.items():
        cuts_in_hall = sorted({tuple(c["cut"]) for c in circles if c.get("p") and c.get("cut")})
        if cuts_in_hall:
            preview_slots[hall] = cuts_in_hall
            digest = hashlib.sha256(json.dumps([cut_size, cuts_in_hall]).encode()).hexdigest()[:12]
            key = f"{hall}-{digest}"
            overviews[hall] = {
                "key": key,
                "file": f"previews/{key}-{PREVIEW_W}x{PREVIEW_H}.webp",
                "cols": PREVIEW_COLS,
                "rows": (len(cuts_in_hall) + PREVIEW_COLS - 1) // PREVIEW_COLS,
            }
            slot_by_cut = {cut: slot for slot, cut in enumerate(cuts_in_hall)}
            for circle in circles:
                if circle.get("p") and circle.get("cut"):
                    circle["cutPreview"] = slot_by_cut[tuple(circle.pop("cut"))]
        search[hall] = [[c["s"], c.get("n"), c.get("ne"), c.get("w"), c.get("we"),
                         (c.get("x") or {}).get("h"), c.get("g"), c.get("wc"), c.get("cutPreview"),
                         hall_number(hall, c["p"][0]), readings.get(c.get("n")), readings.get(c.get("w"))]
                        for c in circles if c.get("p")]
        payload = json.dumps({"circles": circles, "area": areas.get(hall)}, ensure_ascii=False, separators=(",", ":")).encode()
        digest = hashlib.sha256(payload).hexdigest()[:12]
        files[hall] = f"{hall}-{digest}.json"
        (catalog / files[hall]).write_bytes(payload)
    payload = json.dumps(search, ensure_ascii=False, separators=(",", ":")).encode()
    search_file = f"search-{hashlib.sha256(payload).hexdigest()[:12]}.json"
    (catalog / search_file).write_bytes(payload)
    (catalog / "index.json").write_text(json.dumps({
        "halls": files, "search": search_file, "tile": TILE, "overviews": overviews,
        "thumbSize": THUMB_SIZE, "cutSize": cut_size,
    }))
    return overviews, preview_slots


def source_cuts(atlas, archive, slots):
    source_w, source_h = atlas["cw"], atlas["ch"]
    current_sheet = None
    sheet = None
    for sheet_id, index in slots:
        if archive:
            with Image.open(BytesIO(archive.read(f"{sheet_id}-{index}"))) as original:
                if original.size != FULL_SIZE:
                    raise ValueError(f"Unexpected cut dimensions for {sheet_id}-{index}: {original.size}")
                yield original.convert("RGB")
            continue
        if sheet_id != current_sheet:
            with Image.open(DATA / "cuts" / atlas["sheets"][sheet_id]) as original:
                sheet = original.convert("RGB")
            current_sheet = sheet_id
        x, y = index % atlas["cols"] * source_w, index // atlas["cols"] * source_h
        yield sheet.crop((x, y, x + source_w, y + source_h))


def write_hall_art(output, atlas, cut_source, cut_size, meta, slots):
    preview = Image.new("RGB", (meta["cols"] * PREVIEW_W, meta["rows"] * PREVIEW_H))
    full_w, full_h = cut_size
    thumb_w, thumb_h = THUMB_SIZE
    per_tile = TILE * TILE
    with (ZipFile(cut_source) if cut_source else nullcontext()) as archive:
        for slot, cut in enumerate(source_cuts(atlas, archive, slots)):
            index = slot % per_tile
            if index == 0:
                full = Image.new("RGB", (TILE * full_w, TILE * full_h))
                thumb = Image.new("RGB", (TILE * thumb_w, TILE * thumb_h))
            col, row = index % TILE, index // TILE
            full.paste(cut, (col * full_w, row * full_h))
            small = cut.resize(THUMB_SIZE, Image.Resampling.LANCZOS)
            thumb.paste(small, (col * thumb_w, row * thumb_h))
            mini = cut.resize((PREVIEW_W, PREVIEW_H), Image.Resampling.LANCZOS)
            preview.paste(mini, (slot % PREVIEW_COLS * PREVIEW_W, slot // PREVIEW_COLS * PREVIEW_H))
            if index == per_tile - 1 or slot == len(slots) - 1:
                filename = f"{meta['key']}-{slot // per_tile}.webp"
                thumb.save(output / "thumbs" / filename, quality=72, method=2)
                full.save(output / "thumbs-hi" / filename, quality=85, method=2)
    preview.save(output / meta["file"], quality=66, method=2)


def main(output, cut_source=None):
    output.mkdir(exist_ok=True, parents=True)
    for name in ("index.html", "map.html", "isometric.js", "isometric-light.js", "isometric-booths.js", "isometric-scene.js", "isometric-interior.js",
                 "isometric-city.js", "isometric-connections.js", "venue.js", "site.js", "search.js", "corporate.js", "README.md", ".nojekyll"):
        shutil.copy2(ROOT / name, output / name)
    shutil.copytree(ROOT / "vendor", output / "vendor", dirs_exist_ok=True)
    out_data = output / "data"
    out_data.mkdir(exist_ok=True)
    for name in ("venue_geometry.js", "venue_structure.js", "outdoor_trees.js", "venue_interior.js", "pinmaps.json", "pin_fix.json", "assignments.json", "corporate.json"):
        src = DATA / name
        if src.exists():
            shutil.copy2(src, out_data / name)
    if (DATA / "chr").exists():
        shutil.copytree(DATA / "chr", out_data / "chr", dirs_exist_ok=True)
    atlas = read_json("cuts_atlas.json")
    cut_size = FULL_SIZE if cut_source else (atlas["cw"], atlas["ch"])
    overviews, preview_slots = write_catalog(output, atlas, cut_size)
    for directory in ("thumbs", "thumbs-hi", "previews"):
        (output / directory).mkdir(exist_ok=True)
    with ThreadPoolExecutor(max_workers=3) as pool:
        jobs = [pool.submit(write_hall_art, output, atlas, cut_source, cut_size, meta,
                            preview_slots[hall]) for hall, meta in overviews.items()]
        for job in jobs:
            job.result()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--cut-source", type=Path, help="Archive of original cuts keyed by public atlas slot")
    args = parser.parse_args()
    main(args.output, args.cut_source)
