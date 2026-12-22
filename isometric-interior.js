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
    builder.wallRing([[660, 444], [760, 444], [760, 515], [718, 515], [718, 549], [660, 549]], elevation, elevation + 2.7, 0.75, wallTop, wallSide, [{ pt: [751, 515], halfWidth: 5 }]);
    builder.wallRing(isoRect([669, 507, 46, 40]), elevation, elevation + 2.3, 0.5, '#b6c9e5', '#647cad', [{ pt: [690, 507], halfWidth: 5 }]);
    builder.wallRing(isoRect([662, 458, 71, 28]), elevation, elevation + 2.3, 0.5, '#b6c9e5', '#647cad', [{ pt: [673, 486], halfWidth: 2.5 }, { pt: [696, 486], halfWidth: 2.5 }, { pt: [721, 486], halfWidth: 2.5 }]);
    for (const x of [684, 707, 721]) builder.wallSegment([x, 458], [x, 486], elevation, elevation + 2.1, 0.4, '#b6c9e5', '#647cad');
    for (const tx of [673, 696, 714, 727]) builder.box(tx, 471, 6, 4.5, elevation + 0.05, elevation + 0.85, '#c4a678', '#8c724c');
    for (let y = 517; y <= 541; y += 8) {
      for (const tx of [677, 691, 705]) builder.box(tx, y, 9, 2, elevation + 0.05, elevation + 0.8, '#d9cbb3', '#968468');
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
