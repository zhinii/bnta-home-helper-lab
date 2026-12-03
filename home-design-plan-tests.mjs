import assert from 'node:assert/strict';
import {standardBase,starterArm,prepareDesignPlan,normalizeDesignPlan,selectDesignTask,markTaskReviewed,previewForTask,planTaskIndexToTaskId,DESIGN_TASK_IDS,PLAN_REACH_DISTANCE} from './dist/home/design-plan.js';
import {createProject,normalizeProject} from './dist/home/project.js';
import {HOME_START,HOME_TASKS,HOME_COLLIDERS} from './dist/home/world-data.js';
import {initHomePhysics,checkInitialRobotPose} from './dist/home/engine.js';
import {gripperMesh} from './dist/studio/gripper.js';
import {forwardKinematics,createRobot} from './dist/studio/robot.js';

const p=createProject();prepareDesignPlan(p);assert(p.baseChosen&&p.basePlaced);assert.equal(p.design.base.driveType,'omni');assert.deepEqual(p.design.base,standardBase());assert.equal(p.design.joints.length,0,'first planning view contains only the supplied base');
const initial=structuredClone(p.design);prepareDesignPlan(p);assert.deepEqual(p.design,initial,'re-entering does not reset the robot');
const blank=createRobot(p.design,gripperMesh());assert.equal(blank.group.getObjectByName('Universal gripper'),undefined,'empty base has no floating gripper');assert.equal(blank.group.getObjectByName('Tool mounting plate'),undefined,'empty base has no unattached mounting plate');assert(!forwardKinematics(p.design).bodies.some(b=>b.kind==='mount'),'empty base also has no physical tool mount');blank.dispose();
p.design.joints=starterArm();
p.design.joints[0].length=92;p.design.joints[1].axis='z';const edited=structuredClone(p.design);
for(let i=0;i<3;i++){selectDesignTask(p,i);markTaskReviewed(p);assert.deepEqual(p.design,edited,'same arm carries through every task');assert.equal(p.designPlan.task,i);assert.equal(p.designPlan.pose,'pickup');}
assert.deepEqual(p.designPlan.reviewed,[true,true,true]);assert.deepEqual(p.results,{},'review is not task success');assert(Object.values(p.programs).every(m=>m.length===0));
assert.deepEqual(normalizeDesignPlan(JSON.parse(JSON.stringify(p.designPlan))),p.designPlan,'planning preferences survive serialization');
p.stage='explore';p.designPlan.view='top';p.designPlan.pose='place';const reopened=normalizeProject(JSON.parse(JSON.stringify(p)));prepareDesignPlan(reopened);assert.deepEqual(reopened.design,p.design,'saved editable robot survives reopening');assert.deepEqual(reopened.designPlan,{...p.designPlan,task:0},'view, pose and review history survive; the task follows the active package arm');
p.design.joints=[];prepareDesignPlan(p);assert.equal(p.design.joints.length,0,'deliberately deleting all links does not add a starter again');
const legacy=createProject();legacy.design.tool=undefined;legacy.design.parts=[{id:'old'}];legacy.design.joints=[{id:'own',length:88,axis:'y',angle:10}];const before=structuredClone(legacy.design);prepareDesignPlan(legacy);assert.deepEqual(legacy.design,before,'older student geometry and tool preserved');assert.equal(legacy.baseChosen,false,'legacy placement is not silently accepted');
const previouslyPlaced=createProject();previouslyPlaced.baseChosen=previouslyPlaced.basePlaced=true;previouslyPlaced.design.base.x=123;prepareDesignPlan(previouslyPlaced);assert.equal(previouslyPlaced.design.base.x,123);assert.equal(previouslyPlaced.design.joints.length,0);
assert.deepEqual(normalizeDesignPlan({task:99,view:'wrong',pose:'hidden',reviewed:['yes',true,1],initialized:1}),{task:0,view:'side',pose:'pickup',reviewed:[false,true,false],initialized:false});
assert.throws(()=>selectDesignTask(p,-1),/Choose/);assert.throws(()=>markTaskReviewed(p,3),/Choose/);
const b=standardBase(),j=starterArm();b.x=999;j[0].length=999;assert.equal(standardBase().x,HOME_START.x);assert.equal(starterArm()[0].length,70,'helpers never share mutable arrays');
for(let index=0;index<3;index++)for(const pose of ['pickup','place']){
 const f=previewForTask(index,pose),t=HOME_TASKS.find(t=>t.id===DESIGN_TASK_IDS[index]);
 assert.equal(planTaskIndexToTaskId(index),t.id);assert.deepEqual(f.objectDimensions,t.scenario.objectDimensions);assert(Math.abs(f.point[0])<1e-6);assert(Math.abs(f.point[2]+PLAN_REACH_DISTANCE)<1e-6);assert.equal(f.point[1],(pose==='place'?t.target:t.source)[1]);assert.equal(f.surfaceHeight,pose==='place'?t.scenario.targetSurfaceY:t.scenario.sourceSurfaceY);
 assert.equal(f.exampleBase.driveType,'omni');assert.match(f.note,/Example stopping position/);
 for(const c of f.supports)assert.deepEqual(c.size,HOME_COLLIDERS.find(original=>original.name===c.name&&original.size.every((v,i)=>v===c.size[i])).size);
 const saved=JSON.stringify(p.design);previewForTask(index,pose);assert.equal(JSON.stringify(p.design),saved);
}
await initHomePhysics();const fresh=createProject();prepareDesignPlan(fresh);const blankCheck=checkInitialRobotPose({design:fresh.design,handMesh:gripperMesh(),task:HOME_TASKS[0]});assert.equal(blankCheck.valid,false);assert.match(blankCheck.message,/Add at least one arm link/);
fresh.design.joints=starterArm();const check=checkInitialRobotPose({design:fresh.design,handMesh:gripperMesh(),task:HOME_TASKS[0]});assert.equal(check.valid,true,check.message);assert(forwardKinematics(fresh.design).tip[1]>100);
console.log('PASS iterative design plan: base-only start, no detached tool, blank-arm program gate, no reset across tasks, legacy preservation and isolated real-dimension previews.');
