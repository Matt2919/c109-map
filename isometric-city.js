// The outside view: Tokyo Big Sight's exterior and its neighbors, modeled from photographs.
// Shapes and positions were traced on the GSI aerial photo, laid over this grid with the surveyed hall corners; it lines up
// within about 5 units. Colors, facades and roof shapes follow photographs. docs/ISOMETRIC.md lists the sources.

const isoMix = (a, b, t) => '#' + new C109Three.Color(a).lerp(new C109Three.Color(b), t).getHexString();
// The lots that were cleared in 2025-26: beside Ariake Park Building, and where the Panasonic Center stood
const isoLots = [[536, 850, 718, 922], [810, 932, 862, 1070], [866, 990, 942, 1070]];
const isoOnLot = points => isoLots.some(([x0, y0, x1, y1]) => points.filter(([x, y]) => x > x0 && x < x1 && y > y0 && y < y1).length > points.length / 2);

const isoBox = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const isoTurned = (cx, cy, r) => [[cx, cy - r], [cx + r, cy], [cx, cy + r], [cx - r, cy]];

// Shapes the mesh builder does not have. Their light comes from the direction of each face, with the same sun as the shadows.
function isoShapes(b) {
  const sun = new C109Three.Vector3(-isoSun.x, gridPerMetre, -isoSun.y).normalize();
  const edge1 = new C109Three.Vector3(), edge2 = new C109Three.Vector3();
  // A flat, sloped face. Each corner is [x, y, height in metres].
  function plane(corners, paint, gain = 1) {
    const at = corners.map(([x, y, h]) => isoWorld([x, y], h));
    const normal = edge1.subVectors(at[1], at[0]).cross(edge2.subVectors(at[2], at[0])).normalize();
    if (normal.y < 0) normal.negate();
    const shade = gain * Math.max(0.46, Math.min(1.1, 0.42 + 0.58 * normal.dot(sun) / sun.y));
    for (let i = 2; i < at.length; i++) b.face(at[0], at[i - 1], at[i], paint, shade);
  }
  const ringAt = (ring, h) => ring.map(([x, y]) => [x, y, h]);
  function pyramid(ring, low, top, high, paint) {
    ring.forEach((p, i) => plane([[...p, low], [...ring[(i + 1) % ring.length], low], [...top, high]], paint));
  }
  // The four faces between two rings with the same number of corners
  function skirt(ringA, a, ringB, c, paint) {
    ringA.forEach((p, i) => {
      const j = (i + 1) % ringA.length;
      plane([[...p, a], [...ringA[j], a], [...ringB[j], c], [...ringB[i], c]], paint);
    });
  }
  // A gabled roof along x or y, with its two end walls
  function gable(x0, y0, x1, y1, low, ridge, paint, along = 'x') {
    if (along === 'x') {
      const m = (y0 + y1) / 2;
      plane([[x0, y0, low], [x1, y0, low], [x1, m, ridge], [x0, m, ridge]], paint);
      plane([[x0, m, ridge], [x1, m, ridge], [x1, y1, low], [x0, y1, low]], paint);
      for (const x of [x0, x1]) plane([[x, y0, low], [x, y1, low], [x, m, ridge]], paint, 0.8);
    } else {
      const m = (x0 + x1) / 2;
      plane([[x0, y0, low], [x0, y1, low], [m, y1, ridge], [m, y0, ridge]], paint);
      plane([[m, y0, ridge], [m, y1, ridge], [x1, y1, low], [x1, y0, low]], paint);
      for (const y of [y0, y1]) plane([[x0, y, low], [x1, y, low], [m, y, ridge]], paint, 0.8);
    }
  }
  // A round roof: "along" is its axis
  function barrel(x0, y0, x1, y1, low, rise, paint, along = 'x', parts = 9, power = 0.75) {
    const at = t => low + rise * Math.pow(Math.sin(Math.PI * t), power);
    for (let i = 0; i < parts; i++) {
      const t = i / parts, u = (i + 1) / parts;
      if (along === 'x') {
        const [p, q] = [t, u].map(v => y0 + (y1 - y0) * v);
        plane([[x0, p, at(t)], [x1, p, at(t)], [x1, q, at(u)], [x0, q, at(u)]], paint);
        for (const x of [x0, x1]) plane([[x, p, low], [x, q, low], [x, q, at(u)], [x, p, at(t)]], paint, 0.78);
      } else {
        const [p, q] = [t, u].map(v => x0 + (x1 - x0) * v);
        plane([[p, y0, at(t)], [p, y1, at(t)], [q, y1, at(u)], [q, y0, at(u)]], paint);
        for (const y of [y0, y1]) plane([[p, y, low], [q, y, low], [q, y, at(u)], [p, y, at(t)]], paint, 0.78);
      }
    }
  }
  const sides = ring => {
    const sign = C109Three.ShapeUtils.isClockWise(ring.map(([x, y]) => new C109Three.Vector2(x, y))) ? -1 : 1;
    return ring.map((a, i) => {
      const c = ring[(i + 1) % ring.length], dx = c[0] - a[0], dy = c[1] - a[1], length = Math.hypot(dx, dy) || 1;
      return { a, c, length, out: [sign * dy / length, -sign * dx / length], light: 0.78 + sign * (0.55 * dx + 0.83 * dy) / length * 0.2 };
    });
  };
  // A facade: a band of wall and a band of glass on every storey, and upright fins if asked.
  function facade(ring, low, high, { wall, glass, storey = 4, share = 0.55, fins = 0, fin = wall, roof }) {
    const count = Math.max(1, Math.round((high - low) / storey)), step = (high - low) / count;
    const quad = (p, q, from, to, paint, shade) => {
      const [k, l, m, n] = [isoWorld(p, from), isoWorld(q, from), isoWorld(q, to), isoWorld(p, to)];
      b.face(k, l, m, paint, [shade(from), shade(from), shade(to)]);
      b.face(k, m, n, paint, [shade(from), shade(to), shade(to)]);
    };
    for (const { a, c, length, out, light } of sides(ring)) {
      const shade = h => light * (0.76 + 0.24 * Math.min(1, (h - low) / 26));
      for (let i = 0; i < count; i++) {
        const foot = low + i * step;
        quad(a, c, foot, foot + step * (1 - share), wall, shade);
        quad(a, c, foot + step * (1 - share), foot + step, glass, shade);
      }
      if (!fins || length < fins) continue;
      const n = Math.max(1, Math.round(length / fins));
      for (let i = 0; i <= n; i++) {
        const t = Math.min(1 - 0.35 / length, Math.max(0.35 / length, i / n)), w = 0.3 / length;
        const at = v => [a[0] + (c[0] - a[0]) * v + out[0] * 0.12, a[1] + (c[1] - a[1]) * v + out[1] * 0.12];
        quad(at(t - w), at(t + w), low, high, fin, shade);
      }
    }
    if (roof) {
      b.prism(ring, high, high, roof);
      b.strip([...ring, ring[0]], 0.8, high + 0.9, isoMix(roof, '#ffffff', 0.35), 1.1);
    }
  }
  // A straight bar between two points in space, for trusses, masts and cables
  function bar(p, low, q, high, width, paint) {
    if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.05) b.box(p[0], p[1], width, width, Math.min(low, high), Math.max(low, high), paint, paint);
    else b.strip([p, q], width, [low, high], paint, width * 0.9);
  }
  // Zigzag truss along a line, between two heights
  function truss(p, q, low, high, step, paint, width = 0.55) {
    const n = Math.max(2, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / step)), at = t => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    bar(p, low, q, low, width, paint);
    bar(p, high, q, high, width, paint);
    for (let i = 0; i < n; i++) bar(at(i / n), i % 2 ? high : low, at((i + 1) / n), i % 2 ? low : high, width * 0.8, paint);
  }
  // White canopy on posts along a line, as around the plaza and the Symbol Promenade
  function canopy(points, width, height, paint = '#f4f6f8', posts = 9, foot = 0) {
    const ground = typeof foot === 'function' ? foot : () => foot;
    const heights = Array.isArray(height) ? height : points.map(() => height);
    b.strip(points, width, heights.map(h => h), paint, 0.35);
    b.strip(points, width * 0.3, heights.map(h => h + 0.45), '#ffffff', 0.45);
    for (let i = 1; i < points.length; i++) {
      const [p, q] = [points[i - 1], points[i]], n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / posts));
      for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t; b.box(x, y, 0.35, 0.35, ground(x, y), heights[i - 1] + (heights[i] - heights[i - 1]) * t - 0.36, '#dfe5ec'); }
    }
  }
  // The pointed white sails at the corners of the decks
  function sail(x, y, base, size = 4.2, high = 6) {
    b.box(x, y, 0.5, 0.5, base, base + high, '#e8edf2');
    pyramid(isoTurned(x, y, size), base + high - 2.6, [x, y], base + high + 1.4, '#fbfcfd');
  }
  return { plane, ringAt, pyramid, skirt, gable, barrel, facade, bar, truss, canopy, sail };
}

// ---- Hall roofs (part of each hall's shell, so they also show on 1F) ----
const isoRoofGrey = '#dcdfdd';
// The East halls' roofs: a square, a square turned by 45 degrees, a smaller square and a pyramid, each raised over a dark band
function isoSteppedRoof(b, cx, cy, halfX, halfY, eave, paint) {
  const { plane, pyramid } = isoShapes(b), dark = '#55617f', ridge = isoMix(paint, '#ffffff', 0.5);
  const square = r => isoBox(cx - halfX * r, cy - halfY * r, cx + halfX * r, cy + halfY * r), turned = r => [[cx, cy - halfY * r], [cx + halfX * r, cy], [cx, cy + halfY * r], [cx - halfX * r, cy]];
  const wall = (ring, low, high) => b.prism(ring, low, high, dark, dark, high, false);
  const [d1, s1, d2, s2, peak] = [eave + 2.2, eave + 5, eave + 6.8, eave + 8.4, eave + 15], big = turned(1), small = turned(0.5), mid = square(0.5);
  square(1).forEach((corner, i) => plane([[...corner, eave], [...big[(i + 3) % 4], eave + 0.5], [...big[i], eave + 0.5]], paint));
  wall(big, eave + 0.4, d1);
  big.forEach((tip, i) => plane([[...tip, d1], [...mid[i], s1], [...mid[(i + 1) % 4], s1]], paint));
  wall(mid, s1 - 0.4, s1 + 1.6);
  mid.forEach((corner, i) => plane([[...corner, s1 + 1.6], [...small[(i + 3) % 4], d2 + 0.4], [...small[i], d2 + 0.4]], paint));
  wall(small, d2 + 0.2, s2 + 0.2);
  pyramid(small, s2 + 0.2, [cx, cy], peak, paint);
  for (const [ring, h] of [[square(1), eave + 0.25], [big, d1 + 0.15], [mid, s1 + 1.75], [small, s2 + 0.35]]) b.strip([...ring, ring[0]], 0.65, h, ridge, 0.3);
}
// The outer walls of the halls as the venue's plan draws them. The booth plan's own hall outlines are a little smaller.
const isoHallWalls = {
  e7: [[[20, 619.8], [20, 600], [95, 478.4], [160.8, 478.4], [160.8, 619.8]]],
  e8: [[[95.8, 477.2], [148, 387], [191.8, 387], [170.4, 468.4], [161, 477.2]]],
  w12: [[[661.3, 248.3], [767, 248.3], [767, 311.2], [723.3, 311.2], [723.3, 408.6], [661.3, 408.6]], [[767, 248.3], [771, 248.3], [784, 254.8], [861, 254.8], [871.2, 259.8], [871.2, 407.2], [818.6, 408.4], [809.8, 399.2], [809.8, 311.2], [767, 311.2]]],
  s12: [[[782.8, 206.4], [858.2, 206.4], [846.8, 217.4], [846.8, 231.2], [782.8, 231.2]]],
  // 4F
  w12up: [[[661.3, 248.3], [771, 248.3], [786, 254.4], [824.2, 255.8], [824.2, 302.2], [816.4, 310.6], [723.3, 310.6], [723.3, 404.6], [718, 411.8], [661.3, 411.8]]],
  s12up: [[[782.8, 36.8], [876, 36.8], [876, 206], [782.8, 206]]],
};
const isoHallShells = {
  ...isoHallWalls,
  s12: [[[782.8, 36.8], [876, 36.8], [876, 206.4], [858.2, 206.4], [846.8, 217.4], [846.8, 231.2], [782.8, 231.2]]],
  e123: [[[226, 341], [523, 341], [523, 452.6], [226, 452.6]]],
  e456: [[[176, 508.8], [471.4, 508.8], [471.4, 603], [176, 603]]],
};
function isoHallRoof(b, wing, ground, upper, heights, upperTop) {
  const shapes = isoShapes(b), { plane, pyramid, facade } = shapes, { key, color } = wing;
  const tint = isoMix(isoRoofGrey, color, key === 'e456' ? 0.1 : 0.16), concrete = '#bfc5cf', edge = isoMix(color, '#ffffff', 0.12);
  const annex = '#c5c3bf';
  if (key === 'e123' || key === 'e456') {
    for (const [, , , points] of ground) {
      const xs = points.map(p => p[0]), ys = points.map(p => p[1]), [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      const main = key === 'e123' ? isoBox(x0 + 0.6, 350.5, x1 - 0.6, 446) : isoBox(x0 + 0.6, 508.8, x1 - 0.6, 591.5);
      const low = key === 'e123' ? [isoBox(x0 + 3, y0, x1 - 3, 350), isoBox(x0 + 3, 446.4, x1 - 3, 452.6)] : [isoBox(x0 + 3, 592, x1 - 3, y1)];
      // The freight side: low blocks with shutters and a gap in the middle
      for (const ring of low) {
        const [[ax, ay], , [bx, by]] = ring, gap = (ax + bx) / 2;
        for (const [l, r] of [[ax, gap - 3], [gap + 3, bx]]) {
          b.prism(isoBox(l, ay, r, by), -0.2, 13, annex, concrete);
          b.strip([...isoBox(l, ay, r, by), [l, ay]], 0.6, 13.6, '#ebecea', 0.7);
          const face = by > 500 || ay < 340 ? (ay < 340 ? ay - 0.1 : by + 0.1) : 0;
          if (face) for (let x = l + 7; x < r - 5; x += 11) b.box(x, face, 7, 0.25, 0, 6.5, '#7885a5', '#7885a5');
        }
      }
      facade(main, -0.2, heights, { wall: concrete, glass: '#93a2bd', storey: 6.2, share: 0.16, fins: 12, fin: '#a9b1c0' });
      b.strip([...main, main[0]], 0.9, heights - 1.2, edge, 1.3);
      isoSteppedRoof(b, (main[0][0] + main[1][0]) / 2, (main[0][1] + main[2][1]) / 2, (main[1][0] - main[0][0]) / 2 - 0.4, (main[2][1] - main[0][1]) / 2 - 0.4, heights, tint);
    }
  } else if (key === 'e7' || key === 'e8') {
    // One long white roof over East 7, the Link Space and East 8, almost flat
    for (const points of isoHallWalls[key]) {
      facade(points, -0.2, heights, { wall: '#c9ced7', glass: '#9fb0c8', storey: 5, share: 0.2, fins: 13, fin: '#b2bac8' });
      b.prism(points, heights, heights, isoMix('#edf1f1', color, 0.2));
      b.strip([...points, points[0]], 1, heights + 0.9, '#ffffff', 1);
      b.strip([...points, points[0]], 0.7, heights - 1.6, edge, 1.2);
      const ys = points.map(p => p[1]);
      for (let y = Math.min(...ys) + 8; y < Math.max(...ys) - 4; y += 8) {
        const hits = isoCross(points, 1, y);
        if (hits.length > 1) b.strip([[hits[0] + 1.5, y], [hits.at(-1) - 1.5, y]], 0.22, heights + 0.08, '#cfd8dc', 0.1);
      }
    }
  } else {
    for (const points of isoHallWalls[key]) facade(points, -0.2, heights, { wall: '#c3c7ce', glass: '#8fa3bf', storey: 6, share: 0.3, fins: 12, fin: '#b0b7c4', roof: annex });
    if (key === 'w12') {
      // West 3-4: five square bays, each with a raised pyramid turned by 45 degrees, around the skylight of the atrium
      const eave = upperTop - 4;
      for (const points of isoHallWalls.w12up) {
        facade(points, 18.84, eave - 1.5, { wall: '#c8c8c6', glass: '#8fa3bf', storey: 5, share: 0.25, fins: 12, fin: '#b5b8bd', roof: annex });
        b.strip([...points, points[0]], 0.8, eave - 2.6, edge, 1.2);
      }
      for (const [cx, cy] of [[696, 279], [745, 279], [793, 279], [695.5, 328], [695, 376.5]]) {
        const r = 22.8, ring = isoBox(cx - r, cy - r, cx + r, cy + r), diamond = isoTurned(cx, cy, r);
        b.prism(ring, eave - 1.6, eave, tint, '#6f7990');
        b.strip([...ring, ring[0]], 0.6, eave + 0.2, '#eceeec', 0.3);
        b.prism(diamond, eave, eave + 1.7, tint, '#5b6785', undefined, false);
        pyramid(diamond, eave + 1.7, [cx, cy], eave + 7, tint);
        b.strip([...diamond, diamond[0]], 0.6, eave + 1.9, '#f0f2f0', 0.3);
      }
    } else {
      // South 3-4: solar panels on two flat pyramids in a white frame
      const top = upperTop, panel = isoMix('#6f7f99', color, 0.08), frame = '#e6ebee';
      for (const points of isoHallWalls.s12up) facade(points, -0.2, top - 1, { wall: '#eceff2', glass: '#6fa3cc', storey: 4.6, share: 0.5 });
      b.prism(isoBox(790, 38, 872, 200), top - 1.4, top, frame, '#cdd6df');
      for (const cy of [79, 155]) {
        const ring = isoBox(796.5, cy - 38, 868, cy + 38), center = [832.5, cy], tips = [[832.5, cy - 38], [868, cy], [832.5, cy + 38], [796.5, cy]];
        b.prism(ring, top, top + 0.7, panel, frame);
        pyramid(tips, top + 0.9, center, top + 6, panel);
        for (const tip of tips) b.strip([tip, center], 1.5, [top + 1.3, top + 6.4], frame, 0.4);
        b.strip([...tips, tips[0]], 1.2, top + 1.25, frame, 0.4);
        tips.forEach((tip, i) => {
          const next = tips[(i + 1) % 4], corner = [i === 0 || i === 1 ? 868 : 796.5, i === 1 || i === 2 ? cy + 38 : cy - 38];
          b.strip([[(tip[0] + next[0]) / 2, (tip[1] + next[1]) / 2], corner], 1.1, top + 1, frame, 0.3);
          // Rows of panels
          for (const t of [0.33, 0.66]) {
            const p = [tip[0] + (center[0] - tip[0]) * t, tip[1] + (center[1] - tip[1]) * t], q = [next[0] + (center[0] - next[0]) * t, next[1] + (center[1] - next[1]) * t];
            b.strip([p, q], 0.45, top + 1.2 + 5.1 * t, frame, 0.25);
          }
        });
      }
    }
  }
}
// Where a line at one coordinate crosses a ring
function isoCross(ring, axis, at) {
  const hits = [];
  ring.forEach((a, i) => {
    const c = ring[(i + 1) % ring.length];
    if (a[axis] <= at !== c[axis] <= at) hits.push(a[1 - axis] + ((at - a[axis]) / (c[axis] - a[axis])) * (c[1 - axis] - a[1 - axis]));
  });
  return hits.sort((p, q) => p - q);
}

// ---- The Conference Tower: four upside-down pyramids of bronze-grey titanium panels on glass legs ----
const isoTitanium = '#b3aa9b', isoTitaniumSeam = '#91887a';
function isoTowerFace(b, base, low, top, high) {
  const { plane } = isoShapes(b);
  // Panels are triangles, so every storey gets a row of diagonals between two level seams
  for (let k = 0; k < 4; k++) {
    const n = (k + 1) % 4, lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    const outward = [base[k][0] + base[n][0] - base[0][0] - base[2][0], base[k][1] + base[n][1] - base[0][1] - base[2][1]];
    const face = [0.86, 1.02, 0.9, 0.74][k];
    const quad = [isoWorld(base[k], low), isoWorld(base[n], low), isoWorld(top[n], high), isoWorld(top[k], high)];
    b.face(quad[0], quad[1], quad[2], isoTitanium, face);
    b.face(quad[0], quad[2], quad[3], isoTitanium, face);
    const size = Math.hypot(...outward) || 1, push = p => [p[0] + outward[0] / size * 0.12, p[1] + outward[1] / size * 0.12];
    const width = Math.hypot(top[n][0] - top[k][0], top[n][1] - top[k][1]), cells = Math.max(2, Math.round(width / 5.5));
    // Seams lie in the face itself, so they keep one width from every side
    const seam = (p, q, low1, high1, along) => {
      const w = [along[0] * 0.13, along[1] * 0.13];
      const c = [isoWorld([p[0] - w[0], p[1] - w[1]], low1), isoWorld([p[0] + w[0], p[1] + w[1]], low1), isoWorld([q[0] + w[0], q[1] + w[1]], high1), isoWorld([q[0] - w[0], q[1] - w[1]], high1)];
      b.face(c[0], c[1], c[2], isoTitaniumSeam, face);
      b.face(c[0], c[2], c[3], isoTitaniumSeam, face);
    };
    const along = [(top[n][0] - top[k][0]) / width, (top[n][1] - top[k][1]) / width];
    for (let i = 0; i < cells; i++) {
      const foot = push(lerp(base[k], base[n], (i + 0.5) / cells));
      for (const t of [i / cells, (i + 1) / cells]) seam(foot, push(lerp(top[k], top[n], t)), low, high, along);
    }
    const [l1, l2] = [push(lerp(top[k], base[k], 0.05)), push(lerp(top[n], base[n], 0.05))], line = [l1, l2, push(top[n]), push(top[k])].map((q, i) => isoWorld(q, i < 2 ? high - (high - low) * 0.05 : high));
    b.face(line[0], line[1], line[2], isoTitaniumSeam, face);
    b.face(line[0], line[2], line[3], isoTitaniumSeam, face);
    b.strip([base[k], top[k]], 0.5, [low + 0.15, high + 0.15], '#ccc5b8', 0.35);
  }
}
function isoTowerRoof(b, high) {
  const { plane, facade } = isoShapes(b), [x0, y0, x1, y1] = [768.3 - 52.7, 477 - 52.2, 768.3 + 52.7, 477 + 52.2], [cx, cy] = [768.3, 477];
  const outer = isoBox(x0, y0, x1, y1), core = isoBox(cx - 31, cy - 31, cx + 31, cy + 31), stone = '#c9c7c1';
  b.prism(outer, high, high, stone);
  b.strip([...outer, outer[0]], 1.4, high + 1.1, '#dedbd4', 1.3);
  // The roof folds up from the middle of each side to the plant deck
  const tips = [[cx, y0 + 1], [x1 - 1, cy], [cx, y1 - 1], [x0 + 1, cy]];
  tips.forEach((tip, i) => plane([[...tip, high + 0.3], [...core[i], high + 3.4], [...core[(i + 1) % 4], high + 3.4]], '#d1cec7'));
  for (const side of [-1, 1]) {
    const bed = [[cx + side * 36, y1 - 19], [cx + side * 16, y1 - 19], [cx + side * 4, y1 - 4], [cx + side * 41, y1 - 4]];
    b.prism(bed, high + 0.1, high + 0.35, '#8d9a63');
    for (let i = 0; i < 9; i++) b.strip([[cx + side * (9 + i * 4), y1 - 4.5], [cx + side * (14 + i * 3), y1 - 12]], 0.7, high + 0.6, '#b9b59c', 0.3);
  }
  facade(core, high, high + 4.2, { wall: '#aeb4bd', glass: '#7d8798', storey: 4.2, share: 0.4, fins: 4, fin: '#c8cdd4' });
  b.prism(core, high + 4.2, high + 4.2, '#666f83');
  b.strip([...core, core[0]], 0.9, high + 5, '#e6e9ec', 0.9);
  for (const side of [-1, 1]) {
    for (let i = -3; i <= 3; i++) b.box(cx + side * 25, cy + i * 5, 8.5, 3, high + 4.2, high + 6, '#8d96a6', '#5a6377');
    for (const end of [-1, 1]) facade(isoBox(cx + side * 26 - 5, cy + end * 26 - 5, cx + side * 26 + 5, cy + end * 26 + 5), high + 4.2, high + 11.5, { wall: '#eef1f4', glass: '#b9c3d0', storey: 1.8, share: 0.5, fins: 2.5, fin: '#ffffff', roof: '#8c95a5' });
  }
  const pad = isoTurned(cx, cy, 22.5), green = isoBox(cx - 11, cy - 11, cx + 11, cy + 11), deck = high + 6.4;
  b.prism(pad, high + 4.2, deck, '#7a8294', '#4f586c');
  b.strip([...pad, pad[0]], 0.8, deck + 0.3, '#dfe4ea', 0.4);
  b.prism(green, deck, deck + 0.12, '#6fbf98');
  b.strip([...green, green[0]], 0.7, deck + 0.2, '#d8efe3', 0.1);
  for (const [p, q] of [[[-3, -4], [-3, 4]], [[3, -4], [3, 4]], [[-3, 0], [3, 0]]]) b.strip([[cx + p[0], cy + p[1]], [cx + q[0], cy + q[1]]], 1, deck + 0.24, '#f0c9a0', 0.1);
}

// ---- The venue between its halls: Galleria, bridges, entrance hall, decks and roofs ----
function buildOutsideVenue(site, exterior) {
  const b = exterior, shapes = isoShapes(b), { plane, pyramid, gable, barrel, facade, bar, truss, canopy, sail } = shapes;
  const white = '#f2f5f7', concrete = '#c6cad1', glassRoof = '#dbe8ec', stone = '#d9d5c9';

  // East Galleria: a long gabled glass roof between two rows of low roofs, with white trusses along its edges
  for (const [y0, y1] of [[453, 455.6], [486.6, 508.4]]) b.prism(isoBox(187, y0, 510, y1), -0.2, 12.4, '#c5c3bf', concrete);
  facade(isoBox(188, 456, 510, 486), -0.2, 13.6, { wall: '#ccd2da', glass: '#9cc3d6', storey: 4.5, share: 0.6, fins: 9, fin: white });
  gable(195, 455.5, 507, 486.5, 13.6, 18.6, glassRoof);
  for (let x = 195; x <= 507; x += 7.8) for (const side of [-1, 1]) bar([x, 471], 18.8, [x, 471 + side * 15.5], 13.8, 0.35, white);
  bar([195, 471], 18.9, [507, 471], 18.9, 0.8, white);
  for (const y of [453.6, 488.4]) truss([200, y], [504, y], 12.6, 15.8, 6.5, white, 0.4);
  b.prism(isoBox(510.2, 453, 520, 471.6), -0.2, 13.6, '#c5c3bf', concrete); pyramid(isoBox(508.4, 459, 520.4, 471.5), 15, [514.4, 465.2], 19, white); for (const [x, y] of [[519, 460.4], [519, 470]]) b.box(x, y, 0.6, 0.6, 13.6, 15.2, white);

  // Link Space between East 7-8 and the Galleria
  b.prism([[171.6, 466], [186.4, 466], [186.4, 498], [162.4, 498]], 5, 12, '#e2e6e8', concrete);

  // Connecting bridge over the road: a flat grey roof between two leaning glass walls
  const bridge = [[511, 504.4], [579, 543.4]], over = 26;
  b.strip(bridge, over - 4.8, 13.6, '#b9bfc6', 0.5);
  b.strip(bridge, over + 0.4, 7.18, '#d2d2cd', 1.1);
  for (const side of [-1, 1]) {
    const run = Math.hypot(bridge[1][0] - bridge[0][0], bridge[1][1] - bridge[0][1]), dx = (bridge[1][0] - bridge[0][0]) / run, dy = (bridge[1][1] - bridge[0][1]) / run;
    const edge = bridge.map(([x, y]) => [x - dy * side * over / 2, y + dx * side * over / 2]), top = bridge.map(([x, y]) => [x - dy * side * (over / 2 - 2.4), y + dx * side * (over / 2 - 2.4)]);
    plane([[...edge[0], 7.2], [...edge[1], 7.2], [...top[1], 13.1], [...top[0], 13.1]], '#a9cbd8');
    for (const { at } of isoAlong(edge, 5.2)) { const out = [-dy * side * 0.4, dx * side * 0.4]; bar([at[0] + out[0], at[1] + out[1]], 7.2, [at[0] + dy * side * 2.4 + out[0], at[1] - dx * side * 2.4 + out[1]], 13.1, 0.34, white); }
    bar(top[0], 13.63, top[1], 13.63, 0.9, white); // just above the roof, or its top flickers with it
  }
  for (const [from, to] of [[0.1, 0.37], [0.62, 0.9]]) bar([0, 1].map(i => bridge[0][i] + (bridge[1][i] - bridge[0][i]) * from), 14.4, [0, 1].map(i => bridge[0][i] + (bridge[1][i] - bridge[0][i]) * to), 14.4, 0.8, '#8d97a5'); // the depot track passes over the gap
  for (const { at: [x, y] } of isoAlong(bridge, 28, 12)) b.cylinder(x, y, 1.6, -0.2, 6.05, '#c3c9d2', '#aab2be');

  // North Concourse: a saw-tooth row of pyramid roofs
  const north = [[587, 532], [596.5, 538], [628, 504.4], [666.8, 504.4], [652, 520.6], [652, 535.8], [609, 579.6], [594, 579.6], [579, 564.5], [583, 560.5], [575.6, 556]];
  facade(north, -0.2, 12.5, { wall: '#cfd3d8', glass: '#8fb6cb', storey: 6, share: 0.6, fins: 6, fin: white, roof: '#cdd0d0' });
  for (let k = 0; k < 4; k++) {
    for (const [dx, dy, full] of [[0, 0, 1], [0, -14.4, k < 3]]) {
      if (!full) continue;
      const ring = isoBox(594.2 + 14.4 * k + dx, 564.4 - 14.4 * k + dy, 608.6 + 14.4 * k + dx, 578.8 - 14.4 * k + dy);
      pyramid(ring, 13.2, isoCenter(ring), 16.6, '#d3d5d3');
      b.strip([...ring, ring[0]], 0.34, 13.6, white, 0.4);
    }
  }
  

  b.strip([[584.8, 553.2], [627.6, 509.4]], 2.8, 14.4, '#8f959e', 1.86);

  // Entrance Hall and the roof over the Event Plaza: glass gables held by white trusses, with dark service strips beside them
  facade([[617, 457], [619, 449], [736, 449], [736, 504], [668, 504], [628, 504], [619, 504], [617, 497]], -0.2, 14, { wall: '#c9ced6', glass: '#8db4c8', storey: 7, share: 0.65, fins: 7, fin: white, roof: '#cfd3d6' });
  for (const [x0, x1, y0, y1, hall] of [[624, 732, 463, 490, true], [822, 866, 463, 489, false]]) {
    if (!hall) for (const [c, d] of [[448.2, 457.2], [495.2, 504]]) facade(isoBox(820, c, 868, d), 7.02, 12.5, { wall: '#d5d9de', glass: '#8db4c8', storey: 5.5, share: 0.6, fins: 6, fin: white });
    for (const [c, d] of [[449.4, 457.4], [495, 503.6]]) b.prism(isoBox(hall ? x0 : 820, c, hall ? 730 : 868, d), hall ? 14.02 : 12.5, hall ? 15.2 : 13.6, '#6d768a', '#99a3b4');
    if (hall) b.prism(isoBox(x0, y0, x1, y1), 14.02, 17, '#dfe6ea', '#a9c5d2');
    gable(x0, y0, x1, y1, 17, 21.5, glassRoof);
    // Each truss stands beside the roof: two chords and a zigzag, tied to the ridge
    for (const [y, side] of [[y0 - 1.6, -1], [y1 + 1.6, 1]]) {
      bar([x0, y], hall ? 15.6 : 14, [x1, y], hall ? 15.6 : 14, 0.5, white); bar([x0 + 4.6, y + side * 2.4], 24, [x1 - 4.6, y + side * 2.4], 24, 0.5, white);
      for (let x = x0; x < x1 - 4; x += 9.2) {
        bar([x + 0.4, y], hall ? 15.9 : 14.3, [x + 4.4, y + side * 2.2], 23.7, 0.36, white); bar([x + 4.8, y + side * 2.2], 23.7, [x + 8.8, y], hall ? 15.9 : 14.3, 0.36, white);
        b.box(x + 4.6, y + side * 2.4, 0.4, 0.4, hall ? 15.2 : 13.6, 23.5, white, '#dfe6ec');
      }
      for (const x of [x0 + 1, x1 - 1]) b.box(x, y, 0.7, 0.7, hall ? 14 : 13.6, hall ? 15.1 : 13.55, white, '#dfe6ec');
    }
    for (let x = x0 + 9.2; x < x1 - 2; x += 9.2) for (const y of [y0, y1]) bar([x, y], 17.35, [x, (y0 + y1) / 2], 21.85, 0.3, white);
    bar([x0 + 0.2, (y0 + y1) / 2], 22.1, [x1 - 0.2, (y0 + y1) / 2], 22.1, 0.6, white);
  }
  for (const [x, y] of [[622.6, 452.6], [671.4, 453], [622.6, 500.4]]) facade(isoBox(x - 3, y - 3, x + 3, y + 3), 15.25, 19.5, { wall: white, glass: '#a5b3c4', storey: 4.2, share: 0.4, roof: '#d4dae0' });

  // South Concourse: the folded glass front between the Entrance Hall and the West halls
  const folded = [[684, 448.8], [724, 408.6], [724, 389.4], [732.8, 392.6], [738.4, 387.2], [746, 393.2], [760, 379.9], [774, 379.8], [781.2, 387.7], [767.2, 388.6], [767.2, 402.8], [759.5, 396.2], [752.6, 403.2], [752.6, 417.5], [745.5, 410.7], [738.1, 418.2], [738.1, 432.3], [731, 425.2], [723.8, 432.6], [723.8, 448.8]];
  facade(folded, 5.9, 13.4, { wall: '#cfd3d8', glass: '#8fb6cb', storey: 7.5, share: 0.7, fins: 4.8, fin: white, roof: '#cdd0d0' });
  facade([[664.8, 417.6], [711.6, 417.6], [682, 448.8], [664.8, 448.8]], -0.2, 13.2, { wall: '#d5d8db', glass: '#9fb2c4', storey: 6.6, share: 0.3, fins: 9, fin: '#c3c8cf', roof: '#c9ccce' });

  // Reception Hall: a plain white roof over a glass front toward the garden
  facade(isoBox(667.4, 504.4, 723, 552.8), -0.2, 16.5, { wall: '#dfe3e6', glass: '#7fabc0', storey: 5.5, share: 0.6, fins: 4.6, fin: white, roof: '#f6f7f7' });
  truss([667.4, 554.6], [723, 554.6], 14.2, 16.6, 4.6, white, 0.4);
  b.strip([[666, 555.8], [724, 555.8]], 4, 17.5, white, 0.5);

  // The escalator from the Entrance Hall up into the tower: a landing on the roof, then a glass tube
  facade(isoBox(682, 495.4, 692, 503.2), 15.25, 19.4, { wall: '#c9d6de', glass: '#9cc4d4', storey: 4.1, share: 0.75, fins: 2.6, fin: white, roof: '#dfe6ea' });
  b.strip([[692.5, 499.6], [736, 500.2]], 4.8, [19.7, 38], '#9cc4d4', 4.2);
  for (const side of [-1, 1]) b.strip([[693, 499.6 + side * 2.62], [736, 500.2 + side * 2.62]], 0.4, [20.2, 38.4], white, 0.5);
  for (let i = 1; i <= 10; i++) { const t = i / 11, x = 692.5 + 43.5 * t, h = 19.7 + 18.3 * t; b.box(x, 499.6 + 0.6 * t, 0.4, 5.1, h - 3.9, h + 0.32, white, '#dfe6ec'); }
  // The glazed core that shows in the gaps between the four pyramids
  for (const core of [isoBox(751.4, 451, 786, 503), isoBox(742, 460, 795, 493.6)]) facade(core, 28.6, 56, { wall: '#5e6778', glass: '#7fa6b8', storey: 4.4, share: 0.7, fins: 5, fin: '#8d97a6' });
  for (const [low, high, leg] of c109VenueStructure.tower) {
    if (low !== 0) continue;
    const [x, y] = isoCenter(leg), r = 6;
    facade(isoBox(x - r, y - r, x + r, y + r), 7, high + 0.6, { wall: '#dbe6ea', glass: '#7eb2c0', storey: 3.4, share: 0.78, fins: 3, fin: '#eaf2f5' });
  }

  // Entrance Plaza (2F): skylights, trees in tubs, sails and the white roof along the east edge
  const deck = isoHeight['2F'] + 0.12;
  for (const hole of [[[752.5, 545.7], [763.8, 534.2], [763.8, 545.7]], [[771, 545.7], [771, 534.2], [782.3, 545.7]], [[752.5, 553], [763.8, 553], [763.8, 564.6]], [[771, 553], [782.3, 553], [771, 564.6]], [[797, 510], [806, 510], [806, 519]], [[729, 580], [729, 589], [738, 589]], [[806, 580], [806, 589], [797, 589]]]) {
    b.prism(hole, deck, deck + 0.35, '#4c5f7c', '#e9ebe6');
    b.strip([...hole, hole[0]], 0.8, deck + 1, '#eceae2', 0.9);
  }
  for (const [x, y] of [[727, 536], [727, 545], [727, 560], [727, 570], [734, 529], [808, 536], [808, 545], [808, 560], [808, 570], [742, 592], [790, 592], [826, 540], [838, 540], [850, 540], [863, 541], [863, 520], [856.6, 514.6], [837, 508.4]]) {
    b.cylinder(x, y, 1.1, deck, deck + 0.8, '#8a7a60', '#cfcabd', 6);
    b.tapered(isoTurned(x, y, 1.7), deck + 1.2, isoTurned(x, y, 0.4), deck + 4, '#5f9a5e');
  }
  canopy([[815.4, 512], [815.4, 543.6]], 4.4, 11, white, 10, deck);
  canopy([[815.4, 554.4], [815.4, 592]], 4.4, 11, white, 10, deck);
  canopy([[812.6, 598.4], [780, 598.4]], 5, 11, white, 9, deck);
  canopy([[719.4, 557.6], [719.4, 592]], 4, 10.6, white, 10, deck);
  for (const [x, y] of [[814.4, 549], [863.6, 549], [719.4, 598], [815.8, 598]]) sail(x, y, deck, 4.2, x > 800 ? 9.6 : 8.5);
  for (const [x, y] of [[574.4, 598.6], [670.8, 598.4]]) sail(x, y, deck, 4.6, 7.5);
  b.box(622.6, 598.4, 6, 6, deck + 6, deck + 6.5, '#fbfcfd');
  for (const [dx, dy] of [[-2.8, -2.8], [2.8, -2.8], [2.8, 2.8], [-2.8, 2.8]]) b.box(622.6 + dx, 598.4 + dy, 0.4, 0.4, deck, deck + 6, '#dfe5ec');
  // Glass atrium with a garden in the middle of the Event Plaza deck
  b.prism(isoBox(833, 519, 846.4, 531), deck, deck + 0.5, '#5f8f5f', '#e2dfd5');
  gable(834.6, 520.4, 845, 529.8, deck + 0.55, deck + 5.6, '#a9cfd9');
  for (let x = 837.2; x <= 843; x += 2.6) for (const side of [-1, 1]) bar([x, 525.1 + side * 4.7], deck + 0.9, [x, 525.1], deck + 5.9, 0.22, white);

  // The food court under the Exhibition Plaza
  facade([[800.5, 405.4], [831.8, 437], [821.4, 447.4], [773.4, 447.4], [773.4, 432.4]], -0.2, 5.9, { wall: '#d3d6da', glass: '#8fb0c4', storey: 6, share: 0.5, fins: 5, fin: '#e3e6ea' });

  // Media tower: a white lattice cube on the lawn beside the station bridge
  const media = isoTurned(864.5, 595, 8.2);
  b.prism(media, 0, 22, '#8a93a3', '#56607a');
  for (let h = 1; h <= 22; h += 3) b.strip([...media, media[0]], 0.5, h, white, 0.45);
  media.forEach((p, i) => { for (let t = 0; t < 1; t += 0.25) { const q = media[(i + 1) % 4]; b.box(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, 0.5, 0.5, 0, 22.4, white, '#dfe5ec'); } });

  // West: the ribbed skylight of the atrium, the sloped roofs around it, and the sails of the Rooftop Exhibition Area
  const roof4 = 29;
  plane([[727, 312.6, roof4 - 1], [817, 312.6, roof4 - 1], [797, 326.4, 25], [743, 326.4, 25]], '#d0d1cf');
  plane([[727, 312.6, roof4 - 1], [743, 326.4, 25], [743, 379, 25], [727, 400, roof4 - 1]], '#ece9e2');
  for (const x of [746, 769, 791]) bar([x, 313], 28.6, [x, 326], 25.6, 1.4, white);
  for (const y of [328, 352, 377]) bar([727.6, y], 28.6, [742, y], 25.6, 1.8, white);
  b.prism(isoBox(744, 327, 794, 379), 20, 25, '#d3e6ec', '#b8c9d3');
  for (let k = 8; k < 94; k += 6.2) {
    const p = [746.5 + Math.max(0, k - 47) * 0.95, 329.5 + Math.min(47, k)], q = [746.5 + Math.min(47, k) * 0.95, 329.5 + Math.max(0, k - 47)];
    b.strip([p, q], 1.7, 25.8, '#fdfefe', 0.76);
  }
  b.strip([...isoBox(744.2, 327.2, 793.8, 378.8), [744.2, 327.2]], 1.8, 26, white, 1.2);
  b.strip([[719.6, 415.6], [742.6, 392.6]], 6.6, [17, 26], '#c9d6dc', 3.6);
  for (const [x, y] of [[757, 391], [766.6, 385]]) pyramid(isoBox(x - 4, y - 3.6, x + 4, y + 3.6), 13.6, [x, y], 17, '#ece9e3');
  for (const [x, y] of [[862, 262], [862, 305], [862, 353], [823, 353], [823, 400], [862, 400]]) sail(x, y, 20.1, 5, 6.5);
  for (let y = 262; y < 398; y += 6.8) if (Math.abs(y - 305) > 7 && Math.abs(y - 353) > 7) b.box(864.6, y, 1.2, 3.6, 20.1, 21, '#e8ebec', '#b9c2cf');
  for (let y = 316; y < 392; y += 7.5) if (Math.abs(y - 353) > 6) { b.cylinder(822, y, 1.3, 20.1, 20.9, '#8a7a60', '#d6d2c6', 6); b.tapered(isoTurned(822, y, 1.5), 21, isoTurned(822, y, 0.4), 23.4, '#5f9a5e'); }

  // South: the car park's roof with its ramp, the planted strip and glazed passage on the bay side, and the white entrance roof
  facade(isoBox(788, 2, 870, 36), -0.2, 27, { wall: '#aeb8bd', glass: '#66806f', storey: 3, share: 0.45, fins: 7, fin: '#cfd8dc', roof: '#e9edef' });
  b.strip([[806, 13], [842, 13]], 1.2, 28, '#cbd3d8', 1);
  for (const [i, x] of [798, 806, 813, 828, 838, 854].entries()) { b.box(x, 29.5, 2, 4.4, 27.1, 28.6, ['#f4f6f8', '#c0504a', '#dfe4ea', '#3b4a6b'][i % 4], '#2f3b59'); }
  facade([[876.6, 27.4], [887, 27.4], [887, 219], [876.8, 219], [876.8, 206], [876.6, 206]], -0.2, 13.8, { wall: '#eef1f4', glass: '#7fb4d6', storey: 6.8, share: 0.6, fins: 6, fin: white, roof: '#f3f6f7' });
  b.prism(isoBox(888, 27, 893, 216), -0.3, 1.6, '#7d9a66', '#d6dbe0');
  // The passage from the South lobby to the Event Plaza, with the Rooftop Terrace on it
  facade([[872.6, 252], [883.6, 252], [883.6, 461], [877.2, 488.8], [872.6, 488.8]], 5.9, 12.4, { wall: '#eef1f4', glass: '#7fb4d6', storey: 6.5, share: 0.55, fins: 6.4, fin: white });
  b.prism([[872.6, 252], [883.6, 252], [883.6, 461], [877.2, 488.8], [872.6, 488.8]], 12.4, 12.4, '#d9cfb9');
  b.strip([[883.3, 252.4], [883.3, 460.8]], 0.5, 13.4, white, 1); for (let y = 262; y < 420; y += 12) b.box(881, y, 2, 7, 12.42, 13.2, '#6b9a62', '#d8d4c8');
  for (let y = 262; y < 480; y += 24) b.box(878, y, 1.8, 1.8, -0.2, 5.9, '#c3c9d2', '#aab2be');
  const gate = isoTurned(866.5, 229.2, 20.5);
  facade([[847.8, 231.2], [866.5, 249.6], [886.6, 229.8], [877.2, 220.4], [876.2, 220.4], [876.2, 206.8], [859, 206.8], [847.8, 217.8]], -0.2, 24, { wall: '#eef1f4', glass: '#8fbdd8', storey: 6, share: 0.72, fins: 4.4, fin: white });
  b.prism(gate, 24, 25.4, '#f3f5f6', '#cfd8df');
  pyramid(isoTurned(867, 229.2, 6.6), 25.42, [867, 229.2], 28.6, '#a9ccd8');
  for (const x of [797, 806, 815, 826]) b.box(x, 214, 5, 5, 19.82, 21.6, '#eef1f3', '#a9b4c4');
}

// ---- The Yagura Bridge, stations, pier, vehicles and landmarks ----
function buildOutsideLandmarks(site, exterior, outsideLabels) {
  const b = site, { plane, pyramid, barrel, facade, bar, truss, canopy, sail, gable } = isoShapes(b), white = '#f4f6f8', blue = '#2f7fd2';
  const layerHeight = { 1: 7, 2: 10, 3: 13, 4: 15 };

  // Yagura Bridge: striped paving, a white roof along each side, and four blue masts beside the deck. They lean away from the
  // railway that passes over the middle and hold the bridge with cables.
  const deckAt = (x, y) => y < 700 ? 7 : Math.max(0, 7 * (733 - y) / 33);
  for (let y = 606; y < 698; y += 3.4) b.strip([[762.2, y], [773.4, y]], 1.5, 7.02, '#a7a396', 0);
  canopy([[776.4, 603], [776.4, 700], [776.4, 733], [776.4, 756.4]], 5, [10.4, 10.4, 3.9, 3.9], white, 9, deckAt);
  canopy([[759.6, 676], [759.6, 700], [759.6, 733], [759.6, 756.4]], 4.6, [10.4, 10.4, 3.9, 3.9], white, 9, deckAt);
  canopy([[756.8, 759.6], [779, 759.6]], 6, 3.9, white, 9);
  for (const x of [755.2, 780.8]) for (const side of [-1, 1]) {
    const foot = 663.6 + side * 9.4, lean = side * 3.6, inner = x < 768 ? 756.4 : 779.6;
    b.box((x + inner) / 2, foot, Math.abs(x - inner) + 2, 3.2, 5.6, 7.3, blue, '#2468b4');
    plane([[x - 0.8, foot - 1.2, 7.3], [x + 0.8, foot - 1.2, 7.3], [x + 0.8, foot - 0.9 + lean, 22], [x - 0.8, foot - 0.9 + lean, 22]], blue); plane([[x - 0.8, foot + 1.2, 7.3], [x + 0.8, foot + 1.2, 7.3], [x + 0.8, foot + 0.9 + lean, 22], [x - 0.8, foot + 0.9 + lean, 22]], blue);
    for (const dx of [-0.8, 0.8]) plane([[x + dx, foot - 1.2, 7.3], [x + dx, foot + 1.2, 7.3], [x + dx, foot + 0.9 + lean, 22], [x + dx, foot - 0.9 + lean, 22]], blue, 0.86);
    plane([[x - 0.8, foot - 0.9 + lean, 22], [x + 0.8, foot - 0.9 + lean, 22], [x + 0.8, foot + 0.9 + lean, 22], [x - 0.8, foot + 0.9 + lean, 22]], '#4b95e0');
    for (const [h, far] of [[13.5, 13], [17, 19], [20.6, 25]]) { const y = foot + lean * (h - 7.3) / 14.7 + side * 1.1; bar([x, y], h, [x, foot + side * far], 7, 0.24, '#29344f'); }
    b.box(x, foot + side * 19, 0.7, 15, 6, 6.98, blue, '#2468b4');
  }
  // The covered way winds from the bridge along the Symbol Promenade to Kokusai-tenjijo Station
  canopy([[753.4, 761.6], [743, 775], [743, 815], [728, 836], [727.5, 936], [724, 945], [723, 1024], [714, 1034.6], [670, 1035]], 4.6, 3.9, white, 10);
  canopy([[637, 1036], [618, 1024], [609, 1004], [608, 975]], 4.6, 3.9, white, 10);
  canopy([[709.6, 1030], [710, 946], [700, 935], [672, 933]], 4.6, 3.9, white, 10);
  b.prism(isoBox(673, 952, 678, 1017), -0.3, 0.1, '#aeb6c8');
  b.prism(isoBox(689, 952, 694, 1017), -0.3, 0.1, '#aeb6c8');

  // Yurikamome: two pale blue girders side by side with raised edges, on shared round piers
  const track = 13.4;
  for (const [kind, layer, points] of venueSite.rails) {
    if (kind !== 'y' || layer <= 0) continue;
    const side = by => points.map((p, i) => {
      const a = points[Math.max(0, i - 1)], c = points[Math.min(points.length - 1, i + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
      return [p[0] - (c[1] - a[1]) / l * by, p[1] + (c[0] - a[0]) / l * by];
    });
    b.strip(points, 4.3, track, '#a9bccb', 1.8);
    b.strip(points, 1, track + 0.03, '#6b7893', 0);
    if (points.length > 2) for (const edge of [side(2.1), side(-2.1)]) b.strip(edge, 0.36, track + 1, '#c9dae6', 1.3);
    for (const { at: [x, y] } of isoAlong(points, 34, 17)) {
      if (Math.abs(x - 768) < 18 || Math.abs(x - 868) < 8) continue;
      b.box(x, y, 2.6, 2.6, track - 3.2, track - 1.82, '#b7c1cd', '#9aa6b6');
      b.cylinder(x, y, 1.1, -0.3, track - 3.22, '#b3bdc9', '#97a3b4');
    }
  }
  for (const [, layer, points] of venueSite.roads) {
    if (layer <= 0 || points.every(([x, y]) => x > 615 && x < 655 && y > 250 && y < 445)) continue;
    const top = (layerHeight[layer] || 7) - 1.1;
    for (const { at: [x, y] } of isoAlong(points, 30, 15)) b.cylinder(x, y, 1.1, -0.3, top, '#8998b5', '#6d7c9e');
  }
  // Both stations are the same type: a concrete concourse below the tracks and a rounded roof with skylights and small trusses
  const station = (cx, cy, length, wide, along) => {
    const at = (u, v) => along === 'x' ? [cx + u, cy + v] : [cx + v, cy + u], half = length / 2, w = wide / 2;
    const ring = (l, m) => [at(-l, -m), at(l, -m), at(l, m), at(-l, m)];
    facade(ring(half - 5, w - 2.4), 6.5, 11.4, { wall: '#c5c8cc', glass: '#7f93ab', storey: 4.9, share: 0.35, fins: 5, fin: '#d6d9dc' });
    b.prism(ring(half, w), 11.4, 14.4, '#c9ced4', '#d9dde1');
    facade(ring(half - 2, w - 0.6), 14.4, 18.4, { wall: '#aeb8c4', glass: '#8aa9bf', storey: 4, share: 0.7, fins: 4, fin: '#e6ebf0' });
    const [[x0, y0], , [x1, y1]] = ring(half, w);
    barrel(Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1), 18.4, 4.2, '#aab2bb', along, 9, 0.6);
    for (let u = -half + 9; u <= half - 8; u += 6) {
      for (const v of [-4, 4]) { const [x, y] = at(u, v); b.box(x, y, along === 'x' ? 3 : 1.8, along === 'x' ? 1.8 : 3, 21.6, 22.9, '#dfe8ee', '#7c8796'); }
      const [p, q, r] = [at(u - 2.6, 0), at(u + 2.6, 0), at(u, 0)];
      bar(p, 22.6, r, 25, 0.35, white); bar(q, 22.6, r, 25, 0.35, white);
    }
    for (const u of [-half + 12, half - 12]) for (const v of [-w + 5, w - 5]) { const [x, y] = at(u, v); b.cylinder(x, y, 1.4, -0.3, 6.5, '#c3c9d2', '#a4adba'); }
  };
  // The tracks run in through the open ends
  const mouth = (cx, cy, half, wide, along) => { for (const end of [-1, 1]) { const u = end * (half + 0.06), at = v => along === 'x' ? [cx + u, cy + v] : [cx + v, cy + u]; for (const v of [-wide / 4, wide / 4]) { const p = at(v - 2.4), q = at(v + 2.4); plane([[...p, 13.4], [...q, 13.4], [...q, 18], [...p, 18]], '#2b3957', 0.9); } } };
  mouth(952.5, 662.3, 33, 21, 'x'); mouth(512.8, 978.5, 33.5, 27, 'y');
  station(952.5, 662.3, 66, 21, 'x');
  station(512.8, 978.5, 67, 27, 'y');
  // Station bridge: from the Yurikamome concourse over the road, with its covered way to the plaza
  canopy([[822.4, 588.6], [872, 636], [899, 636], [899, 651]], 6, 10.9, '#cfd5da', 9, 7.1);

  // Kokusai-tenjijo Station (Rinkai Line): a white tent roof and an arched glass front
  facade(isoBox(600, 1045, 718, 1082), -0.2, 8, { wall: '#cfd3d6', glass: '#8398b0', storey: 8, share: 0.35, fins: 8, fin: '#dfe3e6', roof: '#c2c5c6' });
  for (let i = 0; i < 5; i++) barrel(618 + i * 14.6, 1058, 632 + i * 14.6, 1083, 8.6, 8.4, '#f7f8f8', 'x', 8, 0.62);
  barrel(641, 1040, 667, 1058.5, 4, 12.6, '#f1f3f4', 'y', 12, 1);
  for (let i = 0; i <= 8; i++) { const t = Math.PI * i / 8; bar([654, 1039.7], 4.2, [654 - Math.cos(t) * 12.4, 1039.7], 4.2 + Math.sin(t) * 11.8, 0.4, i % 8 ? '#6f8fae' : '#c8506a'); }
  b.box(654, 1039.6, 26, 1, 2.6, 4.6, '#4d5b78', '#4d5b78');

  // Ariake Passenger Terminal: white stepped roofs on the quay, a round terrace, and the roofed pontoon
  b.prism([[900, 501], [927.6, 501], [927.6, 575], [922, 588], [910, 590], [902, 580], [900, 572]], -0.7, 0.4, '#cdc6bb', '#a9a79f');
  for (const [x0, y0, x1, y1, h] of [[913, 501, 927, 512, 7.6], [913, 512, 927, 529, 8.6], [913, 529, 927, 546, 7.8], [900, 507, 913, 524, 9.4], [900, 524, 913, 541, 8.6], [900, 541, 913, 558, 9.2], [900, 558, 913, 576, 8.4]]) {
    facade(isoBox(x0, y0, x1, y1), 0.4, h, { wall: '#dfe2e4', glass: '#7ea3ba', storey: 4, share: 0.55, fins: 4, fin: white });
    barrel(x0, y0, x1, y1, h, 1.5, '#fafbfb', 'x', 6, 0.7);
  }
  b.strip([[927.8, 517.5], [944.8, 517.5]], 4, [0.45, -1.9], '#d5d9dc', 0.5);
  for (const y of [515.2, 519.8]) truss([928.2, y], [944.6, y], 0.6, 2.6, 4.5, white, 0.3);
  b.prism(isoBox(945, 512.5, 987, 522.5), -3.7, -2.4, '#b9bfc6', '#6f7b92');
  canopy([[946, 517.5], [986, 517.5]], 9.4, 1.6, '#fafbfb', 7, -2.4);

  // "Saw, Sawing" (Claes Oldenburg and Coosje van Bruggen): a hand saw with a red handle, its blade in the lawn
  const blade = [[809.5, 629], [806.2, 614.5]], teeth = '#8fa0ad';
  b.strip(blade, 1, [0.4, 10.4], '#c4d0d8', 3.4);
  for (let i = 0; i < 8; i++) { const t = (i + 0.5) / 8, p = [blade[0][0] + (blade[1][0] - blade[0][0]) * t, blade[0][1] + (blade[1][1] - blade[0][1]) * t]; b.box(p[0], p[1] + 1.7, 0.9, 1, t * 10 - 2.6, t * 10 - 1.4, teeth, teeth); }
  b.strip([[806.4, 615], [803.8, 604.5]], 1.9, [11.6, 15.6], '#dc4a42', 1.4);
  b.strip([[806.4, 615], [803.8, 604.5]], 1.9, [8.4, 12.2], '#dc4a42', 1.4);
  for (const [x, y, h] of [[806.2, 614.6, 10], [803.9, 604.9, 14]]) b.box(x, y, 1.9, 2, h - 2, h + 1.6, '#dc4a42', '#b93630');

  // Trains, buses, taxis and the water bus
  const line = venueSite.rails.filter(([kind, layer, points]) => kind === 'y' && layer >= 2 && points.length > 4).sort((p, q) => q[2].length - p[2].length);
  for (const [rails, first] of [[line.find(([, layer]) => layer === 3), 218], [line[0], 380]]) {
    if (!rails) continue;
    const [, , points] = rails, base = track;
    for (const { at, way } of isoAlong(points, 9.4, first).slice(0, 6)) {
      const end = [at[0] + way[0] * 8.7, at[1] + way[1] * 8.7];
      b.prism(isoSegment(at, end, 2.6), base + 0.4, base + 3.7, '#eef2f6', '#e9eef4');
      b.prism(isoSegment(at, end, 2.7), base + 1.8, base + 2.9, '#24304e', '#24304e');
      b.prism(isoSegment(at, end, 2.72), base + 0.8, base + 1.1, '#1f8fd0', '#1f8fd0');
    }
  }
  const vehicle = ([x, y], length, wide, high, body, stripe, along = 'x') => {
    const size = (l, w) => along === 'x' ? [l, w] : [w, l];
    b.box(x, y, ...size(length, wide), 0.2, high, '#eef0ee', body);
    b.box(x, y, ...size(length * 0.95, wide + 0.08), high * 0.5, high * 0.84, '#27365a', '#27365a');
    if (stripe) b.box(x, y, ...size(length + 0.06, wide + 0.06), high * 0.22, high * 0.42, stripe, stripe);
  };
  const standing = [[975, 640.5], [963, 640.5], [607, 648.5], [681, 965], [681, 985], [697, 975], [840, 580], [887, 558], [870, 526], [883, 643], [735, 671], [614, 1012], [620, 1012], [626, 1012], [632, 1012]];
  // Toei buses are cream and green; the airport and shuttle coaches are white and red
  for (const [x, y, along] of [[975, 640.5, 'x'], [963, 640.5, 'x'], [607, 648.5, 'x'], [681, 965, 'y'], [681, 985, 'y'], [697, 975, 'y'], [840, 580, 'x'], [887, 558, 'y']]) vehicle([x, y], 11, 2.6, 3.2, '#6fbf5a', '#f4f1dc', along);
  for (const [x, y, along] of [[870, 526, 'y'], [883, 643, 'y'], [735, 671, 'x']]) vehicle([x, y], 12, 2.6, 3.4, '#f4f5f6', '#cf3d3d', along);
  for (const x of [614, 620, 626, 632]) vehicle([x, 1012], 4.6, 1.9, 1.6, x % 4 ? '#f0c64a' : '#2f3f66');
  // Traffic on the wide roads, on the left as in Japan
  const paints = ['#f2f4f6', '#d5dae2', '#3a4563', '#8d99b3', '#b8473f', '#e9edf2', '#4f7fb8'];
  for (const [kind, layer, points] of venueSite.roads) {
    if (kind < 3 || layer !== 0) continue;
    for (const { at: [x, y], way } of isoAlong(points, 26, 9)) {
      const chance = isoChance(x, y);
      if (chance < 0.5 || standing.some(([u, v]) => Math.hypot(u - x, v - y) < 12)) continue;
      const big = chance > 0.93, half = big ? 5 : 2.2, wide = big ? 2.5 : 1.9, off = kind >= 4 ? 3.6 : 2.2;
      const p = [x - way[1] * -off, y + way[0] * -off], ends = [[p[0] - way[0] * half, p[1] - way[1] * half], [p[0] + way[0] * half, p[1] + way[1] * half]];
      const paint = paints[Math.floor(chance * 997) % paints.length];
      b.prism(isoSegment(...ends, wide), -0.1, big ? 3.2 : 0.95, paint, paint);
      if (!big) b.prism(isoSegment(...ends.map((e, i) => [e[0] + way[0] * (i ? -1.1 : 0.8), e[1] + way[1] * (i ? -1.1 : 0.8)]), wide - 0.3), 0.95, 1.5, paint, '#24304e');
    }
  }
  const boat = (x, y, dir, long, paint) => {
    const at = (u, v) => [x + dir[0] * u - dir[1] * v, y + dir[1] * u + dir[0] * v];
    b.prism([at(-long, -3), at(long * 0.6, -3), at(long, 0), at(long * 0.6, 3), at(-long, 3)], -3.6, -1.7, '#f4f8fc', paint);
    b.prism([at(-long * 0.9, -2.5), at(long * 0.5, -2.5), at(long * 0.72, 0), at(long * 0.5, 2.5), at(-long * 0.9, 2.5)], -1.7, 0.6, '#a9d3ea', '#5f9cc4');
    b.strip([at(-long, -1.5), at(-long - 16, -5)], 0.9, -3.52, '#a9d4f4', 0);
    b.strip([at(-long, 1.5), at(-long - 16, 5)], 0.9, -3.52, '#a9d4f4', 0);
  };
  b.prism([[950, 526], [977, 526], [983, 528.5], [977, 531], [950, 531]], -3.6, -1.7, '#f4f8fc', '#3f6fb5');
  b.prism([[952, 526.6], [973, 526.6], [977, 528.5], [973, 530.4], [952, 530.4]], -1.7, 0.6, '#a9d3ea', '#5f9cc4');
  boat(1010, 330, [0.32, -0.95], 14, '#c04a42');

  const named = [
    [765, 690, 13, 'Yagura Bridge', 1], [-125, 748, 6, 'East Parking', 1, 'C109 East reception'],
    [952, 662, 26, 'Tokyo Big Sight Sta.', 1], [654, 1062, 18, 'Kokusai-tenjijo Sta.', 1], [513, 978, 26, 'Ariake Sta.', 1],
    [913, 545, 12, 'Water Bus Pier', 1], [765, 890, 1, 'Symbol Promenade Park', 1], [806, 612, 18, '"Saw, Sawing"', 0],
    [160, 860, 1, 'Disaster Prevention Park', 0], [864, 595, 24, 'Media Tower', 0],
  ];
  for (const [x, y, h, text, priority, note] of named) outsideLabels.push({ point: isoWorld([x, y], h), text, priority, note });
}

// ---- Neighbors ----
// Buildings with a model of their own. site.js still has their plain outlines; "at" finds and skips those.
const isoModeled = [
  [979, 774], [1099, 771], [829, 765], [601, 725], [674, 812], [405, 857], [313, 887], [411, 1016], [980, 956], [581, 1013], [566, 1029], [1069, 1035],
  [914, 546], [665, 1064], [713, 1050], [864, 597], [752, 755], [389, 1003], [368, 1035], [748, 982], [618, 540], [952, 662], [519, 983], [569, 161], [336, 182], [359, 63], [491, 155], [492, 230],
];
// "pick" gives the mesh builder for a building of this outline and height, so that towers in front of the venue can fade.
function buildOutsideCity(pick, outsideLabels) {
  const label = (x, y, h, text, priority = 0, note) => outsideLabels.push({ point: isoWorld([x, y], h), text, priority, note });
  const plant = (b, x, y, w, d, h, high = 3) => { b.box(x, y, w, d, h, h + high, '#d3d8df', '#97a1b2'); b.box(x, y, w * 0.5, d * 0.5, h + high, h + high + 0.5, '#7e899e', '#7e899e'); };
  const pad = (b, x, y, r, h) => { b.prism(isoBox(x - r, y - r, x + r, y + r), h, h + 1, '#6fbf98', '#dfe5ea'); b.strip([...isoTurned(x, y, r * 0.55), [x, y - r * 0.55]], 0.6, h + 1.15, '#eaf6ef', 0.1); };

  // TFT Building: cream bands, slanted glass sides toward the railway and the promenade, stair towers, and a glass street in the middle
  for (const [x0, x1, towers, glass] of [[900, 1040, [930, 1010], [943, 1000]], [1066, 1118, [1090], [1071, 1088]]]) {
    const ring = isoBox(x0, 704, x1, 841), b = pick(ring, 50), { plane, facade, gable, canopy } = isoShapes(b), cream = '#e6e4de', pane = '#7fb2c2';
    facade(isoBox(x0 - 3, 701, x1 + 3, 844), -0.2, 8, { wall: '#d3d2cd', glass: '#6f94a8', storey: 8, share: 0.55, fins: 6, fin: cream, roof: '#cfd0cc' });
    const y = (side, h) => side < 0 ? 706 + (h - 8) / 38 * 22 : 839 - (h - 8) / 38 * 22, storeys = 9, step = 38 / storeys;
    for (let i = 0; i < storeys; i++) {
      const [low, mid, high] = [8 + i * step, 8 + (i + 0.45) * step, 8 + (i + 1) * step];
      for (const side of [-1, 1]) {
        plane([[x0, y(side, low), low], [x1, y(side, low), low], [x1, y(side, mid), mid], [x0, y(side, mid), mid]], cream, 1.06);
        plane([[x0, y(side, mid), mid], [x1, y(side, mid), mid], [x1, y(side, high), high], [x0, y(side, high), high]], pane, 1.1);
      }
      for (const [x, light] of [[x0, 0.62], [x1, 0.95]]) {
        for (const [l, h, paint] of [[low, mid, cream], [mid, high, '#6f9fb4']]) {
          const c = [isoWorld([x, y(-1, l)], l), isoWorld([x, y(1, l)], l), isoWorld([x, y(1, h)], h), isoWorld([x, y(-1, h)], h)];
          b.face(c[0], c[1], c[2], paint, light); b.face(c[0], c[2], c[3], paint, light);
        }
      }
    }
    const roof = isoBox(x0, 728, x1, 817);
    b.prism(roof, 46, 46, '#c3c6ca');
    b.strip([...roof, roof[0]], 1.6, 47.4, '#eceae5', 1.5);
    for (const x of towers) for (const side of [-1, 1]) facade(isoBox(x - 4.5, side < 0 ? 704 : 816, x + 4.5, side < 0 ? 730 : 841), 8, 51, { wall: cream, glass: '#b9bfc4', storey: 6, share: 0.12, roof: '#d9d8d3' });
    b.prism(isoBox(glass[0], 758, glass[1], 781), 46, 47, '#8a94a4', '#d8dbe0');
    for (let x = glass[0]; x < glass[1] - 4; x += 5.6) gable(x, 758, x + 5.2, 781, 47, 49.6, '#a9ccd6', 'y');
    for (const row of [738, 749, 790, 804]) for (let x = x0 + 14; x < x1 - 9; x += 17) if (x < glass[0] - 4 || row !== 749) plant(b, x, row, 7, 6, 46, 2.6 + isoChance(x, row) * 2);
  }
  { const b = pick(isoBox(1040, 706, 1066, 778), 12); for (const y of [709, 772]) b.prism(isoBox(1041, y - 2.6, 1066, y + 2.6), 7, 11.5, '#dfe6ea', '#9fc0cf'); }
  label(970, 772, 58, 'TFT Building', 1, 'Changing / Cloak');

  // Ariake Frontier: Tower B (12 floors, 77 m) toward the venue, Tower A (21 floors, 116 m) behind it, and a glass atrium between
  {
    const body = [[824, 695], [838, 695], [843.5, 689], [849, 695], [863, 695], [863, 733], [858, 738], [829, 738], [824, 733]], tall = [[828, 786], [857, 786], [862, 791], [862, 818], [850, 818], [842, 827], [834, 818], [823, 818], [823, 791]];
    const b = pick(isoBox(823, 690, 863, 827), 116), { facade, plane, truss } = isoShapes(b), wall = '#6d8fc0', glass = '#2f5fa3', fin = '#a9c0e0';
    for (const [y0, y1] of [[703, 742], [779, 833]]) facade(isoBox(811, y0, 822.6, y1), -0.2, 11, { wall: '#aeb9ca', glass: '#4b6f9f', storey: 5, share: 0.6, fins: 5, fin: '#c9d4e3', roof: '#b8c0cc' });
    for (const [ring, high, cx, cy, pad] of [[body, 70, 843.5, 713, 733.5], [tall, 107, 842.5, 808, 793]]) {
      facade(ring, -0.2, high, { wall, glass, storey: 4.1, share: 0.68, fins: 3.6, fin });
      b.prism(ring, high, high, '#8d97a8');
      // The roof is an open frame above the plant
      facade(isoBox(cx - 13, cy - (high > 100 ? 3 : 13), cx + 13, cy + 12), high, high + 4.5, { wall: '#aab4c4', glass: '#5b6a86', storey: 2.2, share: 0.5, roof: '#79849a' });
      b.strip([...ring, ring[0]], 1.2, high + 6.2, '#c3d0e2', 1.2);
      for (const [x, y] of ring) b.box(x, y, 0.8, 0.8, high, high + 4.98, '#c3d0e2', '#8fa5c6');
      for (let y = Math.min(...ring.map(p => p[1])) + 4; y < Math.max(...ring.map(p => p[1])) - 3; y += 5) { const [l, r] = isoCross(ring, 1, y); if (Math.abs(y - pad) > (high > 100 ? 11 : 7.4)) b.strip([[l + 0.6, y], [r - 0.6, y]], 0.5, high + 5.6, '#c3d0e2', 0.5); }
    }
    b.prism(isoTurned(843.5, 793, 10), 107, 113.5, '#6fbf98', '#dfe5ea');
    b.prism(isoTurned(843.5, 731, 6), 70, 74.5, '#b8c0cc', '#9fabc0');
    const hall = [[823, 743.4], [853, 743.4], [860, 750], [860, 769], [852, 778], [824, 776], [817, 768], [817, 750]];
    facade(hall, -0.2, 26, { wall: '#c9d9e2', glass: '#7fb3c4', storey: 5, share: 0.8, fins: 4, fin: '#e2ecf1' });
    b.prism(hall, 26, 26, '#a5cbd3');
    for (let k = -34; k <= 34; k += 6.5) {
      const from = [838.5 + k * 0.7 - 20, 760 + k * 0.7 + 20], to = [838.5 + k * 0.7 + 20, 760 + k * 0.7 - 20], n = 24, inside = [];
      for (let i = 0; i <= n; i++) { const p = [from[0] + (to[0] - from[0]) * i / n, from[1] + (to[1] - from[1]) * i / n]; if (isoInside(p, hall)) inside.push(p); }
      if (inside.length > 2) b.strip([inside[0], inside.at(-1)], 0.9, 26.7, '#eaf3f5', 0.8);
    }
    label(842.5, 803, 119, 'Ariake Frontier');
  }

  // Ariake Central Tower: a dark glass block on white columns, with a low garden wing
  {
    const ring = isoBox(616, 692, 680.5, 749), b = pick(ring, 95), { facade } = isoShapes(b);
    facade(isoBox(622, 698, 675, 743), -0.2, 10, { wall: '#8fa6b4', glass: '#5d8299', storey: 5, share: 0.7 });
    for (let x = 619; x <= 679; x += 8.4) for (const y of [694.5, 746.5]) b.box(x, y, 1.3, 1.3, -0.2, 10, '#eef1f3', '#cfd6dd');
    facade(ring, 10, 95, { wall: '#557d92', glass: '#1f4a63', storey: 4.25, share: 0.72, fins: 3.2, fin: '#6f97aa', roof: '#aab1ba' });
    b.box(630, 722, 20, 44, 95, 98, '#c5cad1', '#8893a5'); pad(b, 648, 732, 6, 97); plant(b, 660, 706, 12, 8, 95); plant(b, 666, 724, 8, 10, 95);
    facade(isoBox(566, 693, 616, 748), -0.2, 14, { wall: '#c3cad2', glass: '#6f93a9', storey: 5, share: 0.6, fins: 5, fin: '#e2e7eb', roof: '#6f8f5b' });
    facade(isoBox(588, 704, 609, 735), 14, 20, { wall: '#8fa3b4', glass: '#4f7389', storey: 6, share: 0.8, fins: 3, fin: '#a9bccb', roof: '#7f95a8' });
    label(648, 720, 101, 'Ariake Central Tower');
  }

  // Ariake Park Building: the curved white hotel over a low wing, and a separate eight-storey block
  {
    const hotel = [[606, 799], [606, 814], [648, 814], [671, 812], [690, 807], [710, 797], [704, 785], [687, 794], [666, 799], [648, 800]];
    const b = pick(isoBox(549, 785, 720, 841), 80), { facade } = isoShapes(b), wall = '#dedbd4', glass = '#667a97';
    facade([[599, 790], [637, 790], [637, 783], [711, 783], [716, 790], [720, 800], [708, 808], [718, 823], [702, 829], [707, 838], [687, 840], [600, 840]], -0.2, 15, { wall: '#d5d3cd', glass: '#7e93a8', storey: 5, share: 0.45, fins: 7, fin: '#e6e4df', roof: '#b9bcc0' });
    facade(hotel, 15, 75, { wall, glass, storey: 3.5, share: 0.5, fins: 2.9, fin: wall, roof: '#bfc2c6' });
    facade([[648, 801.4], [665.6, 800.4], [665.6, 811], [648, 812.6]], 75.02, 88, { wall, glass, storey: 6.5, share: 0.3, roof: '#cfd2d5' });
    b.strip([[691, 801.6], [704, 794.4]], 7, 79, '#c9cdd2', 3.96); b.box(626, 806, 26, 9, 75, 78.4, '#cdd1d6', '#9aa4b4');
    facade(isoBox(549, 791, 592, 839), -0.2, 40, { wall: '#d3d1cb', glass: '#75879d', storey: 4.6, share: 0.45, fins: 5, fin: '#dfddd7', roof: '#b3b7bc' });
    for (const [x, y] of [[560, 800], [575, 800], [560, 812], [562, 829], [578, 829]]) plant(b, x, y, 9, 5, 40);
    plant(b, 618, 829, 22, 10, 15, 1.4); plant(b, 665, 830, 32, 9, 15, 1);
    label(660, 803, 92, 'Ariake Park Bldg');
  }

  // Cancer Institute Hospital: stepped cream blocks with long rows of windows, and a round entrance roof
  {
    const b = pick(isoBox(325, 809, 455, 899), 52), { facade } = isoShapes(b), wall = '#e0d8c6', glass = '#7c8ca3', roof = '#c5c6c4';
    const block = (x0, y0, x1, y1, high, low = -0.2) => facade(isoBox(x0, y0, x1, y1), low, high, { wall, glass, storey: 4, share: 0.42, fins: 9, fin: '#d3cab6', roof });
    block(296, 828, 344, 850, 16); block(294, 860, 319, 895, 30); block(350, 809, 438, 829, 24); block(344, 829, 352, 860, 20); block(418, 829, 440, 856, 20);
    block(331, 881, 452, 900, 17); block(330, 858, 455, 881, 46);
    b.prism(isoBox(345, 884, 448, 896), 17, 17.6, '#8fae6a'); b.prism(isoBox(356, 832, 414, 856), -0.2, 5, '#8fae6a', wall);
    b.box(391, 868, 34, 20, 46, 51.5, '#cfd2d3', '#aab0b8'); pad(b, 394, 869, 10, 51.5); plant(b, 350, 869, 22, 12, 46, 4); plant(b, 432, 869, 22, 12, 46, 4);
    b.prism(isoBox(353, 811, 436, 827), 24, 25.6, '#aeb4bb', '#8d97a6'); for (let x = 356; x < 436; x += 6) b.strip([[x, 811], [x, 827]], 0.7, 26, '#dfe3e6', 0.4);
    b.cylinder(451, 835, 9.5, 4.2, 5.4, '#eef0f1', '#c9ced6', 20); b.cylinder(451, 835, 1.4, -0.2, 4.2, '#d9dde2', '#b4bcc8');
    label(392, 868, 60, 'Cancer Institute Hospital');
  }

  // Disaster prevention headquarters (Sona Area): a low hall with a roof garden and a tall white antenna mast
  {
    const b = pick(isoBox(337, 982, 440, 1053), 16), { facade, truss } = isoShapes(b);
    facade(isoBox(338, 1018, 442, 1054), -0.2, 13, { wall: '#d3d3cf', glass: '#7f93a6', storey: 6, share: 0.4, fins: 8, fin: '#e1e1dd', roof: '#c3c3bf' });
    facade(isoBox(338, 982, 436, 1018), -0.2, 8, { wall: '#d3d3cf', glass: '#7f93a6', storey: 8, share: 0.4, fins: 8, fin: '#e1e1dd', roof: '#7fa161' });
    b.prism(isoBox(359, 1023, 405, 1053), 13, 15.4, '#aab7c4', '#8c99ab');
    b.cylinder(379, 997, 7.5, 8, 11.5, '#e9edef', '#c9d1d8', 16); b.box(379, 997, 6, 7, 11.5, 11.8, '#6d7f98', '#6d7f98');
    b.cylinder(420, 1002, 2.1, 8, 78, '#f1f3f5', '#dfe4e9', 12);
    for (const h of [60, 66, 72]) { b.cylinder(420, 1002, 4.6, h, h + 0.6, '#cfd6dd', '#aab5c3', 12); b.box(423.6, 1002, 1.6, 3, h + 0.6, h + 3.2, '#e9edf0', '#b9c2ce'); b.box(416.4, 1002, 1.6, 3, h + 0.6, h + 3.2, '#e9edf0', '#b9c2ce'); }
    for (let i = 0; i < 4; i++) b.box(420, 1002, 1.1, 1.1, 78 + i * 3, 81 + i * 3, i % 2 ? '#f4f6f8' : '#d8503f', i % 2 ? '#f4f6f8' : '#d8503f');
  }

  // Sotetsu Grand Fresa: two white wings of hotel rooms with small square windows
  {
    const b = pick(isoBox(932, 939, 1012, 974), 91), { facade } = isoShapes(b), wall = '#eceae6', glass = '#7d8ba0';
    facade(isoBox(933, 939, 1011.5, 958), -0.2, 84, { wall, glass, storey: 4, share: 0.36, fins: 3.4, fin: wall, roof: '#c9cbce' });
    facade(isoBox(932, 958.2, 949.8, 973.5), -0.2, 91, { wall, glass, storey: 4, share: 0.3, fins: 4, fin: wall, roof: '#d3d5d7' });
    facade(isoBox(992.2, 958.2, 1011.5, 974), -0.2, 66, { wall, glass, storey: 4, share: 0.36, fins: 3.4, fin: wall, roof: '#8fae7a' });
    facade(isoBox(950, 958.2, 992, 974), -0.2, 9, { wall, glass, storey: 4.5, share: 0.5, roof: '#aab0b8' });
    pad(b, 975, 948, 6, 84); b.prism(isoBox(951, 939.5, 958, 940.5), 80, 83, '#d23c3c', '#d23c3c');
    label(972, 955, 94, 'Sotetsu Grand Fresa');
  }

  // DoubleTree by Hilton (17 floors) beside the station square
  {
    const b = pick(isoBox(549, 955, 597, 1056), 64), { facade } = isoShapes(b), wall = '#d9dbdd', glass = '#5f7690';
    facade(isoBox(577, 994, 596, 1055), -0.2, 64, { wall, glass, storey: 3.8, share: 0.5, fins: 3.6, fin: wall, roof: '#c2c6cb' });
    facade(isoBox(550, 996, 577, 1052), -0.2, 24, { wall: '#7c8da3', glass: '#3f5876', storey: 4, share: 0.6, fins: 4, fin: '#98a8bb', roof: '#68778e' });
    facade(isoBox(560, 955, 596, 992), -0.2, 14, { wall, glass, storey: 4.6, share: 0.5, fins: 5, fin: '#eceeef', roof: '#b9bdc2' });
    b.prism(isoBox(582, 958, 594, 988), 14, 14.6, '#86a765'); pad(b, 588, 1010, 5.5, 64); plant(b, 564, 1024, 8, 34, 24, 2);
    label(586, 1024, 72, 'DoubleTree by Hilton');
  }

  // TOC Ariake: twin 20-storey towers joined by a glass hall, over a long car park and shop block
  {
    const b = pick(isoBox(969, 1007, 1132, 1086), 100), { facade, gable } = isoShapes(b), wall = '#c3c8ce', glass = '#4f6d8d';
    for (const [x0, x1, px] of [[970, 1036, 1000], [1056, 1124, 1086]]) {
      facade(isoBox(x0, 1008, x1, 1043), -0.2, 100, { wall, glass, storey: 4.8, share: 0.6, fins: 4.2, fin: '#dfe2e5', roof: '#b3b8bf' });
      pad(b, px, 1026, 8, 101); plant(b, px + 20, 1022, 16, 12, 100, 4); plant(b, px - 19, 1026, 12, 16, 100, 4);
    }
    facade(isoBox(1036, 1012, 1056, 1043), -0.2, 24, { wall: '#c9d9e2', glass: '#6fa3b9', storey: 5, share: 0.8, fins: 4, fin: '#e9f0f3' });
    b.prism(isoBox(1036, 1012, 1056, 1043), 24, 25, '#9fc6d1');
    b.cylinder(1046, 1016, 7, 25, 27, '#5d6f8d', '#8fa3bc', 6);
    facade(isoBox(971, 1044, 1119, 1085), -0.2, 26, { wall: '#d3d6d9', glass: '#8896a8', storey: 5.2, share: 0.35, fins: 8, fin: '#e3e5e7', roof: '#d9dcde' });
    for (const y of [1052, 1062, 1073]) b.strip([[978, y], [1112, y]], 2.4, 26.2, '#c3c8cd', 0.1);
    label(1046, 1030, 106, 'TOC Ariake');
  }

  // Harbor warehouses behind the East halls: long shallow roofs, two of them faded pink-brown
  for (const [ring, paint, high] of [
    [[[279, 97], [443, 138], [418, 252], [241, 213]], '#eceeeb', 13], [[[300, 10], [462, 25], [432, 131.6], [276, 92]], '#d9c4b8', 13],
    [[[462, 97], [537, 97], [537, 205], [462, 205]], '#d9c4b8', 12], [[[438, 206], [555, 206], [555, 254], [438, 254]], '#d9c4b8', 12],
    [[[180, 164], [240, 176], [228, 232], [168, 214]], '#d8c2b3', 10],
  ]) {
    const b = pick(ring, high), { facade, plane } = isoShapes(b);
    facade(ring, -0.2, high, { wall: '#c3c8cf', glass: '#8d9ab0', storey: high, share: 0.12, fins: 11, fin: '#aeb6c3' });
    const [p, q, r, t] = ring, mid = (u, v) => [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2], m = mid(p, t), n = mid(q, r);
    plane([[...p, high], [...q, high], [...n, high + 3], [...m, high + 3]], paint);
    plane([[...m, high + 3], [...n, high + 3], [...r, high], [...t, high]], paint);
    b.strip([m, n], 1.6, high + 3.5, isoMix(paint, '#ffffff', 0.4), 0.7);
    for (const k of [0.25, 0.75]) b.strip([[p[0] + (t[0] - p[0]) * k + 12, p[1] + (t[1] - p[1]) * k + 3], [q[0] + (r[0] - q[0]) * k - 12, q[1] + (r[1] - q[1]) * k - 3]], 1, high + 1.9, isoMix(paint, '#7d879c', 0.35), 0.4);
  }
}

// ---- The ground: parks, squares, car parks and the harbor edge ----
function buildOutsideGround(b) {
  const lawn = '#6f9a5a', dry = '#8fa866', stone = '#a9adbb', path = '#8f97ad', line = '#e3e8f2', asphalt = '#4b5679';
  const flat = (ring, at, paint) => b.prism(ring, at, at, paint);
  const arc = (cx, cy, r, from, to, n = 20) => Array.from({ length: n + 1 }, (_, i) => [cx + Math.cos(from + (to - from) * i / n) * r, cy + Math.sin(from + (to - from) * i / n) * r]);

  // Symbol Promenade: pale paving from Yagura Bridge to the station and across to the west, with a grid of trees
  flat([[728, 690], [812, 690], [812, 845], [1140, 845], [1140, 925], [868, 925], [868, 852], [860, 852], [860, 925], [812, 925], [812, 1075], [727, 1075]], -0.44, '#9fa3b2');
  flat([[866, 925], [812, 925], [812, 940], [866, 940]], -0.44, '#9fa3b2');
  for (let y = 852; y < 922; y += 9) for (let x = 737; x < 812; x += 9) b.box(x, y, 3.4, 3.4, -0.44, -0.4, '#c3c4cc', '#c3c4cc');
  for (const [x0, y0, x1, y1] of [[820, 866, 868, 912], [902, 866, 1036, 914], [1070, 866, 1136, 914]]) flat(isoBox(x0, y0, x1, y1), -0.4, lawn);
  flat([[728, 940], [752, 940], [752, 1030], [728, 1030]], -0.41, '#87a06d'); flat([[770, 950], [800, 950], [800, 1060], [770, 1060]], -0.41, '#87a06d');
  // Plaza paving around the buildings on the south side of the road
  for (const ring of [isoBox(541, 678, 722, 766), isoBox(541, 778, 728, 845), isoBox(806, 676, 875, 846), isoBox(892, 676, 1048, 852), isoBox(1056, 676, 1136, 852), isoBox(600, 930, 727, 1046), isoBox(541, 940, 602, 1060), isoBox(918, 932, 1040, 984), isoBox(962, 996, 1140, 1092)]) flat(ring, -0.47, '#7c86a6');
  // The empty lots: one west of Ariake Station, one where the Panasonic Center stood (cleared in 2025-26)
  flat(isoBox(536, 850, 718, 922), -0.43, '#a3988c'); flat(isoBox(604, 862, 684, 902), -0.42, '#b3b5ba');
  flat([[810, 932], [862, 932], [862, 1070], [810, 1070]], -0.43, '#a3988c'); flat(isoBox(866, 990, 942, 1070), -0.43, '#a3988c');
  for (const ring of [isoBox(536, 850, 718, 922), isoBox(810, 932, 862, 1070)]) b.strip([...ring, ring[0]], 0.7, 2.4, '#eef1f4', 2.8);

  // Tokyo Rinkai Disaster Prevention Park: lawns, the paved square, the helicopter pad and its apron
  flat([[100, 690], [120, 680], [470, 680], [492, 700], [492, 1060], [250, 1064], [60, 1062], [28, 1040], [28, 940], [52, 850], [80, 770]], -0.5, '#83a066');
  flat([[236, 680], [329, 680], [329, 704], [318, 712], [262, 800], [232, 842], [222, 846], [166, 812], [176, 806], [212, 742], [222, 716]], -0.36, stone);
  for (let k = 0; k < 6; k++) b.strip([[252 + k * 13, 684], [178 + k * 11, 806 + k * 5]], 0.7, -0.34, '#c9ccd6', 0);
  flat(arc(166, 905, 85, Math.PI * 0.86, Math.PI * 2.06).concat([[250, 960], [236, 1030], [214, 1036], [212, 982], [140, 980], [140, 962], [84, 940], [84, 922]]), -0.38, lawn);
  b.strip(arc(166, 905, 91, Math.PI * 0.86, Math.PI * 2.1), 7, -0.35, path, 0);
  flat([[330, 692], [420, 692], [452, 704], [466, 730], [462, 762], [440, 780], [400, 778], [340, 772], [300, 782], [274, 776], [262, 766], [300, 710]], -0.38, lawn);
  b.strip([[262, 796], [290, 784], [340, 777], [404, 785], [446, 782], [470, 762], [474, 728], [458, 700], [424, 687], [330, 687]], 6, -0.35, path, 0);
  for (const [r, x0] of [[34, 105], [30, 98], [24, 92]].entries()) flat(arc(166, 742 + r * 34, 66, Math.PI * 1.06, Math.PI * 1.72, 10).concat([[x0[1] + 118, 712 + r * 40], [x0[1], 726 + r * 36]]), -0.38, dry);
  const apron = [[50, 921], [84, 921], [88, 926], [88, 978], [96, 983], [124, 983], [131, 976], [131, 957], [140, 957], [140, 976], [148, 984], [204, 984], [212, 992], [212, 1034], [204, 1040], [66, 1040], [54, 1026], [43, 996], [43, 930]];
  flat(apron, -0.3, asphalt); b.strip([...apron, apron[0]], 0.7, -0.27, line, 0);
  flat(arc(135.5, 935, 21.5, 0, Math.PI * 2, 28), -0.29, asphalt); b.strip(arc(135.5, 935, 20.6, 0, Math.PI * 2, 28), 0.7, -0.26, line, 0); b.strip(arc(135.5, 935, 6.6, 0, Math.PI * 2, 18), 0.8, -0.26, line, 0);
  for (const [p, q] of [[[-3, -4], [-3, 4]], [[3, -4], [3, 4]], [[-3, 0], [3, 0]]]) b.strip([[135.5 + p[0], 935 + p[1]], [135.5 + q[0], 935 + q[1]]], 1.2, -0.25, line, 0);
  flat(isoBox(262, 800, 326, 900), -0.45, path); flat(isoBox(320, 796, 482, 910), -0.46, '#8a93ad'); flat(isoBox(442, 976, 486, 1062), -0.46, asphalt); flat(isoBox(400, 910, 490, 976), -0.47, '#8f97ad');
  b.strip([[250, 912], [250, 1000]], 6, -0.36, path, 0); b.strip([[250, 976], [400, 976], [430, 950], [440, 930], [486, 926]], 7, -0.36, path, 0);

  // East parking lot, between the sea wall and East 7: rows of bays along the shore, and the tents of the C109 East reception
  const lot = [[180, 270], [-32, 385], [-250, 739], [-142, 794], [-89, 722], [-28, 627], [40, 520], [136, 363]];
  flat(lot, -0.34, asphalt); b.strip([...lot, lot[0]], 0.9, -0.3, '#8fa0c9', 0);
  const down = [-0.524, 0.852], across = [0.852, 0.524];
  for (let row = 0; row < 8; row++) {
    for (let i = 0; i < 82; i++) {
      const at = [-24 + down[0] * i * 5 + across[0] * (12 + row * 13.5), 392 + down[1] * i * 5 + across[1] * (12 + row * 13.5)], ends = [-4.4, 4.4].map(v => [at[0] + across[0] * v, at[1] + across[1] * v]);
      if (!ends.every(p => isoInside(p, lot)) || Math.hypot(at[0] + 130, at[1] - 750) < 34) continue;
      b.strip(ends, 0.3, -0.29, '#93a3cb', 0);
      const chance = isoChance(at[0], at[1]);
      if (chance < 0.74) continue;
      const car = [at[0] + down[0] * 2.5 + across[0] * 2.3, at[1] + down[1] * 2.5 + across[1] * 2.3], paint = ['#eef1f5', '#c9d0da', '#3b4766', '#8d99b3', '#b3524a'][Math.floor(chance * 991) % 5];
      const body = (l, w) => isoSegment([car[0] - across[0] * l, car[1] - across[1] * l], [car[0] + across[0] * l, car[1] + across[1] * l], w);
      b.prism(body(2.1, 1.8), -0.3, 0.9, paint, paint); b.prism(body(1.1, 1.6), 0.9, 1.5, paint, '#24304e');
    }
  }
  const { pyramid } = isoShapes(b);
  for (const [x, y] of [[-140, 744], [-126, 744], [-140, 758], [-126, 758]]) {
    b.box(x, y, 11, 9, 2.5, 2.8, '#f6f7f8', '#d8622f'); pyramid(isoBox(x - 5.5, y - 4.5, x + 5.5, y + 4.5), 2.8, [x, y], 5.2, '#f2f4f6');
    for (const [dx, dy] of [[-5, -4], [5, -4], [5, 4], [-5, 4]]) b.box(x + dx, y + dy, 0.35, 0.35, -0.3, 2.5, '#e3e8ee');
  }

  // Loading yards around the East halls, and the depot, harbor yards and shore path
  flat([[186, 318], [600, 318], [600, 452], [530, 640], [172, 640], [172, 470], [186, 450]], -0.46, '#6f7a9c');
  flat(isoBox(625, 20, 745, 235), -0.46, '#77738a'); flat([[205, 20], [600, 20], [600, 262], [214, 262], [176, 262]], -0.48, '#6a7394');
  flat([[640, 235], [886, 235], [886, 440], [640, 440]], -0.46, '#7c86a6');
  b.strip([[903, 20], [903, 470]], 14, -0.4, '#b7a89f', 0); b.strip([[923, 20], [926.5, 592]], 4, -0.36, '#b9b4ab', 0); b.strip([[927, 594], [1300, 590]], 7, -0.36, '#c9c0ae', 0);
  flat([[935, 600], [1140, 598], [1140, 640], [890, 645], [890, 604]], -0.42, '#7a9c62');
  // Garden north of the Reception Hall and the lawns by the plaza
  flat([[650, 553], [716, 553], [716, 640], [545, 640], [545, 600], [600, 578]], -0.42, '#7f9f68'); flat([[822, 598], [880, 598], [880, 640], [788, 640], [788, 598]], -0.42, '#7f9f68'); flat([[656, 602], [702, 602], [708, 622], [640, 626]], -0.4, '#98a0b2');
  // The pond between the restaurants under the North Concourse and the garden, with its stepped edge
  const pond = [[610, 579], [641, 548], [647, 550], [650, 553], [648.6, 556], [649, 559], [645, 561], [641, 562.6], [640, 565], [635, 566], [631, 567], [630, 571], [627.6, 573], [627.4, 577], [625, 580.6]];
  flat(pond, -0.39, '#5f93a8'); b.strip([...pond, pond[0]], 1.1, -0.34, '#dcdad0', 0.04);
  for (const [p, q] of [[[640, 566], [668, 600]], [[702, 556], [640, 634]], [[676, 558], [688, 582]], [[630, 604], [712, 600]], [[600, 612], [700, 622]], [[720, 602], [656, 640]], [[660, 602], [668, 640]], [[694, 590], [712, 640]], [[560, 612], [640, 640]]]) b.strip([p, q], 1.8, -0.38, '#cfcdc4', 0);
}
