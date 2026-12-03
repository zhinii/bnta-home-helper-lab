import assert from 'node:assert/strict';
import * as THREE from './dist/vendor/three.module.js';
import { SCENARIOS, createEnvironment } from './dist/studio/environments.js';
import { initPhysics, TaskSimulation } from './dist/studio/simulation.js';
import { initHandCAD, buildHand } from './dist/studio/hand-cad.js';
import { DEFAULT_DESIGN, forwardKinematics, createRobot, solveIK, normalizeDesign, baseFitsBounds, getBaseFootprint, getJointProfile } from './dist/studio/robot.js';
import { ProgramRunner, validateProgram, flattenProgram, formatProgramError, baseMotionFitsBounds } from './dist/studio/program.js';
const clone = x => JSON.parse(JSON.stringify(x));
const approx = (a,b,tol=1e-6) => assert.ok(Math.abs(a-b)<=tol, `${a} != ${b}`);
const nearArray = (a,b,tol=1e-6) => a.forEach((v,i)=>approx(v,b[i],tol));

// Forward chain has independently calculable poses.
const simple = {base:{x:10,z:20,yaw:0,mobile:false},joints:[{id:'j',axis:'x',length:100,angle:90,min:-180,max:180,width:20}],parts:[]};
nearArray(forwardKinematics(simple).tip,[10,132,20]);
nearArray(forwardKinematics(simple,[0]).tip,[10,32,-80]);
nearArray(forwardKinematics({...simple,base:{...simple.base,yaw:90}},[0]).tip,[-90,32,20]);
// Rendered hierarchy and independent forward transform must agree for arbitrary axes and counts.
const many=clone(DEFAULT_DESIGN);many.joints.push({id:'j5',axis:'z',length:57,angle:33,min:-180,max:180,width:18});
const arm=createRobot(many,null),values=[45,32,-77,26,66],base={...many.base,x:21,z:91,yaw:-28};
arm.update(values,base);const pose=arm.getHandPose(),fk=forwardKinematics(many,values,base);
nearArray(pose.position,fk.handPose.position);
approx(Math.abs(pose.quaternion.reduce((s,v,i)=>s+v*fk.handPose.quaternion[i],0)),1);
assert.equal(arm.getBodies().filter(b=>b.kind==='joint').length,many.joints.length);
assert.equal(arm.getBodies().filter(b=>b.kind==='link').length,many.joints.length);
assert.ok(arm.getBodies().some(b=>b.id==='tool:mount'));arm.dispose();

const design=clone(DEFAULT_DESIGN);
const program=[{id:'a',type:'joint',jointId:'j2',angle:80,duration:2},{id:'b',type:'wait',duration:1},{id:'c',type:'pose',angles:[30,60,-30,0],duration:3}];
assert.equal(validateProgram(program,design).valid,true);
const run=(dt)=>{const r=new ProgramRunner({design,program});r.play();for(let i=0;i<20000&&r.state.status==='running';i++)r.update(dt);return r};
const fast=run(.33),slow=run(1/120);assert.equal(fast.state.status,'complete');nearArray(fast.pose.angles,[30,60,-30,0]);nearArray(slow.pose.angles,fast.pose.angles);approx(fast.state.elapsed,6);approx(slow.state.elapsed,6);approx(fast.state.progress,1);
// A timed Step does not teleport, and pauses at exactly one block boundary.
const stepped=new ProgramRunner({design,program});stepped.step();stepped.update(1);approx(stepped.pose.angles[1],67.5);assert.equal(stepped.state.status,'running');stepped.update(4);assert.equal(stepped.state.status,'paused');approx(stepped.state.elapsed,2);approx(stepped.pose.angles[1],80);stepped.update(8);approx(stepped.state.elapsed,2);stepped.play();stepped.update(4);assert.equal(stepped.state.status,'complete');stepped.reset();nearArray(stepped.pose.angles,design.joints.map(j=>j.angle));
const paused=new ProgramRunner({design,program});paused.play();paused.update(.25);paused.pause();const frozen=paused.pose;paused.update(100);assert.deepEqual(paused.pose,frozen);
// Fixed bases reject drive and hidden base movement saved in a pose.
assert.equal(validateProgram([{type:'drive',distance:10,duration:1}],design).valid,false);
assert.equal(validateProgram([{type:'pose',angles:[0,55,-65,10],base:{x:10},duration:1}],design).valid,false);
assert.equal(validateProgram([{type:'joint',jointId:'deleted',angle:0,duration:1}],design).valid,false);
assert.equal(validateProgram([{type:'pose',angles:[0,0],duration:1}],design).valid,false);
assert.equal(validateProgram([{type:'joint',jointId:'j2',angle:170,duration:1}],design).valid,false);
assert.equal(validateProgram([{type:'wait',duration:0}],design).valid,false);
let errorMessage='';const invalid=new ProgramRunner({design,program:[{type:'drive',distance:20,duration:1}],onEvent:e=>{if(e.type==='error')errorMessage=e.message}});assert.equal(invalid.play(),false);assert.ok(errorMessage.includes('mobile'));
// Surface-mounted robots keep their chosen support throughout every taught movement.
const tableDesign={...clone(design),base:{x:0,y:75,z:0,yaw:0,mobile:false,profile:'compact',supportId:'dining-table'}};
const tablePose={type:'pose',angles:tableDesign.joints.map(j=>j.angle),duration:1,base:{...tableDesign.base}};
assert.equal(validateProgram([tablePose],tableDesign).valid,true);
const mounted=new ProgramRunner({design:tableDesign,program:[tablePose]});assert.equal(mounted.play(),true);mounted.update(.5);approx(mounted.pose.base.y,75);mounted.update(.5);approx(mounted.pose.base.y,75);assert.equal(mounted.pose.base.supportId,'dining-table');
for(const [key,value,reason] of [['y',0,'supportHeight'],['profile','standard','baseProfile'],['supportId','floor','baseSupport'],['x',1,'fixedBase'],['z',1,'fixedBase'],['yaw',10,'fixedBase'],['mobile',true,'baseProfile']]){
 const changed={...tablePose,base:{...tablePose.base,[key]:value}},validation=validateProgram([changed],tableDesign);
 assert.equal(validation.valid,false);assert.ok(validation.errorDetails.some(e=>e.key==='program.'+reason),key);
 const denied=new ProgramRunner({design:tableDesign,program:[changed]});assert.equal(denied.play(),false);assert.equal(denied.pose.base.y,75);
}
for(const base of [{...tableDesign.base,mobile:true},{...tableDesign.base,mobile:true,y:0},{...tableDesign.base,mobile:true,y:0,profile:'standard'},{...tableDesign.base,mobile:true,y:0,supportId:'floor'}]) {
 const draft={...design,base}, steps=[{type:'wait',duration:1}];
 assert.ok(validateProgram(steps,draft).errorDetails.some(e=>e.key==='program.mobileFloor'));
 assert.equal(new ProgramRunner({design:draft,program:steps}).play(),false);
}
assert.equal(baseMotionFitsBounds(tableDesign.base,{...tableDesign.base,y:0}),false);
const elevatedMobile={...design,base:{x:0,y:0,z:0,yaw:0,mobile:true,profile:'standard',supportId:'floor'}};
assert.equal(validateProgram([{...tablePose,base:{...elevatedMobile.base,y:75}}],elevatedMobile).valid,false);
// Drive heading and repeats produce a closed square without accumulating drift.
const mobile=clone(design);mobile.base={x:0,z:0,yaw:0,mobile:true};
const square=[{id:'repeat',type:'repeat',count:4,steps:[{id:'drive',type:'drive',distance:50,duration:1},{id:'turn',type:'turn',angle:90,duration:1}]}];
assert.equal(flattenProgram(square).length,8);const loop=new ProgramRunner({design:mobile,program:square});loop.play();loop.update(20);approx(loop.pose.base.x,0);approx(loop.pose.base.z,0);approx(loop.pose.base.yaw,360);approx(loop.state.elapsed,8);
const sideways=new ProgramRunner({design:{...mobile,base:{...mobile.base,yaw:90}},program:[{type:'drive',distance:30,duration:1}]});sideways.play();sideways.update(1);approx(sideways.pose.base.x,-30);approx(sideways.pose.base.z,0);
assert.throws(()=>flattenProgram([{type:'repeat',count:20,steps:[{type:'repeat',count:20,steps:[{type:'repeat',count:20,steps:[{type:'wait',duration:1}]}]}]}]),/1000/);
assert.equal(flattenProgram([{type:'repeat',count:2,steps:[{type:'wait',duration:1}]}])[1]._topIndex,0);
// Position solver reaches a known reachable point and reports an unreachable one.
const goal=forwardKinematics(design,[-25,65,-55,-10]).tip;
const solved=solveIK(design,goal,design.joints.map(j=>j.angle),{iterations:120,tolerance:1});assert.equal(solved.reached,true);assert.ok(solved.distance<1);
const unreachable=solveIK(design,[10000,10000,10000]);assert.equal(unreachable.reached,false);
// Defensive normalization rejects inherited names and preserves the actual saved base position.
for(const axis of ['constructor','toString','__proto__','invalid']) {
  const sanitized=normalizeDesign({...simple,joints:[{...simple.joints[0],axis}]});
  assert.equal(sanitized.joints[0].axis,'x');
  assert.ok(forwardKinematics(sanitized).tip.every(Number.isFinite));
}
const farBase=normalizeDesign({...design,base:{x:220,z:-201,yaw:725,mobile:true}});
assert.deepEqual(farBase.base,{x:220,z:-201,yaw:725,mobile:true});
const room={minX:-240,maxX:240,minZ:-210,maxZ:210};
assert.equal(baseFitsBounds(farBase.base,room),false);
assert.equal(validateProgram([{type:'wait',duration:1}],{...farBase,floorBounds:room}).errorDetails[0].key,'program.startBounds');
// The full base footprint remains in bounds, not just its centre. The middle of a turn matters.
const edge={x:200,z:0,yaw:0,mobile:true}, turned={...edge,yaw:90};
assert.equal(baseFitsBounds(edge,room),true);assert.equal(baseFitsBounds(turned,room),true);
assert.equal(baseMotionFitsBounds(edge,turned,room),false);
assert.equal(baseMotionFitsBounds({...edge,x:190},{...turned,x:190},room),true);
assert.equal(baseMotionFitsBounds({...edge,x:0},{...turned,x:0,yaw:36000000},room),true);
const cornerRun=validateProgram([{type:'turn',angle:90,duration:1}],{...mobile,base:edge,floorBounds:room});
assert.ok(cornerRun.errorDetails.some(e=>e.key==='program.bounds'));
assert.equal(validateProgram([{type:'drive',distance:500,duration:1}],{...mobile,floorBounds:room}).valid,false);
// Built geometry covers wheels, bearing housings and every visible link; only mechanical neighbours are exempt.
const robotBodies=forwardKinematics(mobile).bodies;
assert.equal(robotBodies.filter(b=>b.kind==='wheel').length,4);
const shoulder=robotBodies.find(b=>b.id==='j2:joint'), link1=robotBodies.find(b=>b.id==='j1:link'), link3=robotBodies.find(b=>b.id==='j3:link');
assert.equal(shoulder.shape,'cylinder');const shoulderProfile=getJointProfile(mobile.joints[1]);approx(shoulder.radius,shoulderProfile.radius);approx(shoulder.halfHeight,shoulderProfile.halfHeight);assert.ok(shoulder.radius>0&&shoulder.halfHeight>0);
assert.ok(link1.adjacentIds.includes('j2:link'));assert.ok(!link1.adjacentIds.includes(link3.id));
assert.ok(shoulder.adjacentIds.includes('j1:link'));assert.ok(shoulder.adjacentIds.includes('j2:link'));
assert.ok(!shoulder.adjacentIds.includes('j3:link'));
assert.equal(robotBodies.find(b=>b.id==='j4:link').ignoreHand,true);assert.equal(link3.ignoreHand,false);
for(const body of robotBodies) { assert.ok(body.position.every(Number.isFinite));assert.ok(body.quaternion.every(Number.isFinite));assert.ok(body.size.every(v=>v>0)); for(const adjacent of body.adjacentIds) assert.ok(robotBodies.find(b=>b.id===adjacent).adjacentIds.includes(body.id)); }
// Collision envelopes contain the rendered chassis, bolts, omni rollers and all bearing/link vertices.
for (const variant of [design,mobile,{...many,joints:many.joints.map((j,i)=>({...j,length:i===4?13:j.length}))}]) {
  const model=createRobot(variant,null),envelopes=model.getBodies().map(b=>({...b,origin:new THREE.Vector3(...b.position),inverse:new THREE.Quaternion(...b.quaternion).invert()}));
  model.group.updateMatrixWorld(true);
  model.group.traverse(mesh=>{if(!mesh.isMesh)return;const vertices=mesh.geometry.attributes.position;
    for(let n=0;n<vertices.count;n++) {
      const point=new THREE.Vector3().fromBufferAttribute(vertices,n).applyMatrix4(mesh.matrixWorld);
      assert.ok(envelopes.some(b=>{const q=point.clone().sub(b.origin).applyQuaternion(b.inverse);return b.shape==='cylinder'?Math.abs(q.y)<=b.halfHeight+.02&&Math.hypot(q.x,q.z)<=b.radius+.02:Math.abs(q.x)<=b.size[0]/2+.02&&Math.abs(q.y)<=b.size[1]/2+.02&&Math.abs(q.z)<=b.size[2]/2+.02;}),`Rendered robot vertex has no collision coverage: ${point.toArray()}`);
    }
  });model.dispose();
}
for(const scenario of Object.values(SCENARIOS))for(const mobileFlag of [false,true]) {
  const base={x:scenario.baseStart[0],z:scenario.baseStart[2],yaw:0,mobile:mobileFlag};
  assert.equal(baseFitsBounds(base,scenario.floorBounds),true,`${scenario.id} starting footprint must fit its real floor`);
}
// Blank/invalid drafts load safely and reject on Run, with translatable detail rather than a crash or hidden default.
for(const invalidDuration of [null,0,-1,'',NaN,Infinity,601]) {
  const draft=new ProgramRunner({design,program:[{id:'draft',type:'wait',duration:invalidDuration}]});
  assert.equal(draft.play(),false);assert.ok(draft.state.errorDetails.some(e=>e.key==='program.duration'));
  assert.ok(Number.isFinite(draft.state.totalDuration));
  const localized=formatProgramError(draft.state.errorDetails.find(e=>e.key==='program.duration'),'zh');
  assert.ok(localized.includes('时长'));assert.ok(!localized.includes('Instruction'));
}
for(const count of [null,0,-1,1.2,'2']) assert.equal(new ProgramRunner({design,program:[{type:'repeat',count,steps:[{type:'wait'}]}]}).play(),false);
const activeLoop=new ProgramRunner({design:mobile,program:square});activeLoop.play();activeLoop.update(2.25);
assert.equal(activeLoop.state.blockId,'drive');assert.equal(activeLoop.state.index,0);assert.equal(activeLoop.state.iterations[0].iteration,2);assert.deepEqual(activeLoop.state.path,[0,1,0]);
// A newly created robot starts clear of furniture and of itself in every scene, with either base.
await Promise.all([initPhysics(),initHandCAD()]);
const plate=buildHand([]);
for(const scenario of Object.values(SCENARIOS))for(const mobileFlag of [false,true]) {
  const base={x:scenario.baseStart[0],z:scenario.baseStart[2],yaw:0,mobile:mobileFlag};
  const initial=forwardKinematics({...DEFAULT_DESIGN,base}),environment=createEnvironment(scenario.id),contacts=[];
  const simulation=new TaskSimulation({scenario,colliders:environment.colliders,handMesh:plate,onEvent:event=>{if(event.type==='collision')contacts.push(event.message)}});
  simulation.setHandPose(initial.handPose,true);simulation.setRobotBodies(initial.bodies,true);
  for(let tick=0;tick<30;tick++)simulation.step(1/120);
  assert.equal(simulation.metrics.collisions,0,`${scenario.id} ${mobileFlag?'mobile':'fixed'} default pose must start clear: ${contacts.join('; ')}`);
  simulation.dispose();
}
console.log('PASS: kinematics/render agreement, arbitrary joint axes/count, CCD reach reporting, program validation, timed steps, pause/reset, frame-rate independence, base movement, continuous floor bounds, rendered collision coverage, localized invalid drafts, repeats and runaway protection.');
