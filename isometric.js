// East 7 catalog coordinates and the first-floor schematic share this outline.
const east7Outline = [
  [0, 0],
  [0.99, 0],
  [0.99, 0.54],
  [0.65, 1],
  [0, 1],
];

// First-floor schematic based on the Tokyo Big Sight facility floor plan.
const firstFloor = [
  {
    key: 'e123',
    name: 'East 1–3',
    rect: [231, 344, 287, 114],
    interiorRect: [235, 364, 280, 96],
    color: '#287e87',
    entries: [
      [0.16, 1, 'E3'],
      [0.5, 1, 'E2'],
      [0.86, 1, 'E1'],
    ],
  },
  { key: 'e456', name: 'East 4–6', rect: [179, 507, 288, 96], color: '#39678c', closed: true, note: 'Closed at C109 (renovation)' },
  {
    key: 'e7',
    name: 'East 7',
    rect: [11, 496, 149, 134],
    interiorRect: [12, 474, 151, 147],
    color: '#568653',
    turn: 2,
    outline: east7Outline,
    service: [[0, 0.365, 0.019, 0.055]],
    entries: [[0.10, 0.99, 'E7']],
  },
  {
    key: 'e8',
    name: 'East 8',
    rect: [106, 391, 91, 77],
    color: '#4a647c',
    closed: true,
    note: 'C109 cosplay area',
    outline: [
      [0.52, 0],
      [1, 0],
      [0.71, 1],
      [0, 1],
    ],
    entries: [[0.51, 1, 'E8']],
  },
  {
    key: 'w12',
    name: 'West 1–2',
    rect: [667, 246, 204, 165],
    interiorRect: [655, 261, 207, 159],
    color: '#9a7849',
    outline: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0.74, 1],
      [0.74, 0.40],
      [0.28, 0.40],
      [0.28, 1],
      [0, 1],
    ],
    atrium: [
      [0.28, 0.40],
      [0.74, 0.40],
      [0.74, 1],
      [0.28, 1],
    ],
    entries: [
      [0.28, 0.66, 'W1'],
      [0.74, 0.66, 'W2'],
    ],
  },
  {
    key: 's12',
    name: 'South 1–2',
    rect: [793, 44, 71, 155],
    interiorRect: [782, 60, 74, 145],
    color: '#7559a3',
    turn: 1,
    entries: [
      [0, 0.63, 'S1'],
      [0.70, 1, 'S2'],
    ],
  },
];
const floorConnections = [
  [
    [160, 448],
    [215, 448],
    [235, 459],
    [518, 459],
    [551, 474],
    [534, 504],
    [477, 504],
    [470, 495],
    [207, 495],
    [176, 508],
    [156, 490],
  ],
  [
    [643, 414],
    [687, 420],
    [709, 420],
    [709, 413],
    [782, 413],
    [782, 420],
    [798, 420],
    [783, 438],
    [747, 451],
    [704, 451],
    [674, 439],
    [636, 438],
  ],
  [
    [831, 258],
    [852, 259],
    [852, 202],
    [783, 202],
    [783, 215],
    [810, 215],
  ],
];
const rectangle = ([x, y, w, h]) => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];
const unitRectangle = rectangle([0, 0, 1, 1]);
// These catalog strips are replaced by individual East 7 Row A booth cells.
const eastRowAStrips = new Set(['20,20,480,10', '0,420,10,330', '420,460,10,160']);
function eastRowACell(space, planW = 540, planH = 780) {
  const match = /^A(\d{2})(a|b|ab)?$/i.exec(space);
  if (!match) return null;
  const number = Number(match[1]);
  let x, y, w, h;
  if (number >= 1 && number <= 18) {
    y = planH * (0.55 + (18 - number) * 0.023);
    const outerX = planW * (0.99 - (0.34 * Math.max(0, (y + 10) / planH - 0.54)) / 0.46);
    x = outerX - planW * 0.032;
    w = 11;
    h = 10;
  } else if (number <= 34 && number >= 19) {
    x = planW * (number >= 23 ? 0.025 + (34 - number) * 0.02 : 0.49 + (22 - number) * 0.02);
    y = planH * 0.015;
    w = 10;
    h = 12;
  } else if (number >= 35 && number <= 48) {
    x = planW * 0.009;
    y = planH * (0.55 + (number - 35) * 0.023 + (number > 42 ? 0.055 : 0));
    w = 10;
    h = 12;
  } else return null;
  // Split half-circles along the row, keeping combined booths the full width of a slot.
  if (match[2]?.length === 1) {
    const second = match[2].toLowerCase() === 'b';
    if (number >= 19 && number <= 34) {
      w /= 2;
      if (second) x += w;
    } else {
      h /= 2;
      if (second) y += h;
    }
  }
  return { x, y, w, h };
}

const concourseLabels = [
  [333, 481, 'East Galleria'],
  [673, 442, 'North Concourse'],
];

// OpenStreetMap's indoor points (site.js) join their floor's facilities, unless the same kind of facility is already
// listed within about 25 m, or the point lies outside every room, hall and concourse drawn on that floor.
const indoorMerge = { kept: 0, duplicate: 0, outside: 0 };
if (typeof venueSite !== 'undefined') {
  const insidePoly = ([x, y], P) => {
    let c = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const [xi, yi] = P[i], [xj, yj] = P[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  const wingRects = firstFloor.map(({ rect: [x, y, w, h] }) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);
  for (const [floor, data] of Object.entries(venueSite.indoor || {})) {
    const level = venueLevels[floor];
    if (!level) continue;
    const shapes = [...level.rooms.map((room) => room.points), ...(floor === '1F' ? [...floorConnections, ...wingRects] : [])];
    for (const [kind, x, y, name] of data.pois) {
      if (!venueFacilityTypes[kind]) continue;
      // OpenStreetMap's "level 1" Tully's is on the 2F plaza by the Event Plaza (Comiket's C109 notes, p16 and p32);
      // the 7-Eleven beside it really is on 1F
      const deck = floor === '1F' && name === "Tully's Coffee";
      const target = deck ? venueLevels['2F'] : level;
      if (target.facilities.some((f) => f[0] === kind && Math.hypot(f[1] - x, f[2] - y) < 25)) indoorMerge.duplicate++;
      else if (!deck && !shapes.some((P) => insidePoly([x, y], P))) indoorMerge.outside++;
      else {
        target.facilities.push([kind, x, y, name || venueFacilityTypes[kind][0]]);
        indoorMerge.kept++;
      }
    }
  }
}

function buildIsometricRoutes(fromKey, toKey) {
  const from = venueRoutes.from[fromKey], to = venueRoutes.to[toKey];
  if (!from || !to || (to.only && !to.only.includes(fromKey))) return null;
  const legs = to.direct ? to.direct[fromKey] : [...from.legs, ...to.legs];
  if (!legs?.length) return null;
  let length = 0;
  for (const { points } of legs) {
    for (let i = 1; i < points.length; i++) {
      length += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    }
  }
  const metres = Math.round(length / gridPerMetre / 10) * 10;
  return {
    legs, from: from.name, to: to.name, note: to.note, metres,
    minutes: Math.max(1, Math.round(metres / 75)),
    steps: legs.map(({ floor, inside, via, step }) => ({ floor, inside, text: via ? via + '. ' + step : step })),
  };
}

// "covered" tells which edges of the map the page's own controls and panels cover: it returns { left, top, right, bottom }.
function createIsometricMap(canvas, onPick, onHall, onFloor, onFacility, onHallView, covered = () => ({ left: 0, top: 0, right: 0, bottom: 0 })) {
  const T = C109Three;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, stencil: true, powerPreference: 'low-power' });
  const viewport = document.querySelector('#axon-labels');
  const ink = viewport.getContext('2d');
  const world = buildIsometricVenue();
  const { scene, floors, wingShells, wingFloors } = world;
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 700, 4700);
  // Match the original map's two screen axes, including its upright height scale.
  const mapRight = new T.Vector3(1, 0, -0.83);
  const mapUp = new T.Vector3(-0.24, 4.6 / (5 * gridPerMetre), -0.49);
  const angle = new T.Vector3().crossVectors(mapRight, mapUp).normalize();
  const right = mapRight.clone().normalize();
  const up = new T.Vector3().crossVectors(angle, right);
  const horizontalScale = mapRight.length();
  const verticalScale = mapUp.dot(up);
  const verticalShear = mapUp.dot(right);
  camera.up.copy(up);
  const target = new T.Vector3();
  const projected = new T.Vector3();
  const raycaster = new T.Raycaster(), ndc = new T.Vector2();
  const booths = new T.Group();
  const artwork = new T.Group();
  const highlight = new T.Mesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: '#efad35' }));
  const routeGroup = new T.Group();
  scene.add(booths, artwork, routeGroup);
  booths.add(highlight);
  highlight.visible = false;

  let level = '1F', wing = null, hall = '', requestedHall = '', cellBySpace = new Map(), selected = '';
  let cells = [], matching = new Set(), filtered = false, style = {}, aisles = [], genreLabels = [];
  let facilityIndex = null, route = null, routeOutside = null, routeByFloor = new Map();
  let selectedConnection = null, facilityConnections = [];
  let highlightCategory = '', hoveredChip = null, hoveredRoom = null, hoverPos = null;
  const connectionObstructions = new Set();
  let width = 0, height = 0, ratio = 0, scale = 1, frame = 0, autoFit = true;
  let houseTables = null, boothMesh = null, artStamp = '';
  const textureCache = new Map(), textureLoader = new T.TextureLoader();
  const overlayHits = [], drawLabels = [];
  const pointers = new Map();
  let moved = false, ignoreClick = false;
  let safariScale = null;
  let reveal = 0, openDirectly = false, lastFrame = 0;
  let contextOpacity = new WeakMap();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const chipOpacity = new Map();
  const hallOrder = firstFloor.filter(item => !item.closed).map(item => item.key);
  // Booth tables: how high their tops stand, and the light on each side of the block (the sun is on its +x / -z corner).
  const tableTop = 0.62, tableFoot = 0.2;
  const boothMaterial = new T.MeshBasicMaterial({ vertexColors: true });
  const cube = new T.BoxGeometry(1, 1, 1);
  const cubeLight = [[0.88, 0.88, 0.86], [0.55, 0.58, 0.68], [1, 1, 1], [0.4, 0.4, 0.5], [0.6, 0.63, 0.74], [0.86, 0.86, 0.86]];
  cube.setAttribute('color', new T.Float32BufferAttribute(cubeLight.flatMap(face => Array(4).fill(face).flat()), 3));
  const matrix = new T.Matrix4();
  const tint = new T.Color();

  const clampOpacity = value => Math.min(1, Math.max(0, value));
  function easeOpacity(value) {
    const t = clampOpacity(value);
    return reducedMotion.matches ? Number(t >= 0.5) : t * t * (3 - 2 * t);
  }
  function approachOpacity(value, desired, dt, duration) {
    if (reducedMotion.matches) return desired;
    const step = dt / duration;
    return value < desired ? Math.min(value + step, desired) : Math.max(value - step, desired);
  }
  // Fading without a dot pattern. A see-through solid is drawn twice: first only into the depth buffer, then in color where
  // it is nearest. So its own back walls never show through, and the blend is smooth. More solid things are drawn
  // first, so a faint floor lies over a stronger one and not the other way round.
  const depthOnly = new T.MeshBasicMaterial({
    colorWrite: false, transparent: true, side: T.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetUnits: 1,
  });
  function meshOpacity(mesh, opacity) {
    const { material, userData } = mesh;
    if (userData.depthPass) return;
    if (userData.shadow) {
      material.opacity = userData.shadow * opacity;
      return;
    }
    const faded = opacity < 1;
    if (material.transparent !== faded) {
      material.transparent = faded;
      material.needsUpdate = true;
    }
    material.opacity = opacity;
    mesh.renderOrder = faded ? 10 + (1 - opacity) * 100 : 0;
    if (mesh.isInstancedMesh || userData.flat) return;
    if (faded && !userData.depth) {
      userData.depth = new T.Mesh(mesh.geometry, depthOnly);
      userData.depth.userData.depthPass = true;
      mesh.add(userData.depth);
    }
    if (userData.depth) {
      userData.depth.visible = faded;
      userData.depth.renderOrder = mesh.renderOrder - 0.001;
    }
  }
  function showAtOpacity(object, opacity) {
    object.visible = opacity > 0.01;
    if (!object.visible) return;
    object.traverse(node => {
      if (node.isMesh) meshOpacity(node, opacity);
    });
  }
  // The streets stay solid and mix toward the backdrop instead, so shadows always have ground to fall on.
  function hazeStreets(desired, dt) {
    const mesh = world.streetContext.children[0];
    const previous = contextOpacity.get(mesh) ?? desired;
    const haze = approachOpacity(previous, desired, dt, 150);
    contextOpacity.set(mesh, haze);
    // Below ground the land must let the parking floors show through.
    const buried = level === 'B1', { material } = mesh;
    if (material.transparent !== buried) {
      material.transparent = buried;
      material.depthWrite = !buried;
      material.needsUpdate = true;
    }
    material.opacity = buried ? 0.1 + 0.25 * haze : 1;
    mesh.renderOrder = buried ? 150 : 0;
    material.userData.haze.value = buried ? 1 : haze;
    if (haze !== desired) schedule();
  }
  function fadeContext(object, desired, dt) {
    const previous = contextOpacity.get(object) ?? desired;
    const opacity = approachOpacity(previous, desired, dt, 150);
    contextOpacity.set(object, opacity);
    showAtOpacity(object, opacity);
    if (opacity !== desired) schedule();
  }
  function zoomRatio(floor = level) {
    const points = floor === 'OUT' ? world.outsideFrame : floors[floor].frame;
    return scale / frameBounds(points)[2];
  }
  function revealRange(key) {
    const venueFit = frameBounds(floors['1F'].frame)[2], hallFit = frameBounds(wingFrame(key))[2];
    const start = Math.max(2.3 * venueFit, 0.52 * hallFit);
    return [start, Math.max(3.1 * venueFit, 0.89 * hallFit, start + 0.5 * venueFit)];
  }
  function showScene(dt) {
    const outside = level === 'OUT', first = level === '1F';
    const ratio = zoomRatio();
    const activeWing = first && wing && hall === requestedHall && hall.endsWith('-' + wing);
    let desired = 0;
    if (activeWing) {
      const [start, end] = revealRange(wing);
      desired = openDirectly ? 1 : easeOpacity((scale - start) / (end - start));
    }
    reveal = approachOpacity(reveal, desired, dt, 180);
    if (reveal !== desired) schedule();

    const wide = 1 - easeOpacity((ratio - 0.9) / 0.8);
    const neighbours = outside ? 1 - easeOpacity((ratio - 1.7) / 0.6) : wide * (first ? 1 : level === 'B1' ? 0.3 : 0.6);
    world.outside.visible = outside;
    hazeStreets(outside || first ? 1 : level === 'B1' ? wide : 0.35 + 0.4 * wide, dt);
    fadeContext(world.buildings.near, outside ? 1 : neighbours, dt);
    fadeContext(world.buildings.city, neighbours, dt);
    fadeContext(world.buildings.footprints, outside ? 0.45 * (1 - neighbours) : 0, dt);
    fadeContext(world.buildings.trees, outside ? 1 : neighbours, dt);
    world.shell.visible = outside || first;
    world.exterior.visible = outside;
    const index = venueFloorOrder.indexOf(level);
    const [fadeFrom, fadeTo] = level === 'B1' ? [0.8, 1.4] : [1.2, 2.3];
    const above = (1 - easeOpacity((ratio - fadeFrom) / (fadeTo - fadeFrom))) * (1 - reveal);
    fadeContext(world.lowerHalls, !outside && index >= 2 ? (index === 2 ? 0.82 : index <= 4 ? 0.62 : 0.48) : 0, dt);
    fadeContext(world.westSouthBase, level === '4F' || level === '5F' ? 0.72 : 0, dt);
    fadeContext(world.towerBase, outside ? 1 : first ? 0.72 * above : index >= 2 ? 0.78 : 0, dt);
    for (const tier of world.towerTiers) {
      const showTier = outside ? 1 : first ? 0.72 * above : index >= 2 && tier.high <= isoHeight[level] + 1.2 ? 0.74 : 0;
      fadeContext(tier.mesh, showTier, dt);
    }
    venueFloorOrder.forEach((key, i) => {
      const relative = i - index;
      let opacity = 0;
      if (outside) opacity = Number(key === '1F');
      else if (level === 'B1') opacity = key === 'B1' ? 1 : key === '1F' ? 0.36 * above : 0;
      else if (key === 'B1') opacity = 0;
      else if (relative === 0) opacity = 1;
      else if (relative === -1) opacity = 0.78;
      else if (relative === -2) opacity = 0.58;
      else if (relative <= -3) opacity = 0.44;
      else if (relative === 1) opacity = 0.28 * above;
      fadeContext(floors[key].group, opacity, dt);
    });
    for (const [key, mesh] of wingShells) {
      const opacity = outside || key !== wing ? 1 : 1 - reveal;
      showAtOpacity(mesh, connectionObstructions.has(mesh) ? opacity * 0.24 : opacity);
    }
    const closedCap = outside ? 1 : 1 - 0.82 * easeOpacity((ratio - 1) / 0.7);
    fadeContext(world.closedRoof, connectionObstructions.has(world.closedRoof) ? closedCap * 0.24 : closedCap, dt);
    for (const [key, mesh] of wingFloors) showAtOpacity(mesh, activeWing && key === wing ? reveal : 0);
    showAtOpacity(booths, activeWing ? reveal : 0);
    artwork.visible = booths.visible;
    for (const model of world.connections.models) {
      const servesActive = model.stops.has(level);
      const strictlyBelow = !outside && !servesActive && model.maxFloorIdx >= 0 && model.maxFloorIdx <= index && model.minFloorIdx >= (index === 0 ? 0 : 1);
      model.group.visible = outside ? model.outdoor : servesActive || strictlyBelow;
      if (!model.group.visible) continue;
      const active = model === selectedConnection;
      for (const [floor, mesh] of model.landings) {
        const floorIdx = venueFloorOrder.indexOf(floor);
        const opacity = outside ? 1 : strictlyBelow ? 0.55 : floor === level ? 1 : floorIdx < index ? 0.65 : active ? 0.78 : 0.3 * above;
        showAtOpacity(mesh, opacity);
        mesh.material.color.setHex(active ? 0xffda94 : 0xffffff);
      }
      for (const { mesh, floors: served, highIdx } of model.flights) {
        const opacity = outside ? 1 : strictlyBelow ? 0.55 :
          served.includes(level) ? (active || model.kind === 'elevator' ? 0.86 : highIdx === index ? 1 : highIdx === index + 1 ? 0.85 : 0.42 * above + 0.22) :
          highIdx <= index ? 0.58 : 0;
        showAtOpacity(mesh, opacity);
        mesh.material.color.setHex(active ? 0xffda94 : 0xffffff);
      }
    }
    if (routeOutside) routeOutside.visible = outside;
    for (const [key, mesh] of routeByFloor) mesh.visible = key === level;
  }
  let clearOf = { left: 0, top: 0, right: 0, bottom: 0 };
  function measureClear() {
    const next = covered();
    // Never give up more than about half of the map to the controls.
    const share = (a, b, size) => Math.min(1, (0.55 * size) / Math.max(1, a + b));
    const across = share(next.left, next.right, canvas.clientWidth), down = share(next.top, next.bottom, canvas.clientHeight);
    clearOf = { left: next.left * across, right: next.right * across, top: next.top * down, bottom: next.bottom * down };
  }
  function syncViewport() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return false;
    const dpr = Math.min(2, devicePixelRatio || 1);
    if (w === width && h === height && dpr === ratio) return true;
    measureClear();
    width = w;
    height = h;
    ratio = dpr;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    isoUniforms.isoViewHeight.value = canvas.height;
    viewport.width = Math.round(width * ratio);
    viewport.height = Math.round(height * ratio);
    ink.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (autoFit) fitInView(frameForLevel());
    return true;
  }
  function updateCamera() {
    camera.position.copy(target).addScaledVector(angle, 2600);
    camera.lookAt(target);
    camera.left = -width / (2 * scale);
    camera.right = -camera.left;
    camera.top = height / (2 * scale);
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    // Apply the original oblique projection in screen space and keep the camera's depth axis.
    const projection = camera.projectionMatrix.elements;
    projection[0] *= horizontalScale;
    projection[1] = projection[5] * verticalShear;
    projection[5] *= verticalScale;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
  }
  function screen(point) {
    projected.copy(point).project(camera);
    return [(1 + projected.x) * width / 2, (1 - projected.y) * height / 2];
  }
  function wingFrame(key) {
    return c109VenueGeometry.exterior.filter(([, type, floor]) => type === key && floor === 1)
      .flatMap(([, , , points]) => points.map(point => isoWorld(point, 0.2)));
  }
  function frameForLevel() {
    if (level === 'OUT') return world.outsideFrame;
    if (level === '1F' && wing) return wingFrame(wing);
    return floors[level].frame;
  }
  function frameBounds(points) {
    const projectedX = points.map(p => p.dot(mapRight)), projectedY = points.map(p => p.dot(mapUp));
    const x0 = Math.min(...projectedX), x1 = Math.max(...projectedX);
    const y0 = Math.min(...projectedY), y1 = Math.max(...projectedY);
    const { left, top, right: end, bottom } = clearOf;
    return [(x0 + x1) / 2, (y0 + y1) / 2,
      0.94 * Math.min((width - left - end) / Math.max(1, x1 - x0), (height - top - bottom) / Math.max(1, y1 - y0))];
  }
  // Centers a point of the scene in the part of the map that the controls leave free.
  function centerOn(x, y) {
    const { left, top, right: end, bottom } = clearOf;
    target.set(0, 0, 0);
    moveTarget(x - (left - end) / (2 * scale), y + (top - bottom) / (2 * scale));
  }
  function lookAt(point) {
    centerOn(point.dot(mapRight), point.dot(mapUp));
  }
  function moveTarget(x, y) {
    const alongRight = x / horizontalScale;
    target.addScaledVector(right, alongRight).addScaledVector(up, (y - verticalShear * alongRight) / verticalScale);
  }
  function fitInView(points, limit = 16) {
    if (!points.length) return;
    const [x, y, fit] = frameBounds(points);
    scale = Math.min(limit, fit);
    centerOn(x, y);
  }
  function fit(points = frameForLevel(), keepOnResize = true, limit) {
    autoFit = keepOnResize;
    measureClear();
    if (syncViewport()) fitInView(points, limit);
    schedule();
  }
  function pan(dx, dy) {
    autoFit = false;
    moveTarget(-dx / scale, dy / scale);
    schedule();
  }
  function zoomBy(factor, x = width / 2, y = height / 2) {
    if (!syncViewport() || !Number.isFinite(factor) || factor <= 0) return;
    const previous = scale;
    const [, , home] = frameBounds(level === 'OUT' ? world.outsideFrame : floors[level].frame);
    scale = Math.max(Math.min(0.3, home * 0.72), Math.min(140, scale * factor));
    const difference = 1 / previous - 1 / scale;
    autoFit = false;
    moveTarget((x - width / 2) * difference, (height / 2 - y) * difference);
    if (level === '1F') {
      if (wing && factor < 1) {
        const [start, end] = revealRange(wing);
        if (scale < end) openDirectly = false;
        if (scale < start * 0.5) changeWing(null);
      } else if (factor > 1) {
        const key = hallUnderPointer(x, y);
        if (key && key !== wing && scale >= revealRange(key)[0] * 0.65) {
          changeWing(key);
          onHall(key);
        }
      }
    }
    schedule();
  }

  function intersections(x, y, includeBooths) {
    updateCamera();
    raycaster.setFromCamera(ndc.set(x / width * 2 - 1, 1 - y / height * 2), camera);
    const targets = world.shell.visible ? world.hallTargets.filter(mesh =>
      mesh.visible && !connectionObstructions.has(mesh) && (reveal < 0.5 || mesh.userData.venueHall !== wing)) : [];
    if (includeBooths && reveal >= 0.5 && booths.visible && boothMesh?.count) targets.push(boothMesh);
    if (includeBooths) {
      const models = level === 'OUT' ? world.connections.models.filter(model => model.outdoor) : world.connections.byFloor.get(level) || [];
      for (const model of models) {
        if (model.group.visible) targets.push(...model.group.children.filter(mesh => mesh.visible));
      }
      if (world.shell.visible) {
        for (const key of ['e456', 'e8']) {
          const mesh = wingShells.get(key);
          if (!connectionObstructions.has(mesh)) targets.push(mesh);
        }
        if (!connectionObstructions.has(world.closedRoof) && world.closedRoof.material.opacity >= 0.7) targets.push(world.closedRoof);
      }
      if (level !== 'OUT') targets.push(floors[level].group.children[0]);
    }
    return raycaster.intersectObjects(targets, false);
  }
  function hallUnderPointer(x, y) {
    return intersections(x, y, false)[0]?.object.userData.venueHall;
  }

  const wayfindingCategories = {
    move: new Set(['stairs', 'escalator', 'elevator', 'ramp']),
    wc: new Set(['wc', 'accessible']),
    entry: new Set(['entry', 'station', 'bus', 'ferry']),
    help: new Set(['hq', 'info', 'intl', 'aid', 'queue', 'ticket']),
    food: new Set(['food', 'shop', 'locker', 'atm']),
    cosplay: new Set(['cosplay', 'changing', 'cloak']),
  };
  const wayfindingSpines = {
    OUT: [
      [[699, 1048], [770, 1032], [769, 845], [767, 726], [760, 560], [756, 462]],
      [[958, 663], [903, 660], [873, 633], [817, 578], [756, 462]],
      [[917, 516], [855, 514], [818, 514], [756, 462]],
      [[770, 934], [643, 940], [548, 919], [537, 690], [490, 644], [44, 652], [-48, 718], [-130, 750]],
    ],
    '2F': [
      [[756, 495], [756, 458], [712, 468], [645, 502], [579, 542], [497, 491], [350, 483], [185, 483]],
      [[738, 445], [735, 420], [752, 395], [755, 345]],
      [[756, 462], [835, 468], [874, 468], [874, 210], [825, 208]],
    ],
    '1F': [
      [[163, 484], [240, 484], [380, 484], [520, 484], [600, 465], [665, 440], [748, 390], [748, 355]],
      [[842, 205], [842, 115]],
    ],
    '4F': [
      [[740, 356], [710, 398], [686, 398]],
      [[740, 356], [835, 340], [840, 260], [805, 222], [860, 195], [868, 95]],
    ],
  };
  function connectionBadge(kind, links, model, floor) {
    const prefix = venueFacilityTypes[kind]?.[1] || '';
    const stops = model ? [...model.stops.keys()] : (links || []);
    const others = stops.filter(f => f !== floor && Object.hasOwn(isoHeight, f)).sort((a, b) => isoHeight[a] - isoHeight[b]);
    if (!others.length) return prefix;
    if (others.length === 1) return `${prefix} →${others[0]}`;
    return `${prefix} ${others[0]}–${others.at(-1)}`;
  }

  function paintedLabel(text, at, priority = 0, color = '#e6eeff', size = 11, note, opacity = 1) {
    if (!text || opacity <= 0.01) return;
    drawLabels.push({ text, at, priority, color, size, note, opacity });
  }
  function drawOverlay(dt) {
    ink.clearRect(0, 0, width, height);
    drawLabels.length = overlayHits.length = 0;
    const floorIdx = venueFloorOrder.indexOf(level);
    if (level === 'OUT') {
      const detail = easeOpacity((zoomRatio() - 0.6) / 0.25);
      paintedLabel('Tokyo Bay', isoWorld([980, 250]), 0, '#cfe4ff', 11, undefined, detail);
      paintedLabel('Rinkai Line (underground)', isoWorld([300, 1062]), 0, '#e3ebff', 10, undefined, detail);
      for (const item of world.outsideLabels) {
        const show = item.priority >= 1 || zoomRatio() > 1.05;
        if (show) paintedLabel(item.text, item.point, item.priority, '#f1f6ff', item.priority >= 1 ? 11 : 10, item.note, item.priority >= 1 ? 1 : detail);
      }
    }
    if (level === 'OUT' || level === '1F') {
      for (const label of world.labels) {
        if (level === '1F' && !label.key) continue;
        if (level === 'OUT' && label.inside) continue;
        if (level === '1F' && label.outside) continue;
        if (label.key === wing) continue;
        if (wing && label.key && scale > 2.7) continue;
        if (label.priority === 2) continue;
        const compact = width < 520 && scale < 0.85;
        const note = compact ? null : label.note;
        const name = compact && label.key === 'e456' ? label.text + ' · Closed' : label.text;
        paintedLabel(name, label.point, label.key ? (label.note ? 2 : 3) : 1, '#f4f7ff', 12, note);
      }
    }
    if (level !== 'OUT' && (!wing || scale <= 3.1)) {
      const detail = easeOpacity((zoomRatio() - 1.2) / 0.3);
      for (const label of floors[level].labels) {
        paintedLabel(label.text, label.point, 0, undefined, undefined, undefined, label.detail ? detail : 1);
      }
      if (floorIdx >= 2) {
        for (const [bx, by, btext] of [[375, 412, 'East 1–3 · 1F'], [90, 548, 'East 7 · 1F'], [758, 336, 'West 1–2 · 1F'], [819, 132, 'South 1–2 · 1F']]) {
          paintedLabel(btext, isoWorld([bx, by], 2), -1, '#9cb6eb', 10, undefined, 0.72);
        }
        if (floorIdx >= 3) paintedLabel('Entrance Plaza · 2F', isoWorld([772, 540], 7.3), -1, '#9cb6eb', 10, undefined, 0.68);
        if (level === '5F') {
          paintedLabel('West 3–4 · 4F', isoWorld([758, 340], 20.5), -1, '#9cb6eb', 10, undefined, 0.68);
          paintedLabel('South 3–4 · 4F', isoWorld([819, 132], 20.5), -1, '#9cb6eb', 10, undefined, 0.68);
        }
      }
      for (const direction of [-1, 1]) {
        const neighbor = venueFloorOrder[floorIdx + direction];
        const floor = floors[neighbor];
        if (!floor?.group.visible) continue;
        const opacity = contextOpacity.get(floor.group);
        const visible = floor.frame.filter(point => {
          const [x, y] = screen(point);
          return x > 52 && x < width - 52 && y > 42 && y < height - 42;
        });
        if (visible.length) {
          const edge = visible.reduce((a, b) => direction * b.dot(mapUp) > direction * a.dot(mapUp) ? b : a);
          const point = edge.clone().addScaledVector(up, direction * 14 / (scale * verticalScale));
          paintedLabel(neighbor + (direction > 0 ? ' above' : ' below'), point, 0, '#cbd9ff', 10, undefined, opacity);
        }
      }
    }
    const occupied = [];
    const compassTop = document.querySelector('#boxbar')?.style.display === 'flex' ? 104 : 74;
    if (width > 340) occupied.push([12, compassTop - 22, width > 440 ? 228 : 48, 44]);
    function available(x, y, w, h, forced = false) {
      if (x + w < 0 || y + h < 0 || x > width || y > height) return false;
      if (!forced && occupied.some(([a, b, c, d]) => a < x + w + 3 && a + c + 3 > x && b < y + h + 3 && b + d + 3 > y)) return false;
      occupied.push([x, y, w, h]);
      return true;
    }
    function chip(text, point, color, opts = {}) {
      const [x, y] = screen(point);
      const h = opts.height || 16;
      ink.font = '700 ' + (opts.size || 10) + 'px system-ui, sans-serif';
      const w = ink.measureText(text).width + 12;
      let left = x - w / 2, top = y - h - (opts.offset ?? 5);
      if (opts.keep) {
        // The ends of a route stay readable when they are just outside the free part of the map.
        const bottom = height - clearOf.bottom;
        if (x < -150 || x > width + 150 || y < -150 || y > height + 150) return null;
        left = Math.max((top > bottom - 220 ? clearOf.left : 0) + 6, Math.min(width - clearOf.right - w - 6, left));
        top = Math.max(clearOf.top + 6, Math.min(bottom - h - 6, top));
      }
      const fits = !opts.hide && available(left, top, w, h, opts.forced);
      let opacity = opts.opacity ?? 1;
      if (opts.index !== undefined) {
        const previous = chipOpacity.get(opts.index) || 0;
        opacity = opts.forced ? 1 : approachOpacity(previous, Number(fits), dt, 140);
        if (opacity > 0) chipOpacity.set(opts.index, opacity);
        else chipOpacity.delete(opts.index);
        if (opacity !== Number(fits)) schedule();
      } else if (!fits) return null;
      if (opacity <= 0.01) return null;
      ink.save();
      ink.globalAlpha = opacity * (opts.alpha ?? 1);
      ink.beginPath();
      ink.roundRect(left, top, w, h, 4);
      ink.fillStyle = color;
      ink.fill();
      ink.lineWidth = opts.ring ? 2 : 1;
      ink.strokeStyle = opts.ring || '#ffffff';
      ink.stroke();
      ink.textAlign = 'center';
      ink.textBaseline = 'middle';
      ink.fillStyle = opts.ink || '#fff';
      ink.fillText(text, left + w / 2, top + h / 2);
      ink.restore();
      return fits && opacity >= 0.4 ? [left, top, w, h] : null;
    }
    // Pedestrian wayfinding spines (always visible to aid self-navigation without Walking Routes)
    const spines = wayfindingSpines[level];
    if (spines && !wing) {
      ink.save();
      ink.globalAlpha = route ? 0.16 : 0.44;
      ink.strokeStyle = '#e7fa85';
      ink.lineWidth = 2.2;
      ink.setLineDash([5, 6]);
      const elev = level === 'OUT' ? 0.5 : isoHeight[level] + 0.35;
      for (const line of spines) {
        const pts = line.map(p => screen(isoWorld(p, level === 'OUT' && p[1] < 680 && p[0] > 740 ? 7.2 : elev)));
        ink.beginPath();
        ink.moveTo(...pts[0]);
        for (const pt of pts.slice(1)) ink.lineTo(...pt);
        ink.stroke();
      }
      ink.setLineDash([]);
      ink.restore();
    }
    // Hall names take their place before the gate badges, facilities and small labels do.
    paintLabels(2);
    // Hall gate badges (E1-E3, E7, W1-W2, S1-S2)
    if ((level === '1F' && (!wing || scale < 3.5)) || level === '2F') {
      for (const w of firstFloor) {
        if (!w.entries) continue;
        const [rx, ry, rw, rh] = w.rect;
        for (let [u, v, gate] of w.entries) {
          if (w.turn === 1) [u, v] = [v, 1 - u];
          else if (w.turn === 2) [u, v] = [1 - u, 1 - v];
          chip(gate, isoWorld([rx + u * rw, ry + v * rh], 0.7), '#1f3478', {
            ink: '#84e6d8', ring: '#84e6d8', height: 15, size: 9, offset: 2,
          });
        }
      }
    }
    if (route) {
      const legs = level === 'OUT' ? route.legs : route.legs.filter(leg => leg.floor === level);
      const dashed = level === 'OUT' ? legs.filter(leg => leg.inside) : route.legs.filter(leg => leg.floor !== level);
      ink.save();
      ink.globalAlpha = level === 'OUT' ? 1 : 0.45;
      for (const leg of dashed) {
        const points = leg.points.map(point => screen(isoWorld(point, isoHeight[leg.floor] + 0.8)));
        ink.beginPath();
        ink.moveTo(...points[0]);
        for (const point of points.slice(1)) ink.lineTo(...point);
        ink.strokeStyle = level === 'OUT' ? '#ad720b' : '#ffd24e';
        ink.lineWidth = 3;
        ink.setLineDash([6, 6]);
        ink.stroke();
        ink.setLineDash([]);
      }
      ink.restore();
      if (legs.length) {
        const first = legs[0], last = legs.at(-1);
        if (first === route.legs[0]) chip(route.from, isoWorld(first.points[0], isoHeight[first.floor] + 0.9), '#fff', { ink: '#304758', forced: true, keep: true, offset: -23 });
        if (last === route.legs.at(-1)) chip(route.to, isoWorld(last.points.at(-1), isoHeight[last.floor] + 0.9), '#f3bf44', { ink: '#422d12', forced: true, keep: true });
      }
    }
    if (level === 'OUT') {
      const tower = world.labels.find(label => label.priority === 2);
      const appearance = { ink: '#463d2c', height: 19, size: 11 };
      for (const offset of [14, 39, -30, 64]) {
        if (chip(tower.text, tower.point, '#f5eee0', { ...appearance, offset })) break;
      }
    }
    const catSet = highlightCategory ? wayfindingCategories[highlightCategory] : null;
    const facilities = venueLevels[level].facilities.map((entry, index) => ({ entry, index }));
    facilities.sort((a, b) => facilityPriority(b) - facilityPriority(a));
    function facilityPriority({ entry, index }) {
      if (index === facilityIndex) return 9;
      if (catSet?.has(entry[0])) return 8;
      if (C109_ENTRY_HELP.has(entry[0])) return 5;
      return ['entry', 'station', 'aid', 'cosplay', 'accessible'].includes(entry[0]) ? 3 : 1;
    }
    for (const item of facilities) {
      const { entry: [kind, x, y, place, links, short], index } = item;
      const active = index === facilityIndex;
      const catMatch = !!catSet?.has(kind);
      const hovered = hoveredChip?.index === index;
      const info = venueFacilityTypes[kind];
      if (!info) continue;
      const deck = level === 'OUT' && (links?.length === 1 && links[0] === '2F' || kind === 'station' && place.startsWith('Yurikamome'));
      const model = world.connections.byFacility.get(item.entry)?.[0];
      const stop = model?.stops.get(level);
      const rise = model?.kind === 'elevator' ? 3 : stop ? 1.1 : 0.3;
      const point = isoWorld(stop || [x, y], (deck ? 7 : isoHeight[level]) + rise);
      const isConn = wayfindingCategories.move.has(kind);
      const baseLabel = active ? (short || info[1]) :
        (isConn && (scale > 1.25 || catMatch || hovered) ? connectionBadge(kind, links, model, level) : (scale > 1.4 && short || info[1]));
      const hit = chip(baseLabel, point, active ? '#f2c747' : info[2], {
        ink: active ? '#233845' : '#fff',
        ring: catMatch || hovered ? '#e7fa85' : undefined,
        alpha: catSet && !catMatch && !active ? 0.28 : 1,
        forced: active || catMatch,
        index,
        hide: wing && scale > 5 && !active,
      });
      if (hit) overlayHits.push({ hit, index, entry: item.entry, model });
    }
    if (booths.visible) {
      for (const cell of cells) {
        if (cell.s === selected) {
          chip(cell.s, cell.point, '#f2c747', { forced: true, ink: '#263a41', offset: 10, opacity: reveal });
          continue;
        }
        if (!matching.has(cell.s) || (!cell.favorite && !cell.visited && !cell.tag)) continue;
        if (scale >= 2.2 || cell.favorite) {
          // A custom tag's color fills the badge, as it colors the mark in Plan.
          chip(cell.visited ? '✓' : cell.favorite ? '★' : '●', cell.point, cell.tag || (cell.visited ? '#328254' : '#875d13'), { size: 10, height: 14, offset: 2, opacity: reveal });
        }
      }
      if (scale >= 1.7 && scale < 7) {
        for (const { point, text } of aisles) paintedLabel(text, point, 1, '#edf5ff', 10, undefined, reveal);
        for (const { point, text } of genreLabels) paintedLabel(text, point, 0, '#edf5ff', 10, undefined, reveal);
      }
      if (scale >= 7) {
        const offsetForArt = !!style.cut && scale >= 16;
        for (const cell of cells) {
          if (!matching.has(cell.s)) continue;
          const at = offsetForArt
            ? isoWorld([cell.center[0] + (cell.w > cell.h ? cell.w * 0.48 : 0), cell.center[1] + (cell.w > cell.h ? 0 : cell.h * 0.48)], tableTop + 0.06)
            : cell.point;
          paintedLabel(cell.s, at, 0, '#f4f7ff', 9, undefined, reveal);
        }
      }
    }
    paintLabels(-1, 2);
    // Compass Rose & Current Floor Context Badge
    if (width > 340) {
      const [ox, oy] = screen(isoWorld([500, 500], 0));
      const [nx, ny] = screen(isoWorld([500 - 54.76, 500 + 83.68], 0));
      const nAngle = Math.atan2(ny - oy, nx - ox);
      const cx = 30, cy = compassTop;
      ink.save();
      ink.beginPath();
      ink.arc(cx, cy, 17, 0, Math.PI * 2);
      ink.fillStyle = '#192768e0';
      ink.fill();
      ink.lineWidth = 1.2;
      ink.strokeStyle = '#8499ed';
      ink.stroke();
      ink.translate(cx, cy);
      ink.rotate(nAngle + Math.PI / 2);
      ink.beginPath();
      ink.moveTo(0, -11); ink.lineTo(4, 0); ink.lineTo(-4, 0); ink.closePath();
      ink.fillStyle = '#ff6b6b';
      ink.fill();
      ink.beginPath();
      ink.moveTo(0, 11); ink.lineTo(4, 0); ink.lineTo(-4, 0); ink.closePath();
      ink.fillStyle = '#9bb3e6';
      ink.fill();
      ink.restore();
      ink.save();
      ink.font = '700 9px system-ui, sans-serif';
      ink.fillStyle = '#ffffff';
      ink.textAlign = 'center';
      ink.textBaseline = 'middle';
      ink.fillText('N', cx + Math.cos(nAngle) * 12, cy + Math.sin(nAngle) * 12);
      if (width > 440) {
        const sub = floorIdx >= 2 ? (floorIdx >= 5 ? 'Lower tower & 1F–2F below' : floorIdx >= 4 ? 'Showing 1F–3F below' : 'Showing 1F halls below') : '';
        const title = `${level} · ${venueLevels[level].name}`;
        ink.font = '700 11px system-ui, sans-serif';
        const bw = Math.min(220, Math.max(ink.measureText(title).width, sub ? ink.measureText(sub).width : 0) + 18);
        const bh = sub ? 34 : 22;
        ink.beginPath();
        ink.roundRect(54, cy - bh / 2, bw, bh, 8);
        ink.fillStyle = '#192768e0';
        ink.fill();
        ink.strokeStyle = '#8499ed';
        ink.lineWidth = 1;
        ink.stroke();
        ink.textAlign = 'left';
        ink.fillStyle = '#edf2ff';
        ink.fillText(title, 63, cy - (sub ? 6 : 0), bw - 16);
        if (sub) {
          ink.font = '600 9px system-ui, sans-serif';
          ink.fillStyle = '#a9c1f5';
          ink.fillText(sub, 63, cy + 8, bw - 16);
        }
      }
      ink.restore();
    }
    // Hover tooltip
    if (hoverPos && (hoveredChip || hoveredRoom)) {
      let tip;
      if (hoveredChip) {
        const baseTip = `${venueFacilityTypes[hoveredChip.entry[0]][0]} · ${hoveredChip.entry[3].split(' · ').slice(0, 2).join(' · ')}`;
        const dests = hoveredChip.model ? [...hoveredChip.model.stops.keys()].filter(f => f !== level) : [];
        tip = dests.length === 1 && hoveredChip.model.kind !== 'elevator' ? `${baseTip} · Click for ${dests[0]}` : baseTip;
      } else {
        tip = `${hoveredRoom.label} · Click for info`;
      }
      ink.save();
      ink.font = '600 11px system-ui, sans-serif';
      const tw = Math.min(260, ink.measureText(tip).width + 16);
      const tx = Math.max(8, Math.min(width - tw - 8, hoverPos[0] + 12));
      const ty = Math.max(8, hoverPos[1] - 30);
      ink.beginPath();
      ink.roundRect(tx, ty, tw, 22, 6);
      ink.fillStyle = '#101a4ae8';
      ink.fill();
      ink.strokeStyle = '#e7fa85';
      ink.lineWidth = 1;
      ink.stroke();
      ink.fillStyle = '#f4f7ff';
      ink.textAlign = 'left';
      ink.textBaseline = 'middle';
      ink.fillText(tip, tx + 8, ty + 11, tw - 16);
      ink.restore();
    }
    function paintLabels(minimum, maximum = Infinity) {
      const visible = drawLabels.filter(label => label.priority >= minimum && label.priority < maximum);
      visible.sort((a, b) => b.priority - a.priority);
      for (const { text, at, color, size, note, opacity, priority } of visible) {
        let [x, y] = screen(at);
        if (x < -120 || x > width + 120 || y < -40 || y > height + 40) continue;
        ink.font = '700 ' + size + 'px system-ui, sans-serif';
        const w = Math.max(ink.measureText(text).width, note ? 94 : 0) + 6;
        // A hall's name stays whole while the hall itself is partly on screen.
        if (priority >= 2 && x > -40 && x < width + 40) x = Math.max(w / 2 + 3, Math.min(width - w / 2 - 3, x));
        if (!available(x - w / 2, y - 11, w, note ? 28 : 15)) continue;
        ink.save();
        ink.globalAlpha = opacity;
        ink.textAlign = 'center';
        ink.textBaseline = 'middle';
        ink.lineJoin = 'round';
        ink.lineWidth = 3;
        ink.strokeStyle = '#1a2b64';
        ink.fillStyle = color;
        ink.strokeText(text, x, y);
        ink.fillText(text, x, y);
        if (note) {
          ink.font = '600 9px system-ui, sans-serif';
          ink.strokeText(note, x, y + 13);
          ink.fillText(note, x, y + 13);
        }
        ink.restore();
      }
    }
  }
  function render(now) {
    frame = 0;
    if (canvas.hidden || !syncViewport()) return;
    const dt = lastFrame ? Math.min(32, now - lastFrame) : 16;
    lastFrame = now;
    updateCamera();
    showScene(dt);
    world.updateGrid(scale);
    if (artwork.visible) {
      updateArtwork(now);
      for (const mesh of artwork.children) {
        const amount = reducedMotion.matches ? 1 : clampOpacity((now - mesh.userData.readyAt) / 220);
        meshOpacity(mesh, reveal * amount);
        mesh.renderOrder = 200;
        if (amount < 1) schedule();
      }
    }
    renderer.render(scene, camera);
    drawOverlay(dt);
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(render);
  }

  function dispose(group) {
    for (const mesh of [...group.children]) {
      group.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
  function boothTransform(cell, thickness, y) {
    matrix.makeScale(cell.w, thickness * gridPerMetre, cell.h);
    matrix.setPosition(isoWorld(cell.center, y));
    return matrix;
  }
  function updateSelection() {
    const cell = cellBySpace.get(selected);
    highlight.visible = !!cell;
    if (cell) {
      highlight.position.copy(isoWorld(cell.center, (tableTop + tableFoot) / 2 + 0.05));
      highlight.scale.set(cell.w + 0.26, (tableTop - tableFoot + 0.1) * gridPerMetre, cell.h + 0.26);
    }
  }
  function alignWestFront(cell, x, y, w, h, key) {
    if (key !== 'w12' || cell.y < y + h - 20) return cell;
    if (cell.x < x + w / 2) {
      const squeeze = 230 / 440;
      return { ...cell, x: x + (cell.x - x) * squeeze, w: cell.w * squeeze };
    }
    const squeeze = 350 / 450;
    return { ...cell, x: x + 640 + (cell.x - x - 540) * squeeze, w: cell.w * squeeze };
  }
  // Booth cells along the hall walls (rows ア, あ, め and a) come in the wrong order in map_areas.json: they jump from one
  // corner to the opposite one, while the catalog's own marks (row.px, what Plan shows) walk around the hall. For a row
  // where the two disagree, build each slot around its mark: as long as the way to its neighbors allows, 30 at most.
  function wallCells(rows, area) {
    const slots = new Map(), wrong = new Set();
    for (const { s: space, px } of rows) {
      const [, letter, number, side] = /^(\D+)(\d+)(ab|a|b)$/.exec(space) || [];
      const cell = area?.cells?.[space];
      if (!letter || !cell || !px) continue;
      const [x, y, w, h] = cell;
      if (Math.abs(px[0] - x - w / 2) > w / 2 + 12 || Math.abs(px[1] - y - h / 2) > h / 2 + 12) wrong.add(letter);
      const key = letter + number;
      if (!slots.has(key)) slots.set(key, { letter, number: +number, booths: [], x0: x, y0: y, x1: x + w, y1: y + h });
      const slot = slots.get(key);
      slot.booths.push({ space, side, px });
      slot.x0 = Math.min(slot.x0, x); slot.y0 = Math.min(slot.y0, y);
      slot.x1 = Math.max(slot.x1, x + w); slot.y1 = Math.max(slot.y1, y + h);
    }
    const cells = new Map(), walls = [...slots.values()].filter(slot => wrong.has(slot.letter));
    for (const slot of walls) {
      slot.at = [0, 1].map(axis => slot.booths.reduce((sum, { px }) => sum + px[axis], 0) / slot.booths.length);
      slot.axis = slot.x1 - slot.x0 >= slot.y1 - slot.y0 ? 0 : 1; // the direction of the wall
      slot.deep = slot.axis ? slot.x1 - slot.x0 : slot.y1 - slot.y0;
    }
    for (const slot of walls) {
      const { axis, at, deep } = slot;
      const beside = walls.filter(other => other !== slot && other.axis === axis && Math.abs(other.at[1 - axis] - at[1 - axis]) < 12)
        .map(other => ({ gap: other.at[axis] - at[axis], step: other.number - slot.number })).filter(({ gap }) => gap)
        .sort((a, b) => Math.abs(a.gap) - Math.abs(b.gap));
      const half = Math.min(15, Math.abs(beside[0]?.gap ?? 30) / 2);
      const put = (from, length) => axis ? [at[0] - deep / 2, from, deep, length] : [from, at[1] - deep / 2, length, deep];
      const start = at[axis] - half;
      if (slot.booths.length !== 2) {
        for (const { space } of slot.booths) cells.set(space, put(start, 2 * half));
        continue;
      }
      // Two circles share the slot: "b" is on the side of its mark, or of the higher numbers when the marks are the same.
      const b = slot.booths.find(({ side }) => side === 'b') || slot.booths[1], a = slot.booths.find(booth => booth !== b);
      const onward = b.px[axis] - a.px[axis] || (beside[0] ? beside[0].gap * beside[0].step : 1);
      cells.set(b.space, put(onward > 0 ? start + half : start, half));
      cells.set(a.space, put(onward > 0 ? start : start + half, half));
    }
    return cells;
  }
  function applyHall(id, geometry, area, rows) {
    const key = id.split('-')[1];
    const hallInfo = firstFloor.find(item => item.key === key);
    const svg = new DOMParser().parseFromString(geometry.svg, 'image/svg+xml');
    const [x, y, w, h] = svg.documentElement.getAttribute('viewBox').trim().split(/\s+/).map(Number);
    const [left, top, venueWidth, venueDepth] = hallInfo.rect;
    function place(px, py, zone) {
      if (key === 'e123') {
        // The catalog's two wide aisles (plan x 490 and 1010) are where the halls meet. Pin them to the surveyed walls,
        // or the East 1 / East 2 wall line runs through row ス.
        const plan = [0, 490, 1010, 1480], venue = [232.5, 326.3, 422.5, 516];
        const part = px - x < plan[1] ? 0 : px - x < plan[2] ? 1 : 2;
        const along = (px - x - plan[part]) / (plan[part + 1] - plan[part]);
        return [venue[part] + along * (venue[part + 1] - venue[part]), 346.5 + ((py - y - 10) / (h - 20)) * 108.0];
      }
      if (key === 's12') {
        return [796.0 + ((py - y) / h) * 65.0, 47.0 + (1 - (px - x) / w) * 148.5];
      }
      if (key === 'e7') {
        return [158.0 - (px - x) * 0.205, 622.0 - (py - y) * 0.145];
      }
      if (key === 'w12') {
        const z = zone || ((py - y) < 389.6 ? 'top' : 'bot');
        const sx = px - x, sy = py - y;
        const gy = z === 'top'
          ? 256.5 + Math.max(0, Math.min(1, (sy - 10) / 379.6)) * 53.0
          : 314.0 + Math.max(0, Math.min(1, (sy - 389.6) / 380.4)) * 88.5;
        if (sx < 500) return [682.5 + sx * 0.178, gy];
        return [870.0 - (990 - sx) * 0.145, gy];
      }
      let u = (px - x) / w, v = (py - y) / h;
      if (hallInfo.turn === 1) [u, v] = [v, 1 - u];
      else if (hallInfo.turn === 2) [u, v] = [1 - u, 1 - v];
      return [left + u * venueWidth, top + v * venueDepth];
    }
    function projectCell(cell) {
      const zone = key === 'w12' ? ((cell.y + cell.h / 2 - y) < 389.6 ? 'top' : 'bot') : null;
      const a = place(cell.x, cell.y, zone), b = place(cell.x + cell.w, cell.y + cell.h, zone);
      const center = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      return { ...cell, center, point: isoWorld(center, tableTop + 0.06), w: Math.max(0.4, Math.abs(b[0] - a[0])), h: Math.max(0.4, Math.abs(b[1] - a[1])) };
    }
    if (houseTables) {
      booths.remove(houseTables);
      houseTables.geometry.dispose();
      houseTables.material.dispose();
    }
    const builder = isoMeshBuilder(), shadows = isoShadowBuilder(0.23);
    for (const element of svg.querySelectorAll('rect[fill="#cfe3f7"], rect[fill="#d9dee8"]')) {
      const [tx, ty, tw, th] = ['x', 'y', 'width', 'height'].map(name => +element.getAttribute(name));
      if (key === 'e7' && eastRowAStrips.has([tx, ty, tw, th].join(','))) continue;
      const { center: [cx, cy], w: cw, h: ch } = projectCell(alignWestFront({ x: tx, y: ty, w: tw, h: th }, x, y, w, h, key));
      builder.prism(rectangle([cx - cw / 2, cy - ch / 2, cw, ch]), 0.19, tableTop - 0.1, '#a9bdd6', '#7f95b8');
      shadows.cast(rectangle([cx - cw / 2, cy - ch / 2, cw, ch]), tableTop, 1.5);
    }
    houseTables = builder.mesh();
    houseTables.add(shadows.mesh(0.42));
    booths.add(houseTables);
    aisles = [...svg.querySelectorAll('.isle-label')].map(element => ({
      text: element.textContent.trim(),
      point: isoWorld(place(+element.getAttribute('x'), +element.getAttribute('y')), 0.38),
    })).filter(({ text }) => key !== 'e7' || text !== 'A');
    if (key === 'e7') {
      for (const [u, v] of [[0.37, 0.028], [0.043, 0.67], [0.84, 0.66]]) {
        aisles.push({ text: 'A', point: isoWorld(place(x + u * w, y + v * h), 0.38) });
      }
    }
    // The catalog can list two circles for one slot with overlapping cells: "a01ab" with "a01b", or "a54a" and "a54b"
    // both as the whole slot. Give each its half, on the side where Plan marks it, so both can be seen and picked.
    const spaces = new Map(rows.map(row => [row.s, row.px]));
    function slotCell(space, [cx, cy, cw, ch]) {
      const [, slot, side] = /^(.*\d)(ab|a|b)$/.exec(space) || [];
      if (!slot) return [cx, cy, cw, ch];
      const other = side === 'b' ? [slot + 'a', slot + 'ab'].find(s => spaces.has(s)) : spaces.has(slot + 'b') && slot + 'b';
      const twin = other && area?.cells?.[other];
      if (!twin) return [cx, cy, cw, ch];
      if (twin.join() === [cx, cy, cw, ch].join()) {
        // On some walls "b" is the left one, so go by the marks and not by the letters.
        const mark = spaces.get(space), twinMark = spaces.get(other);
        const [dx, dy] = mark && twinMark ? [mark[0] - twinMark[0], mark[1] - twinMark[1]] : [side === 'b' ? 1 : -1, 0];
        if (Math.abs(dy) > Math.abs(dx)) return [cx, dy > 0 ? cy + ch / 2 : cy, cw, ch / 2];
        return [(dx || (side === 'b' ? 1 : -1)) > 0 ? cx + cw / 2 : cx, cy, cw / 2, ch];
      }
      if (side !== 'ab') return [cx, cy, cw, ch];
      if (twin[0] > cx) return [cx, cy, twin[0] - cx, ch];
      return twin[1] > cy ? [cx, cy, cw, twin[1] - cy] : [cx, cy, cw, ch];
    }
    // East 7's row A already has cells of its own (eastRowACell).
    const onWalls = key === 'e7' ? new Map() : wallCells(rows, area);
    cells = rows.flatMap(row => {
      if (!row.px && !area?.cells?.[row.s]) return [];
      const [cx, cy, cw, ch] = onWalls.has(row.s) ? onWalls.get(row.s) : area?.cells?.[row.s] ? slotCell(row.s, area.cells[row.s]) : [row.px[0] - 3, row.px[1] - 2, 6, 4];
      const base = { x: cx, y: cy, w: cw, h: ch, s: row.s, key: row.key, preview: row.all.cutPreview };
      return projectCell(alignWestFront(base, x, y, w, h, key));
    });
    cellBySpace = new Map(cells.map(cell => [cell.s, cell]));
    if (boothMesh) {
      booths.remove(boothMesh);
      boothMesh.dispose();
    }
    boothMesh = new T.InstancedMesh(cube, boothMaterial, cells.length);
    cells.forEach((cell, i) => boothMesh.setMatrixAt(i, boothTransform(cell, tableTop - tableFoot, (tableTop + tableFoot) / 2)));
    boothMesh.instanceMatrix.needsUpdate = true;
    booths.add(boothMesh);
    hall = id;
  }
  function setData(id, geometry, area, all, visible, options) {
    if (hall !== id) applyHall(id, geometry, area, all);
    requestedHall = id;
    matching = new Set(visible.map(row => row.s));
    style = options;
    filtered = options.filtered;
    selected = options.selected;
    const grouped = new Map();
    cells.forEach((cell, i) => {
      const shown = matching.has(cell.s);
      cell.favorite = options.favorite(cell.key);
      cell.visited = options.visited(cell.key);
      cell.tag = options.tag(cell.key);
      const paint = options.color(cell.s) || '#628ea7';
      tint.set(filtered && !shown ? '#aebcc6' : paint);
      boothMesh.setColorAt(i, tint);
      const genre = shown && options.genre(cell.s);
      if (genre) {
        if (!grouped.has(genre.id)) grouped.set(genre.id, { genre, points: [] });
        grouped.get(genre.id).points.push(cell.point);
      }
    });
    if (boothMesh.instanceColor) boothMesh.instanceColor.needsUpdate = true;
    genreLabels = [...grouped.values()].sort((a, b) => b.points.length - a.points.length).map(({ genre, points }) => {
      const center = new T.Vector3();
      for (const point of points) center.add(point);
      center.divideScalar(points.length);
      const point = points.reduce((closest, p) => p.distanceToSquared(center) < closest.distanceToSquared(center) ? p : closest);
      return { point, text: options.english ? genre.en || genre.ja : genre.ja || genre.en };
    });
    artStamp = '';
    updateSelection();
    schedule();
  }
  function select(space, focus) {
    const cell = cellBySpace.get(space);
    if (cell && focus) {
      const key = hall.split('-')[1];
      changeWing(key, true);
      if (syncViewport()) {
        autoFit = false;
        scale = Math.max(scale, 7.2);
        measureClear();
        target.copy(cell.point);
        moveTarget(0, -height * 0.11 / scale);
        updateCamera();
      }
    }
    selected = space;
    updateSelection();
    artStamp = '';
    schedule();
    return cell ? { sx: screen(cell.point)[0], w: width } : null;
  }

  function texture(file) {
    let entry = textureCache.get(file);
    if (entry) {
      textureCache.delete(file);
    } else {
      entry = { texture: null, readyAt: 0 };
      textureLoader.load(file, image => {
        if (textureCache.get(file) !== entry) {
          image.dispose();
          return;
        }
        image.colorSpace = T.SRGBColorSpace;
        image.minFilter = T.LinearFilter;
        image.magFilter = T.LinearFilter;
        image.generateMipmaps = false;
        entry.texture = image;
        entry.readyAt = performance.now();
        artStamp = '';
        schedule();
      }, undefined, () => {
        if (textureCache.get(file) === entry) textureCache.delete(file);
      });
    }
    textureCache.set(file, entry);
    return entry;
  }
  function updateArtwork(now) {
    const canShow = !!style.cut && scale >= 1.3;
    const tier = canShow ? scale >= 16 ? 'full' : scale >= 7 ? 'close' : 'overview' : 'off';
    const detailed = tier === 'close' || tier === 'full';
    const full = tier === 'full';
    let nearby = [];
    if (detailed) {
      const pad = Math.min(260, Math.max(30, scale * 2.2));
      nearby = cells.filter(cell => {
        if (!matching.has(cell.s)) return false;
        if (cell.s === selected) return true;
        const [x, y] = screen(cell.point);
        return x > -pad && x < width + pad && y > -pad && y < height + pad;
      });
    }
    const stamp = hall + ':' + tier + ':' + selected + ':' + nearby.map(cell => cell.s).join(',');
    if (stamp === artStamp) return;
    artStamp = stamp;
    dispose(artwork);
    if (!canShow) return;
    const byFile = new Map();
    const visible = detailed ? nearby : cells.filter(cell => matching.has(cell.s));
    for (const cell of visible) {
      const overview = style.overview;
      const wantHi = full || (detailed && cell.s === selected);
      const sprite = detailed || !overview ? style.cut(cell.s, wantHi) : null;
      const tile = sprite && texture(sprite.file);
      const needsFallback = !tile?.texture || (!reducedMotion.matches && now - tile.readyAt < 220);
      if (needsFallback) {
        const medium = wantHi ? style.cut(cell.s, false) : null;
        const cachedMedium = medium && medium.file !== sprite?.file ? textureCache.get(medium.file) : null;
        if (cachedMedium?.texture) {
          appendArt(cell, medium, cachedMedium, false);
        } else if (overview && cell.preview != null) {
          const { file, cols, rows } = overview, preview = texture(file);
          if (preview.texture) appendArt(cell, { file, cols, rows, col: cell.preview % cols, row: Math.floor(cell.preview / cols) }, preview, false);
        }
      }
      if (tile?.texture) appendArt(cell, sprite, tile, true);
    }
    function appendArt(cell, graphic, { texture: image, readyAt }, detail) {
      if (!byFile.has(graphic.file)) byFile.set(graphic.file, { image, readyAt: detail ? readyAt : -Infinity, vertices: [], texCoords: [] });
      const { vertices, texCoords } = byFile.get(graphic.file);
      const y = tableTop + (cell.s === selected ? 0.13 : 0.02) + (detail ? 0.015 : 0);
      const [x, z] = cell.center;
      const ratio = (image.image.width / graphic.cols) / (image.image.height / graphic.rows);
      const left = (graphic.col + 0.025) / graphic.cols, rightUV = (graphic.col + 0.975) / graphic.cols;
      const top = 1 - (graphic.row + 0.025) / graphic.rows, bottom = 1 - (graphic.row + 0.975) / graphic.rows;
      let pBL, pBR, pTR, pTL;
      if (cell.w > cell.h) {
        let halfH = cell.w * 0.48, halfW = cell.h * 0.48;
        if (halfW / halfH > ratio) halfW = halfH * ratio;
        else halfH = halfW / ratio;
        pBL = isoWorld([x + halfH, z + halfW], y);
        pBR = isoWorld([x + halfH, z - halfW], y);
        pTR = isoWorld([x - halfH, z - halfW], y);
        pTL = isoWorld([x - halfH, z + halfW], y);
      } else {
        let halfW = cell.w * 0.48, halfH = cell.h * 0.48;
        if (halfW / halfH > ratio) halfW = halfH * ratio;
        else halfH = halfW / ratio;
        pBL = isoWorld([x - halfW, z + halfH], y);
        pBR = isoWorld([x + halfW, z + halfH], y);
        pTR = isoWorld([x + halfW, z - halfH], y);
        pTL = isoWorld([x - halfW, z - halfH], y);
      }
      vertices.push(pBL.x, pBL.y, pBL.z, pBR.x, pBR.y, pBR.z, pTR.x, pTR.y, pTR.z,
        pBL.x, pBL.y, pBL.z, pTR.x, pTR.y, pTR.z, pTL.x, pTL.y, pTL.z);
      texCoords.push(left, bottom, rightUV, bottom, rightUV, top, left, bottom, rightUV, top, left, top);
    }
    for (const { image, readyAt, vertices, texCoords } of byFile.values()) {
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
      geometry.setAttribute('uv', new T.Float32BufferAttribute(texCoords, 2));
      const mesh = new T.Mesh(geometry, new T.MeshBasicMaterial({ map: image, side: T.DoubleSide }));
      mesh.userData.readyAt = readyAt;
      mesh.userData.flat = true;
      artwork.add(mesh);
    }
    for (const [file, entry] of textureCache) {
      if (textureCache.size <= 64) break;
      if (byFile.has(file) || !entry.texture) continue;
      entry.texture.dispose();
      textureCache.delete(file);
    }
  }

  function setRoute(fromKey, toKey) {
    route = buildIsometricRoutes(fromKey, toKey);
    dispose(routeGroup);
    routeOutside = null;
    routeByFloor = new Map();
    if (route) {
      const outdoors = isoMeshBuilder(), legsByFloor = new Map();
      for (const leg of route.legs) {
        const at = isoHeight[leg.floor] + 0.14;
        if (!legsByFloor.has(leg.floor)) legsByFloor.set(leg.floor, isoMeshBuilder());
        const batch = legsByFloor.get(leg.floor);
        for (const builder of leg.inside ? [batch] : [batch, outdoors]) {
          // Narrower indoors, where the aisles are only a few metres wide.
          const slim = leg.inside && leg.floor === '1F';
          builder.strip(leg.points, slim ? 1.7 : 4.1, at + 0.35, '#805210', 0.25);
          builder.strip(leg.points, slim ? 1.1 : 2.9, at + 0.43, '#ffd24e', 0.14);
        }
      }
      routeOutside = outdoors.mesh();
      routeGroup.add(routeOutside);
      for (const [key, builder] of legsByFloor) {
        const mesh = builder.mesh();
        routeByFloor.set(key, mesh);
        routeGroup.add(mesh);
      }
      setFloor('OUT');
    }
    schedule();
    return route;
  }
  // Call it after the directions are on screen, so the route is fitted beside them.
  function fitRoute(legs = route?.legs) {
    if (legs) fit(legs.flatMap(leg => leg.points.map(point => isoWorld(point, isoHeight[leg.floor] + 0.6))), false, 6);
  }
  function setFloor(next) {
    if (!Object.hasOwn(venueLevels, next) || next === level) return;
    for (const id of pointers.keys()) {
      if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    }
    pointers.clear();
    moved = ignoreClick = false;
    safariScale = null;
    const previous = level;
    level = next;
    wing = null;
    reveal = 0;
    openDirectly = false;
    contextOpacity = new WeakMap();
    chipOpacity.clear();
    selected = '';
    facilityIndex = null;
    hoveredChip = hoveredRoom = hoverPos = null;
    selectedConnection = null;
    facilityConnections = [];
    connectionObstructions.clear();
    overlayHits.length = 0;
    updateSelection();
    onHallView(null);
    onFloor(level);
    onFacility(null);
    if (width && height) {
      target.y += (isoHeight[next] - isoHeight[previous]) * gridPerMetre;
      autoFit = false;
      schedule();
    } else {
      fit();
    }
  }
  function changeWing(key, direct = false) {
    openDirectly = direct;
    if (wing === key) return;
    wing = key;
    reveal = 0;
    onHallView(key);
    schedule();
  }
  function focusHall(key) {
    if (!hallOrder.includes(key)) return;
    setFloor('1F');
    focusFacility(null, false);
    changeWing(key, true);
    fit();
    onHall(key);
  }
  function focusFacility(index, panView = true) {
    const entry = venueLevels[level].facilities[index];
    if (index !== null && !entry) return;
    const connections = world.connections.byFacility.get(entry);
    if (connections?.length) {
      focusConnection(connections[0], panView, entry, connections);
      return;
    }
    selectedConnection = null;
    facilityConnections = [];
    connectionObstructions.clear();
    facilityIndex = index;
    if (entry && panView && syncViewport()) {
      autoFit = false;
      const [, x, y, , links] = entry;
      const elevation = level === 'OUT' && links?.length === 1 && links[0] === '2F' ? 7 : isoHeight[level];
      // Show the details first: they cover part of the map, and the place must end up beside them.
      onFacility(entry, index);
      measureClear();
      const [, , home] = frameBounds(frameForLevel());
      scale = Math.max(home * 1.45, Math.min(scale, home * 3.0));
      lookAt(isoWorld([x, y], elevation));
    } else onFacility(entry || null, index);
    schedule();
  }
  function focusConnection(model, panView, entry, choices = [model]) {
    selectedConnection = model;
    facilityConnections = choices;
    const [x, y] = model.stops.get(level) || model.stops.values().next().value;
    const facility = entry || model.entries.get(level);
    connectionObstructions.clear();
    if (level === '1F') {
      // Reveal the connection through any hall that sits between its landing and the locked camera.
      const ray = new T.Raycaster();
      const point = isoWorld([x, y], 1.2);
      ray.set(point.clone().addScaledVector(angle, 2600), angle.clone().negate());
      ray.far = 2599.9;
      for (const hit of ray.intersectObjects([...wingShells.values(), world.closedRoof], false)) {
        connectionObstructions.add(hit.object);
      }
    }
    const index = venueLevels[level].facilities.indexOf(facility);
    facilityIndex = index >= 0 ? index : null;
    const links = [...new Set(choices.flatMap(choice => [...choice.stops.keys()]))].filter(floor => floor !== level)
      .sort((a, b) => isoHeight[a] - isoHeight[b]);
    onFacility([model.kind, x, y, facility?.[3] || model.title, links.length ? links : undefined], facilityIndex);
    if (panView && syncViewport()) {
      autoFit = false;
      measureClear();
      scale = Math.max(scale, 3.0);
      lookAt(isoWorld([x, y], isoHeight[level] + (model.kind === 'elevator' ? 1.5 : 0.8)));
    }
    schedule();
  }
  function followFacilityFloor(next) {
    const model = facilityConnections.find(choice => choice.stops.has(next));
    setFloor(next);
    if (model) focusConnection(model, false);
  }
  function resetView() {
    focusFacility(null, false);
    if (wing) changeWing(null);
    fit();
  }
  function pointInRing([x, y], poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  function polyArea(poly) {
    let a = 0;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      a += poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1];
    }
    return Math.abs(a / 2);
  }
  function roomUnderPointer(x, y) {
    if (level === 'OUT' || (wing && scale > 3.5)) return null;
    updateCamera();
    raycaster.setFromCamera(ndc.set(x / width * 2 - 1, 1 - y / height * 2), camera);
    const planeY = isoHeight[level] * gridPerMetre;
    if (Math.abs(raycaster.ray.direction.y) < 1e-4) return null;
    const t = (planeY - raycaster.ray.origin.y) / raycaster.ray.direction.y;
    if (t <= 0) return null;
    const wx = raycaster.ray.origin.x + raycaster.ray.direction.x * t;
    const wz = raycaster.ray.origin.z + raycaster.ray.direction.z * t;
    return venueLevels[level].rooms
      .filter(r => r.label && pointInRing([wx, wz], r.points))
      .sort((a, b) => polyArea(a.points) - polyArea(b.points))[0] || null;
  }
  function tap(x, y) {
    const facility = overlayHits.find(({ hit: [a, b, w, h] }) => x >= a && x <= a + w && y >= b && y <= b + h);
    if (facility) {
      const models = world.connections.byFacility.get(facility.entry);
      if (models?.length) {
        const dests = [...new Set(models.flatMap(m => [...m.stops.keys()]))].filter(f => f !== level);
        if (dests.length === 1) {
          const dest = dests[0];
          const targetModel = models.find(m => m.stops.has(dest));
          setFloor(dest);
          if (targetModel) focusConnection(targetModel, false);
          return;
        }
      }
      focusFacility(facility.index, false);
      return;
    }
    const nearest = intersections(x, y, true)[0];
    let connection = nearest?.object.userData.connection;
    if (!connection && nearest?.object !== boothMesh && !nearest?.object.userData.venueHall) {
      for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) {
        connection = intersections(x + dx, y + dy, true)[0]?.object.userData.connection;
        if (connection) break;
      }
    }
    if (connection) {
      const dests = [...connection.stops.keys()].filter(f => f !== level);
      const dest = level === 'OUT' && dests.includes('2F') ? '2F' : dests.length === 1 ? dests[0] : null;
      if (dest) {
        setFloor(dest);
        focusConnection(connection, false);
        return;
      }
      focusConnection(connection, false);
      return;
    }
    if (nearest?.object === boothMesh) {
      const cell = cells[nearest.instanceId];
      if (!filtered || matching.has(cell.s)) onPick(cell.s, hall);
      return;
    }
    if (nearest?.object.userData.venueHall) {
      focusHall(nearest.object.userData.venueHall);
      return;
    }
    const room = roomUnderPointer(x, y);
    if (room) {
      const [cx, cy] = isoCenter(room.points);
      const links = [...new Set(venueLevels[level].facilities
        .filter(([k, fx, fy]) => wayfindingCategories.move.has(k) && Math.hypot(fx - cx, fy - cy) < 85)
        .flatMap(([, , , , fl]) => fl || []))].filter(f => f !== level && Object.hasOwn(isoHeight, f))
        .sort((a, b) => isoHeight[a] - isoHeight[b]);
      selectedConnection = null;
      facilityConnections = [];
      facilityIndex = null;
      onFacility(['room', cx, cy, room.label, links.length ? links : undefined], null);
      schedule();
      return;
    }
    if (facilityIndex !== null || selectedConnection) focusFacility(null, false);
    else if (selected) onPick('', hall);
  }

  function local(event) {
    const box = canvas.getBoundingClientRect();
    return [event.clientX - box.left, event.clientY - box.top];
  }
  function gesture() {
    const [[ax, ay], [bx, by]] = pointers.values();
    return [(ax + bx) / 2, (ay + by) / 2, Math.hypot(ax - bx, ay - by)];
  }
  let start, pinchRaf = 0, pinchQueue = null;
  function flushPinchQueue() {
    if (pinchRaf) { cancelAnimationFrame(pinchRaf); pinchRaf = 0; }
    if (pinchQueue) {
      const { dx, dy, factor, x, y } = pinchQueue;
      pinchQueue = null;
      if (dx || dy) pan(dx, dy);
      if (factor > 0 && factor !== 1) zoomBy(factor, x, y);
    }
  }
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    canvas.classList.add('by-pointer');
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(event.pointerId);
    const point = local(event);
    if (!pointers.size) {
      start = point;
      moved = ignoreClick = false;
    } else {
      ignoreClick = true;
    }
    pointers.set(event.pointerId, point);
  });
  canvas.addEventListener('pointermove', event => {
    const point = local(event);
    const previous = pointers.get(event.pointerId);
    if (!previous) {
      if (event.pointerType !== 'touch' && !pointers.size) {
        const chipHit = overlayHits.find(({ hit: [a, b, w, h] }) => point[0] >= a && point[0] <= a + w && point[1] >= b && point[1] <= b + h) || null;
        const roomHit = chipHit ? null : roomUnderPointer(...point);
        const changed = chipHit?.index !== hoveredChip?.index || roomHit !== hoveredRoom;
        hoveredChip = chipHit;
        hoveredRoom = roomHit;
        hoverPos = chipHit || roomHit ? point : null;
        canvas.style.cursor = chipHit || roomHit ? 'pointer' : 'grab';
        if (changed || hoverPos) schedule();
      }
      return;
    }
    if (pointers.size === 2) {
      const [x, y, distance] = gesture();
      pointers.set(event.pointerId, point);
      const [nextX, nextY, nextDistance] = gesture();
      const dx = nextX - x, dy = nextY - y;
      const factor = distance > 1 ? nextDistance / distance : 1;
      pinchQueue = pinchQueue
        ? { dx: pinchQueue.dx + dx, dy: pinchQueue.dy + dy, factor: pinchQueue.factor * factor, x: nextX, y: nextY }
        : { dx, dy, factor, x: nextX, y: nextY };
      if (!pinchRaf) pinchRaf = requestAnimationFrame(flushPinchQueue);
    } else {
      pointers.set(event.pointerId, point);
      if (pointers.size !== 1) return;
      if (!moved && Math.hypot(point[0] - start[0], point[1] - start[1]) < 4) return;
      pan(point[0] - previous[0], point[1] - previous[1]);
      moved = true;
    }
  });
  canvas.addEventListener('pointerup', event => {
    flushPinchQueue();
    if (!pointers.delete(event.pointerId)) return;
    if (!moved && !ignoreClick) tap(...local(event));
  });
  for (const type of ['pointercancel', 'lostpointercapture', 'pointerleave']) {
    canvas.addEventListener(type, event => {
      if (type === 'pointerleave') {
        if (hoveredChip || hoveredRoom) {
          hoveredChip = hoveredRoom = hoverPos = null;
          canvas.style.cursor = 'grab';
          schedule();
        }
        return;
      }
      flushPinchQueue();
      pointers.delete(event.pointerId);
    });
  }
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height : 1);
    zoomBy(Math.exp(-Math.max(-245, Math.min(245, delta)) * (event.ctrlKey ? 0.008 : 0.0023)), ...local(event));
  }, { passive: false });
  canvas.addEventListener('dblclick', event => zoomBy(1.6, ...local(event)));
  canvas.addEventListener('gesturestart', event => {
    event.preventDefault();
    safariScale = 1;
  });
  canvas.addEventListener('gesturechange', event => {
    event.preventDefault();
    if (safariScale === null) return;
    if (pointers.size < 2) zoomBy(event.scale / safariScale, ...local(event));
    safariScale = event.scale;
  });
  canvas.addEventListener('gestureend', event => {
    event.preventDefault();
    safariScale = null;
  });
  canvas.addEventListener('keydown', event => {
    canvas.classList.remove('by-pointer');
    const arrows = { ArrowLeft: [55, 0], ArrowRight: [-55, 0], ArrowUp: [0, 55], ArrowDown: [0, -55] };
    if (arrows[event.key]) pan(...arrows[event.key]);
    else if (['+', '=', '-'].includes(event.key)) zoomBy(event.key === '-' ? 1 / 1.5 : 1.5);
    else if (event.key === 'Home') resetView();
    else if (/^[1-4]$/.test(event.key)) focusHall(hallOrder[Number(event.key) - 1]);
    else return;
    event.preventDefault();
  });
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    if (frame) { cancelAnimationFrame(frame); frame = 0; }
  });
  canvas.addEventListener('webglcontextrestored', () => {
    if (boothMesh) {
      boothMesh.instanceMatrix.needsUpdate = true;
      if (boothMesh.instanceColor) boothMesh.instanceColor.needsUpdate = true;
    }
    for (const entry of textureCache.values()) {
      if (entry.texture) entry.texture.needsUpdate = true;
    }
    artStamp = '';
    schedule();
  });
  new ResizeObserver(schedule).observe(canvas);
  reducedMotion.addEventListener('change', schedule);
  schedule();
  return {
    // For tests: where each booth of the open hall is drawn, on the venue grid.
    boothCenters: () => cells.map(({ s: space, center, w, h }) => ({ space, center, w, h })),
    setData, setFloor, setRoute, fitRoute: () => fitRoute(), focusFacility, focusHall, select, zoomBy,
    followFacilityFloor,
    setHighlightCategory(cat) {
      highlightCategory = cat && wayfindingCategories[cat] ? cat : '';
      schedule();
      return highlightCategory ? venueLevels[level].facilities.filter(([k]) => wayfindingCategories[highlightCategory].has(k)).length : 0;
    },
    getCategoryFloors(cat) {
      const set = wayfindingCategories[cat];
      if (!set) return [];
      return [...venueFloorOrder, 'OUT'].filter(f => venueLevels[f].facilities.some(([k]) => set.has(k)));
    },
    expectHall(id) {
      if (requestedHall === id) return;
      requestedHall = id;
      schedule();
    },
    zoomReset: resetView,
    // On a phone the booth sheet comes up over the lower half: slide the map so the chosen booth stays above it.
    keepSelectedAbove(y) {
      const cell = cellBySpace.get(selected);
      if (!cell || !syncViewport()) return;
      updateCamera();
      const hidden = screen(cell.point)[1] - (y - 40);
      if (hidden > 0) pan(0, -hidden);
    },
    focusFacilityOnFloor(floor, index) {
      setFloor(floor);
      focusFacility(index);
    },
    focusRouteStep(index) {
      const leg = route?.legs[index];
      if (!leg) return;
      setFloor(leg.inside ? leg.floor : 'OUT');
      if (leg.inside && leg.floor === '1F') {
        const key = Object.entries(venueRoutes.to).find(([, route]) => route.legs?.includes(leg))?.[0];
        if (hallOrder.includes(key)) {
          changeWing(key, true);
          onHall(key);
        }
      }
      fitRoute([leg]);
      openDirectly = !!wing;
    },
    show: schedule,
  };
}
