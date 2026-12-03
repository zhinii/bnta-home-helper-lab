import assert from 'node:assert/strict';
import {createProject,addJoint,makeMove,serializeProject,parseProject,designSignature,programSignature,
  noteProgramEdit,programCompatible,adaptTaskProgram,taskStartPose,setDraftPose,setProgramStart,
  invalidateAfterDesignEdit,invalidateProgramResults,recordMilestone,PROJECT_SCENE_REVISION} from '../dist/progression/project.js';
import {availableProgramTasks,enterTaskProgramming,advanceAfterTask,hasCurrentPass} from '../dist/progression/workflow.js';
const copy=structuredClone;
const pose=p=>({base:copy(p.design.base),angles:p.design.joints.map(j=>j.angle),grip:'open'});
function append(p,id,points){noteProgramEdit(p,id);p.programs[id].push(...points.map((point,i)=>makeMove({...point,duration:2,action:'manual'},`Move ${i+1}`,p.design)));}

const blank=createProject();blank.mode='plan';enterTaskProgramming(blank);assert.equal(blank.mode,'program');assert.deepEqual(availableProgramTasks(blank),[0,1,2]);
const blankReload=parseProject(serializeProject(blank));assert.equal(blankReload.mode,'program');assert.equal(blankReload.design.joints.length,0);
advanceAfterTask(blank);assert.equal(blank.stage,1,'A failed or unfinished experiment never locks navigation');assert.equal(blank.mode,'plan');
blank.stage=2;blank.selectedTask=2;advanceAfterTask(blank);assert.equal(blank.mode,'program');assert.equal(blank.review,true,'Only the cumulative runner can declare project completion');

const p=createProject();for(let i=0;i<3;i++)addJoint(p);p.design.tool='universal-gripper';p.mode='program';
const initial=pose(p),endpoint={...copy(initial),angles:[25,60,-55],grip:'open'};
setProgramStart(p,initial);setDraftPose(p,{...copy(initial),angles:[9,51,-44]},0);append(p,'parcel',[initial,endpoint]);
const original=copy(p.programs.parcel),originalDesign=copy(p.programDesigns.parcel);
p.results.parcel={success:true,verified:true,signature:designSignature(p.design),programSignature:programSignature(p,'parcel')};
assert(hasCurrentPass(p,'parcel'));recordMilestone(p,'parcel');
p.worldState.parcel={pose:{position:[-100,82,-130],quaternion:[0,0,0,1]}};
addJoint(p);assert.deepEqual(p.programs.parcel,original,'Adding a joint preserves every recorded value');assert.deepEqual(p.programDesigns.parcel,originalDesign);assert(!programCompatible(p,'parcel'));assert.deepEqual(p.results,{});assert(p.worldState.parcel);
assert.deepEqual(taskStartPose(p,1).angles,[25,60,-55,0],'Next editor continues the preceding endpoint; added joint begins neutral');
assert.deepEqual(p.draftPose.angles,[9,51,-44,0]);assert.deepEqual(p.startPose.angles,[0,50,-50,0]);
assert.throws(()=>noteProgramEdit(p,'parcel'),/Adapt/);
p.stage=1;p.selectedTask=1;p.mode='plan';
let reopened=parseProject(serializeProject(p));assert.equal(reopened.selectedTask,1);assert.equal(reopened.mode,'plan');assert.deepEqual(reopened.programs.parcel,original);assert.deepEqual(reopened.draftPose,p.draftPose);assert.deepEqual(reopened.worldState,p.worldState);assert(!programCompatible(reopened,'parcel'));
const adapted=adaptTaskProgram(p,'parcel');assert.equal(adapted.manualCount,2);assert(programCompatible(p,'parcel'));assert.deepEqual(p.programHistory.parcel[0].program,original);assert.deepEqual(p.programHistory.parcel[0].design,originalDesign);assert.deepEqual(p.programs.parcel.map(m=>m.id),original.map(m=>m.id));assert.deepEqual(p.programs.parcel.at(-1).angles,[25,60,-55,0]);assert(!hasCurrentPass(p,'parcel'));
assert.deepEqual(taskStartPose(p,1).angles,p.programs.parcel.at(-1).angles);
const beforeMutation=copy(p.programs.parcel);p.programs.parcel[0].angles[0]=7;assert.deepEqual(p.programHistory.parcel[0].program,original,'Archives do not alias editable moves');p.programs.parcel=beforeMutation;
p.results={parcel:{success:true,verified:true,signature:designSignature(p.design),programSignature:programSignature(p,'parcel')},plant:{success:true},bin:{success:true}};p.sequenceResult={status:'success',success:true,verified:true};
invalidateProgramResults(p,'plant');assert(p.results.parcel);assert(!p.results.plant&&!p.results.bin);assert.equal(p.sequenceResult,null);

// Guided adaptation preserves action-group order and archives the original,
// while recalculating the geometry rather than replaying stale joint angles.
const q=createProject();for(let i=0;i<3;i++)addJoint(q);q.design.tool='universal-gripper';
noteProgramEdit(q,'parcel');q.programs.parcel=[makeMove({...pose(q),action:'grasp',actionId:'grip-a',grip:'closed'},'Grip',q.design),makeMove({...pose(q),action:'lift',actionId:'lift-a',grip:'closed'},'Lift',q.design)];
const originalGuided=copy(q.programs.parcel);addJoint(q);
const guideMoves=[{...pose(q),angles:[4,60,-50,-10],action:'grasp',grip:'closed',duration:.6},{...pose(q),angles:[4,65,-50,-15],action:'lift',grip:'closed',duration:1},{...pose(q),angles:[4,70,-50,-20],action:'lift',grip:'closed',duration:1}];
const report=adaptTaskProgram(q,'parcel',{guideMoves});assert.equal(report.guidedCount,2);assert.equal(report.manualCount,0);assert.deepEqual(q.programs.parcel.map(m=>m.action),['grasp','lift','lift']);assert.deepEqual(q.programs.parcel.map(m=>m.actionId),['grip-a','lift-a','lift-a']);assert.deepEqual(q.programs.parcel.at(-1).angles,[4,70,-50,-20]);assert.deepEqual(q.programHistory.parcel[0].program,originalGuided);
q.sequenceResult={status:'success',success:true,verified:true};reopened=parseProject(serializeProject(q));assert.equal(reopened.sequenceResult.verified,false);assert.equal(reopened.sequenceResult.success,false);assert.deepEqual(reopened.programs.parcel,q.programs.parcel);assert.deepEqual(reopened.programHistory.parcel,q.programHistory.parcel);
const legacy=JSON.parse(serializeProject(q));delete legacy.sceneRevision;delete legacy.programScenes;delete legacy.programDesigns;legacy.programs.parcel=copy(q.programs.parcel);delete legacy.programHistory;
const migrated=parseProject(JSON.stringify(legacy));assert.deepEqual(migrated.programs.parcel,q.programs.parcel);assert(!programCompatible(migrated,'parcel'),'Old workcell recordings are kept but require explicit adaptation for the new house');
adaptTaskProgram(migrated,'parcel');assert(programCompatible(migrated,'parcel'));assert.equal(migrated.programScenes.parcel,PROJECT_SCENE_REVISION);

// Changing a link keeps both task programs and physical object positions, but
// invalidates all current-arm claims; malformed files remain rejected.
q.worldState.plant={pose:{position:[0,96,-170],quaternion:[0,0,0,1]}};const keep=copy(q.programs);q.design.joints[1].length+=1;invalidateAfterDesignEdit(q);assert.deepEqual(q.programs,keep);assert(q.worldState.plant);assert(!programCompatible(q,'parcel'));
const bad=JSON.parse(serializeProject(q));bad.worldState.plant.pose.quaternion=[0,0,0,0];assert.throws(()=>parseProject(JSON.stringify(bad)),/rotation/);
const mismatch=JSON.parse(serializeProject(q));mismatch.programs.parcel[0].angles.pop();assert.throws(()=>parseProject(JSON.stringify(mismatch)),/number of joints/);
console.log('PASS open navigation, incomplete save/open, retained recordings, explicit adaptation/history, continuous endpoints, drafts/world state, stale result invalidation and numeric file validation.');
