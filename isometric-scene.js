// Venue and street geometry share the C109 grid. Three.js uses Y for elevation.
const isoHeight = { OUT: 0, B1: -7, '1F': 0, '2F': 7, '3F': 13, '4F': 20, '5F': 27, '6F': 33, '7F': 39, '8F': 46 };
const gridPerMetre = 1.0736;
const isoWorld = ([x, y], metres = 0) => new C109Three.Vector3(x, metres * gridPerMetre, y);
const isoCenter = (points) => [0, 1].map(axis => points.reduce((sum, p) => sum + p[axis], 0) / points.length);
const isoSegment = (a, b, width) => {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (!length) return [];
  const dx = (b[1] - a[1]) * width / (2 * length), dy = (a[0] - b[0]) * width / (2 * length);
  return [[a[0] + dx, a[1] + dy], [b[0] + dx, b[1] + dy], [b[0] - dx, b[1] - dy], [a[0] - dx, a[1] - dy]];
};

function isoMeshBuilder() {
  const T = C109Three;
  const vertices = [], colors = [];
  const color = new T.Color();
  function triangle(a, b, c, paint, shade = 1) {
    color.set(paint).multiplyScalar(shade);
    for (const point of [a, b, c]) {
      vertices.push(point.x, point.y, point.z);
      colors.push(color.r, color.g, color.b);
    }
  }
  function quad(a, b, c, d, paint, shade) {
    triangle(a, b, c, paint, shade);
    triangle(a, c, d, paint, shade);
  }
  function prism(points, low, high, paint, wallPaint = paint, end = high, cap = true, holes = []) {
    const clean = pts => {
      const r = pts.filter((point, i) => !i || point[0] !== pts[i - 1][0] || point[1] !== pts[i - 1][1]);
      if (r.length > 1 && r[0][0] === r.at(-1)[0] && r[0][1] === r.at(-1)[1]) r.pop();
      return r;
    };
    const ring = clean(points);
    if (ring.length < 3) return;
    const cleanHoles = holes.map(clean).filter(h => h.length >= 3);
    const top = ring.map((p, i) => isoWorld(p, i === 1 || i === 2 ? end : high));
    const base = ring.map((p, i) => isoWorld(p, low + (i === 1 || i === 2 ? end - high : 0)));
    const holeTops = cleanHoles.map(h => h.map(p => isoWorld(p, high)));
    const holeBases = cleanHoles.map(h => h.map(p => isoWorld(p, low)));
    const allTop = [...top, ...holeTops.flat()], allBase = [...base, ...holeBases.flat()];
    const faces = T.ShapeUtils.triangulateShape(
      ring.map(([x, y]) => new T.Vector2(x, y)),
      cleanHoles.map(h => h.map(([x, y]) => new T.Vector2(x, y))),
    );
    for (const [a, b, c] of faces) {
      if (cap) triangle(allTop[a], allTop[b], allTop[c], paint);
      if (low !== high) triangle(allBase[a], allBase[b], allBase[c], wallPaint, 0.64);
    }
    if (low === high) return;
    const emitWalls = (r, rTop, rBase, invert = false) => {
      const cw = T.ShapeUtils.isClockWise(r.map(([x, y]) => new T.Vector2(x, y)));
      const sign = (cw ? -1 : 1) * (invert ? -1 : 1);
      for (let i = 0; i < r.length; i++) {
        const j = (i + 1) % r.length;
        const dx = r[j][0] - r[i][0], dy = r[j][1] - r[i][1];
        const light = sign * (0.55 * dx + 0.83 * dy) / (Math.hypot(dx, dy) || 1);
        quad(rBase[i], rBase[j], rTop[j], rTop[i], wallPaint, 0.78 + light * 0.16);
      }
    };
    emitWalls(ring, top, base, false);
    cleanHoles.forEach((h, idx) => emitWalls(h, holeTops[idx], holeBases[idx], true));
  }
  function strip(points, width, height, paint, thickness = 0.07) {
    for (let i = 1; i < points.length; i++) {
      const start = Array.isArray(height) ? height[i - 1] : height;
      const end = Array.isArray(height) ? height[i] : height;
      prism(isoSegment(points[i - 1], points[i], width), start - thickness, start, paint, paint, end);
    }
  }
  function tapered(base, low, top, high, paint) {
    const bottom = base.map(p => isoWorld(p, low)), cap = top.map(p => isoWorld(p, high));
    for (let i = 0; i < cap.length; i++) {
      const next = (i + 1) % cap.length;
      quad(bottom[i], bottom[next], cap[next], cap[i], paint, [0.82, 0.96, 0.94, 0.78][i]);
    }
  }
  function box(cx, cy, w, d, low, high, topPaint, sidePaint = topPaint) {
    const hx = w / 2, hy = d / 2;
    const x0 = cx - hx, x1 = cx + hx, y0 = cy - hy, y1 = cy + hy;
    const p0 = isoWorld([x0, y0], high), p1 = isoWorld([x1, y0], high), p2 = isoWorld([x1, y1], high), p3 = isoWorld([x0, y1], high);
    quad(p0, p1, p2, p3, topPaint, 1);
    if (low === high) return;
    const b0 = isoWorld([x0, y0], low), b1 = isoWorld([x1, y0], low), b2 = isoWorld([x1, y1], low), b3 = isoWorld([x0, y1], low);
    quad(b0, b1, p1, p0, sidePaint, 0.87);
    quad(b1, b2, p2, p1, sidePaint, 0.91);
    quad(b2, b3, p3, p2, sidePaint, 0.69);
    quad(b3, b0, p0, p3, sidePaint, 0.65);
  }
  function wallSegment(a, b, low, high, thickness, capPaint, wallPaint = capPaint) {
    const seg = isoSegment(a, b, thickness);
    if (seg.length < 4) return;
    const top = seg.map(p => isoWorld(p, high));
    quad(top[0], top[1], top[2], top[3], capPaint, 1);
    if (low === high) return;
    const base = seg.map(p => isoWorld(p, low));
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      const dx = seg[j][0] - seg[i][0], dy = seg[j][1] - seg[i][1], len = Math.hypot(dx, dy) || 1;
      const light = (0.55 * dx + 0.83 * dy) / len;
      quad(base[i], base[j], top[j], top[i], wallPaint, 0.78 + light * 0.16);
    }
  }
  function wallRing(points, low, high, thickness, capPaint, wallPaint = capPaint, gaps = []) {
    const ring = points.filter((p, i) => !i || p[0] !== points[i - 1][0] || p[1] !== points[i - 1][1]);
    if (ring.length > 1 && ring[0][0] === ring.at(-1)[0] && ring[0][1] === ring.at(-1)[1]) ring.pop();
    if (ring.length < 3) return;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
      if (len < 0.4) continue;
      const cuts = [];
      for (const gap of gaps) {
        const u = ((gap.pt[0] - a[0]) * dx + (gap.pt[1] - a[1]) * dy) / (len * len);
        if (u < -0.02 || u > 1.02) continue;
        const dist = Math.hypot(gap.pt[0] - (a[0] + dx * Math.max(0, Math.min(1, u))), gap.pt[1] - (a[1] + dy * Math.max(0, Math.min(1, u))));
        if (dist > thickness + 4.5) continue;
        const half = (gap.halfWidth || 2.5) / len;
        cuts.push([Math.max(0, u - half), Math.min(1, u + half)]);
      }
      cuts.sort((p, q) => p[0] - q[0]);
      const merged = [];
      for (const c of cuts) {
        if (merged.length && c[0] <= merged.at(-1)[1]) merged.at(-1)[1] = Math.max(merged.at(-1)[1], c[1]);
        else merged.push([...c]);
      }
      let cursor = 0;
      const emit = (t0, t1) => {
        if ((t1 - t0) * len < 0.4) return;
        wallSegment([a[0] + dx * t0, a[1] + dy * t0], [a[0] + dx * t1, a[1] + dy * t1], low, high, thickness, capPaint, wallPaint);
      };
      for (const [t0, t1] of merged) {
        emit(cursor, t0);
        cursor = t1;
      }
      emit(cursor, 1);
    }
  }
  function railing(points, base, height, postPaint, glassPaint, railPaint = postPaint, closed = false) {
    if (points.length < 2) return;
    const count = closed ? points.length : points.length - 1;
    for (let i = 0; i < count; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 0.5) continue;
      wallSegment(a, b, base + 0.08, base + height - 0.14, 0.14, glassPaint, glassPaint);
      wallSegment(a, b, base + height - 0.14, base + height, 0.24, railPaint, railPaint);
      const posts = Math.max(1, Math.round(len / 7));
      const limit = !closed && i === count - 1 ? posts : posts - 1;
      for (let k = 0; k <= limit; k++) {
        const t = k / posts;
        box(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0.22, 0.22, base, base + height, postPaint, postPaint);
      }
    }
  }
  function archSpan(start, end, base, rise, width, thickness, paint, segments = 8) {
    for (let k = 0; k < segments; k++) {
      const t0 = k / segments, t1 = (k + 1) / segments;
      const p0 = [start[0] + (end[0] - start[0]) * t0, start[1] + (end[1] - start[1]) * t0];
      const p1 = [start[0] + (end[0] - start[0]) * t1, start[1] + (end[1] - start[1]) * t1];
      const h0 = base + 4 * rise * t0 * (1 - t0), h1 = base + 4 * rise * t1 * (1 - t1);
      const seg = isoSegment(p0, p1, width);
      if (seg.length < 4) continue;
      const top = seg.map((p, idx) => isoWorld(p, idx === 1 || idx === 2 ? h1 : h0));
      const bot = seg.map((p, idx) => isoWorld(p, (idx === 1 || idx === 2 ? h1 : h0) - thickness));
      quad(top[0], top[1], top[2], top[3], paint, 0.98);
      quad(bot[3], bot[2], bot[1], bot[0], paint, 0.72);
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        quad(bot[i], bot[j], top[j], top[i], paint, i % 2 ? 0.88 : 0.78);
      }
    }
  }
  function cylinder(cx, cy, r, low, high, topPaint, sidePaint = topPaint, sides = 8) {
    const pts = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    const top = pts.map(p => isoWorld(p, high)), bot = pts.map(p => isoWorld(p, low));
    const centerTop = isoWorld([cx, cy], high);
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      triangle(centerTop, top[i], top[j], topPaint, 1);
      if (low !== high) {
        const shade = 0.76 + 0.18 * Math.cos((i / sides) * Math.PI * 2 - 0.8);
        quad(bot[i], bot[j], top[j], top[i], sidePaint, shade);
      }
    }
  }
  function mesh() {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    return new T.Mesh(geometry, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
  }
  return { prism, strip, tapered, box, wallSegment, wallRing, railing, archSpan, cylinder, mesh };
}

function buildIsometricVenue() {
  const T = C109Three;
  const scene = new T.Scene();
  scene.background = new T.Color('#3044ca');
  const outside = new T.Group();
  const shell = new T.Group();
  const groundContext = new T.Group();
  const streetContext = new T.Group();
  const nearBuildings = isoMeshBuilder(), cityBuildings = isoMeshBuilder();
  const cityFootprints = isoMeshBuilder(), trees = isoMeshBuilder();
  const floors = Object.fromEntries(venueFloorOrder.map(key => [key, { group: new T.Group(), labels: [], frame: [] }]));
  const wingShells = new Map(), wingFloors = new Map();
  let closedRoof;
  const hallTargets = [];
  const labels = [];
  const outsideLabels = [];
  const outsideFrame = [];
  const deckPaint = '#7187b8', edgePaint = '#435985';
  const first = isoMeshBuilder(), exterior = isoMeshBuilder(), towerBase = isoMeshBuilder();
  const lowerHalls = isoMeshBuilder(), westSouthBase = isoMeshBuilder();
  const site = isoMeshBuilder(), terrain = isoMeshBuilder();
  let surfaceOrder = 0;
  const nextSurface = () => 0.015 + (surfaceOrder++) * 0.002;

  for (const polygon of floorConnections) first.prism(polygon, -0.18, 0.009, '#748ab7');

  for (const poly of venueSite.water) terrain.prism(poly, -0.7, -0.7, '#1e54ab');
  for (const item of venueSite.parks) terrain.prism(item, -0.53, -0.53, '#2f7a5a');
  for (const [layer, poly] of venueSite.plazas) {
    if (layer <= 0) terrain.prism(poly, -0.39, -0.39, '#3c5aa3');
  }
  const layerHeight = { 1: 7, 2: 10, 3: 13, 4: 15 };
  const roadWidth = [0, 5, 7, 11, 17, 23];
  for (const [kind, layer, points] of venueSite.roads) {
    if (layer < 0) continue;
    const raised = layer > 0;
    const width = roadWidth[kind];
    const at = raised ? layerHeight[layer] || 7 : -0.28 + width * 0.003;
    const batch = raised ? site : terrain;
    batch.strip(points, width + 1.8, at - 0.015, '#586ca4', raised ? 1.2 : 0.035);
    batch.strip(points, width, at, raised ? '#353e6e' : '#30396a', raised ? 1.2 : 0.035);
    if (width >= 13) batch.strip(points, 0.33, at + 0.025, '#7790bd');
  }
  for (const [layer, steps, points] of venueSite.walks) {
    if (layer < 0) continue;
    const at = layer > 0 ? (layerHeight[layer] || 7) - 0.1 : -0.15;
    (layer > 0 ? site : terrain).strip(points, steps ? 2.7 : 3.4, at, layer > 0 ? '#e6d3a3' : '#7286b9', layer > 0 ? 0.85 : 0.04);
  }
  for (const [kind, layer, points] of venueSite.rails) {
    if (layer < 0) continue;
    const raised = layer > 0;
    const at = raised ? (layerHeight[layer] || 12) + 0.4 : -0.08;
    const batch = raised ? site : terrain;
    batch.strip(points, kind === 'y' ? 5.7 : 7.1, at, raised ? '#aeb6c8' : '#6c7aab', raised ? 1.0 : 0.04);
    batch.strip(points, 1.1, at + 0.1, '#414d79');
  }
  const bounds = rectangle(venueLevels.OUT.view);
  const venueBoxes = [...firstFloor.map(wing => wing.rect), [688, 424, 157, 147]];
  for (const [height, poly, name] of venueSite.buildings) {
    if (poly.length < 3) continue;
    const [xs, ys] = [0, 1].map(axis => poly.map(point => point[axis]));
    const isTFT = name === 'Tokyo Fashion Town Building';
    const near = isTFT || venueBoxes.some(([x, y, w, h]) =>
      Math.min(...xs) < x + w && Math.max(...xs) > x && Math.min(...ys) < y + h && Math.max(...ys) > y);
    const batch = near ? nearBuildings : cityBuildings;
    batch.prism(poly, -0.25, height, isTFT ? '#9b8c7c' : '#6f799e', isTFT ? '#706458' : '#4b5578');
    if (isTFT) {
      const [cx, cy] = isoCenter(poly);
      batch.box(cx, cy, 18, 18, height, height + 2.2, '#8db9e2', '#647aa4');
    } else if (near && name) {
      batch.strip([...poly, poly[0]], 0.75, height + 0.14, '#8fa3c8', 0.25);
    }
    if (!near) cityFootprints.prism(poly, -0.61, -0.61, '#6f799e');
  }
  for (const [x, y] of venueSite.trees) {
    trees.prism(rectangle([x - 0.35, y - 0.35, 0.7, 0.7]), -0.35, 2.2, '#49675a');
    trees.prism([[x - 1.9, y], [x, y - 1.9], [x + 1.9, y], [x, y + 1.9]], 1.65, 4.2, '#467e58');
  }
  for (const [layer, poly] of venueSite.plazas) {
    if (layer > 0) site.prism(poly, (layerHeight[layer] || 7) - 1.15, (layerHeight[layer] || 7) - 0.21, '#e6d3a3', '#8a7550');
  }
  site.prism(venueLevels.OUT.rooms[0].points, -0.72, -0.72, '#233f86');
  buildOutdoorLandmarks(site, exterior, outsideLabels);
  buildFloorFacilityProps('OUT', 0, exterior);
  outside.add(site.mesh());
  streetContext.add(terrain.mesh());
  outsideFrame.push(...bounds.map(p => isoWorld(p, 0)));

  for (const [floor, polygon] of c109VenueStructure.slabs) {
    const isGround = floor === 1;
    const top = isGround ? nextSurface() : isoHeight['2F'] - 0.12 + nextSurface();
    (isGround ? first : exterior).prism(
      polygon, isGround ? -0.17 : top - 1.05, top, isGround ? deckPaint : '#e6d3a3', isGround ? edgePaint : '#8a7550',
    );
  }
  const firstAreas = venueLevels['1F'].rooms;
  for (const { points, label } of firstAreas) {
    first.prism(points, -0.18, nextSurface(), '#5c73a8');
    floors['1F'].labels.push({ point: isoWorld(isoCenter(points), 0.4), text: label });
  }
  for (const [points, heights, width] of c109VenueStructure.canopies) {
    exterior.strip(points, width, heights, '#e3eff6', 0.55);
    points.forEach(([x, y], i) => {
      exterior.prism(rectangle([x - 0.38, y - 0.38, 0.76, 0.76]), 0, heights[i], '#bacbd9');
    });
  }
  const towerShafts = c109VenueStructure.tower.filter(([low]) => low === 0);
  const towerParts = c109VenueStructure.tower.filter(([low]) => low > 0);
  const towerTierBuilders = new Map();
  towerBase.box(768, 500, 92, 68, 0, 5.8, '#8eb8e2', '#5b78a8');
  towerBase.wallRing([[718, 434], [812, 434], [812, 522], [718, 522]], 26.5, 27.5, 1.4, '#dce8f6', '#9eb4d4');
  for (const [level, height, footprint] of towerShafts) {
    towerBase.prism(footprint, level, height, '#edefea', '#d6d8d2');
    const [x, y] = isoCenter(footprint);
    const tiers = towerParts.filter(([, , points]) => {
      const center = isoCenter(points);
      return Math.hypot(center[0] - x, center[1] - y) < 14;
    }).sort((a, b) => a[0] - b[0]);
    const corners = points => {
      const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
      return rectangle([Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)]);
    };
    for (let i = 0; i < tiers.length; i++) {
      const [low, high, polygon] = tiers[i];
      if (!towerTierBuilders.has(i)) towerTierBuilders.set(i, { low, high, builder: isoMeshBuilder() });
      const tb = towerTierBuilders.get(i).builder;
      const base = corners(polygon), top = corners(tiers[i + 1]?.[2] || polygon);
      tb.tapered(base, low, top, high, i % 2 ? '#94bde3' : '#a3caeb');
      tb.strip([...top, top[0]], 0.75, high, '#d5e2f0', 0.35);
      if (i === tiers.length - 1) {
        tb.prism(top, high, high, '#e1f1ff');
        tb.strip([...top, top[0]], 1.1, high + 0.35, '#eef5fc', 0.35);
      }
    }
  }
  const towerTops = c109VenueStructure.tower.filter(([, high]) => high === 58).flatMap(([, , points]) => points);
  labels.push({ point: isoWorld(isoCenter(towerTops), 58.5), text: 'Conference Tower', priority: 2 });
  for (const [name, points] of c109VenueGeometry.roofDecks) {
    exterior.prism(points, 18.9, 20.05, '#778abb', edgePaint);
    if (name === 'Rooftop Exhibition Area') {
      labels.push({ point: isoWorld([843, 349], 20.4), text: 'West rooftop' });
    }
  }

  const heights = { e123: 22, e456: 22, e7: 14.6, e8: 13, w12: 19.7, s12: 19.8 };
  const upperHeights = { w12: 33, s12: 34 };
  for (const wing of firstFloor) {
    const roof = isoMeshBuilder();
    const cap = wing.key === 'e456' ? isoMeshBuilder() : roof;
    const interior = isoMeshBuilder();
    const { key, name, note, rect, outline, turn, color: paint } = wing;
    const ground = c109VenueGeometry.exterior.filter(([, id, level]) => id === key && level === 1);
    const upper = c109VenueGeometry.exterior.filter(([, id, level]) => id === key && level === 4);
    for (const [id, , , points] of ground) {
      const hTop = heights[key];
      const roofPaint = wing.key === 'e456' ? '#4a5d7c' : paint;
      roof.prism(points, -0.2, hTop - 0.7, roofPaint, '#35446f', undefined, cap === roof);
      cap.prism(points, hTop - 0.7, hTop, roofPaint);
      cap.strip([...points, points[0]], 0.85, hTop + 0.19, '#9eb8d8', 0.21);
      roof.strip([...points, points[0]], 0.75, hTop * 0.48, '#7ea2d0', 1.1);
      const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const clipSpan = (coord, axis) => {
        const hits = [];
        for (let i = 0; i < points.length; i++) {
          const a = points[i], b = points[(i + 1) % points.length];
          if ((a[axis] <= coord && b[axis] > coord) || (b[axis] <= coord && a[axis] > coord)) {
            hits.push(a[1 - axis] + ((coord - a[axis]) / (b[axis] - a[axis])) * (b[1 - axis] - a[1 - axis]));
          }
        }
        return hits.length >= 2 ? [Math.min(...hits) + 5, Math.max(...hits) - 5] : null;
      };
      if (wing.key === 'e456') {
        for (let sx = x0 + 26; sx < x1 - 12; sx += 34) {
          cap.strip([[sx, y0 + 8], [sx + 16, y1 - 8]], 3.2, hTop + 0.18, '#667896', 0.12);
        }
      } else if (x1 - x0 >= y1 - y0) {
        for (let sx = x0 + 22; sx < x1 - 16; sx += 30) {
          const span = clipSpan(sx, 0);
          if (span && span[1] - span[0] >= 10) roof.strip([[sx, span[0]], [sx, span[1]]], 1.8, hTop + 0.26, '#b7cde8', 0.22);
        }
      } else {
        for (let sy = y0 + 22; sy < y1 - 16; sy += 30) {
          const span = clipSpan(sy, 1);
          if (span && span[1] - span[0] >= 10) roof.strip([[span[0], sy], [span[1], sy]], 1.8, hTop + 0.26, '#b7cde8', 0.22);
        }
      }
      lowerHalls.prism(points, -0.25, 0.16, '#4c659d', '#2d406d');
      lowerHalls.wallRing(points, 0.16, 3.8, 0.65, wing.closed ? '#64789c' : '#8ea8d6', wing.closed ? '#415275' : paint);
      if (key === 'w12' || key === 's12') {
        westSouthBase.prism(points, 0, hTop - 0.4, key === 'w12' ? '#7d684c' : '#68568e', '#35446f');
      }
      interior.prism(points, -0.25, 0.16, '#3c55a4', '#263b7b');
      interior.strip([...points, points[0]], 0.32, 0.21, '#abc3e4', 0.06);
      for (const [doorHall, center, w, h, exteriorDoor] of c109VenueGeometry.doors) {
        if (doorHall !== id || !exteriorDoor) continue;
        const nearest = points.map((a, i) => {
          const b = points[(i + 1) % points.length];
          const dx = b[0] - a[0], dy = b[1] - a[1], length = Math.hypot(dx, dy);
          if (!length) return [Infinity, 0, 0];
          const u = Math.max(0, Math.min(1, ((center[0] - a[0]) * dx + (center[1] - a[1]) * dy) / length ** 2));
          return [Math.hypot(center[0] - a[0] - dx * u, center[1] - a[1] - dy * u), dx / length, dy / length];
        }).sort((a,b) => a[0] - b[0])[0];
        if (nearest[0] > 1.2) continue;
        const half = (w || 5) * gridPerMetre / 2;
        const ends = [-1, 1].map(sign => [center[0] + nearest[1] * half * sign, center[1] + nearest[2] * half * sign]);
        roof.strip(ends, 1.4, h || 4, '#91a9d2', h || 4);
        roof.strip(ends, 3.4, (h || 4) + 0.45, '#cfe0f4', 0.45);
      }
    }
    for (const [id, , , points] of upper) {
      const top = upperHeights[key];
      roof.prism(points, 20, top, key === 'w12' ? '#877153' : '#7869a0', '#35446f');
      roof.strip([...points, points[0]], 1.1, top + 0.24, '#afc4e4');
      labels.push({
        key, outside: true, point: isoWorld(isoCenter(points), top + 0.3),
        text: (key === 'w12' ? 'West ' : 'South ') + id.slice(1),
      });
    }
    const roofMesh = roof.mesh();
    if (cap !== roof) {
      closedRoof = cap.mesh();
      shell.add(closedRoof);
    }
    if (!wing.closed) {
      roofMesh.userData.venueHall = key;
      hallTargets.push(roofMesh);
    }
    shell.add(roofMesh);
    wingShells.set(key, roofMesh);
    const [x, y, width, depth] = rect;
    if (key === 'e123') {
      interior.prism([[229.3, 343], [519.1, 343], [519.4, 458.5], [229.3, 458.5]], -0.25, 0.16, '#3c55a4', '#263b7b');
    }
    if (wing.atrium) {
      interior.prism(wing.atrium.map(([u, v]) => [x + u * width, y + v * depth]), -0.22, 0.095, '#7f9db4');
    }
    buildGroundHallInterior(wing, ground, interior);
    const cutaway = interior.mesh();
    groundContext.add(cutaway);
    wingFloors.set(key, cutaway);
    const point = isoCenter((upper.length ? upper : ground).flatMap(([, , , points]) => points));
    labels.push({ key, inside: !!upper.length, point: isoWorld(point, (upperHeights[key] || heights[key]) + 0.3), text: name, note });
    floors['1F'].frame.push(...ground.flatMap(([, , , points]) => points.map(p => isoWorld(p))));
  }
  floors['1F'].frame.push(...firstAreas.flatMap(({ points }) => points.map(p => isoWorld(p))));
  floors['1F'].labels.push(...concourseLabels.map(([x, y, text]) => ({ point: isoWorld([x, y], 0.4), text, detail: true })));

  for (const level of venueFloorOrder) {
    const floor = floors[level];
    if (level === '1F') {
      buildFloorInterior('1F', 0, first);
      buildFloorFacilityProps('1F', 0, first);
      floor.group.add(first.mesh());
      continue;
    }
    const builder = isoMeshBuilder(), elevation = isoHeight[level];
    let order = 0;
    // Registered slabs anchor 2F to the drawn venue. Named rooms remain the selectable wayfinding layer.
    if (level === '2F') {
      const insideSlab = ([px, py], P) => {
        let c = false;
        for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
          const [xi, yi] = P[i], [xj, yj] = P[j];
          if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) c = !c;
        }
        return c;
      };
      for (const [n, points] of c109VenueStructure.slabs) if (n === 2) {
        const ys = points.map(p => p[1]), xs = points.map(p => p[0]);
        const maxY = Math.max(...ys), minY = Math.min(...ys), minX = Math.min(...xs), maxX = Math.max(...xs);
        const plaza = minY >= 650 || (minX >= 820 && maxY <= 506) || (maxY > 565 && minX >= 710);
        const holes = [];
        if (minX < 200 && maxX > 500) {
          for (const [, fA, pA, fB, pB, w] of c109VenueStructure.stairs) {
            if (fA !== '2F' || fB !== '1F' || pA[0] > 515) continue;
            const halfW = (w * gridPerMetre) / 2 + 0.35;
            const x0 = Math.min(pA[0], pB[0]) - 0.2, x1 = Math.max(pA[0], pB[0]) + 0.2;
            const y0 = Math.min(pA[1], pB[1]) - halfW, y1 = Math.max(pA[1], pB[1]) + halfW;
            const rect = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
            if (rect.every(pt => insideSlab(pt, points))) holes.push(rect);
          }
        }
        const top = elevation + (plaza ? 0.01 : 0) + order++ * 0.001;
        builder.prism(points, top - 0.85, top, plaza ? '#c9bc9a' : '#7894c4', plaza ? '#7d7055' : '#496290', undefined, true, holes);
        floor.frame.push(...points.map(p => isoWorld(p, elevation)));
      }
      for (const [layer, , points] of venueSite.walks) {
        if (layer === 1) builder.strip(points, 2.3, elevation - 0.06, '#aabfcd');
      }
    }
    if (level === 'B1') {
      for (const [kind, layer, points] of venueSite.roads) {
        if (layer < 0) builder.strip(points, roadWidth[kind], elevation - 0.14, '#b0bdc9');
      }
      for (const [layer, , points] of venueSite.walks) {
        if (layer < 0) builder.strip(points, 2.9, elevation + 0.07, '#a5bac8');
      }
      for (const [kind, , points] of venueSite.rails) {
        if (kind === 't') builder.strip(points, 4.8, elevation + 0.14, '#7b97aa');
      }
    }
    for (const { points, label, kind } of venueLevels[level].rooms) {
      const top = elevation + order++ * 0.003;
      if (level !== '2F' || label === 'South Parking') {
        const paint = ({ walk: '#7898bb', hall: '#577aaa', room: '#6d86b4', court: '#839ac2', outdoor: '#829cad', plaza: '#839ac2' })[kind] || '#7890b6';
        builder.prism(points, elevation - 0.92, top, paint);
      }
      floor.frame.push(...points.map(p => isoWorld(p, elevation)));
      if (label) floor.labels.push({ text: label, point: isoWorld(isoCenter(points), top + 0.3) });
    }
    buildFloorInterior(level, elevation, builder);
    buildFloorFacilityProps(level, elevation, builder);
    floor.group.add(builder.mesh());
  }

  const buildings = { near: nearBuildings.mesh(), city: cityBuildings.mesh(), footprints: cityFootprints.mesh(), trees: trees.mesh() };
  const lowerHallsMesh = lowerHalls.mesh(), westSouthBaseMesh = westSouthBase.mesh();
  const towerBaseMesh = towerBase.mesh();
  const towerTiers = [...towerTierBuilders.values()].sort((a, b) => a.low - b.low).map(({ low, high, builder }) => {
    const mesh = builder.mesh();
    scene.add(mesh);
    return { low, high, mesh };
  });
  for (const group of [outside, streetContext, lowerHallsMesh, westSouthBaseMesh, groundContext, shell,
    ...Object.values(buildings), ...Object.values(floors).map(floor => floor.group)]) {
    scene.add(group);
  }
  const exteriorMesh = exterior.mesh();
  shell.add(exteriorMesh);
  scene.add(towerBaseMesh);
  const connections = buildIsometricConnections(scene);
  let grid, gridStep;
  function updateGrid(zoom, elevation) {
    let step = 4;
    while (step < 28 / zoom) step *= 2;
    if (step !== gridStep) {
      if (grid) {
        scene.remove(grid);
        grid.geometry.dispose();
        grid.material.dispose();
      }
      const x0 = -1200, x1 = 2200, z0 = -1000, z1 = 2000, half = step * 0.011;
      const nx = Math.floor((x1 - x0) / step) + 1, nz = Math.floor((z1 - z0) / step) + 1;
      const positions = new Float32Array((nx + nz) * 18);
      let ptr = 0;
      const pushQuad = (ax, az, bx, bz, cx, cz, dx, dz) => {
        positions[ptr++] = ax; positions[ptr++] = 0; positions[ptr++] = az;
        positions[ptr++] = bx; positions[ptr++] = 0; positions[ptr++] = bz;
        positions[ptr++] = cx; positions[ptr++] = 0; positions[ptr++] = cz;
        positions[ptr++] = ax; positions[ptr++] = 0; positions[ptr++] = az;
        positions[ptr++] = cx; positions[ptr++] = 0; positions[ptr++] = cz;
        positions[ptr++] = dx; positions[ptr++] = 0; positions[ptr++] = dz;
      };
      for (let x = Math.ceil(x0 / step) * step; x <= x1; x += step) {
        pushQuad(x - half, z0, x + half, z0, x + half, z1, x - half, z1);
      }
      for (let z = Math.ceil(z0 / step) * step; z <= z1; z += step) {
        pushQuad(x0, z - half, x1, z - half, x1, z + half, x0, z + half);
      }
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position', new T.Float32BufferAttribute(positions.subarray(0, ptr), 3));
      grid = new T.Mesh(geometry, new T.MeshBasicMaterial({ color: '#465bd0', side: T.DoubleSide }));
      gridStep = step;
      scene.add(grid);
    }
    grid.position.y = (elevation - 0.84) * gridPerMetre;
  }
  return {
    scene, outside, streetContext, buildings, shell, exterior: exteriorMesh,
    towerBase: towerBaseMesh, towerTiers, lowerHalls: lowerHallsMesh, westSouthBase: westSouthBaseMesh,
    closedRoof, floors, labels, outsideLabels, wingShells, wingFloors, hallTargets, outsideFrame, connections, updateGrid,
  };
}
