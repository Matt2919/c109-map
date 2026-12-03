// Builds site.js: the area around Tokyo Big Sight for the Isometric outdoor view, from OpenStreetMap.
//
//   node tools/osm_site.mjs            (queries the public Overpass API, writes site.js)
//
// OpenStreetMap data is (c) OpenStreetMap contributors and available under the Open Database License (ODbL).
// The result is placed on the map's own schematic grid (the hall plan in isometric.js) with one fitted
// transform: the centroids of the East, New East, West and South hall buildings in OSM are matched to the
// schematic halls (a reflected similarity, least squares). The Big Sight buildings themselves are not taken from
// OSM; the schematic halls are drawn instead, and OSM paths that fall inside them (indoor corridors) are dropped.
import { writeFileSync } from 'node:fs';

const BBOX = '35.6235,139.7825,35.6355,139.8005';
const EXTENT = [-260, 20, 1140, 1110]; // schematic grid: x0, y0, x1, y1 (out to the C109 East parking lot in the west and the TFT West wing in the east)
const QUERY = `[out:json][timeout:120];(
way["building"](${BBOX});relation["building"](${BBOX});way["highway"](${BBOX});way["railway"](${BBOX});
node["railway"~"station|stop"](${BBOX});node["public_transport"="station"](${BBOX});node["highway"="bus_stop"](${BBOX});
node["amenity"~"taxi|ferry_terminal"](${BBOX});node["entrance"](${BBOX});node["natural"="tree"](${BBOX});
node["tourism"="artwork"](${BBOX});way["natural"~"water|coastline"](${BBOX});way["leisure"~"park|garden"](${BBOX});
way["landuse"="grass"](${BBOX});way["building:part"](${BBOX});
nwr["indoor"](${BBOX});nwr["level"](${BBOX}););out geom;`;

// Public Overpass servers are often busy, and some answer an overload with an XML error page; try each in turn.
let data = null;
// --from <file>: use a saved Overpass answer (written with --dump) instead of querying.
if (process.argv.includes('--from')) data = JSON.parse((await import('node:fs')).readFileSync(process.argv[process.argv.indexOf('--from') + 1], 'utf8'));
for (const server of data ? [] : ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter']) {
  const response = await fetch(server, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'c109-map-site-generator/1.0', Accept: 'application/json' },
    body: 'data=' + encodeURIComponent(QUERY),
  }).catch(() => null);
  const text = response?.ok ? await response.text() : '';
  try {
    data = JSON.parse(text);
    if (data.elements?.length) break;
  } catch {
    data = null;
  }
}
if (!data?.elements?.length) throw new Error('No Overpass server answered with data');
const { elements, osm3s } = data;
if (process.argv.includes('--dump')) writeFileSync(process.argv[process.argv.indexOf('--dump') + 1], JSON.stringify(data));
const byId = new Map(elements.map((e) => [e.type[0] + e.id, e]));

// Local metres around the venue, then the fitted transform onto the schematic grid.
const LAT0 = 35.63, LON0 = 139.793;
const metres = ({ lat, lon }) => [(lon - LON0) * Math.cos((LAT0 * Math.PI) / 180) * 111320, (lat - LAT0) * 110540];
const loc = (r, turn, [u, v]) => {
  if (turn === 1) [u, v] = [v, 1 - u];
  if (turn === 2) [u, v] = [1 - u, 1 - v];
  return [r[0] + u * r[2], r[1] + v * r[3]];
};
const rect = ([x, y, w, h]) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const areaCentroid = (pts) => {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length], c = x1 * y2 - x2 * y1;
    a += c; cx += (x1 + x2) * c; cy += (y1 + y2) * c;
  }
  return [cx / (3 * a), cy / (3 * a), Math.abs(a / 2)];
};
const union = (polys) => {
  const parts = polys.map(areaCentroid), total = parts.reduce((s, p) => s + p[2], 0);
  return [0, 1].map((i) => parts.reduce((s, p) => s + p[i] * p[2], 0) / total);
};
const schematic = {
  east: [rect([235, 364, 280, 96]), rect([188, 505, 282, 94]),
    [[160, 448], [215, 448], [235, 459], [518, 459], [551, 474], [534, 504], [477, 504], [470, 495], [207, 495], [176, 508], [156, 490]]],
  newEast: [[[0, 0], [0.99, 0], [0.99, 0.54], [0.65, 1], [0, 1]].map((p) => loc([12, 474, 151, 147], 2, p)),
    [[0.43, 0], [1, 0], [0.8, 1], [0, 1]].map((p) => loc([78, 385, 126, 72], 0, p))],
  west: [[[0, 0], [1, 0], [1, 1], [0.615, 1], [0.615, 0.494], [0.26, 0.494], [0.26, 1], [0, 1]].map((p) => loc([655, 261, 207, 159], 0, p))],
  south: [rect([782, 60, 74, 145])],
};
const OSM_HALLS = { east: 'w543048841', newEast: 'w577366022', west: 'w154080995', south: 'w740163677' };
const ring = (e) => (e.geometry || []).filter(Boolean).map(metres);
const pairs = Object.entries(OSM_HALLS).map(([key, id]) => {
  const g = ring(byId.get(id)).slice(0, -1);
  const [x, y] = areaCentroid(g);
  return { key, m: [x, -y], s: union(schematic[key]) }; // y reflected: north is up in metres, down on the grid
});
const mean = (list, f) => [0, 1].map((i) => list.reduce((s, p) => s + f(p)[i], 0) / list.length);
const mm = mean(pairs, (p) => p.m), sm = mean(pairs, (p) => p.s);
let a = 0, b = 0, n = 0;
for (const { m, s } of pairs) {
  const x = m[0] - mm[0], y = m[1] - mm[1], u = s[0] - sm[0], v = s[1] - sm[1];
  a += x * u + y * v; b += x * v - y * u; n += x * x + y * y;
}
a /= n; b /= n;
const fit = ([mx, myNorth]) => {
  const x = mx - mm[0], y = -myNorth - mm[1];
  return [sm[0] + a * x - b * y, sm[1] + b * x + a * y];
};
const grid = (p) => fit(metres(p));
const residuals = pairs.map(({ key, m, s }) => {
  const t = fit([m[0], -m[1]]);
  return [key, Math.round(Math.hypot(t[0] - s[0], t[1] - s[1]))];
});

// Geometry helpers on the grid.
const [X0, Y0, X1, Y1] = EXTENT;
const inBox = ([x, y]) => x >= X0 && x <= X1 && y >= Y0 && y <= Y1;
const inside = (p, P) => {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, yi] = P[i], [xj, yj] = P[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
const footprints = [...Object.values(schematic).flat(), rect([688, 465, 157, 78]), rect([665, 385, 158, 111])];
const inHall = (p) => footprints.some((P) => inside(p, P));
const simplify = (pts, tol) => {
  if (pts.length < 3) return pts;
  const [p0, p1] = [pts[0], pts[pts.length - 1]], len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  let far = 0, index = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = len < 1e-6 ? Math.hypot(pts[i][0] - p0[0], pts[i][1] - p0[1])
      : Math.abs((p1[0] - p0[0]) * (p0[1] - pts[i][1]) - (p0[0] - pts[i][0]) * (p1[1] - p0[1])) / len;
    if (d > far) { far = d; index = i; }
  }
  return far > tol ? [...simplify(pts.slice(0, index + 1), tol).slice(0, -1), ...simplify(pts.slice(index), tol)] : [p0, p1];
};
const simplifyRing = (P, tol) => {
  let far = 0, index = 0;
  for (let i = 1; i < P.length; i++) {
    const d = Math.hypot(P[i][0] - P[0][0], P[i][1] - P[0][1]);
    if (d > far) { far = d; index = i; }
  }
  const one = simplify(P.slice(0, index + 1), tol), two = simplify([...P.slice(index), P[0]], tol);
  return [...one.slice(0, -1), ...two.slice(0, -1)];
};
const round = (pts) => pts.map(([x, y]) => [Math.round(x), Math.round(y)]).filter((p, i, all) => !i || p[0] !== all[i - 1][0] || p[1] !== all[i - 1][1]);
const clipLine = (pts) => {
  const pieces = [];
  let current = [];
  for (const p of pts) {
    if (inBox(p)) current.push(p);
    else {
      if (current.length > 1) pieces.push(current);
      current = [];
    }
  }
  if (current.length > 1) pieces.push(current);
  return pieces;
};
const clipRing = (P) => {
  const cut = (axis, limit, keep) => (Q) => {
    const out = [];
    for (let i = 0; i < Q.length; i++) {
      const p = Q[i], q = Q[(i + 1) % Q.length], pin = keep(p[axis]), qin = keep(q[axis]);
      const cross = () => {
        const t = (limit - p[axis]) / (q[axis] - p[axis]);
        return axis ? [p[0] + t * (q[0] - p[0]), limit] : [limit, p[1] + t * (q[1] - p[1])];
      };
      if (pin) {
        out.push(p);
        if (!qin) out.push(cross());
      } else if (qin) out.push(cross());
    }
    return out;
  };
  return [cut(0, X0, (v) => v >= X0), cut(0, X1, (v) => v <= X1), cut(1, Y0, (v) => v >= Y0), cut(1, Y1, (v) => v <= Y1)]
    .reduce((Q, f) => (Q.length ? f(Q) : Q), P);
};
const polygon = (P, tol) => {
  const clipped = clipRing(P);
  if (clipped.length < 3) return null;
  const out = round(simplifyRing(clipped, tol));
  return out.length > 2 ? out : null;
};
const line = (e) => (e.geometry || []).filter(Boolean).map(grid);
const closed = (e) => {
  const g = (e.geometry || []).filter(Boolean);
  return g.length > 3 && g[0].lat === g[g.length - 1].lat && g[0].lon === g[g.length - 1].lon;
};
const middle = (pts) => pts[Math.floor(pts.length / 2)];
// A relation's outer ring: its outer member ways joined end to end.
const outerRings = (e) => {
  const parts = (e.members || []).filter((m) => m.role === 'outer' && m.geometry?.length).map((m) => m.geometry.filter(Boolean));
  const rings = [];
  while (parts.length) {
    let ring = parts.shift();
    for (let grew = true; grew && parts.length; ) {
      grew = false;
      const end = ring.at(-1);
      const i = parts.findIndex((p) => (p[0].lat === end.lat && p[0].lon === end.lon) || (p.at(-1).lat === end.lat && p.at(-1).lon === end.lon));
      if (i >= 0) {
        const next = parts.splice(i, 1)[0];
        ring = ring.concat((next[0].lat === end.lat && next[0].lon === end.lon ? next : next.reverse()).slice(1));
        grew = true;
      }
    }
    rings.push(ring.map(grid));
  }
  return rings;
};
const heightOf = (t) => Number(t.height) || Number(t['building:levels']) * 3.5 || 0;
// building:part ways carry the heights of towers whose outline has none
const parts = elements.filter((e) => e.type === 'way' && e.tags?.['building:part'] && heightOf(e.tags)).map((e) => {
  const g = line(e);
  return { h: heightOf(e.tags), c: [0, 1].map((i) => g.reduce((s, p) => s + p[i], 0) / g.length) };
});

const site = { roads: [], walks: [], plazas: [], rails: [], buildings: [], parks: [], water: [], trees: [], points: [], indoor: {} };

// The bay: the coastline ways joined in order, closed on the water side (the right of the line in OSM).
const COAST = ['w1122053468', 'w130970139', 'w130978162', 'w130974057', 'w130978737', 'w285719680'];
let coast = [];
for (const id of COAST) {
  const g = line(byId.get(id));
  coast = coast.length ? coast.concat(g.slice(1)) : g;
}
const bay = polygon([...coast, [-2000, coast.at(-1)[1]], [-2000, -2000], [3000, -2000], [3000, coast[0][1]]], 1.5);
if (bay) site.water.push(bay);

const ROAD_CLASS = { motorway: 5, motorway_link: 4, trunk: 5, trunk_link: 4, primary: 4, secondary: 4, tertiary: 3, unclassified: 2, residential: 2, service: 1 };
const BIG_SIGHT = new Set([...Object.values(OSM_HALLS), 'w154080988', 'w154080996']);
function addBuilding(ring2, t) {
  const c = [0, 1].map((i) => ring2.reduce((s, p) => s + p[i], 0) / ring2.length);
  if (!inBox(c) || inHall(c)) return;
  // a "building" that starts well above the ground (min_height) is a raised deck slab, such as the 2F Event Plaza
  // and North Concourse decks under their canopies: it becomes a deck, not a block standing on the ground
  if (Number(t.min_height) >= 4) {
    const D = polygon(ring2, 1.2);
    if (D) site.plazas.push([1, D]);
    return;
  }
  const partHeight = Math.max(0, ...parts.filter((p) => inside(p.c, ring2)).map((p) => p.h));
  const height = Math.min(200, heightOf(t) || partHeight || 10);
  const P = polygon(ring2, 1.2);
  if (P) site.buildings.push([Math.round(height), P, t['name:en'] || '']);
}
for (const e of elements) {
  if (e.type === 'relation' && e.tags?.building && !BIG_SIGHT.has('r' + e.id)) for (const ring2 of outerRings(e)) addBuilding(ring2, e.tags);
}
for (const e of elements) {
  const t = e.tags || {};
  if (e.type !== 'way') continue;
  const g = line(e);
  if (g.length < 2) continue;
  const layer = Number(t.layer) || 0;
  if (t.highway) {
    if (t.highway === 'pedestrian' && t.area === 'yes' && closed(e)) {
      const P = polygon(g.slice(0, -1), 1.2);
      if (P && !inHall(middle(P))) site.plazas.push([layer, P]);
      continue;
    }
    const cls = ROAD_CLASS[t.highway], foot = /footway|pedestrian|steps|path|cycleway/.test(t.highway);
    if (!cls && !foot) continue;
    for (const piece of clipLine(g)) {
      if (inHall(middle(piece))) continue;
      const pts = round(simplify(piece, 1.2));
      if (foot) site.walks.push([layer, t.highway === 'steps' ? 1 : 0, pts]);
      else site.roads.push([cls, layer, pts]);
    }
  } else if (t.railway && /light_rail|rail|subway|monorail/.test(t.railway)) {
    const kind = t.railway === 'subway' || t.tunnel === 'yes' ? 't' : /ゆりかもめ|Yurikamome/.test(t.name || '') ? 'y' : 'd';
    for (const piece of clipLine(g)) site.rails.push([kind, layer, round(simplify(piece, 1.5))]);
  } else if (t.building && !BIG_SIGHT.has(e.type[0] + e.id) && closed(e)) {
    addBuilding(g.slice(0, -1), t);
  } else if ((t.leisure === 'park' || t.leisure === 'garden' || t.landuse === 'grass') && closed(e)) {
    const P = polygon(g.slice(0, -1), 1.5);
    if (P) site.parks.push(P);
  }
}
for (const e of elements) {
  if (e.type !== 'node') continue;
  const t = e.tags || {}, p = grid(e).map(Math.round);
  if (!inBox(p)) continue;
  if (t.natural === 'tree') {
    if (!inHall(p)) site.trees.push(p);
    continue;
  }
  const name = t['name:en'] || '';
  let kind = '';
  if (t.railway === 'station' || (t.public_transport === 'station' && t.amenity !== 'ferry_terminal')) kind = 'station';
  else if (t.amenity === 'ferry_terminal') kind = 'ferry';
  else if (t.highway === 'bus_stop') kind = 'bus';
  else if (t.amenity === 'taxi') kind = 'taxi';
  else if (t.tourism === 'artwork') kind = 'art';
  else if (t.entrance) kind = t.railway === 'train_station_entrance' ? 'station-entrance' : 'entrance';
  if (kind) site.points.push([kind, ...p, name || (t.name ? '' : ''), t.name || '', t.level ?? '']);
}

// Indoor detail per floor. Mappers here number floors the Japanese way (level=1 is 1F, matching the halls, which are
// tagged level=1); level 0 is treated as 1F as well, and -1 as B1. Only features with a level are used.
const floorOf = (value) => {
  const n = parseInt(String(value).split(';')[0], 10);
  if (Number.isNaN(n)) return '';
  return n < 0 ? 'B1' : n <= 1 ? '1F' : `${n}F`;
};
const POI = (t) => t.amenity === 'toilets' ? 'wc'
  : /restaurant|cafe|fast_food|food_court|pub/.test(t.amenity || '') ? 'food'
  : t.shop ? 'shop' : t.amenity === 'atm' ? 'atm' : t.amenity === 'information' || t.tourism === 'information' ? 'info'
  : /lockers|left_luggage/.test(t.amenity || '') ? 'locker' : '';
// Only what lies inside Big Sight's own buildings as OpenStreetMap outlines them (halls, tower, Connecting Bridge).
const venueOutlines = [...BIG_SIGHT].map((id) => byId.get(id)).filter(Boolean).flatMap((e) => (e.type === 'relation' ? outerRings(e) : [line(e)]));
const inVenue = (p) => venueOutlines.some((ring) => inside(p, ring));
const kept = {}, dropped = {};
for (const e of elements) {
  const t = e.tags || {};
  const floor = floorOf(t.level ?? '');
  if (!floor) continue;
  const pts = e.type === 'node' ? [grid(e)] : line(e);
  if (!pts.length) continue;
  const at = e.type === 'node' ? pts[0] : [0, 1].map((i) => pts.reduce((s2, p) => s2 + p[i], 0) / pts.length);
  if (!inVenue(at)) {
    dropped[floor] = (dropped[floor] || 0) + 1;
    continue;
  }
  kept[floor] = (kept[floor] || 0) + 1;
  const level = (site.indoor[floor] ||= { areas: [], corridors: [], paths: [], pois: [] });
  const name = t['name:en'] || t.name || '';
  if (e.type === 'node') {
    const kind = POI(t);
    if (kind) level.pois.push([kind, Math.round(at[0]), Math.round(at[1]), name]);
  } else if (e.type === 'way' && (t.indoor === 'area' || t.indoor === 'room' || t.indoor === 'corridor') && closed(e)) {
    const P = polygon(line(e).slice(0, -1), 1);
    if (P) (t.indoor === 'corridor' ? level.corridors : level.areas).push([name, P]);
  } else if (e.type === 'way' && t.highway && !closed(e)) {
    level.paths.push([name, t.conveying ? 1 : 0, round(simplify(line(e), 1))]);
  }
}
const header = `// Generated by tools/osm_site.mjs from OpenStreetMap (${osm3s?.timestamp_osm_base || 'unknown date'}).
// (c) OpenStreetMap contributors, Open Database License (ODbL): https://www.openstreetmap.org/copyright
// Placed on the schematic grid by a fitted transform (scale ${Math.hypot(a, b).toFixed(4)} grid units per metre,
// rotation ${(Math.atan2(b, a) * 180 / Math.PI).toFixed(1)} deg, reflected); fit residuals ${residuals.map(([k, r]) => `${k} ${r}`).join(', ')} grid units.
// roads [class 1-5, layer, line], walks [layer, steps, line], plazas [layer, ring], rails [y=Yurikamome, d=depot,
// t=tunnel, layer, line], buildings [height m, ring, name], parks [ring], water [ring], trees [x, y],
// points [kind, x, y, English name, local name, level], indoor {floor: {areas, corridors [name, ring], paths [name,
// moving, line], pois [kind, x, y, name]}}.
`;
// --debug <file>: also write the OSM Big Sight footprints and entrances on the grid, and the fit, for checking the
// schematic against them. Not used by the site.
const debugAt = process.argv.indexOf('--debug');
if (debugAt > 0) {
  const footprints2 = Object.fromEntries([...BIG_SIGHT].map((id) => [id, (byId.get(id)?.tags?.['name:en'] || byId.get(id)?.tags?.name || id), round(line(byId.get(id) || {}))]).map(([id, name, pts]) => [name, pts]));
  writeFileSync(process.argv[debugAt + 1], JSON.stringify({ fit: { a, b, mm, sm }, residuals, footprints: footprints2 }));
}
writeFileSync(new URL('../site.js', import.meta.url), `${header}const venueSite = ${JSON.stringify(site)};\n`);
console.log({ indoorKept: kept, indoorDropped: dropped, residuals, sizeKB: Math.round(JSON.stringify(site).length / 1024), counts: Object.fromEntries(Object.entries(site).map(([k, v]) => [k, v.length])) });
