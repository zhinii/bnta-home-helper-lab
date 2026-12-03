import assert from 'node:assert/strict';
import {initPhysics,TaskSimulation} from './dist/studio/simulation.js';
await initPhysics();
const identity=[0,0,0,1],flat=[-Math.SQRT1_2,0,0,Math.SQRT1_2];
function boxes(specs){const positions=[],indices=[];for(const {c,s} of specs){const off=positions.length/3;for(const a of [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]])positions.push(...a.map((v,i)=>c[i]+v*s[i]/2));for(const face of [[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[3,7,6],[3,6,2],[0,4,7],[0,7,3],[1,2,6],[1,6,5]])indices.push(...face.map(i=>i+off));}return {positions:new Float32Array(positions),indices:new Uint32Array(indices)};}
const fork=boxes([{c:[-14,30,2],s:[8,70,4]},{c:[14,30,2],s:[8,70,4]},{c:[0,-5,2],s:[36,10,4]}]);
// Synthetic contact fixture; scene-specific dimensions and routes are tested separately.
const scenario={id:'garden',objectDimensions:[30,30,30],mass:.16,source:[-90,55,-30],sourceSurfaceY:40,sourceSupportNames:['source pedestal'],target:[110,45,-70],targetSize:[74,80,74],targetSurfaceY:30,destinationSupportNames:['target tray','target landing pedestal']};
const colliders=[{center:[0,-5,0],size:[600,10,520],name:'floor'},{center:[-90,20,-30],size:[18,40,18],name:'source pedestal'},{center:[110,11,-70],size:[80,22,80],name:'target tray'},{center:[110,26,-70],size:[18,8,18],name:'target landing pedestal'}];
const ev=[];const sim=new TaskSimulation({scenario,colliders,handMesh:fork,onEvent:e=>ev.push(e)});
let hp=[-90,34,80];sim.setHandPose({position:hp,quaternion:flat},true);
function wait(t){for(let i=0;i<Math.ceil(t*60);i++)sim.step(1/60)}
function move(to,t){const from=hp,n=Math.ceil(t*60);for(let i=1;i<=n;i++){const f=i/n;sim.setHandPose({position:from.map((x,k)=>x+(to[k]-x)*f),quaternion:flat});sim.step(1/60)}hp=to;}
wait(.5);assert(!sim.metrics.success,'A stationary source object must not complete the task.');
move([-90,34,20],2);move([-90,70,20],2);wait(.3);
assert(sim.objectPose.position[1]>80,'A fork must actually lift through contact.');
assert(sim.metrics.touchingHand,'Lift must retain physical hand contact.');
move([110,70,-20],8);wait(.3);
assert(sim.objectPose.position[0]>90,'Frictional support should transport the pot.');
assert(!sim.metrics.success,'Object carried above the target cannot complete before release.');
move([110,24,-20],3);wait(.5);move([110,24,60],3);wait(1.5);
assert(sim.metrics.success,`Placed, released, upright pot should complete: ${JSON.stringify({pose:sim.objectPose,m:sim.metrics})}`);
assert(!sim.metrics.touchingHand,'Completed object cannot remain supported by the tool.');
assert.equal(sim.metrics.drops,0);
console.log('PASS: contact lift, 200 mm transport, release on target pedestal, completion guard, no drops, 60 Hz interpolation.');
sim.objectBody.applyImpulse({x:.2,y:.1,z:0},true);wait(1);assert(!sim.metrics.success,'Success must be revoked if the object subsequently leaves the goal.');
console.log('PASS: completion reflects the final object state, not an earlier successful moment.');
sim.reset();assert.equal(sim.metrics.success,false);assert.equal(sim.metrics.elapsed,0);assert(Math.abs(sim.objectPose.position[0]+90)<.01);sim.dispose();
const noHand=new TaskSimulation({scenario,colliders});
noHand.setHandPose({position:scenario.source,quaternion:identity},true);waitNoHand(2);function waitNoHand(t){for(let i=0;i<t*120;i++)noHand.step(1/120)}
assert(!noHand.metrics.success);assert(Math.abs(noHand.objectPose.position[0]+90)<1,'No collider means no magnetic carry.');
noHand.setHandPose({position:scenario.target,quaternion:identity});waitNoHand(2);assert(Math.abs(noHand.objectPose.position[0]+90)<1);noHand.dispose();
console.log('PASS: empty hand cannot pick up or carry, and reset restores mission.');
for(const id of ['kitchen','bedroom','classroom','garden']){
 const dimensions={kitchen:[24,32,24],bedroom:[30,18,20],classroom:[26,26,26],garden:[30,30,30]}[id];
 const test=new TaskSimulation({scenario:{...scenario,id,objectDimensions:dimensions,source:[-90,40+dimensions[1]/2,-30]},colliders});
 for(let i=0;i<360;i++)test.step(1/120);
 assert(test.objectPose.position[1]>40,`${id} object must remain stable on its stand`);
 assert(!test.metrics.success);assert(!test.metrics.tilted);
 test.dispose();
}
console.log('PASS: all four object shape types remain stable on a synthetic starting support.');
