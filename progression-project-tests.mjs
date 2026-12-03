import assert from 'node:assert/strict';
import {createProject, addJoint, captureCheckpoint, invalidateAfterDesignEdit, designSignature, serializeProject, parseProject, makeMove, MAX_FILE_BYTES} from './dist/progression/project.js';

const clone = value => JSON.parse(JSON.stringify(value));
const fresh = createProject();
assert.equal(fresh.design.joints.length, 0, 'Students start from an empty base.');
assert.equal(fresh.design.tool, null, 'The gripper is attached explicitly.');
assert.equal(fresh.design.base.mobile, false, 'The chassis cannot compensate for missing arm motion.');
assert.deepEqual(Object.keys(fresh.programs), ['parcel', 'plant', 'bin']);

const project = createProject();
project.mode = 'plan';
for (let i = 0; i < 3; i++) addJoint(project);
assert.deepEqual(project.design.joints.map(joint => joint.axis), ['y', 'x', 'x']);
assert.deepEqual(project.design.joints.map(joint => joint.length), [20, 80, 65]);
assert.throws(() => captureCheckpoint(project, 'parcel', {passed:true}), /Attach the gripper/);
project.design.tool = 'universal-gripper';
assert.throws(() => captureCheckpoint(project, 'parcel', {passed:false}), /Pass the motion check/);
captureCheckpoint(project, 'parcel', {passed:true, message:'The path is feasible.'});
const parcelSnapshot = clone(project.checkpoints.parcel.design);
const originalSignature = designSignature(project.design);
project.design.joints[1].angle += 2;
assert.equal(designSignature(project.design), originalSignature, 'Preview motion does not invalidate geometry.');
project.design.joints[1].length += 2;
assert.notEqual(designSignature(project.design), originalSignature, 'Length edits invalidate geometry.');
project.design.joints[1].length -= 2;
project.stage = 1;
addJoint(project);
assert.deepEqual(project.checkpoints.parcel.design, parcelSnapshot, 'The earlier 3-axis design stays frozen.');
assert.equal(project.design.joints[3].axis, 'x');
captureCheckpoint(project, 'plant', {success:true});
project.stage = 2;
addJoint(project);
assert.equal(project.design.joints[4].axis, 'z');
captureCheckpoint(project, 'bin', {valid:true});
assert.throws(() => addJoint(project), /Five arm joints/);
assert.equal(project.checkpoints.parcel.design.joints.length, 3);
assert.equal(project.checkpoints.plant.design.joints.length, 4);
assert.equal(project.checkpoints.bin.design.joints.length, 5);

const point = makeMove({base:project.design.base, angles:project.design.joints.map(j => j.angle), grip:'open', actionId:'action-lift-1', action:'lift'}, 'Approach', project.design);
project.programs.parcel.push(point);
const groupedPoint = {...point, id:'lift-second-sample', angles:point.angles.map((value, index) => index === 1 ? value + 1 : value), gripGap:30};
project.programs.plant.push(point, groupedPoint);
project.results.parcel = {success:true, verified:true, metrics:{success:true}};
project.mode = 'complete';
const savedText = serializeProject(project);
const reopened = parseProject(savedText);
assert.equal(reopened.mode, 'program');
assert.deepEqual(reopened.programs.parcel, [point]);
assert.deepEqual(reopened.programs.plant.map(move => move.actionId), ['action-lift-1', 'action-lift-1'], 'Saved action groups stay together after reopening.');
assert.deepEqual(reopened.programs.plant.map(move => move.action), ['lift', 'lift'], 'Action semantics survive save/open.');
assert.equal(reopened.programs.plant[1].gripGap, undefined, 'Physical jaw gaps are derived at runtime, not restored from program files.');
assert.deepEqual(reopened.checkpoints.parcel.design, parcelSnapshot);
assert.equal(reopened.checkpoints.parcel.verified, false, 'Imported planning data is not treated as a new check.');
assert.equal(reopened.results.parcel.success, false, 'A saved boolean never grants physical completion.');
assert.equal(reopened.results.parcel.verified, false);
assert.equal(reopened.results.parcel.previousSuccess, true);
assert.equal(JSON.parse(serializeProject(project)).results.parcel.success, true, 'Saving does not mutate current proof.');

invalidateAfterDesignEdit(project, 1);
assert.ok(project.checkpoints.parcel, 'Earlier design history survives later-stage edits.');
assert.equal(project.checkpoints.plant, undefined);
assert.equal(project.checkpoints.bin, undefined);
assert.deepEqual(project.results, {});
assert.equal(project.programs.parcel.length, 1, 'Same-axis programs can be revised and rerun.');
project.design.joints.pop();
invalidateAfterDesignEdit(project, 1);
assert.deepEqual(project.programs.parcel, [], 'Programs with stale joint counts cannot execute.');

const validRaw = JSON.parse(savedText);
for (const corrupt of [
  raw => { raw.design.joints[1].length = '80'; },
  raw => { raw.design.joints[0].axis = 'w'; },
  raw => { raw.design.joints[1].angle = 10000; },
  raw => { raw.design.base.mobile = true; },
  raw => { raw.design.joints[1].id = raw.design.joints[0].id; },
  raw => { raw.programs.parcel[0].angles = [0]; },
  raw => { raw.programs.parcel[0].duration = -1; },
  raw => { raw.programs.parcel[0].actionId = {unexpected:'object'}; },
  raw => { raw.programs.parcel[0].action = 'teleport'; },
  raw => { raw.checkpoints.parcel.design.joints.pop(); },
  raw => { raw.stage = 1.5; },
  raw => { raw.mode = 'publish'; },
  raw => { raw.version = 2; },
]) {
  const raw = clone(validRaw); corrupt(raw);
  assert.throws(() => parseProject(JSON.stringify(raw)), 'Malformed files are rejected before replacing current work.');
}
const invalidLocal = clone(validRaw); invalidLocal.design.joints[1].length = NaN;
assert.throws(() => serializeProject(invalidLocal), /must be a number/);
assert.throws(() => parseProject('{broken'), /not valid JSON/);
assert.throws(() => parseProject(' '.repeat(MAX_FILE_BYTES + 1)), /smaller than 2 MB/);

const legacy = {type:'bnta-home-helper-v2',name:'Earlier project',design:{...parcelSnapshot,base:{mobile:true,x:200,z:250,yaw:15}},results:{parcel:{success:true}},programs:{parcel:[point]}};
const imported = parseProject(JSON.stringify(legacy));
assert.equal(imported.design.joints.length, 3);
assert.equal(imported.design.base.mobile, false);
assert.equal(imported.design.base.x, 0);
assert.deepEqual(imported.results, {});
assert.deepEqual(imported.checkpoints, {});
assert.deepEqual(imported.programs.parcel, []);
const excessive = clone(legacy); excessive.design.joints = Array.from({length:6},(_,index)=>({...parcelSnapshot.joints[0],id:`j${index}`}));
assert.throws(() => parseProject(JSON.stringify(excessive)), /up to five/);
console.log('Progression project tests passed: blank start, immutable stage history, stale-result invalidation, safe save/open, legacy migration, malformed-file rejection.');
