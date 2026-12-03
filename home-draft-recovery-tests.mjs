import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createProject,normalizeProject,designFingerprint,programFingerprint} from './dist/home/project.js';
import {finishTaskTest} from './dist/home/workflow.js';
const fixture=JSON.parse(fs.readFileSync('qa/house-reference.robot.json','utf8'));
const p=normalizeProject(fixture);p.stage='program';p.activeTask=0;
const pose=structuredClone(p.programs.bin[0]);pose.angles[0]=90;
const draft={kind:'program',taskId:'bin',pose,origin:p.programs.bin[0],editingId:null,insertAfterId:null,selectedJoint:0,mode:'arm',designFingerprint:designFingerprint(p.design),programFingerprint:programFingerprint(p.programs.bin)};
const points=JSON.stringify(p.programs),results=JSON.stringify(p.results);
for(const edit of [{editingId:null,insertAfterId:null},{editingId:p.programs.bin[0].id,insertAfterId:null},{editingId:null,insertAfterId:p.programs.bin.at(-1).id}]){
 const reopened=normalizeProject({...p,draft:{...draft,...edit}});
 assert.equal(reopened.draft.pose.angles[0],90);assert.equal(reopened.draft.editingId,edit.editingId);assert.equal(reopened.draft.insertAfterId,edit.insertAfterId);
 assert.equal(JSON.stringify(reopened.programs),points);assert.equal(JSON.stringify(reopened.results),results,'An unfinished edit cannot revoke completion');
}
for(const bad of [{taskId:'parcel'},{designFingerprint:'wrong'},{programFingerprint:'wrong'},{editingId:'gone'},{insertAfterId:'gone'},{selectedJoint:99},{pose:{...pose,angles:[NaN]}}]){
 const reopened=normalizeProject({...p,draft:{...draft,...bad}});assert.equal(reopened.draft,null);assert.equal(JSON.stringify(reopened.programs),points);assert.match(reopened.notice,/draft/);
}
const first=createProject();first.draft={kind:'observation',objectId:null,name:'flower pot',note:'Move it by the window'};
assert.deepEqual(normalizeProject(first).draft,first.draft);
assert.deepEqual(normalizeProject(first).discovery.found,['bin','plant','parcel'],'Tasks stay assigned independently of a legacy unfinished idea');
const states=structuredClone(p.results);
for(const status of ['running','paused','cancelled'])assert.equal(finishTaskTest(p,status,null),false);
assert.deepEqual(p.results,states,'Starting/stopping a replay preserves previous results');
assert.equal(finishTaskTest(p,'failed',null),true);assert.deepEqual(p.results,{});
p.results=structuredClone(states);p.activeTask=2;
const replacement=structuredClone(states.door);assert.equal(finishTaskTest(p,'success',replacement),true);
assert.deepEqual(Object.keys(p.results),['bin','plant','door']);assert.deepEqual(p.results.door,replacement);
console.log('PASS new/edit/insert drafts, invalid draft isolation, observation persistence, cancelled replay preservation and terminal result invalidation.');
