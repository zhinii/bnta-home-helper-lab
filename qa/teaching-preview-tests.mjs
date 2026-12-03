import assert from 'node:assert/strict';
import {TaskSimulation} from '../dist/studio/simulation.js';
import {initHomePhysics,createHomeRun} from '../dist/home/engine.js';
import {gripperMesh,gripCandidate} from '../dist/studio/gripper.js';
import {createTeachingPreview} from '../dist/home/teaching-preview.js';
import {gripperExample} from './gripper-programs.mjs';
import {HOME_TASKS,HOME_COLLIDERS} from '../dist/home/world-data.js';
import {openDoorState} from '../dist/home/task-sequence.js';

await initHomePhysics();const mesh=gripperMesh();
const floor={name:'floor test',center:[0,-2,0],size:[1000,4,1000]},q=[-Math.SQRT1_2,0,0,Math.SQRT1_2];
for(const id of ['parcel','plant','bin']){
 const task=HOME_TASKS.find(t=>t.id===id),height=task.scenario.objectDimensions[1]/2;
 const sc={...task.scenario,source:[0,height,0],sourceQuaternion:[0,0,0,1],sourceSurfaceY:0,sourceSupportNames:['floor test'],destinationSupportNames:['floor test']};
 const sim=new TaskSimulation({scenario:sc,colliders:[floor],handMesh:mesh});
 const offset=id==='bin'?4:6,hand={position:[offset,height,34],quaternion:q};
 sim.setHandPose(hand,true);const grip=sim.setGripperState('closed');assert(grip.valid,`${id}: ${grip.message}`);assert(grip.assisted);
 for(let n=0;n<240;n++){sim.setHandPose({position:[offset,height+Math.min(1,n/120)*40,34],quaternion:q});sim.step(1/120);}
 assert(sim.metrics.grasped&&sim.objectPose.position[1]>height+35,id+' lifts with an off-centre grip');
 sim.setGripperState('open');assert(!sim.metrics.grasped);sim.dispose();
 const probe=new TaskSimulation({scenario:sc,colliders:[floor],handMesh:mesh});
 for(const position of [[20,height,34],[0,height+60,34],[0,height,100]])assert(!gripCandidate({position,quaternion:q},probe.objectPose,probe.objectPoints).valid,'distant or one-sided grip must fail');
 probe.dispose();
}
console.log('PASS forgiving off-centre pickup for all three objects; distant grips rejected and opening releases.');

const f=gripperExample(),task=HOME_TASKS[0],completedObjects={door:openDoorState()},args={design:f.robot.design,handMesh:mesh,task,startPose:f.start,completedObjects};
const teaching=createTeachingPreview(args),points=f.programs.bin;
assert(!teaching.sync([]).grasped);
const before=teaching.pose,objectBefore=teaching.status.objectPose;
assert(!teaching.attempt({...before,grip:'closed',duration:.45}).valid,'closing remotely is rejected before recording');
assert.deepEqual(teaching.pose,before);assert.deepEqual(teaching.status.objectPose,objectBefore);
for(let i=0;i<4;i++){assert(teaching.attempt(points[i]).valid,`point ${i}`);teaching.sync(points.slice(0,i+1));}
assert(teaching.status.grasped);assert(teaching.status.objectPose.position[1]>60);assert.match(teaching.status.message,/Holding/);
const held=teaching.status.objectPose,heldPose=teaching.pose;
const blocked={...structuredClone(points[3]),base:{...points[3].base,x:-480},duration:3};
assert(!teaching.attempt(blocked).valid,'base obstacle is blocked during teaching');
assert.deepEqual(teaching.pose,heldPose);assert(Math.hypot(...teaching.status.objectPose.position.map((v,i)=>v-held.position[i]))<.1,'rollback retains the held object');
teaching.sync(points.slice(0,3));assert(teaching.status.grasped,'undo reconstructs pickup without dropping the object');
assert(!teaching.sync(points.slice(0,2)).grasped,'undo before Close removes the attachment');
const result=teaching.sync(points);assert(!result.fault,result.message);assert(!result.grasped);assert.equal(teaching.pose.grip,'open');
const run=createHomeRun({...args,moves:points});while(run.result.status==='running')run.step(1/120);assert.equal(run.result.status,'success',run.result.message);
assert(Math.hypot(...result.objectPose.position.map((v,i)=>v-run.objectPose.position[i]))<1,'teaching and execution place the object at the same location');
run.dispose();teaching.dispose();
console.log('PASS live grip/lift/release, failed-command rollback, undo/review reconstruction and matching replay.');

// Arm contact must also be blocked, even when the chassis remains still.
const t2=createTeachingPreview(args);
let blockedArm=null;
for(const angle of [-180,-120,-60,0,180]){const p=structuredClone(f.start);p.angles[0]=angle;p.duration=1;const r=t2.attempt(p);if(!r.valid){blockedArm=p;assert.match(r.message,/touch|collid|floor|ground|obstacle/i);break;}t2.sync([]);}
assert(blockedArm,'at least one floor/self-colliding arm motion is rejected');
assert(t2.sync([blockedArm]).fault,'an older saved collision is reported');
const correction=structuredClone(f.start);correction.base.x+=2;correction.duration=.2;
const repaired=t2.attempt(correction);assert(repaired.valid,repaired.message);assert.equal(repaired.repairedIndex,0,'joint/base controls can correct a saved fault without Undo');
assert(!t2.sync([correction]).fault);
const continuation=structuredClone(correction);continuation.base.x+=2;
assert(t2.attempt(continuation).valid,'recording continues immediately after correction');

const execution=createHomeRun({...args,moves:[blockedArm]});while(execution.result.status==='running')execution.step(1/120);assert.equal(execution.result.status,'failed');execution.dispose();t2.dispose();
console.log('PASS teaching and execution both reject an arm collision with a stationary base.');

// The carried bin hits this beam while the gripper and robot remain clear.
const obstacle={name:'test overhead beam',center:[-110,93,250],size:[20,4,5]},colliders=[...HOME_COLLIDERS,obstacle];
const carry=createTeachingPreview({...args,colliders});
assert(!carry.sync(points.slice(0,4)).fault);
const heldBefore=carry.status.objectPose,travel=structuredClone(points[3]);travel.base.z-=100;
const collision=carry.attempt(travel);assert(!collision.valid);assert.match(collision.message,/carried object touched test overhead beam/);
assert(carry.status.grasped);assert.deepEqual(carry.status.objectPose,heldBefore);
const retreat=structuredClone(points[3]);retreat.angles[0]-=1;const recovered=carry.attempt(retreat);assert(recovered.valid,recovered.message);assert(carry.status.grasped,'a different joint moves immediately after a blocked carrying move');
const replay=createHomeRun({...args,colliders,moves:[...points.slice(0,4),travel]});
let frame=0;while(replay.result.status==='running')replay.step([1/60,1/144,.021][frame++%3]);
assert.equal(replay.result.status,'failed');assert.match(replay.result.message,/carried object touched test overhead beam/);
carry.dispose();replay.dispose();
console.log('PASS carried-object collision is rejected during teaching and variable-frame-rate replay.');

// Brief contact at a wall must not poison the next movement. Pushing into it still fails.
const touchScenario={...HOME_TASKS[3].scenario,contactTolerance:.2,source:[-100,12,0]};
const touch=new TaskSimulation({scenario:touchScenario,colliders:[floor,{name:'test wall',center:[28,100,0],size:[4,100,80]}],handMesh:mesh});
touch.setHandPose({position:[0,60,0],quaternion:[0,0,0,1]},true);
for(let i=0;i<4;i++)touch.step(1/120);
assert.equal(touch.metrics.collisions,0,'touching the wall is recoverable');
touch.setHandPose({position:[.1,60,0],quaternion:[0,0,0,1]});touch.step(1/120);
assert.equal(touch.metrics.collisions,0,'one millimetre numerical contact is tolerated');
touch.setHandPose({position:[-5,60,0],quaternion:[0,0,0,1]});touch.step(1/120);
assert.equal(touch.metrics.collisions,0,'move away without an undo or reset');
touch.setHandPose({position:[1,60,0],quaternion:[0,0,0,1]});for(let i=0;i<4;i++)touch.step(1/120);
assert(touch.metrics.collisions>0,'pushing through a wall remains blocked');touch.dispose();
console.log('PASS wall touch recovery, deeper collision blocking, immediate joint correction and saved-fault repair without Undo.');
