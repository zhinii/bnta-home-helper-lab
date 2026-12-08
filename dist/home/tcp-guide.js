import * as THREE from '../vendor/three.module.js';
import {GRIPPER} from '../studio/gripper.js?v=home-grip-audit-1';

export function gripperTCP(handPose,centre=0){return new THREE.Vector3(centre,GRIPPER.centre[1],GRIPPER.centre[2]).applyQuaternion(new THREE.Quaternion(...handPose.quaternion)).add(new THREE.Vector3(...handPose.position));}

/** Raycast against physical room surfaces, excluding the robot and held object. */
export function createTCPGuide(colliders){
 const proxyMaterial=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
 const surfaces=colliders.map(c=>{const mesh=new THREE.Mesh(new THREE.BoxGeometry(...c.size),proxyMaterial);mesh.name=c.name;mesh.position.fromArray(c.center);if(c.quaternion)mesh.quaternion.fromArray(c.quaternion);mesh.updateMatrixWorld(true);return mesh;});
 const group=new THREE.Group();group.name='Gripper TCP projection';group.userData.noBatch=true;
 const material=new THREE.LineDashedMaterial({color:0x008fce,dashSize:3,gapSize:2,transparent:true,opacity:.9,depthTest:false});
 const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(),new THREE.Vector3()]),material);line.renderOrder=8;group.add(line);
 const markMaterial=new THREE.MeshBasicMaterial({color:0x008fce,side:THREE.DoubleSide,depthTest:false,transparent:true,opacity:.9});
 const ring=new THREE.Mesh(new THREE.RingGeometry(5,6.4,36),markMaterial);ring.rotation.x=-Math.PI/2;ring.renderOrder=9;group.add(ring);
 const cross=new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-9,0,0),new THREE.Vector3(9,0,0),new THREE.Vector3(0,0,-9),new THREE.Vector3(0,0,9)]),new THREE.LineBasicMaterial({color:0x008fce,depthTest:false}));cross.renderOrder=9;group.add(cross);
 const dot=new THREE.Mesh(new THREE.SphereGeometry(1.6,10,6),markMaterial);dot.renderOrder=9;group.add(dot);
 const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);let cached='',projection=null;
 return {group,
  update(handPose,centre=0){
   const key=JSON.stringify([handPose,centre]);if(key===cached)return projection;cached=key;
   const tcp=gripperTCP(handPose,centre);ray.set(tcp,down);ray.near=0;ray.far=2000;
   const hit=ray.intersectObjects(surfaces,false)[0],end=hit?hit.point.clone():new THREE.Vector3(tcp.x,0,tcp.z);
   projection={tcp:tcp.toArray(),point:end.toArray(),surface:hit?.object.name||null,height:Math.max(0,tcp.y-end.y)};
   const positions=line.geometry.attributes.position;positions.setXYZ(0,tcp.x,tcp.y,tcp.z);positions.setXYZ(1,end.x,end.y+.4,end.z);positions.needsUpdate=true;line.geometry.computeBoundingSphere();line.computeLineDistances();
   dot.position.copy(tcp);ring.position.copy(end).addScaledVector(THREE.Object3D.DEFAULT_UP,.4);cross.position.copy(ring.position);ring.visible=cross.visible=!!hit;
   return projection;
  },
  dispose(){for(const mesh of surfaces)mesh.geometry.dispose();proxyMaterial.dispose();group.traverse(o=>o.geometry?.dispose());material.dispose();markMaterial.dispose();cross.material.dispose();group.removeFromParent();}
 };
}
