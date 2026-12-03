/** Exercise the lesson state transitions with real contact/physics results.
 * No planning preview, injected success or padded joint arrays are used. */
import assert from 'node:assert/strict';
import {initHomePhysics} from '../dist/home/engine.js';
import {PROGRESSION_TASKS} from '../dist/home/progression.js';
import {makeReferenceProgram} from '../dist/home/progression-reference.js';
import {createProgressionRun} from '../dist/home/progression-run.js';
import {createProject,addJoint,designSignature,invalidateAfterDesignEdit,serializeProject,parseProject} from '../dist/progression/project.js';
import {hasCurrentPass,availableProgramTasks,enterTaskProgramming,recordMilestone,advanceAfterTask} from '../dist/progression/workflow.js';

await initHomePhysics();
const project=createProject(),rows=[],clone=value=>structuredClone(value);
const requiredCounts=[3,4,5];
const archived=[];
function executeCurrentTask() {
  const task=PROGRESSION_TASKS[project.selectedTask];
  const reference=makeReferenceProgram(task,{design:project.design});
  project.programs[task.id]=reference.moves.map(point=>({...point,actionId:`${task.id}-${point.action}`}));
  const run=createProgressionRun({task,design:project.design,startPose:reference.startPose,moves:project.programs[task.id],phase:project.review?'program':'plan'});
  let ticks=0;
  try {
    while(run.result.status==='running'&&ticks++<10000)run.step(1/120);
    const result=run.result;
    assert.ok(ticks<10000,'Each physical task must finish.');
    assert.equal(result.status,'success',`${task.id}: ${result.message}`);
    assert.equal(result.collisions,0);assert.equal(result.drops,0);
    assert.equal(result.destinationSupported,true);assert.equal(result.grasped,false);
    assert.equal(result.touchingHand,false);assert.equal(result.touchingRobot,false);
    assert.equal(result.ruleEvidence.grasped,true);
    project.results[task.id]={success:result.status==='success',verified:true,signature:designSignature(project.design),message:result.message,ruleEvidence:clone(result.ruleEvidence)};
    rows.push({task:task.id,axes:project.design.joints.length,phase:project.review?'final review':'task program',seconds:+result.elapsed.toFixed(2),status:result.status});
  } finally {run.dispose();}
}

assert.equal(project.design.joints.length,0);
assert.throws(()=>enterTaskProgramming(project),/Add base rotation/);
project.mode='plan';
for(let stage=0;stage<3;stage++) {
  assert.equal(project.stage,stage);
  assert.equal(project.review,false);
  assert.deepEqual(availableProgramTasks(project),[stage]);
  while(project.design.joints.length<requiredCounts[stage])addJoint(project);
  project.design.tool='universal-gripper';
  assert.deepEqual(project.checkpoints,{},'The optional automatic motion preview is not needed.');
  enterTaskProgramming(project);
  assert.equal(project.selectedTask,stage);
  assert.throws(()=>advanceAfterTask(project),/Pass this task/,'A design alone cannot unlock the next task.');
  executeCurrentTask();
  const id=PROGRESSION_TASKS[stage].id;
  recordMilestone(project,id);
  archived.push(clone(project.milestones[id]));
  assert.equal(project.milestones[id].design.joints.length,requiredCounts[stage]);
  assert.ok(project.milestones[id].program.every(move=>move.angles.length===requiredCounts[stage]));
  assert.ok(project.milestones[id].program.length>1);
  advanceAfterTask(project);
  if(stage<2) {
    assert.equal(project.mode,'plan');
    assert.equal(project.stage,stage+1);
    assert.equal(project.design.joints.length,requiredCounts[stage],'The next task starts from the exact working arm.');
    const previousProgram=clone(project.milestones[id].program);
    addJoint(project);
    assert.deepEqual(project.milestones[id],archived[stage],'Adding a joint cannot alter the completed version.');
    assert.deepEqual(project.programs[id],[],'Old programs are archived, never padded with an extra joint angle.');
    assert.deepEqual(project.milestones[id].program,previousProgram);
    assert.ok(project.milestones[id].program.every(move=>move.angles.length===requiredCounts[stage]));
    assert.deepEqual(project.results,{},'Changes invalidate results for the live arm.');
  }
}

assert.equal(project.mode,'program');assert.equal(project.review,true);
assert.equal(project.selectedTask,0,'Final review starts with the earlier parcel task.');
assert.deepEqual(availableProgramTasks(project),[0,1,2]);
assert.ok(hasCurrentPass(project,'bin'),'The just-completed final-arm bin test is reused.');
const finalBin=clone(project.results.bin);
const finalBinProgram=clone(project.programs.bin);
for(const selectedTask of[0,1]) {
  assert.equal(project.selectedTask,selectedTask);
  assert.equal(project.design.joints.length,5);
  assert.throws(()=>advanceAfterTask(project),/Pass this task/,'Historical success is not a pass for the new arm.');
  executeCurrentTask();
  advanceAfterTask(project);
}
assert.equal(project.mode,'complete');assert.equal(project.review,true);
assert.deepEqual(project.results.bin,finalBin);
assert.deepEqual(project.programs.bin,finalBinProgram);
for(let i=0;i<3;i++)assert.deepEqual(project.milestones[PROGRESSION_TASKS[i].id],archived[i],'Final review cannot overwrite the 3/4/5-axis learning history.');

const reopened=parseProject(serializeProject(project));
assert.equal(reopened.mode,'program');assert.equal(reopened.review,true);
assert.deepEqual(Object.values(reopened.milestones).map(m=>m.design.joints.length),[3,4,5]);
assert.ok(Object.values(reopened.milestones).every(m=>!m.verified));
assert.ok(Object.values(reopened.results).every(r=>!r.verified&&!r.success));
assert.ok(reopened.milestones.parcel.program.every(move=>move.angles.length===3));
assert.ok(reopened.programs.parcel.every(move=>move.angles.length===5));

const history=clone(project.milestones);
project.mode='plan';project.design.joints[1].length+=1;invalidateAfterDesignEdit(project,project.stage);
assert.deepEqual(project.results,{});assert.deepEqual(project.milestones,history);
assert.equal(project.review,true);
enterTaskProgramming(project);assert.equal(project.selectedTask,0);
assert.throws(()=>advanceAfterTask(project),/Pass this task/);
assert.deepEqual(project.checkpoints,{});
console.table(rows);
console.log('Iteration integration passed: real program success gates each upgrade, exact historical versions survive, and the final arm passes all three tasks.');
