// Shadows and soft shading for the 3D view. The scene does not move, so both are pictures that are made once and then only read:
// - the sun map: how far the sun reaches along each of its rays. Whatever lies behind that is in shadow, on any surface.
// - the sky map: how high things stand around each spot, blurred. Low spots beside high things get less light from the sky,
//   which darkens the foot of a wall, the ground under a deck and the gap between two buildings.
// They are drawn again only when other buildings or floors show, and the sun map also when the view moves far or zooms.

const isoSun = { x: -0.72, y: 0.6 }; // where a shadow falls, in grid units per metre of height
const isoLight = {
  isoSunMap: { value: null }, isoSunMatrix: { value: null }, isoSunWay: { value: null }, isoSunGrain: { value: [0.1, 1] },
  isoSkyNear: { value: null }, isoSkyFar: { value: null }, isoSkyFrame: { value: [0, 0, 1] },
  isoSkySteps: { value: [0, 1, 2, 3] }, isoSkyTop: { value: 4 },
  isoLightAmount: { value: 0 },
};
// The heights (above the floor you look at) between which the four channels of the sky map count
const isoSkyLayers = { outside: [-0.7, 2.6, 8, 20, 64], inside: [0.1, 1.1, 2.2, 6, 30] };

// Lets a material receive both. The baked light already shades the faces turned away from the sun, so shadows leave those alone.
function isoReceive(shader) {
  Object.assign(shader.uniforms, isoLight);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vIsoAt;')
    .replace('#include <project_vertex>', `#include <project_vertex>
      vec4 isoAt = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        isoAt = instanceMatrix * isoAt;
      #endif
      vIsoAt = (modelMatrix * isoAt).xyz;`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>
      varying vec3 vIsoAt;
      uniform highp sampler2D isoSunMap; uniform mat4 isoSunMatrix; uniform vec3 isoSunWay; uniform vec2 isoSunGrain;
      uniform sampler2D isoSkyNear; uniform sampler2D isoSkyFar; uniform vec3 isoSkyFrame;
      uniform vec4 isoSkySteps; uniform float isoSkyTop; uniform float isoLightAmount;
      // Average height of the surroundings above this point
      float isoOver(sampler2D map, vec2 at) {
        vec2 uv = vec2(at.x - isoSkyFrame.x, isoSkyFrame.y - at.y) / isoSkyFrame.z + 0.5;
        vec4 size = vec4(isoSkySteps.yzw, isoSkyTop) - isoSkySteps;
        vec4 own = clamp((vIsoAt.y - isoSkySteps) / size, 0.0, 1.0);
        return dot(max(texture2D(map, uv) - own - 0.006, 0.0), size);
      }
      vec3 isoLit(vec3 color) {
        if (isoLightAmount <= 0.0) return color;
        vec3 normal = normalize(cross(dFdx(vIsoAt), dFdy(vIsoAt)));
        float toward = dot(normal, isoSunWay), facing = smoothstep(0.02, 0.3, toward);
        float lit = 1.0;
        vec3 spot = (isoSunMatrix * vec4(vIsoAt + normal * isoSunGrain.x, 1.0)).xyz;
        if (facing > 0.0 && all(greaterThan(spot, vec3(0.002))) && all(lessThan(spot, vec3(0.998)))) {
          // How much of a square of 2 x 2 points around this one the sun reaches. Compared here and not by the sampler,
          // because Safari in the iOS Simulator answers "in shadow" for everything then.
          vec2 grid = spot.xy * isoSunGrain.y - 0.5, part = fract(grid);
          ivec2 corner = ivec2(floor(grid));
          vec3 across = vec3(1.0 - part.x, 1.0, part.x), along = vec3(1.0 - part.y, 1.0, part.y);
          lit = 0.0;
          for (int y = 0; y < 3; y++) {
            vec3 row = vec3(texelFetch(isoSunMap, corner + ivec2(0, y), 0).r, texelFetch(isoSunMap, corner + ivec2(1, y), 0).r, texelFetch(isoSunMap, corner + ivec2(2, y), 0).r);
            lit += dot(step(spot.z, row), across) * along[y] * 0.25;
          }
        }
        float near = isoOver(isoSkyNear, vIsoAt.xz + normal.xz * 2.6), far = isoOver(isoSkyFar, vIsoAt.xz + normal.xz * 14.0);
        float closed = 0.44 * (1.0 - exp(-near * 0.6)) + 0.5 * (1.0 - exp(-far * 0.16));
        vec3 light = mix(vec3(1.0), vec3(0.32, 0.37, 0.53), (1.0 - lit) * facing) * mix(vec3(1.0), vec3(0.2, 0.24, 0.36), closed);
        light *= mix(vec3(1.0), vec3(0.74, 0.77, 0.86), smoothstep(0.0, -0.45, toward)); // the side away from the sun
        return color * mix(vec3(1.0), light, isoLightAmount);
      }`)
    .replace('#include <opaque_fragment>', 'outgoingLight = isoLit(outgoingLight);\n#include <opaque_fragment>');
}
function isoPaintMaterial(options = {}) {
  const material = new C109Three.MeshBasicMaterial({ vertexColors: true, side: C109Three.DoubleSide, forceSinglePass: true, ...options });
  material.onBeforeCompile = isoReceive;
  material.customProgramCacheKey = () => 'iso-lit';
  return material;
}

// The renderer draws both pictures; update() below decides when.
function createIsoLight(renderer, scene) {
  const T = C109Three, layer = 1;
  const small = matchMedia('(pointer: coarse)').matches; // phones and tablets get smaller maps
  const sunSize = Math.min(small ? 2048 : 4096, renderer.capabilities.maxTextureSize), skySize = small ? 1024 : 2048, farSize = 512;
  // Numbers of Three.js constants that the bundled build does not name: R8 and RGBA pixels, bytes, 16-bit depth, filters
  const [red, rgba, bytes, short, linear, nearest] = [1028, 1023, 1009, 1012, 1006, 1003];
  const target = (size, options) => new T.WebGLRenderTarget(size, size, { format: rgba, type: bytes, minFilter: linear, magFilter: linear, generateMipmaps: false, ...options });
  const depth = new T.DepthTexture(sunSize, sunSize, short);
  depth.minFilter = depth.magFilter = nearest;
  const sunTarget = target(sunSize, { format: red, depthTexture: depth });
  const near = target(skySize), swap = target(skySize, { depthBuffer: false });
  const far = target(farSize, { depthBuffer: false }), farSwap = target(farSize, { depthBuffer: false });
  isoLight.isoSunMap.value = depth;
  isoLight.isoSkyNear.value = near.texture;
  isoLight.isoSkyFar.value = far.texture;

  const way = isoLight.isoSunWay.value = new T.Vector3(-isoSun.x, gridPerMetre, -isoSun.y).normalize();
  const sun = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), top = new T.OrthographicCamera(-1, 1, 1, -1, 1, 1200);
  sun.position.copy(way);
  sun.lookAt(new T.Vector3());
  sun.position.set(0, 0, 0);
  sun.updateMatrixWorld();
  top.up.set(0, 0, -1);
  sun.layers.set(layer);
  top.layers.set(layer);
  const axes = sun.matrixWorldInverse.elements;
  const toSun = (x, y, z) => [0, 1, 2].map(i => axes[i] * x + axes[i + 4] * y + axes[i + 8] * z);
  const matrix = isoLight.isoSunMatrix.value = new T.Matrix4();
  const half = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

  const depthOnly = new T.MeshBasicMaterial({ side: T.DoubleSide, forceSinglePass: true, colorWrite: false });
  const heights = new T.MeshBasicMaterial({ side: T.DoubleSide, forceSinglePass: true });
  heights.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { isoSkySteps: isoLight.isoSkySteps, isoSkyTop: isoLight.isoSkyTop });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vIsoHigh;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 isoStand = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nisoStand = instanceMatrix * isoStand;\n#endif\nvIsoHigh = (modelMatrix * isoStand).y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vIsoHigh; uniform vec4 isoSkySteps; uniform float isoSkyTop;')
      .replace('#include <dithering_fragment>', 'gl_FragColor = clamp((vIsoHigh - isoSkySteps) / (vec4(isoSkySteps.yzw, isoSkyTop) - isoSkySteps), 0.0, 1.0);');
  };
  // One direction of a soft blur over the whole picture
  const blurFrom = { value: null }, blurStep = { value: [0, 0] };
  const blur = new T.MeshBasicMaterial({ depthTest: false, depthWrite: false });
  blur.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { isoFrom: blurFrom, isoStep: blurStep });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vIsoSpot;')
      .replace('#include <project_vertex>', 'vec4 mvPosition = vec4(position, 1.0); gl_Position = mvPosition; vIsoSpot = position.xy * 0.5 + 0.5;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vIsoSpot; uniform sampler2D isoFrom; uniform vec2 isoStep;')
      .replace('#include <dithering_fragment>', `
        vec4 sum = vec4(0.0); float all = 0.0;
        for (int i = -6; i <= 6; i++) {
          float weight = exp(-float(i * i) / 12.5);
          sum += texture2D(isoFrom, vIsoSpot + isoStep * float(i)) * weight; all += weight;
        }
        gl_FragColor = sum / all;`);
  };
  const screen = new T.BufferGeometry(), screenScene = new T.Scene(), screenMesh = new T.Mesh(screen, blur);
  screen.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  screenMesh.frustumCulled = false;
  screenScene.add(screenMesh);

  const clear = new T.Color();
  function draw(what, camera, into, material = null) {
    renderer.getClearColor(clear);
    const alpha = renderer.getClearAlpha();
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(into);
    what.overrideMaterial = material;
    renderer.render(what, camera);
    what.overrideMaterial = null;
    renderer.setRenderTarget(null);
    renderer.setClearColor(clear, alpha);
  }
  function soften(from, into, x, y) {
    blurFrom.value = from.texture;
    blurStep.value = [x, y];
    draw(screenScene, top, into);
  }

  // How far a shape reaches along the sun's axes (0-2) and over the ground (x, z)
  const reaches = new WeakMap();
  function reach({ geometry, isInstancedMesh, instanceMatrix, count }) {
    let box = reaches.get(geometry);
    if (box && !isInstancedMesh) return box;
    box = Array.from({ length: 5 }, () => [Infinity, -Infinity]);
    let { array } = geometry.attributes.position;
    if (isInstancedMesh) { // the booths: 1 x 1 x 1 on y = 0, stretched and moved
      const m = instanceMatrix.array;
      array = Array.from({ length: count * 4 }, (_, i) => { const k = (i >> 2) * 16, side = i & 1 ? 0.5 : -0.5; return [m[k + 12] + side * m[k], m[k + 13] + (i & 2 ? m[k + 5] : 0), m[k + 14] + side * m[k + 10]]; }).flat();
    }
    for (let i = 0; i < array.length; i += 3) {
      const x = array[i], y = array[i + 1], z = array[i + 2];
      for (let k = 0; k < 5; k++) {
        const v = k < 3 ? axes[k] * x + axes[k + 4] * y + axes[k + 8] * z : k === 3 ? x : z, side = box[k];
        if (v < side[0]) side[0] = v;
        if (v > side[1]) side[1] = v;
      }
    }
    if (!isInstancedMesh) reaches.set(geometry, box);
    return box;
  }

  let casters = [], drawn = null, drawnView = '', waiting = '', settled = 0, amount = 0, area = null, whole = null;
  function drawSky(steps) {
    [isoLight.isoSkySteps.value, isoLight.isoSkyTop.value] = [steps.slice(0, 4), steps[4]];
    const [x, z] = [whole[3], whole[4]], size = Math.max(x[1] - x[0], z[1] - z[0]) + 40;
    const frame = isoLight.isoSkyFrame.value = [(x[0] + x[1]) / 2, (z[0] + z[1]) / 2, size];
    top.left = top.bottom = -size / 2;
    top.right = top.top = size / 2;
    top.position.set(frame[0], 600, frame[1]);
    top.lookAt(new T.Vector3(frame[0], 0, frame[1]));
    top.updateProjectionMatrix();
    draw(scene, top, near, heights);
    const tight = Math.max(1 / skySize, 0.6 / size), wide = Math.max(1 / farSize, 3.4 / size);
    soften(near, farSwap, wide, 0);
    soften(farSwap, far, 0, wide);
    soften(near, swap, tight, 0);
    soften(swap, near, 0, tight);
  }
  function drawSun() {
    const { x, y, size } = area;
    [sun.left, sun.right, sun.bottom, sun.top] = [x - size, x + size, y - size, y + size];
    [sun.near, sun.far] = [-whole[2][1] - 2, -whole[2][0] + 60];
    sun.updateProjectionMatrix();
    matrix.multiplyMatrices(half, sun.projectionMatrix).multiply(sun.matrixWorldInverse);
    isoLight.isoSunGrain.value = [0.12 + 2 * size / sunSize * 1.6, sunSize];
    draw(scene, sun, sunTarget, depthOnly);
  }
  // The square of the sun map: around what is on the screen, so shadows are crisp up close. It has room to spare, so a drag or a
  // small zoom needs no new map.
  function placeArea(corners) {
    const spots = corners.map(p => toSun(p.x, p.y, p.z));
    const sides = [0, 1].map(i => [Math.max(whole[i][0], Math.min(...spots.map(s => s[i]))), Math.min(whole[i][1], Math.max(...spots.map(s => s[i])))]);
    const need = Math.max(8, ...sides.map(([a, b]) => (b - a) / 2)), [x, y] = sides.map(([a, b]) => (a + b) / 2);
    if (area && need * 3.2 > area.size && Math.abs(x - area.x) + need <= area.size && Math.abs(y - area.y) + need <= area.size) return false;
    area = { x, y, size: need * 1.5 };
    return true;
  }
  return {
    // Called before every frame: "next" lists the meshes that throw shadows now, "corners" are the corners of the view.
    // Returns true while the light is still changing.
    update(next, corners, steps, wanted, dt, instant) {
      const key = steps[0] + ':' + next.map(mesh => mesh.id + (mesh.userData.stamp ?? '')).join();
      if (key !== drawn) {
        // Other things throw shadows now. On another floor the old shadows fade out and the new ones fade in; while you zoom,
        // when a building or a roof makes room, only its own shadow goes.
        const view = steps[0] + ':' + wanted, instantly = instant || view === drawnView;
        settled = key === waiting ? settled + dt : 0;
        waiting = key;
        if (amount > 0 && !instantly) amount = Math.max(0, amount - dt / 110);
        if (drawn !== null && !instantly && (amount > 0 || settled < 90)) { isoLight.isoLightAmount.value = amount; return true; }
        for (const mesh of casters) mesh.layers.disable(layer);
        casters = next;
        for (const mesh of casters) mesh.layers.enable(layer);
        if (drawn === null) amount = wanted;
        drawn = key;
        drawnView = view;
        area = null;
        if (casters.length) {
          whole = casters.map(reach).reduce((all, box) => all.map(([a, b], i) => [Math.min(a, box[i][0]), Math.max(b, box[i][1])]));
          drawSky(steps);
        }
      }
      if (!casters.length) wanted = amount = 0;
      else if (wanted && placeArea(corners)) drawSun();
      amount = instant ? wanted : amount < wanted ? Math.min(wanted, amount + dt / 200) : Math.max(wanted, amount - dt / 200);
      isoLight.isoLightAmount.value = amount;
      return amount !== wanted;
    },
    // After the browser took the graphics memory back
    forget() { drawn = null; area = null; },
  };
}
