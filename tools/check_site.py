"""Verify c109-map HTML/JS syntax, mobile touch/scroll invariants, and privacy."""

from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]


def check_js(path: Path, html: str) -> None:
    node = shutil.which("node")
    if not node:
        return
    scripts = re.findall(r"<script[^>]*>(.*?)</script>", html, re.S)
    with tempfile.NamedTemporaryFile(suffix=".js", mode="w", encoding="utf-8") as tmp:
        tmp.write("\n".join(scripts))
        tmp.flush()
        subprocess.run([node, "--check", tmp.name], check=True)


def main() -> int:
    index_html = (ROOT / "index.html").read_text(encoding="utf-8")
    map_html = (ROOT / "map.html").read_text(encoding="utf-8")

    check_js(ROOT / "index.html", index_html)
    check_js(ROOT / "map.html", map_html)

    assert "html{height:100%;overflow:auto}" in map_html, "map.html must keep html as the single scroll container"
    assert "body{min-height:100%;overflow:visible}" in map_html, "map.html body must not create a competing scroll container"
    assert "touch-action:none" in map_html, "map.html must disable native touch-action so custom pan/pinch works"
    assert "touchPrevented = true" in map_html, "map.html 1-finger touchmove must preventDefault immediately for iOS Safari"
    assert "handleMapTap(" in map_html, "map.html must route touch taps through handleMapTap"

    assert "user-scalable=no" in index_html, "index.html must lock outer shell against stray pinches"
    assert "gesturestart" in index_html, "index.html must block Safari gesture pinch on the outer shell"
    assert "$('#main').inert = false;" in index_html.split(".catch(() => {")[1], "refresh() catch must clear #main.inert"

    for name, text in (("index.html", index_html), ("map.html", map_html)):
        for forbidden in ("192.168.", "100.69.", "100.97.", "100.125.", "fleet_token", "ShittimChest"):
            assert forbidden not in text, f"Forbidden private string {forbidden!r} found in {name}"

    print("check_site.py: all checks passed")
    return 0


if __name__ == "__main__":
    sys.exit(main())
