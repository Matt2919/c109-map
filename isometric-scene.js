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
  function prism(points, low, high, paint, wallPaint = paint, end = high, cap = true) {
    const ring = points.filter((point, i) => !i || point[0] !== points[i - 1][0] || point[1] !== points[i - 1][1]);
    if (ring.length > 1 && ring[0][0] === ring.at(-1)[0] && ring[0][1] === ring.at(-1)[1]) ring.pop();
    if (ring.length < 3) return;
    const top = ring.map((p, i) => isoWorld(p, i === 1 || i === 2 ? end : high));
    const base = ring.map((p, i) => isoWorld(p, low + (i === 1 || i === 2 ? end - high : 0)));
    const faces = T.ShapeUtils.triangulateShape(ring.map(([x, y]) => new T.Vector2(x, y)), []);
    for (const [a, b, c] of faces) {
      if (cap) triangle(top[a], top[b], top[c], paint);
      if (low !== high) triangle(base[a], base[b], base[c], wallPaint, 0.64);
    }
    if (low === high) return;
    const clockwise = T.ShapeUtils.isClockWise(ring.map(([x, y]) => new T.Vector2(x, y)));
    for (let i = 0; i < ring.length; i++) {
      const j = (i + 1) % ring.length;
      const dx = ring[j][0] - ring[i][0], dy = ring[j][1] - ring[i][1];
      const light = (clockwise ? -1 : 1) * (0.55 * dx + 0.83 * dy) / Math.hypot(dx, dy);
      quad(base[i], base[j], top[j], top[i], wallPaint, 0.78 + light * 0.16);
    }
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
  function mesh() {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    return new T.Mesh(geometry, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
  }
  return { prism, strip, tapered, mesh };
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
  const outsideFrame = [];
  const deckPaint = '#7187b8', edgePaint = '#435985';
  const first = isoMeshBuilder(), exterior = isoMeshBuilder(), tower = isoMeshBuilder();
  const site = isoMeshBuilder(), terrain = isoMeshBuilder();
  let surfaceOrder = 0;
  const nextSurface = () => 0.015 + (surfaceOrder++) * 0.002;

  for (const polygon of floorConnections) first.prism(polygon, -0.18, 0.009, '#748ab7');

  for (const poly of venueSite.water) terrain.prism(poly, -0.7, -0.7, '#2a63b8');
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
    const near = name === 'Tokyo Fashion Town Building' || venueBoxes.some(([x, y, w, h]) =>
      Math.min(...xs) < x + w && Math.max(...xs) > x && Math.min(...ys) < y + h && Math.max(...ys) > y);
    (near ? nearBuildings : cityBuildings).prism(poly, -0.25, height, '#6f799e', '#4b5578');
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
  for (const [level, height, footprint] of towerShafts) {
    tower.prism(footprint, level, height, '#edefea', '#d6d8d2');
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
      const base = corners(polygon), top = corners(tiers[i + 1]?.[2] || polygon);
      tower.tapered(base, low, top, high, i % 2 ? '#94bde3' : '#a3caeb');
      if (i === tiers.length - 1) tower.prism(top, high, high, '#e1f1ff');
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
      roof.prism(points, -0.2, heights[key] - 0.7, paint, '#35446f', undefined, cap === roof);
      cap.prism(points, heights[key] - 0.7, heights[key], paint);
      cap.strip([...points, points[0]], 0.85, heights[key] + 0.19, '#9eb8d8', 0.21);
      interior.prism(points, -0.28, -0.02, '#5d75ab', '#344a7a');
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
    const shape = (outline || unitRectangle).map(([u, v]) => {
      if (turn === 2) [u, v] = [1 - u, 1 - v];
      return [x + u * width, y + v * depth];
    });
    interior.prism(shape, -0.25, 0.16, '#3c55a4', '#263b7b');
    interior.strip([...shape, shape[0]], 0.32, 0.21, '#abc3e4', 0.06);
    if (wing.atrium) {
      interior.prism(wing.atrium.map(([u, v]) => [x + u * width, y + v * depth]), -0.22, 0.095, '#7f9db4');
    }
    const detail = c109VenueGeometry.interiors[key];
    if (detail) {
      for (const [px, py, wall] of detail.pillars) {
        const radius = wall ? 0.36 : 0.49;
        interior.prism(rectangle([px - radius, py - radius, radius * 2, radius * 2]), 0.2, wall ? 1.3 : 2.1, '#b1c2df');
      }
      for (const points of detail.openings) interior.strip(points, 0.95, 0.24, '#86e5d4', 0.025);
      for (const points of detail.structures) interior.prism(points, 0.2, 0.58, '#8290ab');
    }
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
      floor.group.add(first.mesh(), groundContext);
      continue;
    }
    const builder = isoMeshBuilder(), elevation = isoHeight[level];
    let order = 0;
    // Registered slabs anchor 2F to the drawn venue. Named rooms remain the selectable wayfinding layer.
    if (level === '2F') {
      for (const [n, points] of c109VenueStructure.slabs) if (n === 2) {
        const top = elevation - 0.17 + order++ * 0.001;
        builder.prism(points, top - 0.8, top, '#6681b3');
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
      const paint = ({ walk: '#7898bb', hall: '#577aaa', room: '#6d86b4', court: '#839ac2', outdoor: '#829cad', plaza: '#839ac2' })[kind] || '#7890b6';
      builder.prism(points, elevation - 0.92, top, paint);
      floor.frame.push(...points.map(p => isoWorld(p, elevation)));
      if (label) floor.labels.push({ text: label, point: isoWorld(isoCenter(points), top + 0.3) });
    }
    floor.group.add(builder.mesh());
  }

  const buildings = { near: nearBuildings.mesh(), city: cityBuildings.mesh(), footprints: cityFootprints.mesh(), trees: trees.mesh() };
  for (const group of [outside, streetContext, shell, ...Object.values(buildings), ...Object.values(floors).map(floor => floor.group)]) {
    scene.add(group);
  }
  const exteriorMesh = exterior.mesh(), towerMesh = tower.mesh();
  shell.add(exteriorMesh);
  scene.add(towerMesh);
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
      geometry.setAttribute('position', new T.BufferAttribute(positions.subarray(0, ptr), 3));
      grid = new T.Mesh(geometry, new T.MeshBasicMaterial({ color: '#465bd0', side: T.DoubleSide }));
      gridStep = step;
      scene.add(grid);
    }
    grid.position.y = (elevation - 0.84) * gridPerMetre;
  }
  return {
    scene, outside, streetContext, buildings, shell, exterior: exteriorMesh, tower: towerMesh, closedRoof,
    floors, labels, wingShells, wingFloors, hallTargets, outsideFrame, connections, updateGrid,
  };
}
