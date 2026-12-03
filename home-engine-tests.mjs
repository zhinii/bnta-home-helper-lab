import assert from 'node:assert/strict';
import {initHomePhysics, createHomeRun, validateHomeMotion, validateHomePose, BasketSimulation} from './dist/home/engine.js';
import {HOME_START, HOME_TASKS, HOME_COLLIDERS, FLOOR_REGIONS} from './dist/home/world-data.js';
await initHomePhysics();

function boxMesh(size, center = [0, 0, 0]) {
  const positions = [], indices = [];
  for (const s of [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]]) positions.push(...s.map((v, i) => center[i] + v * size[i] / 2));
  for (const tri of [[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[3,7,6],[3,6,2],[0,4,7],[0,7,3],[1,2,6],[1,6,5]]) indices.push(...tri);
  return {positions: new Float32Array(positions), indices: new Uint32Array(indices)};
}
const design = {base:{...HOME_START},joints:[{id:'j1',name:'Arm',axis:'x',length:80,width:10,angle:90,min:-180,max:180}],parts:[]};
const pose = {base:{...HOME_START},angles:[90]};
const at = (x,z,yaw=0) => ({base:{...HOME_START,x,z,yaw},angles:[90]});
assert(validateHomePose(design, pose).valid, 'The starting position must be clear.');
assert(validateHomeMotion(design, pose, at(0,760)).valid, 'Hallway, path and greenhouse door must form a traversable continuous route.');
assert(validateHomeMotion(design, at(0,-185), at(-180,-185)).valid, 'A compact rover must pass through the kitchen doorway.');
assert(!validateHomeMotion(design, at(0,0), at(-180,0)).valid, 'Travel must not pass through a hallway wall.');
assert(!validateHomePose(design, at(90,490)).valid, 'The full base footprint must fit on the path.');
assert(!validateHomeMotion(design, at(-180,300), at(0,490)).valid, 'A route cannot cut across the missing outdoor corner.');
assert(!validateHomePose(design, {...pose, angles:[300]}).valid, 'Out-of-range angles must not be silently clamped.');
assert(!validateHomePose(design, {...pose, base:{...pose.base,x:NaN}}).valid);
assert(!validateHomePose(design, {...pose, angles:[90,0]}).valid, 'Changed joint counts require recapture.');
console.log('PASS: whole-footprint clearance, connected doorways, wall/path rejection and pose validation.');

// Regular wheels must obey their drive constraint even when moves are imported
// or were originally recorded for an omni base. Check both headings and reverse.
const wheels = {...design,base:{...design.base,driveType:'wheels'}};
const clear = {colliders:[],floorRegions:[{minX:-1000,maxX:1000,minZ:-1000,maxZ:1000}]};
assert(validateHomeMotion(wheels,at(0,0),at(0,-100),clear).valid);
assert(validateHomeMotion(wheels,at(0,0),at(0,100),clear).valid);
assert(validateHomeMotion(wheels,at(0,0,90),at(-100,0,90),clear).valid);
assert(validateHomeMotion(wheels,at(0,0,90),at(100,0,90),clear).valid);
assert(validateHomeMotion(wheels,at(0,0),at(0,0,90),clear).valid);
assert(!validateHomeMotion(wheels,at(0,0),at(100,0),clear).valid);
assert(!validateHomeMotion(wheels,at(0,0,90),at(0,100,90),clear).valid);
assert(!validateHomeMotion(wheels,at(0,0),at(0,-100,90),clear).valid);
assert(!validateHomeMotion(wheels,at(0,0),{...at(100,0),base:{...at(100,0).base,driveType:'omni'}},clear).valid);
assert(validateHomeMotion({...design,base:{...design.base,driveType:'omni'}},at(0,0),at(100,-100,90),clear).valid);
console.log('PASS: regular wheels drive and reverse along their heading, turn separately and cannot acquire omni motion through saved poses.');

const hand = boxMesh([8,16,4], [0,15,2]);
const make = moves => createHomeRun({design,handMesh:hand,task:HOME_TASKS[0],startPose:pose,moves});
const noArm = createHomeRun({design:{...design,joints:[]},handMesh:hand,task:'cup',moves:[{base:{...HOME_START},angles:[],duration:1}]});
assert.equal(noArm.result.status,'failed'); assert.match(noArm.result.message,/at least one arm link/); noArm.dispose();
const importedSlide = createHomeRun({design:wheels,handMesh:hand,task:'cup',startPose:pose,moves:[{...at(-20,300),base:{...at(-20,300).base,driveType:'omni'},duration:1}]});
assert.equal(importedSlide.result.status,'failed'); assert.match(importedSlide.result.message,/Regular wheels cannot slide/); importedSlide.dispose();
const empty = make([]);
assert.equal(empty.result.status,'failed'); assert.match(empty.result.message,/Record a move/); empty.dispose();
const blocked = make([{...at(-180,0),duration:1}]);
assert.equal(blocked.result.status,'failed'); assert.match(blocked.result.message,/Move 1:/); blocked.dispose();
const noop = make([{...pose,duration:.1}]);
assert.equal(noop.result.status,'running');
noop.step(.1); const pausedAt = noop.pose;
noop.pause(); noop.step(.25); assert.deepEqual(noop.pose,pausedAt); assert.equal(noop.result.status,'paused');
noop.resume(); for(let i=0;i<300;i++) noop.step(1/120);
assert.equal(noop.result.status,'failed'); assert.equal(noop.result.taskSuccess,false);
assert.equal(noop.result.engaged,false); assert.match(noop.result.message,/did not touch/);
const noOpEnd = {pose:noop.pose,objectPose:noop.objectPose,result:noop.result};
noop.dispose();
assert.deepEqual(noop.pose,noOpEnd.pose); assert.deepEqual(noop.objectPose,noOpEnd.objectPose);
assert.deepEqual(noop.result,noOpEnd.result,'A disposed completed test must retain its final result and poses for saving.');
const invalidHand = createHomeRun({design,handMesh:{...hand,valid:false},task:'cup',startPose:pose,moves:[{...pose,duration:1}]});
assert.equal(invalidHand.result.status,'failed'); invalidHand.dispose();
console.log('PASS: empty/no-op/blocked/disconnected runs cannot succeed; pause preserves the pose.');

const floor = {name:'floor house',center:[0,-2,0],size:[400,4,400]};
const basketTask = HOME_TASKS.find(t=>t.id==='basket');
const basketScenario = {...basketTask.scenario,source:[0,22.5,0],target:[0,25,0]};
const basket = new BasketSimulation({scenario:basketScenario,colliders:[floor]});
assert(basket.objectPose.quaternion[2]>.7,'Basket begins on its side.');
const contains = point => [...basket.objectHandles].some(h=>basket.world.getCollider(h).containsPoint({x:point[0]*.01,y:point[1]*.01,z:point[2]*.01}));
assert(!contains([0,22.5,0]),'Basket interior remains hollow.');
assert(!contains([-16,45,0]),'Upper end-wall handle remains physically open.');
assert(contains([-22,45,0]),'The material alongside the handle has a collider.');
for(let i=0;i<360;i++)basket.step(1/120);
assert(!basket.metrics.success&&!basket.metrics.engaged&&basket.metrics.tilted,'A settling fallen basket is not a completed task.');
basket.dispose();

// Guard check: even an already-upright basket cannot pass without tool contact.
const untouched = new BasketSimulation({scenario:{...basketScenario,source:[0,25,0],sourceQuaternion:[0,0,0,1]},colliders:[floor]});
for(let i=0;i<360;i++)untouched.step(1/120);
assert(!untouched.metrics.tilted&&untouched.metrics.destinationSupported);
assert(!untouched.metrics.success&&!untouched.metrics.engaged);
untouched.dispose();

// Actual contact which merely slides the side-lying basket is not righting it.
const pushing = new BasketSimulation({scenario:basketScenario,colliders:[floor],handMesh:boxMesh([4,10,30])});
pushing.setHandPose({position:[-40,29,0],quaternion:[0,0,0,1]},true);
for(let i=0;i<120;i++)pushing.step(1/120);
for(let i=0;i<480;i++){pushing.setHandPose({position:[-40+40*i/479,29,0],quaternion:[0,0,0,1]});pushing.step(1/120);}
for(let i=0;i<120;i++)pushing.step(1/120);
assert(pushing.metrics.engaged&&pushing.metrics.tilted&&!pushing.metrics.success);
assert(pushing.objectPose.position[0]>5,'The failed righting case must involve real physical movement.');
pushing.dispose();
console.log('PASS: basket source orientation, hollow handles, contact requirement and false-success rejection.');

// Positive contact test: one connected static L-hook enters the upper handle,
// lifts, rights the empty basket, rolls to fit through the opening, and withdraws.
// This tests basket/tool geometry, not arm inverse kinematics. No attachment,
// object transform, engagement flag or success flag is injected.
const hookPieces = [boxMesh([3,20,6],[0,3,0]),boxMesh([11,3,6],[4,-8,0])];
const hook = {positions:new Float32Array([...hookPieces[0].positions,...hookPieces[1].positions]),indices:new Uint32Array([...hookPieces[0].indices,...hookPieces[1].indices].map((v,i)=>i<hookPieces[0].indices.length?v:v+hookPieces[0].positions.length/3))};
const righting = new BasketSimulation({scenario:basketScenario,colliders:[floor],handMesh:hook});
const rotation = (x,z) => [Math.sin(x/2)*Math.cos(z/2),-Math.sin(x/2)*Math.sin(z/2),Math.cos(x/2)*Math.sin(z/2),Math.cos(x/2)*Math.cos(z/2)];
function moveHook(from,to,rotationFrom,rotationTo) {
  for(let i=1;i<=480;i++) {
    const f=i/480;
    righting.setHandPose({position:from.map((v,k)=>v+(to[k]-v)*f),quaternion:rotation(rotationFrom[0]+(rotationTo[0]-rotationFrom[0])*f,rotationFrom[1]+(rotationTo[1]-rotationFrom[1])*f)});
    righting.step(1/120);
  }
}
const a=[0,0],b=[0,-Math.PI/2],c=[Math.PI/2,-Math.PI/2];
righting.setHandPose({position:[-16,60,0],quaternion:rotation(...a)},true);
moveHook([-16,60,0],[-16,45,0],a,a);
moveHook([-16,45,0],[-16,90,0],a,a);
moveHook([-16,90,0],[-16,90,0],a,b);
moveHook([-16,90,0],[22.5,41,0],b,b);
moveHook([22.5,41,0],[35,40,4],b,b);
moveHook([35,40,4],[35,40,4],b,c);
moveHook([35,40,4],[90,40,4],c,c);
for(let i=0;i<360;i++)righting.step(1/120);
assert(righting.metrics.engaged&&righting.metrics.success);
assert(!righting.metrics.touchingHand&&!righting.metrics.touchingRobot&&!righting.metrics.tilted);
assert(righting.metrics.destinationSupported&&righting.metrics.collisions===0);
righting.dispose();
console.log('PASS: fixed-hook contact physically rights, supports and releases the basket near its starting place.');

// A placed object is an obstacle in later tasks, rather than disappearing.
const prior = {cup:{position:[0,15,450],quaternion:[0,0,0,1]}};
const subsequent = createHomeRun({design,handMesh:hand,task:'plant',startPose:pose,moves:[{...at(0,600),duration:1}],completedObjects:prior});
assert.equal(subsequent.result.status,'failed'); assert.match(subsequent.result.message,/Placed cup/);
subsequent.dispose();
console.log('PASS: completed-task objects remain collision obstacles in subsequent programs.');
