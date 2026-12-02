// The camera works in projected hall coordinates. Booth hit testing uses the inverse transform.
function createIsometricMap(canvas, onPick) {
  const ctx = canvas.getContext('2d');
  const xSlope = 0.24,
    ySlope = 0.49,
    yOffset = -0.83;
  const project = (x, y) => [x + yOffset * y, xSlope * x + ySlope * y];
  let hall,
    cells = [],
    bySpace = new Map(),
    labels = [],
    tables,
    tableFaces,
    tops,
    perimeter = [],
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
    frame = 0;
  const pins = [];
  const cutZoom = 5;
  const cutImages = new Map();
  let tableCuts = [],
    inflight = 0;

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
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#273a86';
    ctx.fill(tableFaces.end);
    ctx.fillStyle = '#142365';
    ctx.fill(tableFaces.front);
    ctx.restore();

    ctx.save();
    ctx.translate(ox, oy);
    ctx.transform(scale, xSlope * scale, yOffset * scale, ySlope * scale, 0, 0);
    ctx.fillStyle = '#697abc';
    ctx.fill(tables);
    ctx.fillStyle = filtered ? '#788cd5' : '#cfdbff';
    ctx.fill(tops);
    for (const [color, path] of colorPaths) {
      ctx.fillStyle = color;
      ctx.fill(path);
    }
    const active = bySpace.get(selected);
    if (active) {
      ctx.fillStyle = '#f2ff94';
      ctx.fillRect(active.x, active.y, active.w, active.h);
    }
    if (scale >= cutZoom) drawCuts();
    ctx.restore();
    drawWalls();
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
    drawGenreLabels();
    ctx.font = '600 10px ui-monospace, monospace';
    ctx.textAlign = 'center';
    if (scale >= 1.15)
      for (const label of labels) {
        const [x, y] = screen(label.xy);
        if (x > 8 && x < width - 8 && y > 12 && y < height - 4) {
          ctx.fillStyle = '#d3dfff';
          labelPlane(x, y);
          ctx.fillText(label.text, 0, 0);
          ctx.restore();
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
        drawLabel(cell.s, x, y - lift - 22, w, 16, '#e8fc73');
      }
    }
  }
  function drawWalls() {
    const rise = Math.min(20, 8 * scale);
    const corners = perimeter.map(screen);
    for (let i = 0; i < corners.length; i++) {
      const [x1, y1] = corners[i];
      const [x2, y2] = corners[(i + 1) % corners.length];
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x2, y2 - rise);
      ctx.lineTo(x1, y1 - rise);
      ctx.closePath();
      ctx.fillStyle = i % 2 ? '#536ac0' : '#778cd6';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x1, y1 - rise);
      ctx.lineTo(x2, y2 - rise);
      ctx.strokeStyle = '#bdccff';
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }
  }

  function drawCuts() {
    const nearby = [];
    for (const cut of tableCuts) {
      const [x, y] = screen(cut.center);
      const margin = Math.max(cut.cell.w, cut.cell.h) * scale;
      if (x < -margin || y < -margin || x > width + margin || y > height + margin) continue;
      nearby.push({ cut, distance: Math.hypot(x - width / 2, y - height / 2) });
    }
    nearby.sort((a, b) => a.distance - b.distance);
    const wanted = new Set();
    for (const { cut } of nearby) {
      const { file, cols, rows, col, row } = cut.sprite;
      if (!wanted.has(file) && wanted.size >= 72) continue;
      wanted.add(file);
      if (!cutImages.has(file) && inflight < 8) {
        const image = new Image();
        cutImages.set(file, image);
        inflight++;
        image.onload = image.onerror = () => {
          inflight--;
          schedule();
        };
        image.src = file;
      }
      const image = cutImages.get(file);
      if (!image?.complete || !image.naturalWidth) continue;
      const sw = image.naturalWidth / cols,
        sh = image.naturalHeight / rows;
      const { x, y, w, h } = cut.cell;
      const turned = w > h;
      const size = Math.min((turned ? h : w) / sw, (turned ? w : h) / sh) * 0.9;
      ctx.save();
      ctx.translate(x + w / 2, y + h / 2);
      // The top of the cut points up the table's long axis, toward the back of the hall.
      if (turned) ctx.rotate(-Math.PI / 2);
      ctx.drawImage(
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
      ctx.restore();
    }
    for (const [file, image] of cutImages) {
      if (cutImages.size <= 96) break;
      if (image.complete && !wanted.has(file)) cutImages.delete(file);
    }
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
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const { text, color, anchor } of genreLabels) {
      const [x, y] = screen(anchor);
      const w = Math.min(220, ctx.measureText(text).width + 20);
      const lift = y - 38;
      const halfWidth = w / 2 + 9;
      const halfHeight = (w * xSlope) / 2 + 9;
      const box = {
        left: x - halfWidth,
        right: x + halfWidth,
        top: lift - halfHeight,
        bottom: lift + halfHeight,
      };
      if (box.left < 6 || box.right > width - 6 || box.top < 52 || y > height - 6) continue;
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
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, lift + 7);
      ctx.stroke();
      drawLabel(text, x, lift, w, 24, color);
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
  function addTableFaces({ x, y, w, h }) {
    const left = project(x, y + h);
    const corner = project(x + w, y + h);
    const right = project(x + w, y);
    const depth = 2.8;
    for (const [path, start, end] of [
      [tableFaces.front, left, corner],
      [tableFaces.end, corner, right],
    ]) {
      path.moveTo(...start);
      path.lineTo(...end);
      path.lineTo(end[0], end[1] + depth);
      path.lineTo(start[0], start[1] + depth);
      path.closePath();
    }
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
      tableFaces = { front: new Path2D(), end: new Path2D() };
      const tableRects = Array.from(svg.querySelectorAll('rect[fill="#cfe3f7"]'), (r) => ({
        x: +r.getAttribute('x'),
        y: +r.getAttribute('y'),
        w: +r.getAttribute('width'),
        h: +r.getAttribute('height'),
      }));
      for (const table of tableRects) {
        tables.rect(table.x, table.y, table.w, table.h);
        addTableFaces(table);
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
        // Wall-side booths can sit outside the plan's table islands.
        if (!tableRects.some((t) => px >= t.x && px <= t.x + t.w && py >= t.y && py <= t.y + t.h)) {
          addTableFaces(c);
        }
      }
      const [x, y, w, h] = svg.documentElement.getAttribute('viewBox').split(/\s+/).map(Number);
      // Use one exterior around the full plan. Dashed hall subdivisions are open aisles.
      const left = Math.min(x, ...cells.map((c) => c.x)) - 3;
      const top = Math.min(y, ...cells.map((c) => c.y)) - 3;
      const right = Math.max(x + w, ...cells.map((c) => c.x + c.w)) + 3;
      const bottom = Math.max(y + h, ...cells.map((c) => c.y + c.h)) + 3;
      perimeter = [project(left, top), project(right, top), project(right, bottom), project(left, bottom)];
      bounds = [0, 1].map((i) => [
        Math.min(...perimeter.map((p) => p[i])),
        Math.max(...perimeter.map((p) => p[i])),
      ]);
      center = bounds.map(([a, b]) => (a + b) / 2);
      scale = Math.max(1.8, Math.min(4, width / 320));
    }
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
      if (sprite) tableCuts.push({ cell: c, sprite, center: point(c) });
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
  return { setData, select, zoomBy, zoomReset: fit, zoomForCuts: () => zoomBy(Math.max(1, cutZoom / scale)) };
}
