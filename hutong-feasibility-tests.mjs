// End-to-end physical verification. Every step uses the actual FK, robot bodies,
// all scene obstacles, and the same student-shaped static tool throughout.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {initHandCAD,buildHand} from './dist/studio/hand-cad.js';
import {initHomePhysics,createHomeRun,validateHomeMotion} from './dist/home/engine.js';
import {HOME_TASKS,HOME_COLLIDERS} from './dist/home/world-data.js';
import {createProject,normalizeProject,designFingerprint} from './dist/home/project.js';
import {makeRobot,fixtureParts} from './qa/hutong-fixture-design.mjs';
import {makeBinMission} from './qa/hutong-bin-program.mjs';
import {makeParcelPrograms} from './qa/hutong-parcel-programs.mjs';
import {makeWaterPrograms,makeWaterAfterDelivery} from './qa/hutong-water-programs.mjs';
import {makeLitterPrograms,makeReturnAfterLitter} from './qa/hutong-litter-programs.mjs';

await Promise.all([initHandCAD(),initHomePhysics()]);
const hand=buildHand(fixtureParts,{strict:true});
assert(hand.valid && hand.components===1,'One connected, unchanged CAD hand is required.');
const copy=v=>JSON.parse(JSON.stringify(v));
const convert=(robot,points,prefix)=>points.map(([point,duration],i)=>({id:`${prefix}-${i+1}`,name:'Travel to the next job',...robot.pose(point),duration}));
function makePrograms(robot){
 const bin=makeBinMission(robot),parcels=makeParcelPrograms(robot),litter=makeLitterPrograms(robot),water=makeWaterPrograms(robot);
 const afterBin=convert(robot,[[[-48,103,335,-135,90,0,100],4],[[2,130,335,0,90,0,50],5],[[-50,130,430,0,90,0,50],4],[[0,130,380,0,0,0,50],4],[[0,130,520,0,0,0,50],4],[[0,130,460],4]],'Bin return');
 return {start:bin.start,programs:{bin:bin.moves,litter1:[...afterBin,...litter.litter1],litter2:litter.litter2,parcel1:[...makeReturnAfterLitter(robot),...parcels.parcel1],parcel2:parcels.parcel2,water1:makeWaterAfterDelivery(robot),water2:water.water2}};
}
function execute(design,startPose,moves,id,completedObjects){
 const run=createHomeRun({design,handMesh:hand,task:id,startPose,moves,completedObjects});
 const limit=120*(moves.reduce((s,m)=>s+m.duration,0)+150);let steps=0;
 while(run.result.status==='running'&&steps++<limit)run.step(1/120);
 const data={result:run.result,endPose:run.pose,objectPose:run.objectPose,objectState:run.objectState};run.dispose();return data;
}
const variants=process.argv.includes('--primary-only')?[{name:'balanced',a:95,b:85}]:process.argv.includes('--alternate-only')?[{name:'long-shoulder',a:105,b:75}]:[{name:'balanced',a:95,b:85},{name:'long-shoulder',a:105,b:75}];
const report=[];
for(const variant of variants){
 const robot=makeRobot(fixtureParts,variant),{start,programs}=makePrograms(robot),design=robot.design;
 if(!process.argv.includes('--full-precision'))for(const list of Object.values(programs))for(const m of list){m.base.x=Math.round(m.base.x);m.base.z=Math.round(m.base.z);m.base.yaw=Math.round(m.base.yaw*10)/10;m.angles=m.angles.map(v=>Math.round(v*10)/10);}
 design.base=copy(start.base);design.joints.forEach((j,i)=>j.angle=start.angles[i]);
 const fingerprint=designFingerprint(design),completed={},outcomes=[],starts={};let current=copy(start);
 for(const task of HOME_TASKS){
  starts[task.id]={pose:copy(current),completed:copy(completed)};
  const outcome=execute(design,current,programs[task.id],task.id,completed),r=outcome.result;
  assert.equal(r.status,'success',`${variant.name} / ${task.id}: ${JSON.stringify(outcome)}`);
  assert.equal(r.collisions,0);assert.equal(r.drops,0);assert.equal(r.touchingHand,false);assert.equal(r.touchingRobot,false);
  assert.equal(r.engaged,true);assert.equal(r.destinationSupported,true);assert.equal(designFingerprint(design),fingerprint,'No redesign or tool swap between jobs.');
  if(task.mission==='water'){assert(r.water.delivered>=.3-1e-6);assert(r.water.spilled<=.15+1e-6);}
  completed[task.id]=copy(outcome.objectState);current=copy(outcome.endPose);
  outcomes.push({task:task.id,moves:programs[task.id].length,elapsed:r.elapsed,collisions:r.collisions,drops:r.drops,water:r.water||null});
  console.log(`PASS ${variant.name}: ${task.id}, ${programs[task.id].length} recorded moves; real contact, support, release, no collision or drop.`);
 }
 if(!process.argv.includes('--positive-only')){
  for(const task of HOME_TASKS){const p=starts[task.id],held=[{id:'do-nothing',name:'Wait',...copy(p.pose),duration:2}],r=execute(design,p.pose,held,task.id,p.completed).result;assert.notEqual(r.status,'success',`${task.id}: a wait-only program cannot pass.`);}
  const noTool=createHomeRun({design,handMesh:buildHand([]),task:'bin',startPose:start,moves:programs.bin});assert.equal(noTool.result.status,'failed');noTool.dispose();
  const from={...copy(start),base:{...start.base,x:0,z:250}},to={...copy(from),base:{...from.base,x:300}};assert.equal(validateHomeMotion(design,from,to).valid,false,'A straight route through a home wall cannot pass.');
  console.log(`PASS ${variant.name}: seven wait-only negatives, empty tool and blocked route.`);
 }
 const project={...createProject(),name:`QA ${variant.name} hutong robot`,stage:'program',baseChosen:true,basePlaced:true,design:copy(design),programs:copy(programs),results:{},activeTask:0};
 const normalized=normalizeProject(project);assert.equal(normalized.activeTask,0);assert.deepEqual(normalized.results,{});assert.equal(Object.values(normalized.programs).filter(p=>p.length).length,7);
 if(process.argv.includes('--write-fixtures'))fs.writeFileSync(new URL(`./qa/hutong-${variant.name}.robot.json`,import.meta.url),JSON.stringify(project,null,2));
 report.push({variant:variant.name,recordedPrecision:!process.argv.includes('--full-precision')?'1 cm base positions and 0.1 degree angles':'full numeric recorded poses',armLengths:design.joints.map(j=>j.length),parts:fixtureParts.length,sceneColliders:HOME_COLLIDERS.length,outcomes});
}
if(process.argv.includes('--write-fixtures')){
 const target=new URL('./qa/hutong-feasibility-report.json',import.meta.url);
 const prior=process.argv.includes('--alternate-only')&&fs.existsSync(target)?JSON.parse(fs.readFileSync(target,'utf8')).filter(r=>r.variant==='balanced'):[];
 fs.writeFileSync(target,JSON.stringify([...prior,...report],null,2));
}
console.log(`Verified ${report.length} complete, unchanged robot designs across all seven linked tasks. This verifies the rigid-body teaching model, not motor torque, wheel traction or printed-part strength.`);
