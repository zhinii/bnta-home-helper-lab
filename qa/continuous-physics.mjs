import assert from 'node:assert/strict';
import {initHomePhysics,taskColliders} from '../dist/home/engine.js';
import {PROGRESSION_TASKS,PROGRESSION_WORLD_COLLIDERS,validateProgressionDesign} from '../dist/home/progression.js';
import {makeReferenceDesign,makeReferenceProgram,solveGripPose} from '../dist/home/progression-reference.js';
import {createProgressionRun} from '../dist/home/progression-run.js';
import {createSequenceRun,initialObjectStates,sequenceStartPose} from '../dist/progression/sequence-run.js';
await initHomePhysics();
const clone=structuredClone,rows=[];
function finish(run,limit=30000){let n=0;while(run.result.status==='running'&&n++<limit)run.step(1/120);assert(n<limit,'Physical playback must finish');return run.result;}
for(const task of PROGRESSION_TASKS){const ref=makeReferenceProgram(task),run=createProgressionRun({...ref,task});const result=finish(run);assert.equal(result.status,'success',`${task.id}: ${result.message}`);assert.equal(result.collisions,0);rows.push({mode:'task',task:task.id,axes:ref.design.joints.length,seconds:+result.elapsed.toFixed(2)});run.dispose();}
const design=makeReferenceDesign(2),programs=Object.fromEntries(PROGRESSION_TASKS.map(task=>[task.id,makeReferenceProgram(task,{design}).moves]));
const before=JSON.stringify({design,programs}),run=createSequenceRun({design,programs}),initial=initialObjectStates();
assert.deepEqual(run.pose,sequenceStartPose(design));assert.deepEqual(run.objectStates,initial);
run.step(.1);run.pause();const paused=clone({pose:run.pose,objects:run.objectStates,elapsed:run.result.elapsed});run.step(1);assert.equal(run.result.status,'paused');assert.deepEqual({pose:run.pose,objects:run.objectStates,elapsed:run.result.elapsed},paused);run.resume();
let previous=0,ticks=0,parcelPlaced=null;
while(run.result.status==='running'&&ticks++<30000){
 run.step(1/120);
 if(run.activeTask!==previous){
  const transition=run.result.transitions.at(-1);assert.deepEqual(transition.endPose,transition.startPose);assert.deepEqual(run.pose,transition.endPose,'A task boundary must not teleport any joint or reset gripper state');
  if(previous===0){parcelPlaced=clone(run.objectStates.parcel);assert.deepEqual(run.objectStates.plant,initial.plant);assert.deepEqual(run.objectStates.bin,initial.bin);}
  previous=run.activeTask;
 }
 if(parcelPlaced)assert.deepEqual(run.objectStates.parcel,parcelPlaced,'Placed parcel remains at its physical endpoint during later tasks');
}
const result=run.result;assert.equal(result.status,'success',result.message);assert.equal(Object.keys(result.taskResults).length,3);assert.equal(result.transitions.length,2);assert.equal(JSON.stringify({design,programs}),before,'Playback cannot mutate the saved robot or programs');
for(const task of PROGRESSION_TASKS){const r=result.taskResults[task.id];assert.equal(r.status,'success');assert.equal(r.collisions,0);assert.equal(r.drops,0);assert(r.destinationSupported);assert(!r.grasped);assert(!r.touchingHand);assert(r.ruleEvidence.grasped);assert(Math.hypot(...run.objectStates[task.id].pose.position.map((v,i)=>v-task.target[i]))<.3);rows.push({mode:'continuous',task:task.id,axes:5,seconds:+r.elapsed.toFixed(2)});}
assert(result.taskResults.plant.ruleEvidence.liftComplete);assert(result.taskResults.bin.ruleEvidence.rollComplete);
const completed=clone(run.objectStates),end=result.taskResults.parcel.endPose;run.dispose();
// Collision checks include actual previously placed objects, not only furniture.
const prior={parcel:completed.parcel},colliders=taskColliders(PROGRESSION_TASKS[1],prior,PROGRESSION_WORLD_COLLIDERS,PROGRESSION_TASKS),placed=colliders.find(c=>c.name==='Placed parcel');assert(placed);assert.deepEqual(placed.center,completed.parcel.pose.position);
const parcelTarget=PROGRESSION_TASKS[0].target,radialLength=Math.hypot(parcelTarget[0],parcelTarget[2]),palmTarget=[parcelTarget[0]*(radialLength+26)/radialLength,parcelTarget[1],parcelTarget[2]*(radialLength+26)/radialLength];
const reachPlaced={...solveGripPose(design,palmTarget),grip:'open',duration:2};
const obstruction=createProgressionRun({design,task:PROGRESSION_TASKS[1],startPose:end,moves:[reachPlaced],completedObjects:prior});const obstructed=finish(obstruction);assert.equal(obstructed.status,'failed');assert.match(obstructed.message,/parcel|obstacle|contact/i);assert(obstructed.collisions>0);obstruction.dispose();
// An imperfect design can enter a real test; failure is explained by movement/contact.
const two=makeReferenceDesign(0);two.joints.length=2;assert(validateProgressionDesign(two,0).valid);
const twoStart={base:clone(two.base),angles:two.joints.map(j=>j.angle),grip:'open'},trial=createProgressionRun({design:two,task:0,startPose:twoStart,moves:[{...twoStart,duration:1}]});const trialResult=finish(trial);assert.equal(trialResult.status,'failed');assert(trialResult.elapsed>0);assert.doesNotMatch(trialResult.message,/three|3.axis|before testing/i);trial.dispose();
const empty=clone(two);empty.joints=[];empty.tool=null;const baseOnly=createProgressionRun({design:empty,task:0,moves:[]});assert.equal(baseOnly.result.status,'failed');assert.match(baseOnly.result.message,/gripper|base|link/i);baseOnly.dispose();
const plant=PROGRESSION_TASKS[1],three=makeReferenceDesign(0);three.joints[2].length=170-20-Math.sqrt(80*80-49*49)-34;
const levelGrip=solveGripPose(three,plant.source),grasp={...levelGrip,grip:'closed',duration:.6};
const lifting=[grasp];for(let y=82;y<=116;y++){try{lifting.push({...solveGripPose(three,[plant.source[0],y,plant.source[2]]),grip:'closed',duration:.2});}catch{break;}}
const pitchTrial=createProgressionRun({design:three,task:plant,startPose:levelGrip,moves:lifting});const pitchFailure=finish(pitchTrial);assert.equal(pitchFailure.status,'failed');assert(pitchFailure.ruleEvidence.grasped);assert(pitchFailure.ruleEvidence.maxPitch>3);assert.match(pitchFailure.message,/horizontal within 3/);pitchTrial.dispose();
const driftTrial=createProgressionRun({design:three,task:plant,startPose:levelGrip,moves:[grasp,{...levelGrip,angles:[-15,60,-60],grip:'closed',duration:3}]});const driftFailure=finish(driftTrial);assert.equal(driftFailure.status,'failed');assert(driftFailure.ruleEvidence.grasped);assert(driftFailure.ruleEvidence.maxLateralDrift>2);assert.match(driftFailure.message,/Lift straight up/);driftTrial.dispose();
const four=makeReferenceDesign(1),roll=createProgressionRun({...makeReferenceProgram(PROGRESSION_TASKS[2],{design:four}),task:2});const rollResult=finish(roll);assert.equal(rollResult.status,'failed');assert(rollResult.ruleEvidence.grasped);assert(rollResult.ruleEvidence.liftComplete);assert(!rollResult.ruleEvidence.rollComplete);roll.dispose();
const missing=createSequenceRun({design,programs:{...programs,plant:[]}});const missingResult=finish(missing);assert.equal(missingResult.status,'failed');assert.match(missingResult.message,/Plant: no recorded actions/);assert.equal(missingResult.taskResults.parcel.status,'success');assert(!missingResult.taskResults.bin);missing.dispose();
// Slow rendering and catch-up must preserve the same physical outcome.
for(const timing of [{name:'100 ms frames',deltas:[.1]},{name:'250 ms frames',deltas:[.25]},{name:'variable frames + 1 s catch-up',deltas:[1/60,.1,.25,1,1/30,.4]}]){
 const replay=createSequenceRun({design,programs});let frames=0;
 while(replay.result.status==='running'&&frames<5000){let remaining=Math.min(1,timing.deltas[frames++%timing.deltas.length]);while(remaining>1e-9&&replay.result.status==='running'){const chunk=Math.min(.25,remaining);replay.step(chunk);remaining-=chunk;}}
 const r=replay.result;assert.equal(r.status,'success',`${timing.name}: ${r.message}`);assert.equal(r.transitions.length,2);
 for(const transition of r.transitions)assert.deepEqual(transition.endPose,transition.startPose,`${timing.name}: no boundary teleport`);
 for(const task of PROGRESSION_TASKS){const checked=r.taskResults[task.id];assert.equal(checked.status,'success');assert.equal(checked.collisions,0);assert.equal(checked.drops,0);assert(checked.destinationSupported);assert(!checked.grasped);assert(Math.hypot(...replay.objectStates[task.id].pose.position.map((v,i)=>v-completed[task.id].pose.position[i]))<.1,`${timing.name}: frame timing preserves settled placement`);}
 rows.push({mode:timing.name,task:'all three',axes:5,seconds:+r.elapsed.toFixed(2)});replay.dispose();
}
console.table(rows);console.log('PASS continuous shared-world playback: exact boundary poses, retained objects/collisions, pause/resume, imperfect-arm trials and meaningful pitch and wrist-roll constraints.');
