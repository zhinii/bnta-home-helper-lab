import assert from 'node:assert/strict';
import { initGeometry, buildTool, buildArmPart, binarySTL, ARM_PARTS, normalizeParameters } from './dist/geometry.js';

await initGeometry();
let checked = 0;

function checkMesh(mesh, label) {
  const { positions: p, indices: ix } = mesh;
  assert.ok(p.length > 0 && p.length % 3 === 0, label + ' vertices');
  assert.ok(ix.length > 0 && ix.length % 3 === 0, label + ' triangles');
  assert.ok([...p].every(Number.isFinite), label + ' finite coordinates');
  assert.equal(mesh.components, 1, label + ' one solid');
  assert.ok(mesh.volume > 0, label + ' positive volume');
  const edges = new Map();
  let volume = 0;
  const vertexIds = new Map();
  const welded = [];
  for (let i = 0; i < p.length / 3; i++) {
    // STL has no topology. Check by welded exported Float32 coordinates as well.
    const key = `${p[i * 3]},${p[i * 3 + 1]},${p[i * 3 + 2]}`;
    if (!vertexIds.has(key)) vertexIds.set(key, vertexIds.size);
    welded.push(vertexIds.get(key));
  }
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i], b = ix[i + 1], c = ix[i + 2];
    assert.ok(a < p.length / 3 && b < p.length / 3 && c < p.length / 3, label + ' indices in bounds');
    const u = [p[b * 3] - p[a * 3], p[b * 3 + 1] - p[a * 3 + 1], p[b * 3 + 2] - p[a * 3 + 2]];
    const v = [p[c * 3] - p[a * 3], p[c * 3 + 1] - p[a * 3 + 1], p[c * 3 + 2] - p[a * 3 + 2]];
    const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    assert.ok(Math.hypot(...cross) > 1e-9, label + ' nondegenerate triangles');
    volume += (p[a * 3] * (p[b * 3 + 1] * p[c * 3 + 2] - p[b * 3 + 2] * p[c * 3 + 1]) + p[a * 3 + 1] * (p[b * 3 + 2] * p[c * 3] - p[b * 3] * p[c * 3 + 2]) + p[a * 3 + 2] * (p[b * 3] * p[c * 3 + 1] - p[b * 3 + 1] * p[c * 3])) / 6;
    for (const [start, end] of [[a, b], [b, c], [c, a]]) {
      const s = welded[start], e = welded[end];
      const key = s < e ? `${s},${e}` : `${e},${s}`;
      const edge = edges.get(key) || { count: 0, direction: 0 };
      edge.count++; edge.direction += s < e ? 1 : -1;
      edges.set(key, edge);
    }
  }
  for (const edge of edges.values()) {
    assert.equal(edge.count, 2, label + ' watertight welded STL edges');
    assert.equal(edge.direction, 0, label + ' consistent triangle winding');
  }
  assert.ok(Math.abs(volume - mesh.volume) < Math.max(0.02, mesh.volume * 1e-6), label + ' signed mesh volume');
  assert.equal(mesh.bounds.min[2], 0, label + ' print bed z=0');
  const stl = binarySTL(mesh);
  assert.equal(stl.byteLength, 84 + ix.length / 3 * 50, label + ' STL byte count');
  assert.equal(new DataView(stl).getUint32(80, true), ix.length / 3, label + ' STL triangle count');
  checked++;
}

function checkMount(mesh, label) {
  const p = mesh.positions;
  for (const centerX of [-10, 10]) {
    let bottom = 0, top = 0;
    for (let i = 0; i < p.length; i += 3) {
      const radius = Math.hypot(p[i] - centerX, p[i + 1]);
      if (Math.abs(radius - 2.25) < 2e-5) {
        if (Math.abs(p[i + 2]) < 1e-6) bottom++;
        if (Math.abs(p[i + 2] - 5) < 1e-6) top++;
      }
    }
    assert.ok(bottom >= 60 && top >= 60, label + ' full Ø4.5 bore through 5 mm mount');
    // No triangle should cover the center of either through-hole in XY projection.
    for (let i = 0; i < mesh.indices.length; i += 3) {
      const ids = [mesh.indices[i], mesh.indices[i + 1], mesh.indices[i + 2]];
      const coords = ids.map(j => [p[j * 3], p[j * 3 + 1], p[j * 3 + 2]]);
      if (Math.max(...coords.map(v => v[2])) - Math.min(...coords.map(v => v[2])) > 1e-5) continue;
      const signs = coords.map((a, k) => { const b = coords[(k + 1) % 3]; return (b[0] - a[0]) * -a[1] - (b[1] - a[1]) * (centerX - a[0]); });
      assert.ok(!(signs.every(s => s > 1e-6) || signs.every(s => s < -1e-6)), label + ' open bore');
    }
  }
}

for (const type of ['fork', 'hook', 'scoop', 'pusher']) {
  for (const length of [40, 65, 90]) for (const width of [24, 42, 60]) for (const thickness of [4, 6, 8]) for (const detail of [8, 16, 24]) {
    const label = `${type}/${length}/${width}/${thickness}/${detail}`;
    const mesh = buildTool({ type, length, width, thickness, detail });
    checkMesh(mesh, label);
    checkMount(mesh, label);
    assert.ok(mesh.bounds.max[0] <= Math.max(16, width / 2) + 1e-5, label + ' width bounds');
    assert.ok(mesh.bounds.max[1] <= length + 12 + 1e-5, label + ' reach bounds');
  }
}
for (const name of ARM_PARTS) {
  const mesh = buildArmPart(name);
  checkMesh(mesh, name);
  if (name === 'wrist_adapter') checkMount(mesh, name);
}
assert.deepEqual(normalizeParameters({ type: 'invalid', length: NaN, width: 2, thickness: 100, detail: 100 }), { type: 'fork', length: 60, width: 24, thickness: 8, detail: 12 });
assert.throws(() => buildArmPart('not-a-part'), /Unknown arm part/);
console.log(`PASS: ${checked} meshes checked for one connected solid, watertight exported edges, winding, nondegenerate triangles, positive volume, bed orientation, dimensions, mounting holes and binary STL structure.`);
