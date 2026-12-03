import * as THREE from '../vendor/three.module.js';
import {framePoints} from './renderer.js';

/** A rear chase camera turns with the chassis; tilt and zoom remain adjustable. */
export function createInspectionCamera(camera,controls){
 let enabled=false,chase=true,lastBase=null;
 const up=new THREE.Vector3(0,1,0);
 const anchor=(base,points)=>new THREE.Vector3(base.x,points?.length?Math.max(45,(Math.min(...points.map(p=>p[1]))+Math.max(...points.map(p=>p[1])))/2):controls.target.y,base.z);
 const rear=(base,polar)=>new THREE.Vector3(Math.sin((base.yaw||0)*Math.PI/180)*Math.sin(polar),Math.cos(polar),Math.cos((base.yaw||0)*Math.PI/180)*Math.sin(polar));
 const lockHeading=base=>{controls.minAzimuthAngle=controls.maxAzimuthAngle=Math.atan2(Math.sin((base.yaw||0)*Math.PI/180),Math.cos((base.yaw||0)*Math.PI/180));};
 return {
  focus(points,base,{behind=true,top=false}={}){
   enabled=true;chase=behind;lastBase=new THREE.Vector3(base.x,0,base.z);
   controls.enabled=true;controls.enableDamping=false;controls.enablePan=!chase;controls.enableRotate=true;controls.enableZoom=true;
   controls.minDistance=45;controls.maxDistance=1400;controls.minPolarAngle=.02;controls.maxPolarAngle=Math.PI*.49;
   camera.fov=50;camera.updateProjectionMatrix();
   if(!chase){controls.minAzimuthAngle=-Infinity;controls.maxAzimuthAngle=Infinity;framePoints(camera,controls,points,{top,elevation:.75,padding:1.4,minDistance:260,maxDistance:950});return;}
   controls.minDistance=90;controls.minPolarAngle=Math.PI/8;controls.maxPolarAngle=Math.PI*.43;lockHeading(base);
   const target=anchor(base,points),direction=rear(base,Math.PI/3),right=new THREE.Vector3().crossVectors(up,direction).normalize(),screenUp=new THREE.Vector3().crossVectors(direction,right);
   const tanV=Math.tan(camera.fov*Math.PI/360),tanH=tanV*Math.max(.15,camera.aspect);let distance=260;
   for(const point of points){const v=new THREE.Vector3(...point).sub(target);distance=Math.max(distance,v.dot(direction)+1.3*Math.abs(v.dot(right))/tanH,v.dot(direction)+1.3*Math.abs(v.dot(screenUp))/tanV);}
   controls.target.copy(target);camera.position.copy(target).addScaledVector(direction,Math.min(1300,distance));camera.near=.1;camera.updateProjectionMatrix();controls.update();
  },
  follow(base,points){
   if(!enabled)return;
   const now=new THREE.Vector3(base.x,0,base.z);
   if(chase){
    const offset=camera.position.clone().sub(controls.target),distance=Math.max(controls.minDistance,offset.length()),polar=THREE.MathUtils.clamp(Math.acos(THREE.MathUtils.clamp(offset.y/distance,-1,1)),controls.minPolarAngle,controls.maxPolarAngle);
    controls.target.copy(anchor(base,points));camera.position.copy(controls.target).addScaledVector(rear(base,polar),distance);lockHeading(base);controls.update();
   }else if(lastBase){const delta=now.clone().sub(lastBase);camera.position.add(delta);controls.target.add(delta);}
   lastBase=now;
  },
  disable(){enabled=false;lastBase=null;controls.minAzimuthAngle=-Infinity;controls.maxAzimuthAngle=Infinity;controls.enablePan=true;controls.minPolarAngle=.02;controls.maxPolarAngle=Math.PI*.49;},
  get enabled(){return enabled;},get behind(){return chase;}
 };
}
