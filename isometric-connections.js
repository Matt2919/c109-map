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
    const [[lower, start], [upper, end]] = pairs;
    const low = isoHeight[lower] + 0.05, high = isoHeight[upper] + 0.05;
    const span = distance(start, end);
    if (!span || high <= low) return null;
    const model = makeModel(kind, pairs, title, outdoor);
    const builder = isoMeshBuilder();
    const rail = kind === 'escalator' ? '#b4d9ed' : '#c9dcef';
    const stepPaint = kind === 'escalator' ? '#637295' : '#b9c9d9';
    const thickness = width * gridPerMetre;
    const direction = [(end[0] - start[0]) / span, (end[1] - start[1]) / span];
    const side = [-direction[1], direction[0]];

    if (kind === 'ramp') {
      builder.strip([start, end], thickness, [low, high], '#a9bfd2', 0.44);
    } else {
      const count = Math.ceil((high - low) / (kind === 'escalator' ? 0.23 : 0.18));
      const rise = (high - low) / count;
      builder.strip([start, end], thickness * 0.72, [low - 0.29, high - 0.29], '#607995', 0.37);
      for (let i = 0; i < count; i++) {
        const top = low + rise * i;
        const tread = isoSegment(between(start, end, i / count), between(start, end, (i + 1) / count), thickness);
        const paint = kind === 'escalator' && i % 2 ? '#7789a5' : stepPaint;
        builder.prism(tread, top - rise - 0.12, top, paint, '#8299ae');
      }
    }
    for (const sign of [-1, 1]) {
      const offset = point => point.map((value, axis) => value + side[axis] * sign * (thickness / 2 - 0.17));
      const handrail = [offset(start), offset(end)];
      builder.strip(handrail, 0.17, [low + 1.06, high + 1.06], rail, 0.15);
      const posts = Math.max(2, Math.ceil(span / 3.7));
      for (let i = 0; i <= posts; i++) {
        const t = i / posts, [x, y] = between(...handrail, t), h = low + t * (high - low);
        builder.prism(rectAt(x, y, 0.16, 0.16), h, h + 1.03, rail, '#8fa6c3');
      }
    }
    addPart(model, builder, [lower, upper]);
    for (const [i, [floor, point]] of pairs.entries()) {
      const landing = isoMeshBuilder(), h = isoHeight[floor] + 0.045;
      const tip = point.map((value, axis) => value + direction[axis] * 1.6 * (i ? 1 : -1));
      landing.strip([point, tip], thickness, h, '#b5c7dc', 0.32);
      addPart(model, landing, [floor]);
    }
    return model;
  }

  const reference = c109VenueStructure.stairs.map(([kind, a, p, b, q, width, outside]) =>
    makeStair(kind, a, p, b, q, width, outside, ({
      stairs: 'Venue stairs', escalator: 'Venue escalator', ramp: 'Venue ramp',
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
      const length = Math.max(9, 1.8 * Math.abs(isoHeight[floor] - isoHeight[next]));
      const endpoint = peer && distance(peer.point, point) >= 5 ? peer.point : [point[0] + (isoHeight[next] > isoHeight[floor] ? 1 : -1) * length, point[1]];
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
