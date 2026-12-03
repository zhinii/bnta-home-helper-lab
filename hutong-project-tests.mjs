import assert from 'node:assert/strict';
import test from 'node:test';
import {HOME_TASKS} from './dist/home/world-data.js';
import {createProject, emptyPrograms, normalizeProject, designFingerprint, programFingerprint, validateMoves, makeMove} from './dist/home/project.js';
const ids = HOME_TASKS.map(t => t.id);
const clone = value => JSON.parse(JSON.stringify(value));
function project() {
  const p = createProject(); p.baseChosen = true; p.basePlaced = true; p.stage = 'program';
  p.design.joints = [{id:'j1', name:'Base turn', axis:'y', length:20, width:8, min:-180, max:180, angle:0}];
  p.design.parts = [{id:'p1', type:'box', operation:'add', position:[0,22,2], size:[12,24,4], rotation:[0,0,0]}];
  return p;
}
function pose(p, x = p.design.base.x) { return {base:{...p.design.base, x}, angles:[0]}; }
function completeThrough(p, index) {
  let previous = pose(p);
  for (let i = 0; i <= index; i++) {
    const task = HOME_TASKS[i], end = pose(p, p.design.base.x + (i + 1) * 10);
    const position = [...task.scenario.target], objectPose = {position, quaternion:[0,0,0,1]};
    const objectState = {pose:objectPose};
    if (task.scenario.objective === 'water') objectState.water = {volume:.4, delivered:task.scenario.waterTarget.requiredVolume, spilled:.02, filled:.72, capacity:task.scenario.waterStation.capacity, required:task.scenario.waterTarget.requiredVolume};
    p.programs[task.id] = [makeMove(end, `Move ${i + 1}`)];
    p.results[task.id] = {success:true, fingerprint:designFingerprint(p.design), movesFingerprint:programFingerprint(p.programs[task.id]),startPose:clone(previous), endPose:clone(end), objectPose, objectState};
    previous = end;
  }
  return p;
}

test('new hutong project begins with no robot, no placement and seven empty programs', () => {
  const p = createProject();
  assert.equal(p.type, 'bnta-hutong-helper'); assert.equal(p.stage, 'intro'); assert.equal(p.baseChosen, false); assert.equal(p.basePlaced, false);
  assert.deepEqual(p.design.joints, []); assert.deepEqual(p.design.parts, []);
  assert.deepEqual(Object.keys(p.programs), ['bin','litter1','litter2','parcel1','parcel2','water1','water2']);
  assert.deepEqual(normalizeProject(p), p);
  const a=emptyPrograms(),b=emptyPrograms();a[ids[0]].push('x');assert.equal(b[ids[0]].length,0);
});

test('round trip preserves accepted geometry and zero angle moves without clamping', () => {
  const p = project(); p.programs[ids[0]] = [makeMove(pose(p, 0), 'Zero is valid')];
  const read = normalizeProject(JSON.parse(JSON.stringify(p)));
  assert.deepEqual(read.design, p.design); assert.deepEqual(read.programs, p.programs);
  assert.equal(validateMoves(read.design, read.programs[ids[0]]).valid, true);
});

test('old home projects are clearly rejected without replacing current work', () => {
  const p = project(), before = clone(p);
  assert.throws(() => normalizeProject({...p,type:'bnta-home-robot'}), /Home Helper project.*Hutong Helper/);
  assert.deepEqual(p,before);
  for (const raw of [null, [], {}, {...p,type:'other'}, {...p,version:20}]) assert.throws(() => normalizeProject(raw));
});

test('malformed designs and non-finite or mismatched moves are rejected', () => {
  const p = project(), before = clone(p), bad = clone(p); bad.design.joints[0].length = 300;
  assert.throws(() => normalizeProject(bad), /length.*0 to 220/);assert.deepEqual(p,before);
  p.programs[ids[0]] = [makeMove(pose(p))];
  p.programs[ids[0]][0].angles = [NaN]; assert.equal(validateMoves(p.design,p.programs[ids[0]]).valid,false);assert.throws(()=>normalizeProject(p),/joint 1/);
  p.programs[ids[0]][0].angles = [0,0]; assert.throws(()=>normalizeProject(p),/different number of joints/);
  p.programs[ids[0]][0].angles = [0];p.programs[ids[0]][0].base.y = 70;assert.throws(()=>normalizeProject(p),/height/);
});

test('tool values outside the real CAD bounds are rejected', () => {
  const p=project();p.design.parts[0].size[0]=0;assert.throws(()=>normalizeProject(p),/size/);
  p.design.parts[0].size=[8,24,4];p.design.parts[0].type='ring';assert.throws(()=>normalizeProject(p),/ring must be at least 10/);
  p.design.parts[0].type='box';p.design.parts[0].rotation[1]=181;assert.throws(()=>normalizeProject(p),/rotation/);
});

test('unrecognized data is stripped and duplicate identifiers are rejected', () => {
  const p=project();p.untrusted=true;p.design.secret='discard';p.design.joints[0].extra='discard';
  const read=normalizeProject(p);assert.equal(read.untrusted,undefined);assert.equal(read.design.secret,undefined);assert.equal(read.design.joints[0].extra,undefined);
  p.design.joints.push({...p.design.joints[0]});assert.throws(()=>normalizeProject(p),/duplicate identifiers/);
});

test('completed results require an exact sequential robot pose chain', () => {
  const p=completeThrough(project(),3);p.activeTask=4;
  const read=normalizeProject(p);assert.deepEqual(Object.keys(read.results),ids.slice(0,4));assert.equal(read.activeTask,4);
  p.results[ids[2]].startPose.base.x+=10;
  const discarded=normalizeProject(p);assert.deepEqual(Object.keys(discarded.results),ids.slice(0,2));assert.equal(discarded.activeTask,2);assert.match(discarded.notice,/Run the tasks again/);
});

test('changing a program invalidates that result and all downstream results', () => {
  const p=completeThrough(project(),4);p.activeTask=5;p.programs[ids[1]][0].duration=4;
  const read=normalizeProject(p);assert.deepEqual(Object.keys(read.results),ids.slice(0,1));assert.equal(read.activeTask,1);assert.equal(read.programs[ids[1]][0].duration,4);
});

test('changing the robot or world cannot retain completion claims', () => {
  const p=completeThrough(project(),1);p.design.joints[0].length=21;
  const read=normalizeProject(p);assert.deepEqual(read.results,{});assert.equal(read.design.joints[0].length,21);
  const scene=completeThrough(project(),1);scene.sceneFingerprint='previous-scene';
  const reloaded=normalizeProject(scene);assert.deepEqual(reloaded.results,{});assert.deepEqual(reloaded.programs,scene.programs);assert.match(reloaded.notice,/Run the tasks again/);
});

test('fingerprints ignore property insertion order and detect drive changes', () => {
  const p=project(), reordered={...p.design,base:{driveType:'omni',profile:'standard',mobile:true,yaw:p.design.base.yaw,z:p.design.base.z,y:0,x:p.design.base.x,supportId:p.design.base.supportId}};
  assert.equal(designFingerprint(p.design),designFingerprint(reordered));reordered.base.driveType='wheels';assert.notEqual(designFingerprint(p.design),designFingerprint(reordered));
});

test('base selection and placement are separate required steps', () => {
  const p=project();p.basePlaced=false;assert.equal(normalizeProject(p).stage,'base');
  p.baseChosen=false;p.basePlaced=true;const read=normalizeProject(p);assert.equal(read.stage,'base');assert.equal(read.basePlaced,false);
  delete p.basePlaced;assert.throws(()=>normalizeProject(p),/starting position/);
});

test('running resumes as editable; saved success advances exactly one subtask', () => {
  const p=project();p.stage='test';assert.equal(normalizeProject(p).stage,'program');
  completeThrough(p,2);p.activeTask=2;
  const read=normalizeProject(p);assert.equal(read.stage,'program');assert.equal(read.activeTask,3);assert.match(read.notice,/next job/);
  p.stage='program';assert.equal(normalizeProject(p).activeTask,2);
});

test('water state persists between plants and all seven saved successes restore completion', () => {
  const p=completeThrough(project(),6);p.stage='test';p.activeTask=6;
  const read=normalizeProject(p);assert.equal(read.stage,'complete');assert.equal(read.activeTask,6);assert.equal(Object.keys(read.results).length,7);
  for(const id of ['water1','water2']) assert.deepEqual(read.results[id].objectState,p.results[id].objectState);
});

test('missing, non-finite, impossible and under-watered saved results are invalidated', () => {
  for(const alter of [r=>delete r.objectState.water,r=>r.objectState.water.volume=NaN,r=>r.objectState.water.volume=2,r=>r.objectState.water.capacity=2,r=>r.objectState.water.delivered=0,r=>r.objectState.water.spilled=-1]){
    const p=completeThrough(project(),6);p.stage='complete';p.activeTask=6;alter(p.results.water1);
    const read=normalizeProject(p);assert.equal(read.results.water1,undefined);assert.equal(read.results.water2,undefined);assert.equal(read.activeTask,5);assert.equal(read.stage,'program');assert.deepEqual(read.programs,p.programs);
  }
});

test('contradictory object poses and invalid quaternions cannot survive resume', () => {
  const p=completeThrough(project(),1);p.results[ids[0]].objectState=clone(p.results[ids[0]].objectState);p.results[ids[0]].objectState.pose.position[0]+=1;assert.deepEqual(normalizeProject(p).results,{});
  const q=completeThrough(project(),1);q.results[ids[0]].objectPose.quaternion=[0,0,0,0];assert.deepEqual(normalizeProject(q).results,{});
});

test('step indices, task programs and durations are strictly validated', () => {
  const p=project();p.activeTask=7;assert.throws(()=>normalizeProject(p),/Current task/);p.activeTask=0;p.introIndex=.5;assert.throws(()=>normalizeProject(p),/whole numbers/);
  p.introIndex=0;delete p.programs[ids[0]];assert.throws(()=>normalizeProject(p),/list/);
  p.programs[ids[0]]=[makeMove(pose(p))];p.programs[ids[0]][0].duration=Infinity;assert.throws(()=>normalizeProject(p),/duration/);
});

test('empty programs cannot run; makeMove returns independent copies', () => {
  const p=project();assert.equal(validateMoves(p.design,[]).valid,false);
  const original=pose(p),m=makeMove(original);original.angles[0]=10;original.base.x+=50;
  assert.deepEqual(m.angles,[0]);assert.equal(m.base.x,p.design.base.x);assert.equal(validateMoves(createProject().design,[]).valid,false);
});
