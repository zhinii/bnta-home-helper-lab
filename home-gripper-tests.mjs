import assert from 'node:assert/strict';
import {initHomePhysics,createHomeRun,BasketSimulation,DoorSimulation} from './dist/home/engine.js';
import {TaskSimulation} from './dist/studio/simulation.js';
import {gripperMesh,gripCandidate,gripState,GRIPPER_TYPE,GRIPPER,gripperBoxes,createGripperVisual} from './dist/studio/gripper.js';
import {Box3} from './dist/vendor/three.module.js';
import {HOME_TASKS} from './dist/home/world-data.js';
import {createProject,normalizeProject,makeMove,programFingerprint} from './dist/home/project.js';
import {samePose,recordedPose,updateRecordedPose,insertWaitAfter} from './dist/home/workflow.js';
await initHomePhysics();
// Manufactured edge and pad details must fit the existing physical boxes, so
// the polished visual never promises clearance that the simulator rejects.
const visual=createGripperVisual();
for(const gap of [GRIPPER.openGap,30,GRIPPER.closedGap]){
 visual.update('open',gap);visual.group.updateMatrixWorld(true);const boxes=gripperBoxes(gap);
 for(const part of visual.group.children){
  const physical=boxes.find(b=>b.id===part.name)||boxes[0],bounds=new Box3().setFromObject(part);
  for(let i=0;i<3;i++){assert(bounds.min.getComponent(i)>=physical.position[i]-physical.size[i]/2-.001,`${part.name} fits its contact envelope`);assert(bounds.max.getComponent(i)<=physical.position[i]+physical.size[i]/2+.001,`${part.name} fits its contact envelope`);}
 }
}
visual.dispose();
const mesh=gripperMesh(),floor={name:'floor test',center:[0,-2,0],size:[1000,4,1000]};
const rot=[-Math.SQRT1_2,0,0,Math.SQRT1_2];
for(const id of ['plant','parcel','bin']){
 const t=HOME_TASKS.find(t=>t.id===id),sc={...t.scenario,source:[0,t.scenario.objectDimensions[1]/2,0],sourceQuaternion:[0,0,0,1],sourceSurfaceY:0,target:[100,t.scenario.objectDimensions[1]/2,0],targetSurfaceY:0,sourceSupportNames:['floor test'],destinationSupportNames:['floor test']};
 const sim=new TaskSimulation({scenario:sc,colliders:[floor],handMesh:mesh});
 const h={position:[0,sc.source[1],34],quaternion:rot};sim.setHandPose(h,true);sim.step(.1);
 assert.equal(sim.setGripperState('closed').valid,true,id+' fits');
 for(let i=0;i<240;i++){sim.setHandPose({position:[0,h.position[1]+Math.min(1,i/120)*45,34],quaternion:rot});sim.step(1/120);}
 assert(sim.objectPose.position[1]>sc.source[1]+40,id+' lifts');assert(sim.metrics.grasped);
 sim.setGripperState('open');assert.equal(sim.metrics.grasped,false);
 sim.dispose();
 const miss=new TaskSimulation({scenario:sc,colliders:[floor],handMesh:mesh});miss.setHandPose({position:[100,80,80],quaternion:rot},true);assert.equal(miss.setGripperState('closed').valid,false,id+' cannot grasp remotely');assert.equal(miss.metrics.grasped,false);miss.dispose();
}
const p=createProject();assert.equal(p.design.tool,GRIPPER_TYPE);p.design.joints=[{id:'j',name:'Link 1',axis:'y',length:20,width:8,angle:0,min:-180,max:180}];p.baseChosen=p.basePlaced=true;p.stage='program';
const open={base:p.design.base,angles:[0],grip:'open'},closed={...open,grip:'closed'};
p.programs.bin=[makeMove(open),makeMove(closed)];
assert(!samePose(open,closed));const action=makeMove(open);assert.notEqual(programFingerprint([action]),programFingerprint([{...action,grip:'closed'}]));
assert.equal(recordedPose(p.programs.bin,1).grip,'closed');assert.equal(normalizeProject(p).programs.bin[1].grip,'closed');assert.equal(normalizeProject(p).stage,'program');
const edit=makeMove(open);assert(updateRecordedPose(edit,closed,'Close'));assert.equal(edit.grip,'closed');insertWaitAfter(p.programs.bin,1);assert.equal(p.programs.bin[2].grip,'closed');
const bad=structuredClone(p);bad.programs.bin[0].grip='magic';assert.throws(()=>normalizeProject(bad),/Open or Close/);
console.log('PASS: universal grip on all three shapes, physical lift and release, no remote pickup, recorded open/close, edit/wait/Save/Open and invalid action rejection');

// A carried object's top can hit a beam even while the jaws clear underneath.
const plant=HOME_TASKS.find(t=>t.id==='plant').scenario;
const obstacle={name:'overhead beam',center:[60,66,0],size:[4,4,60]};
const held=new TaskSimulation({scenario:{...plant,source:[0,11,0],sourceSurfaceY:0,sourceSupportNames:['floor test'],destinationSupportNames:['floor test']},colliders:[floor,obstacle],handMesh:mesh});
held.setHandPose({position:[0,11,34],quaternion:rot},true);held.step(.1);assert(held.setGripperState('closed').valid);
for(let i=0;i<240;i++){held.setHandPose({position:[0,11+Math.min(1,i/120)*45,34],quaternion:rot});held.step(1/120);}
for(let i=0;i<240;i++){held.setHandPose({position:[Math.min(1,i/200)*75,56,34],quaternion:rot});held.step(1/120);}
assert(held.metrics.collisions>0,'held objects cannot pass through obstacles without a failure');held.dispose();
console.log('PASS: carried-object collision detection');
