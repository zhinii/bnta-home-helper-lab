import assert from 'node:assert/strict';
import fs from 'node:fs';
import {initHandCAD,buildHand} from './dist/studio/hand-cad.js';
import {initHomePhysics,checkInitialRobotPose} from './dist/home/engine.js';
import {HOME_TASKS} from './dist/home/world-data.js';
import {toolParts} from './dist/home/tool-choices.js';
import {newBuilderJoint} from './dist/home/builder.js';
await Promise.all([initHandCAD(),initHomePhysics()]);
const reference=JSON.parse(fs.readFileSync('qa/house-reference.robot.json','utf8'));
const hand=buildHand(reference.design.parts),completed={};
for(const task of HOME_TASKS){
 const before=JSON.stringify([reference,completed]);
 const check=checkInitialRobotPose({design:reference.design,handMesh:hand,task,startPose:reference.results[task.id].startPose,completedObjects:completed});
 assert.equal(check.valid,true,`${task.id}: ${check.message}`);
 assert.equal(JSON.stringify([reference,completed]),before,'Probe must not mutate the project or physical state');
 completed[task.id]=reference.results[task.id].objectState;
}
const design={base:reference.design.base,joints:[{...newBuilderJoint(0),axis:'y',length:20,angle:0,width:14}],parts:toolParts('hook')};
const check=checkInitialRobotPose({design,handMesh:buildHand(design.parts),task:HOME_TASKS[0]});
// Explicit collision fixture; the first student-added link now starts clear.
console.log('Short upright one-link hook:',check);
assert.equal(check.valid,false,'Short upright joint starts with hook overlapping the base');
assert.match(check.message,/base|link|tool/i);
console.log('PASS valid sequential starts, impossible start rejected, isolated contact probe.');
