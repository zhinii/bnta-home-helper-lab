import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.js';
import {forwardKinematics, getBaseProfile} from '../dist/studio/robot.js';
import {interpolateHomePose} from '../dist/home/engine.js';
import {PROGRESSION_JOINTS, PROGRESSION_TASKS, STANDARD_BASE, validateProgressionDesign} from '../dist/home/progression.js';
import {makeReferenceDesign, makeReferenceProgram, solveGripPose, gripCentre} from '../dist/home/progression-reference.js';

const DEG = Math.PI / 180;
const near = (a, b, tolerance = 1e-8) => assert.ok(Math.abs(a - b) < tolerance, `${a} != ${b}`);
const rotation = (design, pose) => new THREE.Quaternion(...forwardKinematics(design, pose.angles, pose.base).handPose.quaternion);

// Each progression adds one distal joint. Earlier sizes, axes and hardware stay.
for (let stage = 0; stage < 3; stage++) {
  const design = makeReferenceDesign(stage);
  assert.equal(design.joints.length, stage + 3);
  assert.deepEqual(design.base, STANDARD_BASE);
  assert.equal(validateProgressionDesign(design, stage, {phase: 'plan'}).valid, true);
  if (stage) assert.deepEqual(design.joints.slice(0, -1), makeReferenceDesign(stage - 1).joints);
  const broken = structuredClone(design); broken.joints.at(-1).axis = 'y';
  const check = validateProgressionDesign(broken, stage, {phase: 'plan'});
  assert.equal(check.valid, false); assert.match(check.message, /axis/);
}
assert.equal(validateProgressionDesign(makeReferenceDesign(2), 0, {phase: 'plan'}).valid, false);
assert.equal(validateProgressionDesign(makeReferenceDesign(2), 0, {phase: 'program'}).valid, true);

// Test the growing 3/4/5 arm, then the same completed five-axis arm on all jobs.
let worstLiftDrift = 0, worstWithdrawalHeightError = 0;
for (const fullArm of [false, true]) for (const task of PROGRESSION_TASKS) {
  const generated = makeReferenceProgram(task, {design: makeReferenceDesign(fullArm ? 2 : task.index)});
  const {design, startPose, moves} = generated;
  const actions = moves.filter((move, i) => i === 0 || move.action !== moves[i - 1].action).map(move => move.action);
  assert.deepEqual(actions, task.index === 2 ? ['approach', 'grasp', 'lift', 'turn', 'carry', 'lower', 'release', 'withdraw'] : ['approach', 'grasp', 'lift', 'carry', 'lower', 'release', 'withdraw']);
  assert.equal(new Set(moves.map(move => move.id)).size, moves.length);
  let previous = startPose;
  for (const move of moves) {
    assert.ok(move.duration > 0);
    assert.equal(move.angles.length, design.joints.length);
    move.angles.forEach((angle, i) => assert.ok(angle >= design.joints[i].min - 1e-8 && angle <= design.joints[i].max + 1e-8));
    const actual = gripCentre(design, move);
    if (move.action === 'grasp') actual.forEach((value, i) => near(value, task.source[i]));
    if (move.action === 'release') actual.forEach((value, i) => near(value, task.target[i]));
    for (let sample = 0; sample <= 20; sample++) {
      const interpolated = interpolateHomePose(previous, move, sample / 20);
      const centre = gripCentre(design, interpolated);
      if (task.index > 0 && move.action === 'lift') {
        const drift = Math.hypot(centre[0] - task.source[0], centre[2] - task.source[2]);
        worstLiftDrift = Math.max(worstLiftDrift, drift); assert.ok(drift < .15);
        const direction = new THREE.Vector3(0, 1, 0).applyQuaternion(rotation(design, interpolated));
        near(direction.y, 0);
      }
      if (move.name === 'Withdraw straight') {
        const error = Math.abs(centre[1] - task.target[1]);
        worstWithdrawalHeightError = Math.max(worstWithdrawalHeightError, error); assert.ok(error < .15);
      }
    }
    previous = move;
  }
}

// The first two kit joints (yaw + shoulder) cannot grasp the parcel, even
// using their maximum lengths and the most favourable valid off-centre grip.
// The shoulder can move at most26 cm from the fixed base axis. From there, the
// object-centre vector in arm coordinates is [ex, ez, -(A+ey)]. A symmetric
// parcel has |ex|<=2 and ey<=43 under gripCandidate; |ez| cannot exceed its
// bounding-sphere radius, because its vertices must cross the jaw grip plane.
// Account for the allowed initial grasp displacement:2 cm horizontal,1 cm vertically.
const parcel = PROGRESSION_TASKS[0];
const parcelRadius = Math.hypot(parcel.source[0] - STANDARD_BASE.x, parcel.source[2] - STANDARD_BASE.z);
const parcelHalfDiagonal = Math.hypot(...parcel.scenario.objectDimensions.map(value => value / 2));
const twoAxisMaximumGripReach = Math.hypot(PROGRESSION_JOINTS[1].maxLength + 43, 2, parcelHalfDiagonal);
const twoAxisRequiredGripReach = Math.hypot(
  Math.max(0, parcelRadius - 2 - PROGRESSION_JOINTS[0].maxLength),
  Math.max(0, parcel.source[1] - (STANDARD_BASE.y || 0) - getBaseProfile(STANDARD_BASE).rootHeight - 1),
);
assert.ok(twoAxisRequiredGripReach > twoAxisMaximumGripReach, `2-axis reach margin lost: need ${twoAxisRequiredGripReach}, reach ${twoAxisMaximumGripReach}`);

// A continuous inequality covers ALL permitted 3-axis link lengths, not a
// sampled set of example designs. For a gripped object with arm pitch p:
// r = L0 + A cos(a) + (B + ey) cos(p) - ez sin(p)
// h =      A sin(a) + (B + ey) sin(p) + ez cos(p).
// ey is the grip offset, <=43 by gripCandidate. |ez|<=20 is deliberately wider
// than the pot's bounding sphere. The source grasp allows +1 cm height error.
// Even the most favourable length/offset/pitch choices need more radial motion
// than the whole 4.1 cm wide permitted corridor. Elbow branches cannot reduce
// this bound: opposite signs of A*cos(a) only increase the radial separation.
const plant = PROGRESSION_TASKS[1], rules = plant.rules;
const pitch = rules.maxPitchDegrees * DEG;
const aMax = PROGRESSION_JOINTS[1].maxLength;
const bMax = PROGRESSION_JOINTS[2].maxLength + 43;
const offsetDepthMax = 20;
const rootHeight = getBaseProfile(STANDARD_BASE).rootHeight;
const h0Max = plant.source[1] - rootHeight + 1;
const h1Min = plant.source[1] - rootHeight + rules.liftHeight - .5;
const error = bMax * Math.sin(pitch) + offsetDepthMax * (1 - Math.cos(pitch));
const upperArmRadialBound = ((h1Min - h0Max - 2 * error) * (h1Min + h0Max - 2 * offsetDepthMax)) / (2 * aMax);
const distalRadialVariation = bMax * (1 - Math.cos(pitch)) + 2 * offsetDepthMax * Math.sin(pitch);
// Centring within 2 cm allows a tiny perpendicular offset in the radial norm.
const radialNormAllowance = .05;
const minimumRequiredDrift = upperArmRadialBound - distalRadialVariation - radialNormAllowance;
const maximumPermittedDrift = 2 * (rules.lateralTolerance + .05);
assert.ok(h1Min - h0Max > 2 * error);
assert.ok(minimumRequiredDrift > maximumPermittedDrift, `3-axis impossibility margin lost: need ${minimumRequiredDrift}, allow ${maximumPermittedDrift}`);

// For four axes, orientation is Ry(yaw)*Rx(shoulder+elbow+wrist)*Rx(-90).
// The side-lying bin's up vector is the shared pitch axis at a centred front
// grasp. All subsequent pitch motion leaves that vector unchanged; yaw keeps
// it horizontal. This holds regardless of any link length or joint angles.
const four = makeReferenceDesign(1), bin = PROGRESSION_TASKS[2];
for (const pickupPitch of [-3, 0, 3]) {
  const pickup = solveGripPose(four, bin.source, {pitch: pickupPitch});
  const relative = rotation(four, pickup).invert().multiply(new THREE.Quaternion(...bin.scenario.sourceQuaternion));
  for (const yaw of [-100, -30, 0, 35, 100]) for (const shoulder of [0, 60, 125]) for (const elbow of [-145, -65, 20]) for (const wrist of [-150, 0, 150]) {
    const object = rotation(four, {base: STANDARD_BASE, angles: [yaw, shoulder, elbow, wrist]}).multiply(relative);
    near(new THREE.Vector3(0, 1, 0).applyQuaternion(object).y, 0);
  }
}
// More generally, even a different allowed grasp cannot bypass this result.
// While continuously held, the horizontal-approach rule confines pitch to one
// connected +/-3 degree band. Relative pitch can change by at most6 degrees;
// yaw never changes height. A bin starting at least80 degrees from upright
// therefore remains at least74 degrees tilted, regardless of yaw or grip offset.
const minimumFourAxisBinTilt = 80 - 2 * bin.rules.maxPitchDegrees;
assert.ok(minimumFourAxisBinTilt > 90 - bin.rules.requiredRollDegrees);

console.log(JSON.stringify({pass: true, twoAxisMaximumGripReach, twoAxisRequiredGripReach, worstLiftDrift, worstWithdrawalHeightError, threeAxisMinimumRequiredDrift: minimumRequiredDrift, maximumPermittedDrift, minimumFourAxisBinTilt}, null, 2));
