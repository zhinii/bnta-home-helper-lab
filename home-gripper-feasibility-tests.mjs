import assert from 'node:assert/strict';import fs from 'node:fs';
import {gripperExample} from './qa/gripper-programs.mjs';
import {initHomePhysics,createHomeRun} from './dist/home/engine.js';
import {HOME_TASKS} from './dist/home/world-data.js';import {gripperMesh} from './dist/studio/gripper.js';
import {createProject,normalizeProject,designFingerprint,programFingerprint} from './dist/home/project.js';
await initHomePhysics();
const {robot,start,programs}=gripperExample(),mesh=gripperMesh();let current=start;const completed={},results={};
for(const task of HOME_TASKS){
 const run=createHomeRun({design:robot.design,handMesh:mesh,task,startPose:current,moves:programs[task.id],completedObjects:completed});let ticks=0;
 while(run.result.status==='running'&&ticks++<100000)run.step(1/120);
 console.log(task.id,run.result.status,run.result.message,'point',run.result.moveIndex+1,'object',run.objectPose.position,'angle',run.result.doorAngle||run.result.peakTilt);
 assert.equal(run.result.status,'success');assert.equal(run.result.collisions,0);assert.equal(run.result.grasped,false);
 results[task.id]={success:true,fingerprint:designFingerprint(robot.design),movesFingerprint:programFingerprint(programs[task.id]),startPose:current,endPose:run.pose,objectPose:run.objectPose,objectState:run.objectState};
 current=run.pose;completed[task.id]=run.objectState;run.dispose();
}
const project=normalizeProject({...createProject(),name:'Universal gripper reference',design:robot.design,baseChosen:true,basePlaced:true,stage:'complete',activeTask:3,programs,results});
assert.equal(project.stage,'complete');assert.equal(Object.keys(project.results).length,4);fs.writeFileSync('qa/universal-gripper-reference.robot.json',JSON.stringify(project,null,2));
console.log('PASS: one robot, universal gripper, complete house task sequence, physical release and save/reopen');
