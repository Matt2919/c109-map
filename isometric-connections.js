// Each connection is drawn once at its world elevation and shared by its stops.
function buildIsometricConnections(scene) {
  const T = C109Three;
  const models = [], byFacility = new Map(), byFloor = new Map();
  const transport = new Set(['stairs', 'escalator', 'elevator']);
  const markers = venueFloorOrder.flatMap(floor => venueLevels[floor].facilities
    .filter(entry => transport.has(entry[0]))
    .map(entry => ({ floor, entry, point: entry.slice(1, 3) })));
  const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const between = (a, b, t) => a.map((value, i) => value + (b[i] - value) * t);
  const rectAt = (x, y, w, h) => rectangle([x - w / 2, y - h / 2, w, h]);

  function makeModel(kind, points, title, outdoor = false) {
    const group = new T.Group();
    const stops = new Map(points);
    const idxs = [...stops.keys()].map(f => venueFloorOrder.indexOf(f)).filter(i => i >= 0);
    const minFloorIdx = idxs.length ? Math.min(...idxs) : -1;
    const maxFloorIdx = idxs.length ? Math.max(...idxs) : -1;
    const model = { kind, title, group, stops, entries: new Map(), landings: new Map(), flights: [], outdoor, minFloorIdx, maxFloorIdx };
    models.push(model);
    for (const floor of stops.keys()) {
      if (!byFloor.has(floor)) byFloor.set(floor, []);
      byFloor.get(floor).push(model);
    }
    scene.add(group);
    return model;
  }
  function linkMarker(model, marker) {
    if (!model.entries.has(marker.floor)) model.entries.set(marker.floor, marker.entry);
    if (!byFacility.has(marker.entry)) byFacility.set(marker.entry, []);
    const nearby = byFacility.get(marker.entry);
    if (!nearby.includes(model)) nearby.push(model);
  }
  function addPart(model, builder, floors) {
    const mesh = builder.mesh();
    mesh.userData.connection = model;
    model.group.add(mesh);
    if (floors.length === 1) model.landings.set(floors[0], mesh);
    else {
      const idxs = floors.map(f => venueFloorOrder.indexOf(f));
      model.flights.push({ mesh, floors, lowIdx: Math.min(...idxs), highIdx: Math.max(...idxs) });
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
      builder.strip([start, end], thickness, [low, high], '#a9bfd2', 0.44);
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
    addPart(model, builder, [lower, upper]);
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

  const exteriorEastStairs = [
    ['stairs', '2F', [488, 599], '1F', [488, 632], 5.2, true],
    ['stairs', '2F', [539, 599], '1F', [539, 622], 4.8, true],
    ['stairs', '2F', [585, 599], '1F', [571, 613], 4.8, true],
    ['stairs', '2F', [662, 598], '1F', [644, 606], 4.8, true],
    ['stairs', '2F', [645, 528], '1F', [632, 543], 4.6, true],
  ];
  const reference = [...c109VenueStructure.stairs, ...exteriorEastStairs].map(([kind, a, p, b, q, width, outside]) =>
    makeStair(kind, a, p, b, q, width, outside, ({
      stairs: outside ? 'East Halls exterior stairs' : 'Venue stairs',
      escalator: 'Venue escalator',
      ramp: 'Venue ramp',
    })[kind])).filter(Boolean);
  const stairMarkers = markers.filter(({ entry }) => entry[0] !== 'elevator');
  for (const marker of stairMarkers) {
    const { floor, point, entry: [kind, , , place, links] } = marker;
    for (const next of links || []) {
      if (!Object.hasOwn(isoHeight, next) || next === 'OUT' || next === floor) continue;
      const peer = stairMarkers.find(other => other.floor === next && other.entry[0] === kind &&
        other.entry[3] === place && distance(other.point, point) < 42);
      const found = reference.filter(model => model.kind === kind && model.stops.has(floor) && model.stops.has(next))
        .map(model => ({ model, score: distance(model.stops.get(floor), point) +
          (peer ? distance(model.stops.get(next), peer.point) : 0) }))
        .filter(candidate => candidate.score <= (peer ? 56 : 23))
        .sort((a, b) => a.score - b.score)[0]?.model;
      if (byFacility.get(marker.entry)?.some(model => model.stops.has(next))) continue;
      const dh = Math.abs(isoHeight[floor] - isoHeight[next]);
      const upSign = isoHeight[next] > isoHeight[floor] ? 1 : -1;
      const alongY = (point[0] > 845 && point[1] < 230) || (point[0] > 720 && point[0] < 818 && point[1] > 310 && point[1] < 425);
      const dir = alongY ? [0, -upSign] : [upSign, 0];
      const minRun = Math.max(12, 1.35 * dh);
      const endpoint = peer && distance(peer.point, point) >= minRun * 0.75 ? peer.point : [point[0] + dir[0] * minRun, point[1] + dir[1] * minRun];
      const model = found || makeStair(kind, floor, point, next, endpoint, kind === 'stairs' ? 3.4 : 2.3, false, place);
      if (!model) continue;
      linkMarker(model, marker);
      if (peer) linkMarker(model, peer);
    }
  }

  function makeElevator(point, served, title, footprint) {
    const [x, y] = point, w = 5.2, d = 4.8;
    const floors = [...served].sort((a, b) => isoHeight[a] - isoHeight[b]);
    const model = makeModel('elevator', floors.map(floor => [floor, point]), title);
    for (const [i, floor] of floors.entries()) {
      const y0 = isoHeight[floor], builder = isoMeshBuilder();
      const shell = footprint && floors.length === 1 ? footprint : rectAt(x, y, w, d);
      builder.prism(shell, y0 + 0.04, y0 + 0.3, '#b9d1df', '#526a89');
      builder.prism(rectAt(x, y - 0.34, w - 1, d - 1), y0 + 0.24, y0 + 2.74, '#9cb8d4', '#617eaa');
      const front = y + d / 2 - 0.34;
      builder.prism(rectAt(x, front, 3.9, 0.34), y0 + 0.3, y0 + 2.67, '#253e64', '#3b5276');
      for (const dx of [-0.83, 0.83]) {
        builder.prism(rectAt(x + dx, front + 0.2, 1.56, 0.16), y0 + 0.39, y0 + 2.49, '#b4ccdf', '#9dbacf');
      }
      const corners = rectAt(x, y, w, d);
      const top = y0 + 3;
      for (const [a, b] of corners) {
        builder.prism(rectAt(a, b, 0.3, 0.3), y0 + 0.1, top, '#e0ebf5', '#9fb8d4');
      }
      builder.strip([...corners, corners[0]], 0.28, top, '#c9deee', 0.23);
      addPart(model, builder, [floor]);
      if (i === floors.length - 1) continue;
      const next = floors[i + 1], topOfShaft = isoHeight[next], frame = isoMeshBuilder();
      for (const [a, b] of corners) {
        frame.prism(rectAt(a, b, 0.22, 0.22), top, topOfShaft, '#a2b9d4', '#829fc0');
      }
      for (let h = top + 2.5; h < topOfShaft - 1; h += 3.5) {
        frame.strip([...corners, corners[0]], 0.19, h, '#a2b9d4', 0.17);
      }
      addPart(model, frame, [floor, next]);
    }
    return model;
  }

  const banks = [];
  for (const marker of markers.filter(({ entry }) => entry[0] === 'elevator')) {
    const links = marker.entry[4] || [];
    const isTower = marker.entry[3].startsWith('Conference Tower');
    // A shared service label is not enough to move a lift sideways between floors,
    // except Conference Tower lobby lifts whose schematic floor plans sit at slightly shifted coords.
    let bank = banks.find(({ entries, stops }) => !entries.some(other => other.floor === marker.floor) &&
      entries.some(other => {
        const mutual = links.includes(other.floor) && other.entry[4]?.includes(marker.floor);
        if (isTower && other.entry[3].startsWith('Conference Tower') && mutual) return true;
        const maxDist = mutual ? 36 : 19;
        return distance(other.point, marker.point) <= maxDist && (other.entry[3] === marker.entry[3] || mutual);
      }) &&
      stops.has(marker.floor) && entries.some(other => links.includes(other.floor)));
    if (!bank) {
      bank = { entries: [], stops: new Set() };
      banks.push(bank);
    }
    bank.entries.push(marker);
    bank.stops.add(marker.floor);
    for (const floor of links) {
      if (Object.hasOwn(isoHeight, floor) && floor !== 'OUT') bank.stops.add(floor);
    }
  }
  for (const { entries, stops } of banks) {
    const point = isoCenter(entries.map(marker => marker.point));
    const model = makeElevator(point, stops, entries[0].entry[3]);
    for (const marker of entries) linkMarker(model, marker);
  }
  for (const [floor, footprint] of c109VenueStructure.elevators) {
    const point = isoCenter(footprint);
    if (!models.some(model => model.kind === 'elevator' && model.stops.has(floor) && distance(model.stops.get(floor), point) < 7)) {
      makeElevator(point, [floor], 'Venue elevator', footprint);
    }
  }
  return { models, byFloor, byFacility };
}
