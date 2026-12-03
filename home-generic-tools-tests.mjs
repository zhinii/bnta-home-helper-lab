import assert from 'node:assert/strict';
import fs from 'node:fs';
import {initHandCAD,buildHand} from './dist/studio/hand-cad.js';
import {initHomePhysics,createHomeRun} from './dist/home/engine.js';
import {TOOL_CHOICES,TOOL_REVISION,toolParts,matchingToolChoice,toolGuidance} from './dist/home/tool-choices.js';
import {createProject,normalizeProject,designFingerprint,programFingerprint} from './dist/home/project.js';
import {HOME_TASKS} from './dist/home/world-data.js';
import {makeRobot,housePrograms} from './qa/generic-programs.mjs';
await Promise.all([initHandCAD(),initHomePhysics()]);
assert.deepEqual(TOOL_CHOICES.map(t=>t.id),['fork','cradle']);
for(const choice of TOOL_CHOICES){
 const parts=toolParts(choice.id),hand=buildHand(parts,{strict:true});assert.equal(hand.components,1);assert.deepEqual(hand.warnings,[]);
 assert(parts.every(p=>!p.id.includes('bin')&&!p.id.includes('hook')),'No task-specific attachment');
 assert.equal(matchingToolChoice({id:choice.id,revision:TOOL_REVISION},parts).id,choice.id);
 const edited=structuredClone(parts);edited[0].size[0]+=1;assert.equal(matchingToolChoice({id:choice.id,revision:TOOL_REVISION},edited),null);
 for(const task of HOME_TASKS){assert(choice.tasks.includes(task.id));assert(toolGuidance(choice,task.id).text);}
 for(const variant of [{},{a:115,b:choice.id==='fork'?95:85}]){
  const robot=makeRobot(parts,variant),{start,programs}=housePrograms(robot,{doorSweep:variant.a?56:55});robot.design.base=structuredClone(start.base);robot.design.joints.forEach((j,i)=>j.angle=start.angles[i]);
  if(variant.a&&choice.id==='cradle')for(const point of programs.plant)point.duration=6;
  let current=start;const completed={},results={};
  for(const task of HOME_TASKS){
   const run=createHomeRun({design:robot.design,handMesh:hand,task,startPose:current,moves:programs[task.id],completedObjects:completed});let ticks=0;
   while(run.result.status==='running'&&ticks++<100000)run.step(1/120);
   assert.equal(run.result.status,'success',`${choice.id} ${JSON.stringify(variant)} ${task.id}: ${run.result.message}`);
   assert.equal(run.result.collisions,0);assert.equal(run.result.touchingHand,false,'Tool releases the object');
   results[task.id]={success:true,fingerprint:designFingerprint(robot.design),movesFingerprint:programFingerprint(programs[task.id]),startPose:current,endPose:run.pose,objectPose:run.objectPose,objectState:run.objectState};
   current=run.pose;completed[task.id]=run.objectState;run.dispose();
  }
  const project=normalizeProject({...createProject(),name:'Generic '+choice.name+' example',discovery:{found:['bin','plant','parcel'],notes:{},reviewed:true},stage:'complete',activeTask:3,toolChoice:{id:choice.id,revision:TOOL_REVISION},baseChosen:true,basePlaced:true,design:robot.design,programs,results});
  assert.equal(Object.keys(project.results).length,4);assert.equal(project.toolChoice.id,choice.id);
  if(choice.id==='fork'&&!variant.a){fs.writeFileSync('qa/generic-fork-reference.robot.json',JSON.stringify(project,null,2));const toolPreview={...project,stage:'tool',activeTask:0,results:{}};fs.writeFileSync('/workspace/scratch/2787f070b6e6/generic-tool-preview.json',JSON.stringify(toolPreview));}
  console.log('PASS',choice.name,variant.a?'alternative arm':'reference arm','all three objects, hinged door, release, zero collisions, save/reopen');
 }
}
const legacy=JSON.parse(fs.readFileSync('qa/house-reference.robot.json','utf8')),reopened=normalizeProject(legacy);
assert.deepEqual(reopened.design,legacy.design,'Existing students keep their actual tool geometry');assert.deepEqual(reopened.programs,legacy.programs);
assert.equal(reopened.toolChoice,null,'Previous combined tool is identified as a saved custom tool');
console.log('PASS generic tool choice matching and legacy project preservation.');
