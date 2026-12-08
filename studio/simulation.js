import {GRIPPER,gripperBoxes,gripCandidate} from './gripper.js?v=home-grip-audit-1';
import RAPIER from '../vendor/rapier.mjs';
import {isSelectedBaseSupportContact} from './placement.js?v=home-grip-audit-1';

// One model millimetre represents one real-world centimetre in the 1:10 scenes.
export const PHYSICS_SCALE = 0.01;
const S=PHYSICS_SCALE,FIXED_DT=1/120;
let initialized;
export async function initPhysics(){if(!initialized)initialized=RAPIER.init().then(()=>RAPIER);return initialized;}
export const PHYSICS_MESSAGES={
 ready:{en:'Ready to test. Run your program to move the object.',zh:'准备测试。运行程序，让物体随接触而运动。'},
 approach:{en:'Approach, support, transport and release the object.',zh:'接近、支撑、搬运并释放物体。'},
 carrying:{en:'The tool is supporting the object. Move toward the destination.',zh:'工具正在支撑物体。请移向目标位置。'},
 withdraw:{en:'Withdraw every robot part from the object to finish placement.',zh:'让所有机器人部件离开物体，完成放置。'},
 support:{en:'Lower the object onto the highlighted destination surface.',zh:'将物体放到高亮标记的目标支撑面上。'},
 settle:{en:'The object is on the destination. Allow it to settle.',zh:'物体已在目标面上。请等待它静止。'},
 upright:{en:'Place the object upright.',zh:'请将物体直立放置。'},
 tipViolation:{en:'The object tipped during this run. Reset and revise the movement.',zh:'本次运行中物体曾倾倒。请重置并调整运动。'},
 collisionViolation:{en:'The robot hit an obstacle or itself. Reset and revise the path.',zh:'机器人碰到了障碍物或自身部件。请重置并调整路径。'},
 unsafeReleaseViolation:{en:'The upright object fell after release. Lower it onto the destination before withdrawing.',zh:'需要直立的物体在释放后发生了坠落。请先将它放到目标面上，再撤回工具。'},
 uncontrolledDrop:{en:'The upright object fell more than {limit} mm after release.',zh:'需要直立的物体在释放后下落超过了 {limit} 毫米。'},
 dropViolation:{en:'The object fell outside the destination. Reset and revise the tool or path.',zh:'物体掉落在目标位置之外。请重置并修改工具或路径。'},
 complete:{en:'Mission complete: the object is resting on the destination and fully released.',zh:'任务完成：物体已稳定放在目标面上，并完全脱离机器人。'},
 lift:{en:'The object is clear of its starting support.',zh:'物体已离开起始支撑面。'},
 drop:{en:'The object fell outside the destination.',zh:'物体掉落在目标位置之外。'},
 tip:{en:'The object exceeded the upright limit.',zh:'物体倾斜超过了直立限制。'},
 collision:{en:'{part} touched {obstacle}.',zh:'{part}碰到了{obstacle}。'},
 selfCollision:{en:'Robot parts collided: {part} and {obstacle}.',zh:'机器人部件相撞：{part}与{obstacle}。'},
 placed:{en:'Object placed and fully released at the destination.',zh:'物体已在目标位置放置并完全释放。'},
};
export function translatePhysicsMessage(key,params={},lang='en'){
 let text=PHYSICS_MESSAGES[key]?.[lang]||PHYSICS_MESSAGES[key]?.en||key||'';
 for(const [k,v]of Object.entries(params||{}))text=text.replaceAll(`{${k}}`,String(v));return text;
}
const xyz=(v,scale=1)=>({x:v[0]*scale,y:v[1]*scale,z:v[2]*scale});
const quat=q=>({x:q[0],y:q[1],z:q[2],w:q[3]});
const arr=p=>[p.x,p.y,p.z];
function normalQuaternion(q){const a=Array.isArray(q)&&q.length===4?q:[0,0,0,1],n=Math.hypot(...a);return n>0&&a.every(Number.isFinite)?a.map(x=>x/n):[0,0,0,1];}
function validPose(p){if(!p||!Array.isArray(p.position)||p.position.length!==3||!p.position.every(Number.isFinite))throw Error('A finite robot pose is required.');return{position:[...p.position],quaternion:normalQuaternion(p.quaternion)};}
function rotate(q,v){const[x,y,z,w]=q,[vx,vy,vz]=v,tx=2*(y*vz-z*vy),ty=2*(z*vx-x*vz),tz=2*(x*vy-y*vx);return[vx+w*tx+y*tz-z*ty,vy+w*ty+z*tx-x*tz,vz+w*tz+x*ty-y*tx];}
const magnitude=v=>Math.hypot(v.x,v.y,v.z);
const pairKey=(a,b)=>a<b?`${a}:${b}`:`${b}:${a}`;
const corners=(size,center=[0,0,0])=>[-1,1].flatMap(x=>[-1,1].flatMap(y=>[-1,1].map(z=>[center[0]+x*size[0]/2,center[1]+y*size[1]/2,center[2]+z*size[2]/2])));
function ringPoints(radius,y,center=[0,0,0],count=32){return Array.from({length:count},(_,i)=>{const a=i*2*Math.PI/count;return[center[0]+radius*Math.cos(a),center[1]+y,center[2]+radius*Math.sin(a)]});}

/** Rigid-object contact model. Robot motion is commanded; obstacle violations are reported and invalidate a run. */
export class TaskSimulation{
 constructor({scenario,colliders=[],handMesh=null,onEvent=()=>{}}){
  if(!initialized)throw Error('Call and await initPhysics() before creating a simulation.');
  this.scenario=scenario;this.environment=colliders.map(c=>({...c,center:[...c.center],size:[...c.size]}));this.handMesh=handMesh;this.onEvent=onEvent;
  this.handPose={position:[0,30,140],quaternion:[0,0,0,1]};this.robotDescriptors=[];this._createWorld();
 }
 _message(key,params={}){this._messageKey=key;this._messageParams=params;this._lastMessage=translatePhysicsMessage(key,params);}
 _event(type,key,params={}){this.onEvent({type,messageKey:key,messageParams:params,message:translatePhysicsMessage(key,params)});}
 _createWorld(){
  this.world=new RAPIER.World({x:0,y:-9.81,z:0});this.world.timestep=FIXED_DT;this.world.integrationParameters.numSolverIterations=10;
  this.queue=new RAPIER.EventQueue(true);this.tags=new Map();this.environmentHandles=new Set();this.handHandles=new Set();this.objectHandles=new Set();this.robotBodies=[];
  this.handObjectContacts=new Set();this.robotObjectContacts=new Set();this.objectEnvironmentContacts=new Set();this.contactPairs=new Set();this.blockingContacts=new Map();
  this.accumulator=0;this.settleTime=0;this.hasLifted=false;this.hasMoved=false;this.hasEngaged=false;this._elapsed=0;this._collisions=0;this._drops=0;this._success=false;this._tilted=false;this._uprightViolation=false;this._tipTime=0;this._peakTilt=0;this._pathValid=true;this._destinationSupported=false;this._insideTarget=undefined;this._resting=undefined;this._progress=0;this._distance=0;this._dropEpisode=false;this._dropRecoveryTime=0;this._unsupportedStartBottom=null;this._dropReason=null;this._highestBottom=-Infinity;this._lastStatus='ready';this._message('ready');
  const names=this.scenario.destinationSupportNames;
  for(const d of this.environment){
   const desc=RAPIER.ColliderDesc.cuboid(...d.size.map(v=>v*S/2)).setTranslation(...d.center.map(v=>v*S)).setFriction(.65).setRestitution(0).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS).setActiveCollisionTypes(RAPIER.ActiveCollisionTypes.ALL);
   if(d.quaternion)desc.setRotation(quat(normalQuaternion(d.quaternion)));
   const c=this.world.createCollider(desc);this.tags.set(c.handle,{role:'environment',name:d.name||'environment',destination:names?names.includes(d.name):/^target.*(floor|tray|platform|pedestal|support)|destination.*(floor|surface|support)/i.test(d.name||''),descriptor:d});this.environmentHandles.add(c.handle);
  }
  this._createObject();this._createHand();this.setRobotBodies(this.robotDescriptors,true);
 }
 _createObject(){
  const sc=this.scenario,id=sc.id||'classroom',d=this.dimensions=[...(sc.objectDimensions||[26,26,26])],g=sc.bodyGeometry||sc.collisionShape||{},source=sc.source||[-90,53,-30];
  // Freely carried objects must respond when a kinematic support moves away.
  // Hinged doors keep a permanent physical support and may sleep normally.
  this.objectBody=this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(...source.map(v=>v*S)).setRotation(quat(normalQuaternion(sc.sourceQuaternion))).setCcdEnabled(true).setCanSleep(sc.objective==='door').setLinearDamping(.15).setAngularDamping(.5));
  const specs=[];this.objectPoints=[];this.placementPoints=null;
  const add=(desc,weight,points)=>{if(!desc)throw Error('The object collision shape could not be constructed.');specs.push({desc,weight});this.objectPoints.push(...points);};
  const cylinder=(radius,height,center=[0,0,0],weight=1)=>add(RAPIER.ColliderDesc.cylinder(height*S/2,radius*S).setTranslation(...center.map(v=>v*S)),weight,[...ringPoints(radius,-height/2,center),...ringPoints(radius,height/2,center)]);
  if(id==='kitchen'||g.type==='cup'){
   const r=g.radius??g.outerRadius??d[0]/2,h=g.height??d[1],th=g.wallThickness??Math.min(2,r*.17),base=g.baseThickness??g.bottomThickness??th,segments=24;
   cylinder(r,base,[0,-h/2+base/2,0],Math.PI*r*r*base);
   for(let i=0;i<segments;i++){
    const a=i*Math.PI*2/segments,q=[0,Math.sin(a/2),0,Math.cos(a/2)],size=[2*Math.PI*(r-th/2)/segments*1.015,h-base,th],center=[Math.sin(a)*(r-th/2),base/2,Math.cos(a)*(r-th/2)];
    add(RAPIER.ColliderDesc.cuboid(...size.map(v=>v*S/2)).setTranslation(...center.map(v=>v*S)).setRotation(quat(q)),size.reduce((a,b)=>a*b,1),corners(size).map(p=>rotate(q,p).map((v,j)=>v+center[j])));
   }
   const handle=g.handle||sc.handle||{center:[r*1.42,0,0],radius:r*.67,tube:th};const hr=handle.radius,ht=handle.tube,hc=handle.center||[r+hr*.65,0,0],n=24;
   for(let i=0;i<n;i++){
    const a=i*2*Math.PI/n,turn=a+Math.PI/2,q=[0,0,Math.sin(turn/2),Math.cos(turn/2)],size=[2*Math.PI*hr/n*1.02,ht*2,ht*2],center=[hc[0]+hr*Math.cos(a),hc[1]+hr*Math.sin(a),hc[2]||0];
    add(RAPIER.ColliderDesc.cuboid(...size.map(v=>v*S/2)).setTranslation(...center.map(v=>v*S)).setRotation(quat(q)),size.reduce((a,b)=>a*b,1),corners(size).map(p=>rotate(q,p).map((v,j)=>v+center[j])));
   }
  }else if(id==='garden'||id==='gardening'||g.type==='pot'){
   const h=g.bodyHeight??d[1],rt=g.topRadius??d[0]/2,rb=g.bottomRadius??rt,cy=g.bodyCenterY??0;
   // A tapered pot rests on its bottom disk; the wider rim may overhang a goal.
   if(sc.placementFootprint==='base')this.placementPoints=ringPoints(rb,-h/2,[0,cy,0]);
   const points=[...ringPoints(rb,-h/2,[0,cy,0]),...ringPoints(rt,h/2,[0,cy,0])];
   if(Math.abs(rt-rb)<1e-6)cylinder(rt,h,[0,cy,0],Math.PI*rt*rt*h);
   else{
    add(RAPIER.ColliderDesc.convexHull(new Float32Array(points.flat().map(v=>v*S))),Math.PI*h*(rt*rt+rt*rb+rb*rb)/3,points);
    // An analytic bottom disk stabilises planar contacts without changing the pot envelope.
    cylinder(rb,.15,[0,cy-h/2+.075,0],Math.PI*rb*rb*.15);
   }
   if(g.rimHeight&&g.rimRadius)cylinder(g.rimRadius,g.rimHeight,[0,g.rimCenterY??(d[1]/2-g.rimHeight/2),0],Math.PI*g.rimRadius*g.rimRadius*g.rimHeight);
  }else if(g.type==='basket'){
   // A genuinely open basket. End-wall handles stay open so a fixed hook can
   // engage a rim or handle; no attachment or scripted object motion is used.
   const [w,h,depth]=d,t=Math.min(g.wallThickness??2.5,w/4,depth/4),b=g.bottomThickness??2.5;
   const box=(size,center)=>add(RAPIER.ColliderDesc.cuboid(...size.map(v=>v*S/2)).setTranslation(...center.map(v=>v*S)),size.reduce((a,v)=>a*v,1),corners(size,center));
   box([w,b,depth],[0,-h/2+b/2,0]);
   if(g.topThickness)box([w,g.topThickness,depth],[0,h/2-g.topThickness/2,0]);
   for(const sign of [-1,1])box([w,h-b,t],[0,b/2,sign*(depth-t)/2]);
   const openingW=Math.min(g.handleWidth??16,depth-4*t),openingH=Math.min(g.handleHeight??7,h/4),handleY=g.handleCenterY??16;
   const lo=handleY-openingH/2,hi=handleY+openingH/2,innerDepth=depth-2*t;
   for(const sign of [-1,1]){
    const x=sign*(w-t)/2;
    box([t,lo+h/2-b,innerDepth],[x,(-h/2+b+lo)/2,0]);
    box([t,h/2-hi,innerDepth],[x,(hi+h/2)/2,0]);
    for(const zSign of [-1,1])box([t,openingH,(innerDepth-openingW)/2],[x,handleY,zSign*(innerDepth+openingW)/4]);
   }
  }else if(sc.objectShape==='box'||id==='bedroom'){
   const rounding=Math.min(g.rounding??g.cornerRadius??.5,...d.map(v=>v/4));
   add(RAPIER.ColliderDesc.roundCuboid(...d.map(v=>(v/2-rounding)*S),rounding*S),1,corners(d));
  }else{
   const r=g.radius??d[1]/2;add(RAPIER.ColliderDesc.ball(r*S),1,[...ringPoints(r,0),[0,-r,0],[0,r,0]]);
  }
  const totalWeight=specs.reduce((s,p)=>s+p.weight,0),mass=Number.isFinite(sc.mass)&&sc.mass>0?sc.mass:.03;
  for(const {desc,weight}of specs){desc.setFriction(.8).setRestitution(.01).setMass(mass*weight/totalWeight).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);const c=this.world.createCollider(desc,this.objectBody);this.objectHandles.add(c.handle);this.tags.set(c.handle,{role:'object',name:sc.objectLabel||'object'});}
 }
 _createHand(){
  this.handBody=this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(...this.handPose.position.map(v=>v*S)).setRotation(quat(this.handPose.quaternion)));
  this.graspJoint=null;this.gripperState='open';this.gripperGap=GRIPPER.openGap;this.gripperCenter=0;this.gripMessage='';this.gripAssisted=false;this.jawColliders=[];
  if(this.handMesh?.gripper){for(const [i,b]of gripperBoxes().entries()){const d=RAPIER.ColliderDesc.cuboid(...b.size.map(v=>v*S/2)).setTranslation(...b.position.map(v=>v*S)).setFriction(1.2).setRestitution(0).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS).setActiveCollisionTypes(RAPIER.ActiveCollisionTypes.ALL);const c=this.world.createCollider(d,this.handBody);this.handHandles.add(c.handle);this.tags.set(c.handle,{role:'hand',name:b.id,id:'hand'});if(i)this.jawColliders.push(c);}}
  else if(this.handMesh?.positions?.length&&this.handMesh?.indices?.length){const positions=Float32Array.from(this.handMesh.positions,v=>v*S);const desc=RAPIER.ColliderDesc.trimesh(positions,new Uint32Array(this.handMesh.indices)).setFriction(.9).setRestitution(0).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS).setActiveCollisionTypes(RAPIER.ActiveCollisionTypes.ALL);const c=this.world.createCollider(desc,this.handBody);this.handHandles.add(c.handle);this.tags.set(c.handle,{role:'hand',name:'end effector',id:'hand'});}
 }
 setGripperState(state='open',{empty=false}={}){
  if(!this.handMesh?.gripper||state===this.gripperState)return {valid:true};
  this.gripperState=state;this.gripMessage='';this.gripAssisted=false;
  if(state==='open'){
   if(this.graspJoint)this.world.removeImpulseJoint(this.graspJoint,true);this.graspJoint=null;this.handObjectContacts.delete('gripper-grasp');this._setJawGap(GRIPPER.openGap);this.objectBody.wakeUp();return {valid:true};
  }
  if(empty||this.scenario.objective==='door'){this._setJawGap(GRIPPER.closedGap);return {valid:true};}
  const found=gripCandidate(this.handPose,this.objectPose,this.objectPoints);
  if(!found.valid){this.gripperState='open';this._setJawGap(GRIPPER.openGap);this.gripMessage=found.message;return found;}
  this._setJawGap(found.gap,found.centre);
  // A simplified firm grasp joins the object at its current pose. Opening
  // removes the joint, returning the object to gravity and surface contact.
  const data=RAPIER.JointData.fixed(xyz(found.position,S),quat(found.quaternion),{x:0,y:0,z:0},{x:0,y:0,z:0,w:1});
  this.graspJoint=this.world.createImpulseJoint(data,this.handBody,this.objectBody,true);this.graspJoint.setContactsEnabled(false);
  this.graspOffset=found;this.gripAssisted=found.assisted;this.handObjectContacts.add('gripper-grasp');this.hasEngaged=true;this.objectBody.wakeUp();return found;
 }
 _setJawGap(gap,centre=0){this.gripperGap=gap;this.gripperCenter=centre;this.jawColliders.forEach((c,i)=>c.setTranslationWrtParent({x:(centre+(i?1:-1)*(gap/2+2))*S,y:33*S,z:0}));}
 setHandPose(pose,immediate=false){this.handPose=validPose(pose);if(immediate){const p=xyz(this.handPose.position,S),q=quat(this.handPose.quaternion);this.handBody.setTranslation(p,true);this.handBody.setRotation(q,true);this.handBody.setNextKinematicTranslation(p);this.handBody.setNextKinematicRotation(q);if(this.handObjectContacts.size)this.objectBody.wakeUp();}}
 setHandMesh(mesh){this.handMesh=mesh;if(this.handBody){this.handHandles.forEach(h=>this.tags.delete(h));this.handHandles.clear();this.handObjectContacts.clear();this.world.removeRigidBody(this.handBody);this.objectBody.wakeUp();}this._createHand();}
 setRobotBodies(descriptors=[],immediate=false){
  const changed=descriptors.length!==this.robotBodies.length||descriptors.some((d,i)=>{const o=this.robotDescriptors[i];return!o||o.id!==d.id||o.shape!==d.shape||o.radius!==d.radius||o.halfHeight!==d.halfHeight||o.size.some((v,j)=>v!==d.size[j]);});
  if(changed){for(const b of this.robotBodies){this.tags.delete(b.collider.handle);this.world.removeRigidBody(b.body);}this.robotObjectContacts.clear();this.robotBodies=descriptors.map((d,i)=>{
   const p=validPose(d),body=this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(...p.position.map(v=>v*S)).setRotation(quat(p.quaternion)));
   const desc=(d.shape==='cylinder'?RAPIER.ColliderDesc.cylinder(d.halfHeight*S,d.radius*S):RAPIER.ColliderDesc.cuboid(...d.size.map(v=>v*S/2))).setFriction(.6).setRestitution(0).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS).setActiveCollisionTypes(RAPIER.ActiveCollisionTypes.ALL);
   const collider=this.world.createCollider(desc,body);this.tags.set(collider.handle,{role:'robot',name:d.name||d.id||`link ${i+1}`,id:d.id,kind:d.kind,jointIndex:d.jointIndex,adjacentIds:d.adjacentIds||[],ignoreHand:!!d.ignoreHand,descriptor:d});return{body,collider};});}
  this.robotDescriptors=descriptors.map(d=>({...d,position:[...d.position],quaternion:[...d.quaternion],size:[...d.size]}));
  descriptors.forEach((d,i)=>{const tag=this.tags.get(this.robotBodies[i].collider.handle);if(tag)tag.descriptor=d;if(immediate){const p=validPose(d),body=this.robotBodies[i].body,pos=xyz(p.position,S),q=quat(p.quaternion);body.setTranslation(pos,true);body.setRotation(q,true);body.setNextKinematicTranslation(pos);body.setNextKinematicRotation(q);}});
 }
 step(dt=FIXED_DT){if(!this.world||!Number.isFinite(dt)||dt<0)return this.metrics;this.accumulator+=Math.min(dt,.1);let remaining=Math.floor((this.accumulator+1e-10)/FIXED_DT);while(this.accumulator+1e-10>=FIXED_DT){this._advanceKinematic(this.handBody,this.handPose,1/remaining);this.robotBodies.forEach((b,i)=>this._advanceKinematic(b.body,this.robotDescriptors[i],1/remaining));this.world.step(this.queue);this._elapsed+=FIXED_DT;remaining--;this.queue.drainCollisionEvents((a,b,start)=>this._collision(a,b,start));this._checkBlockingContacts();this._evaluate(FIXED_DT);this.accumulator-=FIXED_DT;}return this.metrics;}
 _advanceKinematic(body,target,alpha){const p=body.translation(),q=body.rotation(),from=[q.x,q.y,q.z,q.w];let to=target.quaternion;if(from.reduce((s,v,i)=>s+v*to[i],0)<0)to=to.map(v=>-v);const rotation=normalQuaternion(from.map((v,i)=>v+(to[i]-v)*alpha));body.setNextKinematicTranslation({x:p.x+(target.position[0]*S-p.x)*alpha,y:p.y+(target.position[1]*S-p.y)*alpha,z:p.z+(target.position[2]*S-p.z)*alpha});body.setNextKinematicRotation(quat(rotation));}
 _collision(a,b,start){
  const ta=this.tags.get(a),tb=this.tags.get(b);if(!ta||!tb)return;const key=pairKey(a,b),roles=[ta.role,tb.role];
  const track=set=>{if(start)set.add(key);else set.delete(key);};
  if(roles.includes('object')){if(!start)this.blockingContacts.delete(key);if(start&&this.graspJoint&&roles.includes('environment')){const e=ta.role==='environment'?ta:tb;this._blockingContact(a,b,'collision',{part:'carried object',obstacle:e.name},true);}if(roles.includes('hand')){track(this.handObjectContacts);if(start)this.hasEngaged=true;}if(roles.includes('robot'))track(this.robotObjectContacts);if(roles.includes('environment'))track(this.objectEnvironmentContacts);return;}
  const env=ta.role==='environment'?ta:tb.role==='environment'?tb:null,moving=ta.role==='hand'||ta.role==='robot'?ta:tb.role==='hand'||tb.role==='robot'?tb:null;
  let self=false;
  if(env&&moving){if(moving.role==='robot'&&isSelectedBaseSupportContact(this.scenario,moving.descriptor,env.descriptor))return;if((/^(floor|ground|paving)/i.test(env.name)||this.scenario.robotBaseSupportNames?.includes(env.name))&&(moving.kind==='base'||moving.kind==='wheel'||/base|wheel/i.test(moving.name)))return;}
  else if((ta.role==='robot'||ta.role==='hand')&&(tb.role==='robot'||tb.role==='hand')){
   if(ta.role==='hand'&&tb.ignoreHand||tb.role==='hand'&&ta.ignoreHand)return;
   if(ta.adjacentIds?.includes(tb.id)||tb.adjacentIds?.includes(ta.id))return;self=true;
  }else return;
  if(start&&!this.contactPairs.has(key)){this.contactPairs.add(key);this._blockingContact(a,b,self?'selfCollision':'collision',{part:self?ta.name:moving.name,obstacle:self?tb.name:env.name});}else if(!start){this.contactPairs.delete(key);this.blockingContacts.delete(key);}
 }
 // House lessons allow a 2 mm contact margin. A touch remains recoverable;
 // pushing further into the surface is still rejected in teaching and replay.
 _blockingContact(a,b,message,params,carried=false){
  if(!this.scenario.contactTolerance){this._collisions++;this._event('collision',message,params);return;}
  this.blockingContacts.set(pairKey(a,b),{a,b,message,params,carried,reported:false});
 }
 _checkBlockingContacts(){
  // Grasping can begin while an object already touches furniture. Check those
  // pairs too; a shelf may support an object but its sides are still solid.
  if(this.graspJoint)for(const key of this.objectEnvironmentContacts){
   if(this.blockingContacts.has(key))continue;
   const [a,b]=key.split(':').map(Number),ta=this.tags.get(a),tb=this.tags.get(b),env=ta?.role==='environment'?ta:tb;
   if(env)this._blockingContact(a,b,'collision',{part:'carried object',obstacle:env.name},true);
  }
  const supporting=this.graspJoint?this._supportState().handles:null;
  for(const contact of this.blockingContacts.values()){
   if(contact.reported||contact.carried&&!this.graspJoint)continue;
   const a=this.world.getCollider(contact.a),b=this.world.getCollider(contact.b);
   const hit=a&&b?a.contactCollider(b,.01):null;
   if(contact.carried&&hit){
    const ta=this.tags.get(contact.a),tb=this.tags.get(contact.b),env=ta?.role==='environment'?ta:tb;
    const supports=[...(this.scenario.sourceSupportNames||[]),...(this.scenario.destinationSupportNames||[])];
    // Top support is normal placement contact, including contact with a tilted
    // corner. A named shelf is exempt only while it really supports the object;
    // its side, underside and deep penetration remain obstacles. A locked
    // grasp has up to 5 cm of top-contact tolerance before a release.
    if(supports.includes(env?.name)){
     const d=env.descriptor,pose=this.objectPose,top=d.center[1]+d.size[1]/2,bottom=pose.position[1]+this._bounds(pose.quaternion).min[1];
     const above=Math.abs(pose.position[0]-d.center[0])<=d.size[0]/2&&Math.abs(pose.position[2]-d.center[2])<=d.size[2]/2;
     const envHandle=ta?.role==='environment'?contact.a:contact.b;
     if(above&&pose.position[1]>top&&bottom>=top-5&&supporting.has(envHandle))continue;
    }
   }
   if(hit&&hit.distance < -this.scenario.contactTolerance*S){contact.reported=true;this._collisions++;this._event('collision',contact.message,contact.params);}
  }
 }
 _bounds(q,points=this.objectPoints){
  if(this.scenario.objectShape==='sphere'||this.scenario.id==='classroom'){const r=this.dimensions[1]/2;return{min:[-r,-r,-r],max:[r,r,r]};}
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(const p of points){const v=rotate(q,p);for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}}return{min,max};
 }
 _extents(q){const b=this._bounds(q);return b.max.map((v,i)=>Math.max(v,-b.min[i]));}
 _supportState(){
  let destination=false,source=false,other=false;const handles=new Set();
  const cy=this.objectBody.translation().y;
  for(const key of this.objectEnvironmentContacts){const[a,b]=key.split(':').map(Number),ta=this.tags.get(a),tb=this.tags.get(b),e=ta?.role==='environment'?ta:tb?.role==='environment'?tb:null;if(!e)continue;
   const ca=this.world.getCollider(a),cb=this.world.getCollider(b);if(!ca||!cb)continue;
   let supported=false;this.world.contactPair(ca,cb,m=>{if(Math.abs(m.normal().y)<.6)return;for(let i=0;i<m.numSolverContacts();i++){if(m.solverContactDist(i)<.5*S&&m.solverContactPoint(i).y<cy+.2*S){supported=true;break;}}});
   if(supported){handles.add(ta?.role==='environment'?a:b);if(e.destination)destination=true;else if(this.scenario.sourceSupportNames?.includes(e.name)||/^source/i.test(e.name))source=true;else other=true;}
  }return{destination,source,other,handles};
 }
 _evaluate(dt){
  const pose=this.objectPose,pos=pose.position,sc=this.scenario,source=sc.source||[-90,53,-30],target=sc.target||[110,43,-70],ts=sc.targetSize||[74,80,74],bounds=this._bounds(pose.quaternion),bottom=pos[1]+bounds.min[1],support=this._supportState();
  const upright=sc.upright??['kitchen','garden','gardening'].includes(sc.id),up=rotate(pose.quaternion,[0,1,0]),angle=Math.acos(Math.max(-1,Math.min(1,up[1])))*180/Math.PI;
  this._tilted=upright&&angle>(sc.maxTiltDegrees??20);this._peakTilt=Math.max(this._peakTilt||0,angle);this._tipTime=this._tilted?this._tipTime+dt:0;
  if(this._tipTime>=.2&&!this._uprightViolation&&(!sc.allowGravityRelease||this.graspJoint)){this._uprightViolation=true;this._event('tip','tip');}
  const moveThreshold=Math.min(25,Math.max(3,Math.hypot(target[0]-source[0],target[2]-source[2])*.1));this.hasMoved||=Math.hypot(pos[0]-source[0],pos[2]-source[2])>moveThreshold;
  const sourceY=sc.sourceSurfaceY??(source[1]-this.dimensions[1]/2),liftHeight=Math.max(2,Math.min(7,this.dimensions[1]*.2));
  if(!this.hasLifted&&bottom>sourceY+liftHeight){this.hasLifted=true;this._event('lift','lift');}
  this._highestBottom=Math.max(this._highestBottom,bottom);
  const footprint=this.placementPoints?this._bounds(pose.quaternion,this.placementPoints):bounds;
  const inside=pos[0]+footprint.min[0]>=target[0]-ts[0]/2-.3&&pos[0]+footprint.max[0]<=target[0]+ts[0]/2+.3&&pos[2]+footprint.min[2]>=target[2]-ts[2]/2-.3&&pos[2]+footprint.max[2]<=target[2]+ts[2]/2+.3;
  const released=!this.graspJoint&&!this.handObjectContacts.size&&!this.robotObjectContacts.size;
  const fallDistance=Math.max(2,this.dimensions[1]*.15),releaseLimit=sc.maxReleaseFall??5;
  const supported=!released||support.source||support.destination||support.other;
  if(!supported&&this._unsupportedStartBottom===null)this._unsupportedStartBottom=bottom;
  if(!supported)this._unsupportedStartBottom=Math.max(this._unsupportedStartBottom,bottom);
  const unsafeRelease=upright&&this.hasEngaged&&released&&this._unsupportedStartBottom!==null&&this._unsupportedStartBottom-bottom>releaseLimit;
  const fell=this.hasEngaged&&released&&(sc.allowGravityRelease?bottom< -80:((!inside&&bottom<Math.max(sourceY,this._highestBottom)-fallDistance)||unsafeRelease));
  if(fell&&!this._dropEpisode){this._dropEpisode=true;this._drops++;this._dropReason=unsafeRelease?'unsafeRelease':'outside';this._event('drop',unsafeRelease?'uncontrolledDrop':'drop',unsafeRelease?{limit:releaseLimit}:{});}
  if(supported)this._unsupportedStartBottom=null;
  const resting=magnitude(this.objectBody.linvel())<.055&&magnitude(this.objectBody.angvel())<.25;
  this._insideTarget=inside;this._resting=resting;
  // Contact can flicker while an object rolls off an edge. Re-arm only after
  // sustained stable support, so one physical fall emits one drop event.
  this._dropRecoveryTime=!fell&&resting&&(!released||support.source||support.destination)?this._dropRecoveryTime+dt:0;
  if(this._dropRecoveryTime>=.25)this._dropEpisode=false;
  this._destinationSupported=support.destination;
  this._pathValid=!this._uprightViolation&&this._collisions===0&&this._drops===0;
  if(inside&&support.destination&&resting&&!this._tilted&&released&&this.hasMoved&&this.hasEngaged&&this._pathValid)this.settleTime+=dt;else this.settleTime=0;
  this._distance=Math.hypot(pos[0]-target[0],pos[2]-target[2]);this._progress=inside?(support.destination?(released?90:80):70):this.hasLifted?55:this.handObjectContacts.size?30:this.hasMoved?20:0;
  const complete=this.settleTime>=.75;if(!this._success&&complete)this._event('success','placed');this._success=complete;if(complete)this._progress=100;
  if(this._success){this._lastStatus='succeeded';this._message('complete');}
  else if(this._collisions){this._lastStatus='invalid';this._message('collisionViolation');}
  else if(this._drops){this._lastStatus='dropped';this._message(this._dropReason==='unsafeRelease'?'unsafeReleaseViolation':'dropViolation');}
  else if(this._uprightViolation){this._lastStatus='invalid';this._message('tipViolation');}
  else if(inside){this._lastStatus='placing';this._message(this._tilted?'upright':!released?'withdraw':!support.destination?'support':'settle');}
  else if(this.handObjectContacts.size&&this.hasLifted){this._lastStatus='carrying';this._message('carrying');}
  else{this._lastStatus='running';this._message(this._tilted?'upright':'approach');}
 }
 get objectPose(){const p=this.objectBody.translation(),q=this.objectBody.rotation();return{position:arr(p).map(v=>v/S),quaternion:[q.x,q.y,q.z,q.w]};}
 get metrics(){return{grip:this.gripperState||'open',gripperGap:this.gripperGap,gripperCenter:this.gripperCenter,grasped:!!this.graspJoint,gripAssisted:!!this.gripAssisted,gripMessage:this.gripMessage,status:this._lastStatus,elapsed:this._elapsed,collisions:this._collisions,drops:this._drops,tilted:!!this._tilted,uprightViolation:this._uprightViolation,peakTilt:this._peakTilt||0,pathValid:this._pathValid??true,success:this._success,progress:this._progress||0,distance:this._distance??0,message:this._lastMessage,messageKey:this._messageKey,messageParams:this._messageParams,touchingHand:this.handObjectContacts.size>0,touchingRobot:this.robotObjectContacts.size>0,destinationSupported:!!this._destinationSupported,insideTarget:this._insideTarget,resting:this._resting,released:!this.graspJoint&&!this.handObjectContacts.size&&!this.robotObjectContacts.size,transported:this.hasMoved,engaged:this.hasEngaged};}
 /** Transaction for a teaching command: failed moves restore without replaying
  * hundreds of earlier points. Physics handles remain stable in a snapshot. */
 checkpoint(){
  if(this.hinge)return null;
  const retained=new Set(['scenario','environment','handMesh','onEvent','world','queue','objectBody','handBody','graspJoint','robotBodies','jawColliders']);
  const state=structuredClone(Object.fromEntries(Object.entries(this).filter(([key])=>!retained.has(key))));
  return {world:this.world.takeSnapshot(),state,object:this.objectBody.handle,hand:this.handBody.handle,grasp:this.graspJoint?.handle,robot:this.robotBodies.map(b=>[b.body.handle,b.collider.handle]),jaws:this.jawColliders.map(c=>c.handle)};
 }
 restoreCheckpoint(saved){
  const world=RAPIER.World.restoreSnapshot(saved.world);
  this.world.free();this.queue.free();this.world=world;this.queue=new RAPIER.EventQueue(true);
  // Remove optional fields (such as a newly created grasp offset) added by the
  // rejected command, then put contact and outcome state back exactly.
  for(const key of ['graspOffset'])if(!(key in saved.state))delete this[key];
  Object.assign(this,structuredClone(saved.state));
  this.objectBody=world.getRigidBody(saved.object);this.handBody=world.getRigidBody(saved.hand);
  this.graspJoint=saved.grasp===undefined?null:world.getImpulseJoint(saved.grasp);
  this.robotBodies=saved.robot.map(([b,c])=>({body:world.getRigidBody(b),collider:world.getCollider(c)}));
  this.jawColliders=saved.jaws.map(c=>world.getCollider(c));
 }
 reset(){this.world?.free();this.queue?.free();this._createWorld();}
 dispose(){this.world?.free();this.queue?.free();this.world=null;this.queue=null;}
}
