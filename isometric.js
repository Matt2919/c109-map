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
    rect: [235, 364, 280, 96],
    color: '#287e87',
    entries: [
      [0.16, 1, 'E3'],
      [0.5, 1, 'E2'],
      [0.84, 1, 'E1'],
    ],
  },
  { key: 'e456', name: 'East 4–6', rect: [188, 505, 282, 94], color: '#39678c', closed: true, note: 'Closed at C109 (renovation)' },
  {
    key: 'e7',
    name: 'East 7',
    rect: [12, 474, 151, 147],
    color: '#568653',
    turn: 2,
    outline: east7Outline,
    service: [[0, 0.365, 0.019, 0.055]],
    entries: [[0.88, 0.46, 'E7']],
  },
  {
    key: 'e8',
    name: 'East 8',
    rect: [78, 385, 126, 72],
    color: '#4a647c',
    closed: true,
    note: 'C109 cosplay area',
    outline: [
      [0.43, 0],
      [1, 0],
      [0.8, 1],
      [0, 1],
    ],
  },
  {
    key: 'w12',
    name: 'West 1–2',
    rect: [655, 261, 207, 159],
    color: '#9a7849',
    outline: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0.615, 1],
      [0.615, 0.494],
      [0.26, 0.494],
      [0.26, 1],
      [0, 1],
    ],
    atrium: [
      [0.26, 0.494],
      [0.615, 0.494],
      [0.615, 1],
      [0.26, 1],
    ],
    entries: [
      [0.33, 0.49, 'W1'],
      [0.57, 0.49, 'W2'],
    ],
  },
  {
    key: 's12',
    name: 'South 1–2',
    rect: [782, 60, 74, 145],
    color: '#7559a3',
    turn: 1,
    entries: [
      [0.21, 1, 'S1'],
      [0.72, 1, 'S2'],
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
    [506, 474],
    [551, 472],
    [587, 452],
    [622, 418],
    [647, 380],
    [654, 340],
    [682, 344],
    [675, 397],
    [660, 437],
    [623, 471],
    [571, 513],
    [535, 514],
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

// The camera uses projected venue coordinates. Booth interactions invert the active hall placement.
function createIsometricMap(canvas, onPick, onHall, onFloor, onFacility, onHallView) {
  const ctx = canvas.getContext('2d');
  const xSlope = 0.24,
    ySlope = 0.49,
    yOffset = -0.83;
  const projectVenue = (x, y) => [x + yOffset * y, xSlope * x + ySlope * y];
  const projectFloor = ([x, y]) => projectVenue(x * 5, y * 5);
  function locateWing(wing, [u, v]) {
    const [x, y, w, h] = wing.rect;
    if (wing.turn === 1) [u, v] = [v, 1 - u];
    if (wing.turn === 2) [u, v] = [1 - u, 1 - v];
    return [x + u * w, y + v * h];
  }
  const boundsOf = (points) =>
    [0, 1].map((i) => [Math.min(...points.map((p) => p[i])), Math.max(...points.map((p) => p[i]))]);
  const roofs = firstFloor.map((wing) => {
    const points = (wing.outline || unitRectangle).map((p) => projectFloor(locateWing(wing, p)));
    return {
      ...wing,
      points,
      bounds: boundsOf(points),
      atriumFloor: wing.atrium?.map((p) => projectFloor(locateWing(wing, p))),
      labelAt: projectFloor(locateWing(wing, [0.5, wing.atrium ? 0.27 : 0.48])),
    };
  });
  const connectors = floorConnections.map((shape) => shape.map(projectFloor));
  const roofPoints = roofs.flatMap((roof) => roof.points);
  const floors = Object.fromEntries(Object.entries(venueLevels).map(([level, { rooms, facilities, view }]) => {
    const surfaces = rooms.map(({ points, ...room }) => ({ ...room, points: points.map(projectFloor) }));
    const context = level === '1F' ? [...roofPoints, ...connectors.flat()] : level === '2F' ? roofPoints : [];
    // a level can fix its home view (and so its zoom fades) to a box smaller than everything drawn on it
    const bounds = view ? boundsOf(rectangle(view).map(projectFloor)) : boundsOf([...context, ...surfaces.flatMap((room) => room.points)]);
    const markers = facilities.map(([type, x, y], index) => ({ type, index, point: projectFloor([x, y]) }));
    const deck = surfaces.map(room => room.points);
    if (level === '1F') deck.push(...connectors, ...roofs.map(roof => roof.points));
    return [level, { surfaces, bounds, markers, deck }];
  }));
  const venueBounds = floors['1F'].bounds;
  let level = '1F', facilityIndex = null;
  const markerHits = [];
  let placement,
    inversePlacement,
    hallUnit = 1;
  const project = (x, y) => {
    const venue = placement.transformPoint({ x, y });
    return projectVenue(venue.x, venue.y);
  };
  let hall,
    activeWing = null,
    focusedWing = null,
    cells = [],
    bySpace = new Map(),
    labels = [],
    facilities = [],
    tables,
    tableFaces,
    boothFaces,
    tops,
    genreLabels = [],
    colorPaths = new Map(),
    visited = [];
  let matches = new Set(),
    favorites = [],
    selected = '',
    filtered = false;
  let bounds,
    center = [0, 0],
    scale = 2,
    width = 0,
    height = 0,
    frame = 0,
    frameDeadline = 0;
  const pins = [];
  let stackInfo = new Map(),
    transportLinks = [];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let movement = null,
    travelDeadline = 0,
    approaching = null,
    stagedHall = null;
  let opacity = 0, fadeAt = 0, zoomGoal = null, zoomAt = 0;
  const travelTime = 280,
    revealTime = 180;
  const cutZoom = 5;
  const cutImages = new Map();
  let tableCuts = [],
    inflight = 0;
  let noFlyUntil = 0;
  let hallLayer = null,
    overviewLayer = null,
    overviewImage = null,
    overview = null,
    overviewJob = null;
  const overviewImages = new Map();

  function point(cell) {
    return project(cell.x + cell.w / 2, cell.y + cell.h / 2);
  }
  function screen(p) {
    return [(p[0] - center[0]) * scale + width / 2, (p[1] - center[1]) * scale + height / 2];
  }
  function schedule() {
    if (frame || frameDeadline) return;
    const draw = () => {
      cancelAnimationFrame(frame);
      clearTimeout(frameDeadline);
      frame = frameDeadline = 0;
      paint(performance.now());
    };
    frame = requestAnimationFrame(draw);
    // A delayed canvas frame must not strand a hall after its catalog loads.
    frameDeadline = setTimeout(draw, 48);
  }
  function applyStagedHall() {
    if (!stagedHall) return;
    const ready = stagedHall;
    stagedHall = null;
    applyHall(...ready);
  }
  function stopTravel() {
    clearTimeout(travelDeadline);
    travelDeadline = 0;
    movement = null;
    zoomGoal = null;
  }
  function finishTravel() {
    if (!movement) return;
    center = movement.to;
    scale = movement.targetScale;
    stopTravel();
    applyStagedHall();
    schedule();
  }
  function paint(now) {
    if ((!hall && level === '1F') || !canvas.clientWidth || !canvas.clientHeight || canvas.hidden) return;
    measureViewport();
    if (!movement) applyStagedHall();
    if (zoomGoal) {
      // Wheel and button zoom ease toward their goal about the pointer, so a notch is a glide rather than a jump.
      const gap = now - zoomAt;
      const k = reducedMotion.matches ? 1 : 1 - Math.exp(-(gap > 100 ? 16 : gap) / 85);
      const ratio = zoomGoal.scale / scale;
      const done = Math.abs(Math.log(ratio)) < 0.003;
      applyZoom(done ? zoomGoal.scale : scale * Math.pow(ratio, k), zoomGoal.x, zoomGoal.y);
      if (zoomGoal.closing && focusedWing && scale < revealRange(focusedWing)[0] * 0.5) closeHall();
      if (done) zoomGoal = null;
      else schedule();
    }
    zoomAt = now;
    if (movement) {
      const progress = Math.max(0, Math.min(1, (now - movement.start) / travelTime));
      const ease = progress * progress * (3 - 2 * progress);
      center = movement.from.map((value, i) => value + (movement.to[i] - value) * ease);
      scale = movement.scale * Math.pow(movement.targetScale / movement.scale, ease);
      if (progress < 1) schedule();
      else finishTravel();
    }
    const targetOpacity = level === '1F' && focusedWing === activeWing ? revealAmount(activeWing) : 0;
    updateOpacity(now, targetOpacity, level === '1F' && focusedWing === activeWing);
    const d =Math.min(devicePixelRatio || 1, 3, Math.sqrt(12_000_000 / (width * height)));
    if (canvas.width !== Math.round(width * d) || canvas.height !== Math.round(height * d)) {
      canvas.width = Math.round(width * d);
      canvas.height = Math.round(height * d);
    }
    ctx.setTransform(d, 0, 0, d, 0, 0);
    const floor = ctx.createLinearGradient(0, 0, width, height);
    floor.addColorStop(0, '#3049d6');
    floor.addColorStop(1, '#2839b2');
    ctx.fillStyle = floor;
    ctx.fillRect(0, 0, width, height);
    const [ox, oy] = screen([0, 0]);
    ctx.save();
    ctx.translate(ox, oy);
    ctx.transform(scale, xSlope * scale, yOffset * scale, ySlope * scale, 0, 0);
    // Extend the grid to the visible corners even when the camera pans past the hall.
    const corners = [
      [0, 0],
      [width, 0],
      [width, height],
      [0, height],
    ].map(([x, y]) => worldAt(x, y));
    const range = (axis) => [
      Math.min(...corners.map((p) => p[axis])),
      Math.max(...corners.map((p) => p[axis])),
    ];
    const [left, right] = range(0),
      [top, bottom] = range(1);
    const step = Math.max(20, Math.ceil(28 / scale / 20) * 20);
    ctx.beginPath();
    for (let x = Math.floor(left / step) * step; x < right; x += step) {
      ctx.moveTo(x, top);
      ctx.lineTo(x, bottom);
    }
    for (let y = Math.floor(top / step) * step; y < bottom; y += step) {
      ctx.moveTo(left, y);
      ctx.lineTo(right, y);
    }
    ctx.strokeStyle = '#8196ff55';
    ctx.lineWidth = 0.7 / scale;
    ctx.stroke();
    ctx.restore();
    if (level === '1F') {
      drawFloorContext();
      drawSiteContext();
    } else {
      drawSiteContext();
      drawFloorContext();
    }
    if (level === 'OUT') {
      layoutFacilities();
      drawOutdoor();
      drawRoute();
      drawFacilityChips();
      return;
    }
    if (level !== '1F') {
      drawHallShells();
      drawLevelSite();
      drawVenueRooms();
      drawIndoor();
      drawTowerFromFloor();
      drawFacilities();
      drawFloorsAbove();
      drawStackLinks();
      return;
    }
    layoutFacilities();
    drawVenue(opacity);
    drawIndoor();
    if (opacity === 0) {
      pins.length = 0;
      drawRoute();
      drawFacilityChips();
      drawFloorsAbove();
      drawStackLinks();
      return;
    }
    ctx.save();
    ctx.globalAlpha = opacity;
    drawHallFloor();
    ctx.save();
    ctx.beginPath();
    trace(activeWing.points.map(screen));
    ctx.clip();
    drawHallStructures();
    if (scale * d <= hallDensity()) {
      if (!hallLayer) hallLayer = rasterizeHall();
      const [layerX, layerY] = screen([bounds[0][0], bounds[1][0]]);
      ctx.drawImage(
        hallLayer,
        layerX,
        layerY,
        (bounds[0][1] - bounds[0][0]) * scale,
        (bounds[1][1] - bounds[1][0] + 4 * hallUnit) * scale,
      );
    } else {
      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(scale, scale);
      drawHallGeometry(ctx);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(ox, oy);
    ctx.transform(scale, xSlope * scale, yOffset * scale, ySlope * scale, 0, 0);
    ctx.transform(placement.a, placement.b, placement.c, placement.d, placement.e, placement.f);
    const active = bySpace.get(selected);
    if (active) {
      ctx.fillStyle = '#f2ff94';
      ctx.fillRect(active.x, active.y, active.w, active.h);
    }
    ctx.restore();
    const cutScale = scale * hallUnit * d;
    const wideCuts = cutScale < cutZoom && overview;
    drawOverviewCuts(wideCuts, targetOpacity > 0);
    ctx.save();
    ctx.translate(ox, oy);
    ctx.transform(scale, xSlope * scale, yOffset * scale, ySlope * scale, 0, 0);
    ctx.transform(placement.a, placement.b, placement.c, placement.d, placement.e, placement.f);
    if (opacity > 0 && tableCuts.length && (!wideCuts || (!overviewLayer && overviewImage)))
      drawCuts(cutScale >= 12, targetOpacity > 0 && !wideCuts && !approaching);

    ctx.restore();
    drawHallOpenings();
    ctx.restore();
    drawLandmarks();
    drawActiveRoof();
    for (const booth of visited) {
      const [x, y] = screen(point(booth));
      ctx.fillStyle = '#112e54';
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, 2 * Math.PI);
      ctx.fill();
      ctx.fillStyle = '#86e5d4';
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, 2 * Math.PI);
      ctx.fill();
    }
    if (atOverview()) drawHallName(activeWing, '#e5fa70');
    else if (facilityIndex === null) drawGenreLabels();
    ctx.font = '600 10px ui-monospace, monospace';
    ctx.textAlign = 'center';
    const labelAlpha = smooth((scale * hallUnit - 1.0) / 0.3);
    ctx.save();
    ctx.globalAlpha *= labelAlpha;
    if (labelAlpha > 0.01)
      for (const label of labels) {
        const [x, y] = screen(label.xy);
        if (x > 8 && x < width - 8 && y > 12 && y < height - 4) {
          ctx.fillStyle = '#d3dfff';
          labelPlane(x, y);
          ctx.fillText(label.text, 0, 0);
          ctx.restore();
        }
      }
    ctx.restore();
    pins.length = 0;
    for (const cell of active ? [...favorites.filter((c) => c !== active), active] : favorites) {
      const [x, y] = screen(point(cell)),
        isActive = cell === active,
        lift = isActive ? 32 : 19;
      if (x < 0 || x > width || y < 0 || y > height + lift) continue;
      ctx.strokeStyle = '#eff6ff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - lift);
      ctx.stroke();
      ctx.fillStyle = '#e8fc73';
      ctx.strokeStyle = '#152350';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y - lift, isActive ? 8 : 6, 0, 2 * Math.PI);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#192951';
      ctx.beginPath();
      ctx.arc(x, y - lift, 2, 0, 2 * Math.PI);
      ctx.fill();
      pins.push({ x, y: y - lift, s: cell.s });
      if (isActive) {
        const w = ctx.measureText(cell.s).width + 14;
        drawLabel(cell.s, x, y - lift - 22, w, 16, '#e8fc73');
      }
    }
    ctx.restore();
    drawRoute();
    drawFacilityChips();
    drawFloorsAbove();
    drawStackLinks();
  }
  // The cached bitmap is as sharp as vector drawing up to this many screen pixels per map unit, so the choice never
  // depends on whether a gesture is in progress.
  function hallDensity() {
    const [[left, right], [top, bottom]] = bounds;
    return Math.min(2, 2350 / Math.max(right - left, bottom - top + 4 * hallUnit));
  }
  function makeHallLayer(maxDensity = 2, maxEdge = 2350) {
    const layer = document.createElement('canvas');
    const [[left, right], [top, bottom]] = bounds;
    const layerWidth = right - left,
      layerHeight = bottom - top + 4 * hallUnit;
    const density = Math.min(maxDensity, maxEdge / Math.max(layerWidth, layerHeight));
    layer.width = Math.ceil(layerWidth * density);
    layer.height = Math.ceil(layerHeight * density);
    const target = layer.getContext('2d');
    const sx = layer.width / layerWidth,
      sy = layer.height / layerHeight;
    target.setTransform(sx, 0, 0, sy, -left * sx, -top * sy);
    return { layer, target };
  }
  function rasterizeHall() {
    const { layer, target } = makeHallLayer();
    drawHallGeometry(target);
    return layer;
  }

  function drawOverviewCuts(wide, allowLoad) {
    if (!overview || !tableCuts.length) return;
    if (overviewLayer) {
      if (!wide) return;
      ctx.imageSmoothingQuality = 'high';
      const [x, y] = screen([bounds[0][0], bounds[1][0]]);
      ctx.drawImage(
        overviewLayer,
        x,
        y,
        (bounds[0][1] - bounds[0][0]) * scale,
        (bounds[1][1] - bounds[1][0] + 4 * hallUnit) * scale,
      );
      return;
    }
    if (!allowLoad || approaching || overviewJob) return;
    const { file } = overview;
    if (!overviewImages.has(file)) {
      const image = new Image();
      image.src = file;
      overviewImages.set(
        file,
        image
          .decode()
          .then(() => image)
          .catch(() => null),
      );
      if (overviewImages.size > 2) overviewImages.delete(overviewImages.keys().next().value);
    }
    const job = {};
    overviewJob = job;
    overviewImages.get(file).then((image) => {
      if (overviewJob !== job) return;
      if (!image) {
        overviewImages.delete(file);
        overview = null;
        schedule();
        return;
      }
      overviewImage = image;
      const { layer, target } = makeHallLayer(4, 3200);
      target.transform(1, xSlope, yOffset, ySlope, 0, 0);
      target.transform(placement.a, placement.b, placement.c, placement.d, placement.e, placement.f);
      let i = 0;
      const step = () => {
        if (overviewJob !== job) return;
        const end = Math.min(i + 160, tableCuts.length);
        for (; i < end; i++) {
          const { cell } = tableCuts[i];
          if (cell.preview == null) continue;
          paintCut(target, image, previewSprite(cell.preview), cell);
        }
        if (i < tableCuts.length) setTimeout(step, 0);
        else {
          overviewLayer = layer;
          schedule();
        }
      };
      step();
    });
  }

  function drawHallGeometry(target) {
    target.fillStyle = '#273a86';
    target.fill(tableFaces.end);
    target.fillStyle = '#142365';
    target.fill(tableFaces.front);
    target.fillStyle = filtered ? '#4b5ba3' : '#6a7dcc';
    target.fill(boothFaces.end);
    target.fillStyle = filtered ? '#5f70bb' : '#93a5ec';
    target.fill(boothFaces.front);
    target.fillStyle = filtered ? '#8393d4' : '#e1e8ff';
    target.fill(boothFaces.lip);
    target.transform(1, xSlope, yOffset, ySlope, 0, 0);
    target.transform(placement.a, placement.b, placement.c, placement.d, placement.e, placement.f);
    target.fillStyle = '#697abc';
    target.fill(tables);
    target.fillStyle = filtered ? '#788cd5' : '#cfdbff';
    target.fill(tops);
    for (const [color, path] of colorPaths) {
      target.fillStyle = color;
      target.fill(path);
    }
    target.fillStyle = '#a9bed9';
    target.fill(facilities.path);
  }

  function trace(points) {
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.closePath();
  }

  function polygon(points, color, edge) {
    ctx.beginPath();
    trace(points);
    ctx.fillStyle = color;
    ctx.fill();
    if (edge) {
      ctx.strokeStyle = edge;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  // A hall's height in the floor views: its real height, except that the West and South halls stop under the 4F
  // halls that stand on them (the outside view shows those buildings whole).
  const roofMetres = (roof) => (roof.key === 'w12' || roof.key === 's12' ? floorElevation['4F'] - 2 : hallMetres[roof.key] ?? 22);
  function roofHeight(roof) {
    return Math.max(4, metreUp(roof ? roofMetres(roof) : 18));
  }

  // A ribbon of glazing along every front wall, between 45% and 78% of its height.
  function drawWindowBand(roof, h) {
    for (const [x1, y1, x2, y2] of frontEdgeList(roof.points)) {
      polygon([[x1, y1 - h * 0.45], [x2, y2 - h * 0.45], [x2, y2 - h * 0.78], [x1, y1 - h * 0.78]], '#9fd0ff40', '#cfe8ff66');
    }
  }
  function drawRoofDetails(roof, h) {
    // East 1–6 are two connected rows of three halls, not two undivided roof spans.
    if (roof.key === 'e123' || roof.key === 'e456') {
      ctx.beginPath();
      for (const u of [1 / 3, 2 / 3]) {
        const [x1, y1] = ground(locateWing(roof, [u, 0]));
        const [x2, y2] = ground(locateWing(roof, [u, 1]));
        ctx.moveTo(x1, y1 - h);
        ctx.lineTo(x2, y2 - h);
      }
      ctx.strokeStyle = '#afc7e8';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    if (roof.key === 'w12' || roof.key === 's12') return;
    const top = roof.points.map(screen).map(([x, y]) => [x, y - h]);
    const [cx, cy] = top.reduce((sum, p) => [sum[0] + p[0] / top.length, sum[1] + p[1] / top.length], [0, 0]);
    const unit = metreUp(58); // sizes below were set against a 58 m reference
    const size = Math.max(3, unit * 0.12);
    for (const [ox, oy] of roof.key === 'e8' ? [[0, 0]] : [[-0.32, -0.1], [0.28, 0.08]]) {
      const bx = cx + (top[1][0] - top[0][0]) * ox, by = cy + (top[2][1] - top[0][1]) * oy;
      polygon([[bx - size, by], [bx + size, by], [bx + size, by - size * 0.9], [bx - size, by - size * 0.9]], '#5d6fb6', '#aab9ee');
      polygon([[bx - size, by - size * 0.9], [bx + size, by - size * 0.9], [bx + size * 1.5, by - size * 1.3], [bx - size * 0.5, by - size * 1.3]], '#aebbec', '#dfe6ff');
    }
  }
  const ground = ([x, y]) => screen(projectFloor([x, y]));
  function drawTree([x, y], dy = 0) {
    const [sx, sy0] = ground([x, y]), sy = sy0 + dy, u = Math.max(1.5, metreUp(8) / 3.4);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx, sy - u * 1.3);
    ctx.strokeStyle = '#4a3a2f';
    ctx.lineWidth = Math.max(1.2, u * 0.25);
    ctx.stroke();
    for (const [dy, r, color] of [[2.0, 1.15, '#1f6b46'], [2.6, 0.95, '#2f8a5b'], [3.1, 0.65, '#46a873']]) {
      ctx.beginPath();
      ctx.ellipse(sx, sy - u * dy, u * r, u * r * 0.72, 0, 0, 2 * Math.PI);
      ctx.fillStyle = color;
      ctx.fill();
    }
  }
  // "Saw, Sawing": the giant saw by Claes Oldenburg and Coosje van Bruggen near the Conference Tower.
  function drawSaw([x, y]) {
    const [sx, sy] = ground([x, y]), u = Math.max(2, metreUp(15.5) / 3.7);
    const blade = [[0, 0], [2.4, -3.6], [2.9, -3.3], [0.5, 0.3]].map(([a, b]) => [sx + a * u, sy + b * u]);
    polygon(blade, '#c9d4e8', '#f4f8ff');
    for (let i = 0; i < 6; i++) {
      const t = i / 6, bx = sx + (0.5 + 2.4 * t) * u, by = sy + (0.3 - 3.6 * t) * u;
      polygon([[bx, by], [bx + 0.35 * u, by + 0.05 * u], [bx + 0.15 * u, by + 0.35 * u]], '#9aa9c8');
    }
    polygon([[2.9, -3.3], [3.5, -3.7], [3.9, -3.1], [3.3, -2.8]].map(([a, b]) => [sx + a * u, sy + b * u]), '#b8452f', '#ffb8a8');
  }
  // The site seen from outside, at real heights (metres) on the real surroundings from OpenStreetMap (site.js): the
  // bay, parks, roads, walkways and raised decks, the Yurikamome guideway and stations, neighbouring buildings and
  // street trees. The halls themselves are the schematic halls; their heights are approximate.
  const metreUp = (m) => m * 4.6 * scale; // screen pixels per metre, upright
  const hallMetres = { e123: 22, e456: 22, e7: 15, e8: 13 };
  const exteriorHallHeight = (roof) => hallMetres[roof.key] ?? floorElevation['4F'];
  const exteriorHalls = c109VenueGeometry.exterior.map(([id, wing, floor, points]) => ({
    id, roof: roofs.find(roof => roof.key === wing), floor, points: points.map(projectFloor),
    doors: c109VenueGeometry.doors.filter(door => door[0] === id).map(([, point, width, height, freight]) => ({
      point: projectFloor(point), width: width ?? (freight ? 7 : 3.4), height: height ?? (freight ? 5.5 : 3), freight,
    })),
  }));
  const upperHallHeight = 19; // roof clearance above the published 13–18 m ceilings
  const exteriorTop = ({ roof, floor }) => floor === 4 ? floorElevation['4F'] + upperHallHeight : exteriorHallHeight(roof);
  // the Conference Tower's footprint as OpenStreetMap maps it (about 100 m square), not the larger 6F plan plate
  const TOWER_RECT = [713, 424, 106, 104];
  const TOWER_RECT_POINTS = [[713, 424], [819, 424], [819, 528], [713, 528]];
  const layerMetres = { 1: 7, 2: 10, 3: 13, 4: 15 };
  let siteCache = null;
  function sitePaths() {
    if (siteCache || typeof venueSite === 'undefined') return siteCache;
    const P = (pts) => pts.map(projectFloor);
    const ring = (pts, path = new Path2D()) => {
      const q = P(pts);
      path.moveTo(...q[0]);
      for (const p of q.slice(1)) path.lineTo(...p);
      path.closePath();
      return path;
    };
    const lineTo = (pts, path) => {
      const q = P(pts);
      path.moveTo(...q[0]);
      for (const p of q.slice(1)) path.lineTo(...p);
    };
    const water = new Path2D(), parks = new Path2D(), plazas = new Path2D(), walks = new Path2D(), steps = new Path2D(), depot = new Path2D(), tunnel = new Path2D();
    const roads = [1, 2, 3, 4, 5].map(() => new Path2D());
    // the 2F deck level (raised walkways, plazas and the Yurikamome guideway) and the B1 level (underground roads and passages)
    const deckWalks = new Path2D(), deckPlazas = new Path2D(), guideway = new Path2D(), underRoads = new Path2D(), underWalks = new Path2D();
    for (const w of venueSite.water) ring(w, water);
    for (const p of venueSite.parks) ring(p, parks);
    const raised = []; // [metres, kind, points]
    for (const [layer, pts] of venueSite.plazas) layer > 0 ? (raised.push([layerMetres[layer] || 7, 'plaza', pts]), ring(pts, deckPlazas)) : ring(pts, plazas);
    for (const [cls, layer, pts] of venueSite.roads) {
      if (layer > 0) raised.push([layerMetres[layer] || 7, 'road' + cls, pts]);
      else if (layer === 0) lineTo(pts, roads[cls - 1]);
      else lineTo(pts, underRoads);
    }
    for (const [layer, isSteps, pts] of venueSite.walks) {
      if (layer > 0) {
        raised.push([layerMetres[layer] || 7, 'walk', pts]);
        lineTo(pts, deckWalks);
      } else if (layer === 0) lineTo(pts, isSteps ? steps : walks);
      else lineTo(pts, underWalks);
    }
    // the venue's own 2F decks outside: the Entrance Plaza (under the Conference Tower) and the Event Plaza
    const courts = [];
    for (const room of venueLevels['2F'].rooms) {
      if (room.kind !== 'court') continue;
      raised.push([layerMetres[1], 'court', room.points, room.label]);
      courts.push({ label: room.label, outline: ring(room.points), paving: pavingLines(room.points) });
    }
    for (const [kind, layer, pts] of venueSite.rails) {
      if (kind === 't') lineTo(pts, tunnel);
      else if (layer > 0) {
        raised.push([layerMetres[layer] || 12, kind === 'y' ? 'yurikamome' : 'depot-raised', pts]);
        if (kind === 'y') lineTo(pts, guideway);
      }
      else lineTo(pts, depot);
    }
    // A building touching the venue's own halls, tower or concourses is part of Big Sight and stays when the
    // neighbours fade out, as does one used by C109 itself.
    const venueBoxes = [...firstFloor.map((wing) => wingRect(wing)), [713, 424, 819, 528], [688, 465, 845, 571]];
    const buildings = venueSite.buildings.map(([h, pts, name]) => {
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
      // Tokyo Fashion Town holds C109's early changing rooms and a cloakroom, so it stays too
      const own = name === 'Tokyo Fashion Town Building' || venueBoxes.some(([x0, y0, x1, y1]) => Math.min(...xs) < x1 && Math.max(...xs) > x0 && Math.min(...ys) < y1 && Math.max(...ys) > y0);
      return { h, pts: P(pts), name, own };
    });
    // Shadows, built once: the shift for a height is the same in projected units at every zoom.
    const shadows = { neighbours: new Path2D(), trees: new Path2D(), venue: new Path2D(), decks: new Path2D(), lines: new Map() };
    const footprints = new Path2D();
    for (const b of buildings) {
      addPrismShadow(b.own ? shadows.venue : shadows.neighbours, b.pts, 0, b.h);
      if (!b.own) addShadowRing(footprints, b.pts);
    }
    for (const [x, y] of venueSite.trees) {
      const [px, py] = projectFloor([x, y]), [sx, sy] = shadowShift(4);
      shadows.trees.moveTo(px + sx + 13, py + sy);
      shadows.trees.ellipse(px + sx, py + sy, 13, 8, 0, 0, 2 * Math.PI);
    }
    for (const hall of exteriorHalls) {
      addPrismShadow(shadows.venue, hall.points, hall.floor === 4 ? floorElevation['4F'] : 0, exteriorTop(hall));
    }
    addPrismShadow(shadows.venue, P(TOWER_RECT_POINTS), 10, 58);
    for (const [m, kind, pts] of raised) {
      const [sx, sy] = shadowShift(m), q = P(pts).map(([x, y]) => [x + sx, y + sy]);
      if (kind === 'plaza' || kind === 'court') {
        addShadowRing(shadows.decks, q);
        continue;
      }
      const w = raisedWidth(kind);
      if (!shadows.lines.has(w)) shadows.lines.set(w, new Path2D());
      const path = shadows.lines.get(w);
      path.moveTo(...q[0]);
      for (const p of q.slice(1)) path.lineTo(...p);
    }
    siteCache = {
      water, parks, plazas, walks, steps, depot, tunnel, roads, raised, deckWalks, deckPlazas, guideway, underRoads, underWalks,
      indoor: venueSite.indoor || {},
      buildings,
      shadows,
      footprints,
      courts,
      trees: venueSite.trees,
      art: venueSite.points.filter((p) => p[0] === 'art'),
      stationEntrances: venueSite.points.filter((p) => p[0] === 'station-entrance'),
    };
    return siteCache;
  }
  // The part of a polyline between two distances along it, corners included.
  function sliceLine(pts, d0, d1) {
    const out = [];
    let along = 0;
    for (let i = 1; i < pts.length; i++) {
      const [x1, y1] = pts[i - 1], [x2, y2] = pts[i], len = Math.hypot(x2 - x1, y2 - y1);
      const at = (d) => [x1 + ((x2 - x1) * (d - along)) / (len || 1), y1 + ((y2 - y1) * (d - along)) / (len || 1)];
      if (along + len >= d0 && along <= d1) {
        if (!out.length) out.push(at(Math.max(d0, along)));
        out.push(at(Math.min(d1, along + len)));
      }
      along += len;
    }
    return out;
  }
  // A wing's footprint box on the grid: [x0, y0, x1, y1].
  function wingRect(wing) {
    const corners = [[0, 0], [1, 0], [1, 1], [0, 1]].map((p) => locateWing(wing, p));
    return [Math.min(...corners.map((p) => p[0])), Math.min(...corners.map((p) => p[1])), Math.max(...corners.map((p) => p[0])), Math.max(...corners.map((p) => p[1]))];
  }
  // Paving joints every 12 grid units (about 11 m) across a deck, in projected units; drawn clipped to the deck.
  function pavingLines(points) {
    const path = new Path2D(), xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    for (let x = Math.ceil(x0 / 12) * 12; x < x1; x += 12) {
      path.moveTo(...projectFloor([x, y0]));
      path.lineTo(...projectFloor([x, y1]));
    }
    for (let y = Math.ceil(y0 / 12) * 12; y < y1; y += 12) {
      path.moveTo(...projectFloor([x0, y]));
      path.lineTo(...projectFloor([x1, y]));
    }
    return path;
  }
  const ROAD_WIDTH = [27, 37, 53, 75, 107]; // projected units: service, minor, tertiary, primary/secondary, trunk/motorway
  const raisedWidth = (kind) => (kind === 'yurikamome' || kind === 'depot-raised' ? 48 : kind.startsWith('road') ? ROAD_WIDTH[Number(kind.slice(4)) - 1] : 26);
  // Shadows fall down and to the right of whatever stands up: per metre of height, this many metres across.
  const SUN = [1.1, 0.18];
  const shadowShift = (m) => [SUN[0] * m * 4.6, SUN[1] * m * 4.6];
  const SHADOW = 'rgba(5, 10, 46, 0.42)';
  // Every ring goes in with the same winding, so one nonzero fill paints overlapping shadows only once.
  function addShadowRing(path, ring) {
    let area = 0;
    for (let i = 0; i < ring.length; i++) {
      const [ax, ay] = ring[i], [bx, by] = ring[(i + 1) % ring.length];
      area += ax * by - bx * ay;
    }
    if (Math.abs(area) < 1e-6) return;
    const q = area < 0 ? [...ring].reverse() : ring;
    path.moveTo(...q[0]);
    for (const p of q.slice(1)) path.lineTo(...p);
    path.closePath();
  }
  // The shadow of an upright prism standing from m0 to m1 metres: both ends' outlines and the band between them.
  function addPrismShadow(path, ring, m0, m1) {
    const [ax, ay] = shadowShift(m0), [bx, by] = shadowShift(m1);
    const low = ring.map(([x, y]) => [x + ax, y + ay]), high = ring.map(([x, y]) => [x + bx, y + by]);
    addShadowRing(path, low);
    addShadowRing(path, high);
    for (let i = 0; i < ring.length; i++) {
      const j = (i + 1) % ring.length;
      addShadowRing(path, [low[i], low[j], high[j], high[i]]);
    }
  }
  function fillShadows(shadows, parts) {
    ctx.fillStyle = SHADOW;
    for (const part of parts) ctx.fill(shadows[part]);
    if (!parts.includes('decks')) return;
    ctx.strokeStyle = SHADOW;
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const [w, path] of shadows.lines) {
      ctx.lineWidth = w;
      ctx.stroke(path);
    }
  }
  function withGround(draw, dy = 0) {
    const [ox, oy] = screen([0, 0]);
    ctx.save();
    ctx.translate(ox, oy + dy);
    ctx.scale(scale, scale);
    draw();
    ctx.restore();
  }
  function drawSiteGround(site) {
    ctx.fillStyle = '#2a63b8';
    ctx.fill(site.water);
    ctx.fillStyle = '#2f7a5a';
    ctx.fill(site.parks);
    ctx.fillStyle = '#3c5aa3';
    ctx.fill(site.plazas);
    ctx.lineCap = ctx.lineJoin = 'round';
    // roads: dark asphalt with a faint kerb, so they read as roads and not as walkways
    for (let c = 0; c < 5; c++) {
      ctx.strokeStyle = '#5a6fae';
      ctx.lineWidth = ROAD_WIDTH[c] + 6;
      ctx.stroke(site.roads[c]);
    }
    for (let c = 0; c < 5; c++) {
      ctx.strokeStyle = c >= 3 ? '#2c3463' : '#313a6b';
      ctx.lineWidth = ROAD_WIDTH[c];
      ctx.stroke(site.roads[c]);
    }
    // street-level footpaths: thin and quiet; the raised decks and the route are what stand out
    ctx.strokeStyle = '#7286c0';
    ctx.lineWidth = 8;
    ctx.stroke(site.walks);
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = '#9eb0e0';
    ctx.stroke(site.steps);
    ctx.setLineDash([30, 22]);
    ctx.strokeStyle = '#ffffff55';
    ctx.lineWidth = 10;
    ctx.stroke(site.tunnel);
    ctx.setLineDash([]);
    ctx.strokeStyle = '#7a86a8';
    ctx.lineWidth = 6;
    ctx.stroke(site.depot);
  }
  // The outside from every floor view: the site's ground lies on the 1F plane, so it lines up with the halls above and
  // below it, and the neighbouring buildings and street trees fade in as you zoom out wide.
  function drawSiteContext() {
    const site = sitePaths();
    if (!site || level === 'OUT') return;
    const dy = (floorElevation[level] - floorElevation['1F']) * floorUnit();
    const ratio = scale / fitScale(floors[level].bounds);
    const wide = reducedMotion.matches ? Number(ratio < 1.3) : 1 - smooth((ratio - 0.9) / 0.8);
    if (level === 'B1') {
      // from B1 the street level is above: only a faint hint of it, when zoomed out wide
      if (wide <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = 0.25 * wide;
      withGround(() => drawSiteGround(site), dy);
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.globalAlpha = level === '1F' ? 0.8 : 0.3 + 0.45 * wide;
    withGround(() => drawSiteGround(site), dy);
    ctx.restore();
    if (wide <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = wide * (level === '1F' ? 0.95 : 0.6);
    withGround(() => fillShadows(site.shadows, ['neighbours', 'trees']), dy);
    // the same models, in the same front-to-back order, as the outside view (the venue's own halls, tower and
    // decks are drawn by the floor view itself)
    outFrame = { ...outFrame, fadeIn: 0, neighbours: 1 };
    const [ox, oy] = screen([0, 0]);
    ctx.translate(0, dy);
    for (const item of outdoorScene()) {
      if (item.kind !== 'building' && item.kind !== 'street') continue;
      const [x0, y0, x1, y1] = item.box;
      if (ox + x1 * scale < -40 || ox + x0 * scale > width + 40 || oy + y1 * scale + dy < -40 || oy + y0 * scale + dy > height + 40) continue;
      item.draw();
    }
    ctx.restore();
  }
  // What a floor view shows of the real site at its own level: on 2F the raised decks, plazas and the Yurikamome
  // guideway that reach the Entrance Plaza; on B1 the underground roads, passages and the Rinkai Line tunnel.
  function drawLevelSite() {
    const site = sitePaths();
    if (!site) return;
    if (level === '2F') {
      withGround(() => {
        ctx.lineCap = ctx.lineJoin = 'round';
        ctx.fillStyle = DECK.top;
        ctx.fill(site.deckPlazas);
        ctx.strokeStyle = DECK.side;
        ctx.lineWidth = 34;
        ctx.stroke(site.deckWalks);
        ctx.strokeStyle = DECK.top;
        ctx.lineWidth = 26;
        ctx.stroke(site.deckWalks);
        ctx.strokeStyle = GUIDEWAY.side;
        ctx.lineWidth = 56;
        ctx.stroke(site.guideway);
        ctx.strokeStyle = GUIDEWAY.top;
        ctx.lineWidth = 46;
        ctx.stroke(site.guideway);
        ctx.strokeStyle = GUIDEWAY.rail;
        ctx.lineWidth = 5;
        ctx.stroke(site.guideway);
      });
      const labels = smooth((scale / fitScale(floors[level].bounds) - 1) / 0.4);
      if (labels > 0.01) {
        ctx.save();
        ctx.globalAlpha *= labels;
        mapText('Yurikamome · Tokyo Big Sight Sta.', ground([958, 650]), '#eef3ff', 10);
        mapText('Walkway to the Entrance Plaza', ground([892, 640]), '#dfe8ff', 9);
        ctx.restore();
      }
    } else if (level === 'B1') {
      withGround(() => {
        ctx.lineCap = ctx.lineJoin = 'round';
        ctx.strokeStyle = '#1b2763';
        ctx.lineWidth = 46;
        ctx.stroke(site.underRoads);
        ctx.strokeStyle = '#4a5784';
        ctx.lineWidth = 36;
        ctx.stroke(site.underRoads);
        ctx.strokeStyle = '#8e9cc9';
        ctx.lineWidth = 12;
        ctx.stroke(site.underWalks);
        ctx.setLineDash([30, 22]);
        ctx.strokeStyle = '#ffffff66';
        ctx.lineWidth = 12;
        ctx.stroke(site.tunnel);
        ctx.setLineDash([]);
      });
    }
  }
  // Indoor detail from OpenStreetMap on the current floor: corridors and concourses, moving walkways, and on 4F the
  // upper halls and rooftop area. The 1F hall areas are left to the booth plans.
  function drawIndoor() {
    const site = sitePaths();
    const data = site?.indoor[level];
    if (!data) return;
    const labels = smooth((scale / fitScale(floors[level].bounds) - 1.1) / 0.5);
    const shape = (pts) => pts.map(ground);
    for (const [name, pts] of data.corridors) polygon(shape(pts), '#a7bbe455', '#d9e6ff');
    if (level !== '1F') for (const [name, pts] of data.areas) polygon(shape(pts), '#7e93cf55', '#c4d3f5');
    ctx.save();
    ctx.lineCap = 'round';
    for (const [name, moving, pts] of data.paths) {
      const q = shape(pts);
      ctx.beginPath();
      ctx.moveTo(...q[0]);
      for (const p of q.slice(1)) ctx.lineTo(...p);
      ctx.setLineDash(name === 'Moving Walkway' ? [6, 4] : []);
      ctx.strokeStyle = name === 'Moving Walkway' ? '#ffe27a' : '#cfdcff88';
      ctx.lineWidth = Math.max(1.5, scale * 8);
      ctx.stroke();
    }
    ctx.restore();
    if (labels > 0.01) {
      ctx.save();
      ctx.globalAlpha *= labels;
      const middle = (pts) => pts.reduce((sum, p) => [sum[0] + p[0] / pts.length, sum[1] + p[1] / pts.length], [0, 0]);
      // skip a name the floor plan already shows on a room nearby, so nothing is labelled twice
      const named = floors[level].surfaces.filter((room) => room.label).map((room) => ({ label: room.label.toLowerCase(), at: middle(room.points) }));
      const fresh = (name, pts) => {
        const at = projectFloor(middle(pts));
        const n = name.toLowerCase();
        return !named.some((room) => room.label === n || n.includes(room.label) || (room.label.includes(n.split(' ')[0]) && Math.hypot(room.at[0] - at[0], room.at[1] - at[1]) < 150));
      };
      // (one OpenStreetMap name has a typo: "Cooridor")
      for (const [name, pts] of data.corridors) if (name && /^[\x00-\x7f]+$/.test(name) && fresh(name, pts)) mapText(name.replace('Cooridor', 'Corridor'), ground(middle(pts)), '#eef3ff', 10);
      if (level !== '1F') for (const [name, pts] of data.areas) if (name && fresh(name, pts)) mapText(name, ground(middle(pts)), '#f2f6ff', 11);
      ctx.restore();
    }
  }
  // The outside's upright things in one back-to-front order, worked out once. Outside, the ground and every height
  // scale together with zoom, so which thing hides which never changes: for each pair that can overlap on screen, the
  // one whose footprint is nearer the viewer at the same screen column goes later; where footprints overlap, the
  // taller one goes later. Long raised lines are cut into short pieces so each piece can sit between buildings.
  let outFrame = { fadeIn: 0, neighbours: 1, models: new Map(), labels: [], upperLabels: [] };
  let sceneCache = null;
  function outdoorScene() {
    if (sceneCache) return sceneCache;
    const site = sitePaths();
    const P = (pts) => pts.map(projectFloor);
    const square = ([x, y], r) => P([[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]]);
    const items = [];
    const add = (poly, top, draw, extra = {}) => items.push({ poly, top, draw, closed: true, thick: 0, flat: false, ...extra });
    const mean = (points) => points.reduce((sum, p) => sum + p[1], 0) / points.length;
    for (const hall of exteriorHalls) {
      add(hall.points, exteriorTop(hall), () => drawExteriorHall(hall), { kind: 'hall' });
    }
    const atrium = roofs.find(roof => roof.key === 'w12').atriumFloor;
    add(atrium, 24, () => drawAtriumRoof(atrium, metreUp(20)), { kind: 'hall' });
    for (const [label, points] of c109VenueGeometry.roofDecks) {
      const shape = P(points), height = floorElevation['4F'];
      add(shape, height, () => {
        const corners = slab(shape.map(screen), -metreUp(height), metreUp(1.2), DECK.top, DECK.side, DECK.edge, '#7d92c2');
        if (outFrame.fadeIn >= 0.4) outFrame.upperLabels.push([label, centerOf(corners), 9]);
      }, { kind: 'hall', flat: true });
    }
    add(P(TOWER_RECT_POINTS), 58, drawTowerOutdoor, { kind: 'tower' });
    // the gates: the main entrance stands on the 2F deck, the others at street level
    venueLevels.OUT.facilities.forEach(([type, x, y, , links], index) => {
      if (type !== 'entry') return;
      add(square([x, y], 4), (links?.length === 1 && links[0] === '2F' ? layerMetres[1] : 0) + 6, () => {
        const model = outFrame.models.get(index);
        if (model) drawFacilityModel(model);
      }, { kind: 'gate' });
    });
    add(connectors[0], 20, () => {
      // the Galleria: a 600 m two-tier street under a glass roof
      const galleria = connectors[0].map(screen), roofLift = metreUp(20);
      drawEdges(connectors[0], roofLift, '#9fd0ff2a', '#dff0ff', true);
      polygon(galleria.map(([x, y]) => [x, y - roofLift]), '#bfe6ff3d', '#f2f9ff');
      if (outFrame.fadeIn > 0.01) {
        ctx.save();
        ctx.globalAlpha *= outFrame.fadeIn;
        mapText('East Galleria', screen(projectFloor([333, 481])).map((v, i) => (i ? v - roofLift : v)), '#e6f5ff', 10);
        ctx.restore();
      }
    }, { kind: 'galleria' });
    for (const [m, kind, pts, label] of site.raised) {
      if (kind === 'plaza' || kind === 'court') {
        add(P(pts), m + 1.2, () => drawRaised(m, kind, pts, 0, label), { flat: true, kind: 'raised' });
        continue;
      }
      // pieces of at most 22 grid units (about 20 m); each piece's surface (and rails) reaches a little into its
      // neighbours, so whichever is drawn later repaints the join and nothing shows a seam
      const total = pts.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
      const reach = raisedWidth(kind) / 10 + 2;
      let along = 0;
      for (let i = 1; i < pts.length; i++) {
        const [x1, y1] = pts[i - 1], [x2, y2] = pts[i], len = Math.hypot(x2 - x1, y2 - y1), n = Math.max(1, Math.ceil(len / 22));
        for (let k = 0; k < n; k++) {
          const a = [x1 + ((x2 - x1) * k) / n, y1 + ((y2 - y1) * k) / n], b = [x1 + ((x2 - x1) * (k + 1)) / n, y1 + ((y2 - y1) * (k + 1)) / n];
          const from = along + (len * k) / n, top = sliceLine(pts, Math.max(0, from - reach), Math.min(total, from + len / n + reach));
          add(P([a, b]), m + 1.2, () => drawRaised(m, kind, [a, b], from, '', top), { closed: false, thick: raisedWidth(kind) / 2 + 4, kind: 'raised' });
        }
        along += len;
      }
    }
    for (const b of site.buildings) {
      const h = b.h;
      add(b.pts, h, () => {
        const alpha = b.own ? 1 : outFrame.neighbours;
        ctx.save();
        ctx.globalAlpha *= alpha;
        drawEdges(b.pts, metreUp(h), NEIGHBOUR.left, NEIGHBOUR.right, true);
        polygon(b.pts.map(screen).map(([x, y]) => [x, y - metreUp(h)]), NEIGHBOUR.top, NEIGHBOUR.edge);
        if (b.name && outFrame.fadeIn > 0.01) {
          const c = b.pts.map(screen).reduce((sum, p) => [sum[0] + p[0] / b.pts.length, sum[1] + p[1] / b.pts.length], [0, 0]);
          ctx.globalAlpha *= outFrame.fadeIn * 0.85;
          mapText(b.name, [c[0], c[1] - metreUp(h) - 6], '#c3cbe4', 9);
        }
        ctx.restore();
      }, { neighbour: !b.own, kind: 'building' });
    }
    for (const t of site.trees) add(square(t, 2), 8, () => drawTree(t), { kind: 'street' });
    for (const [, x, y, , name] of site.art) {
      if (name === 'Saw, Sawing') add(square([x, y], 3), 16, () => drawSaw([x, y]), { kind: 'street' });
      else add(square([x, y], 2), 5, () => drawMeetingBall([x, y], name.includes('赤') ? '#d8443a' : '#3fae5a'), { kind: 'street' });
    }
    for (const [, x, y] of site.stationEntrances) add(square([x, y], 2), 4, () => drawKiosk([x, y]), { kind: 'street' });
    // screen-space boxes in projected units (x right, y down; heights go up by 4.6 per metre)
    for (const item of items) {
      const xs = item.poly.map((p) => p[0]), ys = item.poly.map((p) => p[1]);
      item.box = [Math.min(...xs) - item.thick, Math.min(...ys) - item.top * 4.6 - item.thick, Math.max(...xs) + item.thick, Math.max(...ys) + item.thick];
      item.depth = mean(item.poly);
    }
    // the footprint's nearest and farthest ground depth at one screen column, or null if it does not reach it
    const span = (item, x) => {
      const p = item.poly, n = p.length, ends = item.closed ? n : n - 1;
      let lo = Infinity, hi = -Infinity;
      for (let i = 0; i < ends; i++) {
        const [ax, ay] = p[i], [bx, by] = p[(i + 1) % n];
        if ((x < ax && x < bx) || (x > ax && x > bx)) continue;
        const y = ax === bx ? Math.min(ay, by) : ay + ((by - ay) * (x - ax)) / (bx - ax), y2 = ax === bx ? Math.max(ay, by) : y;
        lo = Math.min(lo, y);
        hi = Math.max(hi, y2);
      }
      // centrelines, not widened lines: a walkway beside a building is decided by which is nearer, and only one that
      // actually runs over or under a footprint counts as overlapping it
      return lo === Infinity ? null : [lo, hi];
    };
    const after = items.map(() => []), before = items.map(() => 0);
    for (let i = 0; i < items.length; i++) {
      const A = items[i];
      for (let j = i + 1; j < items.length; j++) {
        const B = items[j];
        if (A.box[2] <= B.box[0] || B.box[2] <= A.box[0] || A.box[3] <= B.box[1] || B.box[3] <= A.box[1]) continue;
        const pad = Math.max(A.thick, B.thick), left = Math.max(A.box[0], B.box[0]), right = Math.min(A.box[2], B.box[2]);
        const lo = Math.min(left + pad, (left + right) / 2), hi = Math.max(right - pad, (left + right) / 2);
        let aFront = 0, bFront = 0, overlap = 0;
        for (let k = 0; k < 5; k++) {
          const x = lo + ((hi - lo) * (k + 0.5)) / 5, a = span(A, x), b = span(B, x);
          if (!a || !b) continue;
          if (a[0] >= b[1] - 0.5) aFront++;
          else if (b[0] >= a[1] - 0.5) bFront++;
          else overlap++;
        }
        // footprints that mostly overlap (a tower over a plaza, a deck under a building) go by height
        let first = null;
        if (overlap && overlap >= Math.max(aFront, bFront)) {
          // at the same height a flat deck goes under the walkways that run onto it
          if (Math.abs(A.top - B.top) < 0.5 && A.flat !== B.flat) first = A.flat ? i : j;
          else first = A.top > B.top ? j : B.top > A.top ? i : A.depth <= B.depth ? i : j;
        }
        else if (aFront > bFront) first = j;
        else if (bFront > aFront) first = i;
        if (first === null) continue;
        const second = first === i ? j : i;
        after[first].push(second);
        before[second]++;
      }
    }
    // back to front; a cycle (rare, from concave shapes) is broken at the farthest item
    const order = [], done = new Array(items.length).fill(false);
    let ready = items.map((_, i) => i).filter((i) => !before[i]);
    while (order.length < items.length) {
      if (!ready.length) ready = [items.map((_, i) => i).filter((i) => !done[i]).reduce((a, b) => (items[a].depth <= items[b].depth ? a : b))];
      let pick = 0;
      for (let k = 1; k < ready.length; k++) if (items[ready[k]].depth < items[ready[pick]].depth) pick = k;
      const i = ready.splice(pick, 1)[0];
      if (done[i]) continue;
      done[i] = true;
      order.push(items[i]);
      for (const j of after[i]) if (--before[j] === 0 && !done[j]) ready.push(j);
    }
    sceneCache = order;
    return order;
  }
  function centerOf(points) {
    return points.reduce(([x, y], p) => [x + p[0] / points.length, y + p[1] / points.length], [0, 0]);
  }
  function drawExteriorHall(hall) {
    const { id, roof, floor, points, doors } = hall;
    const lift = metreUp(exteriorTop(hall));
    const upper = floor === 4;
    const color = upper ? (id[0] === 'W' ? '#877153' : '#7869a0') : roof.color;
    const corners = slab(points.map(screen), -lift, upper ? metreUp(upperHallHeight) : lift,
      color, '#35446f', '#afc4e4', '#7d92c2');
    if (!upper) drawWallDoors(points, lift, doors);
    // Leave the lower West and South hall names to the floor view, where they do not overlap the upper halls.
    if (!upper && id[0] !== 'E') return;
    const fullName = `${{ E: 'East', W: 'West', S: 'South' }[id[0]]} ${id[1]}`;
    const eastRow = roof.key === 'e123' || roof.key === 'e456';
    if (eastRow && outFrame.fadeIn < 0.65) {
      if (id === 'E2' || id === 'E5') outFrame.upperLabels.push([
        roof.closed ? `${roof.name} · Closed` : roof.name, centerOf(corners), 11,
      ]);
    } else {
      outFrame.upperLabels.push([roof.closed && eastRow ? `${fullName} · Closed` : fullName, centerOf(corners), 11]);
    }
  }
  function drawOutdoor() {
    const site = sitePaths();
    drawVenueRooms(); // the ground
    if (!site) return;
    withGround(() => {
      drawSiteGround(site);
      fillShadows(site.shadows, ['trees', 'venue', 'decks']);
    });
    const mean = (points) => points.reduce((sum, p) => sum + p[1], 0) / points.length;
    const fadeIn = smooth((scale / fitScale(floors.OUT.bounds) - 0.9) / 0.4);
    const ratio = scale / fitScale(floors.OUT.bounds);
    // The neighbouring buildings show when zoomed out wide and fade (with their shadows and names) before you get close,
    // so they never hide the venue; a faint footprint keeps the street layout.
    const neighbours = reducedMotion.matches ? Number(ratio < 2) : 1 - smooth((ratio - 1.7) / 0.6);
    outFrame = { fadeIn, neighbours, models: new Map(frameFacilities.models.map((m) => [m.index, m])), labels: [], upperLabels: [] };
    withGround(() => {
      ctx.save();
      ctx.globalAlpha *= neighbours;
      ctx.fillStyle = SHADOW;
      ctx.fill(site.shadows.neighbours);
      ctx.restore();
      if (neighbours < 0.99) {
        ctx.save();
        ctx.globalAlpha *= 0.45 * (1 - neighbours);
        ctx.fillStyle = NEIGHBOUR.top;
        ctx.fill(site.footprints);
        ctx.restore();
      }
    });
    // Everything that stands up is drawn in an order worked out once (see outdoorScene); only what is on screen is drawn.
    const [ox, oy] = screen([0, 0]);
    for (const item of outdoorScene()) {
      const [x0, y0, x1, y1] = item.box;
      if (ox + x1 * scale < -40 || ox + x0 * scale > width + 40 || oy + y1 * scale < -40 || oy + y0 * scale > height + 40) continue;
      if (item.neighbour && neighbours <= 0.01) continue;
      item.draw();
    }
    for (const [label, at, size] of outFrame.upperLabels) laneText(label, at, '#f8faff', size);
    if (fadeIn > 0.01) {
      ctx.save();
      ctx.globalAlpha *= fadeIn;
      for (const [label, pts, lift] of outFrame.labels) {
        // at the middle of the deck's corners
        const c = pts.reduce((sum, p) => [sum[0] + p[0] / pts.length, sum[1] + p[1] / pts.length], [0, 0]);
        const [x, y] = ground(c);
        mapText(label, [x, y - lift - 4], '#fff4d6', 11);
      }
      ctx.restore();
    }
    // labels for places the drawing alone does not name
    if (fadeIn > 0.01) {
      ctx.save();
      ctx.globalAlpha *= fadeIn;
      mapText('Tokyo Bay', ground([980, 250]), '#cfe4ff', 12);
      mapText('Rinkai Line (underground)', ground([300, 1062]).map((v, i) => (i ? v - 8 : v)), '#e3ebff', 10);
      ctx.restore();
    }
    // OpenStreetMap credit (ODbL)
    ctx.save();
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.fillStyle = '#dfe7ffcc';
    if (width < 560) {
      // narrow screens: a short credit in the free top-right corner
      ctx.textAlign = 'right';
      ctx.fillText('© OpenStreetMap contributors', width - 8, 14);
    } else {
      ctx.textAlign = 'center';
      ctx.fillText('Surroundings © OpenStreetMap contributors', width / 2, 16);
    }
    ctx.restore();
  }
  // Three systems that must not look alike: pedestrian decks (warm stone), the Yurikamome guideway (grey concrete
  // with rails) and raised roads (asphalt).
  const DECK = { top: '#e6d3a3', side: '#8a7550', edge: '#fff1cc', pillar: '#a8956b', joint: '#c9b382', rail: '#fff8e2' };
  const GUIDEWAY = { top: '#aeb6c8', side: '#4b5574', rail: '#6f7894', pillar: '#7b86a6' };
  const RAISED_ROAD = { top: '#353e6e', side: '#1f2752', pillar: '#566199' };
  // Neighbouring buildings stay quiet so the venue stands out.
  const NEIGHBOUR = { top: '#6f799e', left: '#394265', right: '#4b5578', edge: '#8f98b8' };
  // A raised deck, bridge or the Yurikamome guideway, on pillars, at its height in metres.
  // A long line is drawn as short pieces, each in its own place in the depth order; start is the piece's distance
  // along the whole line, so the pillars keep their spacing across pieces.
  function drawRaised(m, kind, pts, start = 0, label = '', topPts = pts) {
    const lift = metreUp(m);
    const guideway = kind === 'yurikamome' || kind === 'depot-raised';
    const area = kind === 'plaza' || kind === 'court';
    if (guideway || kind === 'walk') {
      // pillars every ~40 m along the line
      ctx.strokeStyle = guideway ? GUIDEWAY.pillar : DECK.pillar;
      ctx.lineWidth = Math.max(1.5, scale * (guideway ? 9 : 6));
      ctx.beginPath();
      let carry = (42 - (start % 42)) % 42;
      for (let i = 1; i < pts.length; i++) {
        const [x1, y1] = pts[i - 1], [x2, y2] = pts[i], len = Math.hypot(x2 - x1, y2 - y1);
        for (let d = carry; d < len; d += 42) {
          const [sx, sy] = ground([x1 + ((x2 - x1) * d) / len, y1 + ((y2 - y1) * d) / len]);
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx, sy - lift);
        }
        carry = (carry - len) % 42;
        if (carry < 0) carry += 42;
      }
      ctx.stroke();
    }
    const [ox, oy] = screen([0, 0]);
    ctx.save();
    ctx.lineCap = ctx.lineJoin = 'round';
    const width = area ? 0 : raisedWidth(kind);
    const look = guideway ? GUIDEWAY : kind.startsWith('road') ? RAISED_ROAD : DECK;
    let path = new Path2D();
    const q = pts.map(projectFloor);
    path.moveTo(...q[0]);
    for (const p of q.slice(1)) path.lineTo(...p);
    if (area) path.closePath();
    // the deck's side, then its surface; the side has flat ends, so a later piece never notches an earlier one's top
    ctx.translate(ox, oy - lift + metreUp(1.2));
    ctx.scale(scale, scale);
    ctx.lineCap = 'butt';
    if (area) {
      ctx.fillStyle = look.side;
      ctx.fill(path);
    } else {
      ctx.strokeStyle = look.side;
      ctx.lineWidth = width + 8;
      ctx.stroke(path);
    }
    ctx.restore();
    if (topPts !== pts) {
      path = new Path2D();
      const t = topPts.map(projectFloor);
      path.moveTo(...t[0]);
      for (const p of t.slice(1)) path.lineTo(...p);
    }
    ctx.save();
    ctx.translate(ox, oy - lift);
    ctx.scale(scale, scale);
    ctx.lineCap = ctx.lineJoin = 'round';
    if (area) {
      ctx.fillStyle = look.top;
      ctx.fill(path);
      if (kind === 'court') {
        const court = sitePaths().courts.find((c) => c.label === label);
        ctx.save();
        ctx.clip(path);
        ctx.strokeStyle = DECK.joint;
        ctx.lineWidth = 1.2 / scale;
        ctx.stroke(court.paving);
        ctx.restore();
        // a railing round the edge: posts' tops, a metre up
        ctx.save();
        ctx.translate(0, -metreUp(1.1) / scale);
        ctx.strokeStyle = DECK.rail;
        ctx.lineWidth = 1.4 / scale;
        ctx.stroke(path);
        ctx.restore();
      }
      ctx.strokeStyle = look.edge;
      ctx.lineWidth = 3;
      ctx.stroke(path);
    } else {
      ctx.strokeStyle = look.top;
      ctx.lineWidth = width;
      ctx.stroke(path);
      if (guideway) {
        // the two running tracks
        ctx.strokeStyle = look.rail;
        ctx.lineWidth = 5;
        ctx.setLineDash([]);
        for (const side of [-1, 1]) {
          ctx.save();
          ctx.translate(side * 9, side * 2);
          ctx.stroke(path);
          ctx.restore();
        }
      }
    }
    ctx.restore();
    // the deck's name goes on top of everything, after the scene (a tower stands over part of the plaza)
    if (kind === 'court' && label) outFrame.labels.push([label, pts, lift]);
  }
  // Glass kiosks over the stairs down to the underground Rinkai Line station.
  function drawKiosk([x, y]) {
    const [sx, sy] = ground([x, y]), u = metreUp(3);
    polygon([[sx - u, sy], [sx + u, sy], [sx + u, sy - u], [sx - u, sy - u]], '#9fd9ee99', '#e6f6ff');
    polygon([[sx - u, sy - u], [sx + u, sy - u], [sx + u * 1.4, sy - u * 1.3], [sx - u * 0.6, sy - u * 1.3]], '#d9eefa', '#ffffff');
  }
  // The red and green "meeting balls" (待ち合わせコーナー) at the Galleria end and the Entrance Hall.
  function drawMeetingBall([x, y], color) {
    const [sx, sy] = ground([x, y]), r = Math.max(2.5, metreUp(2.2));
    ctx.beginPath();
    ctx.arc(sx, sy - r, r, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = '#ffffffaa';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  // The Conference Tower outside (58 m): four legs, four inverted pyramids, and a thin roof over them.
  // cap: the height in metres to draw up to (a floor view inside the tower shows only what is below it)
  function drawTowerOutdoor(cap = 58) {
    const at = ([x, y], m) => {
      const [sx, sy] = ground([x, y]);
      return [sx, sy - metreUp(m)];
    };
    const [tx, ty, tw, th] = TOWER_RECT;
    const cells = [];
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) cells.push([tx + (i * tw) / 2, ty + (j * th) / 2, tw / 2, th / 2]);
    const topM = Math.min(52, cap), grow = Math.max(0, Math.min(1, (topM - 10) / 42));
    const frusta = cells.map(([x, y, w, h]) => {
      const [cx, cy] = [x + w / 2, y + h / 2], [bw, bh] = [w * 0.2, h * 0.2];
      const sq = (rx, ry) => [[cx - rx, cy - ry], [cx + rx, cy - ry], [cx + rx, cy + ry], [cx - rx, cy + ry]];
      // each pyramid widens from 40% of its quarter at 10 m to all of it at 52 m
      return { top: sq(bw + (w / 2 - bw) * grow, bh + (h / 2 - bh) * grow).map((p) => at(p, topM)), base: sq(bw, bh).map((p) => at(p, 10)), ground: sq(bw, bh).map((p) => at(p, 0)), depth: ground([cx, cy])[1] };
    }).sort((a, b) => a.depth - b.depth);
    for (const { base, ground: g } of frusta) {
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        polygon([base[i], base[j], g[j], g[i]], i % 2 ? '#7f93b8' : '#a5b8d6', '#dfe9fb');
      }
    }
    for (const { top, base } of frusta) {
      const faces = [0, 1, 2, 3].map((i) => {
        const j = (i + 1) % 4, face = [top[i], top[j], base[j], base[i]];
        return { i, face, mid: face.reduce((sum, p) => sum + p[1] / 4, 0) };
      }).sort((a, b) => a.mid - b.mid);
      for (const { i, face } of faces) polygon(face, i % 2 ? '#8fb6dc' : '#bcd3ea', '#eaf4ff');
    }
    if (cap < 58) return;
    const box = (m) => [[tx, ty], [tx + tw, ty], [tx + tw, ty + th], [tx, ty + th]].map((p) => at(p, m));
    const [, b1, b2, b3] = box(52), [r0, r1, r2, r3] = box(58);
    polygon([b3, b2, r2, r3], '#a9c8e8', '#e8f4ff');
    polygon([b2, b1, r1, r2], '#7ea8d4', '#e8f4ff');
    polygon([r0, r1, r2, r3], '#dcecfa', '#ffffff');
  }
  // A gate: two posts, a lintel and a canopy, over glass doors.
  function drawGate(x, y, unit) {
    const point = (u, v, z) => [x + unit * (u + yOffset * v), y + unit * (xSlope * u + ySlope * v - z)];
    const face = (color, corners) => polygon(corners.map((p) => point(...p)), color, '#d7e6ff');
    face('#1f6f6a', [[-2.6, 0.6, 0], [-1.9, 0.6, 0], [-1.9, 0.6, 4.2], [-2.6, 0.6, 4.2]]);
    face('#1f6f6a', [[1.9, 0.6, 0], [2.6, 0.6, 0], [2.6, 0.6, 4.2], [1.9, 0.6, 4.2]]);
    face('#9fd9ee99', [[-1.9, 0.6, 0], [1.9, 0.6, 0], [1.9, 0.6, 3.6], [-1.9, 0.6, 3.6]]);
    face('#2fa59a', [[-3, -0.8, 4.2], [3, -0.8, 4.2], [3, 1.4, 4.2], [-3, 1.4, 4.2]]);
    face('#16524f', [[-3, 1.4, 4.2], [3, 1.4, 4.2], [3, 1.4, 4.9], [-3, 1.4, 4.9]]);
    face('#e5fff9', [[-3, -0.8, 4.9], [3, -0.8, 4.9], [3, 1.4, 4.9], [-3, 1.4, 4.9]]);
  }
  function drawStation(x, y, unit) {
    const point = (u, v, z) => [x + unit * (u + yOffset * v), y + unit * (xSlope * u + ySlope * v - z)];
    const face = (color, corners) => polygon(corners.map((p) => point(...p)), color, '#e8d8cc');
    face('#7a432c', [[-3, 2, 0], [3, 2, 0], [3, 2, 2.4], [-3, 2, 2.4]]);
    face('#a0573a', [[3, 2, 0], [3, -2, 0], [3, -2, 2.4], [3, 2, 2.4]]);
    face('#f0d9c9', [[-3, -2, 2.4], [3, -2, 2.4], [3, 2, 2.4], [-3, 2, 2.4]]);
  }
  const mixHex = (a, b, t) => {
    const n = (hex, i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
    return `rgb(${[0, 1, 2].map((i) => Math.round(n(a, i) + (n(b, i) - n(a, i)) * t)).join(',')})`;
  };
  const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  // One wall for the open hall across its fade: the roof's footprint, rising from the roof height to the interior
  // wall height, so the box never disappears or swaps for a different one.
  const hallWallRise = (roof) => roofHeight(roof) * (1 - opacity) + Math.min(18, 6 * scale * hallUnit) * opacity;
  // East 4-6 has no interior to open, so its top fades with zoom to show the stairs and walkways, keeping its walls.
  function closedTopAlpha(roof) {
    if (roof.key !== 'e456') return 1;
    const ratio = scale / fitScale(venueBounds);
    return reducedMotion.matches ? Number(ratio < 1.3 || 0.2) : 1 - 0.82 * smooth((ratio - 1) / 0.7);
  }
  // Screen-space [x1, y1, x2, y2] for every wall facing the viewer.
  function frontEdgeList(points) {
    const corners = points.map(screen);
    let area = 0;
    for (let i = 0; i < corners.length; i++) {
      const [ax, ay] = corners[i], [bx, by] = corners[(i + 1) % corners.length];
      area += ax * by - bx * ay;
    }
    const edges = [];
    for (let i = 0; i < corners.length; i++) {
      const [x1, y1] = corners[i], [x2, y2] = corners[(i + 1) % corners.length];
      if ((area > 0 ? 1 : -1) * (x2 - x1) < 0) edges.push([x1, y1, x2, y2]);
    }
    return edges;
  }
  // Doors on the walls where the entrances are (the same E1-E3, E7 and S1-S2 points the hall view labels). An entrance
  // that is not on a wall facing the viewer is skipped, and nothing is invented for halls without entrance data.
  function drawDoors(roof, rise) {
    const doors = (roof.entries || []).map(([u, v]) => ({
      point: projectFloor(locateWing(roof, [u, v])),
    }));
    drawWallDoors(roof.points, rise, doors);
  }
  function drawWallDoors(points, rise, doors) {
    const edges = frontEdgeList(points);
    for (const { point, width, height, freight } of doors) {
      const [px, py] = screen(point);
      let best = null;
      for (const [x1, y1, x2, y2] of edges) {
        const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
        const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (len * len)));
        const qx = x1 + dx * t, qy = y1 + dy * t, d = Math.hypot(px - qx, py - qy);
        if (!best || d < best.d) best = { d, qx, qy, tx: dx / len, ty: dy / len };
      }
      if (!best || best.d > Math.max(3, metreUp(width ? 5 : 14.5))) continue;
      const hw = Math.max(1, metreUp(width ? width / 2 : 4.1));
      const dh = height ? Math.min(rise * 0.85, metreUp(height)) : rise * 0.62;
      const at = (side, lift) => [best.qx + best.tx * hw * side, best.qy + best.ty * hw * side - lift];
      polygon([at(-1.18, 0), at(1.18, 0), at(1.18, dh * 1.08), at(-1.18, dh * 1.08)], '#c0d0eb');
      polygon([at(-1, 0), at(1, 0), at(1, dh), at(-1, dh)], freight ? '#526889' : '#17324d');
      if (freight) continue;
      ctx.beginPath();
      ctx.moveTo(...at(0, 0));
      ctx.lineTo(...at(0, dh));
      ctx.strokeStyle = '#8fb6d8';
      ctx.lineWidth = 1;
      ctx.stroke();
      polygon([at(-1.7, dh * 1.08), at(1.7, dh * 1.08), at(1.7, dh * 1.22), at(-1.7, dh * 1.22)], '#2fa59a', '#d7fff8');
    }
  }
  // phase: 'all' draws everything; 'back' only the walls behind the interior; 'front' the front walls and the top.
  function drawRoofBox(roof, rise, { topAlpha = 1, phase = 'all', fill = '#192a71', edge } = {}) {
    if (phase === 'back' || (phase === 'all' && topAlpha < 1)) drawEdges(roof.points, rise, fill, edge, 'back');
    if (phase === 'back') return;
    drawEdges(roof.points, rise, fill, edge, true);
    ctx.save();
    ctx.globalAlpha *= topAlpha;
    drawWindowBand(roof, rise);
    ctx.restore();
    drawDoors(roof, rise);
    ctx.save();
    ctx.globalAlpha *= topAlpha;
    polygon(roof.points.map(screen).map(([x, y]) => [x, y - rise]), roof.color, approaching === roof.key ? '#e5fa70' : '#aac2e7');
    drawRoofTop(roof, rise);
    drawHallName(roof, '#f8faff', rise);
    ctx.restore();
  }
  // What stands on a hall's roof, the same outside and in the floor views: plant boxes, the West halls' rooftop
  // area and the glass lid over the West Atrium.
  function drawRoofTop(roof, h) {
    drawRoofDetails(roof, h);
    if (roof.atriumFloor) drawAtriumRoof(roof.atriumFloor, h);
  }
  function drawAtriumRoof(points, h) {
    const lid = points.map(screen).map(([x, y]) => [x, y - h - metreUp(1)]);
    const apex = lid.reduce((sum, p) => [sum[0] + p[0] / lid.length, sum[1] + p[1] / lid.length - metreUp(4)], [0, 0]);
    for (let i = 0; i < lid.length; i++) polygon([lid[i], lid[(i + 1) % lid.length], apex], '#bfe6ff55', '#e3f4ff');
  }
  function drawDepthItem(item) {
    if (item.model) {
      drawFacilityModel(item.model);
      return;
    }
    if (item.slab) {
      ctx.save();
      ctx.globalAlpha = item.slab.alpha;
      slab(item.slab.points, item.slab.dy, Math.max(3, metreUp(1.5)), ...ABOVE_STYLE);
      ctx.restore();
      return;
    }
    if (item.tower) {
      drawTowerPyramids(item.tower);
      return;
    }
    const topAlpha = closedTopAlpha(item.roof);
    drawRoofBox(item.roof, roofHeight(item.roof), {
      topAlpha,
      edge: topAlpha < 0.98 ? `rgba(176,194,245,${1 - topAlpha})` : undefined,
    });
  }
  let frameItems = [],
    frameActive = -1;
  // Roofs and facility models share one back-to-front order. An open hall's interior is drawn inside that order, at the
  // open hall's slot, so its roof never jumps to a different layer when the fade starts.
  function layoutDepth() {
    const mean = (points) => points.map(screen).reduce((sum, p) => sum + p[1], 0) / points.length;
    const extra = [];
    if (level === '1F') {
      const { near, far } = aboveFades();
      for (const f of floorStack(-1)) {
        const alpha = f.k === 1 ? near : far;
        if (!lowAbove(f.neighbor) || alpha <= 0.01) continue;
        // decks are already in screen coordinates
        for (const points of f.decks) extra.push({ slab: { points, dy: f.dy, alpha }, y: points.reduce((sum, p) => sum + p[1], 0) / points.length });
      }
      const tower = Math.max(near, far);
      if (tower > 0.02) extra.push({ tower, y: Math.max(...TOWER_RECT_POINTS.map((p) => screen(projectFloor(p))[1])) });
    }
    frameItems = [
      ...roofs.map((roof) => ({ roof, y: mean(roof.points) })),
      ...frameFacilities.models.map((model) => ({ model, y: model.y })),
      ...extra,
    ].sort((a, b) => a.y - b.y);
    frameActive = opacity > 0 && activeWing ? frameItems.findIndex((item) => item.roof?.key === activeWing.key) : -1;
  }
  function activeWallStyle() {
    return { fill: mixHex('#192a71', '#536ac0', opacity), edge: `rgba(189,204,255,${opacity})` };
  }
  function drawActiveRoof() {
    if (frameActive < 0) return;
    ctx.save();
    ctx.globalAlpha = 1;
    const open = frameItems[frameActive].roof;
    drawRoofBox(open, hallWallRise(open), { topAlpha: 1 - opacity, phase: 'front', ...activeWallStyle() });
    for (let i = frameActive + 1; i < frameItems.length; i++) drawDepthItem(frameItems[i]);
    ctx.restore();
  }
  function drawVenue(opacity) {
    drawVenueRooms();
    // the hall boxes' shadows on the ground
    const shade = new Path2D();
    for (const roof of roofs) {
      const rise = roofHeight(roof), [sx, sy] = [SUN[0] * rise, SUN[1] * rise];
      const ring = roof.points.map(screen), high = ring.map(([x, y]) => [x + sx, y + sy]);
      addShadowRing(shade, high);
      for (let i = 0; i < ring.length; i++) {
        const j = (i + 1) % ring.length;
        addShadowRing(shade, [ring[i], ring[j], high[j], high[i]]);
      }
    }
    ctx.fillStyle = SHADOW;
    ctx.fill(shade);
    for (const link of connectors) {
      polygon(link.map(screen), '#28396f');
      polygon(
        link.map(screen).map(([x, y]) => [x, y - metreUp(5)]),
        '#7087b3',
        '#9db4d8',
      );
    }
    layoutDepth();
    const end = frameActive >= 0 ? frameActive : frameItems.length;
    for (let i = 0; i < end; i++) drawDepthItem(frameItems[i]);
    if (frameActive >= 0) {
      drawRoofBox(frameItems[frameActive].roof, hallWallRise(frameItems[frameActive].roof), { phase: 'back', ...activeWallStyle() });
    }
    const concourseAlpha = smooth((scale / fitScale(venueBounds) - 1.2) / 0.3);
    if (concourseAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha *= concourseAlpha;
      for (const [x, y, text] of concourseLabels) {
        mapText(text, screen(projectFloor([x, y])), '#e6eeff', 10);
      }
      ctx.restore();
    }
  }

  // Neighboring floors keep a fixed height above and below the current one, so they move with the map and never
  // slide against it while zooming. Floors below always show; floors above fade out as you zoom in on the current floor.
  // Every floor sits at its real height in metres, drawn at the same scale as the outside view, so the stack moves
  // with the map exactly and the buildings keep their real proportions. The heights are estimates: 2F is the deck
  // level (7 m); the West and South upper halls sit on the 1F halls; 6F-8F are inside the Conference Tower (58 m).
  const floorElevation = { OUT: 0, B1: -7, '1F': 0, '2F': 7, '3F': 13, '4F': 20, '5F': 27, '6F': 33, '7F': 39, '8F': 46 };
  const floorUnit = () => metreUp(1);
  function floorStack(direction) {
    if (level === 'OUT') return [];
    const index = venueFloorOrder.indexOf(level);
    const list = [];
    for (let k = 1; ; k++) {
      const neighbor = venueFloorOrder[index + (direction < 0 ? k : -k)];
      if (!neighbor) break;
      list.push({
        neighbor,
        k,
        dy: -(floorElevation[neighbor] - floorElevation[level]) * floorUnit(),
        decks: floors[neighbor].deck.map((points) => points.map(screen)),
      });
    }
    return list.reverse();
  }
  // 1 when fully zoomed out (every floor shows), 0 from the fit scale onward.
  function farFloors() {
    const ratio = scale / fitScale(floors[level].bounds);
    return reducedMotion.matches ? Number(ratio < 0.8) : Math.max(0, Math.min(1, (1 - ratio) / 0.25));
  }
  // A floor deck with walls: only the edges facing the viewer are drawn, so tall walls never paint over each other.
  function slab(points, dy, wall, top, side, edge, rim) {
    const moved = points.map(([x, y]) => [x, y + dy]);
    let area = 0;
    for (let i = 0; i < moved.length; i++) {
      const [ax, ay] = moved[i], [bx, by] = moved[(i + 1) % moved.length];
      area += ax * by - bx * ay;
    }
    const turn = area > 0 ? 1 : -1;
    for (let i = 0; i < moved.length; i++) {
      const [ax, ay] = moved[i], [bx, by] = moved[(i + 1) % moved.length];
      if (turn * (bx - ax) >= 0) continue; // outward normal (dy, -dx) must point down the screen
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.lineTo(bx, by + wall);
      ctx.lineTo(ax, ay + wall);
      ctx.closePath();
      ctx.fillStyle = side;
      ctx.fill();
      if (rim) {
        ctx.strokeStyle = rim;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
    ctx.beginPath();
    trace(moved);
    ctx.fillStyle = top;
    ctx.fill();
    ctx.strokeStyle = edge;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    return moved;
  }
  // Floors past the first neighbor get a short name at their right edge, so a full stack stays readable.
  function farLabel(name, moved, color) {
    const visible = moved.filter(([x, y]) => x > 25 && x < width - 70 && y > 30 && y < height - 30);
    if (!visible.length) return;
    const [x, y] = visible.reduce((best, point) => (point[0] > best[0] ? point : best));
    laneText(name, [x + 16, y], color, 10);
  }
  // The neighbor's long label hands over to the short stack label as the whole stack comes into view.
  function floorLabel(f, points, direction, text, nearColor, farColor) {
    const t = f.k === 1 ? smooth(farFloors() / 0.4) : 1;
    if (t < 0.99) {
      ctx.save();
      ctx.globalAlpha *= 1 - t;
      stackLabel(text, points, direction, nearColor);
      ctx.restore();
    }
    if (t > 0.01) {
      ctx.save();
      ctx.globalAlpha *= t;
      farLabel(f.neighbor, points, farColor);
      ctx.restore();
    }
  }
  let labelLanes = [];
  // Stack labels step aside from each other instead of piling up.
  function laneText(text, [x, y], color, size) {
    ctx.font = `700 ${size}px system-ui, sans-serif`;
    const half = ctx.measureText(text).width / 2 + 2;
    for (let tries = 0; tries < 6; tries++, y += size + 3) {
      if (labelLanes.some((l) => Math.abs(l.y - y) < size + 3 && Math.abs(l.x - x) < l.half + half)) continue;
      labelLanes.push({ x, y, half });
      mapText(text, [x, y], color, size);
      return;
    }
  }
  function stackLabel(text, moved, direction, color) {
    const visible = moved.filter(([x, y]) => x > 25 && x < width - 44 && y > 38 && y < height - 35);
    if (!visible.length) return;
    const [x, y] = visible.reduce((best, point) => (direction * (point[1] - best[1]) > 0 ? point : best));
    laneText(text, [x, y + direction * 16], color, 11);
  }
  function drawFloorContext() {
    stackInfo = new Map();
    labelLanes = [];
    // Below the current floor: solid, drawn first so the current floor sits on top of it. The first floor below
    // always shows; the rest appear when fully zoomed out.
    const far = farFloors();
    for (const f of floorStack(1)) {
      const alpha = f.k === 1 ? 1 : far;
      stackInfo.set(f.neighbor, { dy: f.dy, alpha });
      if (alpha <= 0.01) continue;
      ctx.save();
      ctx.globalAlpha = alpha;
      const placed = f.decks.map((points) => slab(points, f.dy, Math.max(3, metreUp(1.5)), '#1d2f8c', '#13206e', '#9db2f2', '#6f86d6'));
      floorLabel(f, placed.flat(), 1, `${f.neighbor} below`, '#dce9ff', '#c4d3ff');
      ctx.restore();
    }
    if (floorElevation[level] >= floorElevation['6F']) drawTowerPyramids(1, floorElevation[level] - 1);
  }
  // Elevators become glass shafts with a cab at every floor they serve; escalators and stairs become inclined boxes
  // with treads, side trusses and handrails, ending on a landing pad on the destination floor. Sizes follow the
  // floor spacing, so they stay locked to the map.
  function drawStackLinks() {
    const w = transportUnit();
    const iso = (x, y, u, v, z) => [x + w * (u + yOffset * v), y + w * (xSlope * u + ySlope * v) - z];
    const quad = (points, fill, edge) => polygon(points, fill, edge);
    for (const { type, x, y, connects } of transportLinks) {
      const served = (connects || []).map((name) => stackInfo.get(name)).filter((info) => info && info.alpha > 0.01);
      if (!served.length) continue;
      if (type === 'elevator') {
        // Levels from lowest to highest; each shaft segment fades with the end farther from the current floor.
        const levels = [{ z: 0, alpha: 1 }, ...served.map((info) => ({ z: -info.dy, alpha: info.alpha }))].sort((a, b) => a.z - b.z);
        const segments = levels.slice(1).map((next, i) => {
          const prev = levels[i];
          return { from: prev.z, to: next.z, alpha: Math.abs(next.z) >= Math.abs(prev.z) ? next.alpha : prev.alpha };
        });
        const face = (u0, v0, u1, v1, fill, seg) =>
          quad([iso(x, y, u0, v0, seg.from), iso(x, y, u1, v1, seg.from), iso(x, y, u1, v1, seg.to), iso(x, y, u0, v0, seg.to)], fill, '#e6f6ff');
        for (const seg of segments) {
          ctx.save();
          ctx.globalAlpha = seg.alpha;
          face(-1, -1, 1, -1, '#7fc4e655', seg);
          face(-1, -1, -1, 1, '#7fc4e655', seg);
          ctx.restore();
        }
        for (const { z, alpha } of levels) {
          if (z === 0) continue; // the base model already stands on this floor
          ctx.save();
          ctx.globalAlpha = alpha;
          // landing pad and cab at each floor served
          quad([iso(x, y, -1.6, -1.6, z), iso(x, y, 1.6, -1.6, z), iso(x, y, 1.6, 1.6, z), iso(x, y, -1.6, 1.6, z)], '#24366f', '#bfe3ff');
          quad([iso(x, y, -0.7, 0.7, z), iso(x, y, 0.7, 0.7, z), iso(x, y, 0.7, 0.7, z + w * 2.2), iso(x, y, -0.7, 0.7, z + w * 2.2)], '#f4fbff', '#33508f');
          quad([iso(x, y, 0.7, 0.7, z), iso(x, y, 0.7, -0.7, z), iso(x, y, 0.7, -0.7, z + w * 2.2), iso(x, y, 0.7, 0.7, z + w * 2.2)], '#9bc2e2', '#33508f');
          quad([iso(x, y, -0.7, -0.7, z + w * 2.2), iso(x, y, 0.7, -0.7, z + w * 2.2), iso(x, y, 0.7, 0.7, z + w * 2.2), iso(x, y, -0.7, 0.7, z + w * 2.2)], '#e4f4ff', '#33508f');
          ctx.restore();
        }
        for (const seg of segments) {
          ctx.save();
          ctx.globalAlpha = seg.alpha;
          face(-1, 1, 1, 1, '#a8dcf733', seg);
          face(1, -1, 1, 1, '#a8dcf733', seg);
          ctx.restore();
        }
        const roof = levels[levels.length - 1];
        ctx.save();
        ctx.globalAlpha = roof.alpha;
        quad([iso(x, y, -1, -1, roof.z), iso(x, y, 1, -1, roof.z), iso(x, y, 1, 1, roof.z), iso(x, y, -1, 1, roof.z)], '#d6f2ff99', '#ffffff');
        ctx.restore();
      } else {
        for (const info of served) {
          ctx.save();
          ctx.globalAlpha = info.alpha;
          const ex = x + Math.abs(info.dy) * 0.45, ey = y + info.dy;
          const dx = ex - x, dy = ey - y, length = Math.hypot(dx, dy) || 1;
          // The ramp's width runs along the map's depth axis.
          const o = [w * 1.25 * yOffset, w * 1.25 * ySlope];
          const at = (t, side, lift = 0) => [x + dx * t + o[0] * side, y + dy * t + o[1] * side - lift];
          const thickness = Math.max(2.5, w * 0.9);
          // truss side facing the viewer, then the tread surface
          quad([at(0, 1), at(1, 1), [...at(1, 1)].map((v, i) => (i ? v + thickness : v)), [...at(0, 1)].map((v, i) => (i ? v + thickness : v))], '#2b3a78', '#5f74c4');
          quad([at(0, 1), at(1, 1), at(1, -1), at(0, -1)], type === 'stairs' ? '#b8c6f0' : '#4f5f9a', '#e0e8ff');
          const steps = Math.max(5, Math.round(length / (type === 'stairs' ? 7 : 4)));
          for (let i = 1; i < steps; i++) {
            const t = i / steps;
            ctx.beginPath();
            ctx.moveTo(...at(t, 1));
            ctx.lineTo(...at(t, -1));
            ctx.strokeStyle = type === 'stairs' ? (i % 2 ? '#6f82c8' : '#e8eeff') : '#a9b6e8';
            ctx.lineWidth = type === 'stairs' ? Math.max(1.4, w * 0.5) : 1;
            ctx.stroke();
          }
          // handrails
          for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(...at(0, side, w * 1.1));
            ctx.lineTo(...at(1, side, w * 1.1));
            ctx.strokeStyle = type === 'stairs' ? '#ffe9a6' : '#ffe27a';
            ctx.lineWidth = Math.max(1.2, w * 0.35);
            ctx.stroke();
          }
          quad([iso(ex, ey, -1.6, -1.6, 0), iso(ex, ey, 1.6, -1.6, 0), iso(ex, ey, 1.6, 1.6, 0), iso(ex, ey, -1.6, 1.6, 0)], '#24366f', '#ffe27a');
          ctx.restore();
        }
      }
    }
  }
  // The Conference Tower: four inverted glass-and-titanium pyramids carry the 6F plate over the 2F entrance plaza.
  // The Conference Tower in a floor view: the outside view's model, standing on the 1F plane. From a tower floor
  // (6F-8F) only the part below that floor is drawn.
  function drawTowerPyramids(alpha, cap = 58) {
    if (alpha <= 0.02) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(0, (floorElevation[level] - floorElevation['1F']) * floorUnit());
    drawTowerOutdoor(cap);
    ctx.restore();
  }
  // How much the floors above show: the next floor up fades as you zoom in, the rest show only when zoomed out wide.
  function aboveFades() {
    const ratio = scale / fitScale(floors[level].bounds);
    const [fadeFrom, fadeTo2] = level === 'B1' ? [0.8, 1.4] : floorFade;
    const t = Math.max(0, Math.min(1, (ratio - fadeFrom) / (fadeTo2 - fadeFrom)));
    return { near: reducedMotion.matches ? Number(t === 0) : 1 - t * t * (3 - 2 * t), far: farFloors() };
  }
  // From 1F, floors above that are lower than the hall roofs (2F, 3F) are drawn in the halls' front-to-back order
  // (layoutDepth), so a hall in front of them hides them; higher floors hover above everything.
  const lowAbove = (name) => level === '1F' && floorElevation[name] < floorElevation['4F'];
  const ABOVE_STYLE = ['#9fd0ff8c', '#6aa3e8a0', '#f2f9ff', '#dff0ff'];
  function drawFloorsAbove() {
    const { near, far } = aboveFades();
    for (const f of floorStack(-1)) {
      const alpha = f.k === 1 ? near : far;
      stackInfo.set(f.neighbor, { dy: f.dy, alpha });
      if (alpha <= 0.01) continue;
      ctx.save();
      ctx.globalAlpha = alpha;
      let placed;
      if (lowAbove(f.neighbor)) placed = f.decks.map((points) => points.map(([x, y]) => [x, y + f.dy]));
      else {
        // A shadow on the floor underneath, then the raised slab with a bright rim, so it reads as hovering above.
        if (f.k === 1) for (const points of f.decks) polygon(points.map(([x, y]) => [x, y + metreUp(1)]), '#0a1450a0');
        placed = f.decks.map((points) => slab(points, f.dy, Math.max(3, metreUp(1.5)), ...ABOVE_STYLE));
      }
      floorLabel(f, placed.flat(), -1, `${f.neighbor} above`, '#ffffff', '#ffffff');
      ctx.restore();
    }
  }
  // The tower seen from B1-5F, and the 1F hall shells seen from 2F and 3F, standing on the 1F plane.
  function drawTowerFromFloor() {
    if (level === '1F' || floorElevation[level] >= floorElevation['6F']) return;
    const { near, far } = aboveFades();
    drawTowerPyramids(Math.max(near, far));
  }
  function drawHallShells() {
    if (level === '1F' || level === 'B1' || floorElevation[level] >= floorElevation['4F']) return;
    ctx.save();
    ctx.translate(0, (floorElevation[level] - floorElevation['1F']) * floorUnit());
    ctx.globalAlpha = 0.5;
    for (const roof of [...roofs].sort((a, b) => a.labelAt[1] - b.labelAt[1])) drawRoofBox(roof, roofHeight(roof), { topAlpha: 0.45 });
    ctx.restore();
  }

  function drawVenueRooms() {
    const palette = { walk: '#7794bb', hall: '#426d9c', room: '#5a7297', court: '#537d81', plaza: '#9db4cf' };
    const full = Math.max(2, metreUp(1.2));
    const { surfaces } = floors[level];
    for (const room of surfaces) {
      if (room.kind === 'deck') continue;
      if (room.kind === 'ground') {
        polygon(room.points.map(screen), '#21468f', '#335fae');
        continue;
      }
      const rise = room.kind === 'plaza' ? Math.max(1.5, metreUp(0.4)) : full;
      // on 2F the Entrance and Event Plazas are the same outdoor deck as the walkway from the station
      const deck = level === '2F' && room.kind === 'court';
      drawEdges(room.points, rise, deck ? DECK.side : '#253867', undefined, true);
      polygon(room.points.map(screen).map(([x, y]) => [x, y - rise]), deck ? DECK.top : palette[room.kind], deck ? DECK.edge : '#b3c7e9');
      const court = deck && sitePaths()?.courts.find((c) => c.label === room.label);
      if (court) {
        withGround(() => {
          ctx.save();
          ctx.clip(court.outline);
          ctx.strokeStyle = DECK.joint;
          ctx.lineWidth = 1.2 / scale;
          ctx.stroke(court.paving);
          ctx.restore();
        }, -rise);
      }
    }
    const rise = full;
    const labels = [];
    for (const { points, label } of surfaces) {
      if (!label) continue;
      const [x, baseY] = screen(points.reduce(([x, y], p) => [x + p[0] / points.length, y + p[1] / points.length], [0, 0]));
      if (x < 0 || x > width || baseY < 0 || baseY > height) continue;
      const anchor = baseY - rise;
      ctx.font = '700 11px system-ui, sans-serif';
      const half = ctx.measureText(label).width / 2 + 3;
      const cx = Math.max(half, Math.min(width - half, x));
      const y = [0, -16, 16, -32, 32].map(offset => anchor + offset).find(candidate =>
        candidate >= 13 && candidate <= height - 4 && !labels.some(other =>
          Math.abs(candidate - other.y) < 14 && Math.abs(cx - other.x) < half + other.half));
      if (y === undefined) continue;
      if (y !== anchor) {
        ctx.strokeStyle = '#95addd';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, anchor);
        ctx.lineTo(cx, y - (y > anchor ? 10 : -3));
        ctx.stroke();
      }
      mapText(label, [cx, y], '#f7faff', 11);
      labels.push({ x: cx, y, half });
    }
  }

  function drawTransport(type, x, y, unit) {
    const point = (u, v, z) => [x + unit * (u + yOffset * v), y + unit * (xSlope * u + ySlope * v - z)];
    const face = (color, corners, edge) => polygon(corners.map(p => point(...p)), color, edge);
    const line = (from, to, color) => {
      ctx.beginPath();
      ctx.moveTo(...point(...from));
      ctx.lineTo(...point(...to));
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(0.8, unit * 0.24);
      ctx.stroke();
    };
    if (type === 'elevator') {
      const low = -1.25, high = 1.25, roof = 4.2;
      face('#82d8ed', [[low, high, 0], [high, high, 0], [high, high, roof], [low, high, roof]], '#293e79');
      face('#5797ce', [[high, high, 0], [high, low, 0], [high, low, roof], [high, high, roof]], '#293e79');
      face('#c4f3fb', [[low, low, roof], [high, low, roof], [high, high, roof], [low, high, roof]], '#293e79');
      face('#bddff0', [[-0.86, high, 0.02], [0.86, high, 0.02], [0.86, high, 2.55], [-0.86, high, 2.55]], '#395795');
      line([0, high, 0.05], [0, high, 2.55], '#395795');
      line([-0.52, high, 3.15], [0.52, high, 3.15], '#24587b');
      return;
    }
    const a = -2.6, b = 2.6, half = 1.24, rise = 2.3, steps = 6;
    if (type === 'stairs') {
      for (let i = steps - 1; i >= 0; i--) {
        const left = a + (b - a) * i / steps, right = a + (b - a) * (i + 1) / steps;
        const lower = rise * i / steps, upper = rise * (i + 1) / steps;
        face('#667cb8', [[left, half, 0], [right, half, 0], [right, half, upper], [left, half, upper]]);
        face('#50679f', [[left, -half, lower], [left, half, lower], [left, half, upper], [left, -half, upper]]);
        face('#b4c2fe', [[left, -half, upper], [right, -half, upper], [right, half, upper], [left, half, upper]]);
      }
      return;
    }
    face('#465ba3', [[a, half, 0], [b, half, 0], [b, half, rise], [a, half, 0]], '#33468a');
    face('#8da6fc', [[a, -half, 0], [b, -half, rise], [b, half, rise], [a, half, 0]], '#33468a');
    for (let i = 1; i < steps; i++) {
      const u = a + (b - a) * i / steps, z = rise * i / steps;
      line([u, -half, z], [u, half, z], '#5865ae');
    }
    for (const side of [-half, half]) {
      line([a, side, 0], [a, side, 0.55], '#c4dbff');
      line([a, side, 0.55], [b, side, rise + 0.55], '#c4dbff');
      line([b, side, rise + 0.55], [b, side, rise], '#c4dbff');
    }
  }

  let frameFacilities = { models: [], chips: [] };
  // Models and chips are laid out once per frame: every on-screen stair, escalator, elevator and gate is drawn, while
  // chips (the small labels) step aside from each other.
  const transportUnit = () => Math.max(2.6, Math.min(16, metreUp(2.9)));
  function layoutFacilities() {
    markerHits.length = 0;
    transportLinks = [];
    frameFacilities = { models: [], chips: [] };
    const markers = floors[level].markers.map(({ type, point, index }) => {
      const [x, y] = screen(point);
      return { type, index, x, y, distance: Math.hypot(x - width / 2, y - height / 2) };
    }).filter(({ x, y }) => x >= 12 && x <= width - 12 && y >= 18 && y <= height - 8);
    // Keep the selected marker, then favor the sites closest to the camera.
    // Give the main entrance and C109 wayfinding markers priority over regular facilities.
    const main = ({ type, index }) => {
      if (venueLevels[level].facilities[index][5]?.startsWith('Main')) return 2;
      return Number(type === 'changing' || C109_ENTRY_HELP.has(type));
    };
    markers.sort((a, b) => Number(b.index === facilityIndex) - Number(a.index === facilityIndex) || main(b) - main(a) || a.distance - b.distance);
    const baseUnit = transportUnit();
    for (const { type, x, y, index } of markers) {
      const current = index === facilityIndex;
      const unit = current ? Math.max(5, baseUnit * 1.25) : baseUnit;
      const transport = type === 'stairs' || type === 'escalator' || type === 'elevator';
      const [, symbol, color] = venueFacilityTypes[type];
      // an entrance or C109 place says what it is ("East 7–8", "Main Gate", "Cosplay"); other chips show their symbol
      const icon = venueLevels[level].facilities[index][5] || symbol;
      ctx.font = '700 9px system-ui, sans-serif';
      const w = icon === symbol ? (icon.length === 3 ? 26 : 22) : Math.ceil(ctx.measureText(icon).width) + 10;
      const outdoorBig = level === 'OUT' && type === 'entry';
      if (transport) {
        transportLinks.push({ type, x, y, connects: venueLevels[level].facilities[index][4] });
        frameFacilities.models.push({ type, x, y, unit });
      } else if (outdoorBig) {
        const links = venueLevels.OUT.facilities[index][4];
        const deck = links?.length === 1 && links[0] === '2F' ? metreUp(layerMetres[1]) : 0;
        frameFacilities.models.push({ type, x, y: y - deck, unit: unit * 1.3, index });
      }
      const rise = transport ? unit * (type === 'elevator' ? 4.5 : 2.8) : outdoorBig ? unit * 7 : 0;
      const top = y - 16 - rise;
      const half = Math.max(13, w / 2 + 2, transport ? unit * 3.6 : 0);
      const bottom = y + (transport ? unit * 1.25 : 0);
      if (top < 0 || markerHits.some(m => Math.abs(x - m.x) < half + m.half && top < m.bottom + 3 && bottom > m.top - 3)) {
        // hidden by decluttering: fades out instead of vanishing
        frameFacilities.chips.push({ x, top, w, icon, color, current, key: `${level}:${index}`, visible: false });
        continue;
      }
      markerHits.push({ x, half, top, bottom, index });
      frameFacilities.chips.push({ x, top, w, icon, color, current, key: `${level}:${index}`, visible: true });
    }
  }
  function drawFacilityModel({ type, x, y, unit }) {
    if (type === 'stairs' || type === 'escalator' || type === 'elevator') drawTransport(type, x, y, unit);
    else if (type === 'entry') drawGate(x, y, unit);
    else drawStation(x, y, unit);
  }
  const chipFades = new Map();
  let chipAt = 0;
  function drawFacilityChips() {
    const now = performance.now();
    const step = reducedMotion.matches ? 1 : Math.min(50, Math.max(16, now - chipAt)) / 160;
    chipAt = now;
    const seen = new Set();
    let moving = false;
    for (const { x, top, w, icon, color, current, key, visible } of frameFacilities.chips) {
      seen.add(key);
      const fade = chipFades.get(key) ?? { alpha: 0 };
      const target = visible ? 1 : 0;
      fade.alpha += Math.max(-step, Math.min(step, target - fade.alpha));
      chipFades.set(key, fade);
      if (fade.alpha !== target) moving = true;
      if (fade.alpha <= 0.01) continue;
      ctx.save();
      ctx.globalAlpha *= fade.alpha;
      ctx.fillStyle = current ? '#f0ff90' : color;
      ctx.strokeStyle = '#d7e6ff';
      ctx.lineWidth = 1;
      ctx.fillRect(x - w / 2, top, w, 15);
      ctx.strokeRect(x - w / 2, top, w, 15);
      ctx.font = '700 9px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = current ? '#182951' : '#fff';
      ctx.fillText(icon, x, top + 11);
      ctx.restore();
    }
    for (const key of chipFades.keys()) if (!seen.has(key)) chipFades.delete(key);
    if (moving) schedule();
  }
  function drawFacilities() {
    layoutFacilities();
    for (const model of frameFacilities.models) drawFacilityModel(model);
    drawRoute();
    drawFacilityChips();
  }
  // A walking route (venueRoutes in venue.js): a station's legs, then a hall's legs. Each leg lies on its floor: in a
  // floor view the legs on that floor are bold and the others faint at their own floor's height; outside, street legs
  // are on the ground, deck and 2F legs at deck height, and legs inside a building are dashed.
  let route = null;
  const GRID_PER_METRE = 1.0736; // the OpenStreetMap fit's scale (tools/osm_site.mjs)
  function buildRoute(fromKey, toKey) {
    const from = venueRoutes.from[fromKey], to = venueRoutes.to[toKey];
    if (!from || !to || (to.only && !to.only.includes(fromKey))) return null;
    const legs = to.direct ? to.direct[fromKey] : [...from.legs, ...to.legs];
    let length = 0;
    for (const leg of legs) for (let i = 1; i < leg.points.length; i++) length += Math.hypot(leg.points[i][0] - leg.points[i - 1][0], leg.points[i][1] - leg.points[i - 1][1]);
    const metres = Math.round(length / GRID_PER_METRE / 10) * 10;
    return {
      legs, from: from.name, to: to.name, toKey, note: to.note, metres, minutes: Math.max(1, Math.round(metres / 75)),
      steps: legs.map(({ floor, inside, via, step }) => ({ floor, inside, text: via ? `${via}. ${step}` : step })),
    };
  }
  function fitRoute(legs) {
    const [[x0, x1], [y0, y1]] = boundsOf(legs.flatMap((leg) => leg.points.map(projectFloor)));
    const padX = (x1 - x0) * 0.12 + 40, padY = (y1 - y0) * 0.12 + 60;
    fit([[x0 - padX, x1 + padX], [y0 - padY, y1 + padY]], true);
  }
  function routeScreen(leg) {
    const lift = (floorElevation[leg.floor] - floorElevation[level]) * floorUnit();
    return leg.points.map((p) => {
      const [x, y] = ground(p);
      return [x, y - lift];
    });
  }
  function strokeLine(points, color, widthPx, dash = []) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const p of points.slice(1)) ctx.lineTo(...p);
    ctx.setLineDash(dash);
    ctx.strokeStyle = color;
    ctx.lineWidth = widthPx;
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // chevrons every so often along a screen polyline, pointing the way
  function drawChevrons(points, color) {
    let carry = 18;
    ctx.beginPath();
    for (let i = 1; i < points.length; i++) {
      const [x1, y1] = points[i - 1], [x2, y2] = points[i], len = Math.hypot(x2 - x1, y2 - y1);
      if (!len) continue;
      const ux = (x2 - x1) / len, uy = (y2 - y1) / len;
      for (let d = carry; d < len; d += 44) {
        const cx = x1 + ux * d, cy = y1 + uy * d;
        ctx.moveTo(cx - ux * 3.5 - uy * 3.5, cy - uy * 3.5 + ux * 3.5);
        ctx.lineTo(cx + ux * 2, cy + uy * 2);
        ctx.lineTo(cx - ux * 3.5 + uy * 3.5, cy - uy * 3.5 - ux * 3.5);
      }
      carry = (carry - len) % 44;
      if (carry < 0) carry += 44;
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  function routeTag(text, [x, y], fill, ink) {
    ctx.font = '700 10px system-ui, sans-serif';
    const w = ctx.measureText(text).width + 12;
    if (x < 0 || x > width || y < -20 || y > height + 20) return;
    const inset = Math.min(w / 2 + 4, width / 2);
    x = Math.max(inset, Math.min(width - inset, x));
    ctx.fillStyle = fill;
    ctx.strokeStyle = '#3a2600';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - 9, w, 17, 8);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = ink;
    ctx.fillText(text, x, y + 3.5);
  }
  function drawRoute() {
    if (!route) return;
    ctx.save();
    ctx.lineCap = ctx.lineJoin = 'round';
    const placed = route.legs.map((leg) => ({ leg, pts: routeScreen(leg), here: level === 'OUT' || leg.floor === level }));
    // faint legs on other floors first, then the bold legs on this floor (or every leg, outside)
    for (const { leg, pts, here } of [...placed.filter((p) => !p.here), ...placed.filter((p) => p.here)]) {
      ctx.globalAlpha = here ? 1 : 0.45;
      const dashed = !here || (level === 'OUT' && leg.inside);
      strokeLine(pts, '#3a2600', 9);
      strokeLine(pts, '#ffd23f', 5, dashed ? [9, 6] : []);
      if (here) drawChevrons(pts, '#5a3d00');
    }
    ctx.globalAlpha = 1;
    // where the route changes floor: a dashed riser and a tag saying how
    for (let i = 1; i < placed.length; i++) {
      const a = placed[i - 1].pts.at(-1), b = placed[i].pts[0];
      if (placed[i].leg.floor !== placed[i - 1].leg.floor) {
        strokeLine([a, b], '#ffd23f', 3, [4, 4]);
        if (placed[i].leg.via && (placed[i].here || placed[i - 1].here)) routeTag(placed[i].leg.via, [(a[0] + b[0]) / 2 + 4, (a[1] + b[1]) / 2], '#fff3c4', '#3a2600');
      }
    }
    const start = placed[0].pts[0], end = placed.at(-1).pts.at(-1);
    ctx.beginPath();
    ctx.arc(...start, 6, 0, 2 * Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#3a2600';
    ctx.stroke();
    routeTag(route.from, [start[0], start[1] + 18], '#ffffff', '#1b2853');
    ctx.beginPath();
    ctx.moveTo(...end);
    ctx.lineTo(end[0], end[1] - 22);
    ctx.strokeStyle = '#3a2600';
    ctx.lineWidth = 2;
    ctx.stroke();
    routeTag(route.to, [end[0], end[1] - 30], '#ffd23f', '#3a2600');
    ctx.restore();
  }
  function setRoute(fromKey, toKey) {
    route = fromKey && toKey ? buildRoute(fromKey, toKey) : null;
    if (!route) {
      schedule();
      return null;
    }
    measureViewport();
    setFloor('OUT', false);
    fitRoute(route.legs);
    return route;
  }
  function focusRouteStep(index) {
    const leg = route?.legs[index];
    if (!leg) return;
    setFloor(leg.inside ? leg.floor : 'OUT');
    fitRoute([leg]);
  }
  function setFloor(next, fitView = true) {
    if (!Object.hasOwn(floors, next) || next === level) return;
    level = next;
    stopTravel();
    approaching = null;
    setFocusedWing(null);
    clearOpacity();
    applyStagedHall();
    pins.length = markerHits.length = 0;
    facilityIndex = null;
    onFloor(level);
    onFacility(null);
    if (fitView) fit(floors[level].bounds);
  }

  function focusFacility(index, pan = true) {
    const marker = index === null ? null : floors[level].markers[index];
    if (index !== null && !marker) return;
    facilityIndex = index;
    if (marker && pan) {
      stopTravel();
      const currentBounds = floors[level].bounds;
      const wholeFloor = fitScale(currentBounds);
      scale = Math.max(1.7 * wholeFloor, Math.min(scale, 3 * wholeFloor));
      center = [...marker.point];
    }
    onFacility(index === null ? null : venueLevels[level].facilities[index], index);
    schedule();
  }

  function drawHallName(wing, color, rise = 0) {
    const roof = roofs.find((roof) => roof.key === wing.key);
    if (rise > 0 && (roof.key === 'e123' || roof.key === 'e456') && scale >= fitScale(venueBounds) * 1.55) {
      const first = roof.key === 'e123' ? 3 : 6;
      for (let i = 0; i < 3; i++) {
        const [x, y] = ground(locateWing(roof, [(i + 0.5) / 3, 0.45]));
        mapText(`East ${first - i}`, [x, y - rise], color, 11);
        if (roof.closed) mapText('Closed at C109', [x, y - rise + 12], '#ffd9ec', 9);
      }
      return;
    }
    const [x, y] = screen(roof.labelAt);
    mapText(roof.name, [x, y - rise], color, 12);
    // what C109 does with a hall that has no circles
    if (roof.note) mapText(roof.note, [x, y - rise + 13], '#ffd9ec', 9);
  }
  function mapText(text, [x, y], color, size) {
    if (x < 0 || x > width || y < 0 || y > height) return;
    ctx.font = `700 ${size}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#1a2b64';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  function drawEdges(points, rise, color, edge, cull = false) {
    // cull: false = every wall, true = walls facing the viewer, 'back' = walls facing away
    const corners = points.map(screen);
    let area = 0;
    for (let i = 0; i < corners.length; i++) {
      const [ax, ay] = corners[i], [bx, by] = corners[(i + 1) % corners.length];
      area += ax * by - bx * ay;
    }
    for (let i = 0; i < corners.length; i++) {
      const [x1, y1] = corners[i];
      const [x2, y2] = corners[(i + 1) % corners.length];
      if (cull) {
        const facing = (area > 0 ? 1 : -1) * (x2 - x1) < 0;
        if (cull === 'back' ? facing : !facing) continue;
      }
      polygon(
        [
          [x1, y1],
          [x2, y2],
          [x2, y2 - rise],
          [x1, y1 - rise],
        ],
        color,
        edge,
      );
    }
  }

  function drawHallFloor() {
    if (activeWing.atriumFloor) polygon(activeWing.atriumFloor.map(screen), '#7f9db4');
    polygon(activeWing.points.map(screen), '#3c55a4');
  }
  function drawHallStructures() {
    const features = c109VenueGeometry.interiors[activeWing.key];
    if (!features) return;
    for (const shape of features.structures) {
      slab(shape.map(ground), -metreUp(2.6), metreUp(2.6), '#8290ab', '#4a5b83', '#b1bee0');
    }
  }
  function drawHallOpenings() {
    const features = c109VenueGeometry.interiors[activeWing.key];
    if (!features) return;
    const columnWidth = Math.max(1.5, metreUp(0.6));
    for (const [x, y, wall] of features.pillars) {
      const [sx, sy] = ground([x, y]);
      const height = Math.max(2, metreUp(2.5));
      ctx.fillStyle = wall ? '#a0b4d5' : '#c5d4eb';
      ctx.fillRect(sx - columnWidth / 2, sy - height, columnWidth, height);
    }
    ctx.beginPath();
    for (const [a, b] of features.openings) {
      ctx.moveTo(...ground(a));
      ctx.lineTo(...ground(b));
    }
    ctx.strokeStyle = '#86e5d4';
    ctx.lineWidth = Math.max(1.5, metreUp(0.2));
    ctx.stroke();
  }

  function drawLandmarks() {
    if (atOverview()) return;
    if (activeWing.atriumFloor) {
      const label = projectFloor(locateWing(activeWing, [0.4375, 0.74]));
      mapText('Atrium', screen(label), '#f1faff', 14);
    }
    for (const [u, v, title] of activeWing.entries || []) {
      const point = projectFloor(locateWing(activeWing, [u, v]));
      mapText(title, screen(point), '#e6faff', 11);
    }
    const wcAlpha = smooth((scale * hallUnit - 1.3) / 0.3);
    if (wcAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha *= wcAlpha;
      for (const point of facilities.labels) mapText('WC', screen(point), '#f1faff', 10);
      ctx.restore();
    }
  }

  function drawCuts(sharp, canLoad) {
    let fadingTiles = false;
    const nearby = [];
    for (const cut of tableCuts) {
      const [x, y] = screen(cut.center);
      const margin = Math.max(cut.cell.w, cut.cell.h) * scale * hallUnit;
      if (x < -margin || y < -margin || x > width + margin || y > height + margin) continue;
      nearby.push({ cut, distance: Math.hypot(x - width / 2, y - height / 2) });
    }
    nearby.sort((a, b) => a.distance - b.distance);
    const wanted = new Set();
    const tileLimit = sharp ? 40 : 72;
    for (const { cut } of nearby) {
      let sprite = sharp && cut.large ? cut.large : cut.sprite;
      const { file } = sprite;
      if (wanted.size < tileLimit) wanted.add(file);
      if (canLoad && wanted.has(file) && !cutImages.has(file) && inflight < 8) {
        const image = new Image();
        const tile = { image, ready: false, pending: true };
        cutImages.set(file, tile);
        inflight++;
        image.src = file;
        image
          .decode()
          .then(() => {
            tile.ready = true;
            tile.readyAt = performance.now();
          })
          .catch(() => {})
          .finally(() => {
            tile.pending = false;
            inflight--;
            schedule();
          });
      }
      let tile = cutImages.get(file);
      if (!tile?.ready && sprite !== cut.sprite) {
        sprite = cut.sprite;
        tile = cutImages.get(sprite.file);
      }
      if (tile?.ready) {
        // a sharp tile fades in over the preview already on screen, so it never pops
        const age = tile.readyAt ? (performance.now() - tile.readyAt) / 220 : 1;
        if (age < 1) {
          if (overviewImage && cut.cell.preview != null) paintCut(ctx, overviewImage, previewSprite(cut.cell.preview), cut.cell);
          fadingTiles = true;
        }
        ctx.save();
        ctx.globalAlpha *= Math.min(1, age);
        paintCut(ctx, tile.image, sprite, cut.cell);
        ctx.restore();
      } else if (overviewImage && cut.cell.preview != null)
        paintCut(ctx, overviewImage, previewSprite(cut.cell.preview), cut.cell);
    }
    for (const [file, tile] of cutImages) {
      if (cutImages.size <= tileLimit + 20) break;
      if (!tile.pending && !wanted.has(file)) cutImages.delete(file);
    }
    if (fadingTiles) schedule();
  }

  function previewSprite(slot) {
    const { cols, rows } = overview;
    return { cols, rows, col: slot % cols, row: Math.floor(slot / cols) };
  }

  function paintCut(target, image, { cols, rows, col, row }, { x, y, w, h }) {
    const sw = image.naturalWidth / cols,
      sh = image.naturalHeight / rows;
    const turned = w > h;
    const size = Math.min((turned ? h : w) / sw, (turned ? w : h) / sh) * 0.9;
    target.save();
    target.translate(x + w / 2, y + h / 2);
    const transform = target.getTransform();
    if (turned) target.rotate(transform.b >= 0 ? -Math.PI / 2 : Math.PI / 2);
    else if (transform.d < 0) target.rotate(Math.PI);
    target.imageSmoothingQuality = 'high';
    target.drawImage(
      image,
      col * sw,
      row * sh,
      sw,
      sh,
      (-sw * size) / 2,
      (-sh * size) / 2,
      sw * size,
      sh * size,
    );
    target.restore();
  }

  function labelPlane(x, y) {
    ctx.save();
    ctx.transform(1, xSlope, yOffset * 0.85, ySlope * 1.45, x, y);
  }

  function drawLabel(text, x, y, w, h, color) {
    labelPlane(x, y);
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, 5);
    ctx.fillStyle = '#172552';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.fillStyle = '#f5f7ff';
    ctx.fillText(text, 0, 4, w - 12);
    ctx.restore();
  }

  function drawGenreLabels() {
    const placed = [];
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const slope = ySlope / yOffset;
    const signHeight = 26;
    for (const { text, color, anchor } of genreLabels) {
      const [x, y] = screen(anchor);
      const caption = text.toLocaleUpperCase();
      const w = Math.min(width * 0.58, 258, ctx.measureText(caption).width + 23);
      const lift = y - 36;
      const box = {
        left: x - w / 2 - 7,
        right: x + w / 2,
        top: lift - signHeight / 2 - (Math.abs(slope) * w) / 2 - 4,
        bottom: lift + signHeight / 2 + (Math.abs(slope) * w) / 2,
      };
      if (box.left < 6 || box.right > width - 6 || box.top < 48 || y > height - 6) continue;
      if (
        placed.some(
          (p) =>
            box.left < p.right + 5 &&
            box.right > p.left - 5 &&
            box.top < p.bottom + 4 &&
            box.bottom > p.top - 4,
        )
      )
        continue;
      placed.push(box);
      ctx.strokeStyle = '#ecf3ff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, lift + signHeight / 2);
      ctx.stroke();

      // The sign stands vertically with its baseline along the near edge of the tables.
      ctx.save();
      ctx.transform(1, slope, 0, 1, x, lift);
      const left = -w / 2,
        right = w / 2,
        top = -signHeight / 2,
        bottom = signHeight / 2;
      polygon(
        [
          [left, top],
          [left - 6, top - 7],
          [left - 6, bottom - 7],
          [left, bottom],
        ],
        '#162653',
      );
      polygon(
        [
          [left, top],
          [left - 6, top - 7],
          [right - 6, top - 7],
          [right, top],
        ],
        color,
      );
      ctx.fillStyle = '#223775';
      ctx.fillRect(left, top, w, signHeight);
      ctx.fillStyle = '#fff';
      ctx.fillText(caption, 0, 5, w - 15);
      ctx.restore();
    }
  }

  function worldAt(x, y) {
    const u = (x - width / 2) / scale + center[0],
      v = (y - height / 2) / scale + center[1];
    return [(0.49 * u + 0.83 * v) / 0.6892, (v - 0.24 * u) / 0.6892];
  }
  function cellPath(path, c) {
    path.rect(c.x + 0.13, c.y + 0.16, Math.max(0.2, c.w - 0.26), Math.max(0.2, c.h - 0.32));
  }
  // One raised block per booth, drawn over the shared table body so every booth reads as its own block.
  function addBoothFaces({ x, y, w, h }) {
    const [bx, by, bw, bh] = [x + 0.13, y + 0.16, Math.max(0.2, w - 0.26), Math.max(0.2, h - 0.32)];
    addTableFaces({ x: bx, y: by, w: bw, h: bh }, boothFaces, 2.6);
  }
  function addTableFaces({ x, y, w, h }, faces = tableFaces, depthUnits = 3.6) {
    const frontX = activeWing.turn ? x : x + w;
    const backX = activeWing.turn ? x + w : x;
    const frontY = activeWing.turn === 2 ? y : y + h;
    const backY = activeWing.turn === 2 ? y + h : y;
    const left = project(backX, frontY);
    const corner = project(frontX, frontY);
    const right = project(frontX, backY);
    const depth = depthUnits * hallUnit;
    for (const [path, start, end] of [
      [faces.front, left, corner],
      [faces.end, corner, right],
    ]) {
      path.moveTo(...start);
      path.lineTo(...end);
      path.lineTo(end[0], end[1] + depth);
      path.lineTo(start[0], start[1] + depth);
      path.closePath();
    }
    if (faces.lip) {
      const lip = depth * 0.28;
      faces.lip.moveTo(...left);
      faces.lip.lineTo(...corner);
      faces.lip.lineTo(corner[0], corner[1] + lip);
      faces.lip.lineTo(left[0], left[1] + lip);
      faces.lip.closePath();
    }
  }
  function measureViewport() {
    const nextWidth = canvas.clientWidth,
      nextHeight = canvas.clientHeight;
    if (!nextWidth || !nextHeight || (width === nextWidth && height === nextHeight)) return;
    const currentBounds = floors[level].bounds;
    const previousFit = width && height ? fitScale(currentBounds) : 0;
    width = nextWidth;
    height = nextHeight;
    if (previousFit && !movement && scale <= previousFit * 1.15) {
      scale *= fitScale(currentBounds) / previousFit;
    }
  }

  function placeFrontRow(cell, x, y, w, h) {
    if (activeWing.key !== 'w12' || cell.y < y + h - 20) return cell;
    // The catalog places front-wall booths across the opening. Keep their order on each wing.
    const [start, end] = cell.x < x + w / 2 ? [0, 0.25] : [0.625, 1];
    const sourceStart = cell.x < x + w / 2 ? 0 : 0.5;
    const squeeze = (end - start) * 2;
    return { ...cell, x: x + w * start + (cell.x - x - w * sourceStart) * squeeze, w: cell.w * squeeze };
  }

  function setData(...args) {
    const [id] = args;
    if (movement && approaching && id.endsWith('-' + approaching)) {
      stagedHall = args;
      schedule();
      return;
    }
    stagedHall = null;
    applyHall(...args);
  }

  let overviewSig = '';
  function applyHall(id, geometry, area, all, visible, options) {
    measureViewport();
    const sameHall = hall === id;
    if (hall !== id) {
      const firstView = !hall, previousWing = activeWing;
      hall = id;
      cells = [];
      bySpace = new Map();
      tables = new Path2D();
      tops = new Path2D();
      const svg = new DOMParser().parseFromString(geometry.svg, 'image/svg+xml');
      const [planX, planY, planW, planH] = svg.documentElement
        .getAttribute('viewBox')
        .split(/\s+/)
        .map(Number);
      const [x, y, w, h] = [planX, planY, planW, planH];
      const wing = roofs.find((wing) => id.endsWith('-' + wing.key));
      activeWing = wing;
      const [left, top, venueW, venueH] = wing.rect.map((n) => n * 5);
      const rotated = wing.turn === 1;
      const sx = (rotated ? venueH : venueW) / w;
      const sy = (rotated ? venueW : venueH) / h;
      if (rotated) placement = new DOMMatrix([0, -sx, sy, 0, left - y * sy, top + venueH + x * sx]);
      else if (wing.turn === 2)
        placement = new DOMMatrix([-sx, 0, 0, -sy, left + venueW + x * sx, top + venueH + y * sy]);
      else placement = new DOMMatrix([sx, 0, 0, sy, left - x * sx, top - y * sy]);
      inversePlacement = placement.inverse();
      hallUnit = Math.sqrt(sx * sy);
      tableFaces = { front: new Path2D(), end: new Path2D() };
      boothFaces = { front: new Path2D(), end: new Path2D(), lip: new Path2D() };
      const tableRects = Array.from(svg.querySelectorAll('rect[fill="#cfe3f7"]'), (r) => ({
        x: +r.getAttribute('x'),
        y: +r.getAttribute('y'),
        w: +r.getAttribute('width'),
        h: +r.getAttribute('height'),
      }));
      for (const source of tableRects) {
        if (wing.key === 'e7' && eastRowAStrips.has([source.x, source.y, source.w, source.h].join(','))) {
          continue;
        }
        const table = placeFrontRow(source, planX, planY, planW, planH);
        tables.rect(table.x, table.y, table.w, table.h);
        addTableFaces(table);
      }
      facilities = { path: new Path2D(), labels: [] };
      for (const [u, v, du, dv] of wing.service || []) {
        facilities.path.rect(planX + u * planW, planY + v * planH, du * planW, dv * planH);
      }
      for (const r of svg.querySelectorAll('rect[fill="#d9dee8"]')) {
        const [x, y, w, h] = ['x', 'y', 'width', 'height'].map((key) => +r.getAttribute(key));
        facilities.path.rect(x, y, w, h);
        facilities.labels.push(project(x + w / 2, y + h / 2));
      }
      labels = Array.from(svg.querySelectorAll('.isle-label'), (t) => ({
        xy: project(+t.getAttribute('x'), +t.getAttribute('y')),
        text: t.textContent.trim(),
      })).filter((label) => wing.key !== 'e7' || label.text !== 'A');
      if (wing.key === 'e7') {
        for (const [u, v] of [
          [0.37, 0.028],
          [0.043, 0.67],
          [0.84, 0.66],
        ]) {
          labels.push({ xy: project(u * planW, v * planH), text: 'A' });
        }
      }
      for (const row of all) {
        const [px, py] = row.px;
        const [x, y, w, h] = area?.cells?.[row.s] || [px - 3, py - 2, 6, 4];
        const source = { x, y, w, h, s: row.s, key: row.key, preview: row.all.cutPreview };
        const aligned = wing.key === 'e7' && eastRowACell(source.s, planW, planH);
        const c = aligned ? { ...source, ...aligned } : placeFrontRow(source, planX, planY, planW, planH);
        cells.push(c);
        bySpace.set(c.s, c);
        cellPath(tops, c);
        addBoothFaces(c);
        // Wall-side booths can sit outside the plan's table islands.
        if (
          aligned ||
          !tableRects.some((t) => px >= t.x && px <= t.x + t.w && py >= t.y && py <= t.y + t.h)
        ) {
          addTableFaces(c);
        }
      }
      bounds = wing.bounds;
      if (previousWing !== wing) clearOpacity();
      if (level === '1F') {
        if (firstView) fit(venueBounds);
        else if (focusedWing && focusedWing !== wing && performance.now() >= noFlyUntil) {
          // a hall that finishes loading after the zoom moved on to another one must not fly the camera back
          setFocusedWing(wing);
          fit(bounds, true);
        }
      }
      approaching = null;
    }
    const prior = { layer: overviewLayer, image: overviewImage, sig: overviewSig, file: overview?.file };
    hallLayer = null;
    overviewLayer = overviewImage = overviewJob = null;
    overview = options.overview;
    matches = new Set(visible.map((r) => r.s));
    filtered = options.filtered;
    selected = options.selected;
    favorites = [];
    colorPaths = new Map();
    visited = [];
    tableCuts = [];
    const groups = new Map();
    for (const c of cells) {
      if (!matches.has(c.s)) continue;
      const sprite = options.cut && options.cut(c.s);
      if (sprite) tableCuts.push({ cell: c, sprite, large: options.cut(c.s, true), center: point(c) });
      if (options.favorite(c.key)) favorites.push(c);
      if (options.visited(c.key)) visited.push(c);
      const color = options.color(c.s);
      if (color) {
        if (!colorPaths.has(color)) colorPaths.set(color, new Path2D());
        cellPath(colorPaths.get(color), c);
      }
      const genre = options.genre(c.s);
      if (genre) {
        if (!groups.has(genre.id)) groups.set(genre.id, { genre, points: [] });
        groups.get(genre.id).points.push(point(c));
      }
    }
    // The same hall with the same cuts keeps its wide-view artwork instead of rebuilding it (which blinks).
    overviewSig = `${tableCuts.length}:${tableCuts[0]?.cell.s}:${tableCuts.at(-1)?.cell.s}`;
    if (sameHall && prior.layer && prior.sig === overviewSig && prior.file === options.overview?.file) {
      overviewLayer = prior.layer;
      overviewImage = prior.image;
    }
    // Anchor each label to an actual booth near the center of the visible genre.
    genreLabels = [...groups.values()]
      .sort((a, b) => b.points.length - a.points.length)
      .map(({ genre, points }) => {
        const center = points.reduce(
          ([x, y], p) => [x + p[0] / points.length, y + p[1] / points.length],
          [0, 0],
        );
        const distance = (p) => Math.hypot(p[0] - center[0], p[1] - center[1]);
        return {
          text: (options.english ? genre.en : genre.ja) || genre.ja || genre.en,
          color: genre.color,
          anchor: points.reduce((best, p) => (distance(p) < distance(best) ? p : best)),
        };
      })
      .filter((label) => label.text && label.color);
    schedule();
  }
  function applyZoom(next, x, y) {
    const old = scale;
    scale = next;
    center = [
      center[0] + (x - width / 2) * (1 / old - 1 / scale),
      center[1] + (y - height / 2) * (1 / old - 1 / scale),
    ];
  }
  function zoomBy(factor, x, y, smooth = true) {
    if (!(factor > 0) || !Number.isFinite(factor)) return;
    measureViewport();
    if (!width || !height) return;
    x ??= width / 2;
    y ??= height / 2;
    const target = level === '1F' && factor > 1 ? roofAt(x, y) : null;
    const from = zoomGoal ? zoomGoal.scale : scale;
    stopTravel();
    const fit = fitScale(floors[level].bounds);
    const max = level === '1F' ? 28 / hallUnit : fit * 10;
    const goal = Math.max(fit * 0.55, Math.min(max, from * factor));
    if (target && target !== focusedWing && !movement && goal >= revealRange(target)[0] * 0.65) {
      noFlyUntil = performance.now() + 5000;
      enterWing(target, false);
    }
    const closing = !target && focusedWing && goal < from && goal < revealRange(focusedWing)[0] * 0.5;
    if (smooth && !reducedMotion.matches) zoomGoal = { scale: goal, x, y, closing };
    else {
      applyZoom(goal, x, y);
      if (closing) closeHall();
    }
    schedule();
  }
  function fitScale(target) {
    return 0.9 * Math.min(width / (target[0][1] - target[0][0]), height / (target[1][1] - target[1][0]));
  }
  // The floors above fade out over this zoom range (relative to the venue fit); the hall fades in only after it.
  const floorFade = [1.2, 2.3];
  function revealRange(wing) {
    const venueFit = fitScale(venueBounds), hallFit = fitScale(wing.bounds);
    const start = Math.max(venueFit * floorFade[1], hallFit * 0.52);
    const end = Math.max(venueFit * (floorFade[1] + 0.8), hallFit * 0.89, start + venueFit * 0.5);
    return [start, end];
  }
  function revealAmount(wing, at = scale) {
    const [start, end] = revealRange(wing);
    const amount = Math.max(0, Math.min(1, (at - start) / (end - start)));
    return reducedMotion.matches ? Number(amount > 0) : amount * amount * (3 - 2 * amount);
  }
  // While the open hall is the one in focus it fades by zoom alone, exactly like the floors above: a smoothstep of the
  // (already eased) scale with no timer of its own. Only a change of hall slews, so it never pops.
  function updateOpacity(now, target, byZoom) {
    const gap = now - fadeAt;
    const step = reducedMotion.matches ? 1 : (!fadeAt || gap > 100 ? 16 : gap) / revealTime;
    fadeAt = now;
    // A hall that finishes loading after the zoom has already passed its fade range fades in over a moment instead of
    // popping: only a target within reach of the current opacity is followed directly.
    opacity = byZoom && Math.abs(target - opacity) < 0.15 ? target : opacity + Math.max(-step, Math.min(step, target - opacity));
    if (opacity !== target) schedule();
  }
  function clearOpacity() {
    opacity = fadeAt = 0;
  }
  function setFocusedWing(wing) {
    if (focusedWing === wing) return;
    focusedWing = wing;
    onHallView(wing?.key || '');
  }
  function closeHall() {
    approaching = null;
    setFocusedWing(null);
  }
  function resetView() {
    if (level === '1F') closeHall();
    fit();
  }
  function atOverview() {
    return scale <= fitScale(venueBounds) * 1.15;
  }
  function fit(target = floors[level].bounds, animate = false) {
    measureViewport();
    if (!width || !height) return;
    const to = target.map(([a, b]) => (a + b) / 2);
    const targetScale = fitScale(target);
    stopTravel();
    if (animate && !reducedMotion.matches) {
      movement = { start: performance.now(), from: [...center], to, scale, targetScale };
      travelDeadline = setTimeout(finishTravel, travelTime);
    } else {
      center = to;
      scale = targetScale;
    }
    schedule();
  }
  function changeFloor(next) {
    if (!Object.hasOwn(floors, next) || next === level) return;
    measureViewport();
    if (reducedMotion.matches || !width || !height || canvas.hidden || (!hall && level === '1F')) {
      setFloor(next);
      return;
    }
    // Keep the camera anchored in the venue as the destination floor becomes the reference plane.
    const [x, y] = center;
    const offset = metreUp(floorElevation[next] - floorElevation[level]) / scale;
    setFloor(next, false);
    measureViewport();
    center = [x, y + offset];
    // A booth close-up is too tight for moving between floors.
    scale = Math.min(scale, fitScale(venueBounds));
    fit(floors[next].bounds, true);
  }
  function select(s, focus) {
    if (focus) applyStagedHall();
    selected = s;
    const c = bySpace.get(s);
    if (c && focus) {
      stopTravel();
      setFocusedWing(activeWing);
      scale = Math.max(scale, 3 / hallUnit);
      center = point(c);
      center[1] += (height * 0.14) / scale;
    }
    schedule();
    return c ? { sx: screen(point(c))[0], w: width } : null;
  }
  function enterWing(roof, fly = true) {
    if (!roof || !activeWing) return;
    setFloor('1F');
    focusFacility(null, false);
    stagedHall = null;
    setFocusedWing(roof);
    approaching = fly && roof !== activeWing ? roof.key : null;
    if (fly) fit(roof === activeWing ? bounds : roof.bounds, true);
    onHall(roof.key);
  }

  function insideFootprint(vertices, x, y) {
    let inside = false;
    for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
      const [ax, ay] = vertices[i], [bx, by] = vertices[j];
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    }
    return inside;
  }

  function roofAt(x, y, openingOnly = false) {
    for (const roof of roofs) {
      if (roof.closed || (openingOnly && roof === activeWing && focusedWing === roof && opacity >= 0.5)) continue;
      const vertices = roof.points.map(screen);
      if (insideFootprint(vertices, x, y) ||
          ((roof !== activeWing || opacity < 1) && insideFootprint(vertices, x, y + roofHeight(roof)))) return roof;
    }
    return null;
  }

  function tap(x, y) {
    const pin = pins
      .slice()
      .reverse()
      .find((p) => Math.hypot(x - p.x, y - p.y) < 11);
    const marker = !pin && markerHits.find(m => Math.abs(x - m.x) <= m.half && y >= m.top && y <= m.bottom);
    if (marker) {
      focusFacility(marker.index, false);
      return;
    }
    if (facilityIndex !== null) focusFacility(null, false);
    if (level !== '1F' || !activeWing) return;
    const roof = !pin && roofAt(x, y, true);
    if (roof) {
      enterWing(roof);
      return;
    }
    if (!opacity || focusedWing !== activeWing) return;
    if (!pin && !insideFootprint(activeWing.points.map(screen), x, y)) {
      onPick('', hall);
      return;
    }
    const [venueX, venueY] = worldAt(x, y);
    const { x: a, y: b } = inversePlacement.transformPoint({ x: venueX, y: venueY });
    let cell;
    for (const c of cells) {
      if (!matches.has(c.s) || a < c.x || a > c.x + c.w || b < c.y || b > c.y + c.h) continue;
      if (!cell || c.w * c.h < cell.w * cell.h) cell = c;
    }
    const s = pin?.s || cell?.s || '';
    onPick(s === selected ? '' : s, hall);
  }
  const pointers = new Map();
  let moved = false,
    start;
  function local(e) {
    const r = canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }
  function gesture() {
    const [a, b] = pointers.values();
    return b ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(a[0] - b[0], a[1] - b[1])] : [...a, 0];
  }
  canvas.onpointerdown = (e) => {
    if (e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, local(e));
    if (pointers.size === 1) {
      start = local(e);
      moved = false;
    } else moved = true;
  };
  canvas.onpointermove = (e) => {
    if (!pointers.has(e.pointerId)) return;
    const before = gesture();
    pointers.set(e.pointerId, local(e));
    const after = gesture();
    if (!moved && Math.hypot(after[0] - start[0], after[1] - start[1]) < 4) return;
    moved = true;
    stopTravel();
    if (before[2] && after[2]) zoomBy(after[2] / before[2], before[0], before[1], false);
    center[0] -= (after[0] - before[0]) / scale;
    center[1] -= (after[1] - before[1]) / scale;
    schedule();
  };
  canvas.onpointerup = (e) => {
    if (!pointers.delete(e.pointerId)) return;
    if (!moved) tap(...local(e));
  };
  canvas.onlostpointercapture = canvas.onpointercancel = (e) => {
    pointers.delete(e.pointerId);
    moved = true;
  };
  // Web-map input: any scroll or pinch zooms about the pointer, a drag pans, a double click zooms in. A trackpad's
  // small, frequent deltas zoom directly so they never lag; a mouse wheel's large notches glide.
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const [px, py] = local(e);
      const lines = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1;
      const delta = Math.max(-120, Math.min(120, (e.deltaY || e.deltaX) * lines)) * (e.ctrlKey ? 3 : 1);
      const notch = !e.ctrlKey && (e.deltaMode !== 0 || Math.abs(e.deltaY) >= 40);
      zoomBy(Math.exp(-Math.max(-300, Math.min(300, delta)) * 0.004), px, py, notch);
    },
    { passive: false },
  );
  canvas.addEventListener('dblclick', (e) => {
    e.preventDefault();
    zoomBy(2, ...local(e));
  });
  let gestureScale = 1;
  canvas.addEventListener('gesturestart', (e) => {
    e.preventDefault();
    gestureScale = 1;
  });
  canvas.addEventListener('gesturechange', (e) => {
    e.preventDefault();
    const [px, py] = local(e);
    zoomBy(e.scale / gestureScale, px, py, false);
    gestureScale = e.scale;
  });
  canvas.onkeydown = (e) => {
    const offsets = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (offsets[e.key]) {
      stopTravel();
      const [x, y] = offsets[e.key];
      center[0] += (x * 55) / scale;
      center[1] += (y * 55) / scale;
      schedule();
    } else if (['+', '=', '-'].includes(e.key)) zoomBy(e.key === '-' ? 1 / 1.5 : 1.5);
    else if (e.key === 'Home') resetView();
    else if (/^[1-4]$/.test(e.key) && activeWing)
      enterWing(roofs.filter((roof) => !roof.closed)[Number(e.key) - 1]);
    else return;
    e.preventDefault();
  };
  new ResizeObserver(schedule).observe(canvas);
  return {
    setData,
    setFloor: changeFloor,
    setRoute,
    focusRouteStep,
    focusFacility,
    focusFacilityOnFloor: (floor, index) => {
      setFloor(floor);
      focusFacility(index);
    },
    focusHall: (key) => enterWing(roofs.find((roof) => roof.key === key && !roof.closed)),
    select,
    zoomBy,
    zoomReset: resetView,
  };
}
