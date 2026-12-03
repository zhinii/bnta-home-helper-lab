import assert from 'node:assert/strict';
import {forwardKinematics} from './dist/studio/robot.js';
import {armDiagramGeometry,diagramCapabilities,solveDiagramDrag,armDiagramMarkup} from './dist/home/arm-diagram.js';
const base={x:123,y:0,z:-77,yaw:85,mobile:true,profile:'standard',driveType:'omni'};
const joint=(axis='x',length=100,angle=0)=>({id:crypto.randomUUID(),name:'Joint',axis,length,angle,min:-180,max:180,width:8});
const design=(joints=[joint()])=>({base:{...base},joints,parts:[],tool:'universal-gripper'});
const close=(a,b,msg)=>assert(Math.abs(a-b)<.15,`${msg}: ${a} vs ${b}`);
const local=d=>({...d,base:{...d.base,x:0,y:0,z:0,yaw:0,mobile:true}});
for(const view of ['side','top']){
 const d=design([joint('y',35,27),joint('x',70,62),joint('x',50,-39)]),g=armDiagramGeometry(d,{view}),fk=forwardKinematics(local(d));
 assert.deepEqual(g.nodes,[...fk.joints.map(j=>j.position),fk.tip]);assert.equal(g.root[1],g.project([0,32,0])[1]);
 assert.equal(g.frame.scale>0,true);assert(g.points.every(p=>p.every(Number.isFinite)));assert.equal(g.points.length,4);
 const moved=structuredClone(d);moved.base={...moved.base,x:-500,z:220,yaw:-170};assert.deepEqual(armDiagramGeometry(moved,{view}).points,g.points,'standard base diagram isolates geometry from house navigation');
 const markup=armDiagramMarkup(d,{view,selected:1});assert(markup.includes('data-arm-select="1"'));assert(markup.includes('70 cm'));assert(markup.includes('Standard base'));assert(markup.includes('role="slider"'));assert(!/NaN|undefined/.test(markup));
}
const straight=design(),side=armDiagramGeometry(straight,{view:'side'});close(side.points[1][0]-side.points[0][0],100*side.frame.scale,'side length scale');close(side.points[1][1],side.points[0][1],'horizontal at zero');
const upright=design([joint('x',100,90)]),up=armDiagramGeometry(upright,{view:'side'});close(up.points[1][0],up.points[0][0],'vertical bend');close(up.points[0][1]-up.points[1][1],100*up.frame.scale,'vertical reach');
assert(diagramCapabilities(straight,0,'side').angle);assert(!diagramCapabilities(straight,0,'top').angle,'top view cannot distinguish up vs down bends');
assert(diagramCapabilities(design([joint('y',100,30)]),0,'top').angle);assert(!diagramCapabilities(design([joint('y',100,30)]),0,'side').angle);
assert(!diagramCapabilities(design([joint('z',100,30)]),0,'top').angle,'roll axis parallel to link is not falsely draggable');
assert(!diagramCapabilities(upright,0,'top').length,'projected zero-length link cannot be resized by a misleading drag');
for(const [axis,view,wanted]of [['x','side',55],['x','side',-42],['y','top',67],['y','top',-95]]){
 const d=design([joint(axis,90,12)]),g=armDiagramGeometry(d,{view}),changed=structuredClone(d);changed.joints[0].angle=wanted;
 const target=g.project(forwardKinematics(local(changed)).tip),result=solveDiagramDrag(d,0,'angle',target,{view,frame:g.frame});close(result,wanted,`${axis} ${view} angle`);assert.equal(d.joints[0].angle,12,'solver is pure');
}
for(const wanted of [10,55,165,220]){const d=design([joint('x',90,45)]),g=armDiagramGeometry(d),changed=structuredClone(d);changed.joints[0].length=wanted;const target=g.project(forwardKinematics(local(changed)).tip);close(solveDiagramDrag(d,0,'length',target,{frame:g.frame}),wanted,'length changes one exact link');}
const bounded=design([joint('x',100,0)]);bounded.joints[0].min=-30;bounded.joints[0].max=30;const boundGeometry=armDiagramGeometry(bounded),desired=design([joint('x',100,90)]);assert.equal(solveDiagramDrag(bounded,0,'angle',boundGeometry.project(forwardKinematics(local(desired)).tip),{frame:boundGeometry.frame}),30,'angle respects joint limits');
assert.equal(solveDiagramDrag(straight,0,'length',[1e9,1e9],{frame:side.frame}),220);
assert.equal(solveDiagramDrag(straight,0,'length',[-1e9,1e9],{frame:side.frame}),10);
assert.equal(solveDiagramDrag(straight,0,'angle',[NaN,4]),null);
assert.equal(solveDiagramDrag(straight,4,'length',[10,4]),null);
assert.equal(solveDiagramDrag(straight,0,'angle',[10,4],{view:'top'}),null);
assert(!/NaN|undefined/.test(armDiagramMarkup(design([]))));
console.log('PASS exact FK projections, standard base, angle/length drags, invisible-axis restrictions, bounds, pure updates and accessible markup.');
// Event-level drag regression: capture lives on the SVG, live updates keep it,
// cancellation restores the original design, and only pointer-up commits.
const {bindArmDiagram}=await import('./dist/home/arm-diagram.js');
const savedPoint=globalThis.DOMPoint;globalThis.DOMPoint=class{constructor(x,y){this.x=x;this.y=y;}matrixTransform(){return this;}};
const listeners=new Map(),capture=new Set(),hint={textContent:''};
const svg={innerHTML:'',getScreenCTM:()=>({inverse:()=>({})}),contains:()=>true,setPointerCapture:id=>capture.add(id),hasPointerCapture:id=>capture.has(id),releasePointerCapture:id=>capture.delete(id),addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:(name,fn)=>{if(listeners.get(name)===fn)listeners.delete(name);},querySelector:()=>({focus(){}})};
const container={querySelector:selector=>selector==='.arm-schematic'?svg:hint};
const events=[],initial=design([joint('x',100,0)]),frame=armDiagramGeometry(initial).frame;
let binding;
binding=bindArmDiagram(container,{design:initial,onPreview:(index,key,value)=>{events.push(['preview',index,key,value]);const next=structuredClone(initial);next.joints[index][key]=value;binding.update(next);},onCommit:(index,key,value)=>events.push(['commit',index,key,value])});
const handle={dataset:{armHandle:'length',armIndex:'0'},closest(selector){return selector==='[data-arm-handle]'?this:null;}};
const ev=(x=0,y=0)=>({button:0,pointerId:7,clientX:x,clientY:y,target:handle,preventDefault(){}});
listeners.get('pointerdown')(ev());assert(capture.has(7));listeners.get('pointermove')(ev(frame.scale*30));assert.equal(events.at(-1)[3],130);assert(capture.has(7),'redrawing does not remove captured SVG');assert(!events.some(e=>e[0]==='commit'));
listeners.get('pointercancel')(ev(frame.scale*30));assert.equal(events.at(-1)[3],100);assert(!capture.size);assert(!events.some(e=>e[0]==='commit'));
listeners.get('pointerdown')(ev());listeners.get('pointermove')(ev(frame.scale*20));listeners.get('pointerup')(ev(frame.scale*20));assert.deepEqual(events.at(-1),['commit',0,'length',120]);assert(!capture.size);
listeners.get('keydown')({...ev(),key:'ArrowRight'});assert.deepEqual(events.at(-1),['commit',0,'length',125]);
binding.dispose();assert.equal(listeners.size,0);globalThis.DOMPoint=savedPoint;
console.log('PASS SVG pointer capture, real-time redraw, cancel rollback, one commit on release, keyboard edits and disposal.');
