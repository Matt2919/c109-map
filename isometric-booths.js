// The booths of the open hall: the shape of a table, the light above a favorite, and the way to a booth through the aisles.

// A table is one size here (1 x 1 x 1, standing on y = 0) and stretched for each booth. The baked light is brighter on the
// +x / -z sides, where the sun is, like on everything else.
function isoTableShapes() {
  const T = C109Three, sun = { '1,0': 0.94, '-1,0': 0.6, '0,1': 0.68, '0,-1': 0.9 };
  function shape(sides) {
    const at = [], light = [];
    const quad = (corners, shades) => { for (const i of [0, 1, 2, 0, 2, 3]) { at.push(...corners[i]); for (let k = 0; k < 3; k++) light.push(shades[i]); } };
    sides(quad);
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(at, 3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(light, 3));
    return geometry;
  }
  const walls = (quad, folds, paint) => {
    for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let i = 0; i < folds; i++) {
      // Counterclockwise from outside
      const spot = t => [x / 2 + z * (t - 0.5), z / 2 - x * (t - 0.5)], [a, b] = [spot(i / folds), spot((i + 1) / folds)];
      const [low, high] = paint(sun[x + ',' + z], i);
      quad([[a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], 1, b[1]], [a[0], 1, a[1]]], [low, low, high, high]);
    }
  };
  return {
    // Cloth down to the floor, in folds, darker toward the floor
    cloth: shape(quad => walls(quad, 7, (light, i) => [light * 0.62, light * (i % 2 ? 0.86 : 1)])),
    board: shape(quad => {
      walls(quad, 1, light => [light, light]);
      quad([[-0.5, 1, 0.5], [0.5, 1, 0.5], [0.5, 1, -0.5], [-0.5, 1, -0.5]], [1, 1, 1, 1]);
    }),
  };
}
// Light over a favorite booth: strong at the table, nothing at the top
function isoBeamShape() {
  const T = C109Three, at = [], color = [];
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const spot = (t, y) => [x / 2 + z * t, y, z / 2 - x * t];
    for (const [t, y] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 0], [0.5, 1], [-0.5, 1]]) { at.push(...spot(t, y)); color.push(1, 0.72, 0.08, y ? 0 : 0.75); }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(at, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(color, 4));
  return geometry;
}

// The way to a booth. This is the method of our C109 route maker (~/C109/tools/route): the hall is a grid, tables and walls are
// closed, and a step in a wide aisle costs half, because the narrow ones are packed. The grid here is made from what the map
// draws, so a way never crosses a table you can see. It searches from the booth back to the start.
// "halls" are the outlines of the halls. The ground between them, like the West Atrium, is open too, but costs more.
function isoAisles(halls, tables, walls, posts) {
  const around = [...halls.flat(), ...tables.flatMap(([x, y, w, h]) => [[x - 2, y - 2], [x + w + 2, y + h + 2]])];
  const size = 0.4, xs = around.map(p => p[0]), ys = around.map(p => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), W = Math.ceil((Math.max(...xs) - x0) / size), H = Math.ceil((Math.max(...ys) - y0) / size);
  const open = new Uint8Array(W * H).fill(1), outside = new Uint8Array(W * H), spot = c => [x0 + (c % W + 0.5) * size, y0 + (Math.floor(c / W) + 0.5) * size];
  for (let c = 0; c < open.length; c++) outside[c] = Number(!halls.some(ring => isoInside(spot(c), ring)));
  // Columns only cost a lot: a few stand in a narrow aisle, and people squeeze past them.
  const column = new Uint8Array(W * H);
  const cover = (a, b, c, d, test, into = open, value = 0) => {
    for (let j = Math.max(0, Math.floor((b - y0) / size)); j <= Math.min(H - 1, Math.floor((d - y0) / size)); j++) {
      for (let i = Math.max(0, Math.floor((a - x0) / size)); i <= Math.min(W - 1, Math.floor((c - x0) / size)); i++) if (!test || test(spot(j * W + i))) into[j * W + i] = value;
    }
  };
  for (const [x, y, w, h] of tables) cover(x, y, x + w, y + h, ([a, b]) => a > x - 0.05 && a < x + w + 0.05 && b > y - 0.05 && b < y + h + 0.05);
  for (const [x, y] of posts) cover(x - 0.5, y - 0.5, x + 0.5, y + 0.5, null, column, 1);
  for (const [ring, ...holes] of walls) {
    const wx = ring.map(p => p[0]), wy = ring.map(p => p[1]);
    cover(Math.min(...wx), Math.min(...wy), Math.max(...wx), Math.max(...wy), p => isoInside(p, ring) && !holes.some(hole => isoInside(p, hole)));
    ring.forEach(([x, y], i) => { // thin walls fall between the points of the grid
      const [u, v] = ring[(i + 1) % ring.length], n = Math.ceil(Math.hypot(u - x, v - y) / (size / 2)) || 1;
      for (let k = 0; k <= n; k++) { const px = x + (u - x) * k / n, py = y + (v - y) * k / n; cover(px, py, px, py); }
    });
  }
  // How many steps to the nearest table or wall
  const room = new Uint8Array(W * H).fill(255);
  let edge = [];
  for (let c = 0; c < open.length; c++) if (!open[c]) { room[c] = 0; edge.push(c); }
  for (let far = 1; edge.length && far < 12; far++) {
    const next = [];
    for (const c of edge) for (const [n, ok] of [[c - 1, c % W], [c + 1, (c + 1) % W], [c - W, c >= W], [c + W, c < W * (H - 1)]]) if (ok && room[n] === 255) { room[n] = far; next.push(n); }
    edge = next;
  }
  const wide = Math.round(1.7 / size), price = c => (room[c] >= wide ? 1 : room[c] > 1 ? 2 : 4) * (outside[c] ? 2 : 1) * (column[c] ? 12 : 1); // along the very edge of a table costs most

  const cost = new Float64Array(W * H), toward = new Int32Array(W * H);
  const heap = [], swap = (a, b) => { [heap[a], heap[b]] = [heap[b], heap[a]]; };
  const push = entry => { let i = heap.push(entry) - 1; while (i && heap[(i - 1) >> 1][0] > heap[i][0]) { swap(i, (i - 1) >> 1); i = (i - 1) >> 1; } };
  const pop = () => {
    const first = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ;) { let k = 2 * i + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++; if (heap[k][0] >= heap[i][0]) break; swap(i, k); i = k; }
    }
    return first;
  };
  // The open points right beside a booth
  function beside({ center: [x, y], w, h }) {
    const out = [], reach = size * 1.6;
    for (let j = Math.floor((y - h / 2 - reach - y0) / size); j <= (y + h / 2 + reach - y0) / size; j++) {
      for (let i = Math.floor((x - w / 2 - reach - x0) / size); i <= (x + w / 2 + reach - x0) / size; i++) {
        if (i < 0 || j < 0 || i >= W || j >= H || !open[j * W + i]) continue;
        const [px, py] = spot(j * W + i), dx = Math.abs(px - x) - w / 2, dy = Math.abs(py - y) - h / 2;
        if (Math.min(dx, dy) < 0) out.push(j * W + i); // in front of a side, not off a corner
      }
    }
    return out;
  }
  const straight = (a, b) => {
    const [ax, ay, bx, by] = [a % W, Math.floor(a / W), b % W, Math.floor(b / W)], n = Math.max(Math.abs(bx - ax), Math.abs(by - ay)), step = Math.hypot(bx - ax, by - ay) / n;
    let sum = 0;
    for (let k = 1; k <= n; k++) { const c = Math.round(ay + (by - ay) * k / n) * W + Math.round(ax + (bx - ax) * k / n); if (!open[c]) return Infinity; sum += price(c) * step; }
    return sum;
  };
  return {
    // "from" is a place in the hall or another booth. Returns points on the venue grid, or null.
    way(from, booth) {
      cost.fill(Infinity);
      heap.length = 0;
      for (const c of beside(booth)) { cost[c] = 0; toward[c] = -1; push([0, c]); }
      const nearest = ok => {
        let found = -1, best = Infinity;
        for (let c = 0; c < open.length; c++) if (ok(c)) { const [x, y] = spot(c), d = (x - from[0]) ** 2 + (y - from[1]) ** 2; if (d < best) { best = d; found = c; } }
        return found;
      };
      const place = Array.isArray(from), starts = new Set(place ? [nearest(c => open[c])] : beside(from));
      let start = -1;
      while (heap.length) {
        const [sum, c] = pop();
        if (sum > cost[c]) continue;
        if (starts.has(c)) { start = c; break; }
        const i = c % W;
        for (const dx of [-1, 0, 1]) for (const dy of [-W, 0, W]) {
          const n = c + dx + dy;
          if (n === c || i + dx < 0 || i + dx >= W || n < 0 || n >= open.length || !open[n] || dx && dy && !(open[c + dx] && open[c + dy])) continue;
          const next = sum + price(n) * (dx && dy ? Math.SQRT2 : 1);
          if (next < cost[n]) { cost[n] = next; toward[n] = c; push([next, n]); }
        }
      }
      if (start < 0 && place) start = nearest(c => cost[c] < Infinity); // a closed corner: begin as near as possible
      if (start < 0) return null;
      const line = [];
      for (let c = start; c >= 0; c = toward[c]) line.push(c);
      // Pull the way straight wherever a straight line is as good
      const kept = [line[0]];
      for (let i = 0; i < line.length - 1;) {
        let reach = i + 1;
        for (let j = i + 2, misses = 0; j < line.length && misses < 14; j++) {
          if (straight(line[i], line[j]) <= (cost[line[i]] - cost[line[j]]) * 1.02 + 0.6) { reach = j; misses = 0; } else misses++;
        }
        kept.push(line[i = reach]);
      }
      return kept.map(spot);
    },
  };
}
