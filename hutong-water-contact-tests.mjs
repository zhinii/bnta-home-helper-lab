// Contact-only regression: the hand is commanded in world space.
// Full robot FK and lane-navigation coverage belongs to the mission fixtures.
import assert from 'node:assert/strict';
import * as THREE from './dist/vendor/three.module.js';
import {initHandCAD,buildHand} from './dist/studio/hand-cad.js';
import {initPhysics,TaskSimulation} from './dist/studio/simulation.js';
import {WaterSimulation} from './dist/home/engine.js';
await Promise.all([initHandCAD(),initPhysics()]);
const box=(id,position,size,type='box')=>({id,type,position,size,rotation:[0,0,0],operation:'add'});
const parts=[box('neck',[0,16,4],[26,16,8]),box('ramp',[0,45,3],[12,50,6],'wedge'),box('left-wall',[-12,45,11],[2,48,16]),box('right-wall-front',[12,63,18],[2,12,30]),box('right-wall-back',[12,29,18],[2,12,30]),box('right-upper',[12,45,30],[2,48,3]),box('frontwall',[0,68,7],[12,3,14]),box('backwall',[0,23,12],[26,3,18])];
const hand=buildHand(parts,{strict:true});
assert(hand.valid&&hand.components===1,'The rigid cradle must be one connected CAD solid.');
const floor={name:'floor',center:[0,-2,0],size:[1000,4,1000]},left={name:'source left',center:[-9,48,0],size:[3,4,30]},right={name:'source right',center:[9,48,0],size:[3,4,30]};
const sc={id:'probe-can',objectDimensions:[20,20,20],bodyGeometry:{type:'cup',radius:10,height:20,wallThickness:1,baseThickness:1,handle:{center:[14,0,0],radius:6,tube:1.2}},source:[0,60,0],sourceSurfaceY:50,sourceSupportNames:['source left','source right'],target:[0,60,0],targetSurfaceY:50,targetSize:[50,70,50],destinationSupportNames:['source left','source right'],upright:false,mass:.3,objective:'water',waterStation:{position:[0,82,0],radius:8,capacity:1,fillRate:.3},waterTarget:{position:[-15,45,-105],radius:20,requiredVolume:.3},waterSpout:{position:[0,10,-10],direction:[0,0,-1]},waterPourRate:.06};
const events=[];
const sim=new WaterSimulation({scenario:sc,colliders:[floor,left,right,{name:"planter",center:[-15,22.5,-105],size:[50,45,50]}],handMesh:hand,onEvent:e=>events.push(e)});
const pose=(x,y,z,pitch=0)=>({position:[x,y,z],quaternion:new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),(pitch-90)*Math.PI/180).toArray()});
let p=[0,41,110,-5];sim.setHandPose(pose(...p),true);
for(const next of [[0,41,110,-5],[0,41,47,-5],[0,54,47,0],[0,110,47,0],[0,110,-53,0],[0,110,-53,-60],[0,110,-53,-60],[0,110,-53,0],[0,110,57,0],[0,41,57,-5],[0,41,120,-5]]){
for(let i=1;i<=480;i++){let f=i/480;sim.setHandPose(pose(...p.map((v,k)=>v+(next[k]-v)*f)));sim.step(1/120);}
p=next;if(process.env.TRACE)console.log('STEP',p,sim.objectPose,sim.metrics);}
const result=sim.metrics;
assert(result.success,JSON.stringify(result));
assert(result.engaged&&result.transported&&result.destinationSupported);
assert(!result.touchingHand&&!result.touchingRobot);
assert.equal(result.collisions,0);assert.equal(result.drops,0);
assert.equal(result.water.delivered,.3);assert(result.water.spilled<.01);
assert(result.water.filled>=1&&result.peakTilt>=35);
assert(events.some(e=>e.type==='success'));
sim.dispose();
console.log('PASS: one connected rigid cradle physically picks up, carries, tips and returns a watering jug, delivering 300 ml over a real 45 cm planter with zero collisions or drops.');
