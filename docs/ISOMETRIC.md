# Isometric map: how it works and why

Notes for whoever changes the 3D view next, person or agent. Newest change first. Code comments say what a line does; this file says why it is that way.

## Files

| File | What is in it |
| --- | --- |
| `isometric-scene.js` | Colors, light, shadows, the mesh builder, halls, streets, buildings |
| `isometric-interior.js` | Hall walls, floor furniture |
| `isometric-city.js` | The outside: hall roofs, tower, bridges, stations, neighbors, parks, vehicles |
| `data/outdoor_trees.js` | Tree positions. `tools/aerial.py` finds them on the aerial photo |
| `isometric-connections.js` | Stairs, escalators, lifts, and which floors they join |
| `isometric.js` | Camera, touch and mouse, booths, cuts, labels, routes, what is visible when |
| `venue.js` | Floors, facilities, walking routes, and every lift and escalator that is not in the survey (positions on the 1F grid) |
| `index.html` | Buttons, panels, and `coveredMap()`, which tells the 3D map what the controls cover |

## 2026-12-22: the outside view, matched to photographs

The buildings outside were shapes with invented details. They are now modeled from an aerial photo and street photos. Everything is in `isometric-city.js`, in the same baked-light style as the rest.

**How positions were found.** `tools/aerial.py` turns the GSI aerial photo onto the venue grid. Surveyed halls, tower legs and OpenStreetMap outlines land on it within about 7 units, so roofs, decks, trees and lawns could be traced in grid units. Use the same tool before you move anything outside.

| Part | What it follows |
| --- | --- |
| Conference Tower | Four upside-down pyramids of triangular titanium panels on glass legs, white plant blocks, helipad, planted beds, the glass escalator tube from the Entrance Hall |
| East 1–6 | Each roof is a square, a turned square, a smaller square and a pyramid. Halls are 17–31 m high inside, so eaves are at 18 m and peaks at 33 m (these were flat at 22 m) |
| East 7–8, West 3–4, South 3–4 | One long white roof; five turned pyramids around the ribbed atrium skylight; solar panels in a white frame |
| Galleria, connecting bridge, North Concourse, Entrance Hall | Gabled glass with white trusses, leaning glass walls, a saw-tooth roof |
| Yagura Bridge | Four blue masts with cables, striped paving, covered ways on both sides |
| Stations | Both Yurikamome stations with the rounded roof; Kokusai-tenjijo with its white tent roof and arched glass front |
| TFT, Ariake Frontier (116 m and 77 m), Central Tower, Park Building, hospital, DoubleTree, Sotetsu Grand Fresa, TOC, Sona Area mast | Own models with their real facade, color and roof |
| Symbol Promenade, disaster prevention park, East parking | Traced ground, with the real tree positions in `data/outdoor_trees.js` (1,134) |
| Two empty lots | The Panasonic Center is demolished; a data center and a hotel are planned there, with work starting in 2027. The lot beside Ariake Park Building is bare in the aerial photo |

**Also fixed on the way:** 1F Conference Tower and Reception Hall reached about 22 units into the garden. They now end at the real wall, so the C109 garden cosplay marker stands in the garden.

**Sources**

- [GSI Tiles, seamless photo](https://maps.gsi.go.jp/development/ichiran.html) (credit is on the map), and [OpenStreetMap](https://www.openstreetmap.org/copyright) for outlines and most heights
- Photographs in Wikimedia Commons: [Tokyo Big Sight](https://commons.wikimedia.org/wiki/Category:Tokyo_Big_Sight) and its subcategories, [Ariake](https://commons.wikimedia.org/wiki/Category:Ariake,_Tokyo)
- [East hall heights](https://www.bigsight.jp/english/organizer/facilities/east.html), [Ariake Frontier heights](https://ja.wikipedia.org/wiki/%E6%9C%89%E6%98%8E%E3%83%95%E3%83%AD%E3%83%B3%E3%83%86%E3%82%A3%E3%82%A2%E3%83%93%E3%83%AB), [the Panasonic Center lot](https://www.kensetsunews.com/sokuho/1245001)

**Good to know**

- A building with a model of its own is listed in `isoModeled`, which skips its plain OpenStreetMap outline. New models need an entry there or the building is drawn twice.
- Heights without a source are read from photographs: the halls' annexes, West and South roof peaks, low wings, stations and canopies. Good to a few metres.
- Vehicles, boats, rooftop units and waves are decoration. They do not move.
- Hall roofs keep a hint of the hall's map color, so they still match the Plan view.
- 269,000 triangles. Paint colors are parsed once (`isoPaints`), so opening Isometric takes about 0.3 s longer than the version on main, on a 4 times slower processor. Frame times are unchanged.

## 2026-12-21: the outside view

The section above replaces the tower, roofs, city colors and doubled buildings described here. `isoBuildingNames` is gone; names are set beside each model.

| What was wrong or rough | Now | Why this way |
| --- | --- | --- |
| Five building names stood on the wrong buildings (Ariake Frontier about 170 m off) | `isoBuildingNames` puts each name on its mapped building | Names come from the same OpenStreetMap shapes, so they cannot drift |
| Zooming in flattened every city building to a purple patch | Buildings stay. Only towers that stand between you and the venue are see-through (`isoBlocks`, `buildings.blockers`) | Ariake Frontier is 136 m high and hides the entrance from this angle |
| The bay ended in straight bright lines | The land follows the mapped coast points and runs on past the data (`isoLand`). The sea lies lower, behind a quay wall, with waves | `site.js` cuts its data off at a box. If the coast there ever changes, change `isoCoasts` too |
| Stations, the North Concourse and the ferry terminal were drawn twice | One of each: hand-made where the track is elevated, mapped otherwise | |
| A white ring floated around the Conference Tower | Removed | It had no source |
| The tower was four plain steps | Bands of titanium and glass on every storey, seams, mullions, a parapet and roof plant | It is clad in titanium panels and glass |
| Bare roofs, decks and streets | Cooling units on the halls, paving joints and edges on the decks, broken lines on wide roads, plots around buildings, railings on the West rooftop | |
| Nothing moved or stood outside | Two Yurikamome trains on the mapped track, buses at mapped stops, taxis, the water bus, tents and stalls at the East reception | Decoration. They do not move, so an idle map still draws nothing |
| A faint grid over the ground | Removed | The streets and plots do its job |

- Everything "random" comes from `isoChance(x, y)`, so the scene is the same on every visit.
- The scene has about twice as many triangles as before (200,000). Opening Isometric takes about 0.35 s longer on a slow phone (measured in Chrome with a 4 times slower processor); the frame rate is unchanged.
- Decoration, not data: roof plant, colors of city buildings, waves, vehicles. Shapes, heights and positions are from OpenStreetMap.

## 2026-12-21: real floors, and connections in 3D

The whole view was compared with Tokyo Big Sight's own floor map (<https://www.bigsight.jp/english/visitor/floormap/>), which draws every floor and joins the escalators that belong together. The surveyed shapes (`data/venue_*.js`) agree with it. What had been placed by hand often did not.

### What was wrong

| In the 3D view | In real life | Now |
| --- | --- | --- |
| No way from 2F to 6F but a lift | A long escalator goes straight from the Entrance Hall to 6F | Added |
| Escalators to the Reception Hall, the Central Terminal side, Restaurant Avenue and the East 3F restaurant were missing or wrong | Each exists | Added |
| An escalator from 7F to 8F | Only lifts reach 8F | Removed |
| One Conference Tower lift in the middle | Two lift banks, in the tower's north and east legs | Two shafts, in the surveyed legs |
| One lift for all South floors | Five: the West–South link, the lobby, two along the halls, and the parking | Five shafts |
| Lifts in the South Connecting Passage and by the Central Terminal missing or on the wrong floors | The passage lift goes up to the Rooftop Terrace; the plaza has a lift to the terminal | Corrected |
| The Main Gate faced the wrong way, about 20 m off | It is in the Entrance Hall's glass front, facing the plaza | Moved. All walking routes now pass through it |
| Routes to the East halls crossed open air | The North Concourse bends around it | Routes follow the surveyed decks and end at a real stair and a real door |
| Reception Hall and rooms 101–104 side by side under the tower | They face each other across a corridor, north of the legs | Moved, with the C109 changing room |
| 6F, 7F and 8F the same square | The tower is four upside-down pyramids, so 6F and 7F are smaller and cross-shaped | `towerPlate()` |
| Rooms on 6F–8F, South Parking, the Rooftop Terrace, the 3F restaurant in the wrong place; a corridor on 5F; no corridor in front of West 3–4 | See the floor map | Moved, removed or added |
| A screen wall on the Event Plaza | No source for it, and it hung over a gap | Removed |

### How connections work now

- **One list.** `venueFlights` and `venueLifts` in `venue.js`, plus the surveyed stairs, are the only source. `isometric-connections.js` makes the 3D models and every floor's markers from them. Before, each floor listed its own markers and the code guessed which ones belonged together, so one lift could stand in two places. Do not add stairs, escalators or lifts to `venueLevels` by hand.
- **All of it is 3D.** Stairs that leave the floor you look at are solid up to the next floor. Lifts are glass shafts with a cab on each floor. Arrows stand on them: green goes up, orange goes down, and only the current floor shows its own (`model.signs`).
- **No more 2D lines.** The dashed ways across a floor are tiles in the scene (`isoWalkways`), and a walking route is one ribbon that also climbs the stairs (`routeParts`). Walls and floors can cover them, as in real life. Only text and markers are still drawn flat on top.
- **Floors fade, they never move.** The "See-through" button fades the building and the other floors in place. Every stair, escalator and lift stays solid, so you see what joins what at its real height (`throughWanted` in `showScene`). Truck ramps fade with the building. Taps reach a stair or lift behind a faded roof.
- **Changing floors is a fade too.** The old floor fades out while the new one fades in and the camera follows (`floorFade`, `glide`). `contextOpacity` is therefore never reset.
- **Tried and dropped:** a view that lifted the floors apart. The owner prefers floors that fade in place, so do not bring it back.

### Making the 1F–2F links readable

People change between 1F and 2F all day, so both ends of every link must be clear from either floor.

| What was unclear | Now |
| --- | --- |
| On 1F, zooming in hid 2F, so stairs climbed into nothing | A glass 2F deck with its edge and openings stays overhead (`deck2F`). It has no furniture, so 1F stays readable |
| East 4–6 stands in front of half of the Galleria's stairs | It is closed for C109, so close up its walls fade with its roof |
| A climb toward the viewer hardly moves on the screen, so some escalators looked flat | Each short flight has a solid body down to the floor it starts from |
| On 2F, the floor hid the stairs going down | Every stair has its opening (`isoOpenings`), and its hidden part shows faintly through the floor (`addHidden`: the same mesh, drawn only where something is in front of it) |
| You could not tell where a stair lets you out | A pad in the arrow's color at the far end, and close up its name, such as "2F South Concourse" (`isoPlace`) |
| Changing floors took two taps in a list | ▲ and ▼ beside the floor name go one floor up or down over the same spot |
| The floor tiles had the color of the "up" arrows | The tiles are white. Green only means up, orange only means down |

### Still approximate

Positions read from the floor map are good to about 10 m, as it is a drawing and not a plan. The lift from the East parking (B1) is a guess: the map does not show which lift goes down. The 3F stop of the South lobby escalators is on the map but not in the survey.

## 2026-12-21: audit fixes and a new look

An audit on a desktop, at phone size, and in Safari on an iPhone simulator found 11 problems. All are fixed here. The look was reworked in the same change.

### Fixes

| # | Problem | Change | Why this way |
| --- | --- | --- | --- |
| 1 | On a phone held sideways, the controls covered most of the map | One row that scrolls, the circle list starts closed, and the page stays clear of the camera cutout (`@media (max-height:500px)`, `roomForSidebar()`) | The map is only about 200 px high there |
| 2 | A place picked in "Find a facility" was centered behind its own details | The details open first. The camera then centers in the part of the map that is free: `coveredMap()` → `measureClear()` → `lookAt()` | Every camera move uses the same free area, so new panels only need to be added in `coveredMap()` |
| 2b | A booth tapped low on a phone was hidden by its sheet | `keepSelectedAbove()` slides the map up | Same problem, found while testing |
| 3 | Walking routes started behind the directions, and end labels were cut off | The page calls `fitRoute()` after the directions are shown. The end labels are kept inside the free area (`keep` in `chip()`) | `setRoute()` used to fit before the panel had a size |
| 4 | The South 1–2 route was a wide band across the booths | It follows the surveyed escalator and the South 1 side door. Routes are narrower inside 1F halls, and a short step no longer zooms in to the maximum | The old end point was a guess in the middle of the hall |
| 5 | A lift, an escalator, a restroom and two desks stood on South booths, and a lift on West booths | Moved in `venue.js` to the concourse, the atrium, or the free strip by the wall. The real floors change above placed the lifts again | Check new 1F positions against `cells` in `data/map_areas.json`. Positions are still approximate |
| 6 | The East 1 / East 2 wall line ran through row ス | `place()` pins the plan's two wide aisles (x 490 and 1010) to the surveyed hall walls | One straight scale put the second aisle 3.5 units off |
| 7 | Two circles in one slot (`a01ab` and `a01b`) were drawn on top of each other | `slotCell()` gives `ab` the part of the slot that the other circle leaves free | The catalog really lists both, so neither can be dropped |
| 8 | Hall names vanished on the overview | Names are placed before the gate badges, and stay whole at the screen edge | Labels take space in drawing order: first come, first served |
| 9 | "Tokyo Bay" was nearly invisible, and the map credit was covered on phones | The outdoor labels fade in earlier. The credit is a real link (`#osm-credit`) shown on every floor | OpenStreetMap's license asks for a visible credit |
| 10 | The top List button ran off narrow phones, and a tap drew an orange ring around the map | The button is hidden under 430 px (the map has its own). The ring shows for keyboard use only (`by-pointer`) | A tap focuses the map so that the arrow keys work |
| 11 | Custom tag colors showed only in Plan | The badge on a tagged booth has the tag's color; ● marks a booth that is only tagged | Matches Plan |

### Also found: wall booths in the wrong order

About 820 wall booths over the three days (rows ア, あ, め and a) stood in the wrong place in Isometric. ア25 was at the East 3 end, but it is in East 1. Plan's colored areas on the walls had the same mistake.

- **Cause:** `cells` and the areas' `rects` in `data/map_areas.json` counted every wall from the top or the left. Some walls are numbered the other way. The booth marks (`p` in the circle files) were always right.
- **Change:** fixed where the file is made (not in this repository), so Isometric and Plan needed no code for it. Two circles in one wall slot now have half a cell each, with `b` toward the higher numbers.
- **Check:** every booth's cell is at its mark, no two booths overlap in any hall, and no booth changed genre. `isoMap.boothCenters()` returns the drawn positions for such a test.

### The look

| Change | Why this way |
| --- | --- |
| Light is baked into vertex colors: warm on sunny sides, blue in shade, darker at the foot of a wall | No real lights or shadow maps, so phones pay nothing for it. The sun is over the grid's +x / −y corner. `isoSun` (shadows), the wall shades in the mesh builder and `cubeLight` (booths) must agree |
| Flat shadows under halls, buildings, trees and booth rows (`isoShadowBuilder`) | Each shadow belongs to its building and fades with it. The stencil buffer stops overlapping shadows from adding up, so the renderer needs `stencil: true` |
| See-through buildings and floors fade smoothly, without a dot pattern | The old way (alpha to coverage) made visible dots. Now a fading mesh is drawn into the depth buffer first and then in color (`meshOpacity`), so its own back walls never show |
| Streets mix toward the backdrop and are not see-through (`isoHazeMaterial`) | Shadows need solid ground. B1 is the exception: there the land is really see-through, or it would hide the parking floors |
| Land under every floor, melting into the backdrop at its edge | The map used to float, with roads cut off |
| Booths are blocks about 0.4 m high with lit sides (`tableTop`, `tableFoot`) | High enough to read as tables, and low enough that a row never hides the cuts behind it |
| Window bands on city buildings (`building()`) | They are part of the wall and not a second surface, so they cannot flicker |
| The grid lies on the land | On an upper floor's own level it ran across the decks below |

### Things that will bite

- `vendor/three-r185.min.js` is a trimmed build. It has no `ShaderMaterial`, no lights and no named stencil constants. Custom shaders go through `onBeforeCompile` on `MeshBasicMaterial`; the stencil values are written as numbers.
- `isoBackdrop` in `isometric-scene.js` and the `#axon` background in `index.html` should stay close, or the map flashes while it loads.
- Raise `?v=` on a script tag in `index.html` when you change that file, or visitors get a mix of old and new code.
- Several places compare the zoom with the "fit" zoom (`zoomRatio`, `revealRange`). The fit now leaves out the area under the controls.

### Checked

- Chrome on a Mac at 1200 × 750, and at phone size upright and sideways: all floors, all four halls, search, genre filter, booth links, tags, routes, pinch, booth taps, and recovery after the graphics context is lost.
- Safari on the iPhone 17 Pro simulator (iOS 27): start, open a hall, pinch, tap a booth, turn the phone.
- Dragging stays at 60 frames per second on an M2. Zooming in still stutters for up to 0.3 s while cuts load, as before.
- Not checked: a real phone, Firefox, Android.
