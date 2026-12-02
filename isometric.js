// The camera works in projected hall coordinates. Booth hit testing uses the inverse transform.
function createIsometricMap(canvas, onPick) {
  const ctx = canvas.getContext('2d');
  const project = (x, y) => [x - 0.83 * y, 0.24 * x + 0.49 * y];
  let hall,
    cells = [],
    bySpace = new Map(),
    labels = [],
    tables,
    tops,
    accents,
    visited;
  let matches = new Set(),
    favorites = [],
    selected = '',
    filtered = false;
  let bounds,
    center = [0, 0],
    scale = 2,
    width = 0,
    height = 0,
    frame = 0;
  const pins = [];
  function point(cell) {
    return project(cell.x + cell.w / 2, cell.y + cell.h / 2);
  }
  function screen(p) {
    return [(p[0] - center[0]) * scale + width / 2, (p[1] - center[1]) * scale + height / 2];
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function paint() {
    frame = 0;
    if (!hall || !canvas.clientWidth || !canvas.clientHeight || canvas.hidden) return;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const d = Math.min(devicePixelRatio || 1, 2);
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
    ctx.transform(scale, 0.24 * scale, -0.83 * scale, 0.49 * scale, 0, 0);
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
    const rise = Math.min(4, 1.65 * scale);
    ctx.save();
    ctx.translate((0.83 * rise) / (0.6892 * scale), rise / (0.6892 * scale));
    ctx.fillStyle = '#182778';
    ctx.fill(tables);
    ctx.fill(tops);
    ctx.restore();
    ctx.fillStyle = '#697abc';
    ctx.fill(tables);
    ctx.fillStyle = filtered ? '#788cd5' : '#cfdbff';
    ctx.fill(tops);
    ctx.fillStyle = '#86e5d4';
    ctx.fill(visited);
    ctx.fillStyle = '#e5fa70';
    ctx.fill(accents);
    const active = bySpace.get(selected);
    if (active) {
      ctx.fillStyle = '#f2ff94';
      ctx.fillRect(active.x, active.y, active.w, active.h);
    }
    ctx.restore();
    ctx.font = '600 10px ui-monospace, monospace';
    ctx.textAlign = 'center';
    if (scale >= 1.15)
      for (const label of labels) {
        const [x, y] = screen(label.xy);
        if (x > 8 && x < width - 8 && y > 12 && y < height - 4) {
          ctx.fillStyle = '#d3dfff';
          ctx.fillText(label.text, x, y);
        }
      }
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
        ctx.fillStyle = '#182666';
        ctx.fillRect(x - w / 2, y - lift - 27, w, 16);
        ctx.fillStyle = '#fff';
        ctx.fillText(cell.s, x, y - lift - 15);
      }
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
  function setData(id, geometry, area, all, visible, options) {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (hall !== id) {
      hall = id;
      cells = [];
      bySpace = new Map();
      tables = new Path2D();
      tops = new Path2D();
      const svg = new DOMParser().parseFromString(geometry.svg, 'image/svg+xml');
      for (const r of svg.querySelectorAll('rect[fill="#cfe3f7"]')) {
        tables.rect(...['x', 'y', 'width', 'height'].map((k) => Number(r.getAttribute(k))));
      }
      labels = Array.from(svg.querySelectorAll('.isle-label'), (t) => ({
        xy: project(+t.getAttribute('x'), +t.getAttribute('y')),
        text: t.textContent.trim(),
      }));
      for (const row of all) {
        const [px, py] = row.px;
        const [x, y, w, h] = area?.cells?.[row.s] || [px - 3, py - 2, 6, 4];
        const c = { x, y, w, h, s: row.s, key: row.key };
        cells.push(c);
        bySpace.set(c.s, c);
        cellPath(tops, c);
      }
      const [x, y, w, h] = svg.documentElement.getAttribute('viewBox').split(/\s+/).map(Number);
      const ps = [project(x, y), project(x + w, y), project(x, y + h), project(x + w, y + h)];
      bounds = [0, 1].map((i) => [Math.min(...ps.map((p) => p[i])), Math.max(...ps.map((p) => p[i]))]);
      center = bounds.map(([a, b]) => (a + b) / 2);
      scale = Math.max(1.8, Math.min(4, width / 320));
    }
    matches = new Set(visible.map((r) => r.s));
    filtered = options.filtered;
    selected = options.selected;
    favorites = [];
    accents = new Path2D();
    visited = new Path2D();
    for (const c of cells) {
      if (!matches.has(c.s)) continue;
      if (options.favorite(c.key)) favorites.push(c);
      if (options.visited(c.key)) cellPath(visited, c);
      else if (filtered || options.favorite(c.key)) cellPath(accents, c);
    }
    schedule();
  }
  function zoomBy(factor, x = width / 2, y = height / 2) {
    const old = scale;
    scale = Math.max(0.08, Math.min(28, scale * factor));
    center = [
      center[0] + (x - width / 2) * (1 / old - 1 / scale),
      center[1] + (y - height / 2) * (1 / old - 1 / scale),
    ];
    schedule();
  }
  function fit() {
    if (!bounds) return;
    center = bounds.map(([a, b]) => (a + b) / 2);
    scale = 0.9 * Math.min(width / (bounds[0][1] - bounds[0][0]), height / (bounds[1][1] - bounds[1][0]));
    schedule();
  }
  function select(s, focus) {
    selected = s;
    const c = bySpace.get(s);
    if (c && focus) {
      scale = Math.max(scale, 3);
      center = point(c);
      center[1] += (height * 0.14) / scale;
    }
    schedule();
    return c ? { sx: screen(point(c))[0], w: width } : null;
  }
  function tap(x, y) {
    const pin = pins
      .slice()
      .reverse()
      .find((p) => Math.hypot(x - p.x, y - p.y) < 11);
    const [a, b] = worldAt(x, y);
    const cell = cells.find(
      (c) => matches.has(c.s) && a >= c.x && a <= c.x + c.w && b >= c.y && b <= c.y + c.h,
    );
    const s = pin?.s || cell?.s || '';
    onPick(s === selected ? '' : s);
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
    if (before[2] && after[2]) zoomBy(after[2] / before[2], before[0], before[1]);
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
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      zoomBy(Math.exp(-Math.max(-150, Math.min(150, e.deltaY)) * 0.005), ...local(e));
    },
    { passive: false },
  );
  canvas.onkeydown = (e) => {
    const offsets = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (offsets[e.key]) {
      const [x, y] = offsets[e.key];
      center[0] += (x * 55) / scale;
      center[1] += (y * 55) / scale;
      schedule();
    } else if (['+', '=', '-'].includes(e.key)) zoomBy(e.key === '-' ? 1 / 1.5 : 1.5);
    else if (e.key === 'Home') fit();
    else return;
    e.preventDefault();
  };
  new ResizeObserver(schedule).observe(canvas);
  return { setData, select, zoomBy, zoomReset: fit };
}
