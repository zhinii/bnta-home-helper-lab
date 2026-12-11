import * as THREE from '../vendor/three.module.js';
import {createRobot} from '../studio/robot.js?v=home-grip-audit-1';
import {gripperMesh} from '../studio/gripper.js?v=home-grip-audit-1';
import {framePoints} from '../home/renderer.js';
import {TASKS} from './playback.js?v=1';

/** Capture the three real saved designs with the existing renderer. No extra
 * WebGL contexts, recording changes, or placeholder robot illustrations. */
export function createDesignThumbnails(renderer,student){
 const scene=new THREE.Scene();scene.background=new THREE.Color('#e8f0f2');
 scene.add(new THREE.HemisphereLight(0xffffff,0x8994a0,1.25));
 const light=new THREE.DirectionalLight(0xfff3dd,2.2);light.position.set(-450,900,350);scene.add(light);
 const grid=new THREE.GridHelper(500,20,'#b2cdcc','#d3e2e4');grid.position.y=-.2;scene.add(grid);
 const camera=new THREE.PerspectiveCamera(43,640/440,.1,6000);
 const controls={target:new THREE.Vector3(),update(){camera.lookAt(this.target);camera.updateMatrixWorld();}};
 renderer.setInteractive?.(false);renderer.setSize(640,440);
 const images={};
 try{
  for(const id of TASKS){
   const task=student.tasks[id],robot=createRobot(task.design,gripperMesh());scene.add(robot.group);
   try{
    robot.update(task.startPose.angles,{...task.startPose.base,x:0,y:0,z:0,yaw:0});robot.setGripper('open',44,0);
    const box=new THREE.Box3().setFromObject(robot.group);
    const points=[box.min.x,box.max.x].flatMap(x=>[box.min.y,box.max.y].flatMap(y=>[box.min.z,box.max.z].map(z=>[x,y,z])));
    framePoints(camera,controls,points,{elevation:.72,padding:1.22,minDistance:210,maxDistance:2500});
    renderer.render(scene,camera);images[id]=renderer.domElement.toDataURL('image/png');
   }finally{robot.dispose();}
  }
 }finally{grid.geometry.dispose();grid.material.dispose();}
 return images;
}
