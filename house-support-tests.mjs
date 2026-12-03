import assert from 'node:assert/strict';
import {BoxGeometry} from './dist/vendor/three.module.js';
import {TaskSimulation,initPhysics} from './dist/studio/simulation.js';
await initPhysics();
const g=new BoxGeometry(80,4,80),handMesh={positions:g.attributes.position.array,indices:g.index.array};
const sim=new TaskSimulation({scenario:{id:'support-regression',source:[0,62,0],objectShape:'box',objectDimensions:[20,20,20],target:[200,10,0],mass:.35},colliders:[{name:'floor',center:[0,-5,0],size:[1000,10,1000]}],handMesh});
sim.setHandPose({position:[0,50,0],quaternion:[0,0,0,1]},true);
for(let n=0;n<1200;n++)sim.step(1/120);
assert(Math.abs(sim.objectPose.position[1]-62)<1,'The object rests on the tool during a long pause');
for(let n=1;n<=240;n++){sim.setHandPose({position:[0,50-30*n/240,0],quaternion:[0,0,0,1]});sim.step(1/120);}
assert(sim.objectPose.position[1]<34,'Object follows its lowering support after a long pause');
sim.setHandPose({position:[200,20,0],quaternion:[0,0,0,1]},true);
for(let n=0;n<360;n++)sim.step(1/120);
assert(sim.objectPose.position[1]<12,'A released object falls instead of hanging in the air');
sim.dispose();g.dispose();console.log('PASS gravity after a long hold, lowering support and tool release.');
