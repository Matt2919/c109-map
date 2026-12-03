# Comiket C109 Interactive Map

Interactive hall map and circle finder for Comiket 109 (Tokyo Big Sight).

- Browse halls by day (Day 1–3), genre, sub-genre, booth code, circle name, or X handle.
- Star favorites (`★`), mark booths visited (`✓`), and create custom color-coded tags (`🏷 Tags`).
- All favorites, tags, and visited marks are stored locally in your browser (`localStorage`), with JSON backup export/import.

## Map views

Choose **Isometric** in the upper-left corner of the map for a raised booth layout. Tap a booth to see its details. Lime pins mark favorites and the selected booth. Drag to pan, pinch or use the zoom buttons to move closer, and choose Fit to see the whole hall. **Plan** restores the flat map with artwork and box selection. The browser remembers your choice.

## Build and publish

GitHub Pages builds every push to `main`. The build splits the public circle catalog and map areas by hall, creates a cross-day search index, and generates small artwork tiles for the grid. The zoomed map and booth details use original-resolution 180 × 256 cuts. Artwork tiles and Isometric previews are split by day and hall. The Circles tab can load artwork for any result you browse.

To preview the published layout locally, install Pillow in a Python virtual environment and run the following from the repository root. Use an empty output directory for each build. Add `--cut-source <archive>` to use the same [original artwork package](https://github.com/Matt2919/c109-map/releases/tag/circle-cuts-180x256-v1) as Pages. The default build uses the bundled 140 × 200 artwork.

```sh
python tools/build_site.py /tmp/c109-site
python -m http.server --directory /tmp/c109-site
```

Isometric opens to a first-floor venue overview. Select a covered C109 hall to fly to it and load its booth map. With the map focused, keys 1–4 open East 1–3, East 7, West 1–2, and South 1–2. Use **1F** to return to the overview. East 4–6 and East 8 appear for orientation. The schematic follows the [Tokyo Big Sight first-floor plan](https://www.bigsight.jp/english/organizer/facilities/pdf/Facility_all_df.pdf).
