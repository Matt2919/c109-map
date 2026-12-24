"""Verify c109-map HTML/JS syntax, mobile touch/scroll invariants, and privacy."""

from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]


def check_js(path: Path, html: str, node: str) -> None:
    scripts = re.findall(r"<script[^>]*>(.*?)</script>", html, re.S)
    with tempfile.NamedTemporaryFile(suffix=".js", mode="w", encoding="utf-8") as tmp:
        tmp.write("\n".join(scripts))
        tmp.flush()
        subprocess.run([node, "--check", tmp.name], check=True)


def main() -> int:
    node = shutil.which("node")
    assert node, "node is required for JavaScript syntax verification"
    index_html = (ROOT / "index.html").read_text(encoding="utf-8")
    map_html = (ROOT / "map.html").read_text(encoding="utf-8")

    check_js(ROOT / "index.html", index_html, node)
    check_js(ROOT / "map.html", map_html, node)
    scripts = [ROOT / name for name in ("isometric.js", "isometric-light.js", "isometric-booths.js", "isometric-scene.js", "isometric-interior.js",
                                       "isometric-city.js", "isometric-connections.js", "venue.js", "site.js", "search.js", "corporate.js",
                                       "data/venue_geometry.js", "data/venue_structure.js", "data/outdoor_trees.js", "data/venue_interior.js", "tools/osm_site.mjs")]
    for script in scripts:
        subprocess.run([node, "--check", str(script)], check=True)

    assert "#vp{position:fixed;inset:0;overflow:hidden;touch-action:none;" in map_html, "map.html must use overflow:hidden #vp so iOS Safari never hijacks touch"
    assert '<div id="vp"><div id="m"></div></div>' in map_html, "map.html must wrap #m inside #vp"
    assert "touch-action:none" in map_html, "map.html must disable native touch-action so custom pan/pinch works"
    assert "touchPrevented = true" in map_html, "map.html 1-finger touch must preventDefault immediately for iOS Safari"
    assert "handleMapTap(" in map_html, "map.html must route touch taps through handleMapTap"

    assert "user-scalable=no" in index_html, "index.html must lock outer shell against stray pinches"
    assert "#map{width:100%;height:100%;border:0;background:#eef3fb;display:block;touch-action:none}" in index_html, "index.html must set touch-action:none on #map"
    assert "gesturestart" in index_html, "index.html must block Safari gesture pinch on the outer shell"
    refresh_block = index_html.split("function refresh() {")[1].split("\n}\n")[0]
    assert "$('#main').inert = false;" in refresh_block.split(".catch(() => {")[1], "refresh() catch must clear #main.inert"

    for name, text in (("index.html", index_html), ("map.html", map_html), *((script.name, script.read_text()) for script in scripts)):
        for forbidden in ("192.168.", "100.69.", "100.97.", "100.125.", "fleet_token", "ShittimChest"):
            assert forbidden not in text, f"Forbidden private string {forbidden!r} found in {name}"

    print("check_site.py: all checks passed")
    return 0


if __name__ == "__main__":
    sys.exit(main())
