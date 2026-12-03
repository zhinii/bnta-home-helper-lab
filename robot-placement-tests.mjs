import assert from 'node:assert/strict';
import * as THREE from './dist/vendor/three.module.js';
import {DEFAULT_DESIGN,normalizeDesign,getJointProfile,getBaseProfile,getBaseFootprint,baseFitsBounds,forwardKinematics,createRobot} from './dist/studio/robot.js';
const clone=value=>JSON.parse(JSON.stringify(value));
const near=(a,b,tolerance=1e-6)=>assert.ok(Math.abs(a-b)<=tolerance,`${a} != ${b}`);
const nearArray=(a,b,tolerance=1e-6)=>a.forEach((v,i)=>near(v,b[i],tolerance));

// A fixed base uses a real support elevation, rather than moving only the mesh.
const simple={base:{x:10,y:75,z:20,yaw:0,mobile:false,profile:'compact',supportId:'kitchen-table'},joints:[{id:'j',axis:'x',length:100,angle:90,min:-180,max:180,width:14}],parts:[]};
nearArray(forwardKinematics(simple).tip,[10,195,20]);
nearArray(forwardKinematics(simple,[0]).tip,[10,95,-80]);
assert.equal(normalizeDesign(simple).base.supportId,'kitchen-table');
const ground=forwardKinematics({...simple,base:{...simple.base,y:0}});
const elevated=forwardKinematics(simple);
for(const [i,body] of elevated.bodies.entries()){
 nearArray(body.position,[ground.bodies[i].position[0],ground.bodies[i].position[1]+75,ground.bodies[i].position[2]]);
 assert.deepEqual(body.size,ground.bodies[i].size,'Elevation must not change printed dimensions');
 if(body.kind==='base'){
  assert.equal(body.supportId,'kitchen-table');assert.equal(body.supportSurfaceY,75);
  const bottom=body.position[1]-(body.shape==='cylinder'?body.halfHeight:body.size[1]/2);
  assert.ok(bottom>=75-1e-6,`Compact base penetrates its support: ${body.id}`);
 }else assert.equal(body.supportId,undefined,'Arm contact must not inherit the support exemption');
}

// A 23 x 22 mm mounting base fits a real tabletop without a rover-sized chassis.
const profile=getBaseProfile(simple.base);assert.equal(profile.rootHeight,20);
nearArray(Object.values(getBaseFootprint(simple.base)),[11.5,11]);
const slim=getJointProfile({width:8,length:35});
assert.ok(slim.radius*2<=10,'A small arm must not inherit 20 mm minimum bearing diameter');
assert.ok(slim.halfHeight*2<=10,'Small bearings need compact caps as well as a thin main cylinder');
near(slim.thickness,slim.proximalRadius*2);assert(slim.distalRadius<slim.proximalRadius,'Circular links taper toward the tool');
const oldWidth=getJointProfile({width:22,length:70});
assert.ok(oldWidth.halfHeight*2<18,'Existing designs also lose oversized bearing end caps');
assert(oldWidth.thickness<22,'Round links remain inside their nominal width');
assert.equal(oldWidth.linkWidth,22,'Student width remains an actual dimension');
const fixedStandard=getBaseFootprint({mobile:false});
assert.ok(profile.halfX*profile.halfZ<fixedStandard.halfX*fixedStandard.halfZ*.26);
const usableSurface={minX:-20,maxX:20,minZ:-20,maxZ:20};
assert.equal(baseFitsBounds({...simple.base,x:0,z:0},usableSurface),true);
assert.equal(baseFitsBounds({...simple.base,x:10,z:0},usableSurface),false,'Centre-only placement would let the base hang over the edge');
assert.equal(baseFitsBounds({...simple.base,x:0,z:0,profile:'standard'},usableSurface),false);
assert.equal(getBaseProfile({mobile:true,profile:'compact'}).id,'standard');
assert.deepEqual(getBaseFootprint({mobile:true,profile:'compact'}),getBaseFootprint({mobile:true}));

// Render/FK agreement and conservative collision coverage for both profiles,
// different elevations and yaws, with a short student arm and arbitrary joint axes.
for(const base of [
 {x:0,z:0,yaw:0,mobile:false},
 {x:-8,y:75,z:11,yaw:47,mobile:false,profile:'compact',supportId:'kitchen-table'},
 {x:38,y:110,z:-25,yaw:-93,mobile:false,profile:'compact',supportId:'desk'},
 {x:12,y:75,z:-7,yaw:22,mobile:false,profile:'standard',supportId:'kitchen-table'},
 {x:-21,y:0,z:17,yaw:71,mobile:true,profile:'compact'},
]){
 const design={...clone(DEFAULT_DESIGN),base};
 if(base.profile==='compact'&&!base.mobile)design.joints=design.joints.slice(0,3).map((j,i)=>({...j,width:8,length:[20,35,30][i]}));
 const model=createRobot(design,null),angles=design.joints.map((j,i)=>[21,56,-43,17][i]);
 const poseBase={...base,x:base.x+3,z:base.z-2};model.update(angles,poseBase);
 const fk=forwardKinematics(design,angles,poseBase),rendered=model.getHandPose();
 nearArray(rendered.position,fk.handPose.position);
 near(Math.abs(rendered.quaternion.reduce((sum,v,i)=>sum+v*fk.handPose.quaternion[i],0)),1);
 assert.deepEqual(model.getBodies(),fk.bodies);
 const bodies=fk.bodies.map(b=>({...b,origin:new THREE.Vector3(...b.position),inverse:new THREE.Quaternion(...b.quaternion).invert()}));
 model.group.updateMatrixWorld(true);
 model.group.traverse(mesh=>{
  if(!mesh.isMesh)return;
  const vertices=mesh.geometry.attributes.position;
  for(let i=0;i<vertices.count;i++){
   const point=new THREE.Vector3().fromBufferAttribute(vertices,i).applyMatrix4(mesh.matrixWorld);
   assert.ok(bodies.some(b=>{
    const local=point.clone().sub(b.origin).applyQuaternion(b.inverse);
    return b.shape==='cylinder'?Math.abs(local.y)<=b.halfHeight+.02&&Math.hypot(local.x,local.z)<=b.radius+.02:Math.abs(local.x)<=b.size[0]/2+.02&&Math.abs(local.y)<=b.size[1]/2+.02&&Math.abs(local.z)<=b.size[2]/2+.02;
   }),`Uncovered rendered robot vertex: ${point.toArray()}`);
  }
 });
 model.dispose();
}

// Existing standard robots retain their original base size and arm origin.
const legacy={...clone(DEFAULT_DESIGN),base:{x:10,z:20,yaw:0,mobile:false},joints:simple.joints};
nearArray(forwardKinematics(legacy,[0]).tip,[10,32,-80]);
assert.deepEqual(getBaseFootprint(legacy.base),{halfX:31.25,halfZ:30});
console.log('PASS: compact fixed-base footprint, support elevation, rendered/FK agreement, full collision coverage, support metadata and unchanged standard footprint/reach, and slim arm proportions.');
