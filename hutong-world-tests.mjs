import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from './dist/vendor/three.module.js';
import {HOME_TASKS,HOME_COLLIDERS,HOME_START,FLOOR_REGIONS,MISSIONS,SCENE_INFO} from './dist/home/world-data.js';
import {createHome} from './dist/home/world.js';
import {validateHomePose,validateHomeMotion} from './dist/home/engine.js';
import {initPhysics,TaskSimulation} from './dist/studio/simulation.js';

const clone=value=>JSON.parse(JSON.stringify(value));
const design={base:{...HOME_START,driveType:'wheels'},joints:[{id:'j1',axis:'y',length:30,angle:0,min:-180,max:180}]};
const pose=(x,z,yaw=0)=>({base:{...HOME_START,x,z,yaw},angles:[0]});

test('three resident missions contain every task exactly once and identify the educational setting',()=>{
 assert.deepEqual(MISSIONS.map(m=>m.id),['clean','deliver','water']);
 assert.deepEqual(MISSIONS.flatMap(m=>m.taskIds),HOME_TASKS.map(t=>t.id));
 assert.equal(new Set(HOME_TASKS.map(t=>t.id)).size,7);
 for(const task of HOME_TASKS){assert.ok(MISSIONS.some(m=>m.id===task.mission&&m.taskIds.includes(task.id)));assert.ok(task.why&&task.instruction&&task.cue&&task.zh);}
 assert.match(SCENE_INFO.description,/simplified/i);assert.ok(SCENE_INFO.sources.length>=3);
});

test('pickup and placement surfaces exist at the declared physical height',()=>{
 for(const task of HOME_TASKS){
  for(const [prefix,key]of [['source','sourceSupportNames'],['target','destinationSupportNames']]){
   const supports=HOME_COLLIDERS.filter(c=>task.scenario[key].includes(c.name));
   assert.ok(supports.length,`${task.id}: missing ${prefix} support`);
   assert.ok(supports.some(c=>Math.abs(c.center[1]+c.size[1]/2-task.scenario[`${prefix}SurfaceY`])<1e-9),`${task.id}: incorrect ${prefix} height`);
  }
 }
});

test('both wheel types can reach the courtyard gates and water station without clipping a wall',()=>{
 for(const driveType of ['wheels','omni']){
  const d={...clone(design),base:{...HOME_START,driveType}};
  const routes=[[[0,570,0],[0,70,0],[0,70,90],[315,70,90],[315,70,0],[315,-160,0]],[[0,570,0],[0,70,0],[0,70,90],[-315,70,90],[-315,70,0],[-315,-160,0]],[[0,570,0],[0,70,0],[0,70,90],[400,70,90]]];
  for(const route of routes)for(let i=1;i<route.length;i++){
   const result=validateHomeMotion(d,pose(...route[i-1]),pose(...route[i]),{colliders:HOME_COLLIDERS,floorRegions:FLOOR_REGIONS});
   assert.equal(result.valid,true,`${driveType} route ${JSON.stringify(route[i])}: ${result.message}`);
  }
 }
 assert.equal(validateHomePose(design,pose(235,-75)).valid,false,'a gate post must remain an obstacle');
 assert.equal(validateHomePose(design,pose(600,600)).valid,false,'unbuilt ground is not a driveable shortcut');
});

test('litter may finish anywhere on the actual collection cart floor',()=>{
 const floor=HOME_COLLIDERS.find(c=>c.name==='collection cart floor');
 for(const task of HOME_TASKS.filter(t=>t.id.startsWith('litter'))){
  assert.equal(task.target[0],floor.center[0]);assert.equal(task.target[2],floor.center[2]);
  assert.equal(task.scenario.targetSize[0],floor.size[0]);assert.equal(task.scenario.targetSize[2],floor.size[2]);
  assert.doesNotMatch(task.instruction,/left side|right side/);
 }
});

test('fallen bin opens toward the lane and the parcel pads leave courtyard entrances free',()=>{
 const bin=HOME_TASKS.find(t=>t.id==='bin').scenario;
 const up=new THREE.Vector3(0,1,0).applyQuaternion(new THREE.Quaternion().fromArray(bin.sourceQuaternion));
 assert.ok(up.x>.99,'open mouth must face away from the nearby west wall');
 assert.equal(bin.source[1],bin.objectDimensions[0]/2);
 assert.deepEqual([bin.targetSize[0],bin.targetSize[2]],[120,120],'uprighting should use a generous visible region');
 for(const dx of[-bin.targetSize[0]/2,bin.targetSize[0]/2])for(const dz of[-bin.targetSize[2]/2,bin.targetSize[2]/2])assert.ok(FLOOR_REGIONS.some(r=>bin.target[0]+dx>=r.minX&&bin.target[0]+dx<=r.maxX&&bin.target[2]+dz>=r.minZ&&bin.target[2]+dz<=r.maxZ),'upright region must stay on navigable paving');
 assert.ok(bin.bodyGeometry.handleWidth>=14&&bin.bodyGeometry.handleHeight>=7);
 for(const task of HOME_TASKS.filter(t=>t.id.startsWith('parcel'))){
  assert.ok(Math.abs(task.target[0])>=430,'delivery pads must stand beside, not inside, gate routes');
  assert.ok(task.target[2]>=-20,'deliveries should be outside the courtyard gate');
  const supports=HOME_COLLIDERS.filter(c=>task.scenario.sourceSupportNames.includes(c.name));
  assert.equal(supports.length,2);assert.ok(Math.abs(supports[0].center[2]-supports[1].center[2])-supports[0].size[2]>=12,'parcel shelf must leave physical tool clearance');
 }
});

test('all seven source objects remain stably supported in the real rigid-body scene',async()=>{
 await initPhysics();
 for(const task of HOME_TASKS){
  const sim=new TaskSimulation({scenario:task.scenario,colliders:HOME_COLLIDERS});
  try{for(let i=0;i<240;i++)sim.step(1/120);const delta=Math.hypot(...sim.objectPose.position.map((v,i)=>v-task.scenario.source[i]));assert.ok(delta<1,`${task.id} moved ${delta.toFixed(2)} cm without a robot`);}
  finally{sim.dispose();}
 }
});

test('all placement destinations can physically support a released object',async()=>{
 await initPhysics();
 for(const task of HOME_TASKS){
  const scenario={...task.scenario,source:[...task.scenario.target],sourceQuaternion:task.mission==='water'?task.scenario.sourceQuaternion:[0,0,0,1]};
  const sim=new TaskSimulation({scenario,colliders:HOME_COLLIDERS});
  try{for(let i=0;i<240;i++)sim.step(1/120);const delta=Math.hypot(...sim.objectPose.position.map((v,i)=>v-scenario.target[i]));assert.ok(delta<1,`${task.id} destination cannot support its object (${delta.toFixed(2)} cm displacement)`);assert.equal(sim.metrics.destinationSupported,true,`${task.id} has no actual destination support`);}
  finally{sim.dispose();}
 }
});

test('the watering tasks share one physical open jug and use its real rim for pouring',()=>{
 const world=createHome();
 try{
  assert.equal(world.objects.water1,world.objects.water2);
  assert.equal(new Set(Object.values(world.objects)).size,6);
  const task=HOME_TASKS.find(t=>t.id==='water1'),can=world.objects.water1,g=task.scenario.bodyGeometry;
  assert.ok(can.children.some(c=>c.geometry?.parameters?.radiusTop===g.radius&&c.geometry.parameters.height===g.height&&c.geometry.parameters.openEnded));
  const handle=can.children.find(c=>c.geometry?.type==='TorusGeometry'&&c.geometry.parameters.radius===g.handle.radius);
  assert.ok(handle);assert.deepEqual(handle.position.toArray(),g.handle.center);
  const spout=task.scenario.waterSpout.position;assert.equal(spout[1],g.height/2);assert.ok(Math.abs(Math.hypot(spout[0],spout[2])-g.radius)<1e-9);
  const level=can.getObjectByName('water-level');assert.ok(level);assert.equal(level.visible,false,'jug must begin empty');
  for(const water of HOME_TASKS.filter(t=>t.mission==='water')){assert.deepEqual(water.scenario.target,water.scenario.source,'return jug to its stand');assert.notDeepEqual(water.target,water.scenario.target,'plant marker must identify watering location');}
 }finally{world.dispose();}
});

test('dynamic objects remain independent of batched scenery and trash matches its sphere physics',()=>{
 const world=createHome();
 try{
  for(const task of HOME_TASKS){const object=world.objects[task.id];assert.equal(object.parent,null);assert.deepEqual(object.position.toArray(),task.source);const box=new THREE.Box3().setFromObject(object);assert.ok([...box.min.toArray(),...box.max.toArray()].every(Number.isFinite));}
  for(const task of HOME_TASKS.filter(t=>t.id.startsWith('litter'))){assert.equal(task.scenario.objectShape,'sphere');assert.equal(world.objects[task.id].children[0].geometry.parameters.radius,task.scenario.objectDimensions[1]/2);}
  assert.ok(world.group.userData.staticBatchStats.drawCallsAfter<100,'the full neighbourhood stays batched');
  assert.ok(world.colliders.every(c=>c.size.every(v=>Number.isFinite(v)&&v>0)));
 }finally{world.dispose();}
});
