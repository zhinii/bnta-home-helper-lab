import assert from 'node:assert/strict';
import {validateHomeMotion,validateHomePose,taskColliders} from './dist/home/engine.js';
import {HOME_START,HOME_TASKS,HOME_COLLIDERS} from './dist/home/world-data.js';
const design={base:{...HOME_START,driveType:'omni'},joints:[{axis:'y',length:20,min:-180,max:180}]};
const pose=(x,z,yaw=0)=>({base:{...design.base,x,z,yaw},angles:[0]});
const start=pose(0,250),options={colliders:taskColliders(HOME_TASKS[0])};
assert(validateHomeMotion(design,start,pose(20,250),options).valid);
const wheels={...design,base:{...design.base,driveType:'wheels'}};
assert(!validateHomeMotion(wheels,start,pose(20,250),options).valid);
assert(validateHomeMotion(wheels,start,pose(0,230),options).valid);
assert(validateHomeMotion(wheels,start,pose(0,250,15),options).valid);
assert(!validateHomeMotion(wheels,start,pose(0,230,15),options).valid);
assert(!validateHomePose(design,pose(-410,230),options).valid,'Sofa blocks the base');
assert(!validateHomePose(design,pose(0,690),options).valid,'Whole footprint stays on the porch');
assert(validateHomeMotion(design,pose(100,330),pose(100,470),{colliders:taskColliders('parcel')}).valid,'Fixed-open doorway permits crossing');
// Household placement stays usable without artificial tool-insertion fixtures.
assert(!HOME_COLLIDERS.some(c=>/rail|riser|tray/.test(c.name)), 'No raised pickup fixtures remain');
const shelf=HOME_COLLIDERS.find(c=>c.name==='flower shelf top');
assert.equal(shelf.center[0]-shelf.size[0]/2,-500,'Window shelf meets the inner wall face');
const rack=HOME_COLLIDERS.find(c=>c.name==='parcel shelf back'),wall=HOME_COLLIDERS.find(c=>c.name==='bathroom wall');
assert.equal(rack.center[2]-rack.size[2]/2,wall.center[2]+wall.size[2]/2,'Parcel shelving meets the hallway wall');
for(const task of HOME_TASKS.filter(t=>['plant','parcel'].includes(t.id))){
 for(const [point,names,surface] of [[task.source,task.scenario.sourceSupportNames,task.scenario.sourceSurfaceY],[task.target,task.scenario.destinationSupportNames,task.scenario.targetSurfaceY]]){
  const support=HOME_COLLIDERS.find(c=>names.includes(c.name));assert(support);
  assert.equal(support.center[1]+support.size[1]/2,surface,'Object support is a flat physical surface');
  assert.equal(point[1]-task.scenario.objectDimensions[1]/2,surface,'Object rests on the surface');
  for(const axis of[0,2])assert(Math.abs(point[axis]-support.center[axis])+task.scenario.objectDimensions[axis]/2<=support.size[axis]/2,'Object fits on its furniture');
 }
}
assert(validateHomeMotion(design,pose(110,330),pose(220,240),{colliders:HOME_COLLIDERS}).valid,'Entry circulation remains clear beside shelving');
console.log('PASS wheel constraints, doorway, household supports, wall placement and clear entry circulation.');
