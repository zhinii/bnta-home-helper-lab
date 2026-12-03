import assert from 'node:assert/strict';
import fs from 'node:fs';
import {TASK_BRIEFS,briefForTask,briefingStep} from './dist/home/briefing.js';
import {createProject,normalizeProject} from './dist/home/project.js';
import {selectedTaskIndices} from './dist/home/lesson.js';
import {reachableTasks} from './dist/home/workflow.js';
const fresh=createProject();
assert.deepEqual(selectedTaskIndices(fresh),[3,1,0]);
assert.deepEqual(reachableTasks(fresh),[3],'A given task is not a completed task');
assert.equal(fresh.baseChosen,false);assert.equal(fresh.basePlaced,false);
assert.deepEqual(fresh.design.joints,[]);assert.deepEqual(fresh.design.parts,[]);assert.deepEqual(fresh.results,{});
assert.deepEqual(TASK_BRIEFS.map(b=>b.id),['parcel','plant','bin']);
assert.deepEqual(TASK_BRIEFS.map(b=>b.taskIndex),[3,1,0]);assert.equal(briefForTask(2).id,'parcel','Door belongs to the delivery briefing');
assert.equal(TASK_BRIEFS[2].size,'30 × 28 × 40 cm');
assert.match(TASK_BRIEFS[1].sizeKey,/Pot only.*16 cm/);assert.match(TASK_BRIEFS[1].goal,/85 cm/);
assert.match(TASK_BRIEFS[0].goal,/70 cm/);assert.match(TASK_BRIEFS[0].action,/front door stays open/);
assert.equal(briefingStep(0,-1),0);assert.equal(briefingStep(2,1),2);
let step=0;step=briefingStep(step,1);assert.equal(step,1);step=briefingStep(step,1);assert.equal(step,2);step=briefingStep(step,-1);assert.equal(step,1);
const fixture=JSON.parse(fs.readFileSync('qa/generic-fork-reference.robot.json','utf8'));
for(const found of [[],['plant'],['parcel']]){
 const legacy={...fixture,discovery:{found,notes:{plant:'A note from an older lesson'},reviewed:false}};
 const reopened=normalizeProject(legacy);assert.deepEqual(selectedTaskIndices(reopened),[3,1,0]);
 assert.deepEqual(reopened.design,fixture.design);assert.deepEqual(reopened.programs,fixture.programs);
 assert.equal(Object.keys(reopened.results).length,0);assert.equal(reopened.stage,'explore');
}
fresh.design.joints.push({id:'test'});fresh.introIndex=2;fresh.results.bin={success:true};
const another=createProject();assert.deepEqual(another.design.joints,[]);assert.equal(another.introIndex,0);assert.deepEqual(another.results,{});
console.log('PASS assigned jobs, package/pot/bin order, empty new robot, task dimensions, bounded walkthrough navigation, legacy imports, new-order re-test and isolated fresh projects.');
