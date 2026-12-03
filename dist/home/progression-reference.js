import * as THREE from '../vendor/three.module.js';
import {forwardKinematics, getBaseProfile, normalizeDesign} from '../studio/robot.js';
import {GRIPPER, GRIPPER_TYPE} from '../studio/gripper.js';
import {PROGRESSION_JOINTS, STANDARD_BASE} from './progression.js';

const DEG = Math.PI / 180;
const rad = value => value * DEG;
const deg = value => value / DEG;
const clone = value => JSON.parse(JSON.stringify(value));
const axes = ['y', 'x', 'x', 'x', 'z'];
const normalAngle = angle => ((angle + 180) % 360 + 360) % 360 - 180;
const radial = (radius, height, yaw) => [-radius * Math.sin(rad(yaw)), height, -radius * Math.cos(rad(yaw))];

/** Deterministic teaching examples use exactly the same visible links and FK as
 * a student arm. This constructs reference geometry, never a success result. */
export function makeReferenceDesign(stageIndex = 0) {
  const stage = Math.max(0, Math.min(2, Math.trunc(stageIndex)));
  return normalizeDesign({
    base: clone(STANDARD_BASE), tool: GRIPPER_TYPE, parts: [],
    joints: PROGRESSION_JOINTS.slice(0, stage + 3).map(joint => ({...joint})),
  });
}

/** The centre of the open jaws, not the wrist mount. Units match the lesson’s centimetre scale. */
export function gripCentre(design, pose) {
  const hand = forwardKinematics(design, pose.angles, pose.base).handPose;
  return new THREE.Vector3(...GRIPPER.centre).applyQuaternion(new THREE.Quaternion(...hand.quaternion))
    .add(new THREE.Vector3(...hand.position)).toArray();
}

/** Analytic IK for the taught y-x-x / y-x-x-x / y-x-x-x-z architecture.
 * Three axes determine position; four/five also prescribe approach pitch.
 * The fifth joint rolls around the tool's approach axis without changing reach.
 * Unreachable targets throw rather than being silently clamped. */
export function solveGripPose(input, target, {pitch = 0, roll = 0, base, elbowSign = -1} = {}) {
  const design = normalizeDesign(input), joints = design.joints, n = joints.length;
  if (n < 3 || n > 5 || joints.some((joint, i) => joint.axis !== axes[i])) throw new Error('Reference IK requires base turn, shoulder, elbow, then optional wrist pitch and tool roll.');
  if (!Array.isArray(target) || target.length !== 3 || !target.every(Number.isFinite)) throw new Error('Use a finite three-dimensional grip target.');
  const mount = {...design.base, ...(base || {})};
  const dx = target[0] - mount.x, dz = target[2] - mount.z;
  const radius = Math.hypot(dx, dz), height = target[1] - (mount.y || 0) - getBaseProfile(mount).rootHeight;
  const yaw = normalAngle(deg(Math.atan2(-dx, -dz)) - mount.yaw);
  const a = joints[1].length, toolReach = GRIPPER.centre[1];
  let b = joints[2].length, horizontal = radius - joints[0].length, vertical = height;
  if (n === 3) b += toolReach;
  else {
    const downstream = joints.slice(3).reduce((sum, joint) => sum + joint.length, toolReach);
    horizontal -= downstream * Math.cos(rad(pitch)); vertical -= downstream * Math.sin(rad(pitch));
  }
  if (a <= 0 || b <= 0) throw new Error('Both lifting links need a positive length.');
  const cosine = (horizontal * horizontal + vertical * vertical - a * a - b * b) / (2 * a * b);
  if (cosine < -1 - 1e-9 || cosine > 1 + 1e-9) throw new Error('This grip target is beyond the arm’s reach.');
  const elbow = Math.sign(elbowSign || -1) * Math.acos(Math.max(-1, Math.min(1, cosine)));
  const shoulder = Math.atan2(vertical, horizontal) - Math.atan2(b * Math.sin(elbow), a + b * Math.cos(elbow));
  const angles = [yaw, deg(shoulder), deg(elbow)];
  if (n > 3) angles.push(pitch - angles[1] - angles[2]);
  if (n > 4) angles.push(roll);
  for (let i = 0; i < n; i++) if (angles[i] < joints[i].min - 1e-7 || angles[i] > joints[i].max + 1e-7) throw new Error(`${joints[i].name} cannot reach this pose within its angle limits.`);
  const pose = {base: mount, angles, grip: 'open'};
  if (Math.hypot(...gripCentre(design, pose).map((value, i) => value - target[i])) > 1e-5) throw new Error('The grip target does not match the robot’s forward kinematics.');
  return pose;
}

/** Every movie waypoint is replayed through the normal collision, grasp and
 * release simulation. Straight lifts are sampled to keep joint interpolation
 * within a fraction of a centimetre of the demonstrated Cartesian path. */
export function makeReferenceProgram(stageIndexOrTask = 0, {design: inputDesign, base} = {}) {
  const task = typeof stageIndexOrTask === 'object' ? stageIndexOrTask : null;
  const stageIndex = task ? ({parcel: 0, plant: 1, bin: 2}[task.id] ?? task.stageIndex ?? 0) : stageIndexOrTask;
  const stage = Math.max(0, Math.min(2, Math.trunc(stageIndex)));
  const design = normalizeDesign(inputDesign || makeReferenceDesign(stage));
  design.base = {...design.base, ...(base || {})};
  const moves = [];
  const point = (target, {pitch = 0, roll = 0, grip = 'open', name = 'Move', action = 'approach', duration = 1.5} = {}) => ({
    ...solveGripPose(design, target, {pitch, roll, base: design.base}), grip, name, action,
    id: `reference-${stage}-${moves.length + 1}`, duration,
  });
  const push = (target, options) => { const pose = point(target, options); moves.push(pose); return pose; };
  const localTarget = vector => {
    const v = new THREE.Vector3(...vector).applyAxisAngle(new THREE.Vector3(0, 1, 0), rad(design.base.yaw));
    return [v.x + design.base.x, v.y + (design.base.y || 0), v.z + design.base.z];
  };
  const at = (radius, height, yaw = 0) => localTarget(radial(radius, height, yaw));
  let startPose;
  if (stage === 0) {
    const shoulder = deg(Math.asin(50 / 80));
    const radius = 20 + 80 * Math.cos(rad(shoulder)) + 65 + GRIPPER.centre[1];
    const source = task?.source || at(radius,82,-75),target=task?.target||at(radius,82,-45);
    const sourceYaw=deg(Math.atan2(-(source[0]-design.base.x),-(source[2]-design.base.z)))-design.base.yaw;
    const targetYaw=deg(Math.atan2(-(target[0]-design.base.x),-(target[2]-design.base.z)))-design.base.yaw;
    // Same pitch at both ends; a curved lift is permitted for the rigid parcel.
    const carryRadius = 20 + 80 * Math.cos(rad(60)) + 65 + GRIPPER.centre[1];
    const carryHeight = 32 + 80 * Math.sin(rad(60));
    startPose = point(at(carryRadius, carryHeight, sourceYaw), {name: 'Ready above the parcel'});
    push(at(carryRadius,carryHeight,sourceYaw),{name:'Move above the parcel',action:'approach',duration:2});
    push(source, {name: 'Reach the parcel'});
    push(source, {grip: 'closed', name: 'Grip the parcel', action: 'grasp', duration: .6});
    push(at(carryRadius, carryHeight, sourceYaw), {grip: 'closed', name: 'Lift clear', action: 'lift', duration: 2});
    push(at(carryRadius, carryHeight, targetYaw), {grip: 'closed', name: 'Turn toward the tray', action: 'carry', duration: 3});
    push(target, {grip: 'closed', name: 'Place on the tray', action: 'lower', duration: 2});
    push(target, {name: 'Release the parcel', action: 'release', duration: .8});
    push(at(carryRadius, carryHeight, targetYaw), {name: 'Move clear', action: 'withdraw', duration: 2});
  } else {
    const source = task?.source || at(170,stage===1?81:65,stage===1?-15:45);
    const target=task?.target||at(170,stage===1?96:70,stage===1?15:75);
    const liftHeight = stage === 1 ? source[1] + 35 : (design.base.y || 0) + 110;
    const sourceRadius = Math.hypot(source[0] - design.base.x, source[2] - design.base.z);
    const sourceYaw = deg(Math.atan2(-(source[0] - design.base.x), -(source[2] - design.base.z))) - design.base.yaw;
    const targetRadius = Math.hypot(target[0] - design.base.x, target[2] - design.base.z);
    const targetYaw = deg(Math.atan2(-(target[0] - design.base.x), -(target[2] - design.base.z))) - design.base.yaw;
    startPose = point(at(sourceRadius - 45, liftHeight - (design.base.y || 0), sourceYaw), {name: 'Ready behind the object'});
    push(at(sourceRadius-45,liftHeight-(design.base.y||0),sourceYaw),{name:'Move above the next object',action:'approach',duration:3});
    push(at(sourceRadius - 45, source[1] - (design.base.y || 0), sourceYaw), {name: 'Align with the object'});
    push(source, {name: 'Approach straight', duration: 2});
    push(source, {grip: 'closed', name: 'Grip the object', action: 'grasp', duration: .6});
    const liftSteps = Math.ceil((liftHeight - source[1]) / 5);
    for (let i = 1; i <= liftSteps; i++) push([source[0], source[1] + (liftHeight - source[1]) * i / liftSteps, source[2]], {grip: 'closed', name: stage === 1 ? 'Lift straight; keep level' : 'Lift the bin clear', action: 'lift', duration: .55});
    if (stage === 2) {
      for (let roll = 15; roll <= 90; roll += 15) push([source[0], liftHeight, source[2]], {roll, grip: 'closed', name: 'Roll the bin upright', action: 'turn', duration: .65});
    }
    const roll = stage === 2 ? 90 : 0;
    push(at(targetRadius, liftHeight - (design.base.y || 0), targetYaw), {roll, grip: 'closed', name: 'Turn toward the destination', action: 'carry', duration: 3});
    const downSteps = Math.ceil((liftHeight - target[1]) / 5);
    for (let i = 1; i <= downSteps; i++) push([target[0], liftHeight + (target[1] - liftHeight) * i / downSteps, target[2]], {roll, grip: 'closed', name: stage === 2 ? 'Lower into the slotted dock' : 'Lower onto the shelf', action: 'lower', duration: .55});
    push(target, {roll, name: 'Release the object', action: 'release', duration: .8});
    for (let distance = 5; distance <= 55; distance += 5) push(at(targetRadius - distance, target[1] - (design.base.y || 0), targetYaw), {roll, name: 'Withdraw straight', action: 'withdraw', duration: .2});
    push(at(targetRadius - 55, liftHeight - (design.base.y || 0), targetYaw), {roll, name: 'Move clear', action: 'withdraw', duration: 1.5});
  }
  startPose.id = `reference-${stage}-start`;
  design.joints.forEach((joint, i) => { joint.angle = startPose.angles[i]; });
  return {design, startPose: clone(startPose), moves};
}
