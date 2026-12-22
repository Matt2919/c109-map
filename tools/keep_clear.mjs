// What walls must keep clear of: writes the furniture, glass, stairs and lifts of every floor for tools/plan_walls.py.
//   node tools/keep_clear.mjs out.json
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const out = path.resolve(process.argv[2]), root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const context = vm.createContext({ console, performance, setTimeout, log: [] });
vm.runInContext('var window = globalThis, self = globalThis, document = { addEventListener() {}, querySelector: () => null, createElementNS: () => ({ style: {} }) };', context);
for (const [, file] of fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/<script src="([^"?]+)/g)) {
  const code = fs.readFileSync(path.join(root, file), 'utf8');
  vm.runInContext(file === 'isometric.js' ? code.slice(0, code.indexOf('function createIsometricMap')) : code, context, { filename: file });
}
// Each entry is [floor, points, kind]: 3 a box, 4 a tall glass front, 5 a railing
const result = vm.runInContext(`(() => {
  const draw = buildFloorInterior;
  buildFloorInterior = (level, e, b, g) => draw(level, e,
    { ...b, box: (x, y, w, d, ...rest) => { log.push([level, [[x - w / 2, y - d / 2], [x + w / 2, y - d / 2], [x + w / 2, y + d / 2], [x - w / 2, y + d / 2]], 3]); b.box(x, y, w, d, ...rest); } },
    { ...g, wallSegment: (p, q, low, high, ...rest) => { log.push([level, [p, q], high - low > 2 ? 4 : 5]); g.wallSegment(p, q, low, high, ...rest); } });
  for (const floor of Object.values(buildIsometricVenue().floors)) floor.build?.();
  return JSON.stringify({ log, lifts: venueLifts, flights: isoFlights.map(f => [f.from, f.p, f.to, f.q, f.width]) });
})()`, context);
fs.writeFileSync(out, result);
