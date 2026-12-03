import ManifoldModule from './vendor/manifold.js';

let kernel;
let initializing;
export async function initGeometry(options = {}) {
  if (kernel) return kernel;
  if (!initializing) initializing = ManifoldModule(options).then(module => {
    module.setup();
    kernel = module;
    return module;
  });
  return initializing;
}

export const MOUNT = Object.freeze({ width: 32, length: 24, thickness: 5, holeDiameter: 4.5, holeSpacing: 20 });
export const ARM_PARTS = Object.freeze(['base', 'upper_link', 'fore_link', 'wrist_adapter']);
export const ARM = Object.freeze({ shoulderHeight: 35, upperLength: 100, foreLength: 85, wristOffset: 30, wristPivot: [0, -30, 14], toolOriginFromWristPivot: [0, 30, -9], linkThickness: 8, pivotDiameter: 5.5 });

function clamp(value, low, high, fallback) {
  value = Number(value);
  return Math.max(low, Math.min(high, Number.isFinite(value) ? value : fallback));
}
export function normalizeParameters(input = {}) {
  const width = clamp(input.width, 24, 60, 42);
  const type = ['fork', 'hook', 'scoop', 'pusher'].includes(input.type) ? input.type : 'fork';
  return {
    type, width,
    length: clamp(input.length, 40, 90, 60),
    thickness: clamp(input.thickness, 4, 8, 5),
    detail: clamp(input.detail, 8, type === 'fork' ? Math.min(24, width - 12) : 24, 14),
  };
}

// Every temporary WASM object is freed after copying the final mesh.
function construction(callback) {
  if (!kernel) throw new Error('Geometry has not finished loading.');
  const M = kernel.Manifold;
  const objects = [];
  const keep = object => { objects.push(object); return object; };
  const move = (shape, vector) => keep(shape.translate(vector));
  const rotate = (shape, vector) => keep(shape.rotate(vector));
  const scale = (shape, vector) => keep(shape.scale(vector));
  const cube = (dimensions, origin = [0, 0, 0]) => move(keep(M.cube(dimensions)), origin);
  const cylinder = (height, radius, origin = [0, 0, 0], segments = 64) => move(keep(M.cylinder(height, radius, radius, segments)), origin);
  const union = shapes => keep(M.union(shapes));
  const subtract = (shape, cutters) => keep(shape.subtract(union(cutters)));
  const hull = shapes => keep(M.hull(shapes));
  const roundRect = (x, y, width, length, height, radius = 3, z = 0) => {
    radius = Math.min(radius, width / 2, length / 2);
    return hull([
      cylinder(height, radius, [x + radius, y + radius, z], 24),
      cylinder(height, radius, [x + width - radius, y + radius, z], 24),
      cylinder(height, radius, [x + width - radius, y + length - radius, z], 24),
      cylinder(height, radius, [x + radius, y + length - radius, z], 24),
    ]);
  };
  const finish = (shape, metadata = {}) => {
    if (shape.status() !== 'NoError') throw new Error(`CAD operation failed: ${shape.status()}`);
    const pieces = shape.decompose();
    const components = pieces.length;
    pieces.forEach(piece => piece.delete());
    if (components !== 1) throw new Error('The part must be one connected solid.');
    const mesh = shape.getMesh();
    const positions = new Float32Array(mesh.numVert * 3);
    for (let i = 0; i < mesh.numVert; i++) {
      positions.set(mesh.vertProperties.subarray(i * mesh.numProp, i * mesh.numProp + 3), i * 3);
    }
    const bounds = shape.boundingBox();
    return {
      positions,
      indices: new Uint32Array(mesh.triVerts),
      volume: shape.volume(),
      bounds: { min: [...bounds.min], max: [...bounds.max] },
      components,
      ...metadata,
    };
  };
  try { return callback({ cube, cylinder, union, subtract, hull, roundRect, move, rotate, scale, finish }); }
  finally { for (let i = objects.length - 1; i >= 0; i--) objects[i].delete(); }
}

export function buildTool(input) {
  const p = normalizeParameters(input);
  return construction(({ cube, cylinder, union, subtract, hull, roundRect, move, scale, finish }) => {
    const { width: w, length: l, thickness: t, detail: d } = p;
    const tip = l + 12;
    const plate = roundRect(-16, -12, 32, 24, 5, 3);
    let head;
    if (p.type === 'fork') {
      const body = roundRect(-w / 2, 10, w, tip - 10, t, 3);
      // A round slot root avoids the sharp internal corner of a rectangular cut.
      const slot = union([
        cylinder(t + 2, d / 2, [0, 25 + d / 2, -1]),
        cube([d, tip, t + 2], [-d / 2, 25 + d / 2, -1]),
      ]);
      head = subtract(body, [slot]);
    } else if (p.type === 'hook') {
      const r = w / 2;
      const ry = Math.min(r, (l - 4) / 2);
      const cy = tip - ry;
      const outer = move(scale(cylinder(t, 1, [0, 0, 0], 96), [r, ry, 1]), [0, cy, 0]);
      const inner = move(scale(cylinder(t + 2, 1, [0, 0, 0], 96), [r - 6, ry - 6, 1]), [0, cy, -1]);
      const ring = subtract(outer, [
        inner,
        cube([r + 2, d, t + 2], [0, cy - d / 2, -1]),
      ]);
      const stem = hull([
        cylinder(t, 6, [0, 10, 0], 32),
        cylinder(t, 4, [-r + 4, cy, 0], 32),
      ]);
      head = union([ring, stem]);
    } else if (p.type === 'scoop') {
      const floor = roundRect(-w / 2, 10, w, tip - 10, t, 3);
      // Three vertical walls, with an open front. Everything grows from the bed.
      const wall = 3;
      head = union([
        floor,
        roundRect(-w / 2, 11, wall, tip - 11, t + d, 1.5),
        roundRect(w / 2 - wall, 11, wall, tip - 11, t + d, 1.5),
        roundRect(-w / 2, 10, w, wall, t + d, 1.5),
      ]);
    } else {
      const shaft = roundRect(-9, 10, 18, tip - 10, t, 3);
      const blade = roundRect(-w / 2, tip - 7, w, 7, t + d, 2);
      head = union([shaft, blade]);
    }
    // Preserve the mounting footprint and its 5 mm clamping thickness for every design.
    head = subtract(head, [
      cube([200, 110, 60], [-100, -100, -1]),
      cube([200, 112, 60], [-100, -100, 5]),
    ]);
    const result = subtract(union([plate, head]), [
      cylinder(50, 2.25, [-10, 0, -1]), cylinder(50, 2.25, [10, 0, -1]),
    ]);
    return finish(result, { parameters: p, mount: MOUNT, units: 'mm', printOrientation: 'Flat bottom on the bed; mount holes vertical.' });
  });
}

export function buildArmPart(name) {
  if (!ARM_PARTS.includes(name)) throw new Error(`Unknown arm part: ${name}`);
  return construction(({ cube, cylinder, union, subtract, hull, roundRect, move, rotate, finish }) => {
    let shape;
    let notes;
    if (name === 'base') {
      const bed = roundRect(-40, -35, 80, 70, 8, 5);
      const tab = union([
        cube([8, 24, 27], [-4, -12, 8]),
        move(rotate(cylinder(8, 12), [0, 90, 0]), [-4, 0, 35]),
      ]);
      // Shallow braces reinforce the base of the tab, below the moving joint.
      const braces = hull([
        cube([36, 24, 1], [-18, -12, 8]),
        cube([8, 24, 1], [-4, -12, 23]),
      ]);
      const hole = move(rotate(cylinder(14, 2.75), [0, 90, 0]), [-7, 0, 35]);
      shape = subtract(union([bed, tab, braces]), [hole]);
      notes = 'Print base flat. Shoulder bore is horizontal: inspect bridging and clear it with an appropriate hand reamer if needed. Clamp or screw base to a board before use.';
    } else if (name === 'upper_link' || name === 'fore_link') {
      const length = name === 'upper_link' ? 100 : 85;
      const body = hull([cylinder(8, 11), cylinder(8, 11, [0, length, 0])]);
      shape = subtract(body, [cylinder(10, 2.75, [0, 0, -1]), cylinder(10, 2.75, [0, length, -1])]);
      notes = `Print flat. Pivot centers (0,0) and (0,${length}) mm; Ø5.5 mm holes; 8 mm thick.`;
    } else {
      // L-bracket: the pitch pivot is horizontal while the tool flange lies flat.
      const flange = roundRect(-16, -12, 32, 24, 5, 3);
      const neck = roundRect(-7, -36, 14, 26, 5, 3);
      const tab = union([
        cube([8, 22, 14], [-4, -41, 0]),
        move(rotate(cylinder(8, 11), [0, 90, 0]), [-4, -30, 14]),
      ]);
      const pivotBore = move(rotate(cylinder(12, 2.75), [0, 90, 0]), [-6, -30, 14]);
      shape = subtract(union([flange, neck, tab]), [
        pivotBore,
        cylinder(12, 2.25, [-10, 0, -1]),
        cylinder(12, 2.25, [10, 0, -1]),
      ]);
      notes = 'Print flange flat. Rear pivot (0,-30,14) is a horizontal Ø5.5 mm bore along X; inspect bridging. Tool bolts through (±10,0) Ø4.5 mm. Tool underside sits on flange z=5.';
    }
    return finish(shape, { name, units: 'mm', printNotes: notes });
  });
}

/** Binary STL uses millimetres by convention; the format itself has no unit field. */
export function binarySTL(data) {
  const triangles = data.indices.length / 3;
  const output = new ArrayBuffer(84 + triangles * 50);
  const view = new DataView(output);
  const header = new TextEncoder().encode('BNTA Tool Studio | millimetres | prototype; inspect before classroom use');
  new Uint8Array(output, 0, header.length).set(header);
  view.setUint32(80, triangles, true);
  const p = data.positions;
  for (let i = 0; i < triangles; i++) {
    const ids = [data.indices[i * 3] * 3, data.indices[i * 3 + 1] * 3, data.indices[i * 3 + 2] * 3];
    const [a, b, c] = ids;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
    const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const norm = Math.hypot(nx, ny, nz) || 1;
    let offset = 84 + i * 50;
    for (const value of [nx / norm, ny / norm, nz / norm]) { view.setFloat32(offset, value, true); offset += 4; }
    for (const id of ids) for (let j = 0; j < 3; j++) { view.setFloat32(offset, p[id + j], true); offset += 4; }
    view.setUint16(offset, 0, true);
  }
  return output;
}
