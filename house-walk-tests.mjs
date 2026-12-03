import assert from 'node:assert/strict';
import {canWalkAt,walkStep,ROOM_VIEWS,EYE_HEIGHT,viewingPosition,clearSight} from './dist/home/walk-camera.js';
import {HOME_COLLIDERS,HOME_TASKS} from './dist/home/world-data.js';
import {clipProjectedTriangle} from './dist/home/clip.js';
import {PerspectiveCamera,Vector4,Vector3,Scene,Mesh,BoxGeometry,MeshBasicMaterial} from './dist/vendor/three.module.js';
import {Projector,RenderableFace} from './dist/vendor/Projector.js';
assert.equal(EYE_HEIGHT,170);
const door={center:[100,101,400],size:[110,200,4]},closed=[...HOME_COLLIDERS,door];
for(const [name,v]of Object.entries(ROOM_VIEWS)){assert(canWalkAt(...v.position,closed),`${name} shortcut is not inside furniture or walls`);const p=viewingPosition(v.target,v.position,closed);assert(canWalkAt(p.x,p.z,closed));}
assert(!canWalkAt(-410,230,closed));assert(!canWalkAt(0,710,closed));assert(!canWalkAt(100,400,closed));
const stop=walkStep({x:100,z:300},0,400,closed);assert(stop.z<385,'Long moves cannot tunnel through a closed door');
const open=walkStep({x:100,z:300},0,250,HOME_COLLIDERS);assert(open.z>500,'Open doorway permits walking onto porch');
const slide=walkStep({x:215,z:-100},80,40,closed);assert(slide.x<230&&slide.z>-85,'Camera slides along a wall instead of going through it');
for(const t of HOME_TASKS){const p=viewingPosition(t.source,ROOM_VIEWS[t.room].position,closed);assert(canWalkAt(p.x,p.z,closed),`${t.id} inspection stands on accessible floor`);}
assert(HOME_COLLIDERS.some(c=>c.name==='ceiling'&&c.center[1]-c.size[1]/2===260));
// Test camera-plane crossing with actual perspective projection, including a
// triangle whose far corners are outside the screen and one vertex behind us.
const camera=new PerspectiveCamera(67,1,2,6000);camera.updateMatrixWorld();
const project=p=>{const v=new Vector4(...p,1).applyMatrix4(camera.projectionMatrix);return {x:v.x/v.w,y:v.y/v.w,z:v.z/v.w,w:v.w};};
for(const points of [[[-200,-200,-100],[200,-200,-100],[0,200,20]],[[-200,-200,-100],[200,-200,-100],[0,200,-100]]]){
 const clipped=clipProjectedTriangle(points.map(project));assert(clipped.length>0);for(const v of clipped.flat())for(const key of ['x','y','z'])assert(Number.isFinite(v[key])&&Math.abs(v[key])<=1.000001);
}
assert.equal(clipProjectedTriangle([[0,0,10],[10,0,10],[0,10,10]].map(project)).length,0);
const scene=new Scene(),wall=new Mesh(new BoxGeometry(1000,260,10),new MeshBasicMaterial());wall.position.set(0,0,-30);scene.add(wall);scene.updateMatrixWorld();const faces=new Projector().projectScene(scene,camera,true,true).elements.filter(e=>e instanceof RenderableFace);assert(faces.flatMap(e=>clipProjectedTriangle([e.v1.positionScreen,e.v2.positionScreen,e.v3.positionScreen])).length>0,'A wall close to the camera remains visible');
console.log('PASS walk bounds, room shortcuts, closed/open doorway, wall sliding, roof, and near-plane rendering.');

// Exercise the controller through real event handlers with a deterministic clock.
const {createWalkCamera,TAP_DISTANCE}=await import('./dist/home/walk-camera.js');
class Surface extends EventTarget {
 constructor(){super();this.attrs={};this.style={};this.dataset={};this.hidden=false;this.captured=new Set();this.classList={toggle(){}};}
 setAttribute(k,v){this.attrs[k]=v;}
 focus(){document.activeElement=this;}
 setPointerCapture(id){this.captured.add(id);}
 hasPointerCapture(id){return this.captured.has(id);}
 releasePointerCapture(id){this.captured.delete(id);}
 contains(el){return el===this||this===pad&&[forwardButton,backButton,lookButton,sensitivity].includes(el);}
 getBoundingClientRect(){return {left:0,top:0,width:800,height:600};}
}
const forwardButton=new Surface(),backButton=new Surface(),lookButton=new Surface(),sensitivity=new Surface(),status=new Surface(),canvas=new Surface(),pad=new Surface(),map=new Surface();
forwardButton.dataset.walk='forward';backButton.dataset.walk='back';sensitivity.value='1';
const mapParts=new Map();map.querySelector=s=>{if(!mapParts.has(s))mapParts.set(s,new Surface());return mapParts.get(s);};pad.querySelectorAll=()=>[forwardButton,backButton];pad.querySelector=s=>({'[data-mouse-look]':lookButton,'[data-look-speed]':sensitivity,'[data-walk-status]':status}[s]);
globalThis.document=Object.assign(new EventTarget(),{body:{dataset:{}},activeElement:null,hidden:false,pointerLockElement:null});globalThis.window=new EventTarget();
document.exitPointerLock=()=>{document.pointerLockElement=null;document.dispatchEvent(new Event('pointerlockchange'));};
canvas.requestPointerLock=()=>{document.pointerLockElement=canvas;document.dispatchEvent(new Event('pointerlockchange'));return Promise.resolve();};
let consumed=false,taps=0,clock=0,collisions=false;const view=new PerspectiveCamera(67,1,2,6000),walk=createWalkCamera({camera:view,element:canvas,pad,map,onTap:()=>{taps++;return consumed;},getObstacles:()=>collisions?closed:[],now:()=>clock});
const event=(target,type,extra={})=>target.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),extra));
const pointer=(type,x=100,y=100,extra={},target=canvas)=>event(target,type,{button:0,isPrimary:true,pointerId:1,clientX:x,clientY:y,...extra});
const tick=dt=>{clock+=dt*1000;walk.step(dt);};
const settle=(seconds=.6,hz=100)=>{for(let i=0;i<Math.round(seconds*hz);i++)tick(1/hz);};
const click=(button=forwardButton)=>{pointer('pointerdown',0,0,{},button);clock+=30;pointer('pointerup',0,0,{},button);event(button,'click',{detail:1});};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const reset=()=>{walk.stop();walk.visit('hall');};
walk.setEnabled(true);reset();let before=walk.pose;
pointer('pointerdown');pointer('pointerup');settle();assert.equal(distance(before,walk.pose),0,'Unselected scenery does not unexpectedly walk');assert.equal(taps,1);
consumed=true;pointer('pointerdown');pointer('pointerup');settle();assert.equal(distance(before,walk.pose),0,'Object selection and placement are stationary');assert.equal(taps,2);consumed=false;
pointer('pointerdown');pointer('pointermove',170,60);pointer('pointerup',170,60);settle();assert.equal(distance(before,walk.pose),0);assert(walk.pose.yaw<before.yaw&&walk.pose.pitch>before.pitch,'Drag turns right and looks up');assert.equal(taps,2);
before=walk.pose;pointer('pointerdown');pointer('pointermove',180,100);pointer('pointermove',100,100);pointer('pointerup');settle();assert.equal(distance(before,walk.pose),0,'Returning to the start is still a drag');assert.equal(taps,2);
pointer('pointerdown');pointer('pointercancel');pointer('pointerup');settle();assert.equal(distance(before,walk.pose),0,'Cancelled look gestures do not walk');
reset();before=walk.pose;click();tick(.05);assert(distance(before,walk.pose)>0&&distance(before,walk.pose)<TAP_DISTANCE,'Tap is animated');settle();assert(Math.abs(distance(before,walk.pose)-35)<1e-6,'Exactly one step despite synthetic click');assert.equal(walk.pose.height,170);click(backButton);settle();assert(distance(before,walk.pose)<1e-6,'Back reverses one step');
reset();before=walk.pose;click();tick(.08);click();settle(1);assert(Math.abs(distance(before,walk.pose)-70)<1e-6,'Quick taps complete two steps without resetting progress');
reset();before=walk.pose;pointer('pointerdown',0,0,{},forwardButton);settle(.6);assert(distance(before,walk.pose)>35,'Holding walks continuously');pointer('pointerup',0,0,{},forwardButton);const stopped=walk.pose;settle();assert.equal(distance(stopped,walk.pose),0,'Release stops immediately');
reset();before=walk.pose;pointer('pointerdown',0,0,{pointerType:'touch'},forwardButton);settle(.25);pointer('pointerdown',100,100,{pointerId:2,pointerType:'touch',isPrimary:false});pointer('pointermove',180,70,{pointerId:2,pointerType:'touch',isPrimary:false});tick(.02);assert(walk.pose.yaw<before.yaw,'Second finger can look while first walks');pointer('pointerup',180,70,{pointerId:2,pointerType:'touch',isPrimary:false});pointer('pointerup',0,0,{pointerType:'touch'},forwardButton);before=walk.pose;settle();assert.equal(distance(before,walk.pose),0);
for(const cancellation of ['pointercancel','lostpointercapture']){reset();pointer('pointerdown',0,0,{},forwardButton);settle(.3);pointer(cancellation,0,0,{},forwardButton);before=walk.pose;settle();assert.equal(distance(before,walk.pose),0,cancellation+' halts movement');}
for(const cancellation of ['blur','hidden','focus','escape']){reset();event(forwardButton,'click',{detail:0});if(cancellation==='blur')event(window,'blur');if(cancellation==='hidden'){document.hidden=true;event(document,'visibilitychange');document.hidden=false;}if(cancellation==='focus')event(document,'focusin');if(cancellation==='escape')event(document,'keydown',{code:'Escape'});before=walk.pose;settle();assert.equal(distance(before,walk.pose),0,cancellation+' cancels queued steps');}
reset();before=walk.pose;document.activeElement={tagName:'TEXTAREA'};event(document,'keydown',{code:'KeyW'});settle();assert.equal(distance(before,walk.pose),0,'Text entry does not walk');sensitivity.focus();event(document,'keydown',{code:'ArrowRight'});settle();assert.equal(distance(before,walk.pose),0,'Sensitivity arrows do not move the camera');
const distances=[];for(const hz of [30,60,120]){reset();before=walk.pose;canvas.focus();event(document,'keydown',{code:'KeyW'});settle(1,hz);event(document,'keyup',{code:'KeyW'});distances.push(distance(before,walk.pose));before=walk.pose;settle();assert.equal(distance(before,walk.pose),0,'Key release stops immediately');}assert(Math.max(...distances)-Math.min(...distances)<.2,'Speed is stable at 30, 60 and 120 updates per second');
reset();before=walk.pose;event(lookButton,'click',{detail:1});assert(walk.mouseLocked);event(document,'mousemove',{movementX:0,movementY:0});event(document,'mousemove',{movementX:100,movementY:-50});tick(.016);assert(walk.pose.yaw<before.yaw&&walk.pose.pitch>before.pitch);before=walk.pose;pointer('pointerdown');pointer('pointerup');settle();assert(Math.abs(distance(before,walk.pose)-35)<1e-6,'Mouse-look click walks along the new heading');consumed=true;pointer('pointerdown');pointer('pointerup');assert(!walk.mouseLocked,'Inspecting an object releases the cursor for the form');consumed=false;
canvas.requestPointerLock=()=>{throw new Error('unsupported');};event(lookButton,'click',{detail:1});assert(status.textContent.includes('drag-to-look'),'Unsupported pointer lock has a usable fallback');
reset();collisions=true;walk.lookAt([100,170,380],[100,300]);canvas.focus();event(document,'keydown',{code:'KeyW'});settle(2);assert(walk.pose.z<383,'Held input cannot tunnel through a closed door');assert(status.textContent.includes('blocked'));collisions=false;
reset();before=walk.pose;pointer('pointerdown');pointer('pointermove',150,100);tick(.25);pointer('pointerup',150,100);assert(walk.pose.yaw<before.yaw,'A slow rendering frame still applies looking');
reset();event(forwardButton,'click',{detail:0});before=walk.pose;tick(.5);settle();assert.equal(distance(before,walk.pose),0,'Stalled or resumed frames do not jump');
reset();before=walk.pose;pointer('pointerdown');pointer('pointermove',150,100);tick(.7);assert(walk.pose.yaw<before.yaw,'A rendering hitch must retain accumulated look input');const afterHitch=walk.pose;pointer('pointermove',200,100);tick(.016);assert(walk.pose.yaw<afterHitch.yaw,'The same drag keeps working after a hitch');pointer('pointerup',200,100);
reset();pointer('pointerdown',0,0,{},forwardButton);settle(.3);before=walk.pose;tick(.7);assert.equal(distance(before,walk.pose),0,'A hitch does not add stale travel');settle(.3);assert(distance(before,walk.pose)>0,'A held button resumes after a hitch');pointer('pointerup',0,0,{},forwardButton);before=walk.pose;settle();assert.equal(distance(before,walk.pose),0,'Release still stops after a hitch');
walk.setEnabled(false);before=walk.pose;click();pointer('pointerdown');pointer('pointerup');settle();assert.equal(distance(before,walk.pose),0,'Tool editor is isolated');assert(pad.hidden&&map.hidden);
console.log('PASS selection, drag, smooth steps, quick taps, hold/release, multitouch, cancellation, focus, keyboard, frame independence, mouse lock/fallback, collisions and editor isolation.');

// A thin closed door must never be skipped when choosing a robot view.
const robotTarget=[0,75,250],preferred=[160,420];
assert.equal(clearSight({x:160,z:420},robotTarget,closed),false);
const robotCamera=viewingPosition(robotTarget,preferred,closed);
assert(clearSight(robotCamera,robotTarget,closed));
assert(robotCamera.z<400,'Robot view stays inside when the closed door blocks the preferred porch position');
for(const thickness of [0.2,1,4]){
 const slab={center:[0,130,117],size:[80,180,thickness],quaternion:[0,Math.sin(.3),0,Math.cos(.3)]};
 assert.equal(clearSight({x:0,z:0},[0,75,250],[slab]),false,'Thin rotated obstruction blocks the exact ray');
}
assert.equal(clearSight({x:0,z:0},[0,75,250],[{kind:'glass',center:[0,130,117],size:[80,180,4]}]),true);
console.log('PASS exact visibility across thin and rotated doors, clear robot camera selection and transparent windows.');
