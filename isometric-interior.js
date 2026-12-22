// Rich 3D indoor architecture, facility props, and Tokyo Big Sight outdoor landmarks.
const isoRect = ([x, y, w, h]) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

function isoDoorFrame(builder, center, dirX, dirY, width, low, high, jambPaint = '#dce8f8', lintelPaint = '#80d8cc') {
  const half = Math.max(1.6, (width || 4.5) * gridPerMetre / 2);
  const a = [center[0] - dirX * half, center[1] - dirY * half];
  const b = [center[0] + dirX * half, center[1] + dirY * half];
  builder.box(a[0], a[1], 0.85, 0.85, low, high + 0.55, jambPaint, '#8aa3cb');
  builder.box(b[0], b[1], 0.85, 0.85, low, high + 0.55, jambPaint, '#8aa3cb');
  builder.wallSegment(a, b, high, high + 0.55, 0.9, jambPaint, '#6882b3');
  builder.wallSegment(a, b, low, low + 0.08, 1.35, lintelPaint, lintelPaint);
}

function buildOutdoorLandmarks(site, exterior, outsideLabels) {
  // 1. East Galleria vaulted glass atrium roof + transverse steel arch ribs (aligned between E1-3 and E4-6)
  const galleriaSpine = [[192, 482.5], [518, 482.5]];
  exterior.strip(galleriaSpine, 40, 15.2, '#7ba9d6', 0.45);
  exterior.strip(galleriaSpine, 20, 16.4, '#9ec7ea', 0.35);
  exterior.strip(galleriaSpine, 44, 10.8, '#bfd3ea', 0.35);
  for (let x = 204; x <= 512; x += 28) {
    exterior.archSpan([x, 461], [x, 504], 11.0, 5.6, 0.85, 0.55, '#dce8f5', 6);
    exterior.box(x, 461, 0.7, 0.7, 0, 11.2, '#b9cce4', '#7a92ba');
    exterior.box(x, 504, 0.7, 0.7, 0, 11.2, '#b9cce4', '#7a92ba');
  }

  // 2. East 7–8 Link Space enclosed atrium + connector to East Galleria
  exterior.prism([[94, 495], [162, 495], [171, 468], [110, 468]], 9.2, 12.2, '#b8cde6', '#7290be');
  exterior.strip([[112, 481.5], [164, 481.5]], 12, 12.5, '#8db8e2', 0.28);
  exterior.prism([[160, 462], [192, 462], [192, 506], [160, 506]], 10.2, 13.4, '#b8cde6', '#7290be');
  exterior.strip([[162, 484], [190, 484]], 12, 13.7, '#8db8e2', 0.28);

  // 3. North Concourse enclosed skybridge following 2F slabs[12] & [13] + support columns
  const northBridge = [[498, 494], [580, 548], [648, 504]];
  exterior.strip(northBridge, 24, 13.8, '#b5cae4', 2.8);
  exterior.strip(northBridge, 12, 14.3, '#8fb9e3', 0.38);
  for (const [x, y] of [[530, 514], [580, 546], [620, 520]]) {
    exterior.cylinder(x - 6, y - 9, 0.75, 0, 11.2, '#9fb5d6', '#7087b0');
    exterior.cylinder(x + 6, y + 9, 0.75, 0, 11.2, '#9fb5d6', '#7087b0');
  }

  // 4. South Connecting Passage elevated skywalk following 2F slabs[7] & [9] + piers
  const southSkywalk = [[874, 476], [874, 200]];
  exterior.strip(southSkywalk, 9.2, 12.8, '#b6cbe5', 2.6);
  exterior.strip(southSkywalk, 5.2, 13.2, '#8eb8e1', 0.35);
  for (let y = 450; y >= 220; y -= 55) {
    exterior.cylinder(874, y, 0.85, 0, 10.2, '#9eb4d4', '#6d83ac');
  }

  // 5. West Atrium glazed skylight over central atrium well (between W3 and Rooftop)
  exterior.box(762, 350, 70, 74, 17.2, 19.6, '#87b4e0', '#5a77a8');
  for (let y = 320; y <= 380; y += 15) {
    exterior.archSpan([727, y], [797, y], 19.6, 2.0, 0.9, 0.45, '#dce8f5', 6);
  }

  // 6. Yagura Bridge twin iconic white arch trusses + abutments over main road
  for (const x of [756, 782]) {
    exterior.archSpan([x, 650], [x, 724], 7.1, 11.8, 1.35, 1.05, '#edf3fa', 10);
    for (let y = 662; y <= 712; y += 12) {
      const t = (y - 650) / 74;
      const archH = 7.1 + 4 * 11.8 * t * (1 - t);
      exterior.box(x, y, 0.42, 0.42, 7.1, archH, '#dce6f4', '#b4c3d8');
    }
  }
  for (const [x, y] of [[755, 651], [783, 651], [755, 723], [783, 723]]) {
    exterior.box(x, y, 2.2, 2.2, -0.2, 7.0, '#9eb2d0', '#6d82a8');
  }

  // 7. Elevated Yurikamome viaduct & raised road support piers + 2F deck columns
  const layerHeight = { 1: 7, 2: 10, 3: 13, 4: 15 };
  for (const [kind, layer, points] of venueSite.rails) {
    if (kind !== 'y' || layer <= 0) continue;
    const top = (layerHeight[layer] || 12) - 0.6;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const steps = Math.max(1, Math.floor(len / 46));
      for (let k = 0; k < steps; k++) {
        const t = (k + 0.5) / steps;
        site.cylinder(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 1.25, -0.3, top, '#99a8c2', '#647699');
      }
    }
  }
  for (const [, layer, points] of venueSite.roads) {
    if (layer <= 0) continue;
    const top = (layerHeight[layer] || 7) - 1.1;
    for (let i = 1; i < points.length; i += 2) {
      const a = points[i - 1], b = points[i];
      site.cylinder((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 1.05, -0.3, top, '#8998b5', '#58688c');
    }
  }
  for (const [floor, poly] of c109VenueStructure.slabs) {
    if (floor !== 2 || poly.length < 4) continue;
    for (let i = 0; i < poly.length; i += Math.max(2, Math.floor(poly.length / 4))) {
      const [px, py] = poly[i];
      exterior.box(px, py, 0.9, 0.9, -0.2, isoHeight['2F'] - 1.05, '#95a8c8', '#62769e');
    }
  }

  // 8. Stations & Water Bus Terminal
  // Yurikamome Tokyo Big Sight Station [958, 663]
  site.box(958, 663, 44, 15, 9.6, 15.6, '#d9e7f5', '#6e86b2');
  site.box(958, 663, 46, 17, 15.6, 16.6, '#90bce4', '#5c78a6');
  site.strip([[936, 663], [903, 660]], 7, 10.0, '#d8c89e', 0.9);
  // Yurikamome Ariake Station [519, 987]
  site.box(519, 987, 38, 14, 9.6, 15.2, '#d9e7f5', '#6e86b2');
  site.box(519, 987, 40, 16, 15.2, 16.2, '#90bce4', '#5c78a6');
  // Ariake Passenger Terminal (Water Bus Pier) [917, 516]
  site.prism([[930, 486], [946, 486], [946, 500], [930, 500]], -1.2, 0.2, '#8fa6c8', '#566d96');
  site.strip([[938, 487], [946, 462]], 4, [0.2, -2.2], '#c4b48c', 0.5);

  // 9. Giant "Saw, Sawing" sculpture at [807, 621]
  site.box(807, 621, 5.2, 5.2, 6.8, 7.6, '#cbd8ea', '#8296b8');
  site.wallSegment([806, 620], [812, 628], 7.4, 16.5, 1.3, '#d7e2ef', '#a9bacf');
  site.wallSegment([811, 626], [816, 632], 14.2, 19.2, 2.2, '#d9463e', '#a9342e');

  // 10. East parking lot: stalls, and the tents of the C109 East-area reception [-130, 750]
  site.prism(isoRect([-205, 675, 160, 145]), -0.26, -0.18, '#3d4b80', '#2a355c');
  site.strip([[-205, 675], [-45, 675], [-45, 820], [-205, 820], [-205, 675]], 0.8, -0.12, '#8fa3d0', 0);
  for (let y = 692; y <= 806; y += 19) {
    if (y > 730 && y < 770) continue; // the tents stand here
    site.strip([[-196, y], [-54, y]], 0.4, -0.14, '#8ba0ce', 0);
    for (let x = -196; x <= -54; x += 5.4) site.strip([[x, y - 5], [x, y + 5]], 0.3, -0.14, '#7389bb', 0);
  }
  for (const [tx, ty] of [[-140, 742], [-124, 742], [-140, 757], [-124, 757]]) {
    site.box(tx, ty, 12, 9, 2.6, 2.9, '#eef5fc', '#c96b27');
    site.tapered(isoRect([tx - 6, ty - 4.5, 12, 9]), 2.9, isoRect([tx - 1, ty - 0.8, 2, 1.6]), 5.2, '#f3a565');
    for (const [dx, dy] of [[-5.6, -4.1], [5.6, -4.1], [5.6, 4.1], [-5.6, 4.1]]) site.box(tx + dx, ty + dy, 0.4, 0.4, -0.18, 2.6, '#dfe8f4', '#8ea2c6');
  }

  // Yurikamome trains on the elevated line, six cars each, on the mapped track
  const line = venueSite.rails.filter(([kind, layer, points]) => kind === 'y' && layer >= 2 && points.length > 4).sort((a, b) => b[2].length - a[2].length);
  const heights = { 2: 10.4, 3: 13.4, 4: 15.4 };
  for (const [track, first] of [[line.find(([, layer]) => layer === 3), 96], [line[0], 380]]) {
    if (!track) continue;
    const [, layer, points] = track, base = heights[layer];
    for (const { at, way } of isoAlong(points, 9.4, first).slice(0, 6)) {
      const end = [at[0] + way[0] * 8.6, at[1] + way[1] * 8.6];
      site.prism(isoSegment(at, end, 2.7), base + 0.5, base + 3.8, '#f6f9fd', '#e3ebf5');
      site.prism(isoSegment(at, end, 2.8), base + 1.9, base + 2.9, '#27406f', '#27406f');
      site.prism(isoSegment(at, end, 2.82), base + 0.9, base + 1.25, '#2aa7d8', '#2aa7d8');
    }
  }
  // Buses at the mapped stops, taxis at the station, and the water bus leaving its pier
  const vehicle = ([x, y], length, wide, high, paint) => {
    site.box(x, y, length, wide, 0.25, high, paint, paint);
    site.box(x, y, length * 0.96, wide + 0.08, high * 0.52, high * 0.84, '#24355f', '#24355f');
  };
  for (const at of [[975, 640], [963, 640], [607, 649], [722, 990], [661, 1033]]) vehicle(at, 11, 2.7, 3.2, '#e9efe2');
  for (const at of [[614, 1012], [620, 1012], [626, 1012], [632, 1012]]) vehicle(at, 4.6, 1.9, 1.6, '#f0c64a');
  const hull = [[958, 452], [988, 446], [998, 450], [988, 455], [958, 458]];
  site.prism(hull, -3.6, -1.6, '#f4f8fc', '#4a6fb5');
  site.prism([[961, 452.5], [986, 448], [990, 450.4], [986, 453.4], [961, 457]], -1.6, 0.9, '#8fc4ec', '#5b93c8');
  site.strip([[956, 455], [936, 459]], 2.2, -3.5, '#8cc4f2', 0);

  // 12. Outdoor landmark labels
  const named = [
    [769, 688, 19.5, 'Yagura Bridge', 1],
    [-125, 748, 4.5, 'East Parking', 1, 'C109 East reception'],
    [958, 663, 17.5, 'Tokyo Big Sight Sta.', 1],
    [665, 1064, 14, 'Kokusai-tenjijo Sta.', 1],
    [519, 987, 17, 'Ariake Sta.', 1],
    [914, 546, 14, 'Water Bus Pier', 1],
    [746, 988, 1, 'Promenade Park', 1],
    [770, 890, 1, 'East Promenade', 0],
    [807, 621, 20, '"Saw, Sawing"', 0],
  ];
  for (const [x, y, h, text, priority, note] of named) {
    outsideLabels.push({ point: isoWorld([x, y], h), text, priority, note });
  }
}

function buildGroundHallInterior(wing, groundPolys, interior) {
  const { key } = wing;
  const wallCap = wing.closed ? '#99acc8' : '#cadbf0';
  const wallSide = wing.closed ? '#4c5f87' : '#5a73a6';
  const ptSegDist = (p, a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], len2 = dx * dx + dy * dy;
    if (!len2) return Math.hypot(p[0] - a[0], p[1] - a[1]);
    const u = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2));
    return Math.hypot(p[0] - (a[0] + dx * u), p[1] - (a[1] + dy * u));
  };
  const insideAny = (pt) => groundPolys.some(([, , , P]) => {
    let c = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const [xi, yi] = P[i], [xj, yj] = P[j];
      if (yi > pt[1] !== yj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  });
  for (const [id, , , points] of groundPolys) {
    const gaps = key === 'w12' ? [{ pt: [773.6, 280], halfWidth: 14 }] : [];
    for (const [doorHall, center, w, h, exteriorDoor] of c109VenueGeometry.doors) {
      if (doorHall !== id) continue;
      const nearest = points.map((a, i) => {
        const b = points[(i + 1) % points.length];
        const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
        if (!len) return [Infinity, 0, 0];
        const u = Math.max(0, Math.min(1, ((center[0] - a[0]) * dx + (center[1] - a[1]) * dy) / (len * len)));
        return [Math.hypot(center[0] - a[0] - dx * u, center[1] - a[1] - dy * u), dx / len, dy / len];
      }).sort((a, b) => a[0] - b[0])[0];
      if (!nearest || nearest[0] > 4.5) continue;
      gaps.push({ pt: center, halfWidth: Math.max(1.8, (w || 4.5) * gridPerMetre / 2) });
      isoDoorFrame(interior, center, nearest[1], nearest[2], w, 0.16, Math.min(3.4, h || 3.1),
        exteriorDoor ? '#d9e7fa' : '#9ee8dc', exteriorDoor ? '#9ab6e0' : '#65d9c6');
    }
    const others = groundPolys.filter(([oid]) => oid !== id).map(([, , , P]) => P);
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      if (key !== 'w12' && others.length) {
        const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        const shared = others.some(P => P.some((p, k) => ptSegDist(mid, p, P[(k + 1) % P.length]) < 3.0));
        if (shared) continue;
      }
      const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
      if (len < 0.4) continue;
      const cuts = [];
      for (const gap of gaps) {
        const u = ((gap.pt[0] - a[0]) * dx + (gap.pt[1] - a[1]) * dy) / (len * len);
        if (u < -0.02 || u > 1.02) continue;
        if (ptSegDist(gap.pt, a, b) > 5.2) continue;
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
        interior.wallSegment([a[0] + dx * t0, a[1] + dy * t0], [a[0] + dx * t1, a[1] + dy * t1], 0.16, 2.75, 0.72, wallCap, wallSide);
      };
      for (const [t0, t1] of merged) { emit(cursor, t0); cursor = t1; }
      emit(cursor, 1);
    }
  }
  const detail = c109VenueGeometry.interiors[key];
  if (!detail) return;
  const remap = ([px, py]) => {
    if (!wing.interiorRect) return [px, py];
    const [ox, oy, ow, oh] = wing.interiorRect;
    const [nx, ny, nw, nh] = wing.rect;
    return [nx + ((px - ox) / ow) * nw, ny + ((py - oy) / oh) * nh];
  };
  for (const [px, py, wall] of detail.pillars) {
    const [rx, ry] = remap([px, py]);
    if (!insideAny([rx, ry])) continue;
    const baseR = wall ? 0.42 : 0.34;
    const colR = wall ? 0.30 : 0.25;
    interior.box(rx, ry, baseR * 2, baseR * 2, 0.18, 0.42, '#a4b7d6', '#6b82ae');
    interior.box(rx, ry, colR * 2, colR * 2, 0.42, wall ? 2.1 : 1.6, '#cad9ef', '#869ec7');
  }
  for (const points of detail.openings) {
    const mapped = points.map(remap);
    if (mapped.every(insideAny)) interior.strip(mapped, 1.0, 0.24, '#7be3d2', 0.04);
  }
  for (const points of detail.structures) {
    const mapped = points.map(remap);
    const cx = mapped.reduce((s, p) => s + p[0], 0) / mapped.length;
    const cy = mapped.reduce((s, p) => s + p[1], 0) / mapped.length;
    if (insideAny([cx, cy])) interior.prism(mapped, 0.16, 0.24, '#8b9cb8', '#667ca6');
  }
}

function buildFloorInterior(level, elevation, builder) {
  const glass = '#88b6e0', post = '#cbd9ec', rail = '#dce8f6';
  const wallTop = '#cad9ee', wallSide = '#5e77a8';

  if (level === '1F') {
    // Conference Tower 1F walls & 101-104 room dividers
    // Reception Hall south of the corridor, rooms 101-104 north of it, and the entrance hall between the tower's legs
    builder.wallRing([[660, 444], [760, 444], [760, 515], [718, 515], [718, 572], [660, 572]], elevation, elevation + 2.7, 0.75, wallTop, wallSide, [{ pt: [751, 515], halfWidth: 5 }]);
    builder.wallRing(isoRect([662, 507, 53, 63]), elevation, elevation + 2.3, 0.5, '#b6c9e5', '#647cad', [{ pt: [690, 507], halfWidth: 5 }]);
    builder.wallRing(isoRect([662, 458, 71, 28]), elevation, elevation + 2.3, 0.5, '#b6c9e5', '#647cad', [{ pt: [673, 486], halfWidth: 2.5 }, { pt: [696, 486], halfWidth: 2.5 }, { pt: [721, 486], halfWidth: 2.5 }]);
    for (const x of [684, 707, 721]) builder.wallSegment([x, 458], [x, 486], elevation, elevation + 2.1, 0.4, '#b6c9e5', '#647cad');
    for (const tx of [673, 696, 714, 727]) builder.box(tx, 471, 6, 4.5, elevation + 0.05, elevation + 0.85, '#c4a678', '#8c724c');
    for (let y = 520; y <= 560; y += 10) {
      for (const tx of [672, 688, 704]) builder.box(tx, y, 9, 2, elevation + 0.05, elevation + 0.8, '#d9cbb3', '#968468');
    }
    // South lobby at the foot of the escalators, open to South 1 and the street
    builder.wallRing(isoRect([846, 200, 44, 34]), elevation, elevation + 2.4, 0.5, wallTop, wallSide, [{ pt: [856.6, 200], halfWidth: 7 }, { pt: [866, 234], halfWidth: 10 }]);
    builder.wallRing(isoRect([794, 10, 72, 26]), elevation, elevation + 1.25, 0.55, '#a8bad6', '#566a94', [{ pt: [830, 10], halfWidth: 9 }]);
    // Restaurant Avenue alcoves & tables
    builder.wallRing(isoRect([599, 469, 58, 28]), elevation, elevation + 2.1, 0.45, wallTop, wallSide, [{ pt: [628, 497], halfWidth: 7 }]);
    for (let x = 609; x <= 649; x += 12) {
      builder.box(x, 476, 5.5, 2.2, elevation + 0.05, elevation + 1.05, '#b88558', '#7d5737');
      builder.cylinder(x, 486, 1.3, elevation + 0.05, elevation + 0.8, '#d4c3a8', '#96846a');
    }
    // Central Terminal bus islands & shelters
    for (let x = 736; x <= 804; x += 34) {
      builder.box(x, 558, 20, 4.5, elevation - 0.1, elevation + 0.28, '#8fa6cc', '#5a7099');
      builder.box(x, 558, 13, 3.2, elevation + 2.7, elevation + 3.05, '#d5e4f5', '#87a2cb');
      builder.box(x - 5.5, 558, 0.45, 0.45, elevation + 0.28, elevation + 2.7, '#b5c7e0', '#7c92ba');
      builder.box(x + 5.5, 558, 0.45, 0.45, elevation + 0.28, elevation + 2.7, '#b5c7e0', '#7c92ba');
    }
    // Red Ball & Green Ball meeting sculptures
    builder.cylinder(500, 474, 2.2, elevation, elevation + 0.7, '#b5c4dc', '#7488ae');
    builder.cylinder(500, 474, 1.7, elevation + 0.7, elevation + 3.2, '#e04f4f', '#b53434');
    builder.cylinder(693, 454, 2.2, elevation, elevation + 0.7, '#b5c4dc', '#7488ae');
    builder.cylinder(693, 454, 1.7, elevation + 0.7, elevation + 3.2, '#43b36f', '#2d824f');
    return;
  }

  if (level === '2F') {
    // Glass balustrades along exposed outer edges of 2F plazas, concourses, Connecting Bridge, and Yagura Bridge
    builder.railing([[716, 530], [716, 602], [818, 602], [818, 551], [867, 551], [867, 506]], elevation, 1.15, post, glass, rail, false);
    builder.railing([[186, 458], [518, 458]], elevation, 1.1, post, glass, rail, false);
    builder.railing([[186, 506], [518, 506]], elevation, 1.1, post, glass, rail, false);
    builder.railing([[490, 478], [580, 532], [648, 502]], elevation, 1.1, post, glass, rail, false);
    builder.railing([[486, 507], [584, 580], [664, 502]], elevation, 1.1, post, glass, rail, false);
    builder.railing([[358, 459], [399, 459], [399, 474], [358, 474]], elevation, 1.05, post, glass, rail, true);
    builder.railing([[461, 458], [474, 458], [474, 471], [461, 471]], elevation, 1.05, post, glass, rail, true);
    builder.railing([[878.5, 476], [878.5, 200]], elevation, 1.1, post, glass, rail, false);
    builder.railing([[756, 651], [756, 700]], elevation, 1.15, post, glass, rail, false);
    builder.railing([[783, 651], [783, 700]], elevation, 1.15, post, glass, rail, false);
    // Moving Walkways on the 2F Connecting Bridge (two parallel lanes from site.js)
    for (const lane of [[[501, 500], [573, 544]], [[507, 491], [579, 535]]]) {
      builder.strip(lane, 3.4, elevation + 0.14, '#9cb5d8', 0.12);
      builder.strip(lane, 2.4, elevation + 0.19, '#3a4f78', 0.08);
      builder.railing(lane, elevation + 0.10, 0.95, post, glass, rail);
    }
    // The Main Gate stands in the Entrance Hall's glass front, which faces the plaza (+x)
    builder.box(741, 471, 1.8, 1.6, elevation, elevation + 4.3, '#dce8f8', '#6882b3');
    builder.box(741, 489, 1.8, 1.6, elevation, elevation + 4.3, '#dce8f8', '#6882b3');
    builder.wallSegment([741, 471], [741, 489], elevation + 3.5, elevation + 4.6, 2.2, '#e9f2fc', '#2a437c');
    builder.wallSegment([739, 457], [739, 471], elevation, elevation + 2.8, 0.55, wallTop, glass);
    builder.wallSegment([739, 489], [739, 497], elevation, elevation + 2.8, 0.55, wallTop, glass);
    for (let y = 474; y <= 486; y += 3) {
      builder.box(741, y, 1.8, 0.35, elevation, elevation + 1.05, '#c8d9ee', '#6e84ad');
    }
    // The tower's four legs stand on the plaza and carry everything above
    for (const [low, , leg] of c109VenueStructure.tower) {
      if (low === 0 && isoCenter(leg)[0] > 760) builder.prism(leg, elevation, elevation + 4.4, '#edefea', '#c3c9d2');
    }
    // West-South reception canopy
    builder.box(800, 485, 11, 6, elevation + 2.6, elevation + 3.1, '#f2e3c2', '#c0641d');
    for (const [cx, cy] of [[795, 482.5], [805, 482.5], [795, 487.5], [805, 487.5]]) {
      builder.box(cx, cy, 0.35, 0.35, elevation, elevation + 2.6, '#d9e4f2', '#8296ba');
    }
    // East Galleria 2F colonnade piers
    for (let x = 235; x <= 505; x += 38) {
      builder.box(x, 462, 0.85, 0.85, elevation, elevation + 2.9, '#cad9ef', '#768fb8');
      builder.box(x, 502, 0.85, 0.85, elevation, elevation + 2.9, '#cad9ef', '#768fb8');
    }
    // South 1-2 entrance hall & South Parking parapet
    builder.wallRing(isoRect([793, 199, 75, 21]), elevation, elevation + 2.6, 0.6, wallTop, wallSide, [{ pt: [825, 210], halfWidth: 8 }]);
    builder.wallRing(isoRect([794, 10, 72, 26]), elevation, elevation + 1.3, 0.55, '#a8bad6', '#566a94', [{ pt: [863, 36], halfWidth: 5 }]);
    return;
  }

  if (level === '3F') {
    builder.wallRing(isoRect([180, 465, 28, 34]), elevation, elevation + 2.4, 0.55, wallTop, wallSide, [{ pt: [208, 482], halfWidth: 5 }]);
    for (const [x, y] of [[187, 483], [194, 491], [187, 492], [195, 473]]) {
      builder.cylinder(x, y, 1.5, elevation + 0.05, elevation + 0.85, '#d9cbb3', '#968468');
    }
    // Rooftop Terrace: planters along the roof of the South Connecting Passage
    builder.railing(isoRect([868, 234, 12, 184]), elevation, 1.15, post, glass, rail, true);
    for (let y = 250; y <= 395; y += 24) {
      builder.box(870.5, y, 2.6, 8, elevation, elevation + 0.65, '#b8c6db', '#6c7ea6');
      builder.box(870.5, y, 1.8, 7, elevation + 0.65, elevation + 1.35, '#42865f', '#2f6647');
    }
    builder.wallRing(isoRect([846, 200, 44, 34]), elevation, elevation + 2.4, 0.5, wallTop, wallSide, [{ pt: [874, 234], halfWidth: 5 }]);
    return;
  }

  if (level === '4F') {
    const upper = c109VenueGeometry.exterior.filter(([, , floor]) => floor === 4);
    const islandColors = ['#d9b56c', '#85b4d9', '#c788a8', '#84c2a3'];
    for (const [id, , , points] of upper) {
      const [cx, cy] = isoCenter(points);
      const entryPt = id[0] === 'W' ? [cx + 22, cy + 32] : [cx + 30, cy];
      builder.wallRing(points, elevation, elevation + 3.4, 0.8, wallTop, wallSide, [{ pt: entryPt, halfWidth: 9 }]);
      const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
      const x0 = Math.min(...xs) + 10, x1 = Math.max(...xs) - 10;
      const y0 = Math.min(...ys) + 10, y1 = Math.max(...ys) - 10;
      let idx = 0;
      for (let x = x0 + 6; x <= x1 - 6; x += 22) {
        for (let y = y0 + 6; y <= y1 - 6; y += 22) {
          builder.box(x, y, 0.9, 0.9, elevation, elevation + 3.2, '#c5d5eb', '#758cb8');
          if (x + 11 <= x1 - 4 && y + 11 <= y1 - 4) {
            const paint = islandColors[idx++ % islandColors.length];
            builder.box(x + 11, y + 11, 13, 12, elevation + 0.05, elevation + 1.8, paint, '#566b96');
            builder.box(x + 11, y + 11, 10, 9, elevation + 1.8, elevation + 2.35, '#eef3fb', paint);
          }
        }
      }
    }
    for (const [, points] of c109VenueGeometry.roofDecks) {
      builder.railing(points, elevation, 1.15, post, glass, rail, true);
    }
    builder.wallRing(isoRect([865, 40, 15, 160]), elevation, elevation + 1.8, 0.45, post, wallSide, [{ pt: [865, 130], halfWidth: 18 }]);
    return;
  }

  if (level === '5F') {
    builder.wallRing(isoRect([794, 10, 72, 26]), elevation, elevation + 1.25, 0.55, '#b2c2db', '#5c6f98');
    for (let x = 804; x <= 846; x += 14) {
      builder.box(x, 23, 1.0, 1.0, elevation, elevation + 2.6, '#c5d4e8', '#7388b0');
      builder.strip([[x + 7, 13], [x + 7, 33]], 0.45, elevation + 0.04, '#dce6f5', 0.04);
    }
    return;
  }

  if (level === '6F' || level === '7F' || level === '8F') {
    const plate = venueLevels[level].rooms.find(room => room.plate);
    builder.wallRing(plate.points, elevation, elevation + 1.55, 0.65, '#dce8f6', '#8db6df');
    for (const room of venueLevels[level].rooms) {
      if (!room.label || room.kind === 'walk') continue;
      if (level === '7F' && room.label === 'International Conference Hall') {
        builder.wallRing(room.points, elevation, elevation + 3.1, 0.65, wallTop, wallSide, [{ pt: [746, 477], halfWidth: 5 }]);
        builder.box(768, 461, 26, 6, elevation + 0.05, elevation + 1.15, '#b58c5a', '#7c5d37');
        builder.wallSegment([757, 457.5], [779, 457.5], elevation + 1.15, elevation + 3.2, 0.9, '#dce6f4', '#4e6392');
        // seating rows that rise away from the stage, split by two aisles
        for (let row = 0; row < 6; row++) {
          const y = 469 + row * 4.6, h = elevation + 0.35 + row * 0.32;
          for (const [cx, w] of [[754, 9], [768, 13], [782, 9]]) {
            builder.box(cx, y, w, 3.4, elevation + 0.04, h, '#5b73ab', '#3e5282');
            builder.box(cx, y + 1.2, w - 0.6, 0.9, h, h + 0.65, '#8fa7db', '#5b73ab');
          }
        }
      } else {
        const [cx, cy] = isoCenter(room.points);
        const deep = Math.max(...room.points.map(p => p[1])) - cy;
        builder.wallRing(room.points, elevation, elevation + 2.5, 0.55, wallTop, wallSide, [{ pt: [cx, cy + deep], halfWidth: 3 }]);
        builder.box(cx, cy, 6, Math.min(5, deep), elevation + 0.04, elevation + 0.85, '#c4a87c', '#826a48');
      }
    }
    return;
  }

  if (level === 'B1') {
    for (const room of venueLevels.B1.rooms) {
      builder.wallRing(room.points, elevation, elevation + 2.3, 0.7, '#9db0ce', '#4c5f87');
      const xs = room.points.map(p => p[0]), ys = room.points.map(p => p[1]);
      for (let x = Math.min(...xs) + 18; x <= Math.max(...xs) - 18; x += 26) {
        for (let y = Math.min(...ys) + 18; y <= Math.max(...ys) - 18; y += 28) {
          builder.box(x, y, 1.3, 1.3, elevation, elevation + 2.3, '#bacbe2', '#6479a4');
          builder.strip([[x + 12, y - 8], [x + 12, y + 8]], 0.45, elevation + 0.04, '#cbd8ec', 0.04);
        }
      }
    }
  }
}

function buildFloorFacilityProps(level, elevation, builder) {
  const skip = new Set(['stairs', 'escalator', 'elevator', 'ramp', 'station', 'bus', 'taxi', 'ferry', 'parking']);
  for (const [kind, x, y, , links] of venueLevels[level].facilities) {
    if (skip.has(kind)) continue;
    const deck = level === 'OUT' && links?.length === 1 && links[0] === '2F';
    const base = deck ? isoHeight['2F'] : elevation;
    const accent = venueFacilityTypes[kind]?.[2] || '#4a72a8';
    if (kind === 'wc' || kind === 'accessible') {
      builder.box(x, y, 5.2, 4.0, base + 0.04, base + 2.0, '#d8e4f2', '#7089b4');
      builder.box(x, y, 5.4, 4.2, base + 2.0, base + 2.25, accent, accent);
    } else if (kind === 'info' || kind === 'hq' || kind === 'intl' || kind === 'ticket') {
      builder.box(x, y, 4.6, 2.2, base + 0.04, base + 1.15, '#eef4fb', accent);
      builder.box(x + 1.8, y - 0.6, 0.8, 0.8, base + 1.15, base + 2.45, accent, accent);
    } else if (kind === 'aid') {
      builder.box(x, y, 4.6, 3.8, base + 0.04, base + 2.1, '#eef4fb', '#8ea6cc');
      builder.box(x, y, 2.2, 0.7, base + 2.1, base + 2.3, '#d94b4b', '#d94b4b');
      builder.box(x, y, 0.7, 2.2, base + 2.1, base + 2.3, '#d94b4b', '#d94b4b');
    } else if (kind === 'locker') {
      builder.box(x, y, 4.4, 1.6, base + 0.04, base + 1.85, '#c2d7e8', '#4b808e');
    } else if (kind === 'food' || kind === 'shop') {
      builder.box(x, y - 1.2, 4.8, 2.0, base + 0.04, base + 1.2, '#e8d7c0', accent);
      builder.cylinder(x - 1.5, y + 1.5, 0.9, base + 0.04, base + 0.8, '#d4c3a8', '#8f7d63');
      builder.cylinder(x + 1.5, y + 1.5, 0.9, base + 0.04, base + 0.8, '#d4c3a8', '#8f7d63');
    } else if (kind === 'changing' || kind === 'cloak') {
      builder.box(x, y, 6.2, 4.8, base + 0.04, base + 2.2, '#e4d5e8', accent);
    } else if (kind === 'entry') {
      builder.box(x - 2.4, y, 0.7, 0.7, base + 0.04, base + 3.2, '#dce8f6', accent);
      builder.box(x + 2.4, y, 0.7, 0.7, base + 0.04, base + 3.2, '#dce8f6', accent);
      builder.wallSegment([x - 2.4, y], [x + 2.4, y], base + 2.6, base + 3.3, 0.8, '#e8f1fc', accent);
    } else if (kind === 'cosplay' || kind === 'queue') {
      builder.box(x - 2.2, y, 0.45, 0.45, base + 0.04, base + 1.9, accent, accent);
      builder.box(x + 2.2, y, 0.45, 0.45, base + 0.04, base + 1.9, accent, accent);
      builder.wallSegment([x - 2.2, y], [x + 2.2, y], base + 1.6, base + 1.95, 0.45, '#f2e8f5', accent);
    }
  }
}
