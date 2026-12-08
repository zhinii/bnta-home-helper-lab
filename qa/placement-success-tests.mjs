import assert from 'node:assert/strict';
import fs from 'node:fs';
import {initHomePhysics,createHomeRun,createHomeSimulation,failureMessage} from '../dist/home/engine.js';
import {HOME_TASKS,HOME_COLLIDERS} from '../dist/home/world-data.js';
import {placementRegion} from '../dist/home/placement-region.js';
import {drawingFacts} from '../dist/home/task-drawings.js';
import {gripperMesh} from '../dist/studio/gripper.js';
import {openDoorState} from '../dist/home/task-sequence.js';
import {createSequenceRun} from '../dist/home/sequence-run.js';
import {createProject,designFingerprint,programFingerprint} from '../dist/home/project.js';

await initHomePhysics();
const fixtures=JSON.parse(fs.readFileSync(new URL('./placement-recordings.json',import.meta.url),'utf8'));
const task=id=>HOME_TASKS.find(t=>t.id===id),handMesh=gripperMesh();
function options(f){return {design:f.design,handMesh,task:task(f.taskId),startPose:f.startPose,completedObjects:{door:openDoorState(),...f.completedObjects},moves:f.moves.map(([x,y,z,yaw,angles,grip,duration],i)=>({id:`move-${i}`,base:{...f.startPose.base,x,y,z,yaw},angles,grip,duration}))};}
function finish(run){let n=0;while(run.result.status==='running'&&n++<150000)run.step(1/120);assert(n<150000);return run.result;}
for(const f of fixtures){
 const run=createHomeRun(options(f)),r=finish(run);
 if(f.taskId==='parcel'){
  // These legacy recordings pushed the held box through the shelf, which used
  // to be entirely exempt from carried-object collision checks.
  assert.equal(r.status,'failed',`${f.label}: shelf penetration must be caught`);
  assert.match(r.message,/carried object touched parcel shelf top/);
  assert(r.collisions>0);assert(r.grasped);assert.equal(r.released,false);run.dispose();
  console.log('PASS detected legacy shelf penetration',f.label);continue;
 }
 assert.equal(r.status,'success',`${f.label}: ${r.message}`);
 for(const key of ['released','insideTarget','resting','destinationSupported'])assert.equal(r[key],true,`${f.label}: ${key}`);
 assert.equal(r.collisions,0);assert.equal(r.drops,0);run.dispose();
 console.log('PASS saved recording',f.label);
}
// Replay the second project end to end, carrying freshly simulated object states
// into the next task instead of relying on its previously saved results.
const project=createProject();
for(const label of ['parcel-234','plant-88','bin-78']){
 const f=fixtures.find(f=>f.label===label),o=options(f),id=f.taskId;
 project.taskDesigns[id]=o.design;project.taskStarts[id]=o.startPose;project.programs[id]=o.moves;
 project.results[id]={attempted:true,fingerprint:designFingerprint(o.design),movesFingerprint:programFingerprint(o.moves)};
}
const sequence=createSequenceRun(project),sequenceResult=finish(sequence);
assert.equal(sequenceResult.status,'completed',sequenceResult.message);
assert.deepEqual(sequenceResult.outcomes.map(r=>[r.id,r.success]),[['parcel',false],['plant',true],['bin',true]]);
sequence.dispose();console.log('PASS continuous program keeps collision feedback and proceeds through pot and bin.');
// Each shelf uses the same region for the drawing and physical placement check.
for(const id of ['plant','parcel']){const region=placementRegion(task(id));assert.deepEqual(drawingFacts(id).clear,[region.size[0],region.size[2]]);}
assert.deepEqual(placementRegion(task('parcel')).size,[110,80,50]);
const plantRegion=placementRegion(task('plant')),fixedPlant=HOME_COLLIDERS.find(c=>c.name==='window plant');
assert.equal(plantRegion.center[2]+plantRegion.size[2]/2,fixedPlant.center[2]-fixedPlant.size[2]/2);
assert.deepEqual(placementRegion(task('bin')).size,task('bin').scenario.targetSize);

function placement(id,position,quaternion=[0,0,0,1],seconds=2){
 const f=fixtures.find(f=>f.taskId===id),sim=createHomeSimulation(options(f));
 sim.objectBody.setTranslation({x:position[0]/100,y:position[1]/100,z:position[2]/100},true);
 sim.objectBody.setRotation({x:quaternion[0],y:quaternion[1],z:quaternion[2],w:quaternion[3]},true);
 sim.objectBody.setLinvel({x:0,y:0,z:0},true);sim.objectBody.setAngvel({x:0,y:0,z:0},true);
 sim.hasEngaged=true;sim.hasMoved=true;
 for(let i=0;i<seconds*120;i++)sim.step(1/120);
 const result={...sim.metrics,pose:sim.objectPose,message:failureMessage(sim.metrics,task(id))};sim.dispose();return result;
}
const packageOnShelf=placement('parcel',[391.5,82,174.55]);assert(packageOnShelf.success,'a released package on the usable shelf passes');
const rim=placement('plant',[-488,96,-315]);assert(rim.success,'a supported base fits even if the rim extends outside the outline');
const outside=placement('plant',[-453,96,-315]);assert(outside.destinationSupported&&outside.released);assert.equal(outside.insideTarget,false);assert.equal(outside.success,false);assert.match(outside.message,/base is outside/);
const wrongSurface=placement('plant',[-345,61,-130]);assert.equal(wrongSurface.success,false);assert.equal(wrongSurface.destinationSupported,false);
const falling=placement('plant',[-474,150,-315],[0,0,0,1],.05);assert.equal(falling.success,false);assert.equal(falling.destinationSupported,false);
const sideways=placement('bin',[-110,15,300],[0,0,-Math.SQRT1_2,Math.SQRT1_2]);assert.equal(sideways.success,false);assert(sideways.tilted);assert.match(sideways.message,/upright/);
const binOutside=placement('bin',[-185,20,300]);assert.equal(binOutside.success,false);assert.equal(binOutside.insideTarget,false);assert.match(binOutside.message,/outside its marked floor area/);
const packageOutside=placement('parcel',[410,82,180]);assert.equal(packageOutside.success,false);assert.equal(packageOutside.insideTarget,false);
const pot=options(fixtures.find(f=>f.label==='plant-99')),open=pot.moves.findIndex((m,i)=>i>0&&m.grip==='open'&&pot.moves[i-1].grip==='closed');assert(open>0);
const held=createHomeRun({...pot,moves:pot.moves.slice(0,open)}),r=finish(held);assert.equal(r.status,'failed');assert(r.grasped);assert.equal(r.released,false);assert.match(r.message,/Open the gripper/);held.dispose();
console.log('PASS matching shelf outlines, pot base/rim tolerance, outside goals, wrong surface, airborne pot, tipped/outside bin, edge package and unreleased gripper.');
