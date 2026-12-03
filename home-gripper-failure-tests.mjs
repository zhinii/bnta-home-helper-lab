import assert from 'node:assert/strict';
import {initHomePhysics,createHomeRun} from './dist/home/engine.js';
import {HOME_TASKS} from './dist/home/world-data.js';
import {gripperMesh} from './dist/studio/gripper.js';
import {gripperExample} from './qa/gripper-programs.mjs';
await initHomePhysics();const r=gripperExample(),handMesh=gripperMesh();
const scenarios=[
 ['close too far away',[{...r.start,grip:'closed',duration:1}]],
 ['never release',r.programs.bin.map((m,i)=>i>=13?{...m,grip:'closed'}:m)],
 ['release before placing',r.programs.bin.map((m,i)=>i>=4?{...m,grip:'open'}:m)]
];
for(const [name,moves]of scenarios){const run=createHomeRun({design:r.robot.design,handMesh,task:HOME_TASKS[0],startPose:r.start,moves});let n=0;while(run.result.status==='running'&&n++<20000)run.step(1/120);console.log(name,run.result.status,run.result.message);assert.equal(run.result.status,'failed',name);run.dispose();}
console.log('PASS remote closing, omitted release and premature release never award success.');
