// Full robot + environment collision tests for each advertised tool capability.
// Unsupported jobs are skipped, not marked complete. Each supported group starts
// at its recorded pose. The combined tool's uninterrupted route is tested by
// house-feasibility-tests.mjs, including all previous objects as obstacles.
import assert from 'node:assert/strict';
import {initHandCAD,buildHand} from './dist/studio/hand-cad.js';
import {initHomePhysics,createHomeRun} from './dist/home/engine.js';
import {HOME_TASKS} from './dist/home/world-data.js';
import {TOOL_CHOICES,toolParts} from './dist/home/tool-choices.js';
import {makeRobot,housePrograms} from './qa/house-programs.mjs';
await Promise.all([initHandCAD(),initHomePhysics()]);
for(const choice of TOOL_CHOICES.filter(t=>t.id!=='carrier')){
 const robot=makeRobot(toolParts(choice.id)),hand=buildHand(robot.design.parts,{strict:true});
 const {start,programs}=housePrograms(robot);let current=start;const completed={};
 for(const task of HOME_TASKS){
  if(!choice.tasks.includes(task.id)){current=programs[task.id].at(-1);continue;}
  const run=createHomeRun({design:robot.design,handMesh:hand,task,startPose:current,moves:programs[task.id],completedObjects:completed});
  let ticks=0;while(run.result.status==='running'&&ticks++<80000)run.step(1/120);
  const result=run.result;console.log(choice.id,task.id,result.status,result.message);
  assert.equal(result.status,'success',`${choice.id}/${task.id}: ${result.message}`);
  assert.equal(result.collisions,0);assert.equal(result.drops,0);assert.equal(result.touchingHand,false);assert.equal(result.touchingRobot,false);
  current=run.pose;completed[task.id]=run.objectState;run.dispose();
 }
}
console.log('PASS all five advertised specialist-tool capabilities with physical contact, placement and withdrawal.');
