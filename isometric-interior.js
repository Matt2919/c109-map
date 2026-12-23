// The inside of Tokyo Big Sight. Walls, columns and staircases come from the venue's own plans (data/venue_interior.js);
// the rest is modeled here from its photographs. docs/ISOMETRIC.md lists the sources.
// Walls are cut off at about 1.7 m, like an opened model, so every room can be seen from above.
const isoRect = ([x, y, w, h]) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

const isoInk = {
  stone: '#dad6cb', pale: '#e3e6e8', beige: '#d3ccbd', deck: '#d2d2cd', concrete: '#b4b8c0', service: '#a3aaba', room: '#c3c8d2', carpet: '#aba194',
  dark: '#6b7387', wood: '#bd8d54', oak: '#d8b988', wc: '#a5cdd2', shop: '#ecd9b4', food: '#e6c49d', office: '#b9c3d4', green: '#5f8071', black: '#4a4f58',
  wallTop: '#f4f6f8', wall: '#b9c1cf', column: '#cfd2d6', columnSide: '#a9aeb8', steel: '#dfe5ec', glass: '#9fcbe0', belt: '#3b4252',
};
// What each kind of 2F floor is made of (venue_structure.js names the kind)
const isoFloorPaint = { galleria: isoInk.pale, bridge: '#d5d9de', concourse: isoInk.stone, hall: isoInk.stone, deck: isoInk.deck, rooms: isoInk.room, south: '#e6e1d6' };

// The traced outlines are stored as steps of a tenth of a grid unit
const isoTraced = {};
// Some thin walls were traced with no thickness: both sides lie in one place and flicker. Move the outline of such a wall
// out by a few centimetres. Other walls stay as they are.
function isoThicken(ring, hole, by = 0.04) {
  const points = ring.filter((p, i) => { const q = ring[(i + 1) % ring.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-6; }), n = points.length;
  if (n < 2) return ring;
  const edges = points.map((p, i) => { const q = points[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return { p, l, way: [(q[0] - p[0]) / l, (q[1] - p[1]) / l] }; });
  const flat = edges.some((a, i) => edges.some((b, j) => {
    if (j <= i || a.way[0] * b.way[0] + a.way[1] * b.way[1] > -0.9999) return false;
    const [dx, dy] = [b.p[0] - a.p[0], b.p[1] - a.p[1]], along = dx * a.way[0] + dy * a.way[1];
    return Math.abs(dx * a.way[1] - dy * a.way[0]) < 0.02 && Math.min(a.l, along) - Math.max(0, along - b.l) > 0.05;
  }));
  if (!flat) return ring;
  const area = points.reduce((sum, [x, y], i) => { const [u, v] = points[(i + 1) % n]; return sum + x * v - u * y; }, 0);
  const side = (area < 0 ? -1 : 1) * (hole ? -1 : 1);
  return points.flatMap(([x, y], i) => {
    const a = edges[(i + n - 1) % n].way, b = edges[i].way, dot = a[0] * b[0] + a[1] * b[1];
    const [ax, ay, bx, bz] = [a[1] * side, -a[0] * side, b[1] * side, -b[0] * side];
    if (dot > -0.5) return [[x + (ax + bx) / (1 + dot) * by, y + (ay + bz) / (1 + dot) * by]];
    const past = (a[0] * b[1] - a[1] * b[0]) * side > -1e-6 ? 1 : 0; // the end of a wall gets a square end
    return [[x + (ax + a[0] * past) * by, y + (ay + a[1] * past) * by], [x + (bx - b[0] * past) * by, y + (bz - b[1] * past) * by]];
  });
}
function isoPlan(level) {
  if (isoTraced[level]) return isoTraced[level];
  const plan = c109VenueInterior[level];
  if (!plan) return null;
  const ring = steps => { const out = []; let x = 0, y = 0; for (let i = 0; i < steps.length; i += 2) out.push([(x += steps[i]) / 10, (y += steps[i + 1]) / 10]); return out; };
  const wall = rings => rings.map((steps, i) => isoThicken(ring(steps), i > 0));
  return isoTraced[level] = {
    walls: plan.walls.map(wall),
    stairs: plan.stairs.map(([x, y, dx, dy, run, wide]) => ({ at: [x / 10, y / 10], way: [dx / 100, dy / 100], run: run / 10, wide: wide / 10 })),
    halls: Object.fromEntries(Object.entries(plan.halls ?? {}).map(([key, walls]) => [key, walls.map(wall)])),
    columns: plan.columns.map(([x, y, r]) => [x / 10, y / 10, r / 100]),
  };
}

// The tools for one floor: "b" takes solid shapes, "g" takes glass, "e" is the height of the floor in metres.
function isoKit(b, g, e, level) {
  const { bar } = isoShapes(b);
  let layer = 0;
  // Floor patches lie on each other in the order they are drawn
  const patch = (ring, paint, holes = []) => { layer += 0.002; if (holes.length) b.prism(ring, e + 0.03 + layer, e + 0.03 + layer, paint, paint, undefined, true, holes); else b.prism(ring, e + 0.03 + layer, e + 0.03 + layer, paint); };
  const area = (x0, y0, x1, y1, paint) => patch([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], paint);
  // The floor itself: a slab with an edge
  const slab = (ring, paint, holes = []) => {
    // with an opening for every flight that comes up through it
    const mouths = isoOpenings(level).map(options => options.find(option => option.every(p => isoInside(p, ring) && !holes.some(hole => isoInside(p, hole))))).filter(Boolean);
    b.prism(ring, e - 0.9, e + 0.03, paint, isoMix(paint, '#5b6784', 0.55), undefined, true, [...holes, ...mouths]);
    for (const mouth of mouths) b.railing(mouth, e, 1.05, isoInk.steel, isoInk.glass, isoInk.steel);
  };
  const line = (points, width, paint) => { layer += 0.002; b.strip(points, width, e + 0.03 + layer, paint, 0); };
  // Start again near the bottom, for a part of the building that shares no floor with the last one. The first patches
  // (0.002 to 0.01) are the wide bands around the halls, and everything has to stay above those.
  const apart = () => { layer = 0.012; };
  const top = () => e + 0.05 + layer;

  function plan(high = 1.7, paint = isoInk.wall, cap = isoInk.wallTop, keep = () => true) {
    const traced = isoPlan(level);
    for (const rings of traced.walls) if (keep(rings[0][0])) b.wallShape(rings, e, e + high, cap, paint);
    for (const { at, way, run, wide } of traced.stairs) {
      if (!keep(at)) continue;
      const steps = Math.max(4, Math.min(9, Math.round(run / 0.55))), across = [-way[1], way[0]];
      for (let i = 0; i < steps; i++) {
        const ends = [i, i + 1].map(k => (k / steps - 0.5) * run).map(t => [at[0] + way[0] * t, at[1] + way[1] * t]);
        b.wallSegment(ends[0], ends[1], e, e + 0.2 + (i + 1) / steps * (high - 0.5), wide - 0.24, '#e6eaf0', '#7f8aa2');
      }
    }
    for (const [x, y, r] of traced.columns) if (keep([x, y])) b.cylinder(x, y, r, e, e + high + 1, isoInk.column, isoInk.columnSide, 8);
  }
  // A line or ring cut open where a flight of stairs begins or ends on this floor
  function open(points, closed, draw) {
    const mouths = isoFlights.flatMap(({ from, p, to, q, width }) => [[from, p], [to, q]].filter(([floor]) => floor === level).map(([, at]) => [at, width * gridPerMetre / 2 + 0.35]));
    for (const [x, y, r] of isoPlan(level)?.columns ?? []) mouths.push([[x, y], r + 0.08, 0.5]);
    const ends = closed ? [...points, points[0]] : points;
    for (let i = 1; i < ends.length; i++) {
      const [a, c] = [ends[i - 1], ends[i]], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy);
      if (l < 0.3) continue;
      const cuts = mouths.map(([[x, y], half, near = 1.6]) => {
        const t = ((x - a[0]) * dx + (y - a[1]) * dy) / l, off = Math.abs((x - a[0]) * dy - (y - a[1]) * dx) / l;
        return off < near && t > -half && t < l + half ? [Math.max(0, t - half), Math.min(l, t + half)] : null;
      }).filter(Boolean).sort((p, q) => p[0] - q[0]);
      let from = 0;
      const at = t => [a[0] + dx * t / l, a[1] + dy * t / l], piece = (s, t) => { if (t - s > 0.5) draw(at(s), at(t), t - s); };
      for (const [s, t] of cuts) { piece(from, s); from = Math.max(from, t); }
      piece(from, l);
    }
  }
  // Glass balustrade with a steel rail
  const rail = (points, closed = false, high = 1.1) => open(points, closed, (a, c, l) => {
    g.wallSegment(a, c, e + 0.06, e + high - 0.1, 0.1, isoInk.glass);
    b.wallSegment(a, c, e + high - 0.1, e + high, 0.2, isoInk.steel);
    const n = Math.max(1, Math.round(l / 4.5));
    for (let i = 0; i <= n; i++) { const t = Math.min(1 - 0.12 / l, Math.max(0.12 / l, i / n)); b.box(a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, 0.16, 0.16, e, e + high - 0.1, isoInk.steel, '#a7b2c2'); }
  });
  // Tall glass front with upright frames
  const front = (points, high = 3.6, step = 3.2, closed = false) => open(points, closed, (a, c, l) => {
    g.wallSegment(a, c, e + 0.05, e + high - 0.18, 0.1, isoInk.glass);
    b.wallSegment(a, c, e + high - 0.18, e + high, 0.34, '#f4f6f8', '#c3ccd8');
    const n = Math.max(1, Math.round(l / step));
    for (let i = 0; i <= n; i++) { const t = Math.min(1 - 0.12 / l, Math.max(0.12 / l, i / n)); b.box(a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, 0.2, 0.2, e, e + high - 0.18, '#f4f6f8', '#b9c3d0'); }
  });
  const block = (x, y, w, d, high, topPaint, side = topPaint, low = 0) => b.box(x, y, w, d, e + (low || 0.03), e + high, topPaint, side);
  const inside = (ring, x, y) => !ring || isoInside([x, y], ring);
  // Rows of white tables with blue chairs, as in every meeting room here. "way" is the side the people look to.
  function classroom(x0, y0, x1, y1, way = 'y-', table = '#f2f1ec', chair = '#3f5fa8') {
    const long = way[0] === 'y' ? [x0, x1] : [y0, y1], deep = way[0] === 'y' ? [y0, y1] : [x0, x1], sign = way[1] === '-' ? 1 : -1;
    const seats = Math.max(1, Math.floor((long[1] - long[0] + 0.7) / 2.7)), rows = Math.max(1, Math.floor((deep[1] - deep[0]) / 1.75));
    const size = (l, w) => way[0] === 'y' ? [l, w] : [w, l];
    for (let r = 0; r < rows; r++) for (let s = 0; s < seats; s++) {
      const l = (long[0] + long[1]) / 2 + (s - (seats - 1) / 2) * 2.7, d = (deep[0] + deep[1]) / 2 + (r - (rows - 1) / 2) * 1.75, at = off => way[0] === 'y' ? [l, d + off * sign] : [d + off * sign, l];
      block(...at(-0.25), ...size(1.95, 0.6), 0.75, table, '#8d96a6', 0.6);
      block(...at(0.42), ...size(1.6, 0.42), 0.5, chair, '#2c4581');
    }
  }
  function dining(x0, y0, x1, y1, paint = '#e9d8bb', chair = '#a5673f', ring) {
    for (let y = y0 + 1.1; y <= y1 - 1; y += 3) for (let x = x0 + 1.4; x <= x1 - 1.3; x += 3.5) {
      if (!inside(ring, x, y) || (isoPlan(level)?.columns ?? []).some(([u, v]) => Math.abs(u - x) < 2.2 && Math.abs(v - y) < 1.6)) continue;
      block(x, y, 1.2, 1.1, 0.74, paint, '#9b8468', 0.6);
      for (const side of [-1, 1]) block(x + side * 1.08, y, 0.5, 0.7, 0.5, chair, '#7b4a2d');
    }
  }
  function shelves(x0, y0, x1, y1, along = 'x') {
    const goods = ['#e2574c', '#f1b13b', '#4f9bd1', '#6fb36a', '#f3f3ee', '#a86fb5'];
    const [a0, a1, c0, c1] = along === 'x' ? [x0, x1, y0, y1] : [y0, y1, x0, x1];
    for (let c = c0 + 0.9; c <= c1 - 0.6; c += 2.1) for (let a = a0 + 1.2, i = Math.round(c); a <= a1 - 1; a += 2.1, i++) {
      const [x, y] = along === 'x' ? [a, c] : [c, a], size = along === 'x' ? [1.9, 0.8] : [0.8, 1.9];
      block(x, y, ...size, 1.2, goods[i % goods.length], '#e9ecef');
    }
  }
  // A service desk with a wooden front
  const desk = (x, y, w, d, front = isoInk.oak) => { block(x, y, w, d, 1.02, '#f5f2ea', front); block(x, y, w + 0.18, d + 0.18, 1.1, '#fbfaf6', '#e6e1d4', 1.02); };
  const sofa = (x, y, w, d, paint = '#5b6478') => { block(x, y, w, d, 0.44, paint, '#3f475a'); };
  const plant = (x, y, r = 0.7, high = 1.7) => {
    b.cylinder(x, y, r, e + 0.03, e + 0.6, '#d9d6cd', '#a9a79f', 6);
    b.tapered(isoTurned(x, y, r * 1.35), e + 0.62, isoTurned(x, y, r * 0.5), e + high, '#5f9a5e');
  };
  // Green in a planter that is already there
  const shrub = (x, y, r = 0.9, low = 0.52, high = 1.7) => b.tapered(isoTurned(x, y, r), e + low, isoTurned(x, y, r * 0.4), e + high, '#5f9a5e');
  const machines = (x, y, n, along = 'x') => { for (let i = 0; i < n; i++) { const t = (i - (n - 1) / 2) * 1.15; block(x + (along === 'x' ? t : 0), y + (along === 'x' ? 0 : t), 1.05, 1.05, 1.85, ['#f2f4f6', '#d8483e', '#3f78c4'][i % 3], ['#c9d0da', '#a7352d', '#2f5c99'][i % 3]); } };
  const lockers = (x, y, n, along = 'x') => { for (let i = 0; i < n; i++) { const t = (i - (n - 1) / 2) * 1.05, at = along === 'x' ? [x + t, y] : [x, y + t]; block(...at, ...(along === 'x' ? [1, 0.7] : [0.7, 1]), 1.8, '#7fb0b8', i % 2 ? '#5b929c' : '#69a1ab'); } };
  // A dark hall sign with the color of its building
  const sign = (x, y, paint, w = 1.5, high = 4.6) => { block(x, y, w, w, high, '#2b2f38', '#23262e'); block(x, y, w + 0.1, w + 0.1, high - 0.5, paint, paint, high - 1.5); };
  // A moving walkway: belts between glass sides, with steel plates at the ends
  function walkway(p, q, lanes = 1) {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]), u = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], n = [-u[1], u[0]], half = lanes * 0.72;
    const at = (t, v) => [p[0] + u[0] * t + n[0] * v, p[1] + u[1] * t + n[1] * v];
    b.wallSegment(at(0, 0), at(l, 0), e, e + 0.16, half * 2 + 0.3, '#c9d0da', '#98a3b5');
    for (let i = 0; i < lanes; i++) { const v = (i - (lanes - 1) / 2) * 1.44; b.wallSegment(at(1.2, v), at(l - 1.2, v), e + 0.16, e + 0.18, 1.02, isoInk.belt); }
    for (let i = 0; i <= lanes; i++) {
      const v = (i - lanes / 2) * 1.44;
      g.wallSegment(at(0.7, v), at(l - 0.7, v), e + 0.18, e + 0.95, 0.09, isoInk.glass);
      b.wallSegment(at(0.5, v), at(l - 0.5, v), e + 0.95, e + 1.08, 0.24, '#30353f', '#30353f');
    }
  }
  return { apart, slab, patch, area, line, plan, open, rail, front, block, classroom, dining, shelves, desk, sofa, plant, shrub, machines, lockers, sign, walkway, bar, top };
}

// The floor of a hall that has been opened. The booths and their columns come from the C109 booth plan.
function buildGroundHallInterior(wing, groundPolys, interior) {
  const traced = isoPlan('1F').halls[wing.key] ?? [];
  for (const rings of traced) interior.wallShape(rings, 0.04, 1.86, isoInk.wallTop, isoInk.wall);
  const { key } = wing, insideAny = pt => groundPolys.some(([, , , P]) => isoInside(pt, P));
  const detail = c109VenueGeometry.interiors[key];
  if (!detail) return;
  const remap = ([px, py]) => {
    if (!wing.interiorRect) return [px, py];
    const [ox, oy, ow, oh] = wing.interiorRect, [nx, ny, nw, nh] = wing.rect;
    return [nx + ((px - ox) / ow) * nw, ny + ((py - oy) / oh) * nh];
  };
  const boxes = traced.map(([ring]) => { const xs = ring.map(p => p[0]), ys = ring.map(p => p[1]); return [Math.min(...xs) - 0.8, Math.min(...ys) - 0.8, Math.max(...xs) + 0.8, Math.max(...ys) + 0.8, ring]; });
  for (const [px, py, wall] of detail.pillars) {
    const [x, y] = remap([px, py]);
    if (!insideAny([x, y]) || boxes.some(([x0, y0, x1, y1, outline]) => x > x0 && x < x1 && y > y0 && y < y1 && (isoInside([x, y], outline) || outline.some(([u, v], i) => {
      const [s, t] = outline[(i + 1) % outline.length], l2 = (s - u) ** 2 + (t - v) ** 2 || 1, f = Math.max(0, Math.min(1, ((x - u) * (s - u) + (y - v) * (t - v)) / l2));
      return Math.hypot(x - u - (s - u) * f, y - v - (t - v) * f) < 0.8;
    })))) continue; // the wall has a column there
    const r = wall ? 0.42 : 0.36;
    interior.box(x, y, r * 2.5, r * 2.5, 0.17, 0.3, '#d9b93c', '#8d8250');
    interior.box(x, y, r * 2, r * 2, 0.3, wall ? 2.4 : 2, isoInk.column, isoInk.columnSide);
  }
  // Covers of the service trenches in the floor
  for (const [, , , points] of groundPolys) {
    const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
    for (let y = Math.min(...ys) + 6; y < Math.max(...ys) - 3; y += 6.44) {
      const hits = isoCross(points, 1, y);
      for (let i = 0; i + 1 < hits.length; i += 2) if (hits[i + 1] - hits[i] > 6) interior.strip([[hits[i] + 1, y], [hits[i + 1] - 1, y]], 0.28, 0.18, '#969ca9', 0);
    }
  }
}

const isoVoids = level => c109VenueStructure.slabs.filter(([n]) => n === (level === '2F' ? 2 : 0)).flatMap(([, , holes = []]) => holes);

const isoInsideFloors = {
  '1F'(k) {
    const { apart, patch, area, line, plan, front, block, classroom, dining, shelves, desk, sofa, plant, machines, lockers, sign } = k;
    // The bands around the halls: loading side, offices, restrooms and stairs
    for (const ring of [[[222, 341], [526, 341], [526, 453], [222, 453]], [[172, 508.4], [474, 508.4], [474, 603], [172, 603]], [[661.5, 248.5], [771, 248.5], [784, 255], [861, 255], [871, 260], [871, 407], [818.5, 408.2], [809.5, 399], [805, 393], [805, 311], [723.5, 311], [723.5, 403], [716, 408.4], [661.5, 408.4]],
      [[783, 37], [875, 37], [875, 206], [858, 206], [847, 217], [847, 231], [783, 231]], [[148, 387], [191.8, 387], [170.2, 468.4], [161.3, 496], [161.3, 619.6], [20, 619.6], [20, 600], [92, 482], [98, 469]]]) patch(ring, isoInk.concrete);

    // East Galleria: beige stone with dark green bands across the open bays
    patch([[187, 452.8], [519, 452.8], [519, 487], [511, 487], [511, 508.4], [178.5, 508.3], [179, 499.5], [187, 498.7]], isoInk.beige);
    for (const [y0, y1, x0, x1] of [[464, 477, 255, 300], [464, 477, 350, 395], [464, 477, 445, 466], [484.6, 496.6, 212, 252], [484.6, 496.6, 303, 347], [484.6, 496.6, 397, 442]]) {
      for (let x = x0 + 2.4; x < x1; x += 4.8) line([[x, y0], [x, y1]], 1.7, isoInk.green);
    }
    for (const x of [234.6, 329.8, 424.6]) line([[x, 478.6], [x, 482.6]], 26, '#c3c7c2');
    area(186.5, 463.4, 217, 474, '#8f97a8'); // ramp down to the parking under East 4–6
    for (const [x0, y0, x1, y1] of [[305, 457, 316, 469.6], [400, 457, 411, 469.6], [194, 491.5, 201, 504], [288.5, 491.8, 296, 504.4], [382.5, 492, 390.5, 504.8], [466.8, 487, 472.6, 498]]) area(x0, y0, x1, y1, isoInk.wc);
    for (const [x0, y0, x1, y1] of [[238, 457, 258, 467.6], [333, 457.4, 353, 469.6], [428, 457.6, 448, 469.6], [249.3, 492, 269.6, 504.4], [344.4, 492, 364.8, 504.8], [438.8, 498.4, 459.6, 505]]) {
      area(x0, y0, x1, y1, isoInk.office);
      for (let x = x0 + 3; x < x1 - 2; x += 5) block(x, (y0 + y1) / 2, 3, 1.5, 0.75, '#efece4', '#8f98a8', 0.55);
    }
    area(490, 470, 510, 475, '#8c7a66'); sofa(500, 472.4, 5, 1); sofa(505, 472.4, 2, 1); // VIP room
    for (const [x, y] of [[276.5, 463.6], [371.8, 464], [467.4, 464.3], [230.4, 497.4], [325.4, 497.6], [420.4, 497.8]]) sign(x, y, '#d8232f');
    for (const [x, y] of [[245.5, 474.2], [340.8, 474.4], [435, 474.8], [292.6, 487.1], [388, 487.4], [483, 475.2], [312.8, 474.2], [265.4, 487.1], [360.6, 487.4], [407.4, 474.6]]) { block(x, y, 1.9, 1.9, 0.5, '#d9d6cd', '#a5a298'); k.shrub(x, y, 0.8, 0.52, 2.2); }
    for (const [x, y] of [[253.7, 474.2], [301, 474.3], [349, 474.5], [396.4, 474.7], [443.6, 474.9], [253.7, 487], [301, 487.2], [349, 487.4], [396.4, 487.5], [443.6, 487.6]]) sofa(x, y, 2, 0.8, '#8c8577');
    lockers(298.4, 459.6, 4); lockers(393.4, 460, 4); lockers(207.5, 500.6, 4, 'y'); lockers(303.8, 500.6, 4, 'y'); lockers(486.7, 460.5, 4, 'y'); machines(319, 459.8, 3, 'y'); machines(414, 460.4, 3, 'y');
    front([[193.2, 474.6], [193.2, 486]], 3); front([[504.2, 475.6], [504.2, 487]], 3);

    apart();
    // East 7–8 Link Space
    patch([[109, 468.6], [169, 468.6], [161, 492], [96, 492]], '#c8cbd1');
    area(151.8, 469, 160.4, 475, isoInk.wc); area(152, 487, 160.6, 492.4, isoInk.wc); lockers(118, 473.4, 5); machines(140, 490.4, 4);

    apart();
    // West Atrium: beige, green and black stone in a lattice around the middle, as in the photographs
    patch([[723.5, 311.4], [809.5, 311.4], [809.5, 398.6], [799.8, 390.6], [781.6, 390.6], [774, 396.6], [760, 396.6], [760, 413], [736, 413], [736, 403], [723.5, 403]], isoInk.beige);
    const [cx, cy] = [766.6, 353], turned = (r, x = cx, y = cy) => isoTurned(x, y, r);
    patch(turned(33), isoInk.black); patch(turned(31), '#e4dfd1');
    for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
      if (Math.abs(i) < 2 && Math.abs(j) < 2) continue;
      patch(turned(2.9, cx + (i + j) * 3.35, cy + (i - j) * 3.35), (i + j) % 2 ? '#6d8d7f' : '#7f9b8e');
    }
    patch(turned(8.6), isoInk.black); patch(turned(7.4), '#efeadc'); patch(turned(2.4), isoInk.green);
    for (const [x, y] of [[738, 326], [795, 326], [738, 380]]) { patch(turned(9, x, y), isoInk.black); patch(turned(7.8, x, y), '#e4dfd1'); patch(turned(4, x, y), isoInk.green); }
    for (const [x0, y0, x1, y1] of [[724.4, 312, 731, 323], [731, 312, 737.4, 316.4], [803, 312, 809, 323.4], [796, 312, 803, 316.6], [738.4, 396.2, 747, 410], [751.6, 401, 759.4, 412]]) area(x0, y0, x1, y1, isoInk.wc);
    area(748.4, 396, 759.8, 400.4, '#e9f0ec'); block(754, 398.2, 2.2, 1, 0.6, '#ffffff', '#c9d0da');
    sign(742.7, 336, '#1d63b8'); sign(791, 336, '#1d63b8'); lockers(727.4, 330, 5, 'y'); lockers(806, 330, 5, 'y'); lockers(806, 364, 5, 'y'); machines(727.4, 368, 4, 'y');
    front([[774.4, 396.4], [781.6, 391.2], [800, 391.2], [809, 399.4]], 3.4);

    apart();
    // The passage from the Atrium under the Entrance Plaza to the Central Terminal
    patch([[760.8, 396.6], [772.4, 396.6], [772.4, 460], [776.4, 460], [776.4, 506.6], [757.8, 506.6], [757.8, 460], [760.8, 460]], isoInk.stone);
    for (let y = 402; y < 505; y += 9.6) line([[759, y], [775.4, y]], 0.5, '#a9a594');
    apart();
    // Conference Tower 1F: rooms 101–104, the foyer, the Reception Hall with its patterned carpet, offices
    patch([[664.6, 458], [757.6, 458], [757.6, 506.6], [723.6, 506.6], [723.2, 553], [667.4, 553], [667.4, 506], [664.6, 506]], isoInk.stone);
    area(674.4, 463.6, 693.2, 476, isoInk.carpet); area(694.8, 463.6, 713.4, 476, isoInk.carpet); area(724, 460.6, 732.8, 471, isoInk.carpet);
    classroom(676, 465.4, 692, 475, 'x-'); classroom(696, 465.4, 712.4, 475, 'x-'); classroom(725, 462, 732, 470);
    area(665.4, 480.4, 674.6, 496, isoInk.wc); area(738.2, 472.4, 748, 486.4, isoInk.wc); area(715, 472.2, 732.6, 476.4, '#8f8577'); desk(723.6, 476.6, 7, 0.8);
    area(749, 461, 757, 486, isoInk.office); for (const y of [464, 469, 474, 479]) block(753, y, 5, 1.4, 0.75, '#efece4', '#8f98a8', 0.55);
    area(675.6, 508.4, 714.6, 552, '#b7a5ab');
    ['#a9c48a', '#8ea7cf', '#c9b2cf', '#d8c39a', '#8ea7cf', '#a9c48a', '#c9b2cf', '#a9c48a', '#8ea7cf'].forEach((paint, i) => patch(isoTurned(682 + (i % 3) * 13, 515 + Math.floor(i / 3) * 10.5, 5.6), paint));
    block(686.5, 544.6, 14, 6, 0.8, isoInk.wood, '#7d5a33'); block(703.6, 544.6, 14, 6, 0.8, isoInk.wood, '#7d5a33');
    front([[675, 552.4], [692, 554.6], [698, 554.6], [715, 552.4]], 4.2);
    front([[724.6, 504.6], [732, 504.6]], 3); sofa(686, 484, 4, 1.2); sofa(700, 484, 4, 1.2); plant(711, 481); plant(679.6, 482);
    patch([[776.6, 458], [861, 458], [861, 506], [776.6, 506]], isoInk.office);
    for (let x = 790; x < 832; x += 7) for (let y = 466; y < 490; y += 5) { block(x, y, 5.2, 1.5, 0.75, '#efece4', '#8f98a8', 0.55); block(x, y + 1.3, 4.4, 0.5, 0.5, '#4b5f8a', '#364768'); }
    apart();
    // Central Terminal: bus and taxi islands under the plaza
    patch([[723.8, 507], [868, 507], [868, 602], [716, 602], [716, 553.4], [723.8, 553.4]], '#8c94a6');
    const island = (x0, y0, x1, y1) => { const r = Math.min(1.6, (x1 - x0) / 2.2, (y1 - y0) / 2.2); k.solid.prism([[x0 + r, y0], [x1 - r, y0], [x1, y0 + r], [x1, y1 - r], [x1 - r, y1], [x0 + r, y1], [x0, y1 - r], [x0, y0 + r]], 0.02, 0.2, '#cfd3da', '#8f98a8'); };
    for (const box of [[735, 531, 752, 534.4], [735, 534.8, 738.6, 586], [747.4, 546, 750.8, 582.6], [762.2, 531, 770.8, 582.6], [783, 530.6, 800, 534.2], [783, 546, 800, 554], [783, 565.6, 800, 569], [811.4, 531, 849, 582]]) island(...box);
    for (const [x, ys] of [[736.8, [533, 546, 552, 567, 581]], [749, [533, 552, 567, 581]], [763.8, [533, 546, 552, 567, 581]], [769.4, [533, 546, 552, 567, 581]], [784.6, [532.4, 547.6, 552.4, 567.4]], [798.4, [532.4, 547.6, 552.4, 567.4]], [812.8, [533, 546, 552, 567, 580]]]) for (const y of ys) k.solid.cylinder(x, y, 0.75, 0.2, 3, isoInk.column, isoInk.columnSide);
    for (const [x, y] of [[757, 541], [757, 556], [777, 541], [777, 571]]) { k.block(x, y, 2.5, 10.5, 3, '#f4f1dc', '#6fbf5a'); k.block(x, y, 2.56, 10, 2.5, '#27365a', '#27365a', 1.5); }
    for (const y of [537, 543, 549, 555]) { k.block(742.6, y, 1.8, 4.4, 1.05, '#f0c64a', '#d9a92c'); k.block(742.6, y, 1.6, 2.4, 1.5, '#f0c64a', '#24304e', 1.05); }

    apart();
    // Food court "Eat iT!" in the diamond beside West 2
    const court = [[800.6, 407], [832, 438], [821, 447], [771, 447], [774.6, 433.4]];
    patch(court, isoInk.food); dining(776, 411, 828, 434, '#f0e2c8', '#c06a35', [[800.6, 411], [826, 436], [818, 436], [801, 429], [790, 436], [779, 434]]);
    for (let x = 796; x < 812; x += 4) desk(x, 443.6, 3.2, 1.2, '#d9772e');

    apart();
    // Restaurants under the North Concourse
    const street = [[566, 579], [609, 580], [651.6, 536], [651.6, 520], [663, 509], [634, 508], [606, 514], [572, 548], [560, 570]];
    patch(street, isoInk.stone);
    for (const [ring, paint, chair] of [[[[574.6, 567.4], [588.6, 553.4], [599.4, 564.2], [586, 578.2], [571, 578.2]], '#e6c49d', '#8a4b34'], [[[600.4, 526.4], [611, 520.6], [626, 535.2], [619.6, 545.8]], '#d9c9a5', '#6c5a3e'], [[[637, 518.6], [650.4, 521], [650.4, 534.6], [641, 535.4], [636, 530]], '#b9cbb4', '#33684a'], [[[602.6, 573.4], [616.8, 559], [628.6, 557.6], [608.6, 578]], '#ead3b6', '#b3663a']]) {
      patch(ring, paint); const xs = ring.map(p => p[0]), ys = ring.map(p => p[1]), mid = isoCenter(ring), small = ring.map(p => [mid[0] + (p[0] - mid[0]) * 0.82, mid[1] + (p[1] - mid[1]) * 0.82]);
      dining(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), '#f0e4cf', chair, small);
    }
    front([[566, 579.4], [608.4, 579.4], [651.4, 535.4], [651.4, 520.8]], 3.4);

    apart();
    // South: pale stone, wooden shingles, the lobby under its square roof
    patch([[847, 217], [858, 206], [875, 206], [876.6, 219], [887, 229.6], [866, 250], [847, 231]], '#e6e1d6');
    front([[847.4, 231], [866, 249.4], [886.4, 229.4]], 4); desk(858.6, 238.4, 5, 1.6); plant(879, 229); plant(868, 243); sofa(874.6, 235.6, 1.2, 3);
    area(845.8, 213, 850, 227, isoInk.wc); area(786, 52, 790.6, 74, isoInk.wc); area(786, 133, 790.6, 152, isoInk.wc);
    apart();
    // The car park south of South 2
    area(788, 2, 870, 36, '#7d8596');
    parked(k, 822, 868, 31.5, 7); parked(k, 814, 846, 12, 7);
    plan();
  },
  '2F'(k) {
    const { patch, area, line, plan, rail, front, block, classroom, dining, shelves, desk, sofa, plant, machines, lockers, sign, walkway, bar } = k;
    for (const hole of isoVoids('2F')) rail(hole, true);
    // East Galleria: a pale central walk with rows of small dark tiles between two lines of moving walkways
    for (let x = 200; x < 494; x += 2.6) for (const y of [479.5, 481.5]) if (!(x > 211 && x < 250)) block(x, y, 0.45, 0.45, 0.05, '#7f8794');
    for (const [a, c] of [[258, 297.4], [305.6, 344.6], [353, 391.8], [400.6, 439.6], [448, 470.4]]) { walkway([a, 477.8], [c, 477.8]); walkway([a, 483.2], [c, 483.2]); }
    for (const x of [216, 224, 232, 240]) { sofa(x, 478, 3, 0.8, '#8c8577'); sofa(x, 482.4, 3, 0.8, '#8c8577'); }
    // Rows of offices, and the four restaurants on their balconies over the bays
    for (const [x0, x1] of [[235, 272.5], [283, 300.6], [339.4, 368], [377, 395], [433.6, 462.4], [472.8, 497]]) area(x0, 453.4, x1, 461.4, isoInk.office);
    for (const [x0, x1] of [[206, 225], [235.4, 263.6], [301.8, 320], [330, 357.6], [396, 414.4], [424.6, 452.4]]) area(x0, 499.4, x1, 507.6, isoInk.office);
    for (const [x0, y0, x1, y1] of [[301.8, 453.4, 311, 461], [396, 453.6, 405.6, 461.4], [502.6, 454, 510.4, 461.6], [193, 500.4, 205, 507.6], [291.6, 500, 301.2, 507.6], [386.8, 500, 395.6, 507.8]]) area(x0, y0, x1, y1, isoInk.wc);
    for (const [x0, y0, x1, y1, paint, chair, planter] of [[306, 455, 344, 468.4, '#e6c49d', '#8a4b34', 469.6], [401.4, 455.4, 439, 468.8, '#d9c9a5', '#6c5a3e', 470], [258.8, 492, 297, 506.6, '#ead3b6', '#b3663a', 491], [355, 494, 390.6, 506.8, '#e2cfc0', '#39527f', 491.4]]) {
      area(x0, y0, x1, y1, paint);
      const north = y0 < 480; dining(x0 + 1, north ? 461.6 : 493.6, x1 - 1, north ? 468.4 : 500.4, '#f0e4cf', chair);
      desk((x0 + x1) / 2 - 11, north ? 458 : 504, 9, 1.3); desk((x0 + x1) / 2 + 11, north ? 458 : 504, 9, 1.3);
      rail(north ? [[x0, planter - 0.5], [x1, planter - 0.5]] : [[x0, planter + 0.5], [x1, planter + 0.5]]);
      for (const t of [0.25, 0.5, 0.75]) plant(x0 + (x1 - x0) * t, planter - (north ? 1.4 : -0.9), 0.55, 1.8);
    }
    area(452.8, 500, 462.4, 507.8, '#e9f1ec'); shelves(453.4, 501, 462, 507.4); block(457.6, 499.8, 9.4, 0.3, 2.4, '#4aa564', '#3f8f56', 1.7); // FamilyMart
    desk(479.8, 478, 3, 1); for (const x of [276.5, 371.8, 467.2]) sign(x, 463.4, '#d8232f', 1.3, 3.8); for (const x of [230.2, 325.2, 420.2]) sign(x, 497.6, '#d8232f', 1.3, 3.8);
    front([[196.4, 461.4], [196.4, 498.4]], 3.4); front([[501.6, 463], [502, 481]], 3.4); lockers(476, 456.6, 5); machines(200, 463.4, 4); lockers(446, 463.6, 1);
    rail([[187, 460.4], [187, 498.7], [179.4, 499.6], [178.8, 508]]); rail([[520.5, 459.7], [535.5, 458], [535.5, 468.6], [521.4, 492.2]]); rail([[500, 520.5], [489.5, 520.5], [489.5, 598]]); rail([[470, 520], [483.5, 520.5], [483.5, 603.6]]);

    // Connecting bridge: leaning glass on both sides, two moving walkways and rows of seats
    front([[516.4, 491.6], [585.4, 530.8]], 3.6, 4); front([[503.2, 515.2], [574.4, 556]], 3.6, 4);
    walkway([517.8, 495.6], [582.4, 532.4], 2); walkway([506.2, 513.6], [571, 550.2], 2);
    for (let i = 1; i < 10; i++) for (const [x, y] of [[510, 495.4], [503.1, 507.7]]) benchAlong(k, [x + i * 7.1, y + i * 4.05], [0.87, 0.5]);
    // North Concourse
    front([[667, 506.6], [651.8, 520.6], [636.6, 535.4], [622.6, 549.8], [593.8, 579], [579.2, 564.6], [583, 560.6]], 3.8, 3.4); front([[597.4, 537.4], [627.6, 505]], 3.8, 3.4);
    rail([[652, 521], [652, 536], [637.3, 550.4], [622.8, 550.2]]); lockers(612, 524.6, 1); for (const [x, y] of [[606, 556], [617, 545], [629, 532]]) plant(x, y);

    // Entrance Hall: light stone, a colonnade on both sides, shops to the north and the escalators to the south
    line([[628, 476.4], [733, 476.4]], 0.6, '#b9b29d'); for (let x = 636.6; x < 730; x += 9.6) line([[x, 465], [x, 488]], 0.35, '#c5bfad');
    area(629.6, 450, 640, 457, '#d9b48b'); dining(630, 450, 640, 456, '#f0e4cf', '#7a4a30'); area(640, 450, 647.4, 457, '#e8eff6'); shelves(640.6, 450.4, 647, 456.6, 'y'); block(643.8, 457.5, 7, 0.3, 2.4, '#2f78c0', '#2b6db0', 1.7);
    area(650, 449.6, 667, 457, isoInk.wc); area(665.4, 418.4, 694, 437, '#d6dfe8'); area(665.4, 438.2, 690, 448, '#d6dfe8');
    for (const y of [422, 427, 432]) block(676, y, 12, 1.6, 0.75, '#f3efe4', '#8f98a8', 0.55); desk(684, 443, 8, 1.3); sofa(670, 443, 4, 1.4);
    area(712.8, 450.4, 715.6, 455.4, '#f0d7dc'); for (const x of [716.6, 718.8, 721]) block(x, 458, 1.3, 1.2, 1.5, '#e8edf2', '#3f78c4');
    area(672, 490.6, 684.6, 494.6, isoInk.shop); shelves(673, 491, 684, 494.6); desk(711.2, 487.6, 4, 1.2); lockers(650, 495.8, 5); lockers(676, 452, 3, 'y'); machines(642.6, 499.6, 5);
    for (const [x, y] of [[659.4, 471.6], [650, 481.6]]) { line([[x - 3, y + 2.4], [x + 3, y - 2.4]], 2.2, '#8d97a8'); block(x, y, 1.6, 1.6, 0.5, '#c9c4b5', '#8d8a80'); }
    sofa(690, 470.6, 4, 1); sofa(702, 470.6, 4, 1); sofa(690, 481.6, 4, 1); sofa(702, 481.6, 4, 1);
    front([[627, 457.4], [627, 463.2], [622.2, 463.2], [622.2, 489.8], [627, 489.8], [627, 496]], 4, 3.2);
    // The Main Entrance: a glass front with four revolving doors
    front([[733.4, 457], [733.4, 463], [735, 463], [735, 468.4]], 4.2, 2.4); front([[735, 484.4], [735, 490], [733.4, 490], [733.4, 496]], 4.2, 2.4);
    for (const y of [471, 474.6, 478.4, 482]) for (const turn of [0, Math.PI / 2]) k.vane(735, y, 1.5, turn + 0.5, 2.5);
    block(735, 476.4, 2.2, 16.6, 3.3, '#f4f6f8', '#c3ccd8', 2.6);
    // South Concourse with its folded glass wall, and the café over the Atrium
    front([[723.8, 448.4], [723.8, 432.5], [731, 425.2], [738, 432.4], [738, 418], [745.5, 410.6], [752.6, 417.6], [752.6, 403], [759.5, 396.2], [767, 402.8], [767, 388.6]], 4, 3); front([[767.2, 388.4], [781, 387.9]], 3);
    rail([[724.4, 389.4], [729.6, 389.4], [732.9, 392.7], [738.5, 387.2]]); rail([[746.4, 393.1], [760, 380], [774, 379.9], [781.3, 387.6]]);
    patch([[757, 383.6], [760.4, 380.6], [773.6, 380.5], [780, 387], [757, 387.4]], '#c9a27a'); dining(757, 380, 780, 387, '#f0e4cf', '#7a4a30', [[757.6, 384], [761, 381.2], [773, 381.2], [778, 386.4], [757.6, 386.8]]);

    // Entrance Plaza and Event Plaza under the tower
    for (let x = 720; x < 868; x += 6.6) for (const [y0, y1] of [[555, 600], [506.6, 551]]) if (x < 818 || y0 < 550) line([[x, y0], [x, y1]], 0.2, '#b9b6aa');
    for (const [ring, holes] of [[[[752.5, 545.7], [763.8, 534.2], [763.8, 545.7]]], [[[771, 545.7], [771, 534.2], [782.3, 545.7]]], [[[752.5, 553], [763.8, 553], [763.8, 564.6]]], [[[771, 553], [782.3, 553], [771, 564.6]]], [[[797, 510], [806, 510], [806, 519]]], [[[729, 580], [729, 589], [738, 589]]], [[[806, 580], [806, 589], [797, 589]]]]) {
      k.solid.prism(ring, k.e + 0.05, k.e + 0.5, '#56708f', '#e9ebe6'); k.solid.strip([...ring, ring[0]], 0.5, k.e + 0.85, '#eceae2', 0.36);
    }
    area(820.6, 449, 831, 456.4, isoInk.food); area(831, 449, 858, 456.6, '#b9cbb4'); dining(832, 449.4, 857, 456, '#f0e4cf', '#33684a'); desk(826, 452.6, 6, 1.4, '#33684a'); // Tully's Coffee
    area(820.6, 495.8, 844, 503.6, '#eef2f0'); shelves(821.4, 496.4, 843.4, 503.2); block(832, 495, 22, 0.3, 2.4, '#e2622d', '#3d9a5b', 1.7); // 7-Eleven
    area(849, 496, 859, 503.6, isoInk.wc);
    k.solid.prism([[833, 519.4], [846.2, 519.4], [846.2, 530.8], [833, 530.8]], k.e + 0.05, k.e + 0.6, '#5f8f5f', '#e2dfd5');
    rail([[722.6, 552.6], [716, 553.4], [716.6, 602], [756, 602.2], [756.8, 602.6], [756.8, 699.6]]); rail([[779.2, 699.6], [779.2, 602.6], [818.6, 602], [819.6, 553], [867.6, 552.2], [867.6, 515.4], [862.2, 515.4], [855.6, 508.4]]);
    rail([[738.4, 432.4], [738.4, 445]]); rail([[772.8, 398], [772.8, 432.4], [800.5, 405], [832, 437], [821.4, 447.6]]);
    rail([[489.5, 598.7], [577.4, 595.4]]); rail([[592.7, 595.4], [664.8, 595.2], [715.4, 578.8]]); rail([[671, 601.4], [662, 601.4]]); rail([[643, 601.4], [588, 601.4]]);
    for (const [x, y] of [[726, 536], [726, 545], [726, 560], [726, 570], [808, 536], [808, 545], [808, 560], [808, 570], [742, 588], [790, 588], [822, 540], [832, 543], [842, 543], [852, 540]]) plant(x, y, 0.9, 2.6);

    // West 2F: the rooms above the halls, and the galleries that look into the Atrium
    for (const [x0, y0, x1, y1] of [[716, 360, 723, 398], [811, 360, 818.4, 398], [676, 401, 713, 413], [821, 401, 858, 407.4]]) area(x0, y0, x1, y1, isoInk.office);
    rail([[728.7, 389], [728.7, 318.3], [804.6, 318.3], [804.6, 388.6]]);

    // South: pale stone, wooden shingles over the doors, and the long moving walkway to the Entrance Plaza
    for (const [y0, y1] of [[50, 76], [88, 117], [126, 156], [168, 198]]) block(874.7, (y0 + y1) / 2, 0.4, y1 - y0, 3.4, isoInk.wood, '#a87a44', 1.75);
    walkway([876.4, 262], [876.4, 398], 2); front([[883.2, 460], [883.2, 249], [886.2, 228.6], [886.2, 27.4], [875, 27.4]], 3.8, 4.6); front([[847.4, 231.2], [866, 249.6], [872.4, 247]], 4);
    area(800, 211.4, 812.4, 227.6, isoInk.carpet); area(813, 211.4, 828, 227.6, isoInk.carpet); classroom(801, 212.6, 811.6, 226); classroom(814, 212.6, 827, 226);
    area(838.6, 211, 847.6, 227, '#e8eff6'); shelves(839, 212, 847, 226.6, 'y'); area(832, 200, 860.4, 206, isoInk.wc); area(863.6, 106, 872, 117, isoInk.wc);
    desk(857, 212.6, 6, 1.6); for (const y of [36, 44, 118, 126, 196, 204]) { block(882.4, y, 1.6, 2, 0.5, '#f0ece2', '#c9c2b2'); } lockers(873, 240, 1); lockers(885, 214, 5, 'y');
    k.slab([[788, 2], [870, 2], [870, 36], [788, 36]], '#7d8596'); parked(k, 792, 868, 31, 7); parked(k, 802, 856, 12, 7);
    plan();
  },
  '3F'(k) {
    const { slab, patch, area, rail, front, block, dining, desk, plant, sofa, plan } = k;
    // East: one restaurant above the west end of the Galleria, reached by its own escalator
    slab([[187, 462], [218.6, 462], [218.6, 478], [211, 478], [211, 498], [187, 498]], '#e2cdb0'); dining(188, 464, 210, 497, '#b8433a', '#6e2f28', [[188, 464], [209, 464], [209, 496], [188, 496]]); desk(203, 467, 7, 1.4, '#a13b32');
    front([[187.4, 462.4], [218.2, 462.4]], 3); front([[187.4, 497.6], [187.4, 462.4]], 3); rail([[218.4, 478], [211, 478], [211, 497.6], [187.4, 497.6]]);
    // South 3F lobby and its lunch stand
    const lobby = [[847, 217], [858, 206], [874.6, 206], [876.6, 219], [887, 229.6], [866, 250], [847, 231]];
    slab(lobby, '#e6e1d6'); front([[847.4, 231], [866, 249.4], [886.4, 229.4]], 3.4); area(849, 207, 854.4, 217, isoInk.wc); desk(872, 214, 4, 1.4, '#3d9a5b'); dining(866, 230, 882, 242, '#f0e4cf', '#3d9a5b', [[867, 231], [882, 230], [867, 244]]);
    // Rooftop Terrace over the passage: a wooden deck with planters and benches
    slab([[873.2, 250], [884, 250], [884, 420], [873.2, 420]], '#c9b795'); rail([[873.4, 420], [873.4, 251], [883.8, 251], [883.8, 420]], true, 1.2);
    for (let y = 262; y < 414; y += 12) { block(881.8, y, 2, 7, 0.6, '#5f8f5f', '#d8d4c8'); for (const d of [-2, 0, 2]) k.shrub(881.8, y + d, 0.95, 0.62); sofa(876, y, 0.9, 3.4, '#a87a44'); }
  },
  '4F'(k) {
    const { slab, patch, area, line, plan, rail, front, block, dining, desk, plant, sofa, lockers, machines, sign } = k;
    const west = [[661.5, 249], [716, 249], [771, 249], [786, 254.6], [824, 256], [824, 302], [816.6, 310.6], [794.4, 333], [794.4, 381.6], [743.6, 381.6], [753.8, 390.4], [746.2, 398], [740.3, 398], [737.1, 394.8], [721.4, 410.5], [718.6, 413.3], [675, 411.8], [661.5, 410]];
    slab(west, isoInk.stone, [[[746.4, 333.6], [785.3, 333.6], [785.3, 368], [790.4, 368], [790.4, 378], [746.4, 378]]]);
    rail([[746.2, 333.2], [785, 333.2]]); rail([[790.8, 333.2], [790.8, 378.4], [746.2, 378.4], [746.2, 333.2]]); rail([[718.8, 412.8], [736.8, 394.8]]); front([[794.4, 332.6], [816, 310.8]], 3.4); rail([[753.4, 390.6], [746, 397.8], [740.6, 397.8]]); front([[794, 381.2], [794, 333.4]], 3.4); front([[744, 381.3], [753.4, 390]], 3.2);
    // West 3–4 and South 3–4: the company booths of C109, on concrete
    patch([[673.4, 262], [814, 262], [814, 301], [715, 301], [715, 399], [673.4, 399]], isoInk.concrete);
    // The rooftop exhibition area
    for (const [, points, holes] of c109VenueGeometry.roofDecks) slab(points, '#d6d9d8', holes);
    rail([[824.8, 256.6], [861, 256.6], [869.2, 260.4], [869.2, 406.8], [849.8, 406.8], [848.6, 412], [844.6, 415.8]]); rail([[836.6, 407.4], [836, 406.8], [814.8, 406.8], [814.8, 401.5], [801.4, 392.6], [755.4, 392.6]]); rail([[783.2, 231.8], [783.2, 253.2]]); rail([[785, 232.4], [825.6, 232.4], [825.6, 245.4], [785, 245.4]], true);
    for (let y = 262; y < 400; y += 11) if (y < 300 || y > 310) { plant(866.6, y, 1, 1.8); block(866.6, y + 4.6, 1.4, 4, 0.5, '#a87a44', '#7c5a33'); }
    for (let y = 316; y < 396; y += 10.4) if (Math.abs(y - 352) > 8) block(819.4, y, 1.8, 5, 0.6, '#5f8f5f', '#d8d4c8');
    area(815.6, 350.6, 820.6, 355.6, isoInk.wc);
    sign(731.4, 344, '#1d63b8'); sign(766.6, 317.6, '#1d63b8'); lockers(732.6, 394.4, 4); machines(730.4, 326, 4, 'y');
    // South 4F
    slab([[783, 37], [875.4, 37], [875.4, 27], [888, 27], [888, 219.6], [876.4, 219.6], [887, 229.8], [866, 250.4], [847, 231.2], [783, 231.2]], '#e6e1d6',
      [[[797, 45.4], [861, 45.4], [861, 198.4], [797, 198.4]], ...[[30, 54], [64.6, 95], [106, 136], [144.6, 177], [188, 212]].map(([a, c]) => [[881.4, a], [886.6, a], [886.6, c], [881.4, c]])]);
    patch([[797, 45.4], [861, 45.4], [861, 198.4], [797, 198.4]], isoInk.concrete); line([[797.4, 121.6], [860.6, 121.6]], 0.8, '#8e95a6');
    front([[887.4, 219], [887.4, 27.6], [876, 27.6]], 3.6, 4.6); front([[847.4, 231], [866, 249.8], [886.4, 229.8], [877, 220]], 3.6);
    for (const [a, c] of [[30, 54], [64.6, 95], [106, 136], [144.6, 177], [188, 212]]) rail([[881.2, a], [881.2, c], [886.4, c]]);
    for (const [y0, y1] of [[50, 76], [88, 117], [126, 156], [168, 198]]) block(875.8, (y0 + y1) / 2, 0.4, y1 - y0, 3.2, isoInk.wood, '#a87a44', 1.75);
    for (const [y0, y1] of [[55, 65], [98, 109], [135, 146], [179, 189]]) area(785.8, y0, 790.6, y1, isoInk.wc);
    for (const [y0, y1] of [[46, 70], [128, 152]]) area(868.4, y0, 874.4, y1, isoInk.wc);
    area(852, 208, 855.4, 217.6, isoInk.wc); area(825.6, 208, 850, 218.6, isoInk.food); dining(827, 209, 849, 217, '#f0e4cf', '#c06a35'); desk(838, 207.4, 18, 1.2, '#d9772e');
    area(796, 203.4, 823.4, 217.6, isoInk.carpet);
    plan();
    // Halls 3 and 4 at C109: blocks of company booths
    companyBooths(k, [[676, 264, 760, 299], [768, 264, 812, 299], [676, 306, 713, 397], [800, 48, 827, 119], [832, 48, 859, 119], [800, 125, 827, 196], [832, 125, 859, 196]]);
  },
  '5F'(k) {
    k.slab([[788, 2], [870, 2], [870, 36], [788, 36]], '#7d8596'); parked(k, 792, 868, 31, 7); parked(k, 802, 856, 12, 7);
    k.line([[800, 5], [860, 5], [866, 10], [866, 22], [860, 25.4], [800, 25.4], [794, 21], [794, 9], [800, 5]], 0.4, '#e9edf2'); k.rail([[788.4, 2.4], [869.6, 2.4], [869.6, 35.6], [788.4, 35.6]], true, 1.2);
  },
  '6F'(k) {
    const { patch, area, plan, rail, front, block, classroom, desk, sofa, plant } = k;
    const plate = venueLevels['6F'].rooms.find(r => r.plate).points;
    k.slab(plate, '#c9c5bd'); front(plate, 2.6, 4, true);
    area(752.6, 461, 782.4, 491.6, isoInk.carpet); area(751.8, 496, 783, 505.8, isoInk.carpet); area(751.8, 447.4, 783, 457.2, isoInk.carpet);
    for (const [x0, x1] of [[753.8, 766], [768.8, 781.4]]) { for (const [y0, y1] of [[462.6, 475], [477.4, 490.4]]) classroom(x0, y0, x1, y1, 'y+'); classroom(x0, 448.4, x1, 455.8, x0 < 760 ? 'x+' : 'x-'); }
    for (const [x0, x1] of [[752.8, 760.2], [761.6, 766.8], [768, 773], [774.4, 782]]) classroom(x0, 497, x1, 504.8);
    for (const [x0, y0, x1, y1] of [[748.6, 506.4, 754.6, 511.4], [748.6, 440.4, 754.6, 446], [799.6, 491, 802.8, 503], [799.6, 449.6, 802.8, 461.6]]) area(x0, y0, x1, y1, isoInk.wc);
    desk(735.6, 464.6, 1.4, 5); for (const y of [464, 470, 482, 488]) sofa(791.6, y, 1.2, 3.4); plant(792, 476.2); plant(747, 494.6);
    plan();
  },
  '7F'(k) {
    const { patch, area, plan, rail, front, block, classroom, desk, sofa, plant, solid, e } = k;
    const plate = venueLevels['7F'].rooms.find(r => r.plate).points;
    k.slab(plate, '#c9c5bd'); front(plate, 2.6, 4, true);
    // International Conference Hall: an eight-sided room in wood. The rows rise from the stage toward the entrance.
    const hall = [[772.6, 495.6], [755, 495.6], [748.7, 488], [748.7, 464.1], [755, 456.9], [772.6, 456.9], [785.8, 467.9], [785.8, 484.9]];
    patch(hall, '#33466f');
    const stage = [[777.8, 468.6], [785.4, 468], [785.4, 484.8], [777.8, 484]];
    solid.prism(stage, e + 0.05, e + 0.95, '#e5a24a', '#9b6428'); block(781.6, 471.6, 1, 1.4, 1.95, '#8a5c30', '#6d4724', 0.96);
    hall.forEach((p, i) => { const q = hall[(i + 1) % 8]; if (i === 2) { solid.wallSegment(p, [748.7, 479], e, e + 3.2, 0.5, '#d9b27c', '#a8743c'); solid.wallSegment([748.7, 473.4], q, e, e + 3.2, 0.5, '#d9b27c', '#a8743c'); } else solid.wallSegment(p, q, e, e + (i > 4 ? 3.6 : 3.2), 0.5, '#d9b27c', '#a8743c'); });
    const core = hall.map(([x, y]) => [767.3 + (x - 767.3) * 0.95, 476.2 + (y - 476.2) * 0.95]);
    for (let r = 0; r < 25; r++) {
      const x = 775.6 - r * 1.05, rise = 0.05 + r * 0.062;
      for (const [y0, y1] of [[464.6, 471.4], [472.9, 479.5], [481, 487.8]]) {
        let from = null;
        for (let y = y0; y <= y1 + 0.01; y += 0.4) {
          const ok = isoInside([x, y], core) && y < y1;
          if (ok && from === null) from = y;
          if ((!ok || y + 0.4 > y1) && from !== null) { if (y - from > 1) { block(x, (from + y) / 2, 0.98, y - from, 0.06 + rise, '#3d5180', '#2a3a61'); block(x + 0.1, (from + y) / 2, 0.42, y - from, 0.48 + rise, '#d2a797', '#a97d70', 0.06 + rise); } from = null; }
        }
      }
    }
    // The wings turn toward the stage
    for (const side of [-1, 1]) {
      const wing = [[753.4, 13.2], [777, 13.2], [782, 10.6], [772, 18.2], [755.8, 18.2]].map(([x, d]) => [x, 476.2 + side * d]), c = 0.7071;
      for (let r = 0; r < 34; r++) {
        const u = r * 1.05, at = v => [784 - u * c + v * c, 476.2 + side * (4 + u * c + v * c)], rise = 0.05 + Math.max(0, 776 - at(4)[0]) * 0.055;
        let from = null;
        for (let v = -14; v <= 22; v += 0.4) {
          const ok = isoInside(at(v), wing);
          if (ok && from === null) from = v;
          if (!ok && from !== null) { if (v - from > 1) { solid.wallSegment(at(from), at(v - 0.4), e + 0.05, e + 0.06 + rise, 0.98, '#3d5180', '#2a3a61'); solid.wallSegment(at(from), at(v - 0.4), e + 0.06 + rise, e + 0.48 + rise, 0.42, '#d2a797', '#a97d70'); } from = null; }
        }
      }
    }
    area(734.8, 508.8, 743.4, 517.4, isoInk.carpet); area(725.8, 508.8, 734.2, 517.4, isoInk.carpet); area(725.8, 434.8, 743.4, 443.4, isoInk.carpet);
    classroom(735.6, 510, 742.8, 516.8); classroom(726.6, 510, 733.8, 516.8); classroom(727, 436, 742.6, 442.6, 'x-');
    for (const [x0, y0, x1, y1] of [[752, 509.6, 761, 518.2], [752, 434.4, 761, 443], [728, 448.4, 733.6, 457], [802.4, 483, 809, 489]]) area(x0, y0, x1, y1, isoInk.wc);
    area(728.4, 494.8, 733.8, 505.6, '#8f8577'); desk(731, 494.6, 4.6, 0.9); for (const [x, y] of [[762, 501.6], [772, 501.6], [762, 451], [772, 451]]) sofa(x, y, 3.4, 1.1); plant(767, 503); plant(767, 449.4);
    plan();
  },
  '8F'(k) {
    const { patch, area, plan, rail, front, block, classroom, dining, desk, sofa, plant } = k;
    const plate = venueLevels['8F'].rooms.find(r => r.plate).points, [cx, cy] = [767.3, 476.2];
    const opening = [[cx - 12, cy - 17], [cx + 12, cy - 17], [cx + 17, cy - 12], [cx + 17, cy + 12], [cx + 12, cy + 17], [cx - 12, cy + 17], [cx - 17, cy + 12], [cx - 17, cy - 12]];
    k.slab(plate, '#b5b1a8', [opening]);
    patch([[cx - 33, cy - 33], [cx - 14, cy - 33], [cx - 6, cy - 42], [cx + 6, cy - 42], [cx + 14, cy - 33], [cx + 33, cy - 33], [cx + 33, cy - 14], [cx + 42, cy - 6], [cx + 42, cy + 6], [cx + 33, cy + 14], [cx + 33, cy + 33], [cx + 14, cy + 33], [cx + 6, cy + 42], [cx - 6, cy + 42], [cx - 14, cy + 33], [cx - 33, cy + 33], [cx - 33, cy + 14], [cx - 42, cy + 6], [cx - 42, cy - 6], [cx - 33, cy - 14]], '#cfc9bd', [opening]);
    area(762, 447, 773, 454, isoInk.carpet); classroom(763, 448, 772.4, 453.4); area(762, 434.4, 772.6, 443.6, isoInk.carpet); classroom(763, 435.6, 772, 442.4);
    area(799.4, 476.4, 809, 482, isoInk.carpet); block(804, 479, 5, 1.6, 0.75, '#5b4636', '#3c2e23'); area(799.4, 470, 809, 475.6, '#c9b795'); sofa(804, 472.6, 5, 1.2, '#23262e');
    const table = [[753, 506.4], [788, 506.4], [784, 510], [773, 518.6], [761.6, 518.6], [752, 509]];
    patch(table, '#d8bd97'); dining(753, 506.4, 787, 518.6, '#f7f3ea', '#5b4636', [[755, 507], [785, 507], [773, 517.6], [762, 517.6]]); // Al Porto
    for (const [x0, y0, x1, y1] of [[755.8, 449.6, 761, 456], [757, 498.6, 763.6, 505]]) area(x0, y0, x1, y1, isoInk.wc);
    front(plate, 2.6, 4.4, true); plan();
  },
  'B1'(k) {
    for (const { points } of venueLevels.B1.rooms) {
      const xs = points.map(p => p[0]), ys = points.map(p => p[1]), [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      k.slab(points, '#7d8596'); k.solid.wallRing(points, k.e, k.e + 2, 0.7, isoInk.wallTop, isoInk.wall);
      for (let y = y0 + 7; y < y1 - 5; y += 17) parked(k, x0 + 5, x1 - 5, y, 7);
      for (let x = x0 + 14; x < x1 - 8; x += 16) for (let y = y0 + 15.5; y < y1 - 5; y += 17) k.block(x, y, 1.1, 1.1, 2.6, isoInk.column, isoInk.columnSide);
    }
  },
};

// Parking bays along x, some of them taken
function parked(k, x0, x1, y, deep) {
  for (let x = x0; x <= x1; x += 2.8) {
    k.solid.wallSegment([x, y - deep / 2], [x, y + deep / 2], k.top(), k.top(), 0.16, '#e9edf2');
    const chance = isoChance(x, y);
    if (x + 2.8 > x1 || chance < 0.45) continue;
    const paint = ['#eef1f5', '#c9d0da', '#3b4766', '#8d99b3', '#b3524a'][Math.floor(chance * 991) % 5];
    k.block(x + 1.4, y, 1.9, 4.7, 0.9, paint, paint); k.block(x + 1.4, y + 0.2, 1.7, 2.6, 1.45, paint, '#24304e', 0.9);
  }
}
// A row of two seats on the connecting bridge
function benchAlong(k, [x, y], [u, v]) {
  for (const t of [0, 2.2]) k.solid.wallSegment([x + u * t, y + v * t], [x + u * (t + 1.7), y + v * (t + 1.7)], k.e + 0.03, k.e + 0.45, 0.8, '#8c8577', '#66614f');
}
// The company booths of C109 on 4F: platforms with a back wall and a counter. Their size and colors are made up.
function companyBooths(k, zones) {
  const paints = ['#e7b65a', '#6fa8d6', '#d98aa8', '#7fc1a4', '#b79ad6', '#e58a6b'];
  for (const [x0, y0, x1, y1] of zones) {
    const nx = Math.max(1, Math.floor((x1 - x0) / 13)), ny = Math.max(1, Math.floor((y1 - y0) / 12)), w = (x1 - x0) / nx, h = (y1 - y0) / ny;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const x = x0 + w * (i + 0.5), y = y0 + h * (j + 0.5), chance = isoChance(x, y), paint = paints[Math.floor(chance * 6)], bw = w - 5, bh = h - 4.4;
      k.block(x, y, bw, bh, 0.14, isoMix(paint, '#ffffff', 0.55), paint);
      k.block(x, y - bh / 2 + 0.4, bw, 0.5, 2.7, '#f6f7f9', paint, 0.14); k.block(x - bw / 2 + 0.25, y - bh / 2 + 1.92, 0.5, 2.5, 2.6, '#f6f7f9', paint, 0.14);
      k.block(x + 0.6, y + bh / 2 - 0.8, bw - 2.4, 0.9, 1, '#fbfaf6', paint, 0.14);
      if (chance > 0.4) k.block(x + bw / 4, y - 0.4, 1.4, 1.4, 1.5, isoMix(paint, '#ffffff', 0.3), paint, 0.14);
    }
  }
}

function buildFloorInterior(level, elevation, builder, glassBuilder) {
  const kit = isoKit(builder, glassBuilder, elevation, level);
  Object.assign(kit, {
    solid: builder, e: elevation,
    // One leaf of a revolving door
    vane: (x, y, r, turn, high) => glassBuilder.wallSegment([x - Math.cos(turn) * r, y - Math.sin(turn) * r], [x + Math.cos(turn) * r, y + Math.sin(turn) * r], elevation + 0.05, elevation + high, 0.12, isoInk.glass),
  });
  isoInsideFloors[level]?.(kit);
}

// What stands at a marker where the floor itself has nothing to show for it: C109's own desks, gates and tents.
function buildFloorFacilityProps(level, elevation, builder) {
  const shown = new Set(['hq', 'intl', 'ticket', 'aid', 'changing', 'cloak', 'cosplay', 'queue', 'entry']);
  for (const [kind, x, y, , links] of venueLevels[level].facilities) {
    if (!shown.has(kind)) continue;
    const deck = level === 'OUT' && links?.length === 1 && links[0] === '2F';
    if (kind === 'entry' && level !== 'OUT') continue;
    const base = (deck ? isoHeight['2F'] : elevation) + 0.2, accent = venueFacilityTypes[kind]?.[2] || '#4a72a8';
    if (kind === 'hq' || kind === 'intl' || kind === 'ticket') {
      builder.box(x, y, 3.6, 1.3, base, base + 0.95, '#f6f7f9', accent);
      builder.box(x + 1.4, y - 1, 0.5, 0.5, base, base + 2.3, accent, accent);
    } else if (kind === 'aid') {
      builder.box(x, y, 3.2, 2.6, base, base + 1.7, '#f6f8fa', '#c3ccd8');
      builder.box(x, y, 1.7, 0.5, base + 1.7, base + 1.8, '#d94b4b');
      builder.box(x, y, 0.5, 1.7, base + 1.7, base + 1.82, '#d94b4b');
    } else if (kind === 'changing' || kind === 'cloak') {
      builder.box(x, y, 4.4, 2.6, base, base + 1.7, '#e9dcec', accent);
    } else if (kind === 'entry') {
      builder.box(x - 2.4, y, 0.7, 0.7, base, base + 3.2, '#dce8f6', accent);
      builder.box(x + 2.4, y, 0.7, 0.7, base, base + 3.2, '#dce8f6', accent);
      builder.box(x, y, 4.1, 0.6, base + 2.6, base + 3.2, '#e8f1fc', accent);
    } else {
      builder.box(x - 2.2, y, 0.45, 0.45, base, base + 1.9, accent, accent);
      builder.box(x + 2.2, y, 0.45, 0.45, base, base + 1.9, accent, accent);
      builder.box(x, y, 3.9, 0.4, base + 1.5, base + 1.9, '#f2e8f5', accent);
    }
  }
}
