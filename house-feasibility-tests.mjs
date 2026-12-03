import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createProject,normalizeProject,designFingerprint,programFingerprint} from './dist/home/project.js';
import {initHandCAD,buildHand} from './dist/studio/hand-cad.js';
import {initHomePhysics,createHomeRun} from './dist/home/engine.js';
import {toolParts,TOOL_REVISION} from './dist/home/tool-choices.js';
import {HOME_TASKS} from './dist/home/world-data.js';
import {makeRobot,fixtureParts,housePrograms} from './qa/house-programs.mjs';
await Promise.all([initHandCAD(),initHomePhysics()]);
assert.deepEqual(toolParts('carrier'),fixtureParts);
const robot=makeRobot(fixtureParts,process.env.VARIANT?{a:115,b:95}:{}),hand=buildHand(fixtureParts,{strict:true}),{start,programs}=housePrograms(robot);
robot.design.base={...start.base};robot.design.joints.forEach((j,i)=>j.angle=start.angles[i]);
for(const task of HOME_TASKS){
 const idle=createHomeRun({design:robot.design,handMesh:hand,task,startPose:start,moves:[{...start,duration:1}]});
 idle.pause();assert.equal(idle.result.status,'paused');const elapsed=idle.result.elapsed;idle.step(.1);assert.equal(idle.result.elapsed,elapsed);idle.resume();
 for(let n=0;idle.result.status==='running'&&n<1000;n++)idle.step(1/120);
 assert.equal(idle.result.status,'failed',`${task.id}: waiting alone must never complete a task`);idle.dispose();
}
let current=start;const completed={},results={};
for(const task of HOME_TASKS){
 const run=createHomeRun({design:robot.design,handMesh:hand,task,startPose:current,moves:programs[task.id],completedObjects:completed});
 let n=0,oldIndex=-1;while(run.result.status==='running'&&n++<100000){run.step(1/120);if(process.env.TRACE&&run.result.moveIndex!==oldIndex){oldIndex=run.result.moveIndex;console.log('step',task.id,oldIndex,run.objectPose,run.result.touchingHand);}}
 console.log(task.id,JSON.stringify({status:run.result.status,message:run.result.message,point:run.result.moveIndex+1,angle:run.result.doorAngle,pose:run.objectPose,collisions:run.result.collisions,touch:run.result.touchingHand,supported:run.result.destinationSupported}));
 assert.equal(run.result.status,'success',run.result.message);results[task.id]={success:true,fingerprint:designFingerprint(robot.design),movesFingerprint:programFingerprint(programs[task.id]),startPose:current,endPose:run.pose,objectPose:run.objectPose,objectState:run.objectState};current=run.pose;completed[task.id]=run.objectState;run.dispose();
}
console.log('PASS one unchanged robot across all house tasks.');

const project=normalizeProject({...createProject(),version:1,discovery:{found:['bin','plant','parcel'],notes:{},reviewed:true},name:'Verified house robot',toolChoice:{id:'carrier',revision:TOOL_REVISION},stage:'complete',activeTask:3,baseChosen:true,basePlaced:true,design:robot.design,programs,results});assert.equal(Object.keys(project.results).length,0,'Old-order results require re-testing');assert.deepEqual(project.programs,programs);assert.equal(project.activeTask,3);if(process.env.OUTPUT)fs.writeFileSync(process.env.OUTPUT,JSON.stringify(project,null,2));

// A legacy partial lesson is migrated to the full assigned task chain.
// Each project starts at the same physically tested first pose for its subset.
for(const [found,ids]of [[['bin'],['bin']],[['plant'],['plant']],[['parcel'],['door','parcel']]]){
 const d=structuredClone(robot.design),first=results[ids[0]].startPose;d.base=structuredClone(first.base);d.joints.forEach((j,i)=>j.angle=first.angles[i]);
 const subset=Object.fromEntries(ids.map(id=>[id,{...results[id],fingerprint:designFingerprint(d)}]));
 const saved=normalizeProject({...createProject(),version:1,stage:'complete',activeTask:HOME_TASKS.findIndex(t=>t.id===ids.at(-1)),baseChosen:true,basePlaced:true,design:d,programs,results:subset,discovery:{found,notes:Object.fromEntries(found.map(id=>[id,'My observed problem'])),reviewed:true}});
 assert.equal(saved.stage,'explore');assert.deepEqual(Object.keys(saved.results),[]);assert.deepEqual(saved.design,d);assert.deepEqual(saved.programs,programs);
 const pending=normalizeProject({...saved,stage:'test'});assert.equal(pending.stage,'program');
 if(found[0]==='parcel'){const broken=structuredClone(saved);delete broken.results.door;assert.equal(normalizeProject(broken).stage,'explore');assert.deepEqual(normalizeProject(broken).results,{});}
}
console.log('PASS migration of partial lessons preserves design and programs; package-first re-testing is required.');
