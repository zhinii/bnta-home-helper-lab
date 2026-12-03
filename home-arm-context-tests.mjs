import assert from 'node:assert/strict';
import {armDiagramGeometry,armDiagramMarkup,taskReferenceGeometry,solveDiagramDrag} from './dist/home/arm-diagram.js';
import {previewForTask,standardBase} from './dist/home/design-plan.js';
import {forwardKinematics} from './dist/studio/robot.js';

const blank={base:standardBase(),joints:[],parts:[],tool:'universal-gripper'};
const arm={...structuredClone(blank),joints:[{id:'first',name:'Link 1',axis:'x',length:85,angle:35,width:10,min:-180,max:180}]};
const before=JSON.stringify(arm);
for(let task=0;task<3;task++)for(const pose of ['pickup','place'])for(const view of ['side','top']){
 const context=previewForTask(task,pose),g=armDiagramGeometry(arm,{view,context}),markup=armDiagramMarkup(arm,{view,context});
 const object=g.reference.find(r=>r.kind==='object');assert(object,'task object drawn beside the arm');
 assert(g.reference.filter(r=>r.kind==='support').length===context.supports.length,'all actual supports appear');
 assert(markup.includes(pose==='place'?'Finish: ':'Start: '));
 assert(!/NaN|undefined/.test(markup));
 assert(markup.includes('20 cm'),'explicit scale reference');
 for(const p of [...g.points,...g.reference.flatMap(r=>r.points)]){assert(p[0]>=74&&p[0]<=526,'horizontal fit includes object and furniture');assert(p[1]>=65&&p[1]<=249,'vertical fit leaves room for labels and controls');}
 const objectYs=object.vertices.map(p=>p[1]);assert(Math.abs(Math.min(...objectYs)-context.surfaceHeight)<1e-6,'object rests exactly on its source or destination support');
 const span20=g.project([0,0,-20])[0]-g.project([0,0,0])[0];assert(Math.abs(span20-g.frame.scale*20)<1e-9,'object, arm, and ruler share centimetre scale');
 const empty=armDiagramMarkup(blank,{view,context});assert(!empty.includes('data-arm-gripper'),'no gripper attached to an empty base');assert(empty.includes('data-arm-mount'));assert(empty.includes('Add your first link here'));
 assert(!armDiagramGeometry(blank,{view,context}).toolLines.length);
 assert(markup.includes('data-arm-gripper'),'gripper appears on the attached arm');
}
assert.equal(JSON.stringify(arm),before,'rendering task references never edits the student robot');
const source=taskReferenceGeometry(previewForTask(0,'pickup')).find(r=>r.kind==='object');
const goal=taskReferenceGeometry(previewForTask(0,'place')).find(r=>r.kind==='object');
assert.equal(Math.round(Math.max(...source.vertices.map(p=>p[1]))),30,'fallen bin height reflects its rotation');
assert.equal(Math.round(Math.max(...goal.vertices.map(p=>p[1]))),40,'upright bin is visibly upright');
const context=previewForTask(1,'place'),g=armDiagramGeometry(arm,{context}),longer=structuredClone(arm);longer.base={...arm.base,x:0,y:0,z:0,yaw:0};longer.joints[0].length=120;
const target=g.project(forwardKinematics(longer).tip);
assert.equal(solveDiagramDrag(arm,0,'length',target,{frame:g.frame}),120,'context framing preserves exact link drag scale');
console.log('PASS 12 task/view/pose contexts, true supported object positions, upright bin, shared cm scale, viewport fit, base-only start, retained design, and correctly scaled editing.');
