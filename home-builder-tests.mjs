import assert from 'node:assert/strict';
import {readBuilderNumber,newBuilderJoint,newBuilderPart,renderBuilder} from './dist/home/builder.js';
import {initHandCAD,buildHand} from './dist/studio/hand-cad.js';

// Regression: invalid input is rejected as a complete edit; it must not become 30.
for (const value of ['300','', ' ', 'not a number', 'Infinity','-1']) {
  assert.equal(readBuilderNumber(value,20,220,'Length').ok,false,`Reject ${JSON.stringify(value)}`);
}
assert.deepEqual(readBuilderNumber('35.5',20,220),{ok:true,value:35.5});
assert.deepEqual(readBuilderNumber('-90',-180,180),{ok:true,value:-90});
assert.equal(readBuilderNumber('9',10,220,'Ring width').ok,false);
assert.equal(readBuilderNumber('220',20,220).value,220);

// A default driveType is not a student choice until the explicit base decision.
const baseContainer = {innerHTML:'',querySelectorAll:() => []};
const baseOptions = {design:{base:{driveType:'omni'},joints:[],parts:[]},mode:'base',onChange:() => {}};
renderBuilder(baseContainer,{...baseOptions,baseChosen:false});
assert.equal((baseContainer.innerHTML.match(/aria-pressed="true"/g) || []).length,0);
renderBuilder(baseContainer,{...baseOptions,baseChosen:true});
assert.equal((baseContainer.innerHTML.match(/aria-pressed="true"/g) || []).length,1);
assert.match(baseContainer.innerHTML,/data-base="omni" aria-pressed="true"/);

const joints = Array.from({length:7},(_,i) => newBuilderJoint(i));
assert.equal(new Set(joints.map(j => j.id)).size,7);
assert.equal(joints[0].axis,'x');
assert.equal(joints[0].length,70,'First explicit addition starts with a useful shoulder link');
assert.ok(joints.every(j => j.length >= 20 && j.angle >= j.min && j.angle <= j.max));
assert.deepEqual(joints.map(j=>j.width),[22,18,14,12,12,12,12],'Starter links become slimmer toward the tool');
await initHandCAD();
for (const type of ['box','wedge','cylinder','ring']) {
  const part = newBuilderPart(type);
  assert.equal(part.position[1] - part.size[1] / 2,10,'Shape starts at the protected plate overlap edge');
  assert.equal(part.position[2] - part.size[2] / 2,0,'Shape starts on the print bed');
  assert.equal(part.operation,'add');
  assert.equal(part.type,type);
  const mesh = buildHand([part]);
  assert.equal(mesh.valid,true,`${type} creates a valid student tool`);
  assert.equal(mesh.components,1,`${type} joins the mounting plate`);
}
console.log('Home builder: numeric input regression and connected starter-shape checks passed.');

// Range input previews every intermediate position before mouse-up; one change
// commits the final value. This prevents the original release-only movement.
const inputNode=value=>({value:String(value),handlers:{},addEventListener(event,fn){this.handlers[event]=fn;},setAttribute(){},blur(){this.handlers.blur?.();}});
const elements=new Map();for(const [key,value]of [['length',65],['angle',60]]){elements.set(`[data-number="${key}"]`,inputNode(value));elements.set(`[data-range="${key}"]`,inputNode(value));}
const fake={innerHTML:'',querySelectorAll:()=>[],querySelector(selector){if(!elements.has(selector))elements.set(selector,{dataset:{restingMessage:''},classList:{add(){},remove(){}}});return elements.get(selector);}};
const previewEvents=[],commits=[];
renderBuilder(fake,{design:{joints:[newBuilderJoint(1)]},mode:'arm',selectedJoint:0,onPreview:(key,value)=>previewEvents.push([key,value]),onChange:fn=>commits.push(fn)});
for(const key of ['angle','length']){const range=elements.get(`[data-range="${key}"]`);for(const value of [70,80,90]){range.value=String(value);range.handlers.input();}assert.deepEqual(previewEvents.slice(-3),[[key,70],[key,80],[key,90]]);assert.equal(commits.length,key==='angle'?0:1);range.handlers.change();range.handlers.blur();}
assert.equal(commits.length,2,'Each drag produces one committed edit, not one per frame');
console.log('PASS live range previews before release and one commit per drag.');
