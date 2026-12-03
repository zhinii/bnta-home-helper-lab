import assert from 'node:assert/strict';
import {TOOL_CHOICES,TOOL_REVISION,toolParts,matchingToolChoice,toolGuidance} from './dist/home/tool-choices.js';
import {createProject,normalizeProject} from './dist/home/project.js';
import {initHandCAD,buildHand,binarySTL} from './dist/studio/hand-cad.js';
await initHandCAD();
for(const t of TOOL_CHOICES){
 const parts=toolParts(t.id),hand=buildHand(parts,{strict:true});
 assert(hand.valid);assert.equal(hand.components,1);assert.deepEqual(hand.warnings,[]);assert(binarySTL(hand).byteLength>84);
 const choice={id:t.id,revision:TOOL_REVISION},p=createProject();p.design.parts=parts;p.toolChoice=choice;
 assert.deepEqual(normalizeProject(p).toolChoice,choice);assert.deepEqual(normalizeProject(p).design.parts,parts.map(({id,type,operation,position,size,rotation})=>({id,type,operation,position,size,rotation})));
 const canonical=normalizeProject(p).design.parts,original=structuredClone(parts);parts[0].size[0]+=1;
 assert.equal(matchingToolChoice(choice,parts),null,'Edited geometry must not claim preset fit');
 assert.deepEqual(toolParts(t.id),original,'Selections are independent copies');
 for(const size of [.8,1,1.15]){
  const old=createProject();old.design.parts=original;old.toolChoice={id:t.id,size};
  assert.equal(normalizeProject(old).toolChoice,null,'Old names must not claim new geometry');
  assert.deepEqual(normalizeProject(old).design.parts,canonical,'Old tools are retained without regeneration');
 }
}
assert.match(toolGuidance({id:'fork'},'bin').title,/needs a hook/);
assert.match(toolGuidance({id:'hook'},'plant').title,/support/);
assert.match(toolGuidance(null,'plant').title,/saved or edited/);
// Fit constraints at the scene scale: base diameter 16, 25-wide box hand holes.
const fork=toolParts('fork'),l=fork.find(p=>p.id==='left-tine'),r=fork.find(p=>p.id==='right-tine');
const gap=r.position[0]-r.size[0]/2-l.position[0]-l.size[0]/2;
const outside=r.position[0]+r.size[0]/2-l.position[0]+l.size[0]/2;
assert(gap>16&&gap<24);assert(outside<25);assert(l.size[2]<6);
console.log('PASS all fixed tools: connected solids, STL export, object clearances, fit guidance, independent copies, current and legacy save/open.');
