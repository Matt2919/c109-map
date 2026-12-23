// Every way between floors, in one list: venueFlights and venueLifts in venue.js, and the outdoor stairs. Each is drawn once,
// at its real height, and every floor it stops at gets its marker from here.
const isoFlights = (() => {
  const name = (kind, [x, y]) => kind === 'ramp' ? 'Vehicle ramp · not for visitors' : y > 600 ? 'Yagura Bridge stairs' : 'Rooftop Exhibition Area · outdoor stairs to the plaza';
  const outside = [
    ['stairs', '2F', [486.6, 604.9], '1F', [486.6, 618], 5.2], ['stairs', '2F', [541, 605], '1F', [550.4, 614.4], 4.4],
    ['stairs', '2F', [580, 604], '1F', [570.6, 613.4], 4.8], ['stairs', '2F', [662, 604.2], '1F', [649, 607], 4],
  ];
  return [
    ...c109VenueStructure.stairs.map(([kind, from, p, to, q, width, outdoor]) => ({ kind, from, p, to, q, width, outdoor, name: name(kind, p), marked: kind !== 'ramp' && p[1] < 600 })),
    ...outside.map(([kind, from, p, to, q, width]) => ({ kind, from, p, to, q, width, outdoor: true, name: 'East Halls exterior stairs' })),
    ...venueFlights.map(([kind, title, [from, ...p], [to, ...q], width, via]) => ({ kind, from, p, to, q, width, via, outdoor: false, name: title, marked: true })),
  ];
})();
for (const flight of isoFlights) {
  if (!flight.marked) continue;
  const { kind, from, p, to, q, name } = flight;
  flight.entries = [[from, p, to], [to, q, from]].map(([floor, [x, y], other]) => {
    const entry = [kind, x, y, name, [other]];
    venueLevels[floor].facilities.push(entry);
    return [floor, entry];
  });
}
const isoLifts = venueLifts.map(([name, x, y, stops]) => ({
  name, point: [x, y], stops,
  entries: stops.map(floor => {
    const entry = ['elevator', x, y, name, stops.filter(other => other !== floor)];
    venueLevels[floor].facilities.push(entry);
    return [floor, entry];
  }),
}));
// Where a stair or escalator lets you out, for the label at its far end.
function isoPlace(floor, [x, y]) {
  if (floor === '3F') return x < 530 ? 'restaurant' : 'South lobby';
  if (floor === '4F') return x > 845 ? (y > 205 ? 'South lobby' : y > 120 ? 'South 3' : 'South 4') : x < 760 ? 'West 3' : y > 400 ? 'West rooftop' : 'West 4';
  if (floor === '6F' || floor === '7F') return 'Conference Tower';
  if (y > 595) return floor === '1F' ? 'street' : 'plaza deck';
  if (x < 530) return 'East Galleria';
  if (x > 845) return y > 205 ? 'South lobby' : floor === '1F' ? (y > 121 ? 'South 1' : 'South 2') : 'South Concourse';
  if (floor === '1F') return x < 660 ? 'Restaurant Avenue' : y < 420 ? 'West Atrium' : x < 730 ? 'Reception Hall' : 'Central Terminal';
  return x < 660 ? 'North Concourse' : y < 430 && x < 800 ? 'South Concourse' : x < 736 ? 'Entrance Hall' : 'Entrance Plaza';
}
// The opening in the upper floor that a flight comes up through, reaching past its foot so the landing below shows.
function isoOpenings(floor) {
  return isoFlights.filter(({ kind, from, to }) => kind !== 'ramp' && (from === floor ? isoHeight[to] < isoHeight[floor] : to === floor && isoHeight[from] < isoHeight[floor]))
    .filter(({ from, p, q }) => { const top = from === floor ? p : q, foot = from === floor ? q : p, mid = [0, 1].map(i => top[i] * 0.7 + foot[i] * 0.3); return !isoVoids(floor).some(hole => isoInside(mid, hole)); })
    .map(({ from, p, q, width }) => {
      const [top, foot] = from === floor ? [p, q] : [q, p];
      const length = Math.hypot(foot[0] - top[0], foot[1] - top[1]);
      const reach = by => foot.map((v, axis) => v + (v - top[axis]) / length * by);
      const wide = width * gridPerMetre + 0.7;
      return [isoSegment(top, reach(3.4), wide), isoSegment(top, foot, wide)];
    });
}

function buildIsometricConnections(scene) {
  const T = C109Three;
  const models = [], byFacility = new Map(), byFloor = new Map();
  const goesUp = '#e7fa85', goesDown = '#ffb35c';
  const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const between = (a, b, t) => a.map((value, i) => value + (b[i] - value) * t);
  const rectAt = (x, y, w, h) => rectangle([x - w / 2, y - h / 2, w, h]);

  // The part of a flight that a floor or a building hides still shows, faintly, where it runs. The mesh is drawn a second
  // time, only where something nearer is already on the screen (depthFunc 6, "greater"), and before the flights themselves,
  // so it cannot shine through its own steps. The numbers are Three.js constants that the bundled build does not name.
  const hiddenPart = opacity => new T.MeshBasicMaterial({
    vertexColors: true, side: T.DoubleSide, forceSinglePass: true, opacity, depthWrite: false, depthFunc: 6,
    blending: 5, blendEquation: 100, blendSrc: 204, blendDst: 205, // custom blending keeps it in the solid pass
    stencilWrite: true, stencilRef: 2, stencilFunc: 517, stencilZPass: 7681,
  });
  const hiddenFlight = hiddenPart(0.42), hiddenSign = hiddenPart(0.8);
  function addHidden(model, mesh, floors, material) {
    mesh.userData.order = 3;
    const ghost = new T.Mesh(mesh.geometry, material);
    ghost.userData.hiddenPart = true;
    ghost.renderOrder = 2;
    model.group.add(ghost);
    model.hidden.push({ mesh: ghost, floors });
  }
  function makeModel(kind, points, title, outdoor = false) {
    const group = new T.Group();
    const stops = new Map(points);
    const idxs = [...stops.keys()].map(f => venueFloorOrder.indexOf(f)).filter(i => i >= 0);
    const minFloorIdx = idxs.length ? Math.min(...idxs) : -1;
    const maxFloorIdx = idxs.length ? Math.max(...idxs) : -1;
    const model = { kind, title, group, stops, entries: new Map(), landings: new Map(), signs: new Map(), flights: [], hidden: [], outdoor, minFloorIdx, maxFloorIdx };
    models.push(model);
    for (const floor of stops.keys()) {
      if (!byFloor.has(floor)) byFloor.set(floor, []);
      byFloor.get(floor).push(model);
    }
    scene.add(group);
    return model;
  }
  function linkMarkers(model, entries = []) {
    for (const [floor, entry] of entries) {
      model.entries.set(floor, entry);
      byFacility.set(entry, [model]);
    }
  }
  // Arrows that stand on a connection and show which way it leads from one floor. Only the floor you look at shows its own.
  function addSign(model, floor, builder) {
    const mesh = builder.mesh();
    mesh.userData.connection = model;
    mesh.userData.sign = true;
    model.group.add(mesh);
    model.signs.set(floor, mesh);
    addHidden(model, mesh, [floor], hiddenSign);
  }
  function chevrons(builder, start, end, low, high, size, paint, lift) {
    const run = distance(start, end), count = Math.max(1, Math.min(9, Math.round(run / 6)));
    const along = [(end[0] - start[0]) / run, (end[1] - start[1]) / run], side = [-along[1], along[0]];
    const height = t => low + (high - low) * t + lift;
    for (let i = 0; i < count; i++) {
      const tip = (i + 0.5) / count + size * 0.4 / run, back = tip - size * 0.8 / run;
      const at = (t, across) => [0, 1].map(axis => start[axis] + (end[axis] - start[axis]) * t + side[axis] * across);
      for (const sign of [-1, 1]) builder.strip([at(back, sign * size * 0.62), at(tip, 0)], size * 0.36, [height(back), height(tip)], paint, 0.3);
    }
  }
  function addPart(model, builder, floors, glass) {
    const mesh = builder.mesh();
    mesh.userData.connection = model;
    if (glass) mesh.userData.glass = glass;
    model.group.add(mesh);
    if (floors.length === 1) model.landings.set(floors[0], mesh);
    else {
      const idxs = floors.map(f => venueFloorOrder.indexOf(f));
      model.flights.push({ mesh, floors, lowIdx: Math.min(...idxs), highIdx: Math.max(...idxs) });
      if (!glass) addHidden(model, mesh, floors, hiddenFlight);
    }
  }

  function makeStair(kind, firstFloor, a, secondFloor, b, width, outdoor, title, via = []) {
    const pairs = [[firstFloor, a], [secondFloor, b]].sort((p, q) => isoHeight[p[0]] - isoHeight[q[0]]);
    const [[lower, start], [upper, end]] = pairs, low = isoHeight[lower], high = isoHeight[upper];
    if (distance(start, end) < 0.1 || high <= low) return null;
    const model = makeModel(kind, [[lower, start], [upper, end]], title, outdoor), builder = isoMeshBuilder();
    const isEsc = kind === 'escalator', rail = '#eef5fc', glass = '#98c4eb', thickness = width * gridPerMetre;
    // The way up as points with a height. A stair that climbs more than 11 m gets a landing in the middle.
    let path = [[start, low], ...via.map(([x, y, h]) => [[x, y], h]), [end, high]];
    if (!isEsc && kind !== 'ramp' && high - low >= 11 && path.length === 2) path = [path[0], [between(start, end, 0.46), (low + high) / 2], [between(start, end, 0.54), (low + high) / 2], path[1]];
    const legs = path.slice(1).map(([q, to], i) => ({ p: path[i][0], from: path[i][1], q, to, span: distance(path[i][0], q) }));
    const wayOf = ({ p, q, span }) => [(q[0] - p[0]) / span, (q[1] - p[1]) / span];
    for (const [i, leg] of legs.entries()) {
      const { p, q, from, to, span } = leg, dh = to - from, way = wayOf(leg), side = [-way[1], way[0]];
      const shift = by => pt => [pt[0] + side[0] * by, pt[1] + side[1] * by];
      if (kind === 'ramp') builder.strip([p, q], thickness, [from, to], '#b9bdc2', 0.44);
      else if (dh < 0.1) {
        // A landing: a flat slab on two posts, as wide as the flights that meet on it. Two that meet at a corner overlap
        // there, so every second one is a little lower, or the corner flickers.
        const reach = [i > 1 && legs[i - 1].to - legs[i - 1].from < 0.1 ? thickness / 2 : 0, i < legs.length - 1 && legs[i + 1].to - legs[i + 1].from < 0.1 ? thickness / 2 : 0];
        builder.wallSegment([p[0] - way[0] * reach[0], p[1] - way[1] * reach[0]], [q[0] + way[0] * reach[1], q[1] + way[1] * reach[1]], from - 0.4, from - 0.01 * (i % 2), thickness, isEsc ? '#b8cde6' : '#edf4fc', '#6d84b6');
      } else {
        const count = Math.max(4, Math.min(48, Math.round(dh / (isEsc ? 0.52 : 0.42)))), rise = dh / count;
        for (let k = 0; k < count; k++) {
          const tread = isoSegment(between(p, q, k / count), between(p, q, (k + 1) / count), thickness - 0.5);
          builder.prism(tread, from + k * rise, from + (k + 1) * rise, isEsc ? '#7d92b8' : '#edf4fc', isEsc ? '#33466b' : '#5d75a3');
        }
        // Sides: closed down to the floor under a short flight, so a climb toward the viewer does not look flat
        for (const sign of [-1, 1]) {
          const [s0, s1] = [p, q].map(shift(sign * (thickness / 2 - 0.12))), foot = high - low <= 8 ? low + 0.04 : null;
          const at = (pt, h) => isoWorld(pt, h), body = isEsc ? '#4a6195' : '#8ea3cc', light = [0.74, 0.74, 0.98, 0.98];
          const corners = foot === null ? [at(s0, from - 0.5), at(s1, to - 0.5), at(s1, to + 0.2), at(s0, from + 0.2)] : [at(s0, foot), at(s1, foot), at(s1, to + 0.2), at(s0, from + 0.2)];
          builder.face(corners[0], corners[1], corners[2], body, [light[0], light[1], light[2]]); builder.face(corners[0], corners[2], corners[3], body, [light[0], light[2], light[3]]);
        }
        if (high - low <= 8) {
          const [c0, c1] = [-1, 1].map(sign => shift(sign * (thickness / 2 - 0.12))([q[0] + way[0] * 0.03, q[1] + way[1] * 0.03]));
          const [l0, l1, h1, h0] = [isoWorld(c0, low + 0.04), isoWorld(c1, low + 0.04), isoWorld(c1, to - 0.05), isoWorld(c0, to - 0.05)];
          builder.face(l0, l1, h1, '#6d84b6', [0.62, 0.62, 0.86]); builder.face(l0, h1, h0, '#6d84b6', [0.62, 0.86, 0.86]);
        } else builder.strip([p, q], thickness - 0.3, [from - 0.5, to - 0.5], '#556c96', 0.12);
      }
      for (const sign of [-1, 1]) {
        const hand = [p, q].map(shift(sign * (thickness / 2 - 0.12)));
        if (kind !== 'ramp') builder.strip(hand, 0.1, [from + 0.92, to + 0.92], glass, 0.7);
        builder.strip(hand, 0.22, [from + 1.1, to + 1.1], isEsc ? '#30353f' : rail, 0.16);
        const posts = Math.max(1, Math.ceil(span / (isEsc ? 30 : 4)));
        for (let k = 0; k <= posts; k++) { const t = k / posts, [x, y] = between(...hand, t), h = from + t * dh; builder.prism(rectAt(x, y, 0.18, 0.18), h + 0.02, h + 0.96, rail, '#8fa6c3'); }
      }
    }
    const direction = wayOf(legs.at(-1)), firstWay = wayOf(legs[0]);
    addPart(model, builder, [lower, upper]);
    if (kind !== 'ramp') {
      const arrow = Math.min(3.4, Math.max(1.9, thickness * 0.8));
      const upSign = isoMeshBuilder(), downSign = isoMeshBuilder();
      for (const { p, q, from, to } of legs) if (to - from > 1) { chevrons(upSign, p, q, from, to, arrow, goesUp, 2); chevrons(downSign, q, p, to, from, arrow, goesDown, 2); }
      // A bright pad where you come out, in the color of the arrows that lead there
      const pad = (sign, point, away, floor, paint) => {
        const way = away > 0 ? direction : firstWay, at = by => point.map((v, axis) => v + way[axis] * away * by), h = isoHeight[floor] + 0.34;
        sign.strip([at(0.7), at(3.2)], thickness + 0.8, h, paint, 0.16);
      };
      pad(upSign, end, 1, upper, goesUp);
      pad(downSign, start, -1, lower, goesDown);
      addSign(model, lower, upSign);
      addSign(model, upper, downSign);
    }
    for (const [i, [floor, point]] of [[lower, start], [upper, end]].entries()) {
      const landing = isoMeshBuilder(), h = isoHeight[floor] + 0.06;
      const way = i ? direction : firstWay, tip = point.map((value, axis) => value + way[axis] * 1.6 * (i ? 1 : -1));
      landing.strip([point, tip], thickness, h, isEsc ? '#b8cde6' : '#dce8f7', 0.02);
      if (isEsc) {
        const comb = point.map((value, axis) => value + way[axis] * 0.55 * (i ? 1 : -1));
        landing.strip([point, comb], thickness - 0.28, h + 0.03, '#e6c85c', 0.02);
      }
      addPart(model, landing, [floor]);
    }
    return model;
  }

  for (const { kind, from, p, to, q, width, outdoor, name, via, entries } of isoFlights) {
    const model = makeStair(kind, from, p, to, q, width, outdoor, name, via);
    if (model) linkMarkers(model, entries);
  }

  // A glass shaft through every floor the lift serves, with a cab on each of them.
  function makeElevator(point, served, title) {
    const [x, y] = point, w = 3.4, d = 3.2;
    const floors = [...served].sort((a, b) => isoHeight[a] - isoHeight[b]);
    const model = makeModel('elevator', floors.map(floor => [floor, point]), title);
    const corners = rectAt(x, y, w, d);
    for (const [i, floor] of floors.entries()) {
      const y0 = isoHeight[floor], builder = isoMeshBuilder();
      builder.prism(corners, y0 + 0.04, y0 + 0.3, '#b9d1df', '#526a89');
      builder.prism(rectAt(x, y - 0.34, w - 1, d - 1), y0 + 0.24, y0 + 2.74, '#9cb8d4', '#617eaa');
      const front = y + d / 2 - 0.34;
      builder.prism(rectAt(x, front, 2.4, 0.34), y0 + 0.3, y0 + 2.67, '#253e64', '#3b5276');
      for (const dx of [-0.55, 0.55]) {
        builder.prism(rectAt(x + dx, front + 0.2, 1, 0.16), y0 + 0.39, y0 + 2.49, '#b4ccdf', '#9dbacf');
      }
      const top = y0 + 3;
      for (const [a, b] of corners) {
        builder.prism(rectAt(a, b, 0.3, 0.3), y0 + 0.1, top, '#e0ebf5', '#9fb8d4');
      }
      builder.strip([...corners, corners[0]], 0.28, top, '#c9deee', 0.23);
      addPart(model, builder, [floor]);
      // Up and down arrows above the cab, for the ways this lift can go from here.
      const sign = isoMeshBuilder(), up = i < floors.length - 1, down = i > 0;
      const arrow = (cx, base, tip, paint) => {
        const ring = rectAt(cx, y, 1.9, 1.9), top = isoWorld([cx, y], tip);
        ring.forEach((p, k) => sign.face(isoWorld(p, base), isoWorld(ring[(k + 1) % 4], base), top, paint, [0.72, 1, 0.8, 0.62][k]));
        sign.prism(ring, base - 0.05, base, paint);
      };
      if (up) arrow(down ? x - 1.1 : x, top + 1, top + 3.4, goesUp);
      if (down) arrow(up ? x + 1.1 : x, top + 3.4, top + 1, goesDown);
      addSign(model, floor, sign);
      if (!up) continue;
      const next = floors[i + 1], topOfShaft = isoHeight[next], frame = isoMeshBuilder(), glass = isoMeshBuilder();
      for (const [a, b] of corners) {
        frame.prism(rectAt(a, b, 0.42, 0.42), top, topOfShaft, '#c3d5ea', '#8fabcd');
      }
      for (let h = top + 3; h < topOfShaft - 1; h += 3.5) {
        frame.strip([...corners, corners[0]], 0.34, h, '#b4c9e2', 0.34);
      }
      glass.prism(corners, top, topOfShaft, '#9fd0f5', '#8cc4f0');
      addPart(model, frame, [floor, next]);
      addPart(model, glass, [floor, next], 0.34);
    }
    return model;
  }
  for (const { name, point, stops, entries } of isoLifts) linkMarkers(makeElevator(point, stops, name), entries);

  return { models, byFloor, byFacility };
}
