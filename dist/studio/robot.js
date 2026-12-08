import {createGripperVisual} from './gripper.js?v=home-grip-audit-1';
import * as THREE from '../vendor/three.module.js';

const DEG = Math.PI / 180;
const AXES = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };
const finite = (v, fallback) => Number.isFinite(Number(v)) ? Number(v) : fallback;
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
export const DEFAULT_DESIGN = {
  base: { x: 0, z: 140, yaw: 0, mobile: false },
  joints: [
    { id: 'j1', name: 'Base turn', axis: 'y', length: 20, angle: 0, min: -180, max: 180, width: 22 },
    { id: 'j2', name: 'Shoulder', axis: 'x', length: 70, angle: 55, min: -150, max: 150, width: 22 },
    { id: 'j3', name: 'Elbow', axis: 'x', length: 55, angle: -35, min: -150, max: 150, width: 22 },
    { id: 'j4', name: 'Wrist', axis: 'x', length: 20, angle: -20, min: -180, max: 180, width: 20 },
  ],
  parts: [],
};

export function normalizeDesign(input = DEFAULT_DESIGN) {
  input = input && typeof input === 'object' ? input : DEFAULT_DESIGN;
  const base = input.base || {};
  return {
    ...input,
    base: { x: finite(base.x, 0), z: finite(base.z, 140), yaw: finite(base.yaw, 0), mobile: Boolean(base.mobile), ...(base.y === undefined ? {} : { y: finite(base.y, 0) }), ...(base.profile === undefined ? {} : { profile: !base.mobile && base.profile === 'compact' ? 'compact' : 'standard' }), ...(base.supportId === undefined ? {} : { supportId: typeof base.supportId === 'string' ? base.supportId : 'floor' }) },
    joints: (Array.isArray(input.joints) ? input.joints : []).map((j, i) => {
      const min = finite(j.min, -180), max = Math.max(min, finite(j.max, 180));
      return { ...j, id: String(j.id || `j${i + 1}`), name: String(j.name || `Joint ${i + 1}`), axis: ['x', 'y', 'z'].includes(j.axis) ? j.axis : 'x', length: Math.max(0, finite(j.length, 80)), width: Math.max(8, finite(j.width, 22)), min, max, angle: clamp(finite(j.angle, 0), min, max) };
    }),
    parts: Array.isArray(input.parts) ? input.parts : [],
  };
}

export const DEFAULT_FLOOR_BOUNDS = Object.freeze({ minX: -300, maxX: 300, minZ: -260, maxZ: 260 });

// Compact is a smaller fixed mounting base, not a scale transform on the arm
// or student-designed tool. All dimensions are model millimetres.
const BASE_PROFILES = {
  compact: { id:'compact', halfX:11.5, halfZ:11, rootHeight:20, chassis:[22,5,22,2], chassisY:3.5, chassisEnvelope:[23,6,22], top:[18,2,18,1.5], topY:7.5, topEnvelope:[18.75,2.75,18], collar:[5.5,7.5,12,13], cap:[6.5,2,20], footOffset:8.5, footRadius:2.5, boltRadius:1.3, boltY:6.5 },
  fixed: { id:'standard', halfX:31.25, halfZ:30, rootHeight:32, chassis:[60,12,60,5], chassisY:7, chassisEnvelope:[62.5,14.5,60], top:[49,3,49,4], topY:15, topEnvelope:[51,5,49], collar:[17,21,16,24], cap:[14,3,32], footOffset:23, footRadius:6, boltRadius:3.2, boltY:14 },
  mobile: { id:'standard', halfX:35.25, halfZ:32.5, rootHeight:32, chassis:[60,18,60,5], chassisY:19, chassisEnvelope:[62.5,20.5,60], top:[49,3,49,4], topY:29, topEnvelope:[51,5,49], collar:[17,21,16,24], cap:[14,3,32], footOffset:23, footRadius:6, boltRadius:3.2, boltY:14 },
};
for (const profile of Object.values(BASE_PROFILES)) { for (const value of Object.values(profile)) if (Array.isArray(value)) Object.freeze(value); Object.freeze(profile); }
Object.freeze(BASE_PROFILES);
/** Shared visible/physical dimensions; wheels always use the standard chassis. */
export function getBaseProfile(base = {}) { return BASE_PROFILES[base.mobile ? 'mobile' : base.profile === 'compact' ? 'compact' : 'fixed']; }

/** Rounded motor housings and tapered circular links share conservative physical
 * envelopes. Joint centres, local axes and tool reach remain unchanged. */
export function getJointProfile(joint = {}) {
  const width=Math.max(8,finite(joint.width,22)),length=Math.max(0,finite(joint.length,80));
  const radius=Math.max(4.5,width*.52),depth=width*.6+2,linkLength=Math.max(.1,length-10);
  const proximalRadius=width*.30,distalRadius=proximalRadius*.68;
  return {radius,depth,halfHeight:depth/2+1.2,boltRadius:Math.min(1.4,radius*.22),
    linkWidth:width,linkLength,thickness:proximalRadius*2,proximalRadius,distalRadius,
    bevel:Math.min(2,linkLength*.1),linkCenterY:0,
    linkEnvelope:[proximalRadius*2,proximalRadius*2,linkLength],
    screwRadius:Math.min(1.3,width*.12)};
}

/** Smooth surfaces of revolution, directed along the linkage's local -Z axis. */
function taperedLinkGeometry(profile){
 const {linkLength:l,proximalRadius:r,distalRadius:t}=profile;
 const shoulder=Math.min(r*.55,l*.12);
 const points=[[0,-l/2],[r*.72,-l/2],[r*.91,-l/2+shoulder*.3],[r,-l/2+shoulder],
  [r*.99,-l/2+shoulder*1.7],[t*1.04,l/2-shoulder*1.5],[t,l/2-shoulder*.5],[t*.8,l/2],[0,l/2]];
 const geometry=new THREE.LatheGeometry(points.map(p=>new THREE.Vector2(...p)),28);
 geometry.rotateX(-Math.PI/2);return geometry;
}
function roundedJointGeometry(radius,depth){
 const edge=Math.min(2,depth*.18),r=radius,d=depth/2;
 return new THREE.LatheGeometry([[0,-d],[r-edge,-d],[r-edge*.3,-d+edge*.3],[r,-d+edge],
  [r,d-edge],[r-edge*.3,d-edge*.3],[r-edge,d],[0,d]].map(p=>new THREE.Vector2(...p)),32);
}

/** Model-mm footprint includes the actual chassis bevel and wheel envelope. */
export function getBaseFootprint(base = {}) {
  const { halfX, halfZ } = getBaseProfile(base);
  const yaw = finite(base.yaw, 0) * DEG, c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw));
  return { halfX: halfX * c + halfZ * s, halfZ: halfX * s + halfZ * c };
}
export function baseFitsBounds(base, bounds = DEFAULT_FLOOR_BOUNDS, tolerance = .001) {
  if (!base || !Number.isFinite(base.x) || !Number.isFinite(base.z) || !Number.isFinite(base.yaw)) return false;
  if (!bounds || !['minX', 'maxX', 'minZ', 'maxZ'].every(k => Number.isFinite(bounds[k]))) return false;
  const footprint = getBaseFootprint(base);
  return base.x - footprint.halfX >= bounds.minX - tolerance && base.x + footprint.halfX <= bounds.maxX + tolerance && base.z - footprint.halfZ >= bounds.minZ - tolerance && base.z + footprint.halfZ <= bounds.maxZ + tolerance;
}

export function forwardKinematics(input, values, baseInput) {
  const design = normalizeDesign(input);
  const candidate = { ...design.base, ...(baseInput || {}) };
  const base = { ...candidate, x: finite(candidate.x, design.base.x), z: finite(candidate.z, design.base.z), yaw: finite(candidate.yaw, design.base.yaw), ...(candidate.y === undefined ? {} : { y: finite(candidate.y, 0) }) };
  const profile = getBaseProfile(base), elevation = finite(base.y, 0);
  const angles = design.joints.map((j, i) => clamp(finite(values?.[i], j.angle), j.min, j.max));
  const position = new THREE.Vector3(base.x, elevation + profile.rootHeight, base.z);
  const rotation = new THREE.Quaternion().setFromAxisAngle(AXES.y, base.yaw * DEG);
  const bodies = [], jointFrames = [];
  const descriptor = (id, kind, localPosition, quaternion, size, extra = {}) => {
    const body = { id, kind, name: kind === 'wheel' ? 'Base wheel' : kind === 'mount' ? 'Tool mount' : kind === 'base' ? 'Base' : id, shape: 'box', position: localPosition.toArray(), quaternion: quaternion.toArray(), size, adjacentIds: [], ignoreHand: false, ...(kind === 'base' && !base.mobile ? { supportId: base.supportId || 'floor', supportSurfaceY: elevation } : {}), ...extra };
    bodies.push(body); return body;
  };
  const basePoint = coords => new THREE.Vector3(...coords).applyQuaternion(rotation).add(new THREE.Vector3(base.x, elevation, base.z));
  const baseBox = (id, pos, size) => descriptor(id, 'base', basePoint(pos), rotation, size);
  const baseCylinder = (id, pos, radius, halfHeight, localQuaternion = new THREE.Quaternion(), kind = 'base') => descriptor(id, kind, basePoint(pos), rotation.clone().multiply(localQuaternion), [radius * 2, halfHeight * 2, radius * 2], { shape: 'cylinder', radius, halfHeight });
  baseBox('base:chassis', [0, profile.chassisY, 0], profile.chassisEnvelope);
  baseBox('base:top', [0, profile.topY, 0], profile.topEnvelope);
  baseCylinder('base:collar', [0, profile.collar[3], 0], profile.collar[1], profile.collar[2]/2);
  baseCylinder('base:cap', [0, profile.cap[2], 0], profile.cap[0], profile.cap[1]/2);
  if (base.mobile) {
    for (const x of [-31, 31]) for (const z of [-21, 21]) baseCylinder(`wheel:${x}:${z}`, [x, 10, z], 10, 4.25, new THREE.Quaternion().setFromAxisAngle(AXES.z, Math.PI / 2), 'wheel');
    baseBox('base:front-light', [0, 20, -31], [21.5, 3.5, 3]);
  } else {
    for (const x of [-profile.footOffset, profile.footOffset]) for (const z of [-profile.footOffset, profile.footOffset]) {
      baseCylinder(`foot:${x}:${z}`, [x, 1, z], profile.footRadius, 1);
      baseCylinder(`foot-bolt:${x}:${z}`, [x, profile.boltY, z], profile.boltRadius, 1);
    }
  }
  for (let i = 0; i < design.joints.length; i++) {
    const joint = design.joints[i];
    const axis = AXES[joint.axis].clone().applyQuaternion(rotation);
    jointFrames.push({ id: joint.id, position: position.toArray(), axis: axis.toArray() });
    rotation.multiply(new THREE.Quaternion().setFromAxisAngle(AXES[joint.axis], angles[i] * DEG));
    const armProfile = getJointProfile(joint), { radius, halfHeight } = armProfile;
    const bearingRotation = rotation.clone().multiply(new THREE.Quaternion().setFromUnitVectors(AXES.y, AXES[joint.axis]));
    descriptor(`${joint.id}:joint`, 'joint', position, bearingRotation, [radius * 2, halfHeight * 2, radius * 2], { shape: 'cylinder', radius, halfHeight, name: `${joint.name} (J${i + 1})`, jointIndex: i, ignoreHand: i === design.joints.length - 1 });
    if (joint.length > 12) {
      const middle = new THREE.Vector3(0, armProfile.linkCenterY, -joint.length / 2).applyQuaternion(rotation).add(position);
      descriptor(`${joint.id}:link`, 'link', middle, rotation, armProfile.linkEnvelope, { name: `${joint.name} (J${i + 1})`, jointIndex: i, ignoreHand: i === design.joints.length - 1 });
    }
    position.add(new THREE.Vector3(0, 0, -joint.length).applyQuaternion(rotation));
  }
  const mountPoint = new THREE.Vector3(0, -1.5, 0).applyQuaternion(rotation).add(position);
  if(design.joints.length)descriptor('tool:mount', 'mount', mountPoint, rotation, [32, 3, 20], { jointIndex: design.joints.length - 1, ignoreHand: true });
  // Only mechanically adjacent parts are exempt from self-contact. The housing
  // and incoming/outgoing links intentionally share their joint connections.
  const baseKinds = new Set(['base', 'wheel']);
  const adjacent = (a, b) => {
    const aBase = baseKinds.has(a.kind), bBase = baseKinds.has(b.kind);
    if (aBase && bBase) return true;
    if (aBase || bBase) { const arm = aBase ? b : a; return arm.jointIndex === 0 || (arm.kind === 'joint' && arm.jointIndex === 1) || (arm.kind === 'mount' && !design.joints.length); }
    if (a.kind === 'mount' || b.kind === 'mount') { const arm = a.kind === 'mount' ? b : a; return arm.jointIndex === design.joints.length - 1; }
    if (a.kind === 'joint' && b.kind === 'joint') return Math.abs(a.jointIndex - b.jointIndex) <= 1;
    if (a.kind === 'link' && b.kind === 'link') return Math.abs(a.jointIndex - b.jointIndex) <= 1;
    const bearing = a.kind === 'joint' ? a : b, link = a.kind === 'link' ? a : b;
    return link.jointIndex === bearing.jointIndex || link.jointIndex === bearing.jointIndex - 1;
  };
  for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) if (adjacent(bodies[i], bodies[j])) { bodies[i].adjacentIds.push(bodies[j].id); bodies[j].adjacentIds.push(bodies[i].id); }
  const toolRotation = rotation.clone().multiply(new THREE.Quaternion().setFromAxisAngle(AXES.x, -Math.PI / 2));
  return { handPose: { position: position.toArray(), quaternion: toolRotation.toArray() }, tip: position.toArray(), bodies, joints: jointFrames, angles, base };
}

/** Optional position-only assistance. It does not establish reachability, collision clearance or a valid grasp. */
export function solveIK(input, target, seed, options = {}) {
  const design = normalizeDesign(input);
  const goal = new THREE.Vector3(...target);
  let angles = design.joints.map((j, i) => clamp(finite(seed?.[i], j.angle), j.min, j.max));
  const tolerance = options.tolerance ?? 1;
  const maxIterations = options.iterations ?? 70;
  let iteration = 0, distance = Infinity;
  for (; iteration < maxIterations; iteration++) {
    for (let i = design.joints.length - 1; i >= 0; i--) {
      const fk = forwardKinematics(design, angles, options.base);
      const joint = fk.joints[i];
      const origin = new THREE.Vector3(...joint.position), axis = new THREE.Vector3(...joint.axis);
      const a = new THREE.Vector3(...fk.tip).sub(origin), b = goal.clone().sub(origin);
      a.addScaledVector(axis, -a.dot(axis)); b.addScaledVector(axis, -b.dot(axis));
      if (a.lengthSq() < 1e-9 || b.lengthSq() < 1e-9) continue;
      a.normalize(); b.normalize();
      const delta = Math.atan2(axis.dot(a.clone().cross(b)), clamp(a.dot(b), -1, 1)) / DEG;
      angles[i] = clamp(angles[i] + clamp(delta, -25, 25), design.joints[i].min, design.joints[i].max);
    }
    distance = new THREE.Vector3(...forwardKinematics(design, angles, options.base).tip).distanceTo(goal);
    if (distance <= tolerance) break;
  }
  return { angles, distance, reached: distance <= tolerance, iterations: iteration + 1 };
}

function roundedBox(width, height, depth, radius = 3) {
  const w = width / 2, h = height / 2, r = Math.min(radius, w * .8, h * .8, depth * .25);
  const shape = new THREE.Shape();
  shape.moveTo(-w + r, -h); shape.lineTo(w - r, -h); shape.quadraticCurveTo(w, -h, w, -h + r);
  shape.lineTo(w, h - r); shape.quadraticCurveTo(w, h, w - r, h); shape.lineTo(-w + r, h);
  shape.quadraticCurveTo(-w, h, -w, h - r); shape.lineTo(-w, -h + r); shape.quadraticCurveTo(-w, -h, -w + r, -h);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: Math.max(.1, depth - r * .5), bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: r * .25, bevelThickness: r * .25, curveSegments: 5 });
  geometry.translate(0, 0, -depth / 2 + r * .25);
  return geometry;
}

export function createRobot(input, handMesh) {
  const design = normalizeDesign(input), profile = getBaseProfile(design.base);
  const group = new THREE.Group(); group.name = 'Student robot';
  const root = new THREE.Group(); group.add(root);
  const materials = {
    shell: new THREE.MeshStandardMaterial({ color: 0xf1f3f8, roughness: .4, metalness: .14 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x303b52, roughness: .44, metalness: .3 }),
    purple: new THREE.MeshStandardMaterial({ color: 0x236e78, roughness: .32, metalness: .16 }),
    mint: new THREE.MeshStandardMaterial({ color: 0x70cfb4, roughness: .37, metalness: .08 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xb5becb, roughness: .25, metalness: .8 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x252c39, roughness: .9 }),
    hand: new THREE.MeshStandardMaterial({ color: 0xf5af4c, roughness: .46, metalness: .06, flatShading: true }),
  };
  const add = (geometry, material, parent, position = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(geometry, material); mesh.position.set(...position); mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh); return mesh;
  };
  const base = new THREE.Group(); root.add(base);
  add(roundedBox(...profile.chassis), materials.shell, base, [0, profile.chassisY, 0]);
  add(roundedBox(...profile.top), materials.purple, base, [0, profile.topY, 0]);
  add(new THREE.CylinderGeometry(...profile.collar.slice(0,3), 48), materials.dark, base, [0, profile.collar[3], 0]);
  add(new THREE.CylinderGeometry(profile.cap[0], profile.cap[0], profile.cap[1], 48), materials.steel, base, [0, profile.cap[2], 0]);
  if (design.base.mobile) {
    for (const x of [-31, 31]) for (const z of [-21, 21]) {
      const wheel = add(new THREE.CylinderGeometry(input.base?.driveType==='wheels'?10:7.5, input.base?.driveType==='wheels'?10:7.5, 8, 32), materials.rubber, base, [x, 10, z]); wheel.rotation.z = Math.PI / 2;
      const hub = add(new THREE.CylinderGeometry(5, 5, 8.5, 24), materials.steel, base, [x, 10, z]); hub.rotation.z = Math.PI / 2;
      wheel.name = input.base?.driveType==='wheels'?'Driving wheel':'Omnidirectional wheel';
      for (let i = 0; i < (input.base?.driveType==='wheels'?0:8); i++) {
        const a = i * Math.PI / 4, c = new THREE.Vector3(x, 10 + Math.cos(a) * 7.8, z + Math.sin(a) * 7.8);
        const tangent = new THREE.Vector3((x * z < 0 ? -1 : 1) * .7, -Math.sin(a) * .7, Math.cos(a) * .7).normalize();
        const roller = add(new THREE.CylinderGeometry(1.7, 1.7, 7.5, 8), materials.dark, base, c.toArray());
        roller.quaternion.setFromUnitVectors(AXES.y, tangent);
      }
    }
    add(roundedBox(21, 3, 3, 1), materials.mint, base, [0, 20, -31]);
  } else {
    for (const x of [-profile.footOffset, profile.footOffset]) for (const z of [-profile.footOffset, profile.footOffset]) {
      add(new THREE.CylinderGeometry(profile.boltRadius, profile.boltRadius, 2, 6), materials.steel, base, [x, profile.boltY, z]);
      add(new THREE.CylinderGeometry(profile.footRadius, profile.footRadius, 2, 24), materials.rubber, base, [x, 1, z]);
    }
  }
  let parent = new THREE.Group(); parent.position.y = profile.rootHeight; root.add(parent);
  const jointGroups = [], selections = [];
  for (const joint of design.joints) {
    const g = new THREE.Group(); g.name = joint.name; parent.add(g); jointGroups.push(g);
    const wheelGroup = new THREE.Group();
    // Cylinders point along Y by default; align the visible bearing to its joint axis.
    if (joint.axis === 'x') wheelGroup.rotation.z = Math.PI / 2;
    if (joint.axis === 'z') wheelGroup.rotation.x = Math.PI / 2;
    g.add(wheelGroup);
    const armProfile = getJointProfile(joint), { radius, depth } = armProfile;
    const housing=add(roundedJointGeometry(radius,depth),materials.shell,wheelGroup);housing.name='Rounded joint housing';
    const accentMat = materials.purple.clone(); selections.push(accentMat);
    for (const side of [-1, 1]) {
      add(new THREE.CylinderGeometry(radius * .88, radius * .88, .6, 48), accentMat, wheelGroup, [0, side * (depth / 2 + .3), 0]);
      add(new THREE.CylinderGeometry(radius * .34, radius * .34, .7, 24), materials.steel, wheelGroup, [0, side * (depth / 2 + .75), 0]);
      add(new THREE.CylinderGeometry(armProfile.boltRadius, armProfile.boltRadius, .5, 6), materials.dark, wheelGroup, [0, side * (depth / 2 + .95), 0]);
    }
    if (joint.length > 12) {
      const link=add(taperedLinkGeometry(armProfile),materials.shell,g,[0,0,-joint.length/2]);
      link.name='Tapered round link';
      // Narrow teal collars make the proximal/distal ends readable without box rails.
      for(const [radius,z] of [[armProfile.proximalRadius*.96,-6.3],[armProfile.distalRadius*.9,-joint.length+6.3]]){
        const collar=add(new THREE.CylinderGeometry(radius,radius,1.4,28),materials.purple,g,[0,0,z]);collar.rotation.x=-Math.PI/2;collar.name='Link collar';
      }
    }
    const end = new THREE.Group(); end.position.z = -joint.length; g.add(end); parent = end;
  }
  if(design.joints.length){const mount=add(new THREE.BoxGeometry(32, 3, 20), materials.steel, parent, [0, -1.5, 0]);mount.name='Tool mounting plate';}
  const handFrame = new THREE.Group(); handFrame.rotation.x = -Math.PI / 2; parent.add(handFrame);
  const gripper=handMesh?.gripper&&design.joints.length?createGripperVisual():null;
  if(gripper)handFrame.add(gripper.group);
  if (design.joints.length && !handMesh?.gripper && handMesh?.positions?.length && handMesh?.indices?.length) {
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.BufferAttribute(handMesh.positions, 3)); geometry.setIndex(new THREE.BufferAttribute(handMesh.indices, 1)); geometry.computeVertexNormals();
    add(geometry, materials.hand, handFrame);
    for (const x of [-10, 10]) {
      const screw = add(new THREE.CylinderGeometry(3.7, 3.7, 2, 6), materials.steel, handFrame, [x, 0, 5.7]); screw.rotation.x = Math.PI / 2;
    }
  }
  let currentAngles = design.joints.map(j => j.angle), currentBase = { ...design.base };
  const update = (angles = currentAngles, nextBase = currentBase) => {
    currentAngles = design.joints.map((j, i) => clamp(finite(angles?.[i], j.angle), j.min, j.max));
    currentBase = { ...design.base, ...nextBase };
    root.position.set(currentBase.x, finite(currentBase.y, 0), currentBase.z); root.rotation.y = currentBase.yaw * DEG;
    jointGroups.forEach((g, i) => { g.rotation.set(0, 0, 0); g.rotation[design.joints[i].axis] = currentAngles[i] * DEG; });
    group.updateMatrixWorld(true);
  };
  update();
  return {
    group,
    update,
    setGripper:(state,gap,centre)=>gripper?.update(state,gap,centre),
    getHandPose: () => {
      group.updateMatrixWorld(true); const position = new THREE.Vector3(), quaternion = new THREE.Quaternion(), scale = new THREE.Vector3(); handFrame.matrixWorld.decompose(position, quaternion, scale);
      return { position: position.toArray(), quaternion: quaternion.toArray() };
    },
    getBodies: () => forwardKinematics(design, currentAngles, currentBase).bodies,
    getTipPosition: () => forwardKinematics(design, currentAngles, currentBase).tip,
    selectJoint: id => selections.forEach((m, i) => { m.color.set(design.joints[i].id === id ? 0xffb34f : 0x236e78); m.emissive.set(design.joints[i].id === id ? 0x4b2000 : 0); }),
    dispose: () => { gripper?.dispose(); group.traverse(o => { o.geometry?.dispose(); }); [...Object.values(materials), ...selections].forEach(m => m.dispose()); group.removeFromParent(); },
  };
}
