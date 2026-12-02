# Comiket C109 Interactive Map

Interactive hall map and circle finder for Comiket 109 (Tokyo Big Sight).

- Browse halls by day (Day 1–3), genre, sub-genre, booth code, circle name, or X handle.
- Star favorites (`★`), mark booths visited (`✓`), and create custom color-coded tags (`🏷 Tags`).
- All favorites, tags, and visited marks are stored locally in your browser (`localStorage`), with JSON backup export/import.

## Build and publish

GitHub Pages builds every push to `main`. The build splits the public circle catalog and map areas by hall, creates a cross-day search index, and generates small artwork tiles for the grid. Booth details and the zoomed map use the original circle cuts.

To preview the published layout locally, install Pillow in a Python virtual environment and run the following from the repository root. Use an empty output directory for each build.

```sh
python tools/build_site.py /tmp/c109-site
python -m http.server --directory /tmp/c109-site
```
