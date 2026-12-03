import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from './dist/vendor/three.module.js';
import {HOME_TASKS,HOME_COLLIDERS,ROOMS,FLOOR_REGIONS,HOME_START,roomAt} from './dist/home/world-data.js';
import {createHome} from './dist/home/world.js';

test('one connected home contains the five requested places and three distinct tasks',()=>{
  assert.deepEqual(ROOMS.map(r=>r.id),['kitchen','bedroom','living','bathroom','greenhouse']);
  assert.deepEqual(HOME_TASKS.map(t=>t.id),['cup','plant','basket']);
  for(const t of HOME_TASKS){assert.equal(roomAt(t.source[0],t.source[2]),t.room);assert.equal(roomAt(t.target[0],t.target[2]),t.room);assert.deepEqual(t.source,t.scenario.source);assert.deepEqual(t.target,t.scenario.target);assert.ok(t.why&&t.cue&&t.instruction);}
});

test('pickup and destination supports have the declared physical heights',()=>{
  for(const t of HOME_TASKS){for(const prefix of ['source','target']){const key=prefix==='source'?'sourceSupportNames':'destinationSupportNames';const supports=HOME_COLLIDERS.filter(c=>t.scenario[key].includes(c.name));assert.ok(supports.length,`${t.id} ${prefix} support missing`);assert.ok(supports.some(c=>Math.abs(c.center[1]+c.size[1]/2-t.scenario[`${prefix}SurfaceY`])<1e-8),`${t.id} ${prefix} support height`);}}
  const cup=HOME_TASKS[0];assert.equal(cup.source[1]-cup.scenario.objectDimensions[1]/2,75);assert.equal(cup.target[1]-cup.scenario.objectDimensions[1]/2,80);
  const plant=HOME_TASKS[1];assert.equal(plant.source[1]-15,0);assert.equal(plant.target[1]-15,70);
});

test('full mobile-base footprint fits through every required room doorway and garden path',()=>{
  const half=36;
  const supported=(x,z)=>FLOOR_REGIONS.some(r=>x>=r.minX&&x<=r.maxX&&z>=r.minZ&&z<=r.maxZ);
  const clear=(x,z)=>{
    for(const dx of [-half,half])for(const dz of [-half,half])assert.ok(supported(x+dx,z+dz),`unsupported footprint at ${x},${z}`);
    for(const c of HOME_COLLIDERS){if(c.center[1]+c.size[1]/2<=.01||c.center[1]-c.size[1]/2>=32)continue;assert.ok(!(Math.abs(x-c.center[0])<half+c.size[0]/2&&Math.abs(z-c.center[2])<half+c.size[2]/2),`base hits ${c.name} at ${x},${z}`);}
  };
  const segment=(a,b)=>{const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/5);for(let i=0;i<=n;i++)clear(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n);};
  clear(HOME_START.x,HOME_START.z);
  segment([0,300],[0,-185]);segment([0,-185],[-180,-185]);segment([0,-185],[200,-185]);
  segment([0,300],[0,200]);segment([0,200],[-180,200]);segment([0,200],[240,200]);
  segment([0,300],[0,695]);segment([0,695],[-65,695]);
});

test('basket starts on its side with an open top and real handle clearances',()=>{
  const basket=HOME_TASKS.find(t=>t.id==='basket').scenario;
  assert.equal(basket.objective,'upright');assert.equal(basket.source[1],basket.objectDimensions[0]/2);
  const up=new THREE.Vector3(0,1,0).applyQuaternion(new THREE.Quaternion().fromArray(basket.sourceQuaternion));
  assert.ok(up.distanceTo(new THREE.Vector3(-1,0,0))<1e-9);
  assert.deepEqual(basket.bodyGeometry,{type:'basket',wallThickness:2.5,bottomThickness:2.5,handleWidth:16,handleHeight:7,handleCenterY:16});
  assert.equal(basket.target[1],basket.objectDimensions[1]/2);
});

test('the ground plant has a visible, physical supporting lip and fits its shelf target',()=>{
  const plant=HOME_TASKS.find(t=>t.id==='plant').scenario;
  assert.equal(plant.bodyGeometry.rimRadius-plant.bodyGeometry.topRadius,2.5);
  assert.equal(plant.objectDimensions[0],plant.bodyGeometry.rimRadius*2);
  assert.equal(plant.objectDimensions[2],plant.bodyGeometry.rimRadius*2);
  assert.ok(plant.targetSize[0]>plant.objectDimensions[0]&&plant.targetSize[2]>plant.objectDimensions[2]);
  const home=createHome();
  try{assert.equal(home.objects.plant.getObjectByName('pot rim').geometry.parameters.radiusTop,plant.bodyGeometry.rimRadius);}finally{home.dispose();}
});

test('rendered task objects retain separate movable transforms and finite bounded geometry',()=>{
  const home=createHome();
  try{
    assert.deepEqual(Object.keys(home.objects),['cup','plant','basket']);
    for(const task of HOME_TASKS){const object=home.objects[task.id];assert.equal(object.parent,null);assert.deepEqual(object.position.toArray(),task.source);const bounds=new THREE.Box3().setFromObject(object);assert.ok([...bounds.min.toArray(),...bounds.max.toArray()].every(Number.isFinite));}
    const b=new THREE.Box3().setFromObject(home.objects.basket);assert.ok(Math.abs(b.min.y)<1e-6,'sideways basket rests on floor');assert.ok(Math.abs(b.max.y-45)<1e-6);
    assert.ok(home.group.userData.staticBatchStats.drawCallsAfter<100,'whole home remains reasonably batched');
    assert.ok(home.colliders.every(c=>c.size.every(v=>Number.isFinite(v)&&v>0)));
  }finally{home.dispose();}
});
