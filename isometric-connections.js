// Every way between floors, in one list: the surveyed stairs and escalators (data/venue_structure.js) and the ones read from
// Tokyo Big Sight's floor map (venueFlights and venueLifts in venue.js). Each is drawn once, at its real height, and every
// floor it stops at gets its marker from here.
const isoFlights = (() => {
  const east = ([x, y]) => `East Galleria · East ${x < 278 ? '3 / 6' : x < 374 ? '2 / 5' : '1 / 4'}, ${y < 483 ? 'East 1–3' : 'East 4–6'} side`;
  const south = ([, y]) => y > 200 ? 'South lobby' : y > 125 ? 'South Concourse · South 1 / 3' : 'South Concourse · South 2 / 4';
  const name = (kind, [x, y], from, to) => {
    if (kind === 'ramp') return 'Vehicle ramp · not for visitors';
    if (y > 600) return 'Yagura Bridge stairs';
    if (x < 530) return east([x, y]);
    if (x > 850) return south([x, y]);
    if (kind === 'stairs') return 'Rooftop Exhibition Area · outdoor stairs to the plaza';
    return from === '4F' && to === '1F' ? 'West Atrium · straight up to West 4' : from === '4F' ? 'South Concourse · up to West 3' : 'South Concourse · down to the West Atrium';
  };
  // The survey joins 2F and 4F of the South lobby directly; the floor map shows the escalators stopping at 3F (venueFlights).
  const surveyed = c109VenueStructure.stairs.filter(([kind, from, p]) => !(kind === 'escalator' && from === '4F' && p[0] > 850 && p[1] > 200));
  const outside = [
    ['stairs', '2F', [488, 599], '1F', [488, 632], 5.2], ['stairs', '2F', [539, 599], '1F', [539, 622], 4.8],
    ['stairs', '2F', [585, 599], '1F', [571, 613], 4.8], ['stairs', '2F', [662, 598], '1F', [644, 606], 4.8],
    ['stairs', '2F', [645, 528], '1F', [632, 543], 4.6],
  ];
  return [
    ...surveyed.map(([kind, from, p, to, q, width, outdoor]) => ({ kind, from, p, to, q, width, outdoor, name: name(kind, p, from, to), marked: kind !== 'ramp' && (!outdoor || p[1] < 600) })),
    ...outside.map(([kind, from, p, to, q, width]) => ({ kind, from, p, to, q, width, outdoor: true, name: 'East Halls exterior stairs' })),
    ...venueFlights.map(([kind, title, [from, ...p], [to, ...q]]) => ({ kind, from, p, to, q, width: 2.3, outdoor: false, name: title, marked: true })),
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
  if (floor === '4F') return x > 850 ? (y > 200 ? 'South lobby' : 'South 3–4') : x < 760 ? 'West 3' : y > 400 ? 'West rooftop' : 'West 4';
  if (floor === '6F' || floor === '7F') return 'Conference Tower';
  if (y > 595) return floor === '1F' ? 'street' : 'plaza deck';
  if (x < 530) return 'East Galleria';
  if (x > 850) return y > 200 ? 'South lobby' : floor === '1F' ? (y > 125 ? 'South 1' : 'South 2') : 'South Concourse';
  if (floor === '1F') return x < 660 ? 'Restaurant Avenue' : x < 720 ? 'Reception Hall' : y > 440 ? 'Central Terminal' : 'West Atrium';
  return x < 660 ? 'North Concourse' : y < 430 && x < 800 ? 'South Concourse' : x < 742 ? 'Entrance Hall' : 'Entrance Plaza';
}
// The opening in the upper floor that a flight comes up through, reaching past its foot so the landing below shows.
function isoOpenings(floor) {
  return isoFlights.filter(({ kind, from, to }) => kind !== 'ramp' && (from === floor ? isoHeight[to] < isoHeight[floor] : to === floor && isoHeight[from] < isoHeight[floor]))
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

  function makeStair(kind, firstFloor, a, secondFloor, b, width, outdoor, title) {
    const pairs = [[firstFloor, a], [secondFloor, b]].sort((p, q) => isoHeight[p[0]] - isoHeight[q[0]]);
    const [[lower, rawStart], [upper, rawEnd]] = pairs;
    const low = isoHeight[lower], high = isoHeight[upper], dh = high - low;
    let start = rawStart, end = rawEnd;
    let span = distance(start, end);
    if (!span || dh <= 0) return null;
    if (kind !== 'ramp' && span < dh * 1.05) {
      const need = (dh * 1.2 - span) / 2;
      const ux = (end[0] - start[0]) / span, uy = (end[1] - start[1]) / span;
      start = [start[0] - ux * need, start[1] - uy * need];
      end = [end[0] + ux * need, end[1] + uy * need];
      span = distance(start, end);
    }
    const model = makeModel(kind, [[lower, start], [upper, end]], title, outdoor);
    const builder = isoMeshBuilder();
    const isEsc = kind === 'escalator';
    const rail = '#eef5fc';
    const glass = '#98c4eb';
    const thickness = width * gridPerMetre;
    const direction = [(end[0] - start[0]) / span, (end[1] - start[1]) / span];
    const side = [-direction[1], direction[0]];

    if (kind === 'ramp') {
      builder.strip([start, end], thickness, [low, high], '#b9bdc2', 0.44);
    } else {
      const count = Math.max(10, Math.min(26, Math.round(dh / (isEsc ? 0.52 : 0.46))));
      const hasMid = !isEsc && dh >= 11;
      const midA = Math.floor(count * 0.44), midB = Math.ceil(count * 0.54);
      const flatSteps = hasMid ? midB - midA : 0;
      const riseSteps = count - flatSteps;
      const rise = dh / riseSteps;
      const stepY = idx => {
        if (!hasMid || idx <= midA) return low + idx * rise;
        if (idx <= midB) return low + midA * rise;
        return low + (idx - flatSteps) * rise;
      };
      builder.strip([start, end], thickness * 0.82, [low - 0.35, high - 0.35], '#556c96', 0.45);
      for (const sign of [-1, 1]) {
        const stringer = [start, end].map(pt => pt.map((v, axis) => v + side[axis] * sign * (thickness / 2 - 0.14)));
        builder.strip(stringer, 0.34, [low + 0.25, high + 0.25], isEsc ? '#3c5076' : '#9ab2d6', 0.72);
      }
      const treadPaint = isEsc ? '#7d92b8' : '#edf4fc';
      const riserPaint = isEsc ? '#33466b' : '#4d6594';
      for (let i = 0; i < count; i++) {
        if (hasMid && i > midA && i <= midB) continue;
        const t0 = i / count;
        const t1 = (hasMid && i === midA ? midB + 1 : i + 1) / count;
        const yBot = stepY(i), yTop = hasMid && i === midA ? yBot : stepY(i + 1);
        const tread = isoSegment(between(start, end, t0), between(start, end, t1), thickness - 0.32);
        builder.prism(tread, Math.max(low - 0.2, yBot - 0.18), yTop + 0.04, treadPaint, riserPaint);
        if (!isEsc && !(hasMid && i === midA)) {
          const nose = isoSegment(between(start, end, Math.max(t0, t1 - 0.015)), between(start, end, t1), thickness - 0.34);
          builder.prism(nose, yTop + 0.04, yTop + 0.08, '#2f4573', '#2f4573');
        }
      }
    }
    for (const sign of [-1, 1]) {
      const offset = point => point.map((value, axis) => value + side[axis] * sign * (thickness / 2 - 0.14));
      const handrail = [offset(start), offset(end)];
      builder.strip(handrail, 0.12, [low + 0.92, high + 0.92], glass, 0.82);
      builder.strip(handrail, 0.22, [low + 1.08, high + 1.08], rail, 0.16);
      const posts = Math.max(2, Math.ceil(span / 3.7));
      for (let i = 0; i <= posts; i++) {
        const t = i / posts, [x, y] = between(...handrail, t), h = low + t * dh;
        builder.prism(rectAt(x, y, 0.16, 0.16), h, h + 1.06, rail, '#8fa6c3');
      }
    }
    if (kind !== 'ramp' && dh <= 8) {
      // A solid body under the flight, down to the floor it starts from. Without it a flight can look flat, because in this
      // projection a climb toward the viewer moves hardly at all on the screen.
      const back = [];
      for (const sign of [-1, 1]) {
        const at = point => point.map((v, axis) => v + side[axis] * sign * (thickness / 2 - 0.05));
        const a = isoWorld(at(start), low + 0.05), b = isoWorld(at(end), low + 0.05), c = isoWorld(at(end), high - 0.4);
        builder.face(a, b, c, isEsc ? '#4a6195' : '#7f95c4', [0.74, 0.74, 0.98]);
        back.push([b, c]);
      }
      const [[b0, c0], [b1, c1]] = back;
      builder.face(b0, b1, c1, '#6d84b6', [0.62, 0.62, 0.86]);
      builder.face(b0, c1, c0, '#6d84b6', [0.62, 0.86, 0.86]);
    }
    addPart(model, builder, [lower, upper]);
    if (kind !== 'ramp') {
      const arrow = Math.min(3.4, Math.max(1.9, thickness * 0.8));
      const upSign = isoMeshBuilder(), downSign = isoMeshBuilder();
      chevrons(upSign, start, end, low, high, arrow, goesUp, 2);
      chevrons(downSign, end, start, high, low, arrow, goesDown, 2);
      // A bright pad where you come out, in the color of the arrows that lead there
      const pad = (sign, point, away, floor, paint) => {
        const at = by => point.map((v, axis) => v + direction[axis] * away * by), h = isoHeight[floor] + 0.34;
        sign.strip([at(0.7), at(3.2)], thickness + 0.8, h, paint, 0.16);
      };
      pad(upSign, end, 1, upper, goesUp);
      pad(downSign, start, -1, lower, goesDown);
      addSign(model, lower, upSign);
      addSign(model, upper, downSign);
    }
    for (const [i, [floor, point]] of [[lower, start], [upper, end]].entries()) {
      const landing = isoMeshBuilder(), h = isoHeight[floor] + 0.06;
      const tip = point.map((value, axis) => value + direction[axis] * 2.6 * (i ? 1 : -1));
      landing.strip([point, tip], thickness, h, isEsc ? '#b8cde6' : '#dce8f7', 0.24);
      if (isEsc) {
        const comb = point.map((value, axis) => value + direction[axis] * 0.55 * (i ? 1 : -1));
        landing.strip([point, comb], thickness - 0.28, h + 0.03, '#e6c85c', 0.06);
      }
      addPart(model, landing, [floor]);
    }
    return model;
  }

  for (const { kind, from, p, to, q, width, outdoor, name, entries } of isoFlights) {
    const model = makeStair(kind, from, p, to, q, width, outdoor, name);
    if (model) linkMarkers(model, entries);
  }

  // A glass shaft through every floor the lift serves, with a cab on each of them.
  function makeElevator(point, served, title) {
    const [x, y] = point, w = 5.2, d = 4.8;
    const floors = [...served].sort((a, b) => isoHeight[a] - isoHeight[b]);
    const model = makeModel('elevator', floors.map(floor => [floor, point]), title);
    const corners = rectAt(x, y, w, d);
    for (const [i, floor] of floors.entries()) {
      const y0 = isoHeight[floor], builder = isoMeshBuilder();
      builder.prism(corners, y0 + 0.04, y0 + 0.3, '#b9d1df', '#526a89');
      builder.prism(rectAt(x, y - 0.34, w - 1, d - 1), y0 + 0.24, y0 + 2.74, '#9cb8d4', '#617eaa');
      const front = y + d / 2 - 0.34;
      builder.prism(rectAt(x, front, 3.9, 0.34), y0 + 0.3, y0 + 2.67, '#253e64', '#3b5276');
      for (const dx of [-0.83, 0.83]) {
        builder.prism(rectAt(x + dx, front + 0.2, 1.56, 0.16), y0 + 0.39, y0 + 2.49, '#b4ccdf', '#9dbacf');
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
        const ring = rectAt(cx, y, 2.3, 2.3), top = isoWorld([cx, y], tip);
        ring.forEach((p, k) => sign.face(isoWorld(p, base), isoWorld(ring[(k + 1) % 4], base), top, paint, [0.72, 1, 0.8, 0.62][k]));
        sign.prism(ring, base - 0.05, base, paint);
      };
      if (up) arrow(down ? x - 1.5 : x, top + 1, top + 3.4, goesUp);
      if (down) arrow(up ? x + 1.5 : x, top + 3.4, top + 1, goesDown);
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
