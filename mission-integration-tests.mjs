import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {initHandCAD,buildHand} from './dist/studio/hand-cad.js';
import {initPhysics,TaskSimulation} from './dist/studio/simulation.js';
import {SCENARIOS,createEnvironment} from './dist/studio/environments.js';
import {forwardKinematics,baseFitsBounds} from './dist/studio/robot.js';
import {ProgramRunner,validateProgram} from './dist/studio/program.js';

export const box=(id,position,size)=>({id,type:'box',operation:'add',position,size,rotation:[0,0,0]});
export const wedge=(id,position,size)=>({...box(id,position,size),type:'wedge'});
export function makeMission(id,parts,initial,steps,{length=100,wrist=20,fold=0}={}){
 const pose=([x,y,z,pitch=0,yaw=0,foldAngle=150])=>{
  const p=pitch*Math.PI/180,f=foldAngle*Math.PI/180,yy=(y-32-fold*Math.sin(f)-wrist*Math.sin(p))/length;
  assert(Math.abs(yy)<=1,`Requested height ${y} is unreachable.`);
  const a=Math.asin(yy),reach=fold*Math.cos(f)+length*Math.cos(a)+wrist*Math.cos(p),turn=yaw*Math.PI/180;
  const angles=fold?[foldAngle,a*180/Math.PI-foldAngle,pitch-a*180/Math.PI]:[a*180/Math.PI,pitch-a*180/Math.PI];
  return {angles,base:{x:x+Math.sin(turn)*reach,z:z+Math.cos(turn)*reach,yaw,mobile:true}};
 };
 const start=pose(initial),joints=[
  ...(fold?[{id:'fold',name:'Fold the arm',axis:'x',length:fold,width:14,min:-180,max:180,angle:start.angles[0]}]:[]),
  {id:'shoulder',name:'Lift',axis:'x',length,width:14,min:-180,max:180,angle:start.angles[fold?1:0]},
  {id:'wrist',name:'Tool pitch',axis:'x',length:wrist,width:14,min:-180,max:180,angle:start.angles[fold?2:1]},
 ];
 const program=steps.map((step,i)=>typeof step==='number'?{id:`wait-${i}`,type:'wait',duration:step}:{id:`pose-${i}`,type:'pose',label:step[0],...pose(step[1]),duration:step[2],jointIds:joints.map(j=>j.id)});
 return {version:3,sceneRevision:SCENARIOS[id].revision,name:`QA reference — ${id}`,scenario:id,lang:'en',base:start.base,joints,parts,poses:program.filter(b=>b.type==='pose').map(b=>structuredClone(b)),program,attempts:[],reflection:'Internal integration verification. Students begin with an empty hand editor; this is not a default design.'};
}

export async function runMission(design,{trace=false,settleSeconds=2}={}){
 await Promise.all([initHandCAD(),initPhysics()]);
 const hand=buildHand(design.parts,{strict:true});
 assert(hand.valid&&hand.components===1,'Use a connected, printable CSG hand.');
 const scenario=SCENARIOS[design.scenario];
 const validation=validateProgram(design.program,design,scenario.floorBounds);
 assert(validation.valid,validation.errors.join('\n'));
 const environment=createEnvironment(design.scenario),events=[],samples=[];
 const sim=new TaskSimulation({scenario,colliders:environment.colliders,handMesh:hand,onEvent:e=>events.push({...e,time:sim.metrics.elapsed})});
 let fk=forwardKinematics(design);
 sim.setHandPose(fk.handPose,true);sim.setRobotBodies(fk.bodies,true);
 const runner=new ProgramRunner({design,program:design.program,floorBounds:scenario.floorBounds,onPose:p=>{fk=forwardKinematics(design,p.angles,p.base)}});
 runner.play();
 const initialBase={...fk.base};
 let settleFrames=0,engaged=false,carried=false,maxHeight=-Infinity,minBounds=true,lastBlock=-1,baseTravel=0,baseStrafe=0,carriedBaseTravel=0,carriedBaseStrafe=0,maxBaseDisplacement=0,previousBase={...fk.base};
 for(let frame=0;frame<120*(validation.totalDuration+settleSeconds+1);frame++){
  runner.update(1/120);
  sim.setHandPose(fk.handPose);sim.setRobotBodies(fk.bodies);sim.step(1/120);
  const position=sim.objectPose.position,metrics=sim.metrics;
  engaged ||= metrics.touchingHand;
  carried ||= metrics.touchingHand && Math.hypot(position[0]-scenario.source[0],position[2]-scenario.source[2])>25;
  maxHeight=Math.max(maxHeight,position[1]);
  minBounds &&= baseFitsBounds(fk.base,scenario.floorBounds);
  const dx=fk.base.x-previousBase.x,dz=fk.base.z-previousBase.z,yaw=fk.base.yaw*Math.PI/180;
  const travel=Math.hypot(dx,dz),strafe=Math.abs(dx*Math.cos(yaw)-dz*Math.sin(yaw));
  baseTravel+=travel;baseStrafe+=strafe;
  if(metrics.touchingHand){carriedBaseTravel+=travel;carriedBaseStrafe+=strafe;}
  maxBaseDisplacement=Math.max(maxBaseDisplacement,Math.hypot(fk.base.x-initialBase.x,fk.base.z-initialBase.z));
  previousBase={...fk.base};
  if(trace&&(frame%120===0||runner.state.index!==lastBlock))samples.push({t:Math.round(frame/12)/10,step:runner.state.index,base:[fk.base.x,fk.base.z,fk.base.yaw].map(n=>+n.toFixed(2)),hand:fk.handPose.position.map(n=>+n.toFixed(2)),object:position.map(n=>+n.toFixed(2)),q:sim.objectPose.quaternion.map(n=>+n.toFixed(3)),touching:metrics.touchingHand,collisions:metrics.collisions,drops:metrics.drops,success:metrics.success});
  lastBlock=runner.state.index;
  if(runner.state.status==='complete'&&++settleFrames>=settleSeconds*120)break;
 }
 const result={id:design.scenario,program:runner.state,physics:sim.metrics,object:sim.objectPose,events,samples,engaged,carried,maxHeight,baseInsideFloor:minBounds,baseTravel,baseStrafe,carriedBaseTravel,carriedBaseStrafe,maxBaseDisplacement,handTriangles:hand.indices.length/3,colliderCount:environment.colliders.length,robotColliderCount:fk.bodies.length};
 sim.dispose();
 return result;
}

export function assertCompleted(result){
 const detail=JSON.stringify(result);
 assert.equal(result.program.status,'complete',detail);
 assert(result.engaged,'The tool must first make real contact with the object. '+detail);
 assert(result.carried,'The object must move through real hand contact. '+detail);
 assert(result.maxHeight>SCENARIOS[result.id].source[1]+7,'The program must lift the object clear of its source. '+detail);
 assert(result.baseInsideFloor,'The complete base footprint must stay on the room floor. '+detail);
 assert.equal(result.physics.success,true,detail);
 assert.equal(result.physics.touchingHand,false,detail);
 assert.equal(result.physics.touchingRobot,false,detail);
 assert.equal(result.physics.destinationSupported,true,detail);
 assert.equal(result.physics.drops,0,detail);
 assert.equal(result.physics.collisions,0,detail);
 assert.equal(result.physics.uprightViolation,false,detail);
 assert(result.events.some(e=>e.type==='success'),detail);
}

export const fixtures={
 kitchen:JSON.parse(fs.readFileSync(new URL('./qa/studio-v3-kitchen.robot.json',import.meta.url),'utf8')),
 bedroom:JSON.parse(fs.readFileSync(new URL('./qa/studio-v3-bedroom.robot.json',import.meta.url),'utf8')),
 classroom:JSON.parse(fs.readFileSync(new URL('./qa/studio-v3-classroom.robot.json',import.meta.url),'utf8')),
 garden:JSON.parse(fs.readFileSync(new URL('./qa/studio-v3-garden.robot.json',import.meta.url),'utf8')),
};

export function assertMobileChallenge(design,result){
 const scenario=SCENARIOS[design.scenario];
 assert.equal(design.sceneRevision,scenario.revision,'Fixtures must match the current scene layout.');
 assert.equal(design.base.mobile,true,'Long missions use a moving base.');
 assert(result.baseTravel>=200,`${design.scenario}: the base must genuinely travel between the distant task areas.`);
 assert(result.maxBaseDisplacement>=200,'The base must leave its starting area, not accumulate distance by shuffling locally.');
 assert(result.carriedBaseTravel>=200,'At least 200 model mm of base travel must happen while the object is physically touching the hand.');
 assert(Math.hypot(scenario.target[0]-scenario.source[0],scenario.target[2]-scenario.source[2])>=350,'The long challenge must keep its pickup/drop-off separation.');
 if(design.scenario==='garden'){
  assert(result.carriedBaseStrafe>=300,'The garden reference demonstrates omni-wheel sideways travel while carrying the pot.');
  assert(design.program.filter(block=>block.type==='pose').every(block=>block.base.yaw===design.base.yaw),'The garden reference carries the pot sideways without turning the robot.');
 }
}

export async function runMissionTests({selected,trace=false,writeFixtures=false,negative=true}={}){
 assert.deepEqual(Object.keys(fixtures).sort(),['bedroom','classroom','garden','kitchen']);
 assert(!selected||Object.hasOwn(fixtures,selected),'Choose kitchen, bedroom, classroom or garden.');
 const results=[];
 for(const [id,design] of Object.entries(fixtures)){
  if(selected&&selected!==id)continue;
  const result=await runMission(design,{trace});
  assertCompleted(result);
  if(['classroom','garden'].includes(id))assertMobileChallenge(design,result);
  if(id==='bedroom'){
   assert.equal(design.sceneRevision,SCENARIOS.bedroom.revision);
   assert(result.carriedBaseTravel>=200,'The bedroom route must carry the socks toward the wall-side basket.');
   assert(result.maxBaseDisplacement>=100,'The bedroom base must leave its pickup area.');
  }
  results.push(result);
  console.log(`PASS ${id}: ${design.joints.length} joints, ${design.parts.length} static CAD shapes; ${result.colliderCount} room and ${result.robotColliderCount} robot colliders; placed, supported and released with no collisions/drops; base travelled ${result.baseTravel.toFixed(1)} model mm.`);
  if(trace)console.log(JSON.stringify(result));
  if(writeFixtures){
   const content=JSON.stringify(design,null,2);
   fs.writeFileSync(`/workspace/shared/studio-v3-${id}.robot.json`,content);
   fs.writeFileSync(new URL(`./qa/studio-v3-${id}.robot.json`,import.meta.url),content);
  }
  if(negative){
   const idle=structuredClone(design);idle.program=[{id:'no-motion',type:'wait',duration:2}];
   const failed=await runMission(idle);
   assert.equal(failed.physics.success,false,`${id}: a program that never performs the task must fail.`);
   assert.equal(failed.physics.transported,false,`${id}: initial placement must not count as a completed transfer.`);
   console.log(`PASS ${id} negative: a wait-only program cannot complete the mission.`);
  }
 }
 if(negative&&!selected){
  const held=structuredClone(fixtures.kitchen);
  const placement=held.program.findIndex(block=>block.label==='Place mug');
  assert(placement>=0);
  held.program=held.program.slice(0,placement+1).concat({id:'held-wait',type:'wait',duration:3});
  const result=await runMission(held);
  assert.equal(result.physics.success,false,'Placing a cup without unthreading the hook must not pass.');
  assert(result.physics.touchingHand,'This negative must retain actual hook contact.');
  assert(result.physics.destinationSupported,'The held-object negative must really rest on the tray.');
  console.log('PASS release negative: a tray-supported cup still touching its hook cannot complete.');
  const disconnected=[box('floating-shape',[100,100,10],[10,10,10])];
  assert.throws(()=>buildHand(disconnected,{strict:true}),/separate solids/);
  console.log('PASS geometry negative: disconnected solids are rejected before execution.');
  const badBounds=structuredClone(fixtures.bedroom);badBounds.base.z=SCENARIOS.bedroom.floorBounds.maxZ;
  assert.equal(validateProgram(badBounds.program,badBounds,SCENARIOS.bedroom.floorBounds).valid,false);
  console.log('PASS room-bounds negative: a base whose wheels extend beyond the bedroom floor is rejected.');
 }
 return results;
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const selected=process.argv.find(a=>a.startsWith('--mission='))?.split('=')[1];
 await runMissionTests({selected,trace:process.argv.includes('--trace'),writeFixtures:process.argv.includes('--write-fixtures'),negative:!process.argv.includes('--positive-only')});
}
