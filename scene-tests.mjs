import assert from 'node:assert/strict';
import * as THREE from './dist/vendor/three.module.js';
import { SCENARIOS, createEnvironment, createObjectVisual } from './dist/studio/environments.js';
import { initPhysics, TaskSimulation } from './dist/studio/simulation.js';
import { baseFitsBounds, getBaseFootprint } from './dist/studio/robot.js';
const near=(a,b,label,tol=1e-4)=>assert.ok(Math.abs(a-b)<tol,`${label}: ${a} ≠ ${b}`);
const inside=(value,min,max)=>value>=min-1e-4&&value<=max+1e-4;
const top=c=>c.center[1]+c.size[1]/2;
const footprintOverlap=(p,size,c)=>Math.abs(p[0]-c.center[0])<=(size[0]+c.size[0])/2&&Math.abs(p[2]-c.center[2])<=(size[2]+c.size[2])/2;
let checked=0;
for(const [id,sc] of Object.entries(SCENARIOS)){
  const env=createEnvironment(id), b=sc.floorBounds, floor=env.colliders.find(c=>c.name==='floor');
  assert.equal(sc.scale,10);assert.equal(sc.units,'model-mm');assert.equal(sc.massUnit,'kg-real');
  assert.ok(sc.mass>0&&sc.mass<10,`${id} reference mass`);
  assert.ok(sc.note&&sc.noteZh&&sc.task&&sc.taskZh,`${id} bilingual explanation`);
  for(const field of ['missionBrief','pickupLabel','dropoffLabel','mobilityHint']){
    assert.ok(typeof sc[field]==='string'&&sc[field].trim(),`${id} ${field} student guidance`);
    assert.ok(typeof sc[field+'Zh']==='string'&&sc[field+'Zh'].trim(),`${id} ${field} Chinese guidance`);
  }
  assert.ok(sc.missionBrief.length<=100,`${id} mission brief is short enough for the guided view`);
  const longRoute=id!=='kitchen';
  assert.equal(sc.recommendedBase,longRoute?'mobile':'fixed',`${id} base suggestion matches task layout`);
  assert.equal(sc.revision,id==='bedroom'?5:longRoute?4:3,`${id} saved-scene migration revision`);
  const separation=Math.hypot(sc.source[0]-sc.target[0],sc.source[2]-sc.target[2]);
  assert.ok(id==='bedroom'?separation>=280&&separation<=310:longRoute?separation>=350&&separation<=450:separation<=150,`${id} pickup and destination separation matches the challenge`);
  near(floor.center[0]-floor.size[0]/2,b.minX,id+' left floor boundary');near(floor.center[0]+floor.size[0]/2,b.maxX,id+' right floor boundary');
  near(floor.center[2]-floor.size[2]/2,b.minZ,id+' back floor boundary');near(floor.center[2]+floor.size[2]/2,b.maxZ,id+' front floor boundary');near(top(floor),0,id+' floor height');
  assert.ok(inside(sc.baseStart[0],b.minX+30,b.maxX-30)&&inside(sc.baseStart[2],b.minZ+30,b.maxZ-30),`${id} default base has room for its footprint`);
  assert.equal(new Set(env.colliders.map(c=>c.name)).size,env.colliders.length,`${id} unique collider names`);
  assert.ok(sc.placementSurfaces.length,`${id} offers explicit robot support surfaces`);
  assert.equal(new Set(sc.placementSurfaces.map(surface=>surface.id)).size,sc.placementSurfaces.length,`${id} unique robot support names`);
  assert.equal(sc.placementSurfaces[0].id,'floor');
  for(const surface of sc.placementSurfaces){
    assert.ok(surface.label&&surface.labelZh,`${id} bilingual surface name`);
    const support=env.colliders.find(c=>c.name===surface.colliderName);
    assert.ok(support,`${id} robot support is real collision geometry`);
    near(surface.y,top(support),`${id} ${surface.id} robot support height`);
    near(surface.bounds.minX,support.center[0]-support.size[0]/2,`${id} ${surface.id} support left edge`);
    near(surface.bounds.maxX,support.center[0]+support.size[0]/2,`${id} ${surface.id} support right edge`);
    near(surface.bounds.minZ,support.center[2]-support.size[2]/2,`${id} ${surface.id} support back edge`);
    near(surface.bounds.maxZ,support.center[2]+support.size[2]/2,`${id} ${surface.id} support front edge`);
  }
  assert.notEqual(env.placementSurfaces,sc.placementSurfaces,`${id} environment exposes an independent surface list`);
  assert.notEqual(env.placementSurfaces[0].bounds,sc.placementSurfaces[0].bounds,`${id} environment support bounds are independent`);
  assert.ok(!env.colliders.some(c=>/pedestal|task mat/.test(c.name)),`${id} uses contextual furniture`);
  for(const c of env.colliders){
    assert.ok([...c.center,...c.size].every(Number.isFinite),`${id} ${c.name} finite dimensions`);assert.ok(c.size.every(v=>v>0),`${id} ${c.name} positive dimensions`);
    if(!/wall|fence/.test(c.name)){assert.ok(inside(c.center[0]-c.size[0]/2,b.minX,b.maxX)&&inside(c.center[0]+c.size[0]/2,b.minX,b.maxX),`${id} ${c.name} fits room width`);assert.ok(inside(c.center[2]-c.size[2]/2,b.minZ,b.maxZ)&&inside(c.center[2]+c.size[2]/2,b.minZ,b.maxZ),`${id} ${c.name} fits room depth`)}
    const visual=env.group.getObjectByName(c.name);
    if(visual?.userData.colliderName){const bounds=new THREE.Box3().setFromObject(visual,true),center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3());for(let i=0;i<3;i++){near(center.getComponent(i),c.center[i],`${id}/${c.name} visual/contact center`);near(size.getComponent(i),c.size[i],`${id}/${c.name} visual/contact extent`)}}
  }
  for(const [kind,pos,surface,names] of [['source',sc.source,sc.sourceSurfaceY,sc.sourceSupportNames],['target',sc.target,sc.targetSurfaceY,sc.destinationSupportNames]]){
    near(pos[1]-sc.objectDimensions[1]/2,surface,`${id} ${kind} object bottom`);
    assert.ok(names.length,`${id} ${kind} has named supports`);
    for(const name of names){const c=env.colliders.find(c=>c.name===name);assert.ok(c,`${id} ${kind} support exists: ${name}`);near(top(c),surface,`${id} ${kind} actual support height`);assert.ok(footprintOverlap(pos,sc.objectDimensions,c),`${id} ${kind} object intersects support footprint`)}
  }
  const goal=env.group.getObjectByName('destination-outline');near(goal.userData.surfaceY,sc.targetSurfaceY,`${id} goal uses contact surface`);
  const p=goal.geometry.attributes.position;const goalBounds=new THREE.Box3().setFromBufferAttribute(p);near(goalBounds.min.x,sc.target[0]-sc.targetSize[0]/2,`${id} goal min X`);near(goalBounds.max.z,sc.target[2]+sc.targetSize[2]/2,`${id} goal max Z`);near(goalBounds.min.y,sc.targetSurfaceY+.06,`${id} goal visual height`);
  const visual=createObjectVisual(id);const foliage=visual.getObjectByName('decorative-foliage');if(foliage)visual.remove(foliage);
  const bounds=new THREE.Box3().setFromObject(visual,true),size=bounds.getSize(new THREE.Vector3());
  const dimensions=sc.overallDimensions||sc.objectDimensions;
  for(let i=0;i<3;i++)assert.ok(size.getComponent(i)<=dimensions[i]+.001,`${id} rigid object visual stays within declared size`);
  if(id!=='classroom')for(let i=0;i<3;i++)near(size.getComponent(i),dimensions[i],`${id} object dimension ${i}`,1e-3);
  checked++;
}
// Sanity checks for common real furniture after the explicit 10× conversion.
const kitchen=createEnvironment('kitchen'),bedroom=createEnvironment('bedroom'),school=createEnvironment('classroom'),garden=createEnvironment('garden');
assert.deepEqual(kitchen.colliders.find(c=>c.name==='dining table top').size,[180,3,80]);
assert.deepEqual(bedroom.colliders.find(c=>c.name==='bed frame').size,[100,32,200]);
assert.deepEqual(school.colliders.find(c=>c.name==='school desk 0 top').size,[60,2.5,45]);
near(top(kitchen.colliders.find(c=>c.name==='kitchen counter top')),90,'900 mm kitchen counter');
near(top(school.colliders.find(c=>c.name==='school desk 0 top')),72,'720 mm desk');
const bench=bedroom.colliders.find(c=>c.name==='laundry bench top');near(SCENARIOS.bedroom.source[2]+5-(bench.center[2]+bench.size[2]/2),3.5,'accessible laundry overhang');
// The basket belongs beside the wall, not in the walking area. Its full envelope
// fits between the nightstand and desk and stays clear of every other solid.
const basket=bedroom.colliders.find(c=>c.name==='laundry basket floor');
const nightstand=bedroom.colliders.find(c=>c.name==='nightstand'),desk=bedroom.colliders.find(c=>c.name==='bedroom desk top');
near(basket.center[0],10,'basket centred in back-wall furniture gap');
near(basket.center[2],-180,'basket sits beside the back wall');
const basketBack=basket.center[2]-basket.size[2]/2;
assert.ok(basketBack-SCENARIOS.bedroom.floorBounds.minZ>=1&&basketBack-SCENARIOS.bedroom.floorBounds.minZ<=3,'basket leaves a small wall/skirting clearance');
assert.ok(basket.center[0]-basket.size[0]/2>nightstand.center[0]+nightstand.size[0]/2,'basket clears nightstand');
assert.ok(basket.center[0]+basket.size[0]/2<desk.center[0]-desk.size[0]/2,'basket clears desk');
const basketEnvelope={center:[basket.center[0],22.5,basket.center[2]],size:[45,45,35]};
for(const c of bedroom.colliders.filter(c=>!c.name.startsWith('laundry basket')&&c.name!=='floor')){
  assert.ok(!c.center.every((v,i)=>Math.abs(v-basketEnvelope.center[i])<(c.size[i]+basketEnvelope.size[i])/2-1e-6),`wall-side basket clears ${c.name}`);
}
assert.deepEqual(SCENARIOS.kitchen.placementSurfaces.map(surface=>surface.id),['floor','dining-table']);
assert.ok(Object.values(SCENARIOS).every(sc=>sc.placementSurfaces.every(surface=>!/bed|plant stand|basket|tray/.test(surface.colliderName))),'soft surfaces and task containers cannot be used as robot supports');
// Verify a traversable floor corridor for the actual mobile chassis envelope.
// Omni travel needs no turn: test both forward-facing and sideways orientations.
// This checks the floor route only; full robot-and-payload missions are tested
// independently so guide metadata cannot bypass furniture or collisions.
for(const id of ['classroom','garden']){
  const sc=SCENARIOS[id],env=createEnvironment(id),route=sc.travelWaypoints;
  assert.ok(Array.isArray(route)&&route.length>=2,`${id} has a floor-route guide`);
  for(const point of route){assert.equal(point.length,3);assert.ok(point.every(Number.isFinite));near(point[1],0,`${id} route stays on floor`)}
  for(let segment=1;segment<route.length;segment++){
    const a=route[segment-1],b=route[segment],steps=Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/5);
    for(let step=0;step<=steps;step++)for(const yaw of [0,90]){
      const t=step/steps,base={mobile:true,x:a[0]+(b[0]-a[0])*t,z:a[2]+(b[2]-a[2])*t,yaw};
      assert.ok(baseFitsBounds(base,sc.floorBounds),`${id} guide fits the complete mobile base inside the floor`);
      const {halfX,halfZ}=getBaseFootprint(base),body={center:[base.x,16.75,base.z],size:[halfX*2,33.5,halfZ*2]};
      for(const c of env.colliders){
        const overlap=c.center.every((v,i)=>Math.abs(v-body.center[i])<(c.size[i]+body.size[i])/2-1e-6);
        assert.ok(!overlap,`${id} floor route clears ${c.name} at (${base.x}, ${base.z}), yaw ${yaw}`);
      }
    }
  }
}
for(const which of ['source','target']){
  const sc=SCENARIOS.garden,pos=sc[which],surface=which==='source'?sc.sourceSurfaceY:sc.targetSurfaceY;
  for(const sign of [-1,1]){
    // A 4 × 3 mm fork tine can enter from the front, under the pot foot,
    // without intersecting any stand part along the full 50 mm opening.
    const tine={center:[pos[0]+sign*11,surface-1.5,pos[2]],size:[4,3,50]};
    for(const c of garden.colliders.filter(c=>c.name.startsWith('plant stand '+which))){
      const overlap=c.center.every((v,i)=>Math.abs(v-tine.center[i])<(c.size[i]+tine.size[i])/2-1e-6);
      assert.ok(!overlap,`${which} stand leaves a clear fork lane beside ${c.name}`);
    }
  }
}
assert.equal(createEnvironment('__proto__').id,'kitchen');assert.equal(createEnvironment('constructor').id,'kitchen');
await initPhysics();
for(const [id,sc] of Object.entries(SCENARIOS)){
  const env=createEnvironment(id),sim=new TaskSimulation({scenario:sc,colliders:env.colliders});
  for(let i=0;i<360;i++)sim.step(1/120);
  const position=sim.objectPose.position;
  assert.ok(Math.abs(position[0]-sc.source[0])<.5&&Math.abs(position[2]-sc.source[2])<.5,`${id} starts stable on real furniture`);
  near(position[1],sc.source[1],`${id} settles at declared support height`,.5);
  assert.equal(sim.metrics.drops,0,`${id} no initial drop`);assert.equal(sim.metrics.tilted,false,`${id} no initial tilt`);assert.equal(sim.metrics.success,false,`${id} source is not goal`);sim.dispose();
}
console.log(`PASS: ${checked} 1:10 scenes; concise bilingual guidance, explicit robot support surfaces, wall-side bedroom basket, close/long task separation, complete mobile-base corridors, floor bounds, furniture scale, named supports, source/goal heights, exact object envelopes, visual/contact alignment, fork lanes and stable physics starts.`);
