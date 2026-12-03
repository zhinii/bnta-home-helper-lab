import assert from 'node:assert/strict';
import {initHandCAD,buildHand} from './dist/studio/hand-cad.js';
import {initHomePhysics,createHomeRun} from './dist/home/engine.js';
import {HOME_TASKS} from './dist/home/world-data.js';
import {fixtureParts,makeRobot} from './qa/hutong-fixture-design.mjs';
import {makeBinMission} from './qa/hutong-bin-program.mjs';
await Promise.all([initHandCAD(),initHomePhysics()]);
const hand=buildHand(fixtureParts,{strict:true});
assert(hand.valid&&hand.components===1,'The common static tool must be a connected CAD solid.');
for(const [a,b] of [[95,85],[105,75]]){
 const robot=makeRobot(fixtureParts,{a,b}),recipe=makeBinMission(robot);
 robot.design.base=recipe.start.base;robot.design.joints.forEach((j,i)=>j.angle=recipe.start.angles[i]);
 assert.equal(recipe.moves.length,14,'The task must remain a short, ordinary recorded program.');
 const run=createHomeRun({design:robot.design,handMesh:hand,task:HOME_TASKS[0],startPose:recipe.start,moves:recipe.moves});
 for(let i=0;i<120*90&&run.result.status==='running';i++)run.step(1/120);
 const result=run.result;
 assert.equal(result.status,'success',JSON.stringify(result));
 assert.equal(result.collisions,0);assert.equal(result.drops,0);assert.equal(result.engaged,true);
 assert.equal(result.destinationSupported,true);assert.equal(result.touchingHand,false);assert.equal(result.touchingRobot,false);assert.equal(result.tilted,false);
 // The next task starts with completed objects represented by collision boxes.
 // A hold checks that the final robot/tool pose also clears the retained bin.
 const next=createHomeRun({design:robot.design,handMesh:hand,task:HOME_TASKS[1],startPose:run.pose,moves:[{id:'clearance',name:'Hold',...run.pose,duration:1}],completedObjects:{bin:run.objectState}});
 for(let i=0;i<120*4&&next.result.status==='running';i++)next.step(1/120);
 assert.equal(next.result.collisions,0,JSON.stringify(next.result));
 assert.equal(next.result.engaged,false,'Holding at the end of the bin task must not pick up the next object.');
 next.dispose();run.dispose();
 console.log(`PASS bin ${a}/${b}: 14 recorded moves from entrance; actual tool contact, upright release, no collision or drop, and clear for next task.`);
}
