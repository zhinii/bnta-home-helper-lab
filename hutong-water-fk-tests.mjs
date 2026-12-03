// Complete robot FK, drive motion and contact simulation for both watering jobs.
// This fixture starts at the entrance; the full seven-job runner verifies its
// continuity with the preceding cleaning and delivery jobs separately.
import assert from 'node:assert/strict';
import {initHandCAD,buildHand} from './dist/studio/hand-cad.js';
import {initHomePhysics,createHomeRun} from './dist/home/engine.js';
import {makeRobot,fixtureParts} from './qa/hutong-fixture-design.mjs';
import {makeWaterPrograms} from './qa/hutong-water-programs.mjs';
const robot=makeRobot(fixtureParts),start=robot.pose([0,130,460]);
robot.design.base=start.base;robot.design.joints.forEach((joint,i)=>joint.angle=start.angles[i]);
const fixture={design:robot.design,startPose:start,programs:makeWaterPrograms(robot)};
await Promise.all([initHandCAD(),initHomePhysics()]);
const hand=buildHand(fixture.design.parts,{strict:true});
assert(hand.valid&&hand.components===1);
const completedObjects={};let startPose=fixture.startPose;
for(const id of ['water1','water2']){
  const run=createHomeRun({design:fixture.design,handMesh:hand,task:id,startPose,moves:fixture.programs[id],completedObjects});
  for(let i=0;i<120*220&&run.result.status==='running';i++)run.step(1/120);
  const r=run.result;
  assert.equal(r.status,'success',JSON.stringify(r));
  assert(r.engaged&&r.transported&&r.destinationSupported&&!r.touchingHand&&!r.touchingRobot);
  assert.equal(r.collisions,0);assert.equal(r.drops,0);assert.equal(r.water.delivered,.3);assert(r.water.spilled<=.15);
  completedObjects[id]=run.objectState;startPose=run.pose;run.dispose();
  console.log(`PASS ${id}: full FK and actual hutong colliders; 300 ml dose, ${Math.round(r.water.spilled*1000)} ml spill, can returned and released, zero collisions/drops.`);
}
