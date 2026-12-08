import * as THREE from '../vendor/three.module.js';

export const GRIPPER_TYPE='universal-gripper';
export const GRIPPER={openGap:44,closedGap:6,fingerLength:38,fingerHeight:14,fingerWidth:4,centre:[0,34,0]};
// Classroom grip assistance, in scene centimetres. It still requires the
// object to overlap the jaws; distant or oversized objects cannot attach.
export const GRIP_TOLERANCE={lateral:8,depth:5,reach:6,width:2};
export const isGripper=design=>design?.tool===GRIPPER_TYPE;
export const gripState=pose=>pose?.grip==='closed'?'closed':'open';
export function gripperBoxes(gap=GRIPPER.openGap,centre=0){return [
 {id:'palm',position:[0,8,0],size:[48,12,10]},
 ...[-1,1].map(sign=>({id:sign<0?'left jaw':'right jaw',position:[centre+sign*(gap/2+2),33,0],size:[4,38,14]}))
];}
export function gripperMesh(){
 const vertices=[],indices=[];
 for(const b of gripperBoxes()){
  const g=new THREE.BoxGeometry(...b.size);g.translate(...b.position);const offset=vertices.length/3;
  vertices.push(...g.attributes.position.array);indices.push(...Array.from(g.index.array,i=>i+offset));g.dispose();
 }
 return {valid:true,gripper:true,positions:new Float32Array(vertices),indices:new Uint32Array(indices),components:1,warnings:[]};
}
/** Soft manufactured edges, fitted exactly inside the physical contact box. */
function roundedGripBox(size,radius=1){
 const [w,h,d]=size,r=Math.min(radius,w/4,h/4,d/4),x=w/2,y=h/2,s=new THREE.Shape();
 s.moveTo(-x+r,-y);s.lineTo(x-r,-y);s.quadraticCurveTo(x,-y,x,-y+r);
 s.lineTo(x,y-r);s.quadraticCurveTo(x,y,x-r,y);s.lineTo(-x+r,y);
 s.quadraticCurveTo(-x,y,-x,y-r);s.lineTo(-x,-y+r);s.quadraticCurveTo(-x,-y,-x+r,-y);
 const geometry=new THREE.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSize:r*.3,bevelThickness:r*.3,bevelSegments:2,steps:1,curveSegments:4});
 geometry.center();geometry.computeBoundingBox();const actual=geometry.boundingBox.getSize(new THREE.Vector3());
 geometry.scale(w/actual.x,h/actual.y,d/actual.z);return geometry;
}
export function createGripperVisual(){
 const group=new THREE.Group();group.name='Universal gripper';
 const body=new THREE.MeshStandardMaterial({color:0xe5eaf0,roughness:.36,metalness:.36});
 const rail=new THREE.MeshStandardMaterial({color:0x344651,roughness:.35,metalness:.6});
 const pad=new THREE.MeshStandardMaterial({color:0x172f34,roughness:.93});
 const accent=new THREE.MeshStandardMaterial({color:0xd99535,roughness:.44,metalness:.15});
 const steel=new THREE.MeshStandardMaterial({color:0x97a9b4,roughness:.25,metalness:.8});
 const add=(parent,name,geometry,material,position)=>{const mesh=new THREE.Mesh(geometry,material);mesh.name=name;mesh.position.fromArray(position);mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);return mesh;};
 const jaws=[];
 const boxes=gripperBoxes(),palm=boxes[0];
 add(group,'Gripper housing',roundedGripBox(palm.size,2),body,palm.position);
 // All details remain inside the existing collision envelopes: appearance and
 // grasping continue to agree, including previously recorded programs.
 for(const z of[-4.9,4.9]){
  add(group,'Recessed jaw guide',roundedGripBox([40,4,.15],.04),rail,[0,8,z]);
  add(group,'Gripper identification stripe',roundedGripBox([18,1,.15],.04),accent,[0,12.5,z]);
  for(const x of[-21,21]){const screw=add(group,'Housing screw',new THREE.CylinderGeometry(.65,.65,.15,12),steel,[x,8,z]);screw.rotation.x=Math.PI/2;}
 }
 for(const [index,b]of boxes.slice(1).entries()){
  const sign=index?1:-1,jaw=new THREE.Group();jaw.name=b.id;jaw.position.fromArray(b.position);group.add(jaw);jaws.push(jaw);
  add(jaw,'Slim jaw finger',roundedGripBox(b.size,.9),rail,[0,0,0]);
  // Pads are inset into the contact face; they do not narrow the usable gap.
  add(jaw,'Inner contact pad',roundedGripBox([.45,26,12],.1),pad,[-sign*1.76,4,0]);
  for(const z of[-6.9,6.9]){const screw=add(jaw,'Finger screw',new THREE.CylinderGeometry(.65,.65,.15,12),steel,[0,-13,z]);screw.rotation.x=Math.PI/2;}
  add(jaw,'Finger tip marker',roundedGripBox([2.8,.8,.16],.04),accent,[0,16,6.85]);
 }
 const update=(state='open',gap,centre=0)=>{const g=Number.isFinite(gap)?Math.max(GRIPPER.closedGap,Math.min(GRIPPER.openGap,gap)):state==='closed'?GRIPPER.closedGap:GRIPPER.openGap;jaws.forEach((jaw,i)=>jaw.position.x=centre+(i?1:-1)*(g/2+2));};
 return {group,update,dispose:()=>{group.traverse(o=>o.geometry?.dispose());for(const material of [body,rail,pad,accent,steel])material.dispose();}};
}
/** Bounded assistance around the actual jaws; retain the object's current pose. */
export function gripCandidate(handPose,objectPose,objectPoints){
 const handQ=new THREE.Quaternion(...handPose.quaternion),inverse=handQ.clone().invert(),objectQ=new THREE.Quaternion(...objectPose.quaternion);
 const offset=new THREE.Vector3(...objectPose.position).sub(new THREE.Vector3(...handPose.position)).applyQuaternion(inverse);
 const points=objectPoints.map(p=>new THREE.Vector3(...p).applyQuaternion(objectQ).applyQuaternion(inverse).add(offset));
 const min=[0,1,2].map(i=>Math.min(...points.map(p=>p.getComponent(i)))),max=[0,1,2].map(i=>Math.max(...points.map(p=>p.getComponent(i))));
 const width=max[0]-min[0],centre=(min[0]+max[0])/2;
 const miss=(reason,message)=>({valid:false,reason,message});
 if(width>GRIPPER.openGap+GRIP_TOLERANCE.width||width<8)return miss('width','Turn the gripper so the object fits between its jaws.');
 if(min[0]<-GRIPPER.openGap/2-GRIP_TOLERANCE.width||max[0]>GRIPPER.openGap/2+GRIP_TOLERANCE.width)return miss('side','Move sideways until the object sits between both open jaws.');
 const reachOverlap=Math.min(max[1],52+GRIP_TOLERANCE.reach)-Math.max(min[1],14-GRIP_TOLERANCE.reach);
 const depthOverlap=Math.min(max[2],7+GRIP_TOLERANCE.depth)-Math.max(min[2],-7-GRIP_TOLERANCE.depth);
 // Judge usable overlap with the fingers, not an invisible cutoff at the
 // object's centre. A pot at the tips can be held without enclosing its centre.
 if(reachOverlap<8)return miss('reach',max[1]<14?'Move the fingers farther around the object.':'Move the finger tips closer around the object.');
 if(depthOverlap<4)return miss('depth','Adjust the gripper height or angle so the jaws overlap the object.');
 const assisted=Math.abs(centre)>2||min[1]<15||max[1]>58||offset.y<24||offset.y>43||min[2]>-3||max[2]<3;
 const left=Math.max(-GRIPPER.openGap/2,min[0]-.075),right=Math.min(GRIPPER.openGap/2,max[0]+.075);
 return {valid:true,assisted,gap:Math.max(GRIPPER.closedGap,right-left),centre:(left+right)/2,position:offset.toArray(),quaternion:inverse.multiply(objectQ).toArray()};
}
