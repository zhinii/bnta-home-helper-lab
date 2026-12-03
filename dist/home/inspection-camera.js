import * as THREE from '../vendor/three.module.js';
import {framePoints} from './renderer.js';

/** Third-person orbit: following translates the view without changing the user's angle or zoom. */
export function createInspectionCamera(camera,controls){
 let enabled=false,following=true,lastBase=null;
 return {
  focus(points,base,{follow=true,top=false}={}){
   enabled=true;following=follow;lastBase=new THREE.Vector3(base.x,0,base.z);
   controls.enabled=true;controls.enableDamping=false;controls.enablePan=true;controls.enableRotate=true;controls.enableZoom=true;
   controls.minDistance=45;controls.maxDistance=1400;controls.minPolarAngle=.02;controls.maxPolarAngle=Math.PI*.49;
   camera.fov=50;camera.updateProjectionMatrix();
   framePoints(camera,controls,points,{top,elevation:.75,padding:1.4,minDistance:260,maxDistance:950});
  },
  follow(base){
   if(!enabled)return;
   const now=new THREE.Vector3(base.x,0,base.z);
   if(following&&lastBase){const delta=now.clone().sub(lastBase);camera.position.add(delta);controls.target.add(delta);}
   lastBase=now;
  },
  setFollowing(value,base){following=!!value;lastBase=new THREE.Vector3(base.x,0,base.z);},
  disable(){enabled=false;lastBase=null;},
  get enabled(){return enabled;},get following(){return following;}
 };
}
