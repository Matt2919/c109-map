// Venue and street geometry share the C109 grid. Three.js uses Y for elevation.
const isoHeight = { OUT: 0, B1: -7, '1F': 0, '2F': 7, '3F': 13, '4F': 20, '5F': 27, '6F': 33, '7F': 39, '8F': 46 };
const gridPerMetre = 1.0736;
const isoWorld = ([x, y], metres = 0) => new C109Three.Vector3(x, metres * gridPerMetre, y);
const isoCenter = (points) => [0, 1].map(axis => points.reduce((sum, p) => sum + p[axis], 0) / points.length);
const isoSegment = (a, b, width) => {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (!length) return [];
  const dx = (b[1] - a[1]) * width / (2 * length), dy = (a[0] - b[0]) * width / (2 * length);
  return [[a[0] + dx, a[1] + dy], [b[0] + dx, b[1] + dy], [b[0] - dx, b[1] - dy], [a[0] - dx, a[1] - dy]];
};

// ---- The look of the 3D scene ----
// All light is baked into vertex colors (no real lights), so the scene costs the same on a phone as flat color does.
// The sun stands over the grid's +x / -y corner: faces turned to it are a little warm, faces turned away a little blue,
// walls darken toward the ground, and each building lays a flat shadow on the street (isoShadowMaterial).
const isoSun = { x: -0.62, y: 0.5 }; // where a shadow falls, in grid units per metre of height
const isoBackdrop = { top: '#18256e', bottom: '#2f49bf' };
const isoUniforms = {
  isoTop: { value: null }, isoBottom: { value: null },
  isoViewHeight: { value: 1 }, // drawing-buffer pixels, set by the renderer
};
const isoBackdropGLSL = `
uniform vec3 isoTop; uniform vec3 isoBottom; uniform float isoViewHeight;
vec3 isoBackdropAt() { return mix(isoBottom, isoTop, smoothstep(0.0, 1.0, gl_FragCoord.y / isoViewHeight)); }`;

// 1 on the mapped land, falling to 0 at its edge.
const isoLandGLSL = '(1.0 - smoothstep(0.74, 1.0, length((vIsoGrid - vec2(450.0, 560.0)) / vec2(980.0, 840.0))))';

// Mixing a color into the backdrop looks like transparency, but the mesh stays solid. The streets use it, so there is
// something for the shadows to fall on. "horizon" also melts the edge of the mapped area into the backdrop.
function isoHazeMaterial(options, horizon = false) {
  const material = new C109Three.MeshBasicMaterial(options);
  material.userData.haze = { value: 1 };
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, isoUniforms, { isoHaze: material.userData.haze });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vIsoGrid;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvIsoGrid = position.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vIsoGrid; uniform float isoHaze;${isoBackdropGLSL}`)
      .replace('#include <opaque_fragment>', `
        float isoSolid = isoHaze${horizon ? ' * ' + isoLandGLSL : ''};
        outgoingLight = mix(isoBackdropAt(), outgoingLight, isoSolid);
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'iso-haze-' + horizon;
  return material;
}
// Overlapping shadows must not add up. The stencil lets each pixel darken once per frame.
function isoShadowMaterial(strength) {
  const T = C109Three;
  const material = new T.MeshBasicMaterial({
    color: '#0a1036', transparent: true, opacity: strength, depthWrite: false, side: T.DoubleSide, forceSinglePass: true,
    stencilWrite: true, stencilRef: 1, 
    stencilFunc: 517, stencilZPass: 7681, // NotEqual and Replace; the bundled Three.js does not export the names
  });
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vIsoGrid;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvIsoGrid = position.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vIsoGrid;')
      .replace('#include <opaque_fragment>', `diffuseColor.a *= ${isoLandGLSL};\n#include <opaque_fragment>`);
  };
  return material;
}
function isoShadowBuilder(plane) {
  const T = C109Three, vertices = [];
  const y = plane * gridPerMetre;
  return {
    // The footprint, its copy moved away from the sun, and the area each edge sweeps between them.
    cast(points, height, reach = 1) {
      const dx = isoSun.x * height * reach, dy = isoSun.y * height * reach;
      const push = (...corners) => { for (const [a, b] of corners) vertices.push(a, y, b); };
      const moved = points.map(([a, b]) => [a + dx, b + dy]);
      for (const [a, b, c] of T.ShapeUtils.triangulateShape(points.map(([a, b]) => new T.Vector2(a, b)), [])) {
        push(points[a], points[b], points[c]);
        push(moved[a], moved[b], moved[c]);
      }
      points.forEach((point, i) => {
        const j = (i + 1) % points.length;
        push(point, points[j], moved[j]);
        push(point, moved[j], moved[i]);
      });
    },
    mesh(strength) {
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
      const mesh = new T.Mesh(geometry, isoShadowMaterial(strength));
      mesh.userData.shadow = strength;
      mesh.renderOrder = 1;
      return mesh;
    },
  };
}
function isoBackdropMesh() {
  const T = C109Three;
  isoUniforms.isoTop.value = new T.Color(isoBackdrop.top);
  isoUniforms.isoBottom.value = new T.Color(isoBackdrop.bottom);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const material = new T.MeshBasicMaterial({ depthTest: false, depthWrite: false });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, isoUniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>',
      'vec4 mvPosition = vec4(position, 1.0); gl_Position = vec4(position.xy, 1.0, 1.0);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${isoBackdropGLSL}`)
      .replace('#include <opaque_fragment>', 'outgoingLight = isoBackdropAt();\n#include <opaque_fragment>');
  };
  const mesh = new T.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1000;
  return mesh;
}

// Parsed colors by their text: the scene has hundreds of thousands of triangles in a few hundred colors.
const isoPaints = new Map();
function isoMeshBuilder() {
  const T = C109Three;
  const vertices = [], colors = [];
  // "shade" is one number for the face, or one per corner.
  function triangle(a, b, c, paint, shade = 1) {
    let color = isoPaints.get(paint);
    if (!color) isoPaints.set(paint, color = new T.Color(paint));
    for (let i = 0; i < 3; i++) {
      const point = i === 0 ? a : i === 1 ? b : c, light = typeof shade === 'number' ? shade : shade[i];
      const sunny = Math.max(0, Math.min(1, (light - 0.6) / 0.4));
      vertices.push(point.x, point.y, point.z);
      colors.push(color.r * light * (0.88 + 0.16 * sunny), color.g * light * (0.95 + 0.06 * sunny), color.b * light * (1.1 - 0.14 * sunny));
    }
  }
  function quad(a, b, c, d, paint, shade) {
    const each = Array.isArray(shade) ? shade : null;
    triangle(a, b, c, paint, each ? [each[0], each[1], each[2]] : shade);
    triangle(a, c, d, paint, each ? [each[0], each[2], each[3]] : shade);
  }
  // Walls (corners: base, base, top, top) are darker at the foot; taller walls more so.
  const wallShade = (light, height) => {
    const foot = light * (1 - Math.min(0.3, 0.05 + height * 0.02));
    return [foot, foot, light, light];
  };
  function prism(points, low, high, paint, wallPaint = paint, end = high, cap = true, holes = []) {
    const clean = pts => {
      const r = pts.filter((point, i) => !i || point[0] !== pts[i - 1][0] || point[1] !== pts[i - 1][1]);
      if (r.length > 1 && r[0][0] === r.at(-1)[0] && r[0][1] === r.at(-1)[1]) r.pop();
      return r;
    };
    const ring = clean(points);
    if (ring.length < 3) return;
    const cleanHoles = holes.map(clean).filter(h => h.length >= 3);
    const top = ring.map((p, i) => isoWorld(p, i === 1 || i === 2 ? end : high));
    const base = ring.map((p, i) => isoWorld(p, low + (i === 1 || i === 2 ? end - high : 0)));
    const holeTops = cleanHoles.map(h => h.map(p => isoWorld(p, high)));
    const holeBases = cleanHoles.map(h => h.map(p => isoWorld(p, low)));
    const allTop = [...top, ...holeTops.flat()], allBase = [...base, ...holeBases.flat()];
    const faces = T.ShapeUtils.triangulateShape(
      ring.map(([x, y]) => new T.Vector2(x, y)),
      cleanHoles.map(h => h.map(([x, y]) => new T.Vector2(x, y))),
    );
    for (const [a, b, c] of faces) {
      if (cap) triangle(allTop[a], allTop[b], allTop[c], paint);
      if (low !== high) triangle(allBase[a], allBase[b], allBase[c], wallPaint, 0.64);
    }
    if (low === high) return;
    const emitWalls = (r, rTop, rBase, invert = false) => {
      const cw = T.ShapeUtils.isClockWise(r.map(([x, y]) => new T.Vector2(x, y)));
      const sign = (cw ? -1 : 1) * (invert ? -1 : 1);
      for (let i = 0; i < r.length; i++) {
        const j = (i + 1) % r.length;
        const dx = r[j][0] - r[i][0], dy = r[j][1] - r[i][1];
        const light = sign * (0.55 * dx + 0.83 * dy) / (Math.hypot(dx, dy) || 1);
        quad(rBase[i], rBase[j], rTop[j], rTop[i], wallPaint, wallShade(0.78 + light * 0.2, high - low));
      }
    };
    emitWalls(ring, top, base, false);
    cleanHoles.forEach((h, idx) => emitWalls(h, holeTops[idx], holeBases[idx], true));
  }
  // A plain building with window bands. The bands are part of the wall, so nothing can flicker against it.
  function building(points, low, high, roofPaint, wallPaint, windowPaint) {
    prism(points, high, high, roofPaint);
    const ring = points.filter((p, i) => !i || p[0] !== points[i - 1][0] || p[1] !== points[i - 1][1]);
    if (ring.length > 1 && ring[0][0] === ring.at(-1)[0] && ring[0][1] === ring.at(-1)[1]) ring.pop();
    const sign = T.ShapeUtils.isClockWise(ring.map(([x, y]) => new T.Vector2(x, y))) ? -1 : 1;
    const storeys = Math.max(1, Math.round((high - low) / 7)), storey = (high - low) / storeys;
    const levels = [];
    for (let i = 0; i < storeys; i++) {
      const foot = low + i * storey;
      levels.push([foot, foot + storey * 0.42, wallPaint], [foot + storey * 0.42, foot + storey * 0.8, windowPaint], [foot + storey * 0.8, foot + storey, wallPaint]);
    }
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      const dx = b[0] - a[0], dy = b[1] - a[1], length = Math.hypot(dx, dy);
      if (!length) continue;
      const light = 0.78 + sign * (0.55 * dx + 0.83 * dy) / length * 0.2;
      const at = h => light * (0.72 + 0.28 * Math.min(1, (h - low) / 24));
      for (const [from, to, paint] of levels) {
        quad(isoWorld(a, from), isoWorld(b, from), isoWorld(b, to), isoWorld(a, to), paint, [at(from), at(from), at(to), at(to)]);
      }
    }
  }
  // A band along a line. Its corners are mitred, so two pieces never overlap; a line that ends where it began is closed.
  function strip(points, width, height, paint, thickness = 0.07) {
    const at = i => Array.isArray(height) ? height[i] : height;
    const line = points.map((p, i) => [p, at(i)]).filter(([p], i) => !i || Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) > 1e-6);
    const n = line.length;
    if (n < 2) return;
    const closed = n > 3 && Math.hypot(line[0][0][0] - line[n - 1][0][0], line[0][0][1] - line[n - 1][0][1]) < 1e-6;
    const way = line.slice(1).map(([p], i) => { const q = line[i][0], l = Math.hypot(p[0] - q[0], p[1] - q[1]); return [(p[0] - q[0]) / l, (p[1] - q[1]) / l]; });
    // How far the edge moves at a corner: half the width along the bisector, or null where the turn is too sharp to mitre
    const joint = i => {
      const a = way[i - 1] ?? (closed ? way[n - 2] : null), b = way[i] ?? (closed ? way[0] : null);
      if (!a || !b) { const w = a || b; return [w[1] * width / 2, -w[0] * width / 2]; }
      const m = [a[1] + b[1], -a[0] - b[0]], size = (m[0] * m[0] + m[1] * m[1]) / 2;
      return size < 0.5 ? null : [m[0] / size * width / 2, m[1] / size * width / 2];
    };
    for (let i = 1; i < n; i++) {
      const flat = [way[i - 1][1] * width / 2, -way[i - 1][0] * width / 2], [p, h] = line[i - 1], [q, k] = line[i], a = joint(i - 1) || flat, b = joint(i) || flat;
      prism([[p[0] + a[0], p[1] + a[1]], [q[0] + b[0], q[1] + b[1]], [q[0] - b[0], q[1] - b[1]], [p[0] - a[0], p[1] - a[1]]], h - thickness, h, paint, paint, k);
    }
  }
  // Walls from a traced plan: an outline, holes, and a flat top. There is no underside, it always stands on a floor.
  function wallShape([ring, ...holes], low, high, capPaint, wallPaint) {
    const V = r => r.map(([x, y]) => new T.Vector2(x, y)), all = [ring, ...holes].flat().map(p => isoWorld(p, high));
    for (const [a, b, c] of T.ShapeUtils.triangulateShape(V(ring), holes.map(V))) triangle(all[a], all[b], all[c], capPaint);
    [ring, ...holes].forEach((r, k) => {
      const sign = (T.ShapeUtils.isClockWise(V(r)) ? -1 : 1) * (k ? -1 : 1);
      r.forEach((p, i) => {
        const q = r[(i + 1) % r.length], dx = q[0] - p[0], dy = q[1] - p[1], light = sign * (0.55 * dx + 0.83 * dy) / (Math.hypot(dx, dy) || 1);
        quad(isoWorld(p, low), isoWorld(q, low), isoWorld(q, high), isoWorld(p, high), wallPaint, wallShade(0.78 + light * 0.2, high - low));
      });
    });
  }
  function tapered(base, low, top, high, paint) {
    const bottom = base.map(p => isoWorld(p, low)), cap = top.map(p => isoWorld(p, high));
    for (let i = 0; i < cap.length; i++) {
      const next = (i + 1) % cap.length;
      quad(bottom[i], bottom[next], cap[next], cap[i], paint, [0.82, 0.96, 0.94, 0.78][i]);
    }
  }
  function box(cx, cy, w, d, low, high, topPaint, sidePaint = topPaint) {
    const hx = w / 2, hy = d / 2;
    const x0 = cx - hx, x1 = cx + hx, y0 = cy - hy, y1 = cy + hy;
    const p0 = isoWorld([x0, y0], high), p1 = isoWorld([x1, y0], high), p2 = isoWorld([x1, y1], high), p3 = isoWorld([x0, y1], high);
    quad(p0, p1, p2, p3, topPaint, 1);
    if (low === high) return;
    const b0 = isoWorld([x0, y0], low), b1 = isoWorld([x1, y0], low), b2 = isoWorld([x1, y1], low), b3 = isoWorld([x0, y1], low);
    quad(b0, b1, p1, p0, sidePaint, wallShade(0.87, high - low));
    quad(b1, b2, p2, p1, sidePaint, wallShade(0.93, high - low));
    quad(b2, b3, p3, p2, sidePaint, wallShade(0.66, high - low));
    quad(b3, b0, p0, p3, sidePaint, wallShade(0.62, high - low));
  }
  function wallSegment(a, b, low, high, thickness, capPaint, wallPaint = capPaint) {
    const seg = isoSegment(a, b, thickness);
    if (seg.length < 4) return;
    const top = seg.map(p => isoWorld(p, high));
    quad(top[0], top[1], top[2], top[3], capPaint, 1);
    if (low === high) return;
    const base = seg.map(p => isoWorld(p, low));
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      const dx = seg[j][0] - seg[i][0], dy = seg[j][1] - seg[i][1], len = Math.hypot(dx, dy) || 1;
      const light = (0.55 * dx + 0.83 * dy) / len;
      quad(base[i], base[j], top[j], top[i], wallPaint, wallShade(0.78 + light * 0.2, high - low));
    }
  }
  function wallRing(points, low, high, thickness, capPaint, wallPaint = capPaint, gaps = []) {
    const ring = points.filter((p, i) => !i || p[0] !== points[i - 1][0] || p[1] !== points[i - 1][1]);
    if (ring.length > 1 && ring[0][0] === ring.at(-1)[0] && ring[0][1] === ring.at(-1)[1]) ring.pop();
    if (ring.length < 3) return;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
      if (len < 0.4) continue;
      const cuts = [];
      for (const gap of gaps) {
        const u = ((gap.pt[0] - a[0]) * dx + (gap.pt[1] - a[1]) * dy) / (len * len);
        if (u < -0.02 || u > 1.02) continue;
        const dist = Math.hypot(gap.pt[0] - (a[0] + dx * Math.max(0, Math.min(1, u))), gap.pt[1] - (a[1] + dy * Math.max(0, Math.min(1, u))));
        if (dist > thickness + 4.5) continue;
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
        wallSegment([a[0] + dx * t0, a[1] + dy * t0], [a[0] + dx * t1, a[1] + dy * t1], low, high, thickness, capPaint, wallPaint);
      };
      for (const [t0, t1] of merged) {
        emit(cursor, t0);
        cursor = t1;
      }
      emit(cursor, 1);
    }
  }
  function railing(points, base, height, postPaint, glassPaint, railPaint = postPaint, closed = false) {
    if (points.length < 2) return;
    const count = closed ? points.length : points.length - 1;
    for (let i = 0; i < count; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 0.5) continue;
      wallSegment(a, b, base + 0.08, base + height - 0.14, 0.14, glassPaint, glassPaint);
      wallSegment(a, b, base + height - 0.14, base + height, 0.24, railPaint, railPaint);
      const posts = Math.max(1, Math.round(len / 7));
      const limit = !closed && i === count - 1 ? posts : posts - 1;
      for (let k = 0; k <= limit; k++) {
        const t = k / posts;
        box(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0.22, 0.22, base, base + height, postPaint, postPaint);
      }
    }
  }
  function archSpan(start, end, base, rise, width, thickness, paint, segments = 8) {
    for (let k = 0; k < segments; k++) {
      const t0 = k / segments, t1 = (k + 1) / segments;
      const p0 = [start[0] + (end[0] - start[0]) * t0, start[1] + (end[1] - start[1]) * t0];
      const p1 = [start[0] + (end[0] - start[0]) * t1, start[1] + (end[1] - start[1]) * t1];
      const h0 = base + 4 * rise * t0 * (1 - t0), h1 = base + 4 * rise * t1 * (1 - t1);
      const seg = isoSegment(p0, p1, width);
      if (seg.length < 4) continue;
      const top = seg.map((p, idx) => isoWorld(p, idx === 1 || idx === 2 ? h1 : h0));
      const bot = seg.map((p, idx) => isoWorld(p, (idx === 1 || idx === 2 ? h1 : h0) - thickness));
      quad(top[0], top[1], top[2], top[3], paint, 0.98);
      quad(bot[3], bot[2], bot[1], bot[0], paint, 0.72);
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        quad(bot[i], bot[j], top[j], top[i], paint, i % 2 ? 0.88 : 0.78);
      }
    }
  }
  function cylinder(cx, cy, r, low, high, topPaint, sidePaint = topPaint, sides = 8) {
    const pts = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    const top = pts.map(p => isoWorld(p, high)), bot = pts.map(p => isoWorld(p, low));
    const centerTop = isoWorld([cx, cy], high);
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      triangle(centerTop, top[i], top[j], topPaint, 1);
      if (low !== high) {
        const shade = 0.76 + 0.18 * Math.cos((i / sides) * Math.PI * 2 - 0.8);
        quad(bot[i], bot[j], top[j], top[i], sidePaint, shade);
      }
    }
  }
  function mesh(material = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, forceSinglePass: true })) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    return new T.Mesh(geometry, material);
  }
  return { face: triangle, prism, building, strip, wallShape, tapered, box, wallSegment, wallRing, railing, archSpan, cylinder, mesh };
}

// The main ways through each floor, painted on it as a row of tiles. They are part of the scene, so walls and stairs
// cover them as they would in the hall. [height in metres, points]
const isoWalkways = {
  OUT: [
    [0.25, [[699, 1048], [770, 1032], [769, 845], [768, 735]]], [7.1, [[768, 697], [767.4, 600], [767.4, 510], [758, 490], [745, 480]]],
    [7.1, [[812, 577], [800, 556], [784, 524], [758, 490]]], [0.25, [[917, 530], [872, 560], [830, 590]]],
    [0.25, [[770, 934], [643, 940], [548, 924], [548, 919]]], [0.25, [[490, 644], [44, 652], [-48, 718], [-120, 750]]],
  ],
  '1F': [[0.2, [[176, 479.8], [186, 477.4], [500, 477.4]]], [0.2, [[766.6, 374], [766.6, 345]]], [0.2, [[766.6, 402], [766.6, 504]]]],
  '2F': [
    [0.1, [[733, 478], [660, 478], [646, 498], [612, 536], [592, 546], [508, 498], [492, 480.4], [200, 480.4]]],
    [0.1, [[706, 474], [706, 440], [740, 397]]],
    [0.1, [[758, 490], [786.6, 484.4], [791.6, 486.4], [824, 476], [870, 476], [874.4, 470], [880.8, 452], [880.8, 34]]],
  ],
  '3F': [[0.14, [[878.8, 416], [878.8, 254]]]],
  '4F': [[0.1, [[734, 392], [740, 386], [740, 324], [800, 322]]], [0.24, [[806, 330], [838, 330], [838, 262], [836, 252]]], [0.1, [[866, 240], [878, 224], [878.4, 34]]]],
};
function isoWalkwayMesh(paths, base) {
  const builder = isoMeshBuilder();
  for (const [height, points] of paths) {
    let carry = 0;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const at = d => [a[0] + (b[0] - a[0]) * d / length, a[1] + (b[1] - a[1]) * d / length];
      let d = carry;
      for (; d + 2.6 <= length; d += 5.2) builder.strip([at(d), at(d + 2.6)], 1.5, base + height, '#dfe9ff', 0.12);
      carry = Math.max(0, d - length);
    }
  }
  const mesh = builder.mesh();
  mesh.userData.glass = 0.6;
  return mesh;
}

// The coast. site.js cuts the bay off at the edge of its data, which drew the shore as a straight bright line across the
// water. The land here follows the same coast points and runs on past the data, so the edge fades out instead.
const isoLand = [
  [370, -420], [244, 20], [173, 271], [-33, 382], [-253, 741], [-700, 1470], [-700, 1900], [1900, 1900], [1900, 585], [927, 593], [923, 20], [918, -420],
];
const isoCoasts = [[[370, -420], [244, 20], [173, 271], [-33, 382], [-253, 741], [-700, 1470]], [[1900, 585], [927, 593], [923, 20], [918, -420]]];
const isoInside = ([x, y], ring) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[i], [bx, by] = ring[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
};
// The same "random" number for the same place on every visit, so the scene never changes between loads.
const isoChance = (x, y) => { const v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return v - Math.floor(v); };
// Points every "step" along a line, with the direction there.
function isoAlong(points, step, offset = 0) {
  const out = [];
  let carry = offset;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (!length) continue;
    const way = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    let d = carry;
    for (; d < length; d += step) out.push({ at: [a[0] + way[0] * d, a[1] + way[1] * d], way });
    carry = d - length;
  }
  return out;
}
// Straight lines across a shape, clipped to it: paving joints on the decks.
function isoJoints(ring, step) {
  const lines = [];
  for (const axis of [0, 1]) {
    const values = ring.map(p => p[axis]);
    for (let at = Math.ceil(Math.min(...values) / step) * step; at < Math.max(...values); at += step) {
      const hits = [];
      ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length];
        if (a[axis] <= at !== b[axis] <= at) hits.push(a[1 - axis] + ((at - a[axis]) / (b[axis] - a[axis])) * (b[1 - axis] - a[1 - axis]));
      });
      hits.sort((p, q) => p - q);
      for (let i = 0; i + 1 < hits.length; i += 2) {
        if (hits[i + 1] - hits[i] > 3) lines.push([hits[i] + 0.6, hits[i + 1] - 0.6].map(v => axis ? [v, at] : [at, v]));
      }
    }
  }
  return lines;
}

// A shape made smaller by the same distance on every side
function isoInset(ring, by) {
  const turn = C109Three.ShapeUtils.isClockWise(ring.map(([x, y]) => new C109Three.Vector2(x, y))) ? -1 : 1, n = ring.length;
  const normal = i => { const [a, b] = [ring[(i + n) % n], ring[(i + 1) % n]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l * turn, (b[0] - a[0]) / l * turn]; };
  return ring.map(([x, y], i) => { const [p, q] = [normal(i - 1), normal(i)], k = by / Math.max(0.3, 1 + p[0] * q[0] + p[1] * q[1]); return [x + (p[0] + q[0]) * k, y + (p[1] + q[1]) * k]; });
}
// Does a building stand in front of the parts of the venue you came to see? The numbers are the map's two screen axes.
function isoBlocks(poly, height) {
  const across = ([x, y]) => x - 0.83 * y, down = ([x, y]) => -(-0.24 * x - 0.49 * y);
  const xs = poly.map(across), foot = Math.min(...poly.map(down)), top = foot - height * 0.92;
  return [[768, 477], [741, 480], [790, 540], [768, 600], [769, 690], [640, 500], [540, 514]].some(point => {
    const x = across(point), y = down(point);
    return x > Math.min(...xs) && x < Math.max(...xs) && y > top && y < foot;
  });
}
function buildIsometricVenue() {
  const T = C109Three;
  const scene = new T.Scene();
  scene.add(isoBackdropMesh());
  const outside = new T.Group();
  const shell = new T.Group();
  const groundContext = new T.Group();
  const streetContext = new T.Group();
  const nearBuildings = isoMeshBuilder(), cityBuildings = isoMeshBuilder();
  const blockers = isoMeshBuilder(), trees = isoMeshBuilder();
  const floors = Object.fromEntries(venueFloorOrder.map(key => [key, { group: new T.Group(), labels: [], frame: [] }]));
  const wingShells = new Map(), wingFloors = new Map();
  let closedRoof;
  const hallTargets = [];
  const labels = [];
  const outsideLabels = [];
  const outsideFrame = [];
  const deckPaint = '#a9afbe', edgePaint = '#68728d';
  const first = isoMeshBuilder(), exterior = isoMeshBuilder(), towerBase = isoMeshBuilder();
  const lowerHalls = isoMeshBuilder(), westSouthBase = isoMeshBuilder();
  const site = isoMeshBuilder(), terrain = isoMeshBuilder();
  const overhead = isoMeshBuilder(), overheadEdge = isoMeshBuilder();
  // Shadows lie just above the streets, one mesh per thing that casts them, so each fades with its building.
  const shadowPlane = -0.06;
  const nearShadow = isoShadowBuilder(shadowPlane), cityShadow = isoShadowBuilder(shadowPlane);
  const blockerShadow = isoShadowBuilder(shadowPlane), treeShadow = isoShadowBuilder(shadowPlane), deckShadow = isoShadowBuilder(shadowPlane);
  let surfaceOrder = 0;
  const nextSurface = () => 0.015 + (surfaceOrder++) * 0.002;

  // The land is part of the streets, so every floor's view stands on ground instead of floating on the backdrop. The bay
  // lies lower, behind a quay wall.
  const seaLevel = -3.6;
  terrain.prism([...isoCoasts[0], [-900, 1470], [-900, -500], [370, -500]], seaLevel, seaLevel, '#1f6cc0');
  terrain.prism([...isoCoasts[1], [918, -500], [1900, -500]], seaLevel, seaLevel, '#1f6cc0');
  terrain.prism(isoLand, seaLevel, -0.72, '#5a678f', '#a3adc6');
  for (const coast of isoCoasts) {
    terrain.strip(coast, 9, seaLevel + 0.03, '#3f8fdb', 0);
    terrain.strip(coast, 3.4, -0.62, '#9db3dc', 0);
  }
  for (let x = -640; x < 1700; x += 34) {
    for (let y = -380; y < 1100; y += 20) {
      const chance = isoChance(x, y), at = [x + chance * 26, y + isoChance(y, x) * 14];
      if (chance < 0.45 || isoInside(at, isoLand) || isoInside([at[0] + 14, at[1]], isoLand)) continue;
      const length = 5 + chance * 9;
      terrain.strip([[at[0], at[1]], [at[0] + length, at[1] - length * 0.16]], 0.75, seaLevel + 0.05, chance > 0.8 ? '#5aa6ea' : '#3786d6', 0);
    }
  }
  for (const item of venueSite.parks) {
    terrain.prism(item, -0.53, -0.53, '#6f9a5a');
    terrain.strip([...item, item[0]], 1.1, -0.51, '#86ad6c', 0);
  }
  for (const [layer, poly] of venueSite.plazas) {
    if (layer <= 0) terrain.prism(poly, -0.39, -0.39, '#8d95ab');
  }
  const layerHeight = { 1: 7, 2: 10, 3: 13, 4: 15 };
  const roadWidth = [0, 5, 7, 11, 17, 23];
  for (const [kind, layer, points] of venueSite.roads) {
    // Service roads that crossed a lot which has been cleared since
    // The truck ramp beside West 1 is drawn with the stairs and ramps
    if (layer < 0 || layer === 0 && kind <= 2 && isoOnLot(points) || layer > 0 && points.every(([x, y]) => x > 615 && x < 655 && y > 250 && y < 445)) continue;
    const raised = layer > 0;
    const width = roadWidth[kind];
    const at = raised ? layerHeight[layer] || 7 : -0.28 + width * 0.003;
    const batch = raised ? site : terrain;
    batch.strip(points, width + 2.6, raised ? at - 0.015 : -0.3 + width * 0.0008, '#8a94b0', raised ? 1.2 : 0.035);
    batch.strip(points, width, at, raised ? '#4b5475' : '#434c70', raised ? 1.2 : 0.035);
    // Broken line in the middle of the wide roads
    if (width >= 11) for (const { at: [x, y], way } of isoAlong(points, 9)) batch.strip([[x, y], [x + way[0] * 4.4, y + way[1] * 4.4]], 0.4, at + 0.03, '#9fb1db', 0);
  }
  // Around the plaza the decks come from the venue's own plan (venue_structure.js); a second one would lie inside it
  const onDeck = points => { const [x, y] = isoCenter(points); return x > 470 && x < 885 && y > 430 && y < 730; };
  for (const [layer, steps, points] of venueSite.walks) {
    if (layer > 0 && onDeck(points)) continue;
    if (layer < 0 || layer === 0 && isoOnLot(points)) continue;
    const at = layer > 0 ? (layerHeight[layer] || 7) - 0.1 : -0.15;
    (layer > 0 ? site : terrain).strip(points, steps ? 2.7 : 3.4, at, layer > 0 ? '#d5d3cb' : '#98a2bd', layer > 0 ? 0.85 : 0.04);
  }
  for (const [kind, layer, points] of venueSite.rails) {
    if (layer < 0 || kind === 'y') continue; // the Yurikamome is modeled in isometric-city.js
    const raised = layer > 0;
    const at = raised ? (layerHeight[layer] || 12) + 0.4 : -0.08;
    const batch = raised ? site : terrain;
    batch.strip(points, kind === 'y' ? 5.7 : 7.1, at, raised ? '#aeb6c8' : '#8d93a8', raised ? 1.0 : 0.04);
    batch.strip(points, 1.1, at + 0.1, '#414d79');
  }
  const bounds = rectangle(venueLevels.OUT.view);
  const venueBoxes = [...firstFloor.map(wing => wing.rect), [688, 424, 157, 147]];
  for (const [height, poly, name] of venueSite.buildings) {
    if (poly.length < 3) continue;
    const [xs, ys] = [0, 1].map(axis => poly.map(point => point[axis]));
    if (isoModeled.some(([x, y]) => Math.hypot(isoCenter(poly)[0] - x, isoCenter(poly)[1] - y) < 9)) continue; // isometric-city.js
    
    const near = venueBoxes.some(([x, y, w, h]) =>
      Math.min(...xs) < x + w && Math.max(...xs) > x && Math.min(...ys) < y + h && Math.max(...ys) > y);
    // A tower that stands between the viewer and the venue is drawn see-through (sightlines in isoBlocks)
    const blocks = !near && isoBlocks(poly, height);
    const batch = near ? nearBuildings : blocks ? blockers : cityBuildings;
    const area = Math.abs(T.ShapeUtils.area(poly.map(([x, y]) => new T.Vector2(x, y))));
    if (height < 5 && area < 100) { batch.prism(poly, -0.25, height, '#d9dcdd', '#a9afb8'); continue; }
    const [roofPaint, wallPaint, windowPaint] = [
      ['#c9cdd2', '#c3c7cc', '#7486a0'], ['#c6c5c2', '#cfcbc3', '#7f8ca0'], ['#bfc8cf', '#b7c2cb', '#66819c'], ['#d3d4d3', '#d8d7d2', '#8593a6'],
    ][Math.floor(isoChance(xs[0], ys[0]) * 4)];
    // A paved plot around the building, the building, its parapet and the plant rooms on its roof
    terrain.strip([...poly, poly[0]], 13, -0.5, '#7580a0', 0);
    batch.building(poly, -0.25, height, roofPaint, wallPaint, windowPaint);
    batch.strip([...poly, poly[0]], 0.9, height + 0.7, '#d8dce4', 0.9);
    const center = isoCenter(poly), room = Math.sqrt(area);
    if (area > 500) {
      for (const [dx, dy, size, high] of [[-0.12, -0.08, 0.26, 3.4], [0.14, 0.1, 0.16, 2.2], [-0.08, 0.18, 0.1, 1.5]]) {
        const at = [center[0] + dx * room, center[1] + dy * room], half = size * room / 2;
        if ([[-half, -half], [half, -half], [half, half], [-half, half]].every(([a, b]) => isoInside([at[0] + a, at[1] + b], poly))) {
          batch.box(at[0], at[1], size * room, size * room * 0.8, height, height + high, '#cfd5df', '#7f8bb3');
        }
      }
    }
    (near ? nearShadow : blocks ? blockerShadow : cityShadow).cast(poly, height);
  }
  buildOutsideCity((ring, height) => {
    const near = venueBoxes.some(([x, y, w, h]) => ring.some(([px, py]) => px > x && px < x + w && py > y && py < y + h));
    const blocks = !near && isoBlocks(ring, height);
    (near ? nearShadow : blocks ? blockerShadow : cityShadow).cast(ring, height);
    return near ? nearBuildings : blocks ? blockers : cityBuildings;
  }, outsideLabels);
  buildOutsideGround(terrain);
  for (let i = 0; i < outdoorTrees.length; i += 3) {
    const [x, y, size] = [outdoorTrees[i], outdoorTrees[i + 1], outdoorTrees[i + 2]];
    if (!isoInside([x, y], isoLand)) continue;
    const chance = isoChance(x, y), r = 1.9 + size * 0.6 + chance * 0.8, high = 4.6 + size * 1.3 + chance * 2.2;
    const paint = ['#4c8a55', '#5a9a58', '#447c55', '#6aa35c'][Math.floor(chance * 4)];
    const crown = (k, turn) => [0, 1, 2, 3].map(n => { const a = (n / 4) * Math.PI * 2 + turn + chance; return [x + Math.cos(a) * r * k, y + Math.sin(a) * r * k]; });
    trees.box(x, y, 0.6, 0.6, -0.4, high * 0.34, '#6b5f55');
    trees.tapered(crown(0.72, 0), high * 0.26, crown(1, 0), high * 0.5, paint);
    trees.tapered(crown(1, 0), high * 0.5, crown(0.62, 0), high * 0.84, paint);
    trees.tapered(crown(0.62, 0), high * 0.84, crown(0.1, 0), high, isoMix(paint, '#ffffff', 0.12));
    treeShadow.cast(crown(0.9, 0), high * 0.8);
  }
  for (const [layer, poly] of venueSite.plazas) {
    if (layer <= 0 || onDeck(poly)) continue;
    site.prism(poly, (layerHeight[layer] || 7) - 1.15, (layerHeight[layer] || 7) - 0.21, '#d2d2cd', '#9b9c9b');
    deckShadow.cast(poly, layerHeight[layer] || 7);
    const deckTop = (layerHeight[layer] || 7) - 0.21;
    for (const line of isoJoints(poly, 13)) site.strip(line, 0.22, deckTop + 0.02, '#bfbbae', 0);
    site.strip([...poly, poly[0]], 0.7, deckTop + 0.3, '#f1eee6', 0.4);
  }
  buildOutsideVenue(site, exterior);
  buildOutsideLandmarks(site, exterior, outsideLabels);
  buildFloorFacilityProps('OUT', 0, exterior);
  outside.add(site.mesh(), deckShadow.mesh(0.34), isoWalkwayMesh(isoWalkways.OUT, 0));
  streetContext.add(terrain.mesh(isoHazeMaterial({ vertexColors: true, side: T.DoubleSide }, true)));
  outsideFrame.push(...bounds.map(p => isoWorld(p, 0)));

  for (const [floor, polygon, holes, what] of c109VenueStructure.slabs) {
    if (floor === 1) first.prism(polygon, -0.17, nextSurface(), deckPaint, edgePaint);
    else if (what === 'deck') {
      const top = isoHeight['2F'];
      exterior.prism(polygon, top - 1.05, top, '#d2d2cd', '#9b9c9b', undefined, true, holes);
      for (const line of isoJoints(polygon, 13)) if (!holes.length || !holes.some(hole => isoInside([0, 1].map(i => (line[0][i] + line[1][i]) / 2), hole))) exterior.strip(line, 0.22, top + 0.02, '#bfbbae', 0);
    }
  }
  const firstAreas = venueLevels['1F'].rooms;
  for (const { points, label } of firstAreas) floors['1F'].labels.push({ point: isoWorld(isoCenter(points), 0.4), text: label });
  const towerShafts = c109VenueStructure.tower.filter(([low]) => low === 0);
  const towerParts = c109VenueStructure.tower.filter(([low]) => low > 0);
  const towerTierBuilders = new Map();
  for (const [level, height, footprint] of towerShafts) {
    towerBase.prism(footprint, isoHeight['2F'] + 1.75, height, '#edefea', '#d6d8d2');
    const [x, y] = isoCenter(footprint);
    const tiers = towerParts.filter(([, , points]) => {
      const center = isoCenter(points);
      return Math.hypot(center[0] - x, center[1] - y) < 14;
    }).sort((a, b) => a[0] - b[0]);
    const corners = points => {
      const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
      return rectangle([Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)]);
    };
    for (let i = 0; i < tiers.length; i++) {
      const [low, high, polygon] = tiers[i];
      if (!towerTierBuilders.has(i)) towerTierBuilders.set(i, { low, high, builder: isoMeshBuilder() });
      const tb = towerTierBuilders.get(i).builder;
      const base = corners(polygon), top = corners(tiers[i + 1]?.[2] || polygon);
      isoTowerFace(tb, base, low, top, high);
    }
  }
  isoTowerRoof(towerTierBuilders.get(Math.max(...towerTierBuilders.keys())).builder, 58);
  const towerTops = c109VenueStructure.tower.filter(([, high]) => high === 58).flatMap(([, , points]) => points);
  labels.push({ point: isoWorld(isoCenter(towerTops), 71), text: 'Conference Tower', priority: 2 });
  for (const [name, points, holes = []] of c109VenueGeometry.roofDecks) {
    exterior.prism(points, 18.9, 20.05, '#dde3e4', '#a3adbd', undefined, true, holes);
    // A railing on the free edges only, not where two parts of the roof meet or at a hall's wall
    const walls = [...c109VenueGeometry.roofDecks.filter(deck => deck[1] !== points).map(deck => deck[1]), ...isoHallWalls.w12up, ...isoHallWalls.s12up];
    points.forEach((p, i) => {
      const q = points[(i + 1) % points.length], mid = isoCenter([p, q]);
      const met = walls.some(ring => isoInside(mid, ring) || ring.some((a, k) => { const c = ring[(k + 1) % ring.length], l2 = (c[0] - a[0]) ** 2 + (c[1] - a[1]) ** 2 || 1, t = Math.max(0, Math.min(1, ((mid[0] - a[0]) * (c[0] - a[0]) + (mid[1] - a[1]) * (c[1] - a[1])) / l2)); return Math.hypot(mid[0] - a[0] - (c[0] - a[0]) * t, mid[1] - a[1] - (c[1] - a[1]) * t) < 1.6; }));
      const stairHead = c109VenueStructure.stairs.some(([, from, at]) => from === '4F' && Math.hypot(mid[0] - at[0], mid[1] - at[1]) < 4);
      if (!met && !stairHead) exterior.railing([p, q], 20.05, 1.2, '#cbd9ec', '#88b6e0', '#eef4fc');
    });
    if (name === 'Rooftop Exhibition Area') {
      labels.push({ point: isoWorld([843, 349], 20.4), text: 'West rooftop' });
    }
  }

  // Metres. East 1-6 are 17-31 m high inside (Tokyo Big Sight), so their eaves are at 18 m and the peaks at 33 m.
  const heights = { e123: 18, e456: 18, e7: 14.6, e8: 14.6, w12: 18.8, s12: 18.8 };
  const upperHeights = { w12: 33, s12: 34 };
  for (const wing of firstFloor) {
    const roof = isoMeshBuilder();
    const cap = wing.key === 'e456' ? isoMeshBuilder() : roof;
    const interior = isoMeshBuilder();
    const { key, name, note, rect, outline, turn, color: paint } = wing;
    const ground = c109VenueGeometry.exterior.filter(([, id, level]) => id === key && level === 1);
    const upper = c109VenueGeometry.exterior.filter(([, id, level]) => id === key && level === 4);
    isoHallRoof(wing.key === 'e456' ? cap : roof, wing, ground, upper, heights[key], upperHeights[key]);
    // What upper floors show of a hall: its floor and low walls, on the plan's outline, with the walls between the halls
    for (const shell of isoHallShells[key]) {
      const inset = isoInset(shell, 0.6);
      lowerHalls.prism(inset, -0.25, 0.16, '#969daa', '#5f6880');
      lowerHalls.wallRing(inset, 0.16, 3.8, 0.65, wing.closed ? '#8f98a8' : '#dfe4ea', wing.closed ? '#6a748a' : isoMix(paint, '#ffffff', 0.25));
    }
    for (const [p, q] of { e123: [[[422.6, 352], [422.6, 444]], [[326.2, 352], [326.2, 444]]], e456: [[[372, 511], [372, 590]], [[275.2, 511], [275.2, 590]]], s12: [[[797, 121.5], [861, 121.5]]], w12: [[[767, 262], [767, 300]]] }[key] ?? []) lowerHalls.wallSegment(p, q, 0.16, 3.8, 0.5, wing.closed ? '#8f98a8' : '#dfe4ea', wing.closed ? '#6a748a' : isoMix(paint, '#ffffff', 0.25));
    for (const shell of key === 'w12' || key === 's12' ? isoHallShells[key] : []) westSouthBase.prism(shell, 0, heights[key] - 0.4, '#9aa1ae', '#6d768a');
    for (const [id, , , points] of ground) {
      interior.prism(points, -0.25, 0.16, '#a9aeb9', '#6f7890');
      for (const [doorHall, center, w, h, exteriorDoor] of c109VenueGeometry.doors) {
        if (doorHall !== id || !exteriorDoor) continue;
        const nearest = (isoHallWalls[key] ? isoHallShells[key].flatMap(ring => ring.map((a, i) => [a, ring[(i + 1) % ring.length]])) : points.map((a, i) => [a, points[(i + 1) % points.length]])).map(([a, b]) => {
          const dx = b[0] - a[0], dy = b[1] - a[1], length = Math.hypot(dx, dy);
          if (!length) return [Infinity, 0, 0];
          const u = Math.max(0, Math.min(1, ((center[0] - a[0]) * dx + (center[1] - a[1]) * dy) / length ** 2));
          const at = [a[0] + dx * u, a[1] + dy * u], off = Math.hypot(center[0] - at[0], center[1] - at[1]), mid = isoCenter(points), out = Math.sign((at[0] - mid[0]) * dy - (at[1] - mid[1]) * dx) || 1;
          return [off, dx / length, dy / length, [at[0] + dy / length * out * 1.75, at[1] - dx / length * out * 1.75]];
        }).sort((a,b) => a[0] - b[0])[0];
        if (nearest[0] > (isoHallWalls[key] ? 13 : 1.2)) continue;
        const half = (w || 5) * gridPerMetre / 2;
        const ends = [-1, 1].map(sign => [nearest[3][0] + nearest[1] * half * sign, nearest[3][1] + nearest[2] * half * sign]);
        roof.strip(ends, 3.4, (h || 4) + 0.45, '#cfe0f4', 0.45);
      }
    }
    for (const [id, , , points] of upper) {
      const top = upperHeights[key];
      labels.push({
        key, outside: true, point: isoWorld(isoCenter(points), top + 0.3),
        text: (key === 'w12' ? 'West ' : 'South ') + id.slice(1),
      });
    }
    const roofMesh = roof.mesh();
    const hallShadow = isoShadowBuilder(shadowPlane);
    for (const [, , , points] of ground) hallShadow.cast(points, heights[key]);
    for (const [, , , points] of upper) hallShadow.cast(points, upperHeights[key]);
    roofMesh.add(hallShadow.mesh(0.4));
    if (cap !== roof) {
      closedRoof = cap.mesh();
      shell.add(closedRoof);
    }
    if (!wing.closed) {
      roofMesh.userData.venueHall = key;
      hallTargets.push(roofMesh);
    }
    shell.add(roofMesh);
    wingShells.set(key, roofMesh);
    const [x, y, width, depth] = rect;
    if (key === 'e123') {
      interior.prism([[229.3, 343], [519.1, 343], [519.4, 452], [229.3, 452]], -0.25, 0.15, '#a9aeb9', '#6f7890');
    }
    buildGroundHallInterior(wing, ground, interior);
    const cutaway = interior.mesh();
    groundContext.add(cutaway);
    wingFloors.set(key, cutaway);
    const point = isoCenter((upper.length ? upper : ground).flatMap(([, , , points]) => points));
    labels.push({ key, inside: !!upper.length, point: isoWorld(point, (upperHeights[key] || heights[key]) + 0.3), text: name, note });
    floors['1F'].frame.push(...ground.flatMap(([, , , points]) => points.map(p => isoWorld(p))));
  }
  floors['1F'].frame.push(...firstAreas.flatMap(({ points }) => points.map(p => isoWorld(p))));
  floors['1F'].labels.push(...concourseLabels.map(([x, y, text]) => ({ point: isoWorld([x, y], 0.4), text, detail: true })));

  for (const level of venueFloorOrder) {
    const floor = floors[level];
    const glass = isoMeshBuilder(), addGlass = () => { const mesh = glass.mesh(); mesh.userData.glass = 0.34; return mesh; };
    if (level === '1F') {
      // The rooms are a group of their own: from outside nobody can see them, so there they are not drawn
      const rooms = isoMeshBuilder(), inside = new T.Group();
      buildFloorInterior('1F', 0, rooms, glass);
      buildFloorFacilityProps('1F', 0, rooms);
      inside.add(rooms.mesh(), addGlass(), isoWalkwayMesh(isoWalkways['1F'], 0));
      floor.group.add(first.mesh(), inside);
      floor.inside = inside;
      continue;
    }
    const builder = isoMeshBuilder(), elevation = isoHeight[level];
    if (level === '2F') {
      const openings = isoOpenings('2F');
      for (const [n, points, bays, what] of c109VenueStructure.slabs) if (n === 2) {
        // An opening where each flight comes up, unless it rises through one of the open bays
        const holes = [...bays, ...openings.map(options => options.find(ring => ring.every(p => isoInside(p, points)))).filter(Boolean)];
        builder.prism(points, elevation - 0.85, elevation + 0.02, isoFloorPaint[what], isoMix(isoFloorPaint[what], '#5b6784', 0.55), undefined, true, holes);
        // What you see of 2F while you stand on 1F: a glass deck with its edge, so the stairs lead somewhere
        for (const hole of holes.slice(bays.length)) builder.railing(hole, elevation, 1.05, '#cbd9ec', '#88b6e0', '#dce8f6', false);
        if (what !== 'rooms') {
          overhead.prism(points, elevation - 0.5, elevation, '#a9c6f2', '#a9c6f2', undefined, true, holes);
          overheadEdge.strip([...points, points[0]], 0.42, elevation + 0.05, '#dbe8ff', 0.55);
          for (const hole of holes) overheadEdge.strip([...hole, hole[0]], 0.3, elevation + 0.05, '#ffffff', 0.4);
        }
        floor.frame.push(...points.map(p => isoWorld(p, elevation)));
      }
    }
    if (level === 'B1') {
      for (const [kind, layer, points] of venueSite.roads) {
        if (layer < 0) builder.strip(points, roadWidth[kind], elevation - 0.14, '#b0bdc9');
      }
      for (const [layer, , points] of venueSite.walks) {
        if (layer < 0) builder.strip(points, 2.9, elevation + 0.07, '#a5bac8');
      }
      for (const [kind, , points] of venueSite.rails) {
        if (kind === 't') builder.strip(points, 4.8, elevation + 0.14, '#7b97aa');
      }
    }
    for (const { points, label } of venueLevels[level].rooms) {
      floor.frame.push(...points.map(p => isoWorld(p, elevation)));
      if (label) floor.labels.push({ text: label, point: isoWorld(isoCenter(points), 0.3 + elevation) });
    }
    // The rooms take a while to build, so each floor waits until somebody looks at it (showScene) or the page is idle
    floor.build = () => {
      floor.build = null;
      buildFloorInterior(level, elevation, builder, glass);
      buildFloorFacilityProps(level, elevation, builder);
      floor.group.add(builder.mesh(), addGlass());
      if (isoWalkways[level]) floor.group.add(isoWalkwayMesh(isoWalkways[level], elevation));
    };
  }

  const buildings = { near: nearBuildings.mesh(), city: cityBuildings.mesh(), blockers: blockers.mesh(), trees: trees.mesh() };
  buildings.near.add(nearShadow.mesh(0.4));
  buildings.city.add(cityShadow.mesh(0.34));
  buildings.blockers.add(blockerShadow.mesh(0.34));
  buildings.trees.add(treeShadow.mesh(0.3));
  const overheadMesh = overhead.mesh(), overheadEdgeMesh = overheadEdge.mesh();
  overheadMesh.userData.glass = 0.16;
  overheadEdgeMesh.userData.glass = 0.5;
  const deck2F = new T.Group();
  deck2F.add(overheadMesh, overheadEdgeMesh);
  scene.add(deck2F);
  const lowerHallsMesh = lowerHalls.mesh(), westSouthBaseMesh = westSouthBase.mesh();
  const towerBaseMesh = towerBase.mesh();
  const towerTiers = [...towerTierBuilders.values()].sort((a, b) => a.low - b.low).map(({ low, high, builder }) => {
    const mesh = builder.mesh();
    scene.add(mesh);
    return { low, high, mesh };
  });
  for (const group of [outside, streetContext, lowerHallsMesh, westSouthBaseMesh, groundContext, shell,
    ...Object.values(buildings), ...Object.values(floors).map(floor => floor.group)]) {
    scene.add(group);
  }
  const exteriorMesh = exterior.mesh();
  shell.add(exteriorMesh);
  scene.add(towerBaseMesh);
  const connections = buildIsometricConnections(scene);
  return {
    scene, outside, streetContext, buildings, shell, exterior: exteriorMesh,
    towerBase: towerBaseMesh, towerTiers, lowerHalls: lowerHallsMesh, westSouthBase: westSouthBaseMesh,
    deck2F, closedRoof, floors, labels, outsideLabels, wingShells, wingFloors, hallTargets, outsideFrame, connections,
  };
}
