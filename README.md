# Comiket C109 Interactive Map

Interactive hall map and circle finder for Comiket 109 (Tokyo Big Sight).

- Browse halls by day (Day 1–3), genre, sub-genre, booth code, circle name, or X handle.
- Star favorites (`★`), mark booths visited (`✓`), and create custom color-coded tags (`🏷 Tags`).
- **Corporate** lists the 127 company booths: what each one sells, prices, free gifts and links. Their halls, West 3·4 and South 3·4, are in the hall menu of **Map**. Its data is `data/corporate.json`, and `?corp=1111` links to a booth.
- All favorites, tags, and visited marks are stored locally in your browser (`localStorage`), with JSON backup export/import.

## Map views

Choose **Isometric** in the upper-left corner to explore Tokyo Big Sight in 3D. The camera stays at a fixed angle. Drag to pan, and pinch, scroll, or use the zoom buttons to move closer. Tap a booth for its details and choose **Cuts** to see artwork on the tables. Stars mark favorites and check marks show visited booths. **Plan** opens the flat map with box selection and is also available in browsers without WebGL 2.

## Build and publish

GitHub Pages builds every push to `main`. The build splits the public circle catalog and map areas by hall, creates a cross-day search index (`search.js` has the rules; `data/readings.json` says how kanji names are read), and generates small artwork tiles for the grid. The zoomed map and booth details use original-resolution 180 × 256 cuts. Artwork tiles and Isometric previews are split by day and hall. The Circles tab can load artwork for any result you browse.

To preview the published layout locally, install Pillow in a Python virtual environment and run the following from the repository root. Use an empty output directory for each build. Add `--cut-source <archive>` to use the same [original artwork package](https://github.com/Matt2919/c109-map/releases/tag/circle-cuts-180x256-v1) as Pages. The default build uses the bundled 140 × 200 artwork.

```sh
python tools/build_site.py /tmp/c109-site
python -m http.server --directory /tmp/c109-site
```

Isometric opens to the first-floor venue overview. Tap a hall, zoom toward it, use the hall switcher, or press keys 1–4 to reveal its booth plan. Zoom back out to return to the overview. Home or the floor button fits the current floor.

Use the floor selector to explore B1 through 8F, or ▲ and ▼ to go one floor up or down over the same spot. Zoom in to fade the floors above and see the selected floor more clearly. The 2F deck is drawn at about 7 m and the 4F halls at about 20 m. The 6F–8F floors grow with the 58 m Conference Tower, as the real ones do. Choose **See-through** to fade the building and see every stair, escalator and lift between the floors. Use the facility picker or a map marker to find restrooms, accessible restrooms, stairs, escalators, elevators, and other visitor services. Open a facility to see any connecting floors.

Select a 3D staircase, escalator, ramp, or elevator to see its stops. Select a floor in the details to jump to the same connection at that floor. Their positions come from Tokyo Big Sight's plans for organizers. Green arrows go up and orange arrows go down.

Walls, columns, stairs and rooms inside follow Tokyo Big Sight's [plans for organizers](https://www.bigsight.jp/organizer/download/); shops and services follow its [visitor floor guide](https://www.bigsight.jp/english/visitor/floormap/). Furniture is decoration.

### C109 on the venue map

Hall use, cosplay areas, changing rooms, cloakrooms, hours and transport notes follow Comiket's own C109 pages. These change with every Comiket, so check them again for the next one:

- [C109 overview](https://www.comiket.co.jp/info-a/C109/C109Info.html) (updated 9 Nov 2026): circles in East 1–3 and 7, West 1–2 and South 1–2; company booths in West 3–4 and South 3–4; East 4–6 closed for Tokyo Big Sight's renovation; hours; no parking; please don't come by taxi; direct buses and the water bus.
- [C109 entry](https://www.comiket.co.jp/info-a/C109/C109EntryTicket2.html) (9 Nov 2026): early entry 10:30, morning 11:00, afternoon 12:30.
- [Cosplay support page](https://www.comiket.co.jp/info-p/) (19 Nov 2026) and its C109 cosplay area map: East 8 inside and outside, the "antenna site" outside East 7, the West rooftop exhibition area and the garden by the Conference Tower; changing rooms on Conference Tower 1F (women) and 6F (men) and TFT West wing 2F; paid cloakrooms on Conference Tower 7F and TFT West wing 2F; the East Promenade and Yagura Bridge route from Kokusai-tenjijo Station.

- [C109 catalog notes](https://www.comiket.co.jp/info-a/C109/C109CtlgNotes.pdf) (PDF, updated 2 Dec 2026), pages 10–19 and 32–33: the two receptions (East area at the East parking lot past East 7; West–South on the Entrance Plaza 2F beside Tully's), the early-entry wait on the West rooftop, Comiket's way to the East reception, the HQs, information and lost and found desks, the three first aid rooms, and taxi use.
- [C109 international information map](https://comiket.co.jp/info-a/TAFO/C109TAFO/C109_InternationalMap.pdf) and [ticket guide](https://comiket.co.jp/info-a/TAFO/C109TAFO/ticket.html): the East Galleria and West Atrium International Desks and the eplus QR exchanges near Kokusai-tenjijo Station and at the Entrance Plaza. Their markers are approximate.

Choose **C109 entry & help** in the facility picker to jump to these locations from any floor. The walking route picker groups C109 receptions separately from regular hall access. East 4–6 remain on the venue outline and are closed during C109.

The antenna site, the garden, the East reception, the West–South reception and the rooms on the Conference Tower's 6F and 7F are placed from those maps by eye and are marked approximate. Promenade Park, where morning and afternoon entry wait first, is named in the notes, so the map mentions it in the entry details. The outside view extends past East 7 to the East parking lot.

The **OUT** view shows the site from outside: the bay, roads, walkways and raised decks, the Yurikamome guideway and stations, neighbouring buildings and street trees. That surrounding data is © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, available under the Open Database License, and is in `site.js` (regenerate it with `node tools/osm_site.mjs`). It is placed on the hall plan with one fitted transform, so positions are accurate to about 10–25 m (the four fitted halls agree within about 15 m; the Conference Tower, checked separately, within about 23 m). Hall heights are estimates, and buildings without a mapped height are drawn 10 m tall. The venue's exterior, the larger neighbours, the parks and the trees are modelled in `isometric-city.js` and `data/outdoor_trees.js` from photographs and from the seamless aerial photo of the [GSI Tiles](https://maps.gsi.go.jp/development/ichiran.html) (Geospatial Information Authority of Japan); sources are in [docs/ISOMETRIC.md](docs/ISOMETRIC.md).

The booth areas and pillars of the halls, the shape of the Conference Tower and the ground slabs use Sokubai3D geometry from Textetc with permission. The rest of the building follows the venue's plans. The exterior outlines align with three shared station positions. Each hall interior fits the C109 catalog's booth plan. Isometric uses the same 4F outlines indoors and outdoors. Heights are approximate and draw on the published [West](https://www.bigsight.jp/english/organizer/facilities/west.html) and [South](https://www.bigsight.jp/english/organizer/facilities/south.html) hall dimensions.

[docs/ISOMETRIC.md](docs/ISOMETRIC.md) explains how the 3D view is built, what changed, and why.

The map draws its 3D scene with Three.js r185, bundled locally under the [MIT license](vendor/three.LICENSE.txt).
