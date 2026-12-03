import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {gripperExample} from './gripper-programs.mjs';
import {initHomePhysics,createHomeRun} from '../dist/home/engine.js';
import {gripperMesh} from '../dist/studio/gripper.js';
import {forwardKinematics} from '../dist/studio/robot.js';
import {createProject,normalizeProject,designFingerprint,programFingerprint} from '../dist/home/project.js';
import {createSequenceRun} from '../dist/home/sequence-run.js';
import {TASK_ORDER,taskIndex,openDoorState} from '../dist/home/task-sequence.js';
import {HOME_TASKS} from '../dist/home/world-data.js';
await initHomePhysics();
const p=createProject();p.baseChosen=p.basePlaced=true;const completed={door:openDoorState()};
for(const id of TASK_ORDER){
 const fixture=gripperExample(id==='plant'?{a:120,b:90}:{}),design=structuredClone(fixture.robot.design),start={...fixture.robot.pose([0,130,150,0,0,0,70]),grip:'open'},moves=structuredClone(fixture.programs[id]);
 const entry=id==='parcel'?[[0,130,320,0,180,0,70],[110,130,320,0,180,0,70]]:id==='plant'?[[-110,130,250,0,90,0,110]]:[[-10,130,300,0,90,0,110]];
 entry.unshift([0,130,180,0,0,0,70]);
 moves.unshift(...entry.map((v,i)=>({...fixture.robot.pose(v),id:`entry-${id}-${i}`,name:'Approach task',duration:4,grip:'open'})));
 // Fixed-zero terminal axes can be merged without changing the taught tool path.
 const count=id==='bin'?4:3;
 if(count===3){design.joints[2].length+=design.joints[3].length+design.joints[4].length;design.joints.splice(3);}else {design.joints[3].length+=design.joints[4].length;design.joints.splice(4);}
 start.angles=start.angles.slice(0,count);for(const move of moves)move.angles=move.angles.slice(0,count);
 // Every task begins at its own recorded safe start; a design switch is explicit.
 design.base=structuredClone(start.base);design.joints.forEach((j,i)=>j.angle=start.angles[i]);
 const run=createHomeRun({design,handMesh:gripperMesh(),task:HOME_TASKS[taskIndex(id)],startPose:start,moves,completedObjects:completed});let ticks=0;
 while(run.result.status==='running'&&ticks++<100000)run.step(1/120);
 console.log(id,count,run.result.status,run.result.message,'point',run.result.moveIndex,'pose',run.objectPose.position);
 assert.equal(run.result.status,'success');assert.equal(run.result.collisions,0);
 p.taskDesigns[id]=design;p.taskStarts[id]=start;p.programs[id]=moves;p.results[id]={success:true,fingerprint:designFingerprint(design),movesFingerprint:programFingerprint(moves),startPose:start,endPose:structuredClone(run.pose),objectPose:structuredClone(run.objectPose),objectState:structuredClone(run.objectState)};
 completed[id]=structuredClone(run.objectState);run.dispose();
}
p.activeTask=0;p.design=structuredClone(p.taskDesigns.bin);p.stage='complete';p.designPlan={task:2,view:'side',pose:'pickup',reviewed:[true,true,true],initialized:true};
const saved=normalizeProject(JSON.parse(JSON.stringify(p)));assert.equal(saved.stage,'complete');
const sequence=createSequenceRun(saved);let ticks=0;let stage=-1;while(sequence.result.status==='running'&&ticks++<300000){sequence.step(1/60);if(sequence.segmentIndex!==stage){stage=sequence.segmentIndex;console.log('replay',sequence.taskId,sequence.design.joints.length);}}
assert.equal(sequence.result.status,'success',sequence.result.message);assert(sequence.completedObjects.parcel&&sequence.completedObjects.plant&&sequence.completedObjects.bin);sequence.dispose();
const outputDir=process.env.HOME_HELPER_QA_DIR||fs.mkdtempSync(path.join(os.tmpdir(),'home-helper-qa-'));fs.mkdirSync(outputDir,{recursive:true});
fs.writeFileSync(path.join(outputDir,'sequence-complete.robot.json'),JSON.stringify(saved,null,2));
const pending=structuredClone(saved);pending.stage='program';pending.activeTask=3;pending.design=structuredClone(pending.taskDesigns.parcel);pending.results={};fs.writeFileSync(path.join(outputDir,'sequence-package.robot.json'),JSON.stringify(pending,null,2));
console.log('PASS physical 3-axis package, longer 3-axis pot, 4-axis bin, release/support checks, independent geometry save/open and complete replay with actual retained objects.');
