import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import * as THREE from './dist/vendor/three.module.js';
import {OrbitControls} from './dist/vendor/OrbitControls.js';
import {HOME_TASKS,HOME_COLLIDERS,FLOOR_REGIONS,HOME_BOUNDS,HOME_START} from './dist/home/world-data.js';
import {CITY_BOUNDS,CITY_CONTEXT_INFO,createCityContext} from './dist/home/city-context.js';
import {createHome} from './dist/home/world.js';
import {isMissionFloorPoint} from './dist/home/interaction.js';
import {createProject,normalizeProject} from './dist/home/project.js';
import {validateHomePose,validateHomeMotion} from './dist/home/engine.js';
import {framePoints,frameBounds,subdivideForSVG} from './dist/home/renderer.js';

// Captured before this visual-only expansion. A new city backdrop must not
// invalidate existing student work, move the tasks, or alter physical models.
const BASELINE={
 sceneFingerprint:'hutong1-e2f2272c79b58026-20451',
 taskHash:'b7725179ee60f12e43d64e496c13d936768f4f1624c9554f8c4a1235035fe014',
 colliderHash:'db69115b762191834180621cdc23d26d65d1721c6dcf5d6a4268f2fd87d9a625',
 floorHash:'6ec5bfbe884db9a6f228a120aacfb5d895e7380bece2d413132ad6816dfe058c',
 dynamicSignatures:{
 bin:'32f1d5863d02f503c7a8faf775dba28adc019cf09c986cc5bfea5108a45fc7d8',
 litter1:'9d1c70afdd46a9683088c298136e2bd33375866b83dcb80622a7dfc26db5e6a0',
 litter2:'0557fb7e193542bc29a8e1ae7f2bd4a51e7f0e1937a470ffe8dd76a6a9a40389',
 parcel1:'96d127f70016a33d842467cfebe37d9d6a6b3d070186d45c1304db94120dc60c',
 parcel2:'61bc6856dfee2b0a8240932e461714e3b94ca420ffaaa80189a709fd288d79fd',
 water1:'0d564d780dc472fb74df94193c42e247e4edbc18c29244638ff7fb874c95cd0a',
 water2:'0d564d780dc472fb74df94193c42e247e4edbc18c29244638ff7fb874c95cd0a'
 }
};
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const modelSignature=o=>{const nodes=[];o.traverse(n=>{if(n.isMesh)nodes.push({type:n.geometry.type,position:n.position.toArray(),quaternion:n.quaternion.toArray(),scale:n.scale.toArray(),positions:Array.from(n.geometry.attributes.position.array),indices:n.geometry.index?Array.from(n.geometry.index.array):null,color:n.material.color?.getHex(),side:n.material.side});});return hash(nodes);};
const triangles=g=>(g.index?.count||g.attributes.position.count)/3;
const design=driveType=>({base:{...HOME_START,driveType},joints:[{id:'j1',axis:'y',length:30,angle:0,min:-180,max:180}]});
const pose=(x,z,yaw=0)=>({base:{...HOME_START,x,z,yaw},angles:[0]});
const corners=(b,minY,maxY)=>[b.minX,b.maxX].flatMap(x=>[minY,maxY].flatMap(y=>[b.minZ,b.maxZ].map(z=>[x,y,z])));

function controlsFor(camera){
 const eventTarget={addEventListener(){},removeEventListener(){}};
 const element={...eventTarget,style:{},clientWidth:800,clientHeight:600,getRootNode:()=>eventTarget};
 const controls=new OrbitControls(camera,element);controls.maxPolarAngle=Math.PI*.48;controls.minDistance=50;controls.maxDistance=3500;return controls;
}
function assertProjected(camera,points,label){
 camera.updateMatrixWorld(true);
 for(const point of points){const p=new THREE.Vector3(...point).project(camera);assert.ok([p.x,p.y,p.z].every(Number.isFinite),`${label}: finite projection`);assert.ok(Math.abs(p.x)<=1.0001&&Math.abs(p.y)<=1.0001&&p.z>=-1&&p.z<=1,`${label}: ${JSON.stringify(point)} projected outside ${JSON.stringify(p.toArray())}`);}
}

test('visual expansion preserves all seven task definitions, colliders, floor regions and saved-work fingerprint',()=>{
 assert.equal(hash(HOME_TASKS),BASELINE.taskHash);assert.equal(hash(HOME_COLLIDERS),BASELINE.colliderHash);assert.equal(hash(FLOOR_REGIONS),BASELINE.floorHash);
 assert.equal(createProject().sceneFingerprint,BASELINE.sceneFingerprint);assert.equal(HOME_COLLIDERS.length,122);
 for(const name of['balanced','long-shoulder']){const saved=JSON.parse(fs.readFileSync(new URL(`./qa/hutong-${name}.robot.json`,import.meta.url)));assert.equal(saved.sceneFingerprint,BASELINE.sceneFingerprint);const loaded=normalizeProject(saved);assert.equal(loaded.notice,'');assert.deepEqual(loaded.programs,saved.programs);assert.deepEqual(loaded.design,saved.design);}
});

test('city remains independent scenery and the actual task object models are unchanged',()=>{
 const home=createHome();try{
  assert.ok(home.context?.group?.isGroup,'the city has a separate disposable context group');assert.equal(home.context.group.userData.accessible,false);
  assert.equal(home.context.group.parent,home.group);assert.deepEqual(home.colliders,HOME_COLLIDERS);
  assert.equal(new Set(Object.values(home.objects)).size,6);assert.equal(home.objects.water1,home.objects.water2);
  for(const task of HOME_TASKS){const o=home.objects[task.id];assert.equal(o.parent,null);assert.equal(modelSignature(o),BASELINE.dynamicSignatures[task.id],task.id);assert.deepEqual(o.position.toArray(),task.source);}
 }finally{home.dispose();}
});

test('city provides broad context while every above-ground triangle stays outside the mission bounds',()=>{
 const city=createCityContext();try{
  assert.equal(CITY_CONTEXT_INFO.accessible,false);assert.ok(CITY_BOUNDS.minX<HOME_BOUNDS.minX-2000&&CITY_BOUNDS.maxX>HOME_BOUNDS.maxX+2000);assert.ok(CITY_CONTEXT_INFO.references.length>=2);
  city.group.updateMatrixWorld(true);let checked=0;
  city.group.traverse(mesh=>{if(!mesh.isMesh)return;const g=mesh.geometry,p=g.attributes.position,n=g.index?.count||p.count;for(let i=0;i<n;i+=3){const points=[0,1,2].map(k=>new THREE.Vector3().fromBufferAttribute(p,g.index?g.index.getX(i+k):i+k).applyMatrix4(mesh.matrixWorld));const minX=Math.min(...points.map(v=>v.x)),maxX=Math.max(...points.map(v=>v.x)),minZ=Math.min(...points.map(v=>v.z)),maxZ=Math.max(...points.map(v=>v.z)),maxY=Math.max(...points.map(v=>v.y));if(maxY<=.01)continue;checked++;assert.ok(maxX<=HOME_BOUNDS.minX||minX>=HOME_BOUNDS.maxX||maxZ<=HOME_BOUNDS.minZ||minZ>=HOME_BOUNDS.maxZ,`context triangle enters mission bounds: ${[minX,maxX,minZ,maxZ,maxY]}`);}});
  assert.ok(checked>1000,'test checks real contextual geometry');
 }finally{city.dispose();}
});

test('floor clicks reject surrounding visual streets and invalid coordinates while accepting the mission floor',()=>{
 for(const [x,z]of[[0,570],[0,100],[-315,-180],[315,-180],[400,100],[-560,-20]])assert.equal(isMissionFloorPoint({x,z}),true,`${x},${z}`);
 for(const [x,z]of[[2600,0],[-2600,850],[0,1750],[0,-1900],[0,-1035],[0,1085],[-900,2670],[650,0],[-300,270]])assert.equal(isMissionFloorPoint({x,z}),false,`${x},${z}`);
 for(const p of[null,undefined,{}, {x:NaN,z:0},{x:0,z:Infinity},{x:'0',z:0}])assert.equal(isMissionFloorPoint(p),false,'invalid click coordinate');
});

test('a base centre on the mission edge is still rejected when its footprint extends outside',()=>{
 for(const driveType of['wheels','omni']){
  assert.equal(validateHomePose(design(driveType),pose(0,570)).valid,true);
  for(const [x,z]of[[0,640],[590,110],[-590,-20],[0,-490]]){assert.equal(isMissionFloorPoint({x,z}),true);assert.equal(validateHomePose(design(driveType),pose(x,z)).valid,false,`${driveType}: whole footprint must fit at ${x},${z}`);}
 }
});

test('neither wheel type can drive into the visual city or use it as a shortcut',()=>{
 const routes=[[[0,600,0],[0,1085,0]],[[0,-450,0],[0,-1035,0]],[[560,-30,90],[1000,-30,90]],[[-560,-20,90],[-1000,-20,90]]];
 for(const driveType of['wheels','omni'])for(const[from,to]of routes){const d=design(driveType);assert.equal(validateHomePose(d,pose(...from)).valid,true,`${driveType}: valid departure ${from}`);assert.equal(validateHomeMotion(d,pose(...from),pose(...to)).valid,false,`${driveType}: reject outward route ${to}`);}
 const d=design('omni');assert.equal(validateHomeMotion(d,pose(-315,-210),pose(0,-440)).valid,false,'two legal endpoints cannot cut through buildings/non-mission ground');
});

test('city, mission and task framing fit landscape and portrait with actual OrbitControls, top and 3D',()=>{
 const camera=new THREE.PerspectiveCamera(43,1,.1,6000),controls=controlsFor(camera);
 try{for(const aspect of[2.2,1.4,1,.5])for(const top of[false,true]){
  camera.aspect=aspect;
  frameBounds(camera,controls,CITY_BOUNDS,{top,elevation:1.3,padding:1.08,minY:CITY_CONTEXT_INFO.minY,maxY:CITY_CONTEXT_INFO.maxY,maxDistance:60000});assertProjected(camera,corners(CITY_BOUNDS,CITY_CONTEXT_INFO.minY,CITY_CONTEXT_INFO.maxY),`city ${aspect} ${top}`);
  frameBounds(camera,controls,HOME_BOUNDS,{top,padding:1.12,maxY:320});assertProjected(camera,corners(HOME_BOUNDS,0,320),`mission ${aspect} ${top}`);
  for(const task of HOME_TASKS){const pts=[task.source,task.target];if(task.scenario.waterStation)pts.push(task.scenario.waterStation.position);framePoints(camera,controls,pts,{padding:1.5,minDistance:450,elevation:2.4,top});assertProjected(camera,pts,`task ${task.id} ${aspect} ${top}`);}
 }
 }finally{controls.dispose();}
});

test('city meshes retain coarse-render flags and stay within a bounded geometry budget',()=>{
 const city=createCityContext();try{
  city.group.updateMatrixWorld(true);let meshes=0,raw=0,prepared=0;const seen=new Set();
  city.group.traverse(o=>{if(!o.isMesh)return;meshes++;assert.equal(o.userData.contextScenery,true);assert.equal(o.userData.accessible,false);assert.equal(o.geometry.userData.contextScenery,true);raw+=triangles(o.geometry);if(seen.has(o.geometry))return;seen.add(o.geometry);const bounds=new THREE.Box3().setFromObject(o),g=bounds.max.y<=2?o.geometry:subdivideForSVG(o.geometry,300);prepared+=triangles(g);if(g!==o.geometry)g.dispose();});
  assert.ok(meshes<=80,`${meshes} city draw meshes`);assert.ok(raw<=25000,`${raw} raw city triangles`);assert.ok(prepared<=70000,`${prepared} coarse city triangles`);console.log(`City geometry: ${meshes} meshes; ${raw} raw triangles; ${prepared} coarse fallback triangles.`);
 }finally{city.dispose();}
});
