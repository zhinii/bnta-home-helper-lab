import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {createProject,addJoint,noteProgramEdit,designSignature,programSignature,recordMilestone,
 programCompatible,adaptTaskProgram,taskStartPose,setProgramStart,setDraftPose,parseProject,serializeProject} from '../dist/progression/project.js';
import {PROGRESSION_TASKS as TASKS} from '../dist/home/progression.js';
import {makeReferenceProgram} from '../dist/home/progression-reference.js';
import {createProgressionRun} from '../dist/home/progression-run.js';
import {createSequenceRun} from '../dist/progression/sequence-run.js';
import {initHomePhysics} from '../dist/home/engine.js';
await initHomePhysics();
const p=createProject(),copy=structuredClone,versions={},rows=[];
function finish(run){let steps=0;while(run.result.status==='running'&&steps++<40000)run.step(1/120);assert(steps<40000);return run.result;}
function recordGuide(task){
 const reference=makeReferenceProgram(task,{design:p.design});noteProgramEdit(p,task.id);let lastAction=null,actionId=null;
 for(const point of reference.moves){if(point.action!==lastAction){lastAction=point.action;actionId=crypto.randomUUID();}p.programs[task.id].push({...copy(point),id:crypto.randomUUID(),actionId});}
 return reference;
}
function resultRecord(task,result,run){return {...copy(result),success:result.status==='success',verified:true,signature:designSignature(p.design),programSignature:programSignature(p,task.id),endPose:copy(run.pose)};}
for(let index=0;index<3;index++){
 const task=TASKS[index];while(p.design.joints.length<index+3)addJoint(p);p.design.tool='universal-gripper';p.stage=p.selectedTask=index;p.mode='program';
 const ref=recordGuide(task),start=taskStartPose(p,index,{fallback:ref.startPose});
 if(!index)setProgramStart(p,start);
 if(index){const previous=versions[TASKS[index-1].id];assert.deepEqual(start.angles.slice(0,index+2),previous.endPose.angles,'Existing joint positions carry into the next design');assert.equal(start.angles.at(-1),0,'The added joint begins neutral');}
 const prior=Object.fromEntries(TASKS.slice(0,index).map(t=>[t.id,p.worldState[t.id]]));
 const run=createProgressionRun({design:p.design,task,startPose:start,moves:p.programs[task.id],completedObjects:prior});const result=finish(run);
 assert.equal(result.status,'success',`${task.id} after ${index?TASKS[index-1].id:'initial start'}: ${result.message}`);
 p.results[task.id]=resultRecord(task,result,run);p.worldState[task.id]=copy(run.objectState);recordMilestone(p,task.id);setDraftPose(p,run.pose,index);
 versions[task.id]={design:copy(p.design),program:copy(p.programs[task.id]),endPose:copy(run.pose)};rows.push({phase:'progressive task',task:task.id,axes:p.design.joints.length,status:result.status});run.dispose();
 const reopened=parseProject(serializeProject(p));assert.deepEqual(reopened.programs,p.programs);assert.deepEqual(reopened.draftPose,p.draftPose);assert.deepEqual(reopened.worldState,p.worldState);assert.equal(reopened.selectedTask,index);
}
assert(!programCompatible(p,'parcel'));assert(!programCompatible(p,'plant'));assert(programCompatible(p,'bin'));
for(const id of ['parcel','plant']){const task=TASKS.find(t=>t.id===id),ref=makeReferenceProgram(task,{design:p.design});adaptTaskProgram(p,id,{guideMoves:ref.moves});if(id==='parcel')setProgramStart(p,ref.startPose);assert.deepEqual(p.programHistory[id].at(-1).program,versions[id].program);assert.deepEqual(p.programHistory[id].at(-1).design,versions[id].design);assert(programCompatible(p,id));}
const ready=parseProject(serializeProject(p));for(const task of TASKS)assert(programCompatible(ready,task.id));
const complete=createSequenceRun({design:ready.design,programs:ready.programs,startPose:taskStartPose(ready,0)}),result=finish(complete);assert.equal(result.status,'success',result.message);assert.equal(result.transitions.length,2);
for(const transition of result.transitions)assert.deepEqual(transition.startPose,transition.endPose);
for(const task of TASKS){assert.equal(result.taskResults[task.id].status,'success');rows.push({phase:'combined after reopen',task:task.id,axes:5,status:'success'});}
ready.sequenceResult={...copy(result),verified:true};ready.mode='complete';ready.worldState=copy(complete.objectStates);setDraftPose(ready,complete.pose,2);complete.dispose();
const saved=parseProject(serializeProject(ready));assert.equal(saved.mode,'program');assert.equal(saved.sequenceResult.verified,false);assert.deepEqual(saved.programs,ready.programs);assert.deepEqual(saved.worldState,ready.worldState);assert.deepEqual(saved.draftPose,ready.draftPose);
if(process.env.CONTINUOUS_FIXTURE){const fixture=copy(ready);fixture.mode='program';fixture.selectedTask=fixture.stage=0;fixture.sequenceResult=null;fixture.results={};fixture.worldState={};setDraftPose(fixture,taskStartPose(fixture,0),0);writeFileSync(process.env.CONTINUOUS_FIXTURE,serializeProject(fixture));console.log('Browser fixture:',process.env.CONTINUOUS_FIXTURE);}
console.table(rows);console.log('PASS app-level progressive builds, carried joint positions, retained earlier programs, explicit final-arm adaptation, save/reopen and a continuous all-task physical replay.');
