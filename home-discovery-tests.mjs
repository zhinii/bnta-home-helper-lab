import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createProject,normalizeProject} from './dist/home/project.js';
import {selectedTaskIndices,nextTaskIndex,previousTaskIndex,normalizeDiscovery} from './dist/home/lesson.js';
import {initHandCAD,buildHand} from './dist/studio/hand-cad.js';
import {toolParts,TOOL_CHOICES} from './dist/home/tool-choices.js';
import {createHome} from './dist/home/world.js';
const fresh=createProject();assert.deepEqual(selectedTaskIndices(fresh),[0,1,2,3]);assert.equal(fresh.baseChosen,false);assert.equal(fresh.design.joints.length,0);
for(const [found,expected] of [[['bin'],[0]],[['plant'],[1]],[['parcel'],[2,3]],[['bin','parcel'],[0,2,3]],[['plant','bin','parcel'],[0,1,2,3]]]){
 const p={...createProject(),discovery:{found,notes:Object.fromEntries(found.map(id=>[id,'My own explanation'])),reviewed:true}};assert.deepEqual(selectedTaskIndices(p),expected);
 for(let i=0;i<expected.length;i++){p.activeTask=expected[i];assert.equal(previousTaskIndex(p),expected[i-1]??null);assert.equal(nextTaskIndex(p),expected[i+1]??null);}
 const reopened=normalizeProject(p);assert.deepEqual(reopened.discovery.notes,p.discovery.notes);assert.deepEqual(selectedTaskIndices(reopened),[0,1,2,3]);assert.equal(reopened.activeTask,0);
}
assert.throws(()=>normalizeDiscovery({found:['cup']}));assert.deepEqual(normalizeDiscovery({found:['plant','plant'],notes:{plant:'x'},reviewed:false}).found,['plant']);
const legacy=JSON.parse(fs.readFileSync('qa/house-reference.robot.json','utf8'));delete legacy.discovery;assert.deepEqual(selectedTaskIndices(normalizeProject(legacy)),[0,1,2,3]);
const incomplete={...legacy,discovery:{found:['plant'],notes:{plant:'Needs light'},reviewed:false}};assert.deepEqual(selectedTaskIndices(normalizeProject(incomplete)),[0,1,2,3]);assert.equal(normalizeProject(incomplete).discovery.reviewed,true);
const home=createHome();assert.deepEqual([...new Set(home.guides.children.map(o=>o.userData.taskId))].sort(),['bin','door','parcel','plant']);
assert.deepEqual(home.discoveryCues.children.map(o=>o.userData.taskId).sort(),['bin','parcel','plant'],'Only pickup objects receive discovery cues');
assert.equal(home.objects.door.userData.movable,false,'Door access is not a fourth pickup task');
for(const id of ['bin','plant','parcel'])assert.equal(home.objects[id].userData.movable,true);
home.setDiscovery(true,['plant']);
for(const cue of home.discoveryCues.children){
 assert.equal(cue.userData.selected.visible,cue.userData.taskId==='plant');
 assert(cue.children[0].material.depthTest,'Cues must not show through walls');
}
home.setDiscovery(false);assert.equal(home.discoveryCues.visible,false,'Exploration hints disappear during robot execution');
home.dispose();
await initHandCAD();for(const t of TOOL_CHOICES){const h=buildHand(toolParts(t.id),{strict:true});assert.equal(h.valid,true,`${t.id} printable`);assert.equal(h.components,1);assert.deepEqual(h.warnings,[]);}
console.log('PASS legacy discovery utilities, assigned-task migration, notes preservation, task guide tags and connected fixed tools without geometry warnings.');

const {matchObservedObject,observationAction}=await import('./dist/home/lesson.js');
for(const [id,names]of Object.entries({bin:['bin','Trash can','garbage can','recycling bin','dustbin','垃圾桶'],plant:['flowers','a plant','flowerpot','potted plants','花盆'],parcel:['cardboard box','a package','parcel','delivery','快递']}))for(const name of names)assert.equal(matchObservedObject(name),id,name);
for(const name of ['', 'sofa','front door','a box and a flower pot'])assert.equal(matchObservedObject(name),null);
assert.deepEqual(observationAction([],false),{label:'Name an object',action:'identify'},'Empty first step opens identification instead of a disabled continuation');
assert.equal(observationAction([],true).action,'save');assert.equal(observationAction(['plant'],true).action,'save');assert.equal(observationAction(['plant'],false).action,'continue');
console.log('PASS first-step actions, English/Chinese object names, and no automatic task selection.');
