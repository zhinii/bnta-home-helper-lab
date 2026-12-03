import assert from 'node:assert/strict';
import {Group} from './dist/vendor/three.module.js';
import {createExplorationDoor,explorationDoorPose} from './dist/home/exploration-door.js';
import {HOME_COLLIDERS,HOME_TASKS,frontDoorPose} from './dist/home/world-data.js';
import {walkStep} from './dist/home/walk-camera.js';
import {syncTaskObjects} from './dist/home/renderer.js';
import {taskColliders,taskObjectState,validateHomeMotion} from './dist/home/engine.js';
import {createHome} from './dist/home/world.js';
const object=new Group(),door=createExplorationDoor({object}),open=frontDoorPose();
const assertOpen=()=>{assert.deepEqual(object.position.toArray(),open.position);assert.deepEqual(object.quaternion.toArray(),open.quaternion);};
const stale={door:{pose:explorationDoorPose(0),objectPose:explorationDoorPose(0)}};
assertOpen();
for(const stage of ['intro','explore','base','arm','tool','program','test','complete']){
 object.position.set(100,101,400);object.quaternion.set(0,0,0,1);
 syncTaskObjects({door:object},HOME_TASKS,stale,{activeTask:3,complete:stage==='complete'});assertOpen();
 door.sync(stage);door.reset();assertOpen();assert(!door.toggle());door.step(10);assertOpen();
 assert.equal(door.angle,-95);assert.equal(door.enabled,false);assert.equal(door.moving,false);
}
const scene=createHome();assert.deepEqual(scene.objects.door.position.toArray(),open.position);assert.deepEqual(scene.objects.door.quaternion.toArray(),open.quaternion);scene.dispose();
const obstacles=[...HOME_COLLIDERS,{name:'front door',center:open.position,quaternion:open.quaternion,size:[110,200,4]}];
const inside={x:100,z:330},outside=walkStep(inside,0,190,obstacles);assert(outside.z>510);assert(walkStep(outside,0,-190,obstacles).z<335);
const model={base:{mobile:true,profile:'standard',driveType:'omni'},joints:[{axis:'y',length:20,min:-180,max:180}]};
const from={base:{...model.base,x:100,y:0,z:340,yaw:0},angles:[0]},to={base:{...from.base,z:470},angles:[0]};
for(const results of [{},stale]){
 const colliders=taskColliders('parcel',results);assert(validateHomeMotion(model,from,to,{colliders}).valid,'Doorway stays clear without any door program or completion record');
 const leaf=colliders.find(c=>c.name==='front door');assert(leaf,'The open leaf remains a solid obstacle');assert.deepEqual(leaf.center,open.position);
 assert.deepEqual(taskObjectState(HOME_TASKS[2],results).pose,open);
}
console.log('PASS fixed-open scene, reset/reopen/stage changes, stale closed results, walking and robot replay clearance.');
