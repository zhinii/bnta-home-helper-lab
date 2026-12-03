import assert from 'node:assert/strict';
import * as THREE from './dist/vendor/three.module.js';
import {createHome} from './dist/home/world.js';
import {createDesignWorkcell} from './dist/home/design-workcell.js';
import {starterArm,standardBase} from './dist/home/design-plan.js';
import {GRIPPER_TYPE} from './dist/studio/gripper.js';

const close=(a,b,message)=>assert.ok(Math.abs(a-b)<1e-5,`${message}: ${a} vs ${b}`);
const house=createHome(),workcell=createDesignWorkcell(house.objects);
const design={base:standardBase(),joints:starterArm(),parts:[],tool:GRIPPER_TYPE};
workcell.update({...design,joints:[]},{taskIndex:0,pose:'pickup'});
assert.equal(workcell.group.getObjectByName('Universal gripper'),undefined,'The first workcell displays only the standard base');
assert.equal(workcell.group.getObjectByName('Tool mounting plate'),undefined,'No unattached tool plate is drawn');
const initial=structuredClone(design),originalResources=new Set(),originalPositions={};
let originalDisposals=0;
for(const [id,object] of Object.entries(house.objects)){
 originalPositions[id]=[object.position.toArray(),object.quaternion.toArray()];
 object.traverse(node=>{
  if(node.geometry)originalResources.add(node.geometry);
  for(const material of Array.isArray(node.material)?node.material:node.material?[node.material]:[])originalResources.add(material);
 });
}
for(const resource of originalResources)resource.addEventListener('dispose',()=>originalDisposals++);

for(const [taskIndex,id,sourceY,goalY] of [[0,'bin',0,0],[1,'plant',50,85],[2,'parcel',1.5,70]]){
 for(const [pose,floorY] of [['pickup',sourceY],['place',goalY]]){
  workcell.update(design,{taskIndex,pose});
  const reference=workcell.group.getObjectByName(`${id} ${pose==='place'?'destination':'pickup'} preview`);
  assert.ok(reference,`${id} has its actual object in ${pose}`);
  close(reference.position.z,-130,'Stopping example uses one common reach distance');
  const bounds=new THREE.Box3().setFromObject(reference);
  close(bounds.min.y,floorY,`${id} visibly rests on its ${pose} surface`);
  reference.traverse(node=>{
   assert.ok(!originalResources.has(node.geometry),'Reference does not share disposable geometry');
   for(const material of Array.isArray(node.material)?node.material:node.material?[node.material]:[])assert.ok(!originalResources.has(material),'Reference does not share disposable material');
  });
  if(id==='bin')close(bounds.max.y-bounds.min.y,pose==='place'?40:30,'Fallen bin changes into a visibly upright bin');
  if(pose==='place'&&id!=='bin')assert.ok(workcell.group.getObjectByName('Wall behind the shelf'),'Destination shelf is against a wall');
  for(const aspect of [1.7,.65]){
   const camera=new THREE.PerspectiveCamera(45,aspect,.1,6000);
   const controls={target:new THREE.Vector3(),maxDistance:1200,update(){camera.lookAt(this.target);camera.updateMatrixWorld(true);}};
   workcell.frame(camera,controls);
   for(const point of workcell.cameraSpec.points){const p=new THREE.Vector3(...point).project(camera);assert.ok(Math.abs(p.x)<=1&&Math.abs(p.y)<=1&&p.z>-1&&p.z<1,`${id} ${pose}: meaningful content fits at aspect ${aspect}`);}
  }
 }
}
assert.deepEqual(design,initial,'Preview never changes the project design or base');

workcell.update(design,{taskIndex:0,pose:'pickup'});
const firstRobot=workcell.group.getObjectByName('Your current arm');
const before=new THREE.Box3().setFromObject(firstRobot).getSize(new THREE.Vector3());
const bent=structuredClone(design);bent.joints[0].angle=20;
const angleUpdate=workcell.update(bent,{taskIndex:0,pose:'pickup',selected:1});
assert.equal(angleUpdate.geometryChanged,false,'Angle changes update the existing robot');
assert.equal(workcell.group.getObjectByName('Your current arm'),firstRobot,'Dragging does not replace robot meshes');
assert.ok(new THREE.Box3().setFromObject(firstRobot).getSize(new THREE.Vector3()).distanceTo(before)>1,'Angle changes immediately change the rendered pose');
assert.equal(workcell.update(bent,{taskIndex:0,pose:'pickup',selected:2}).contextChanged,false,'Selecting a joint does not recreate the scene');
bent.joints[0].length=100;
assert.equal(workcell.update(bent,{taskIndex:0,pose:'pickup'}).geometryChanged,true,'Link length change rebuilds the geometry');
assert.notEqual(workcell.group.getObjectByName('Your current arm'),firstRobot);
assert.equal(firstRobot.parent,null,'Old robot is removed when its geometry changes');
const camera=new THREE.PerspectiveCamera(45,1,.1,6000);camera.position.set(70,90,110);
const poseBefore=camera.position.toArray();workcell.update(bent,{taskIndex:1,pose:'place'});
assert.deepEqual(camera.position.toArray(),poseBefore,'Updating a task does not reset camera state');
workcell.dispose();workcell.dispose();
assert.equal(workcell.group.children.length,0,'Disposal removes all owned children');
assert.equal(originalDisposals,0,'Disposal does not destroy any source house object resource');
for(const [id,object] of Object.entries(house.objects))assert.deepEqual([object.position.toArray(),object.quaternion.toArray()],originalPositions[id],'All original house object transforms are preserved');
assert.throws(()=>workcell.update(design),/disposed/);
house.dispose();
console.log('Live design workcell: six scaled task contexts, stable live updates, framing, isolated resources and disposal passed.');
