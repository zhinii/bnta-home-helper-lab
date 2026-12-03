import * as THREE from '../vendor/three.module.js';
import {HOME_COLLIDERS,FLOOR_REGIONS,ROOMS,roomAt} from './world-data.js';
export const EYE_HEIGHT=170, VIEW_RADIUS=16, TAP_DISTANCE=35;
export const ROOM_VIEWS={
 home:{position:[20,290],target:[-220,70,170]},
 living:{position:[-150,110],target:[-215,35,310]},
 kitchen:{position:[-140,-210],target:[-400,85,-270]},
 bedroom:{position:[220,-220],target:[365,75,-350]},
 bathroom:{position:[300,80],target:[410,75,-30]},
 hall:{position:[95,260],target:[365,85,180]},
 porch:{position:[175,610],target:[180,75,400]}
};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const yawOf=c=>c.quaternion?Math.atan2(2*(c.quaternion[3]*c.quaternion[1]+c.quaternion[0]*c.quaternion[2]),1-2*(c.quaternion[1]**2+c.quaternion[2]**2)):0;
export function canWalkAt(x,z,colliders=HOME_COLLIDERS,radius=VIEW_RADIUS){
 if(!Number.isFinite(x)||!Number.isFinite(z))return false;
 for(const [dx,dz]of[[0,0],[-radius,-radius],[-radius,radius],[radius,-radius],[radius,radius]])if(!FLOOR_REGIONS.some(r=>x+dx>=r.minX&&x+dx<=r.maxX&&z+dz>=r.minZ&&z+dz<=r.maxZ))return false;
 for(const c of colliders){const bottom=c.center[1]-c.size[1]/2,top=c.center[1]+c.size[1]/2;if(top<=4||bottom>=EYE_HEIGHT+10)continue;
  const a=yawOf(c),cos=Math.cos(a),sin=Math.sin(a),dx=x-c.center[0],dz=z-c.center[2],lx=dx*cos-dz*sin,lz=dx*sin+dz*cos;
  const ex=Math.max(0,Math.abs(lx)-c.size[0]/2),ez=Math.max(0,Math.abs(lz)-c.size[2]/2);
  if(ex*ex+ez*ez<radius*radius)return false;
 }return true;
}
export function walkStep(position,dx,dz,colliders=HOME_COLLIDERS){
 let {x,z}=position;const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/5));
 for(let i=0;i<n;i++){if(canWalkAt(x+dx/n,z,colliders))x+=dx/n;if(canWalkAt(x,z+dz/n,colliders))z+=dz/n;}
 return {x,z};
}
export function clearSight(position,target,colliders=HOME_COLLIDERS){
 // Exact segment/box intersection: sampled rays can skip a thin door or wall.
 const origin=new THREE.Vector3(position.x,EYE_HEIGHT,position.z),end=new THREE.Vector3(...target);
 const distance=origin.distanceTo(end);if(distance<1e-6)return true;
 const endT=Math.max(0,1-18/distance); // Ignore the inspected object's immediate surface.
 for(const c of colliders){
  if(c.kind==='glass'||c.kind==='floor')continue;
  const inverse=new THREE.Quaternion(...(c.quaternion||[0,0,0,1])).invert();
  const a=origin.clone().sub(new THREE.Vector3(...c.center)).applyQuaternion(inverse);
  const delta=end.clone().sub(origin).applyQuaternion(inverse);
  let near=0,far=endT;
  for(let axis=0;axis<3;axis++){
   const o=a.getComponent(axis),d=delta.getComponent(axis),half=c.size[axis]/2;
   if(Math.abs(d)<1e-9){if(Math.abs(o)>half){near=1;far=0;break;}}
   else{const lo=(-half-o)/d,hi=(half-o)/d;near=Math.max(near,Math.min(lo,hi));far=Math.min(far,Math.max(lo,hi));}
  }
  if(near<=far&&far>0)return false;
 }
 return true;
}
export function viewingPosition(target,preferred,colliders=HOME_COLLIDERS){
 const candidates=preferred?[{x:preferred[0],z:preferred[1]}]:[];
 for(const r of[190,260,140,340])for(let i=0;i<16;i++){const a=i*Math.PI/8;candidates.push({x:target[0]+Math.sin(a)*r,z:target[2]+Math.cos(a)*r});}
 return candidates.find(p=>canWalkAt(p.x,p.z,colliders)&&clearSight(p,target,colliders))||candidates.find(p=>canWalkAt(p.x,p.z,colliders))||{x:20,z:290};
}
// Separate selection, looking and walking. Every input uses the same motion loop.
export function createWalkCamera({camera,element,pad,map,onChange=()=>{},onTap=()=>false,getObstacles=()=>HOME_COLLIDERS,getRobot=()=>null,now=()=>performance.now()}){
 const STEP_SECONDS=.32,HOLD_DELAY=180,WALK_SPEED=110,ACCELERATION=700;
 const actions={forward:[1,0],back:[-1,0],left:[0,-1],right:[0,1]};
 const keyMap={KeyW:'forward',ArrowUp:'forward',KeyS:'back',ArrowDown:'back',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right'};
 const buttons=[...pad.querySelectorAll('[data-walk]')],lookButton=pad.querySelector('[data-mouse-look]'),status=pad.querySelector('[data-walk-status]');
 const sensitivity=pad.querySelector('[data-look-speed]');
 let enabled=false,locked=false,lockRequested=false,ignoreLockDelta=false,drag=null,held=null,stepMove=null,speed=0;
 let yaw=0,pitch=-.2,lookX=0,lookY=0,position={x:20,z:290},lastMap='',statusUntil=0,lookScale=1;
 const keys=new Set();element.tabIndex=0;
 const smooth=t=>t*t*(3-2*t);
 const focusCanvas=()=>element.focus({preventScroll:true});
 const capture=(target,id)=>{try{target.setPointerCapture(id);}catch{}};
 const release=(target,id)=>{try{if(target.hasPointerCapture(id))target.releasePointerCapture(id);}catch{}};
 function showStatus(text='',seconds=0){if(status&&status.textContent!==text)status.textContent=text;statusUntil=seconds?now()+seconds*1000:0;}
 function updateControls(){
  for(const b of buttons)b.classList.toggle('walking',!!held&&held.button===b);
  if(lookButton){lookButton.setAttribute('aria-pressed',String(locked));lookButton.textContent=locked?'Esc to leave':'Mouse look';}
  document.body.dataset.viewInput=locked?'locked':'drag';
  element.setAttribute('aria-label',!enabled?'Tool preview. Drag to rotate. Scroll to zoom.':locked?'Mouse look active. Move the mouse to look. Click to step or inspect. W A S D to walk. Escape releases the mouse.':'House walkthrough. Drag to look. Use Walk forward or Walk back to move your view. Use the task views to inspect objects and destinations.');
 }
 function stopMotion(){stepMove=null;held=null;speed=0;keys.clear();updateControls();}
 function stopAll(){const old=drag;drag=null;lookX=lookY=0;const button=held;stopMotion();if(old&&!old.locked)release(element,old.id);if(button)release(button.button,button.id);}
 function leaveMouseLook(){lockRequested=false;if(document.pointerLockElement===element)document.exitPointerLock?.();}
 function drawMap(){
  if(!enabled){position={x:camera.position.x,z:camera.position.z};const direction=camera.getWorldDirection(new THREE.Vector3());yaw=Math.atan2(-direction.x,-direction.z);}
  const r=getRobot(),key=JSON.stringify([position,yaw,r]);if(key===lastMap)return;lastMap=key;
  const room=ROOMS.find(r=>r.id===roomAt(position.x,position.z))?.name||'Hallway';map.querySelector('.map-location').textContent=room;
  map.querySelector('[data-view-position]').setAttribute('transform',`translate(${position.x} ${position.z}) rotate(${-yaw*180/Math.PI})`);
  const robot=map.querySelector('[data-robot-position]');robot.style.display=r?'':'none';if(r)robot.setAttribute('transform',`translate(${r.x} ${r.z})`);
  map.querySelector('.map-robot-legend').hidden=!r;map.setAttribute('aria-label',`Map: you are in ${room}. Teal arrow shows your view${r?'; amber square shows the robot':''}.`);
 }
 function sync(){if(!enabled)return;camera.position.set(position.x,EYE_HEIGHT,position.z);camera.rotation.order='YXZ';camera.rotation.set(pitch,yaw,0);camera.updateMatrixWorld();drawMap();onChange();}
 function flushLook(){if(!lookX&&!lookY)return false;yaw-=lookX;pitch=clamp(pitch-lookY,-1.12,.72);lookX=lookY=0;return true;}
 function setView(target,preferred){stopAll();leaveMouseLook();position=viewingPosition(target,preferred,getObstacles());const dx=target[0]-position.x,dz=target[2]-position.z;yaw=Math.atan2(-dx,-dz);pitch=clamp(Math.atan2(target[1]-EYE_HEIGHT,Math.hypot(dx,dz)),-1.12,.72);sync();showStatus();}
 function travel(forward,right,distance,heading=yaw){
  const previous=position,dx=(-Math.sin(heading)*forward+Math.cos(heading)*right)*distance,dz=(-Math.cos(heading)*forward-Math.sin(heading)*right)*distance;
  position=walkStep(position,dx,dz,getObstacles());const actual=Math.hypot(position.x-previous.x,position.z-previous.z);
  if(actual<distance*.15&&distance>.01){showStatus('Path blocked — turn to continue',1.5);return false;}return true;
 }
 function startStep(direction='forward'){
  if(!enabled)return;flushLook();if(stepMove?.direction===direction){stepMove.queued=Math.min(2,stepMove.queued+1);return;}stopMotion();stepMove={direction,heading:yaw,elapsed:0,queued:0};showStatus(direction==='back'?'Stepping back':'Stepping forward');
 }
 function interact(event,walkIfEmpty=false){flushLook();sync();stopMotion();if(onTap(event)){leaveMouseLook();return;}if(walkIfEmpty)startStep();}
 function centerEvent(){const r=element.getBoundingClientRect();return {clientX:r.left+r.width/2,clientY:r.top+r.height/2};}
 function lostLock(){const next=document.pointerLockElement===element;if(next&&!enabled){leaveMouseLook();return;}locked=next;ignoreLockDelta=next;lockRequested=false;stopAll();updateControls();showStatus(next?'Click to step · W A S D to walk · Esc to leave':'');}
 document.addEventListener('pointerlockchange',lostLock);
 document.addEventListener('pointerlockerror',()=>{lockRequested=false;showStatus('Use drag-to-look in this browser',3);});
 lookButton?.addEventListener('click',()=>{
  if(!enabled||lockRequested)return;if(locked){leaveMouseLook();return;}stopAll();focusCanvas();
  if(!element.requestPointerLock){showStatus('Use drag-to-look in this browser',3);return;}
  lockRequested=true;try{const request=element.requestPointerLock();request?.catch?.(()=>{lockRequested=false;showStatus('Use drag-to-look in this browser',3);});}catch{lockRequested=false;showStatus('Use drag-to-look in this browser',3);}
 });
 document.addEventListener('mousemove',e=>{if(!enabled||!locked)return;if(ignoreLockDelta){ignoreLockDelta=false;return;}lookX+=(e.movementX||0)*.0022*lookScale;lookY+=(e.movementY||0)*.0022*lookScale;});
 sensitivity?.addEventListener('input',()=>{lookScale=clamp(Number(sensitivity.value)||1,.5,1.5);});
 element.addEventListener('pointerdown',e=>{
  if(!enabled||![0,2].includes(e.button)||drag)return;
  // A second finger may look while the first finger holds a walking button.
  if(e.isPrimary===false&&!(e.pointerType==='touch'&&held))return;
  stepMove=null;speed=0;focusCanvas();
  drag={id:e.pointerId,startX:e.clientX,startY:e.clientY,x:e.clientX,y:e.clientY,looking:false,button:e.button,started:now(),locked,type:e.pointerType||'mouse'};
  if(!locked)capture(element,e.pointerId);
 });
 element.addEventListener('pointermove',e=>{
  if(!enabled||locked||!drag||e.pointerId!==drag.id)return;
  const threshold=drag.type==='touch'?8:3,dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)>threshold)drag.looking=true;
  drag.x=e.clientX;drag.y=e.clientY;if(!drag.looking)return;
  const sensitivity=(drag.type==='touch'?.003:.0022)*lookScale;lookX+=dx*sensitivity;lookY+=dy*sensitivity;
 });
 element.addEventListener('pointerup',e=>{
  if(!enabled||!drag||e.pointerId!==drag.id)return;const g=drag;drag=null;if(!g.locked)release(element,g.id);
  const tap=g.locked||(!g.looking&&Math.hypot(e.clientX-g.startX,e.clientY-g.startY)<=(g.type==='touch'?8:3));
  if(!tap)return;if(g.locked){if(g.button===2)startStep('back');else interact(centerEvent(),true);}else if(g.button===0)interact(e);
 });
 const cancelGesture=e=>{if(drag?.id!==e.pointerId)return;drag=null;lookX=lookY=0;stopMotion();};
 element.addEventListener('pointercancel',cancelGesture);element.addEventListener('lostpointercapture',cancelGesture);
 element.addEventListener('contextmenu',e=>{if(enabled)e.preventDefault();});
 element.addEventListener('wheel',e=>{if(enabled)e.preventDefault();},{passive:false});
 for(const button of buttons){
  const direction=button.dataset.walk;
  button.addEventListener('pointerdown',e=>{if(!enabled||e.button!==0||held)return;e.preventDefault();speed=0;keys.clear();focusCanvas();held={button,id:e.pointerId,direction,started:now(),walked:false};capture(button,e.pointerId);updateControls();showStatus('Release for a step · hold to walk');});
  button.addEventListener('pointerup',e=>{if(!held||held.id!==e.pointerId||held.button!==button)return;const h=held;held=null;release(button,e.pointerId);speed=0;updateControls();if(!h.walked)startStep(direction);else showStatus();});
  const cancel=e=>{if(held?.id===e.pointerId&&held.button===button){held=null;speed=0;stepMove=null;updateControls();showStatus();}};
  button.addEventListener('pointercancel',cancel);button.addEventListener('lostpointercapture',cancel);
  // Keyboard/switch activation fires click without pointer events.
  button.addEventListener('click',e=>{if(enabled&&e.detail===0){focusCanvas();startStep(direction);}});
 }
 document.addEventListener('keydown',e=>{
  if(!enabled)return;if(e.code==='Escape'){stopAll();leaveMouseLook();showStatus();return;}
  if(e.ctrlKey||e.metaKey||e.altKey||!(locked||document.activeElement===element||buttons.includes(document.activeElement)))return;
  if(locked&&e.code==='KeyE'&&!e.repeat){e.preventDefault();interact(centerEvent());return;}
  if(keyMap[e.code]){e.preventDefault();stepMove=null;keys.add(keyMap[e.code]);}
 });
 document.addEventListener('keyup',e=>{keys.delete(keyMap[e.code]);if(!keys.size&&!held){speed=0;if(!stepMove)showStatus();}});
 document.addEventListener('pointerdown',e=>{if(enabled&&e.target!==element&&!pad.contains(e.target)){stopAll();leaveMouseLook();showStatus();}},{capture:true});
 document.addEventListener('focusin',e=>{if(enabled&&e.target!==element&&!pad.contains(e.target)){stopAll();leaveMouseLook();showStatus();}});
 window.addEventListener('blur',()=>{stopAll();leaveMouseLook();showStatus();});document.addEventListener('visibilitychange',()=>{if(document.hidden){stopAll();leaveMouseLook();showStatus();}});
 return {
  setEnabled(value){stopAll();leaveMouseLook();enabled=value;pad.hidden=map.hidden=!value;document.body.dataset.camera=value?'walk':'editor';updateControls();if(value){camera.fov=67;camera.near=2;camera.updateProjectionMatrix();sync();}},
  visit(id){const v=ROOM_VIEWS[id]||ROOM_VIEWS.home;setView(v.target,v.position);},lookAt:setView,refresh:sync,refreshMap:drawMap,stop(){stopAll();leaveMouseLook();showStatus();},
  step(dt){
   if(!enabled)return;if(!Number.isFinite(dt)||dt<0){stopAll();showStatus();return;}
   if(dt>=.5){
    // Drop stale travel time without throwing away a live drag or held key.
    // Blur/visibility handlers already cancel genuinely abandoned input.
    stepMove=null;speed=0;const looked=flushLook();if(looked)sync();showStatus();return;
   }dt=Math.min(dt,.1);
   let changed=flushLook(),f=0,r=0;
   for(const key of keys){f+=actions[key][0];r+=actions[key][1];}
   if(held&&now()-held.started>=HOLD_DELAY){held.walked=true;f+=actions[held.direction][0];r+=actions[held.direction][1];}
   if(f||r){
    stepMove=null;const n=Math.hypot(f,r),oldSpeed=speed;speed=Math.min(WALK_SPEED,speed+ACCELERATION*dt);
    const moved=travel(f/n,r/n,(oldSpeed+speed)/2*dt);changed=true;if(moved)showStatus(f<0?'Walking back':'Walking');else{held=null;keys.clear();speed=0;updateControls();}
   }else if(stepMove){
    const m=stepMove,previous=m.elapsed;m.elapsed=Math.min(STEP_SECONDS,m.elapsed+dt);
    const distance=TAP_DISTANCE*(smooth(m.elapsed/STEP_SECONDS)-smooth(previous/STEP_SECONDS));
    if(!travel(...actions[m.direction],distance,m.heading)){stepMove=null;}else if(m.elapsed===STEP_SECONDS){if(m.queued){m.queued--;m.elapsed=0;m.heading=yaw;}else{stepMove=null;showStatus();}}changed=true;
   }else speed=0;
   if(statusUntil&&now()>statusUntil)showStatus();if(changed)sync();else drawMap();
  },get enabled(){return enabled;},get pose(){return {...position,yaw,pitch,height:EYE_HEIGHT};},get mouseLocked(){return locked;}
 };
}
export function mapMarkup(){
 const rooms=[['Kitchen',-250,-250],['Bedroom',340,-300],['Bath',375,15],['Living',-250,220],['Hall',100,-180],['Porch',180,570]];
 const rect=c=>`<rect x="${c.center[0]-c.size[0]/2}" y="${c.center[2]-c.size[2]/2}" width="${c.size[0]}" height="${c.size[2]}"/>`;
 return `<div class="map-heading"><span class="map-location">Hallway</span><span class="map-key">You <i></i><span class="map-robot-legend" hidden> · Robot <b></b></span></span></div><svg viewBox="-540 -540 1080 1280" role="img" aria-label="House floor plan"><g fill="#edf1ec">${FLOOR_REGIONS.map(r=>`<rect x="${r.minX}" y="${r.minZ}" width="${r.maxX-r.minX}" height="${r.maxZ-r.minZ}"/>`).join('')}</g><g fill="#d4c5ad">${HOME_COLLIDERS.filter(c=>!['wall','floor','roof','glass'].includes(c.kind)&&c.center[1]-c.size[1]/2<95).map(rect).join('')}</g><g fill="#6c7d7d">${HOME_COLLIDERS.filter(c=>c.kind==='wall'&&c.center[1]-c.size[1]/2<80).map(rect).join('')}</g><g class="map-room-labels" text-anchor="middle" fill="#485e63" font-size="65" font-family="system-ui">${rooms.map(([n,x,z])=>`<text x="${x}" y="${z}">${n}</text>`).join('')}</g><g data-robot-position fill="#b97525" stroke="#fff" stroke-width="9"><rect x="-25" y="-25" width="50" height="50" rx="7"/></g><g data-view-position><path d="M0 0L-90 -145Q0 -210 90 -145Z" fill="#147d78" opacity=".15"/><path d="M0 -42L28 25L0 13L-28 25Z" fill="#117b76" stroke="white" stroke-width="9"/></g></svg>`;
}
