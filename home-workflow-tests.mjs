import assert from 'node:assert/strict';
import {createNavigationGate,programSelection,recordedPose,saveDiscoveryIdea} from './dist/home/workflow.js';
import {createProject,normalizeProject} from './dist/home/project.js';
import {readFileSync} from 'node:fs';

let time=0;
const allow=createNavigationGate(()=>time);
assert.equal(allow({detail:1}),true);
time=100;assert.equal(allow({detail:2}),false,'Double click must not skip the next stage');
time=200;assert.equal(allow({detail:0}),false,'Rapid keyboard activation must not skip stages');
time=500;assert.equal(allow({detail:1}),true,'A deliberate next press works');
time=1000;assert.equal(allow({detail:1}),true);

for(const [index,count,selected,page] of [[6,6,5,0],[6,7,6,1],[5,7,5,0],[0,0,0,0],[-1,7,0,0],[999,13,12,2]]) {
  assert.deepEqual(programSelection(index,count),{selectedMove:selected,page});
}
const saved={base:{x:1,z:2,yaw:3},angles:[10,20]};
const restored=recordedPose([saved],0,{base:{},angles:[]});
assert.deepEqual(restored,saved);
restored.base.x=99;restored.angles[0]=99;
assert.equal(saved.base.x,1);assert.equal(saved.angles[0],10,'Editing a preview cannot mutate the recorded point');
assert.deepEqual(recordedPose([],-1,saved),saved);

const completed=normalizeProject(JSON.parse(readFileSync('qa/house-reference.robot.json','utf8')));
const results=JSON.stringify(completed.results),programs=JSON.stringify(completed.programs),active=completed.activeTask;
assert.equal(saveDiscoveryIdea(completed,'bin','The bin is on its side.'),false);
assert.equal(JSON.stringify(completed.results),results,'Rewording an observation preserves verified work');
assert.equal(JSON.stringify(completed.programs),programs);assert.equal(completed.activeTask,active);
const fresh=createProject();fresh.discovery={found:[],notes:{},reviewed:false}; // Legacy observation utility.
assert.equal(saveDiscoveryIdea(fresh,'parcel','Bring it inside'),true);
assert.equal(fresh.activeTask,3,'Delivery starts directly with the package');
assert.deepEqual(fresh.discovery.found,['parcel']);assert.equal(fresh.discovery.reviewed,false);
assert.equal(saveDiscoveryIdea(fresh,'bin',''),true,'An object selection needs no written problem');
assert.equal(saveDiscoveryIdea(fresh,'bin',''),false,'Repeated selection is idempotent');
assert.deepEqual(fresh.discovery.found,['parcel','bin']);
console.log('PASS rapid navigation, program selection boundaries, cancel pose isolation, observation preservation, fresh delivery plan.');

const {samePose,reachableTasks,updateRecordedPose}=await import('./dist/home/workflow.js');
const pose={base:{x:10,z:20,yaw:180},angles:[71.345678,0]};
assert.equal(samePose(pose,{...pose,base:{...pose.base,yaw:-180}}),true,'Heading wrap is not a pose edit');
assert.equal(samePose(pose,{...pose,angles:[71.445678,0]}),false);
const point={...structuredClone(pose),name:'Approach rim',id:'original',duration:1.23456};
const original=JSON.stringify(point);
for(let i=0;i<3;i++)assert.equal(updateRecordedPose(point,structuredClone(pose),'Hold'),false);
assert.equal(JSON.stringify(point),original,'Repeated unchanged updates preserve exact values and names');
assert.equal(updateRecordedPose(point,{...pose,angles:[72,0]},'Arm'),true);
assert.equal(point.name,'Arm');assert.equal(point.duration,1.23456);
const tasks=createProject();tasks.discovery.found=['parcel'];
assert.deepEqual(reachableTasks(tasks),[3],'The package requires no door program');tasks.results.door={success:true};
assert.deepEqual(reachableTasks(tasks),[3],'A legacy door result does not create another task');tasks.discovery.found=['bin','plant','parcel'];
assert.deepEqual(reachableTasks(tasks),[0]);tasks.results.bin={success:true};
assert.deepEqual(reachableTasks(tasks),[0,1]);tasks.results.plant={success:true};
assert.deepEqual(reachableTasks(tasks),[0,1,3]);
console.log('PASS unchanged edit preservation, wrapped headings, completed task access and package access without a door prerequisite.');
