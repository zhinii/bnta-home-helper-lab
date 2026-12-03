import assert from 'node:assert/strict';
import {createProject,normalizeProject} from '../dist/home/project.js';
import {prepareDesignPlan} from '../dist/home/design-plan.js';
import {newBuilderJoint} from '../dist/home/builder.js';
import {TASK_ORDER,activeId,taskStart,prepareRecording,recordMovement,openTask,canOpenTask,makeResult,completedBefore,playbackSegments} from '../dist/home/task-sequence.js';
import {reachableTasks,finishTaskTest} from '../dist/home/workflow.js';
import {HOME_TASKS} from '../dist/home/world-data.js';
import {createSequenceRun} from '../dist/home/sequence-run.js';
const copy=structuredClone,p=createProject();prepareDesignPlan(p);p.baseChosen=p.basePlaced=true;
p.design.joints=[0,1,2].map(newBuilderJoint);
assert(!canOpenTask(p,'plant'),'first task still starts the sequence');
for(const id of TASK_ORDER){
 if(activeId(p)!==id)openTask(p,id);
 prepareRecording(p);const start=taskStart(p),end=copy(start);end.angles[0]+=10;recordMovement(p,start,end);
 const stopped=copy(start);stopped.angles[0]+=2; // A collision may stop partway through a move.
 const objectPose={position:[...HOME_TASKS[p.activeTask].source],quaternion:[0,0,0,1]};
 const run={result:{status:'failed',message:'Let the object settle upright before finishing.',moveIndex:0},pose:stopped,objectPose,objectState:{pose:objectPose}};
 const record=makeResult(p,run);assert.equal(record.success,false);assert.equal(record.attempted,true);
 finishTaskTest(p,'failed',record);assert(p.results[id],'unsuccessful result is retained');
 const index=TASK_ORDER.indexOf(id),next=TASK_ORDER[index+1];
 if(next){assert(canOpenTask(p,next));assert(reachableTasks(p).includes(HOME_TASKS.findIndex(t=>t.id===next)));assert.deepEqual(completedBefore(p,next)[id].pose,objectPose,'carry forward the actual object position, not a fabricated placement');}
}
p.stage='complete';const loaded=normalizeProject(JSON.parse(JSON.stringify(p)));
assert.equal(loaded.stage,'complete');assert.deepEqual(Object.keys(loaded.results),TASK_ORDER);
for(const id of TASK_ORDER){assert(!loaded.results[id].success);assert(loaded.results[id].attempted);assert.equal(loaded.results[id].message,p.results[id].message);assert.deepEqual(loaded.results[id].endPose,p.results[id].endPose,'partial test ending survives reopening');}
assert.equal(playbackSegments(loaded).length,3,'all three unsuccessful attempts can be played');
const calls=[],sequence=createSequenceRun(loaded,{makeRun:options=>{calls.push(copy(options));let status='running';const final={pose:{position:[calls.length*20,12,50],quaternion:[0,0,0,1]}};return {get result(){return {status,progress:20,moveIndex:0,moveCount:1,message:'Fixture contact feedback'};},pose:options.startPose,objectPose:final.pose,objectState:final,step(){status='failed';},pause(){},resume(){},dispose(){}};}});
sequence.step(.1);assert(sequence.transitioning);sequence.pause();sequence.step(2);assert.equal(calls.length,1);sequence.resume();sequence.step(2);
assert.equal(calls.length,2);assert.deepEqual(calls[1].completedObjects.parcel.pose.position,[20,12,50]);
sequence.step(.1);sequence.step(2);assert.equal(calls.length,3);assert(calls[2].completedObjects.plant);sequence.step(.1);
assert.equal(sequence.result.status,'completed');assert.equal(sequence.result.progress,100);assert.equal(sequence.result.failedTasks.length,3);assert(sequence.result.outcomes.every(o=>!o.success));assert(!loaded.playbackVerified);sequence.dispose();
openTask(loaded,'plant');assert.equal(loaded.programs.plant.length,1,'earlier unsuccessful program remains editable');
console.log('PASS unsuccessful attempts unlock pot/bin, retain feedback and real final positions, save/reopen partial endings, allow revisiting, and play all without falsely claiming success.');
