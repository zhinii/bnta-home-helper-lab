import assert from 'node:assert/strict';
import {initHandCAD,buildHand} from './dist/studio/hand-cad.js';
import {DoorSimulation,initHomePhysics,validateHomeMotion,taskColliders} from './dist/home/engine.js';
import {HOME_TASKS,HOME_COLLIDERS} from './dist/home/world-data.js';
await Promise.all([initHandCAD(),initHomePhysics()]);
const hand=buildHand([{id:'pusher',type:'box',operation:'add',size:[14,30,6],position:[0,23,3],rotation:[0,0,0]}]);
const task=HOME_TASKS.find(t=>t.id==='door');
function run(push){const sim=new DoorSimulation({scenario:task.scenario,colliders:HOME_COLLIDERS,handMesh:hand,onEvent:e=>{if(process.env.TRACE)console.log(e)}});
let current=[125,90,350];sim.setHandPose({position:current,quaternion:[0,0,0,1]},true);
// Push from inside then follow the free edge around its hinge with a rigid plate.
const path=push?[[125,90,397],...Array.from({length:14},(_,i)=>{const a=(i+1)*5*Math.PI/180;return [45+80*Math.cos(a),90,400+80*Math.sin(a)-3];}),[115,90,480],[115,90,520]]:[current];
for(const next of path){for(let i=1;i<=240;i++){const p=current.map((v,k)=>v+(next[k]-v)*i/240);sim.setHandPose({position:p,quaternion:[0,0,0,1]});sim.step(1/120);}current=next;if(process.env.TRACE)console.log(next,sim.metrics.doorAngle,sim.objectPose.position);}
for(let i=0;i<600;i++)sim.step(1/120);const r={...sim.metrics,pose:sim.objectPose};sim.dispose();return r;}
const idle=run(false);assert.equal(idle.success,false);assert(Math.abs(idle.doorAngle)<1,'Door cannot open itself');
const pushed=run(true);assert(pushed.success,'A genuine tool push must open and release the hinge');assert.equal(pushed.collisions,0);
const design={base:{mobile:true,profile:'standard',driveType:'omni'},joints:[{axis:'y',length:20,min:-180,max:180}]};
const from={base:{...design.base,x:100,y:0,z:340,yaw:0},angles:[0]},to={base:{...from.base,z:470},angles:[0]};
assert.equal(validateHomeMotion(design,from,to,{colliders:taskColliders('parcel')}).valid,true,'Fixed-open door permits a recorded route without a door result');
const opened={door:{pose:pushed.pose}};
assert.equal(validateHomeMotion(design,from,to,{colliders:taskColliders('parcel',opened)}).valid,true,'Open door preserves passage');
console.log('PASS: standalone hinge physics and fixed-open lesson passage without a door result.');
