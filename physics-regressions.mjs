import assert from 'node:assert/strict';
import {initPhysics, TaskSimulation, translatePhysicsMessage} from './dist/studio/simulation.js';
await initPhysics();
const identity=[0,0,0,1], flat=[-Math.SQRT1_2,0,0,Math.SQRT1_2];
const wait=(sim,seconds)=>{for(let i=0;i<Math.ceil(seconds*120);i++)sim.step(1/120);};
function boxMesh(boxes){
 const positions=[],indices=[];
 for(const {center,size} of boxes){
  const offset=positions.length/3;
  for(const signs of [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]])positions.push(...signs.map((s,i)=>center[i]+s*size[i]/2));
  for(const face of [[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[3,7,6],[3,6,2],[0,4,7],[0,7,3],[1,2,6],[1,6,5]])indices.push(...face.map(i=>i+offset));
 }
 return {positions:new Float32Array(positions),indices:new Uint32Array(indices)};
}
function move(sim,from,to,seconds,quaternion=flat){
 const n=Math.ceil(seconds*120);
 for(let i=1;i<=n;i++){sim.setHandPose({position:from.map((v,k)=>v+(to[k]-v)*i/n),quaternion});sim.step(1/120);}
}
const fork=boxMesh([{center:[-14,30,2],size:[8,70,4]},{center:[14,30,2],size:[8,70,4]},{center:[0,-5,2],size:[36,10,4]}]);
const baseScenario={id:'garden',objectDimensions:[30,30,30],mass:3,source:[-90,55,-30],sourceSurfaceY:40,sourceSupportNames:['source pedestal'],target:[110,45,-70],targetSize:[74,80,74],targetSurfaceY:30,destinationSupportNames:['destination floor']};
const floor={name:'floor',center:[0,-5,0],size:[600,10,520]};
const destination={name:'destination floor',center:[110,11,-70],size:[18,22,18]};
const fixtures=[floor,{name:'source pedestal',center:[-90,20,-30],size:[18,40,18]},destination];
function delivered({colliders=fixtures,scenario=baseScenario,dropFromAbove=false}={}){
 const sim=new TaskSimulation({scenario,colliders,handMesh:fork});
 sim.setHandPose({position:[-90,34,80],quaternion:flat},true);wait(sim,.5);
 move(sim,[-90,34,80],[-90,34,20],2);move(sim,[-90,34,20],[-90,70,20],2);wait(sim,.3);
 assert(sim.metrics.engaged&&sim.metrics.touchingHand,'Delivery prerequisite must come from physical tool contact.');
 move(sim,[-90,70,20],[110,70,-20],8);wait(sim,.3);
 if(dropFromAbove){
  // Isolate the release rule after an actual contact-driven pickup and carry.
  sim.setHandPose({position:[300,70,-20],quaternion:flat},true);wait(sim,2);return sim;
 }
 move(sim,[110,70,-20],[110,16,-20],3);wait(sim,.5);move(sim,[110,16,-20],[110,16,60],3);wait(sim,2);
 return sim;
}

// A complete contact-driven route may land on the real tray floor, even when the
// displayed marker's nominal height is above it. No historical flags are seeded.
const deliveredSim=delivered();
assert(deliveredSim.metrics.success,JSON.stringify(deliveredSim.metrics));
assert(Math.abs(deliveredSim.objectPose.position[1]-37)<1,'Pot must rest on the actual 22 mm tray floor, not the obsolete 30 mm marker plane.');
assert(deliveredSim.metrics.destinationSupported);
assert(!deliveredSim.metrics.touchingHand&&!deliveredSim.metrics.touchingRobot);

// Every robot collider, including a housing, must be clear before completion.
const p=deliveredSim.objectPose.position;
deliveredSim.setRobotBodies([{id:'housing-test',kind:'joint',shape:'box',position:[p[0]+15.9,p[1],p[2]],quaternion:identity,size:[2,10,10],adjacentIds:[]}],true);
wait(deliveredSim,.03);
assert(deliveredSim.metrics.touchingRobot,'Housing must produce object contact.');
assert(!deliveredSim.metrics.success,'A robot housing touching the placed object invalidates completion.');
deliveredSim.dispose();

// The same physical route landing on unrelated furniture must not complete.
const wrongSurface=delivered({colliders:fixtures.map(c=>c===destination?{...c,name:'unrelated furniture'}:c)});
assert(wrongSurface.metrics.engaged&&wrongSurface.metrics.transported);
assert(!wrongSurface.metrics.destinationSupported&&!wrongSurface.metrics.success);
wrongSurface.dispose();
const freeFall=delivered({dropFromAbove:true,colliders:fixtures.map(c=>c===destination?{...c,size:[80,22,80]}:c)});
assert(freeFall.metrics.engaged&&freeFall.metrics.transported&&freeFall.metrics.destinationSupported);
assert.equal(freeFall.metrics.drops,1,'Upright delivery must not accept a free fall into the goal.');
assert(!freeFall.metrics.success);assert.equal(freeFall.metrics.messageKey,'unsafeReleaseViolation');freeFall.dispose();
console.log('PASS: contact-driven destination support, real landing height, release from robot housing, and controlled upright lowering.');

// A push off the starting bench is a drop even though it never qualified as a lift.
const events=[];
const pushed=new TaskSimulation({scenario:{id:'bedroom',objectDimensions:[16,8,10],mass:.08,source:[0,44,0],sourceSurfaceY:40,target:[80,6,0],targetSize:[30,20,30],destinationSupportNames:['target']},colliders:[floor,{name:'source bench',center:[0,20,0],size:[40,40,40]},{name:'target',center:[80,1,0],size:[30,2,30]}],handMesh:boxMesh([{center:[0,0,0],size:[4,8,20]}]),onEvent:e=>events.push(e)});
pushed.setHandPose({position:[-30,44.3,0],quaternion:identity},true);wait(pushed,.5);
move(pushed,[-30,44.3,0],[40,44.3,0],2,identity);wait(pushed,4);
assert(pushed.metrics.engaged&&!pushed.hasLifted);
assert.equal(pushed.metrics.drops,1);
assert.equal(pushed.metrics.collisions,0);
assert(!pushed.metrics.pathValid&&!pushed.metrics.success);
assert(events.some(e=>e.type==='drop'&&e.messageKey==='drop'&&e.message));
pushed.reset();assert.equal(pushed.metrics.drops,0);assert.equal(pushed.metrics.peakTilt,0);assert(pushed.metrics.pathValid);pushed.dispose();
console.log('PASS: unlifted source fall counted once and reset clears run history.');

const cupGeometry={radius:5,height:12,baseThickness:.7,wallThickness:.7,handle:{center:[7.2,0,0],radius:3.6,tube:.8}};
const potGeometry={topRadius:14.5,bottomRadius:11.5,bodyHeight:28,bodyCenterY:-1,rimRadius:15,rimHeight:2,rimCenterY:14};
for(const [id,mass,dims,bodyGeometry]of [['kitchen',.25,[10,12,10],cupGeometry],['bedroom',.08,[16,8,10],{}],['classroom',.005,[12,12,12],{}],['garden',3,[30,30,30],potGeometry]]){
 const sim=new TaskSimulation({scenario:{id,mass,objectDimensions:dims,source:[0,100,0],bodyGeometry}});
 assert(Math.abs(sim.objectBody.mass()-mass)<mass*1e-5,`${id}: simulated mass must equal scene mass.`);
 const contains=point=>[...sim.objectHandles].some(h=>sim.world.getCollider(h).containsPoint({x:point[0]*.01,y:(100+point[1])*.01,z:point[2]*.01}));
 if(id==='kitchen'){
  assert(!contains([0,0,0]),'Cup interior is hollow.');
  assert(!contains([7.2,0,0]),'Cup handle opening is hollow.');
  assert(contains([10.8,0,0]),'Visible outer handle has physical contact.');
  assert(contains([4.8,0,0]),'Visible cup wall has physical contact.');
  const bounds=sim._bounds(identity);assert(bounds.max[0]>11&&bounds.min[0]>-5.1,'Cup goal bounds include the asymmetric handle.');
 }
 if(id==='garden'){
  assert(!contains([13,-13,0]),'Tapered pot narrows at its foot.');
  assert(contains([13,12,0]),'Tapered pot widens toward its top.');
  assert(contains([14.8,14,0]),'Visible pot rim has physical contact.');
  assert(!contains([15.2,14,0]),'Pot collision does not extend beyond its rim.');
 }
 sim.dispose();
}
console.log('PASS: scenario masses, hollow cup/handle, tapered pot and rim match metadata.');

// Guard-level regression: a previous upright violation must survive an upright
// final pose. This isolates the latch; positive delivery is tested above.
const tipped=new TaskSimulation({scenario:{...baseScenario,bodyGeometry:potGeometry},colliders:fixtures});
tipped.objectBody.setRotation({x:0,y:0,z:Math.sin(Math.PI/6),w:Math.cos(Math.PI/6)},true);
wait(tipped,.3);assert(tipped.metrics.uprightViolation);
tipped.objectBody.setTranslation({x:1.1,y:.37,z:-.7},true);tipped.objectBody.setRotation({x:0,y:0,z:0,w:1},true);tipped.objectBody.setLinvel({x:0,y:0,z:0},true);tipped.objectBody.setAngvel({x:0,y:0,z:0},true);
tipped.hasEngaged=true;tipped.hasMoved=true;wait(tipped,2);
assert(!tipped.metrics.tilted&&tipped.metrics.uprightViolation&&!tipped.metrics.success);
assert.equal(tipped.metrics.messageKey,'tipViolation');tipped.dispose();

function body(id,kind,position,extra={}){return{id,kind,shape:'box',position,quaternion:identity,size:[10,10,10],adjacentIds:[],...extra};}
for(const adjacent of [false,true]){
 const sim=new TaskSimulation({scenario:{id:'classroom',source:[100,100,100],objectDimensions:[12,12,12]}});
 sim.setRobotBodies([body('a','link',[0,20,0],{adjacentIds:adjacent?['b']:[]}),body('b','joint',[4,20,0])],true);wait(sim,.05);
 assert.equal(sim.metrics.collisions,adjacent?0:1,'Only explicit mechanical neighbors are exempt from self-collision.');
 sim.dispose();
}
const obstacle=new TaskSimulation({scenario:{id:'classroom',source:[100,100,100],objectDimensions:[12,12,12]},colliders:[floor,{name:'wall',center:[0,10,0],size:[10,20,20]}]});
obstacle.setRobotBodies([body('wheel','wheel',[0,5,0],{shape:'cylinder',radius:5,halfHeight:3,size:[10,6,10]})],true);wait(obstacle,.05);
assert(obstacle.metrics.collisions>0,'Wheel obstacle contact is counted; the floor exception is not global.');
assert(!obstacle.metrics.pathValid);obstacle.dispose();
assert(translatePhysicsMessage('drop',{},'zh').includes('掉落'));
assert.equal(translatePhysicsMessage('collision',{part:'A',obstacle:'B'},'en'),'A touched B.');
console.log('PASS: sustained tip history, nonadjacent self-collision, wheel obstacles and localized feedback.');
