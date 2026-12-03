import * as THREE from '../vendor/three.module.js';
import {OrbitControls} from '../vendor/OrbitControls.js';
import {createHomeRenderer,framePoints} from '../home/renderer.js';
import {createRobot,forwardKinematics} from '../studio/robot.js';
import {gripperMesh} from '../studio/gripper.js';
import {PROGRESSION_TASKS,PROGRESSION_WORLD_COLLIDERS} from '../home/progression.js';

const RAD=Math.PI/180;
const poseOf=(task,finish=false)=>({position:[...(finish?task.target:task.source)],quaternion:[...(finish?(task.scenario.targetQuaternion||targetRotation(task)):(task.scenario.sourceQuaternion||[0,0,0,1]))]});
function targetRotation(task){
 if(task.id!=='bin')return [0,0,0,1];
 const rail=task.colliders?.find(c=>c.name==='bin dock left rail');return rail?.quaternion||[0,0,0,1];
}
const objectName=task=>task.objectName||task.scenario.objectLabel||task.id;
const copy=value=>structuredClone(value);

/** Architectural details sit outside the fixed arm's reach. The floor, walls
 * and permanently open door themselves are drawn from the collision geometry. */
export function createHouseDecor({colliders=PROGRESSION_WORLD_COLLIDERS}={}){
 const group=new THREE.Group();group.name='House architectural details';
 const box=(size,position,color,parent=group)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(...size),new THREE.MeshStandardMaterial({color,roughness:.8}));m.position.fromArray(position);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;};
 // Open entrance, visible at household scale, never a student-operated joint.
 box([10,210,14],[-65,105,305],'#b79b78');box([10,210,14],[65,105,305],'#b79b78');box([140,10,14],[0,210,305],'#b79b78');
 box([142,1,35],[0,.5,306],'#c4b49a');box([210,4,140],[0,-2,370],'#c2ccc7');
 const leaf=colliders.find(c=>c.kind==='door');
 if(leaf){const details=new THREE.Group();details.name='Front door · fixed open';details.position.fromArray(leaf.center);details.quaternion.fromArray(leaf.quaternion||[0,0,0,1]);group.add(details);
  for(const side of[-1,1]){box([89,66,.5],[0,45,side*2.3],'#91aaa5',details);box([89,66,.5],[0,-46,side*2.3],'#91aaa5',details);box([8,18,1],[45,-5,side*3],'#d1b77b',details);box([15,2,2],[40,-5,side*4],'#897346',details);}
 }
 // Household windows and a wall clock make the cutaway read as one room.
 for(const x of[-235,235]){box([112,77,1],[x,132,-399],'#aec9cd');for(const side of[-1,1]){box([6,89,5],[x+side*59,132,-396],'#f6f1e5');box([124,6,5],[x,132+side*42,-396],'#f6f1e5');}box([5,78,4],[x,132,-395],'#f6f1e5');box([112,4,4],[x,132,-394],'#f6f1e5');box([140,6,22],[x,88,-390],'#c7b392');}
 const face=new THREE.Mesh(new THREE.CylinderGeometry(16,16,2,28),new THREE.MeshStandardMaterial({color:'#f7f2e7',roughness:.8}));face.rotation.x=Math.PI/2;face.position.set(0,145,-398);group.add(face);box([2,12,1],[0,149,-395],'#526e69');box([11,2,1],[4,145,-395],'#526e69');
 return group;
}

/** The diagram and the 3D workcell use one parking transform. Changing the
 * reference from Start to Finish never repositions the arm or the furniture. */
export function getDiagramContext(task,design,pose='start'){
 if(!task||!design)return null;
 const finish=['place','finish','goal','target'].includes(pose),p=poseOf(task,finish),base=design.base||{};
 const origin=new THREE.Vector3(base.x||0,base.y||0,base.z||0),inverse=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),-(base.yaw||0)*RAD);
 const local=point=>new THREE.Vector3(...point).sub(origin).applyQuaternion(inverse).toArray();
 const localQ=q=>inverse.clone().multiply(new THREE.Quaternion(...(q||[0,0,0,1]))).toArray();
 return {taskId:task.id,pose:finish?'place':'start',point:local(p.position),quaternion:localQ(p.quaternion),objectDimensions:[...task.scenario.objectDimensions],bodyGeometry:copy(task.scenario.bodyGeometry||{}),
  label:`${finish?'Finish':'Start'}: ${task.id==='bin'?(finish?'bin upright':'bin on its side'):objectName(task)}`,
  supports:(task.colliders||[]).filter(c=>c.kind!=='floor').map(c=>({name:c.name,center:local(c.center),size:[...c.size],quaternion:localQ(c.quaternion)}))};
}

/** Household objects are drawn at their physical dimensions. The translucent
 * copy is a goal marker; the solid object is the simulation's actual object. */
export function createProgressionScene({host}){
 if(!host)throw Error('A renderer host is required.');
 const scene=new THREE.Scene();scene.background=new THREE.Color('#eaf0ed');
 const camera=new THREE.PerspectiveCamera(38,1,.1,3000);
 const graphics=createHomeRenderer(),renderer=graphics.renderer;
 Object.assign(host.style,{position:'relative',minHeight:'120px',overflow:'hidden'});
 Object.assign(renderer.domElement.style,{display:'block',width:'100%',height:'100%',touchAction:'none'});
 renderer.domElement.setAttribute('aria-label','Interactive 3D house, permanently open front door, robot arm and all three task objects');
 renderer.domElement.setAttribute('role','img');host.prepend(renderer.domElement);
 const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=false;controls.maxPolarAngle=Math.PI*.485;controls.minDistance=90;controls.maxDistance=2000;controls.enablePan=true;
 scene.add(new THREE.HemisphereLight(0xffffff,0x7d9186,1.9));
 const light=new THREE.DirectionalLight(0xfff4e3,2.2);light.position.set(100,450,150);light.castShadow=true;light.shadow.mapSize.set(1024,1024);Object.assign(light.shadow.camera,{left:-300,right:300,top:300,bottom:-300,near:1,far:900});light.shadow.normalBias=.3;scene.add(light);
 let task=null,design=null,robot=null,robotKey='',world=new THREE.Group(),worldBuilt=false,dirty=true,disposed=false,width=0,height=0,visibleGoal=true,viewMode='house',running=false;
 const objects=new Map(),goals=new Map(),taskGuides=new Map();
 scene.add(world);
 const labelLayer=document.createElement('div');Object.assign(labelLayer.style,{position:'absolute',inset:'0',pointerEvents:'none',overflow:'hidden'});host.append(labelLayer);
 const labels=[];
 const note=document.createElement('div');note.textContent='Drag to orbit · scroll to zoom';Object.assign(note.style,{position:'absolute',right:'10px',bottom:'8px',font:'11px system-ui',color:'#4f6d67',background:'#f7faf8dd',borderRadius:'5px',padding:'4px 6px',pointerEvents:'none'});host.append(note);
 if(graphics.fallback)note.textContent='Drag to orbit · basic graphics';
 function material(color,extra={}){return new THREE.MeshStandardMaterial({color,roughness:.72,...extra});}
 function mesh(geometry,color,parent=world,position=[0,0,0],extra={}){const m=new THREE.Mesh(geometry,material(color,extra));m.position.fromArray(position);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
 const box=(size,position,color,parent=world,extra={})=>mesh(new THREE.BoxGeometry(...size),color,parent,position,extra);
 const cylinder=(rt,rb,h,position,color,parent=world)=>mesh(new THREE.CylinderGeometry(rt,rb,h,24),color,parent,position);
 function line(points,color,parent=world,dashed=false){const geometry=new THREE.BufferGeometry().setFromPoints(points.map(p=>new THREE.Vector3(...p)));const m=dashed?new THREE.LineDashedMaterial({color,dashSize:3,gapSize:2}):new THREE.LineBasicMaterial({color});const l=new THREE.Line(geometry,m);if(dashed)l.computeLineDistances();parent.add(l);return l;}
 function sphere(radius,position,color,parent){return mesh(new THREE.SphereGeometry(radius,10,7),color,parent,position);}
 function branch(a,b,r,color,parent){const delta=new THREE.Vector3(...b).sub(new THREE.Vector3(...a));const stem=cylinder(r,r,delta.length(),a,color,parent);stem.position.fromArray(a.map((v,i)=>(v+b[i])/2));stem.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());return stem;}
 function buildObject(t){
  const g=new THREE.Group(),[w,h,d]=t.scenario.objectDimensions,b=t.scenario.bodyGeometry||{};g.name=t.scenario.objectLabel||t.id;
  if(t.id==='plant'){
   cylinder(b.topRadius||w/2,b.bottomRadius||w*.33,h,[0,0,0],'#c88462',g);cylinder(b.rimRadius||w/2,b.rimRadius||w/2,b.rimHeight||2,[0,b.rimCenterY||h/2-1,0],'#dcaa85',g);cylinder((b.topRadius||w/2)-1,(b.topRadius||w/2)-1,.6,[0,h/2+.1,0],'#5b4b39',g);
   for(const [x,z,dy,color]of[[-4,-2,20,'#e4b944'],[4,3,28,'#dc8790'],[0,-4,35,'#e7c65d']]){
    const top=[x,dy,z];branch([x/2,h/2,z/2],top,.55,'#688764',g);
    const leaf=sphere(3,[x-2,dy-8,z],'#7d9b72',g);leaf.scale.set(1.6,.45,.8);leaf.rotation.z=.4;
    for(let i=0;i<5;i++){const a=i*Math.PI*2/5,p=sphere(2.1,[x+Math.cos(a)*2.5,dy,z+Math.sin(a)*2.5],color,g);p.scale.y=.45;}sphere(1.5,[x,dy+.3,z],'#ba9b3b',g);
   }
  }else if(t.id==='bin'){
   const th=b.wallThickness||2;box([w,th,d],[0,-h/2+th/2,0],'#367f74',g);
   for(const s of[-1,1]){box([w,h-th,th],[0,th/2,s*(d-th)/2],'#4b9588',g);box([th,h-th,d-2*th],[s*(w-th)/2,th/2,0],'#4b9588',g);}
   for(const s of[-1,1]){box([w+1,2,th+1],[0,h/2-1,s*(d-th)/2],'#2b7268',g);box([th+1,2,d],[s*(w-th)/2,h/2-1,0],'#2b7268',g);}
   // The visible open top makes a fallen/upright bin unambiguous.
   box([11,12,.25],[0,-2,d/2+.2],'#e3efe4',g);
   const triangle=[[-3,-5,d/2+.4],[3,-5,d/2+.4],[0,1,d/2+.4],[-3,-5,d/2+.4]];line(triangle,'#367f74',g);
  }else{
   box([w,h,d],[0,0,0],'#c49b6a',g);box([4,.25,d+.2],[0,h/2+.15,0],'#e1c891',g);box([4,h,.25],[0,0,d/2+.15],'#e1c891',g);box([10,7,.3],[-w*.2,0,d/2+.35],'#f5efdf',g);
   for(let i=0;i<3;i++)box([6,.35,.15],[-w*.2,-1.3+i*1.3,d/2+.55],'#a7a89b',g);
  }
  return g;
 }
 function label(text,position,color,{taskId=null,goal=false,anchor=null,offset=0,houseOnly=false}={}){const el=document.createElement('span');el.textContent=text;Object.assign(el.style,{position:'absolute',left:'0',top:'0',padding:'4px 7px',borderRadius:'6px',border:`1px solid ${color}`,background:'#fffffff0',color,font:'600 11px system-ui',whiteSpace:'nowrap',boxShadow:'0 1px 5px #27443c12'});labelLayer.append(el);labels.push({el,position:new THREE.Vector3(...position),taskId,goal,anchor,offset,houseOnly});return el;}
 function ring(point,width,depth,color,parent=world){const [x,y,z]=point;line([[x-width/2,y,z-depth/2],[x+width/2,y,z-depth/2],[x+width/2,y,z+depth/2],[x-width/2,y,z+depth/2],[x-width/2,y,z-depth/2]],color,parent);}
 function clearWorld(){world.removeFromParent();world.traverse(o=>{o.geometry?.dispose();if(o.material){for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();}});world=new THREE.Group();scene.add(world);labelLayer.replaceChildren();labels.length=0;objects.clear();goals.clear();taskGuides.clear();worldBuilt=false;}
 function addFurniture(c){
  const g=new THREE.Group();g.position.fromArray(c.center);g.quaternion.fromArray(c.quaternion||[0,0,0,1]);world.add(g);
  const [w,h,d]=c.size;
  g.name=c.name;
  if(c.kind==='floor'){box(c.size,[0,0,0],c.color||'#e2e5dc',g);return;}
  if(c.kind==='wall'){box(c.size,[0,0,0],c.color||'#e6e4d9',g);return;}
  if(c.kind==='door'){box(c.size,[0,0,0],c.color||'#638c84',g);return;}
  if(c.name.includes('rail')){box(c.size,[0,0,0],c.color||'#84a9a3',g);box([w-.3,.4,d-.3],[0,h/2-.2,0],'#d5e4db',g);return;}
  // Solid cabinetry agrees with the engine's solid support collider.
  box([w-.2,h-3,d-.2],[0,-1.5,0],'#e2e4da',g);box([w,3,d],[0,h/2-1.5,0],c.color||'#bda888',g);
  box([w-.5,h-10,.3],[0,-1,d/2-.3],'#c5d1c5',g);box([.5,h-10,.35],[0,-1,d/2-.1],'#8ea69c',g);
  for(const x of[-4,4])box([1,7,.6],[x,h*.2,d/2+.1],'#728c80',g);
 }
 function buildWorld(){
  clearWorld();
  for(const collider of PROGRESSION_WORLD_COLLIDERS)addFurniture(collider);
  world.add(createHouseDecor());
  for(let x=-400;x<=400;x+=50)line([[x,.12,-400],[x,.12,300]],'#cad2c9');
  for(let z=-400;z<=300;z+=50)line([[-400,.12,z],[400,.12,z]],'#cad2c9');
  ring([0,.35,0],76,76,'#6d8e84');
  label('FRONT DOOR · ALWAYS OPEN',[0,225,315],'#52766b',{houseOnly:true});
  for(const t of PROGRESSION_TASKS){
   const src=poseOf(t),dst=poseOf(t,true),dims=t.scenario.objectDimensions;
   const object=buildObject(t);object.userData.taskId=t.id;object.name=`${t.short} · live object`;object.position.fromArray(src.position);object.quaternion.fromArray(src.quaternion);world.add(object);objects.set(t.id,object);
   const goal=buildObject(t);goal.name=`${t.short} · finish marker`;goal.position.fromArray(dst.position);goal.quaternion.fromArray(dst.quaternion);goal.traverse(o=>{if(o.material){o.material.color.set('#2e9b87');o.material.transparent=true;o.material.opacity=.23;o.material.depthWrite=false;o.castShadow=false;}});world.add(goal);goals.set(t.id,goal);
   const guides=new THREE.Group();guides.name=`${t.short} · task guides`;world.add(guides);taskGuides.set(t.id,guides);
   ring([t.source[0],t.scenario.sourceSurfaceY+.25,t.source[2]],dims[0]+10,dims[2]+10,'#be8a3d',guides);
   if(t.id!=='bin')ring([t.target[0],t.scenario.targetSurfaceY+.3,t.target[2]],dims[0]+12,dims[2]+12,'#2e8b77',guides);
   label(`${t.index+1} · ${t.short}`,src.position,'#42655c',{taskId:t.id,anchor:object,offset:dims[1]/2+24});
   label(t.id==='bin'?'FINISH · UPRIGHT':'FINISH',dst.position.map((v,i)=>i===1?v+dims[1]/2+24:v),'#247b68',{taskId:t.id,goal:true});
   if(t.rules?.kind==='level-lift'){
    const[x,y,z]=t.source,lift=t.rules.liftHeight||35,r=18;
    line([[x,y,z],[x,y+lift,z]],'#bd8a3c',guides,true);
    for(const sign of[-1,1])line([[x+sign*r,y,z],[x+sign*r,y+lift,z]],'#d1a96c',guides,true);
    ring([x,y+lift,z],r*2,r*2,'#bd8a3c',guides);
    label(`LIFT ${lift} cm`,[x+r+13,y+lift,z],'#946b31',{taskId:t.id,goal:true});
   }
  }
  worldBuilt=true;
 }
 function setTask(nextTask,nextDesign,options={}){
  const first=!worldBuilt;task=nextTask;design=copy(nextDesign);if(first)buildWorld();
  if(Object.hasOwn(options,'objectStates'))updateObjects(options.objectStates||{},{resetMissing:true});
  for(const[id,goal]of goals)goal.visible=visibleGoal&&id===task.id;
  for(const[id,guides]of taskGuides)guides.visible=id===task.id;
  updateRobot(nextDesign);resize();if(first)frame('house');dirty=true;
 }
 function updateRobot(nextDesign,pose){
  design=copy(nextDesign);const key=JSON.stringify({joints:design.joints.map(({angle,...j})=>j),mobile:design.base.mobile,profile:design.base.profile,tool:design.tool});
  if(key!==robotKey||!robot){robot?.dispose();robot=createRobot(design,design.tool===null?null:gripperMesh());scene.add(robot.group);robotKey=key;}
  robot.update(pose?.angles||design.joints.map(j=>j.angle),pose?.base||design.base);robot.setGripper(pose?.grip||'open',pose?.gripGap??pose?.gap);dirty=true;
 }
 function updateObject(state,taskId=task?.id){const object=objects.get(taskId),pose=state?.pose||state?.objectPose||state;if(!object||!pose?.position)return;object.position.fromArray(pose.position);object.quaternion.fromArray(pose.quaternion||[0,0,0,1]);dirty=true;}
 function updateObjects(states={}, {resetMissing=true}={}){for(const t of PROGRESSION_TASKS){if(states[t.id])updateObject(states[t.id],t.id);else if(resetMissing)updateObject(poseOf(t),t.id);}dirty=true;}
 function setTargetVisible(visible){visibleGoal=!!visible;for(const[id,goal]of goals)goal.visible=visibleGoal&&id===task?.id;dirty=true;}
 function frame(mode='both'){
  if(!task||!design)return;viewMode=mode;
  if(mode==='house'){
   framePoints(camera,controls,[[-410,0,-410],[410,220,-410],[-410,0,450],[410,220,450]],{elevation:.95,azimuth:-.42,padding:1.08,minDistance:550,maxDistance:2000});dirty=true;return;
  }
  const pts=[[(design.base.x||0)-45,0,(design.base.z||0)+45],[(design.base.x||0)+45,160,(design.base.z||0)-45]];
  const points=mode==='tasks'?PROGRESSION_TASKS.flatMap(t=>[t.source,t.target]):mode==='start'?[task.source]:mode==='finish'?[task.target]:[task.source,task.target];
  for(const p of points){pts.push([p[0]-40,0,p[2]-40],[p[0]+40,p[1]+70,p[2]+40]);}
  const fk=forwardKinematics(design);pts.push(...fk.joints.map(j=>j.position),fk.tip);
  // A continuous run keeps one fixed camera on the robot and all six stations.
  // The full-room view remains available separately through House overview.
  framePoints(camera,controls,pts,{elevation:.9,azimuth:mode==='tasks'?-.55:-.35,padding:mode==='tasks'?1.08:1.15,minDistance:250,maxDistance:1400});dirty=true;
 }
 function setRunning(value){running=!!value;renderer.setInteractive?.(running);dirty=true;}
 function resize(){if(disposed)return;const rect=host.getBoundingClientRect(),w=Math.max(1,Math.round(rect.width)),h=Math.max(1,Math.round(rect.height));if(w===width&&h===height)return;width=w;height=h;renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();dirty=true;}
 function render(){if(disposed||document.hidden)return;resize();if(!dirty)return;renderer.render(scene,camera);for(const l of labels){
  const selected=l.taskId===task?.id;
  if(l.anchor)l.position.copy(l.anchor.position).add(new THREE.Vector3(0,l.offset,0));
  const p=l.position.clone().project(camera);
  l.el.hidden=p.z>1||p.z< -1||Math.abs(p.x)>1.12||Math.abs(p.y)>1.12||(l.goal&&(!selected||!visibleGoal))||(l.houseOnly&&viewMode!=='house');
  l.el.style.opacity=l.taskId&&!selected?'.65':'1';
  l.el.style.fontWeight=selected?'750':'600';
  l.el.style.transform=`translate(${Math.max(3,Math.min(width-120,(p.x*.5+.5)*width))}px,${Math.max(4,Math.min(height-32,(-p.y*.5+.5)*height))}px)`;
 }dirty=false;}
 controls.addEventListener('change',()=>{dirty=true;});
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(()=>{resize();frame(viewMode);render();}):null;observer?.observe(host);
 function dispose(){if(disposed)return;disposed=true;observer?.disconnect();controls.dispose();robot?.dispose();clearWorld();renderer.dispose();labelLayer.remove();note.remove();renderer.domElement.remove();}
 return {setTask,updateRobot,updateObject,updateObjects,setTargetVisible,setRunning,render,resize,frame,dispose,selectJoint(id){robot?.selectJoint(id);dirty=true;},get fallback(){return graphics.fallback;},get canvas(){return renderer.domElement;},get scene(){return scene;},get camera(){return camera;},get objectStates(){return Object.fromEntries([...objects].map(([id,o])=>[id,{pose:{position:o.position.toArray(),quaternion:o.quaternion.toArray()}}]));}};
}
