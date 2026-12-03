import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.js';
import {initHomePhysics,createHomeRun} from '../dist/home/engine.js';
import {createTeachingPreview} from '../dist/home/teaching-preview.js';
import {createInspectionCamera} from '../dist/home/inspection-camera.js';
import {createTCPGuide,gripperTCP} from '../dist/home/tcp-guide.js';
import {gripperMesh} from '../dist/studio/gripper.js';
import {HOME_TASKS,HOME_COLLIDERS} from '../dist/home/world-data.js';
import {openDoorState} from '../dist/home/task-sequence.js';
import {gripperExample} from './gripper-programs.mjs';

await initHomePhysics();
const f=gripperExample(),design=structuredClone(f.robot.design),start={...f.robot.pose([0,130,150,0,0,0,70]),grip:'open'};
const entries=[[0,130,180,0,0,0,70],[0,130,320,0,180,0,70],[110,130,320,0,180,0,70]].map(v=>({...f.robot.pose(v),grip:'open',duration:4}));
const original=[...entries,...structuredClone(f.programs.parcel)];
design.joints[2].length+=design.joints[3].length+design.joints[4].length;design.joints.splice(3);start.angles=start.angles.slice(0,3);
design.base=structuredClone(start.base);design.joints.forEach((j,i)=>j.angle=start.angles[i]);original.forEach(m=>m.angles=m.angles.slice(0,3));
const open=original.findLastIndex(m=>m.name==='Open gripper');
const args={design,handMesh:gripperMesh(),task:HOME_TASKS[3],startPose:start,completedObjects:{door:openDoorState()}};
for(const [x,lands]of [[325,true],[260,false]]){
 const moves=structuredClone(original.slice(0,open+1)),pose=f.robot.pose([x,122,186,0,-90,0,110]);pose.angles=pose.angles.slice(0,3);
 Object.assign(moves[open-1],pose);Object.assign(moves[open],pose);
 const teaching=createTeachingPreview(args),before=teaching.sync(moves.slice(0,-1));assert(!before.fault,before.message);
 const released=teaching.attempt(moves.at(-1));assert(released.valid);assert(released.releaseFrames.length>120);
 assert(released.releaseFrames[0].position[1]-released.releaseFrames.at(-1).position[1]>30,'gravity lowers the released package');
 assert(!teaching.status.grasped);assert(!teaching.status.fault);
 assert.equal(/landed on the destination/.test(teaching.status.message),lands);
 const reopened=createTeachingPreview(args);assert.deepEqual(reopened.sync(moves).objectPose,teaching.status.objectPose,'saved release reconstructs the same fall');reopened.dispose();
 const run=createHomeRun({...args,moves});let frame=0;while(run.result.status==='running'&&frame<20000)run.step([.011,1/60,.028][frame++%3]);
 assert.equal(run.result.status,lands?'success':'failed',run.result.message);assert.equal(run.result.drops,0,'ordinary gravity release is not an immediate failure');
 if(lands){assert(Math.abs(run.objectPose.position[1]-82)<.3);assert(Math.hypot(...run.objectPose.position.map((v,i)=>v-teaching.status.objectPose.position[i]))<.1);}
 else {assert(run.objectPose.position[1]<13,'missed package lands on the floor');assert.match(run.result.message,/did not land on its destination/);}
 run.dispose();teaching.dispose();
}
console.log('PASS release 40 cm above shelf, visible fall frames, landing, missed shelf, save/reopen and variable-frame replay.');

const camera=new THREE.PerspectiveCamera(50,1.4,.1,6000),controls={target:new THREE.Vector3(),update(){camera.lookAt(this.target);camera.updateMatrixWorld();}};
const inspection=createInspectionCamera(camera,controls),points=[[0,0,0],[40,180,0],[160,60,30],[200,60,-30]];
inspection.focus(points,{x:0,z:0},{behind:false});for(const point of points){const screen=new THREE.Vector3(...point).project(camera);assert(Math.abs(screen.x)<.95&&Math.abs(screen.y)<.95,'robot fits inside viewport');}
const offset=camera.position.clone().sub(controls.target),rotation=camera.quaternion.clone();inspection.follow({x:35,z:-12});assert(camera.position.clone().sub(controls.target).distanceTo(offset)<1e-8);assert(camera.quaternion.angleTo(rotation)<1e-8);
inspection.disable();const fixed=camera.position.clone();inspection.follow({x:70,z:0});assert(camera.position.equals(fixed));
inspection.focus(points,{x:70,z:0},{behind:false,top:true});assert(camera.position.y>controls.target.y+200);
console.log('PASS camera framing, design preview follow preserves angle/zoom, disabled view and overhead framing.');

const guide=createTCPGuide(HOME_COLLIDERS),pose={position:[360,135,214],quaternion:[-Math.SQRT1_2,0,0,Math.SQRT1_2]};
const tcp=gripperTCP(pose);assert(Math.abs(tcp.z-180)<1e-8);
const shelf=guide.update(pose);assert.equal(shelf.surface,'parcel shelf top');assert(Math.abs(shelf.point[1]-70)<.1);assert(Math.abs(shelf.height-65)<.1);
const floor=guide.update({position:[0,100,100],quaternion:[0,0,0,1]});assert.match(floor.surface,/floor/);assert.equal(floor.point[0],0);assert(Math.abs(floor.point[2]-100)<.1);
assert.equal(guide.update({position:[1500,100,1500],quaternion:[0,0,0,1]}).surface,null);
guide.dispose();console.log('PASS rotated TCP projection hits shelf/floor at the correct horizontal position and detects outside floor.');
