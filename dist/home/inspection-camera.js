import * as THREE from '../vendor/three.module.js';
import {framePoints} from './renderer.js';

/** An oblique orbit camera follows the chassis while preserving the chosen viewing angle. */
export function createInspectionCamera(camera,controls){
 let enabled=false,chase=true,lastBase=null,lastYaw=0;
 const up=new THREE.Vector3(0,1,0);
 const anchor=(base,points)=>points?.length?new THREE.Box3().setFromPoints(points.map(p=>new THREE.Vector3(...p))).getCenter(new THREE.Vector3()):controls.target.clone().add(new THREE.Vector3(base.x,0,base.z).sub(lastBase||new THREE.Vector3(base.x,0,base.z)));
 const rear=(base,polar)=>new THREE.Vector3(Math.sin((base.yaw||0)*Math.PI/180)*Math.sin(polar),Math.cos(polar),Math.cos((base.yaw||0)*Math.PI/180)*Math.sin(polar));

 return {
  focus(points,base,{behind=true,top=false}={}){
   enabled=true;chase=behind;lastBase=new THREE.Vector3(base.x,0,base.z);lastYaw=base.yaw||0;
   controls.enabled=true;controls.enableDamping=false;controls.enablePan=!chase;controls.enableRotate=true;controls.enableZoom=true;
   controls.minDistance=45;controls.maxDistance=1400;controls.minPolarAngle=.02;controls.maxPolarAngle=Math.PI*.49;
   camera.fov=50;camera.updateProjectionMatrix();
   if(!chase){controls.minAzimuthAngle=-Infinity;controls.maxAzimuthAngle=Infinity;framePoints(camera,controls,points,{top,elevation:.75,padding:1.4,minDistance:260,maxDistance:950});return;}
   controls.minDistance=90;controls.minPolarAngle=Math.PI/12;controls.maxPolarAngle=Math.PI*.48;controls.minAzimuthAngle=-Infinity;controls.maxAzimuthAngle=Infinity;
   const target=anchor(base,points),direction=rear({...base,yaw:(base.yaw||0)+30},Math.PI/3),right=new THREE.Vector3().crossVectors(up,direction).normalize(),screenUp=new THREE.Vector3().crossVectors(direction,right);
   const tanV=Math.tan(camera.fov*Math.PI/360),tanH=tanV*Math.max(.15,camera.aspect);let distance=260;
   for(const point of points){const v=new THREE.Vector3(...point).sub(target);distance=Math.max(distance,v.dot(direction)+1.3*Math.abs(v.dot(right))/tanH,v.dot(direction)+1.3*Math.abs(v.dot(screenUp))/tanV);}
   controls.target.copy(target);camera.position.copy(target).addScaledVector(direction,Math.min(1300,distance));camera.near=.1;camera.updateProjectionMatrix();controls.update();
  },
  follow(base,points){
   if(!enabled)return;
   const now=new THREE.Vector3(base.x,0,base.z);
   if(chase){
    const offset=camera.position.clone().sub(controls.target),turn=(((base.yaw||0)-lastYaw+180)%360+360)%360-180;
    offset.applyAxisAngle(up,turn*Math.PI/180);
    controls.target.copy(anchor(base,points));camera.position.copy(controls.target).add(offset);controls.update();
   }else if(lastBase){const delta=now.clone().sub(lastBase);camera.position.add(delta);controls.target.add(delta);}
   lastBase=now;lastYaw=base.yaw||0;
  },
  disable(){enabled=false;lastBase=null;controls.minAzimuthAngle=-Infinity;controls.maxAzimuthAngle=Infinity;controls.enablePan=true;controls.minPolarAngle=.02;controls.maxPolarAngle=Math.PI*.49;},
  get enabled(){return enabled;},get behind(){return chase;}
 };
}
