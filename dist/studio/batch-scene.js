import * as THREE from '../vendor/three.module.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js?v=home-startup-2';

/**
 * Merge opaque, ordinary static meshes inside a supplied environment group.
 *
 * Mutates only this group. Sprites, lines, transparent objects, animated meshes,
 * multi-material meshes and meshes with children remain untouched. Transforms
 * are baked into group-local geometry so moving the whole environment later
 * still works. Original geometries/materials are not disposed: the scene maker
 * may share them between objects or later environments.
 *
 * Call after createEnvironment() and before adding its group to the renderer.
 * Returns statistics, not a replacement group.
 */
export function batchStaticScene(group) {
  if (!group?.isObject3D) throw new TypeError('batchStaticScene needs an Object3D group.');
  group.updateWorldMatrix(true, true);
  const inverseRoot = group.matrixWorld.clone().invert();
  const buckets = new Map();
  let remainingMeshes = 0;
  let sourceMeshes = 0;
  let triangles = 0;

  group.traverse(object => {
    if (!object.isMesh || object === group) return;
    const geometry = object.geometry;
    const material = object.material;
    let ancestor = object;
    let visible = true;
    while (ancestor) {
      if (!ancestor.visible) visible = false;
      if (ancestor === group) break;
      ancestor = ancestor.parent;
    }
    const count = geometry?.index?.count ?? geometry?.attributes?.position?.count ?? 0;
    const range = geometry?.drawRange;
    const hasPartialRange = range && (range.start !== 0 || (Number.isFinite(range.count) && range.count < count));
    const hasMorphs = geometry && Object.values(geometry.morphAttributes).some(attributes => attributes.length > 0);
    const safe = visible && geometry?.attributes?.position && material &&
      !Array.isArray(material) && !material.transparent && material.opacity === 1 &&
      !material.vertexColors && !material.isShaderMaterial && !material.isRawShaderMaterial &&
      !object.isSkinnedMesh && !object.isInstancedMesh && !hasMorphs && !hasPartialRange &&
      !object.userData?.noBatch && !object.userData?.dynamic && object.children.length === 0;
    if (!safe) { remainingMeshes++; return; }
    const key = [material.uuid, object.castShadow, object.receiveShadow, object.renderOrder, object.layers.mask].join('|');
    if (!buckets.has(key)) buckets.set(key, { material, objects: [], geometries: [], example: object });
    const bucket = buckets.get(key);
    const normalized = normalizeGeometry(geometry);
    const transform = new THREE.Matrix4().multiplyMatrices(inverseRoot, object.matrixWorld);
    normalized.applyMatrix4(transform);
    // A mirrored Object3D normally flips GPU winding. Once baked, reverse each
    // triangle explicitly to preserve front-facing surfaces and normal direction.
    if (transform.determinant() < 0) reverseWinding(normalized);
    bucket.objects.push(object);
    bucket.geometries.push(normalized);
    sourceMeshes++;
    triangles += normalized.attributes.position.count / 3;
  });

  let batches = 0;
  let mergedSources = 0;
  for (const bucket of buckets.values()) {
    if (bucket.objects.length < 2) {
      bucket.geometries.forEach(geometry => geometry.dispose());
      remainingMeshes += bucket.objects.length;
      continue;
    }
    const geometry = mergeGeometries(bucket.geometries, false);
    bucket.geometries.forEach(part => part.dispose());
    if (!geometry) {
      // An unmergeable material batch keeps its original visible objects.
      remainingMeshes += bucket.objects.length;
      continue;
    }
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    const combined = new THREE.Mesh(geometry, bucket.material);
    combined.name = `static-batch-${batches + 1}`;
    combined.castShadow = bucket.example.castShadow;
    combined.receiveShadow = bucket.example.receiveShadow;
    combined.renderOrder = bucket.example.renderOrder;
    combined.layers.mask = bucket.example.layers.mask;
    combined.userData.staticBatch = true;
    combined.userData.sourceNames = bucket.objects.map(object => object.name).filter(Boolean);
    combined.userData.sourceCount = bucket.objects.length;
    for (const object of bucket.objects) object.parent.remove(object);
    group.add(combined);
    batches++;
    mergedSources += bucket.objects.length;
  }
  // Mesh draw-call totals include objects intentionally left out of merging;
  // line and sprite draw calls are unchanged and are not part of these counts.
  const result = { sourceMeshes, mergedSources, batches, remainingMeshes, triangles,
    drawCallsBefore: mergedSources + remainingMeshes,
    drawCallsAfter: batches + remainingMeshes };
  group.userData.staticBatchStats = result;
  group.updateWorldMatrix(true, true);
  return result;
}

function normalizeGeometry(source) {
  const geometry = source.index ? source.toNonIndexed() : source.clone();
  if (!geometry.attributes.normal) geometry.computeVertexNormals();
  const count = geometry.attributes.position.count;
  for (const name of Object.keys(geometry.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv') geometry.deleteAttribute(name);
  }
  // Standardize storage type and interleaving; mergeGeometries requires exact
  // attribute layouts. A zero UV is harmless for an untextured source primitive.
  for (const [name, itemSize] of [['position', 3], ['normal', 3], ['uv', 2]]) {
    const sourceAttribute = geometry.attributes[name];
    const values = new Float32Array(count * itemSize);
    if (sourceAttribute) for (let i = 0; i < count; i++) {
      values[i * itemSize] = sourceAttribute.getX(i);
      values[i * itemSize + 1] = sourceAttribute.getY(i);
      if (itemSize === 3) values[i * itemSize + 2] = sourceAttribute.getZ(i);
    }
    geometry.setAttribute(name, new THREE.BufferAttribute(values, itemSize));
  }
  geometry.morphAttributes = {};
  geometry.clearGroups();
  geometry.setDrawRange(0, Infinity);
  return geometry;
}

function reverseWinding(geometry) {
  for (const attribute of Object.values(geometry.attributes)) {
    const values = attribute.array;
    for (let vertex = 0; vertex < attribute.count; vertex += 3) {
      for (let component = 0; component < attribute.itemSize; component++) {
        const left = vertex * attribute.itemSize + component;
        const right = (vertex + 2) * attribute.itemSize + component;
        const temporary = values[left]; values[left] = values[right]; values[right] = temporary;
      }
    }
  }
}
