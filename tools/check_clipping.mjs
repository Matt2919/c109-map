// Finds 3D shapes that cut through each other, or lie in the same plane and flicker, in the Isometric view.
//   node tools/check_clipping.mjs [view …] [--min 0.4] [--all] [--at x,y,r]
//   node tools/check_clipping.mjs --trees    moves or drops the trees that grow into something (data/outdoor_trees.js)
// Views: OUT, 1F, 2F … 8F, B1, and a hall key for its inside (e123, e7, e8, w12, s12). Each line is one pair of places in the
// code: how deep the shapes go into each other (grid units), how many shapes, one position [x, y, metres], and both places.
// Pairs that belong together are listed in tools/clipping_ok.json with the reason; --all shows them too.
// Only cuts that the camera can see are listed; --hidden adds the ones behind something.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const option = (name, fallback) => { const i = args.indexOf(name); return i < 0 ? fallback : args.splice(i, 2)[1]; };
const least = Number(option('--min', 0.4)), near = option('--at', '')?.split(',').map(Number), every = args.includes('--all'), hidden = args.includes('--hidden');
const wanted = args.filter(a => !a.startsWith('--'));

// ---- Build the scene outside the browser, and remember which line of code made each triangle ----
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const files = [...html.matchAll(/<script src="([^"?]+)/g)].map(m => m[1]);
const context = vm.createContext({ console, performance, setTimeout, trace: { part: 0, depth: 0, parts: [], builders: 0 } });
vm.runInContext('var window = globalThis, self = globalThis, document = { addEventListener() {}, querySelector: () => null, createElementNS: () => ({ style: {} }) };', context);
for (const file of files) {
  let code = fs.readFileSync(path.join(root, file), 'utf8');
  if (file === 'isometric-scene.js') {
    code = code.replace('const vertices = [], colors = [];', 'const vertices = [], colors = [], owners = [];')
      .replace(/(function triangle\([^)]*\) \{)/, '$1 owners.push(trace.part);')
      .replace('return new T.Mesh(geometry, material);', 'const made = new T.Mesh(geometry, material); made.userData.owners = owners; return made;');
    if (!code.includes('owners.push') || !code.includes('userData.owners')) throw new Error('isoMeshBuilder changed: update tools/check_clipping.mjs');
  }
  if (file === 'isometric.js') code = code.slice(0, code.indexOf('function createIsometricMap'));
  vm.runInContext(code, context, { filename: file });
}
const world = vm.runInContext(`(() => {
  const wrap = (make) => function (...input) {
    const made = make(...input), out = {};
    for (const [name, call] of Object.entries(made)) out[name] = typeof call !== 'function' || name === 'mesh' ? call : (...a) => {
      if (trace.depth++ === 0) { trace.part = trace.parts.length; trace.parts.push({ name, stack: new Error().stack }); }
      try { return call(...a); } finally { trace.depth--; }
    };
    return out;
  };
  isoMeshBuilder = wrap(isoMeshBuilder);
  isoShapes = wrap(isoShapes);
  Error.stackTraceLimit = 12;
  const made = buildIsometricVenue();
  for (const floor of Object.values(made.floors)) floor.build?.();
  return made;
})()`, context);
const parts = vm.runInContext('trace.parts', context);
const place = part => part.place ??= (() => {
  // The first line of the scene's code outside the shape tools, with the named function it belongs to
  const frames = [...part.stack.matchAll(/at (?:(\S+) \()?((?:isometric|venue)[\w-]*\.js):(\d+):\d+/g)], named = frames.find(f => /^(build|iso|makeStair|makeElevator|parked|companyBooths|benchAlong)/.test(f[1] ?? '')) ?? frames[0];
  return `${part.name} ${named?.[1] ?? ''} ${frames[0]?.[2].replace('isometric-', '').replace('.js', '')}:${frames.slice(0, 2).map(f => f[3]).join('<')}`;
})();

// ---- What is on the screen together ----
const floorOrder = vm.runInContext('venueFloorOrder', context);
function view(name) {
  const w = world, floors = w.floors, picked = [];
  const add = (label, ...objects) => { for (const o of objects) if (o) picked.push([label, o]); };
  const models = keep => { for (const m of w.connections.models) if (keep(m)) add('connection', ...m.landings.values(), ...m.flights.map(f => f.mesh)); };
  if (name === 'OUT' || name === '1F') {
    add('streets', w.streetContext); add('see-through', w.buildings.blockers); add('city', w.buildings.near, w.buildings.city, w.buildings.trees); add('exterior', ...(name === 'OUT' ? [w.exterior, w.outside] : []));
    add('roofs', ...w.wingShells.values(), w.closedRoof); if (name === 'OUT') add('tower', w.towerBase, ...w.towerTiers.map(t => t.mesh)); add('1F', ...(name === 'OUT' ? [floors['1F'].group.children[0]] : [floors['1F'].group]));
    models(m => name === 'OUT' ? m.outdoor : m.stops.has('1F'));
  } else if (w.wingFloors.has(name)) {
    add('streets', w.streetContext); add('hall', w.wingFloors.get(name)); add('1F', floors['1F'].group);
    models(m => m.stops.has('1F'));
  } else {
    const at = floorOrder.indexOf(name);
    if (name === 'B1') { add('B1', floors.B1.group); add('1F', floors['1F'].group); models(m => m.stops.has('B1')); return picked; }
    add('streets', w.streetContext); add('halls', w.lowerHalls); if (at >= 6) add('tower', w.towerBase);
    if (name === '4F' || name === '5F') add('halls', w.westSouthBase);
    for (let i = 1; i <= at; i++) add(floorOrder[i], floors[floorOrder[i]].group);
    models(m => m.stops.has(name) || (m.maxFloorIdx <= at && m.minFloorIdx >= 1));
  }
  return picked;
}

function triangles(picked) {
  const list = [];
  for (const [label, object] of picked) object.traverse(mesh => {
    const owners = mesh.userData?.owners;
    if (!mesh.isMesh || !owners || mesh.userData.hiddenPart) return;
    const p = mesh.geometry.attributes.position.array, c = mesh.geometry.attributes.color.array;
    for (let i = 0; i < owners.length; i++) {
      const k = i * 9, t = p.subarray(k, k + 9);
      const box = [Math.min(t[0], t[3], t[6]), Math.min(t[1], t[4], t[7]), Math.min(t[2], t[5], t[8]), Math.max(t[0], t[3], t[6]), Math.max(t[1], t[4], t[7]), Math.max(t[2], t[5], t[8])];
      if (near && near.length > 2 && (box[3] < near[0] - near[2] || box[0] > near[0] + near[2] || box[5] < near[1] - near[2] || box[2] > near[1] + near[2])) continue;
      const u = [t[3] - t[0], t[4] - t[1], t[5] - t[2]], v = [t[6] - t[0], t[7] - t[1], t[8] - t[2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], size = Math.hypot(...n);
      if (size < 1e-5) continue;
      list.push({ t, box, n: n.map(x => x / size), part: parts[owners[i]], label, color: [c[k], c[k + 1], c[k + 2]] });
    }
  });
  return list;
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// Where the edges of one triangle go through the other, away from its border
function crossing(a, b) {
  const [ax, ay, az] = b.t, d = b.n[0] * ax + b.n[1] * ay + b.n[2] * az;
  const h = [0, 3, 6].map(i => dot(b.n, a.t.subarray(i, i + 3)) - d);
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3;
    if (Math.abs(h[i]) < 0.02 || Math.abs(h[j]) < 0.02 || h[i] > 0 === h[j] > 0) continue;
    const s = h[i] / (h[i] - h[j]), p = [0, 1, 2].map(k => a.t[i * 3 + k] + (a.t[j * 3 + k] - a.t[i * 3 + k]) * s);
    if (inside(p, b, 0.02)) return p;
  }
  return null;
}
function inside(p, b, border) {
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3, e = [0, 1, 2].map(k => b.t[j * 3 + k] - b.t[i * 3 + k]), q = [0, 1, 2].map(k => p[k] - b.t[i * 3 + k]);
    const side = (b.n[0] * (e[1] * q[2] - e[2] * q[1]) + b.n[1] * (e[2] * q[0] - e[0] * q[2]) + b.n[2] * (e[0] * q[1] - e[1] * q[0])) / Math.hypot(...e);
    if (side < border) return false;
  }
  return true;
}
function samePlane(a, b) {
  const facing = Math.abs(dot(a.n, b.n));
  if (facing < 0.9999) return null;
  const d = Math.abs(dot(a.n, [b.t[0] - a.t[0], b.t[1] - a.t[1], b.t[2] - a.t[2]]));
  if (d > 0.004 || Math.max(...a.color.map((v, i) => Math.abs(v - b.color[i]))) < 0.02) return null;
  for (const [p, q] of [[a, b], [b, a]]) {
    const middle = [0, 1, 2].map(k => (p.t[k] + p.t[k + 3] + p.t[k + 6]) / 3);
    if (inside(middle, q, 0.05)) return middle;
    for (let i = 0; i < 3; i++) {
      const at = [0, 1, 2].map(k => p.t[i * 3 + k] * 0.9 + middle[k] * 0.1);
      if (inside(at, q, 0.05)) return at;
    }
  }
  return null;
}

// What the camera sees: it always looks from the same side, so one depth picture of the view is enough (same axes as isometric.js)
const across = [1, 0, -0.83], upward = [-0.24, 4.6 / (5 * 1.0736), -0.49];
const toward = (([a, b, c], [d, e, f]) => { const n = [b * f - c * e, c * d - a * f, a * e - b * d], l = Math.hypot(...n); return n.map(v => v / l); })(across, upward);
function depthPicture(list, pixel = 0.2) {
  const flat = list.map(tri => [0, 3, 6].map(i => { const p = tri.t.subarray(i, i + 3); return [dot(across, p) / pixel, dot(upward, p) / pixel, dot(toward, p)]; }));
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const tri of flat) for (const [x, y] of tri) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  x0 = Math.floor(x0); y0 = Math.floor(y0);
  const wide = Math.ceil(x1) - x0 + 1, high = Math.ceil(y1) - y0 + 1, depth = new Float32Array(wide * high).fill(-Infinity);
  flat.forEach(([a, b, c], index) => {
    if (list[index].label === 'see-through') return;
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(area) < 1e-9) return;
    for (let y = Math.max(y0, Math.ceil(Math.min(a[1], b[1], c[1]))); y <= Math.min(y1, Math.max(a[1], b[1], c[1])); y++) for (let x = Math.ceil(Math.min(a[0], b[0], c[0])); x <= Math.max(a[0], b[0], c[0]); x++) {
      const u = ((b[0] - x) * (c[1] - y) - (b[1] - y) * (c[0] - x)) / area, v = ((c[0] - x) * (a[1] - y) - (c[1] - y) * (a[0] - x)) / area, w = 1 - u - v;
      if (u < 0 || v < 0 || w < 0) continue;
      const at = (y - y0) * wide + x - x0, d = u * a[2] + v * b[2] + w * c[2];
      if (d > depth[at]) depth[at] = d;
    }
  });
  return p => {
    const x = Math.round(dot(across, p) / pixel) - x0, y = Math.round(dot(upward, p) / pixel) - y0, d = dot(toward, p);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (depth[(y + j) * wide + x + i] < d + 0.35) return true;
    return false;
  };
}

if (args.includes('--trees')) {
  const list = triangles(view('OUT').filter(([, o]) => o !== world.buildings.trees)).filter(tri => tri.box[4] > 0.5 * 1.0736), size = 6, cells = new Map();
  for (const tri of list) for (let x = Math.floor((tri.box[0] - 6) / size); x <= Math.floor((tri.box[3] + 6) / size); x++) for (let z = Math.floor((tri.box[2] - 6) / size); z <= Math.floor((tri.box[5] + 6) / size); z++) {
    const key = x * 4096 + z;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(tri);
  }
  // The part of a triangle below the crown's top, seen from above, and how near it comes to the trunk
  const reach = (tri, x, z, high) => {
    const p = [0, 3, 6].map(i => tri.t.subarray(i, i + 3)), cut = [];
    p.forEach((a, i) => { const b = p[(i + 1) % 3]; if (a[1] <= high) cut.push([a[0], a[2]]); if (a[1] <= high !== b[1] <= high) { const t = (high - a[1]) / (b[1] - a[1]); cut.push([a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t]); } });
    if (!cut.length) return Infinity;
    let near = Infinity, inside = cut.length > 2, sign = 0;
    cut.forEach((a, i) => {
      const b = cut[(i + 1) % cut.length], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dy) / l2)) : 0;
      near = Math.min(near, Math.hypot(x - a[0] - dx * t, z - a[1] - dy * t));
      const side = Math.sign(dx * (z - a[1]) - dy * (x - a[0]));
      if (side && sign && side !== sign) inside = false;
      sign ||= side;
    });
    return inside && sign ? 0 : near;
  };
  const trees = vm.runInContext('outdoorTrees', context), chance = vm.runInContext('isoChance', context), kept = [];
  let moved = 0, dropped = 0;
  for (let i = 0; i < trees.length; i += 3) {
    const [x, y, s] = [trees[i], trees[i + 1], trees[i + 2]];
    // the size depends on the place (buildIsometricVenue), so test with the largest it can be
    const free = (u, v) => { const c = chance(u, v), r = 1.9 + s * 0.6 + c * 0.8 + 0.15, high = (4.6 + s * 1.3 + c * 2.2) * 1.0736; return (cells.get(Math.floor(u / size) * 4096 + Math.floor(v / size)) ?? []).every(tri => reach(tri, u, v, high) > r); };
    const spots = [[x, y]];
    for (let r = 1; r <= 6; r++) for (let a = 0; a < 12; a++) spots.push([Math.round((x + Math.cos(a * Math.PI / 6) * r) * 10) / 10, Math.round((y + Math.sin(a * Math.PI / 6) * r) * 10) / 10]);
    const spot = spots.find(([u, v]) => free(u, v));
    if (!spot) { dropped++; continue; }
    if (spot !== spots[0]) moved++;
    kept.push(spot[0], spot[1], s);
  }
  const file = path.join(root, 'data/outdoor_trees.js'), text = fs.readFileSync(file, 'utf8');
  fs.writeFileSync(file, text.replace(/(outdoorTrees = )\[[^\]]*\]/, '$1[' + kept.join(',') + ']'));
  console.log(`${kept.length / 3} trees, ${moved} moved, ${dropped} dropped`);
  process.exit(0);
}

// A rule names a shape and the function that draws it on each side, for example "facade buildOutsideCity". "*" fits all.
const matches = ({ a, b }, id) => { const [, p, q] = id.split(' | '), fits = (rule, side) => rule === '*' || side.startsWith(rule); return fits(a, p) && fits(b, q) || fits(a, q) && fits(b, p); };
const accepted = JSON.parse(fs.readFileSync(path.join(root, 'tools/clipping_ok.json'), 'utf8'));
let bad = 0;
for (const name of wanted.length ? wanted : ['OUT', '1F', ...world.wingFloors.keys(), ...floorOrder.filter(f => f !== '1F')]) {
  const list = triangles(view(name)), size = 6, cells = new Map(), partBox = new Map();
  for (const tri of list) {
    const box = partBox.get(tri.part);
    if (!box) partBox.set(tri.part, [...tri.box]);
    else for (let k = 0; k < 3; k++) { box[k] = Math.min(box[k], tri.box[k]); box[k + 3] = Math.max(box[k + 3], tri.box[k + 3]); }
  }
  const found = new Map(), seen = depthPicture(list);
  list.forEach((tri, index) => {
    for (let x = Math.floor(tri.box[0] / size); x <= Math.floor(tri.box[3] / size); x++) for (let z = Math.floor(tri.box[2] / size); z <= Math.floor(tri.box[5] / size); z++) {
      const key = x * 4096 + z;
      if (!cells.has(key)) cells.set(key, []);
      const cell = cells.get(key);
      for (const other of cell) {
        const o = list[other];
        if (o.part === tri.part || o.box[1] > tri.box[4] + 0.01 || o.box[4] < tri.box[1] - 0.01 || o.box[0] > tri.box[3] || o.box[3] < tri.box[0] || o.box[2] > tri.box[5] || o.box[5] < tri.box[2]) continue;
        let at = samePlane(tri, o);
        if (at && Math.abs(tri.n[1]) > 0.99) { const [p, q] = [partBox.get(tri.part), partBox.get(o.part)]; if (Math.abs(p[1] - q[4]) < 0.01 || Math.abs(q[1] - p[4]) < 0.01) at = null; }
        const flat = !!at, hit = at || crossing(tri, o) || crossing(o, tri);
        if (!hit) continue;
        const [a, b] = [partBox.get(tri.part), partBox.get(o.part)];
        const deep = flat ? 0 : Math.min(...[0, 1, 2].map(k => Math.min(a[k + 3], b[k + 3]) - Math.max(a[k], b[k])));
        if (!flat && deep < least) continue;
        if (!hidden && !seen(hit)) continue;
        const [first, second] = [[tri, place(tri.part)], [o, place(o.part)]].sort((p, q) => p[1] < q[1] ? -1 : 1);
        const id = `${flat ? 'flicker' : 'cut'} | ${first[1]} | ${second[1]}`;
        if (!found.has(id)) found.set(id, { deep: 0, pairs: new Set(), at: null, labels: `${first[0].label} / ${second[0].label}` });
        const entry = found.get(id);
        entry.pairs.add(first[0].part).add(second[0].part);
        if (deep >= entry.deep) { entry.deep = deep; entry.at = [hit[0], hit[2], hit[1] / 1.0736]; }
      }
      cell.push(index);
    }
  });
  const rows = [...found].map(([id, e]) => ({ id, ...e, why: accepted.find(rule => matches(rule, id) && (!rule.deep || e.deep <= rule.deep)) }))
    .filter(row => every || !row.why).sort((p, q) => q.deep - p.deep);
  bad += rows.filter(row => !row.why).length;
  console.log(`\n${name}: ${list.length} triangles, ${rows.length} places`);
  for (const { id, deep, pairs: shapes, at, labels, why } of rows) console.log(`${deep.toFixed(2).padStart(6)} ${String(shapes.size).padStart(4)}  [${at.map(v => v.toFixed(1)).join(', ')}]  ${labels}  ${id}${why ? '  OK: ' + why.why : ''}`);
}
process.exitCode = bad ? 1 : 0;
