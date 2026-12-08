import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.js';
import {initHomePhysics,TaskSimulation,createHomeRun} from '../dist/home/engine.js';
import {gripCandidate,gripperMesh,createGripperVisual,gripperBoxes} from '../dist/studio/gripper.js';
import {createTeachingPreview} from '../dist/home/teaching-preview.js';
import {HOME_TASKS,HOME_COLLIDERS} from '../dist/home/world-data.js';
import {gripperExample} from './gripper-programs.mjs';
import {createTCPGuide,gripperTCP} from '../dist/home/tcp-guide.js';
import {openDoorState} from '../dist/home/task-sequence.js';
await initHomePhysics();
const mesh=gripperMesh(),floor={name:'floor test',center:[0,-2,0],size:[1000,4,1000]};
function probe(id,yaw=0,extra=[]){
 const task=HOME_TASKS.find(t=>t.id===id),height=task.scenario.objectDimensions[1]/2;
 const objectQ=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),yaw);
 const handQ=objectQ.clone().multiply(new THREE.Quaternion(-Math.SQRT1_2,0,0,Math.SQRT1_2));
 const scenario={...task.scenario,contactTolerance:.2,allowGravityRelease:true,source:[0,height,0],sourceQuaternion:objectQ.toArray(),sourceSurfaceY:0,sourceSupportNames:['floor test'],destinationSupportNames:['floor test',...extra.map(c=>c.name)]};
 const sim=new TaskSimulation({scenario,colliders:[floor,...extra],handMesh:mesh});
 const handAt=local=>({position:new THREE.Vector3(...sim.objectPose.position).sub(new THREE.Vector3(...local).applyQuaternion(handQ)).toArray(),quaternion:handQ.toArray()});
 return {sim,height,handAt};
}
for(const id of ['parcel','plant','bin'])test(`${id}: fingertip and off-centre pickups lift at several approach angles`,()=>{
 for(const yaw of [0,Math.PI/4,Math.PI/2])for(const local of [[0,34,0],[0,60,0],[id==='plant'?10:6,34,0],[-(id==='plant'?10:6),34,0]]){
  const {sim,height,handAt}=probe(id,yaw),hand=handAt(local);
  try{sim.setHandPose(hand,true);const r=sim.setGripperState('closed');assert(r.valid,`${id} ${local} yaw ${yaw}: ${r.message}`);
   for(let i=1;i<=180;i++){sim.setHandPose({...hand,position:hand.position.map((v,j)=>j===1?v+Math.min(i/120,1)*40:v)});sim.step(1/120);}
   assert(sim.metrics.grasped);assert(sim.objectPose.position[1]>height+35);assert.equal(sim.metrics.collisions,0);
   sim.setGripperState('open');assert.equal(sim.metrics.grasped,false);
  }finally{sim.dispose();}
 }
});
test('misses stay misses, and a failed close never leaves a false closed state',()=>{
 for(const id of ['parcel','plant','bin']){
  const {sim,handAt}=probe(id);
  try{for(const local of [[60,34,0],[0,95,0],[0,34,60],[0,-40,0]]){
   sim.setHandPose(handAt(local),true);assert.equal(sim.setGripperState('closed').valid,false);assert.equal(sim.metrics.grasped,false);assert.equal(sim.metrics.grip,'open');assert.equal(sim.setGripperState('closed').valid,false);
  }
  sim.setHandPose(handAt([0,34,0]),true);assert(sim.setGripperState('closed').valid);assert(sim.metrics.grasped,'a corrected close immediately succeeds');
  }finally{sim.dispose();}
 }
});
test('jaws meet an off-centre object and rendered fingers match physical fingers',()=>{
 const {sim,handAt}=probe('plant'),visual=createGripperVisual();
 try{const hand=handAt([6,34,0]);sim.setHandPose(hand,true);const r=sim.setGripperState('closed');assert(r.valid);
  const centre=sim.metrics.gripperCenter,gap=sim.metrics.gripperGap;
  assert(Math.abs(centre-6)<.2);assert(gap<27,'the empty side closes onto the object too');
  visual.update('closed',gap,centre);visual.group.updateMatrixWorld(true);
  for(const b of gripperBoxes(gap,centre).slice(1)){
   const part=visual.group.children.find(c=>c.name===b.id),bounds=new THREE.Box3().setFromObject(part);
   assert(Math.abs(bounds.min.x-(b.position[0]-b.size[0]/2))<.01);assert(Math.abs(bounds.max.x-(b.position[0]+b.size[0]/2))<.01);
  }
 }finally{sim.dispose();visual.dispose();}
});
test('a destination surface still blocks a carried object striking its side or underside',()=>{
 const beam={name:'destination shelf',center:[60,66,0],size:[4,4,60]}, {sim,handAt}=probe('plant',0,[beam]);
 try{const hand=handAt([0,34,0]);sim.setHandPose(hand,true);sim.step(.1);assert(sim.setGripperState('closed').valid);
  for(let i=1;i<=240;i++){sim.setHandPose({...hand,position:[0,hand.position[1]+Math.min(i/120,1)*45,hand.position[2]]});sim.step(1/120);}
  for(let i=1;i<=240;i++){sim.setHandPose({...hand,position:[Math.min(i/200,1)*75,hand.position[1]+45,hand.position[2]]});sim.step(1/120);}
  assert(sim.metrics.collisions>0,'being a destination must not make furniture pass-through');
 }finally{sim.dispose();}
});
test('blocked commands restore the exact held state without replaying the recording',()=>{
 const f=gripperExample(),task=HOME_TASKS.find(t=>t.id==='bin'),args={design:f.robot.design,handMesh:mesh,task,startPose:f.start,completedObjects:{door:openDoorState()}};
 const p=createTeachingPreview(args),points=f.programs.bin;
 try{assert(!p.sync(points.slice(0,4)).fault);const pose=p.pose,status=p.status;
  let rebuilds=0;const original=TaskSimulation.prototype._createWorld;
  TaskSimulation.prototype._createWorld=function(){rebuilds++;return original.call(this);};
  try{const bad=structuredClone(pose);bad.base.x=1000;assert.equal(p.attempt(bad).valid,false);assert.equal(rebuilds,0);assert.deepEqual(p.pose,pose);assert.deepEqual(p.status.objectPose,status.objectPose);
   const badArm=structuredClone(pose);badArm.angles[0]=-180;assert.equal(p.attempt(badArm).valid,false);assert.equal(rebuilds,0);assert.deepEqual(p.pose,pose);assert.deepEqual(p.status.objectPose,status.objectPose);assert(p.status.grasped);
  }finally{TaskSimulation.prototype._createWorld=original;}
  const rest=p.sync(points);assert(!rest.fault,rest.message);const run=createHomeRun({...args,moves:points});try{while(run.result.status==='running')run.step(1/120);assert.equal(run.result.status,'success',run.result.message);assert(Math.hypot(...p.status.objectPose.position.map((v,i)=>v-run.objectPose.position[i]))<1);}finally{run.dispose();}
 }finally{p.dispose();}
});

test('TCP projection follows the actual centre of an off-centre grip',()=>{
 const guide=createTCPGuide(HOME_COLLIDERS),pose={position:[360,135,214],quaternion:[-Math.SQRT1_2,0,0,Math.SQRT1_2]};
 try{const result=guide.update(pose,6),tcp=gripperTCP(pose,6);assert.equal(result.surface,'parcel shelf top');assert.equal(result.point[0],366);assert(Math.abs(result.point[2]-180)<.001);assert.deepEqual(result.tcp,tcp.toArray());}finally{guide.dispose();}
});
