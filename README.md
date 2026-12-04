# Comiket C109 Interactive Map

Interactive hall map and circle finder for Comiket 109 (Tokyo Big Sight).

- Browse halls by day (Day 1–3), genre, sub-genre, booth code, circle name, or X handle.
- Star favorites (`★`), mark booths visited (`✓`), and create custom color-coded tags (`🏷 Tags`).
- All favorites, tags, and visited marks are stored locally in your browser (`localStorage`), with JSON backup export/import.

## Map views

Choose **Isometric** in the upper-left corner of the map for a raised booth layout. Tap a booth to see its details. Lime pins mark favorites and the selected booth. Drag to pan, pinch or use the zoom buttons to move closer, and choose Fit to see the whole hall. **Plan** restores the flat map with artwork and box selection. The browser remembers your choice.

**Sokubai 3D** opens the original [Sokubai 3D viewer](https://sokubai3d.textetc.net/) inside the map. The viewer has its own controls, catalog, and saved state. Open a C109 circle from the Circles tab to show it in Plan, or use **Open original** to run the viewer in a separate tab.

## Build and publish

GitHub Pages builds every push to `main`. The build splits the public circle catalog and map areas by hall, creates a cross-day search index, and generates small artwork tiles for the grid. The zoomed map and booth details use original-resolution 180 × 256 cuts. Artwork tiles and Isometric previews are split by day and hall. The Circles tab can load artwork for any result you browse.

To preview the published layout locally, install Pillow in a Python virtual environment and run the following from the repository root. Use an empty output directory for each build. Add `--cut-source <archive>` to use the same [original artwork package](https://github.com/Matt2919/c109-map/releases/tag/circle-cuts-180x256-v1) as Pages. The default build uses the bundled 140 × 200 artwork.

```sh
python tools/build_site.py /tmp/c109-site
python -m http.server --directory /tmp/c109-site
```

Isometric opens to a first-floor venue overview. Zoom toward a covered C109 hall to reveal its booth plan. Zoom back out to cover it again. The hall switcher, direct taps, and keys 1–4 also open halls. Home or the floor button fits the current floor.

Use the floor selector or the stack beside the map to explore B1 through 8F. Every view uses the same real heights as the OUT view, so the halls and the Conference Tower keep their proportions; the floor heights (2F deck at 7 m, the 4F halls at about 20 m, 6F–8F inside the 58 m tower) are estimates, and the 6F–8F plans are fitted into the tower's OpenStreetMap outline. The map shows the neighboring levels above and below the selected floor. The facility finder and map markers locate restrooms, accessible restrooms, stairs, escalators, elevators, and other visitor services. Drawn staircases, escalators, and elevator shafts open the same details as their markers. Choose a connecting floor from the details to view it. The upper halls and concourses show venue layouts without booth artwork.

The schematic uses approximate facility positions from the [Tokyo Big Sight visitor floor guide](https://www.bigsight.jp/english/visitor/floormap/) and [exhibition floor plans](https://www.bigsight.jp/english/organizer/facilities/pdf/Facility_all_df.pdf).

### C109 on the venue map

Hall use, cosplay areas, changing rooms, cloakrooms, hours and transport notes follow Comiket's own C109 pages. These change with every Comiket, so check them again for the next one:

- [C109 overview](https://www.comiket.co.jp/info-a/C109/C109Info.html) (updated 9 Nov 2026): circles in East 1–3 and 7, West 1–2 and South 1–2; company booths in West 3–4 and South 3–4; East 4–6 closed for Tokyo Big Sight's renovation; hours; no parking; please don't come by taxi; direct buses and the water bus.
- [C109 entry](https://www.comiket.co.jp/info-a/C109/C109EntryTicket2.html) (9 Nov 2026): early entry 10:30, morning 11:00, afternoon 12:30.
- [Cosplay support page](https://www.comiket.co.jp/info-p/) (19 Nov 2026) and its C109 cosplay area map: East 8 inside and outside, the "antenna site" outside East 7, the West rooftop exhibition area and the garden by the Conference Tower; changing rooms on Conference Tower 1F (women) and 6F (men) and TFT West wing 2F; paid cloakrooms on Conference Tower 7F and TFT West wing 2F; the East Promenade and Yagura Bridge route from Kokusai-tenjijo Station.

- [C109 catalog notes](https://www.comiket.co.jp/info-a/C109/C109CtlgNotes.pdf) (PDF, updated 2 Dec 2026), pages 10–19 and 32–33: the two receptions (East area at the East parking lot past East 7; West–South on the Entrance Plaza 2F beside Tully's), the early-entry wait on the West rooftop, Comiket's way to the East reception, the HQs, information and lost and found desks, the three first aid rooms, and taxi use.
- [C109 international information map](https://comiket.co.jp/info-a/TAFO/C109TAFO/C109_InternationalMap.pdf) and [ticket guide](https://comiket.co.jp/info-a/TAFO/C109TAFO/ticket.html): the East Galleria and West Atrium International Desks and the eplus QR exchanges near Kokusai-tenjijo Station and at the Entrance Plaza. Their markers are approximate.

Choose **C109 entry & help** in the facility picker to jump to these locations from any floor. The walking route picker groups C109 receptions separately from regular hall access. East 4–6 remain on the venue outline and are closed during C109.

The antenna site, the garden, the East reception, the West–South reception and the rooms on the Conference Tower's 6F and 7F are placed from those maps by eye and are marked approximate. Promenade Park, where morning and afternoon entry wait first, is named in the notes, so the map mentions it in the entry details. The outside view extends past East 7 to the East parking lot.

The **OUT** view shows the site from outside: the bay, roads, walkways and raised decks, the Yurikamome guideway and stations, neighbouring buildings and street trees. That surrounding data is © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, available under the Open Database License, and is in `site.js` (regenerate it with `node tools/osm_site.mjs`). It is placed on the hall plan with one fitted transform, so positions are accurate to about 10–25 m (the four fitted halls agree within about 15 m; the Conference Tower, checked separately, within about 23 m). Hall heights are estimates, and buildings without a mapped height are drawn 10 m tall.

The Sokubai 3D model served as a visual reference for the East hall divisions and the upper West and South halls. The OUT view uses the same 4F outlines as the floor map. The upper halls sit beside the open rooftop and connecting deck. Their modeled heights are approximate and based on the venue’s published [West](https://www.bigsight.jp/english/organizer/facilities/west.html) and [South](https://www.bigsight.jp/english/organizer/facilities/south.html) hall dimensions.
