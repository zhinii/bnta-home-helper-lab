import * as THREE from '../vendor/three.module.js';
import {createRobot,forwardKinematics} from '../studio/robot.js?v=home-grip-audit-1';
import {gripperMesh} from '../studio/gripper.js?v=home-grip-audit-1';
import {previewForTask} from './design-plan.js?v=home-grip-audit-1';
import {framePoints} from './renderer.js';

const copy=value=>JSON.parse(JSON.stringify(value));
const localBase=()=>({x:0,y:0,z:0,yaw:0,mobile:true,profile:'standard',driveType:'omni',supportId:'floor'});

function disposeTree(group){
 const geometries=new Set(),materials=new Set();
 group.traverse(node=>{if(node.geometry)geometries.add(node.geometry);for(const material of Array.isArray(node.material)?node.material:node.material?[node.material]:[])materials.add(material);});
 geometries.forEach(geometry=>geometry.dispose());materials.forEach(material=>material.dispose());group.clear();group.removeFromParent();
}

/** Planning references own their resources; editing/disposal never changes the house. */
function cloneReference(source){
 if(!source)throw new Error('The planning preview needs the task object.');
 const result=source.clone(true);
 result.traverse(node=>{
  if(node.geometry)node.geometry=node.geometry.clone();
  if(node.material){
   const clone=material=>{const next=material.clone();if(next.emissive)next.emissive.set(0x000000);next.emissiveIntensity=0;return next;};
   node.material=Array.isArray(node.material)?node.material.map(clone):clone(node.material);
  }
  node.castShadow=true;node.receiveShadow=true;
 });
 return result;
}

function box(parent,name,center,size,color,quaternion){
 const mesh=new THREE.Mesh(new THREE.BoxGeometry(...size),new THREE.MeshStandardMaterial({color,roughness:.82}));
 mesh.name=name;mesh.position.fromArray(center);if(quaternion)mesh.quaternion.fromArray(quaternion);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
}

function cornersOf(object){
 object.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(object);
 if(bounds.isEmpty())return [];
 const points=[];for(const x of[bounds.min.x,bounds.max.x])for(const y of[bounds.min.y,bounds.max.y])for(const z of[bounds.min.z,bounds.max.z])points.push([x,y,z]);return points;
}

/**
 * A local, centimetre-scale workcell for comparing the current arm with one
 * task. This is an editable planning view, not a successful grasp or test.
 * Furniture/object transforms come from previewForTask's real stopping pose.
 * The owning app supplies its existing scene, camera, controls and render loop.
 */
export function createDesignWorkcell(homeObjects){
 const group=new THREE.Group();group.name='Live arm planning preview';
 const ground=new THREE.Group();ground.name='Planning floor';group.add(ground);
 box(ground,'floor',[0,-1.6,-75],[420,3,420],0xe6eeeb);
 const grid=new THREE.GridHelper(400,20,0xb3c7be,0xd3dfd8);grid.position.set(0,.02,-75);ground.add(grid);
 let taskGroup=null,robot=null,layout=null,geometryKey='',contextKey='',disposed=false,model=null;
 const currentPoints=()=>{
  const points=[[-38,0,-35],[38,35,35]],fk=model&&forwardKinematics(model,model.joints.map(j=>j.angle),localBase());
  if(fk){for(const joint of fk.joints)points.push(joint.position);points.push(fk.handPose.position);}
  if(robot)points.push(...cornersOf(robot.group));
  if(taskGroup)for(const object of taskGroup.children)if(!object.userData.contextOnly)points.push(...cornersOf(object));
  return points;
 };
 const cameraSpec=()=>{
  const points=currentPoints(),bounds=new THREE.Box3().setFromPoints(points.map(p=>new THREE.Vector3(...p))),center=bounds.getCenter(new THREE.Vector3());
  return {points,target:center.toArray(),direction:[.75,.9,1],padding:1.25,minDistance:280};
 };
 const update=(design,{taskIndex=0,pose='pickup',selected=0,grip='open'}={})=>{
  if(disposed)throw new Error('This planning view has been disposed.');
  const nextLayout=previewForTask(taskIndex,pose),nextContext=`${taskIndex}:${pose}`,contextChanged=nextContext!==contextKey;
  if(contextChanged){
   if(taskGroup)disposeTree(taskGroup);
   taskGroup=new THREE.Group();taskGroup.name='Task planning reference';group.add(taskGroup);layout=nextLayout;contextKey=nextContext;
   if(layout.wall){
    // Show the real mounting plane without framing the entire room wall. The
    // lower window wall is already a useful crop; the tall parcel-room wall is
    // clipped to the workcell's height and width for this isolated preview.
    const wall=layout.wall,size=wall.size.map((n,i)=>i===1?Math.min(n,145):Math.min(n,180)),center=[...wall.center];
    center[1]=wall.center[1]-wall.size[1]/2+size[1]/2;
    const backdrop=box(taskGroup,'Wall behind the shelf',center,size,0xdde6e0,wall.quaternion);backdrop.userData.contextOnly=true;
   }
   for(const support of layout.supports||[])box(taskGroup,support.name,support.center,support.size,support.color||0xbca284,support.quaternion);
   const object=cloneReference(homeObjects[layout.taskId]);object.name=`${layout.taskId} ${pose==='place'?'destination':'pickup'} preview`;
   object.position.fromArray(layout.point);object.quaternion.fromArray(layout.quaternion);taskGroup.add(object);
   object.userData.planningReference=true;object.userData.taskId=layout.taskId;
   // A destination is represented by the object visibly resting there, not an
   // empty marker. The enclosing UI labels this as an intended placement.
   group.userData={taskId:layout.taskId,pose,reference:true,note:layout.note};
  }
  model={...design,base:localBase(),joints:design.joints.map(j=>({...j}))};
  const nextGeometry=JSON.stringify(model.joints.map(({id,axis,length,width,min,max})=>({id,axis,length,width,min,max})));
  const geometryChanged=!robot||geometryKey!==nextGeometry;
  if(geometryChanged){robot?.dispose();robot=createRobot(model,gripperMesh());robot.group.name='Your current arm';group.add(robot.group);geometryKey=nextGeometry;}
  robot.update(model.joints.map(j=>j.angle),localBase());robot.selectJoint(model.joints[selected]?.id);robot.setGripper(grip);
  group.updateMatrixWorld(true);
  return {geometryChanged,contextChanged,layout:copy(layout)};
 };
 const frame=(camera,controls,{top=false}={})=>{
  if(disposed)return;
  const spec=cameraSpec();return framePoints(camera,controls,spec.points,{top,elevation:.9,padding:spec.padding,minDistance:spec.minDistance});
 };
 const dispose=()=>{if(disposed)return;disposed=true;robot?.dispose();robot=null;if(taskGroup)disposeTree(taskGroup);taskGroup=null;disposeTree(ground);group.removeFromParent();group.clear();};
 return {group,update,frame,get cameraSpec(){return cameraSpec();},get layout(){return layout&&copy(layout);},dispose};
}
