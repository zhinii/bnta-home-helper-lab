import assert from 'node:assert/strict';
import {initHandCAD,buildHand} from './dist/studio/hand-cad.js';
import {initHomePhysics,createHomeRun} from './dist/home/engine.js';
import {HOME_TASKS} from './dist/home/world-data.js';
import {toolParts} from './dist/home/tool-choices.js';
import {makeRobot,housePrograms} from './qa/house-programs.mjs';
await Promise.all([initHandCAD(),initHomePhysics()]);
for(const [tool,id]of [['hook','plant'],['fork','bin']]){
 const robot=makeRobot(toolParts(tool)),hand=buildHand(robot.design.parts),{start,programs}=housePrograms(robot);
 const task=HOME_TASKS.find(t=>t.id===id),initial=id==='plant'?programs.bin.at(-1):start;
 const run=createHomeRun({design:robot.design,handMesh:hand,task,startPose:initial,moves:programs[id]});
 let ticks=0;while(run.result.status==='running'&&ticks++<80000)run.step(1/120);
 console.log('Unsupported tool',tool,id,run.result.status,run.result.message);
 assert.equal(run.result.status,'failed','Following the route with an unsupported tool cannot award success');run.dispose();
}
const robot=makeRobot(),hand=buildHand(robot.design.parts),{programs}=housePrograms(robot);
const run=createHomeRun({design:robot.design,handMesh:hand,task:HOME_TASKS[3],startPose:programs.door.at(-1),moves:programs.parcel});
let ticks=0;while(run.result.status==='running'&&ticks++<80000)run.step(1/120);
console.log('Permanently open door',run.result.status,run.result.message);
assert.equal(run.result.status,'success','Package delivery needs no door program or saved door result');run.dispose();
console.log('PASS unsupported contact tools fail and parcel replay succeeds without a door action.');
