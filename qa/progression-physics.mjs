import assert from 'node:assert/strict';
import {initHomePhysics} from '../dist/home/engine.js';
import {PROGRESSION_TASKS,validateProgressionDesign} from '../dist/home/progression.js';
import {makeReferenceDesign,makeReferenceProgram,solveGripPose} from '../dist/home/progression-reference.js';
import {createProgressionRun,testProgressionDesign} from '../dist/home/progression-run.js';
await initHomePhysics();
const results=[];
function execute(task,program,{dt=1/120,phase='program'}={}){
 const run=createProgressionRun({...program,task,phase});let ticks=0;
 try{while(run.result.status==='running'&&ticks++<50000)run.step(dt);assert.ok(ticks<50000,'Simulation must finish.');return{...run.result,objectPose:run.objectPose};}finally{run.dispose();}
}
function success(label,task,program,options){const result=execute(task,program,options);assert.equal(result.status,'success',`${label}: ${result.message}`);assert.equal(result.collisions,0,label);assert.equal(result.drops,0,label);assert.equal(result.grasped,false,label);assert.equal(result.touchingHand,false,label);assert.equal(result.touchingRobot,false,label);assert.equal(result.destinationSupported,true,label);assert.equal(result.ruleEvidence.grasped,true,label);results.push({test:label,status:result.status,seconds:+result.elapsed.toFixed(2),collisions:0,drops:0});return result;}
for(const task of PROGRESSION_TASKS){const result=success(`${task.axes}-axis ${task.id}`,task,makeReferenceProgram(task),{phase:'plan'});if(task.id==='plant'){assert.ok(result.ruleEvidence.liftComplete);assert.ok(result.ruleEvidence.maxLateralDrift<.1);assert.ok(result.ruleEvidence.maxPitch<.1);}if(task.id==='bin'){assert.ok(result.ruleEvidence.liftComplete);assert.ok(result.ruleEvidence.rollComplete);}}
for(const task of PROGRESSION_TASKS)success(`Final 5-axis arm: ${task.id}`,task,makeReferenceProgram(task,{design:makeReferenceDesign(2)}),{dt:1/60});
// This three-axis arm is deliberately sized to grip the pot level at its
// exact source. Its failure is therefore an independent orientation failure,
// not a count gate, poor starting pose, reach failure, or collision.
const plant=PROGRESSION_TASKS[1],three=makeReferenceDesign(0);
three.joints[2].length=170-20-Math.sqrt(80*80-49*49)-34;
const startPose=solveGripPose(three,plant.source),close={...startPose,grip:'closed',duration:.5,name:'Grip level'};
const verticalMoves=[close];for(let y=82;y<=116;y++){try{verticalMoves.push({...solveGripPose(three,[0,y,-170]),grip:'closed',duration:.2,name:'Lift straight'});}catch{break;}}
const vertical=execute(plant,{design:three,startPose,moves:verticalMoves});
assert.equal(vertical.status,'failed');assert.match(vertical.message,/horizontal within 3/);assert.equal(vertical.collisions,0);assert.ok(vertical.ruleEvidence.grasped);assert.ok(vertical.ruleEvidence.maxPitch>3);assert.ok(!vertical.ruleEvidence.liftComplete);
results.push({test:'3 axes: straight lift changes pitch',status:'correctly rejected',reason:vertical.message});
const level=execute(plant,{design:three,startPose,moves:[close,{...startPose,angles:[0,60,-60],grip:'closed',duration:3,name:'Lift while keeping level'}]});
assert.equal(level.status,'failed');assert.match(level.message,/Lift straight up/);assert.ok(level.ruleEvidence.grasped);assert.ok(level.ruleEvidence.maxLateralDrift>2);assert.ok(level.ruleEvidence.maxPitch<.001);assert.equal(level.collisions,0);
results.push({test:'3 axes: level lift leaves guide',status:'correctly rejected',reason:level.message});
const bin=PROGRESSION_TASKS[2],four=execute(bin,makeReferenceProgram(bin,{design:makeReferenceDesign(1)}));
assert.equal(four.status,'failed');assert.match(four.message,/turn it upright while held/);assert.ok(four.ruleEvidence.grasped);assert.ok(four.ruleEvidence.liftComplete);assert.ok(!four.ruleEvidence.rollComplete);assert.equal(four.collisions,0);
results.push({test:'4 axes: no independent roll',status:'correctly rejected',reason:four.message});
const moved=makeReferenceProgram(0);moved.moves[2].base.x+=10;
assert.match(execute(0,moved).message,/base parked/);
const shifted=makeReferenceProgram(0);shifted.startPose.base.x=15;
assert.match(execute(0,shifted).message,/base position|base parked/);
const relocated=makeReferenceDesign(0);relocated.base.x=15;
assert.equal(validateProgressionDesign(relocated,0).valid,false);
const empty=makeReferenceDesign(0);empty.joints=[];
assert.equal(validateProgressionDesign(empty,0).valid,false);
assert.equal(validateProgressionDesign(makeReferenceDesign(2),0,{phase:'plan'}).valid,false);
assert.equal(validateProgressionDesign(makeReferenceDesign(2),0,{phase:'program'}).valid,true);
const probe=await testProgressionDesign(makeReferenceDesign(1),plant,{yieldFrame:async()=>{}});assert.ok(probe.valid);assert.ok(probe.program.moves.length);
const controller=new AbortController();controller.abort();assert.ok((await testProgressionDesign(makeReferenceDesign(1),plant,{signal:controller.signal})).cancelled);
console.table(results);
console.log('Progression physics: all assertions passed. Success requires contact, supported release and the declared motion constraints.');
