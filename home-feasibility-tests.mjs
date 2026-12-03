// Isolated contact feasibility: these command one unchanged static hand in world
// space. They do not claim an arm IK solution or a complete room-to-room program.
import assert from 'node:assert/strict';
import {initHandCAD,buildHand} from './dist/studio/hand-cad.js';
import {initPhysics,TaskSimulation} from './dist/studio/simulation.js';
import {BasketSimulation} from './dist/home/engine.js';
import {HOME_COLLIDERS,HOME_TASKS} from './dist/home/world-data.js';
import {Quaternion,Vector3} from './dist/vendor/three.module.js';

await Promise.all([initHandCAD(),initPhysics()]);
const box=(id,position,size)=>({id,type:'box',operation:'add',position,size,rotation:[0,0,0]});
const workingParts=[
  box('left-fork',[-16.7,0,7],[2,4,26]),
  box('right-fork',[16.7,0,7],[2,4,26]),
  box('bridge',[0,0,20],[35.4,4,4]),
  box('handle-support-front',[16.15,-2,2.5],[3.1,5,1]),
  box('handle-support-back',[16.15,-2,-2.5],[3.1,5,1]),
  box('handle-stop',[16.7,1.5,-4],[2,2,1]),
  box('basket-post',[-3,12,-25],[20,3,6]),
  box('basket-toe',[8,16,-25],[3,11,6]),
  box('basket-backbone',[-12,12,-2.5],[4,3,45]),
  box('basket-bridge',[-12,6,20],[4,12,4]),
  box('bridge-riser',[0,10,20],[5,20,4]),
  box('mount-neck',[0,17.5,27],[8,4,26]),
];
// CAD print coordinates: a rigid rotation puts the fork below its mounting
// plate in use, allowing the arm connection to remain above the sink rim.
export const universalParts=workingParts.map(p=>({...p,position:[-p.position[0],50-p.position[2],22-p.position[1]],size:[p.size[0],p.size[2],p.size[1]]}));
const cad=buildHand(universalParts,{strict:true});
const positions=new Float32Array(cad.positions.length);
for(let i=0;i<positions.length;i+=3)positions.set([-cad.positions[i],22-cad.positions[i+2],50-cad.positions[i+1]],i);
const hand={...cad,positions};
assert(hand.valid&&hand.components===1,'The shared tool must be one connected static CAD solid.');
const identity=[0,0,0,1];
function run(id,initial,steps) {
 const task=HOME_TASKS.find(t=>t.id===id),events=[];
 const Simulation=id==='basket'?BasketSimulation:TaskSimulation;
 const sim=new Simulation({scenario:task.scenario,colliders:HOME_COLLIDERS,handMesh:hand,onEvent:e=>events.push(e)});
 let p=initial,maxHeight=task.source[1],carried=false;
 sim.setHandPose({position:p,quaternion:identity},true);
 for(const [next,seconds=4] of steps){
  for(let i=1;i<=Math.ceil(seconds*120);i++){
   const f=i/Math.ceil(seconds*120);
   sim.setHandPose({position:p.map((v,k)=>v+(next[k]-v)*f),quaternion:identity});sim.step(1/120);
   maxHeight=Math.max(maxHeight,sim.objectPose.position[1]);
   carried ||= sim.metrics.touchingHand&&Math.hypot(sim.objectPose.position[0]-task.source[0],sim.objectPose.position[2]-task.source[2])>25;
  }
  p=next;
  if(process.env.TRACE)console.log(id,p,sim.objectPose,sim.metrics);
 }
 for(let i=0;i<360;i++)sim.step(1/120);
 const result={id,metrics:sim.metrics,pose:sim.objectPose,events,maxHeight,carried};sim.dispose();return result;
}

const cup=run('cup',[-329.5,81,-100],[
 [[-329.5,81,-140],4],
 [[-329.5,105,-140],4],
 [[-304.5,105,-357],12],
 [[-304.5,86,-357],4],
 [[-304.5,86,-357],1],
 [[-304.5,86,-349],3],
 [[-304.5,110,-349],3],
]);

const plant=run('plant',[-100,25.5,800],[
 [[-100,25.5,760],4],
 [[-100,110,760],6],
 [[110,110,840],12],
 [[110,94.5,840],4],
 [[110,94.5,840],1],
 [[110,94.5,870],4],
 [[110,130,870],3],
]);

const bs=HOME_TASKS.find(t=>t.id==='basket'),be=[];
const basket=new BasketSimulation({scenario:bs.scenario,colliders:HOME_COLLIDERS,handMesh:hand,onEvent:e=>be.push(e)});
const basketBase=new Quaternion().setFromAxisAngle(new Vector3(0,0,1),-Math.PI/2),anchor=new Vector3(0,12,-25);
const rot=(x,z,y=0)=>new Quaternion().setFromAxisAngle(new Vector3(1,0,0),x).multiply(new Quaternion().setFromAxisAngle(new Vector3(0,0,1),z)).multiply(new Quaternion().setFromAxisAngle(new Vector3(0,1,0),y));
function basketPose(p,r){const q=rot(...r).multiply(basketBase);return{position:new Vector3(...p).sub(anchor.clone().applyQuaternion(q)).add(new Vector3(300,0,-130)).toArray(),quaternion:q.toArray()};}
let bp=[-16,60,0],br=[0,0,-Math.PI/2],basketMinBottom=0;basket.setHandPose(basketPose(bp,br),true);
for(const [next,nr]of[[[-16,45,0],[0,0,-Math.PI/2]],[[-16,45,0],[0,0,0]],[[-16,90,0],[0,0,0]],[[-16,90,0],[0,-Math.PI/2,0]],[[12.5,60,0],[0,-Math.PI/2,0]],[[23,56,0],[0,-Math.PI/2,0]],[[33,50,0],[0,-Math.PI/2,0]],[[43,40,4],[0,-Math.PI/2,0]]]){
 for(let i=1;i<=480;i++){const f=i/480;basket.setHandPose(basketPose(bp.map((v,k)=>v+(next[k]-v)*f),br.map((v,k)=>v+(nr[k]-v)*f)));basket.step(1/120);const op=basket.objectPose;basketMinBottom=Math.min(basketMinBottom,op.position[1]+basket._bounds(op.quaternion).min[1]);}
 bp=next;br=nr;if(process.env.TRACE)console.log('basket',JSON.stringify({point:bp,object:basket.objectPose,metrics:basket.metrics,minBottom:basketMinBottom}));
}
for(let i=0;i<360;i++)basket.step(1/120);
const basketResult={id:'basket',metrics:basket.metrics,pose:basket.objectPose,events:be};basket.dispose();
if(process.env.TRACE)console.log('Basket lowest bottom:',basketMinBottom);

for(const result of[cup,plant,basketResult]){
 const details=JSON.stringify(result),m=result.metrics;
 assert.equal(m.success,true,details);
 assert.equal(m.engaged,true,details);
 assert.equal(m.transported,true,details);
 assert.equal(m.touchingHand,false,details);
 assert.equal(m.touchingRobot,false,details);
 assert.equal(m.destinationSupported,true,details);
 assert.equal(m.collisions,0,details);
 assert.equal(m.drops,0,details);
 assert.equal(m.uprightViolation,false,details);
 assert.equal(m.tilted,false,details);
 assert(result.events.some(e=>e.type==='success'),details);
 if(result.id!=='basket'){
  assert(result.carried,'The object must travel through real contact. '+details);
  assert(result.maxHeight>HOME_TASKS.find(t=>t.id===result.id).source[1]+7,'The object must lift clear of its source. '+details);
 }
 console.log(`PASS ${result.id}: the same connected static CAD tool physically completes and releases the object among all ${HOME_COLLIDERS.length} home colliders; zero collisions or drops.`);
}
console.log('Coverage: direct hand trajectories test object/tool/environment feasibility, not a complete arm FK or room-to-room robot program.');
