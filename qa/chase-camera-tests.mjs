import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.js';
import {createInspectionCamera} from '../dist/home/inspection-camera.js';
import {createHome} from '../dist/home/world.js';

const camera=new THREE.PerspectiveCamera(50,1.4,.1,6000),controls={target:new THREE.Vector3(),update(){camera.lookAt(this.target);camera.updateMatrixWorld();}};
const chase=createInspectionCamera(camera,controls),localPoints=[[-35,0,30],[35,32,-30],[0,180,-40],[0,100,-200]];
const points=base=>localPoints.map(p=>new THREE.Vector3(...p).applyAxisAngle(new THREE.Vector3(0,1,0),(base.yaw||0)*Math.PI/180).add(new THREE.Vector3(base.x,0,base.z)).toArray());
const initial={x:100,z:200,yaw:0};chase.focus(points(initial),initial);
assert(!controls.enablePan);assert.equal(controls.minAzimuthAngle,-Infinity);assert.equal(controls.maxAzimuthAngle,Infinity);
const initialOffset=camera.position.clone().sub(controls.target);assert(Math.abs(Math.atan2(initialOffset.x,initialOffset.z)-Math.PI/6)<1e-8,'starts 30 degrees oblique');
for(const p of points(initial)){const screen=new THREE.Vector3(...p).project(camera);assert(Math.abs(screen.x)<.95&&Math.abs(screen.y)<.95,'full arm is framed');}
camera.position.sub(controls.target).multiplyScalar(.8).applyAxisAngle(new THREE.Vector3(0,1,0),Math.PI*.7).add(controls.target);const zoom=camera.position.distanceTo(controls.target),chosenAngle=Math.atan2(camera.position.x-controls.target.x,camera.position.z-controls.target.z);
for(const yaw of [15,90,180,-90,179,-179,360,720]){
 const base={x:140+yaw/10,z:220,yaw};chase.follow(base,points(base));
 const offset=camera.position.clone().sub(new THREE.Vector3(controls.target.x,camera.position.y,controls.target.z)),rear=new THREE.Vector3(Math.sin(yaw*Math.PI/180+chosenAngle),0,Math.cos(yaw*Math.PI/180+chosenAngle));
 assert(offset.normalize().dot(rear)>.999999,'chosen orbit angle is preserved relative to the robot after turning');
 assert(Math.abs(camera.position.distanceTo(controls.target)-zoom)<1e-6,'turning and travelling preserve zoom');
 assert.equal(controls.minAzimuthAngle,-Infinity);assert.equal(controls.maxAzimuthAngle,Infinity,'full horizontal orbit remains available');
}
chase.disable();assert.equal(controls.minAzimuthAngle,-Infinity);assert.equal(controls.maxAzimuthAngle,Infinity);assert(controls.enablePan,'design workspace regains free camera controls');
console.log('PASS oblique framing, free orbit, translation, turns, angle wrap, retained viewing angle/zoom and design-camera restoration.');

const home=createHome(),before=JSON.stringify(home.colliders),ceiling=home.group.getObjectByName('ceiling');
const wall=home.group.children.find(o=>o.name==='outside wall'&&o.position.x===505);
const obstruction=(position,targets)=>{camera.position.fromArray(position);camera.updateMatrixWorld();home.updateCameraCutaway(true,camera,targets);};
obstruction([550,130,-50],[[440,75,-50]]);assert(wall.material.opacity<=.1,'wall between camera and robot fades');
obstruction([505,130,-50],[[440,75,-50]]);assert(wall.material.opacity<=.1,'camera inside a wall is detected');
obstruction([505,130,-50],[]);assert(wall.material.opacity<=.1,'inside-solid detection does not rely on a target ray');
obstruction([0,266,-50],[[0,75,-50]]);assert(ceiling.visible&&ceiling.material.opacity<=.1,'ceiling is translucent while camera is inside it');
const pitched=home.group.children.find(o=>o.userData.cameraRoof&&o.position.y===318);
obstruction(pitched.position.toArray(),[[0,80,-50]]);assert(pitched.material.opacity<=.1,'rotated pitched roof detects camera containment');
obstruction([0,180,250],[[0,75,150]]);assert.equal(ceiling.material.opacity,1,'unobstructing roof is restored');assert(ceiling.visible);
home.updateCameraCutaway(false);assert.equal(wall.material.opacity,1);assert.equal(ceiling.material.opacity,1);assert(wall.material.depthWrite);
assert.equal(JSON.stringify(home.colliders),before,'visual transparency does not alter physical collisions');home.dispose();
console.log('PASS wall/ceiling/pitched-roof obstruction, camera containment, restoration and unchanged collision bodies.');
