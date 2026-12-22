# Isometric map: how it works and why

Notes for whoever changes the 3D view next, person or agent. Newest change first. Code comments say what a line does; this file says why it is that way.

## Files

| File | What is in it |
| --- | --- |
| `isometric-scene.js` | Colors, light, shadows, the mesh builder, halls, streets, buildings |
| `isometric-interior.js` | Hall walls, floor furniture, outdoor landmarks |
| `isometric-connections.js` | Stairs, escalators, lifts, and which floors they join |
| `isometric.js` | Camera, touch and mouse, booths, cuts, labels, routes, what is visible when |
| `venue.js` | Floors, facilities, walking routes (positions on the 1F grid) |
| `index.html` | Buttons, panels, and `coveredMap()`, which tells the 3D map what the controls cover |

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
| 5 | A lift, an escalator, a restroom and two desks stood on South booths, and a lift on West booths | Moved in `venue.js` to the concourse, the atrium, or the free strip by the wall. The South lift has one position on every floor, so one shaft is drawn and not two | Check new 1F positions against `cells` in `data/map_areas.json`. Positions are still approximate |
| 6 | The East 1 / East 2 wall line ran through row ス | `place()` pins the plan's two wide aisles (x 490 and 1010) to the surveyed hall walls | One straight scale put the second aisle 3.5 units off |
| 7 | Two circles in one slot (`a01ab` and `a01b`) were drawn on top of each other | `slotCell()` gives each its half, on the side where Plan marks it | The catalog data really lists both, so the data is unchanged. On some walls `b` is the left one, so the letters alone are not enough |
| 8 | Hall names vanished on the overview | Names are placed before the gate badges, and stay whole at the screen edge | Labels take space in drawing order: first come, first served |
| 9 | "Tokyo Bay" was nearly invisible, and the map credit was covered on phones | The outdoor labels fade in earlier. The credit is a real link (`#osm-credit`) shown on every floor | OpenStreetMap's license asks for a visible credit |
| 10 | The top List button ran off narrow phones, and a tap drew an orange ring around the map | The button is hidden under 430 px (the map has its own). The ring shows for keyboard use only (`by-pointer`) | A tap focuses the map so that the arrow keys work |
| 11 | Custom tag colors showed only in Plan | The badge on a tagged booth has the tag's color; ● marks a booth that is only tagged | Matches Plan |

### Also found: wall booths in the wrong order

About 820 wall booths over the three days (rows ア, あ, め and a) stood in the wrong place in Isometric. ア25 was at the East 3 end, but it is in East 1.

- **Cause:** `cells` in `data/map_areas.json` numbers each wall from the wrong corner. The catalog's own marks (`p` in the circle files, `row.px` in the page) walk around the hall without a jump, and they are what Plan shows.
- **Change:** `wallCells()` in `isometric.js` compares the two. Where a row disagrees, it builds the slots around the marks. If the data is fixed one day, the rows agree and this code does nothing.
- **Check:** in East, East 7 and South every booth on every day is now where its mark is, and no two booths overlap in any hall. `isoMap.boothCenters()` returns the drawn positions for such a test.
- **Not fixed here:** the colored sub-genre areas on the walls in Plan come from the same cells, so many of them cover the wrong wall booths. That needs a fix where `map_areas.json` is made, not in this repository.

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
