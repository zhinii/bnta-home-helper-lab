import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {initHomePhysics,createHomeSimulation,homeMoveDuration,RELEASE_SETTLE_SECONDS} from '../dist/home/engine.js?v=home-grip-audit-1';
import {forwardKinematics} from '../dist/studio/robot.js?v=home-grip-audit-1';
import {gripperMesh} from '../dist/studio/gripper.js?v=home-grip-audit-1';
import {HOME_TASKS} from '../dist/home/world-data.js';
import {openDoorState} from '../dist/home/task-sequence.js?v=home-grip-audit-1';
import {TASKS,poseBetween} from '../dist/present/playback.js';

const root=fileURLToPath(new URL('../',import.meta.url)),DT=1/120,SAMPLE_EVERY=6;
const round=n=>Math.round(n*100000)/100000;
const pose=p=>({base:structuredClone(p.base),angles:[...p.angles],grip:p.grip==='closed'?'closed':'open'});
await initHomePhysics();
await fs.mkdir(path.join(root,'dist/present/data'),{recursive:true});
const manifest=JSON.parse(await fs.readFile(path.join(root,'presentation-recordings/manifest.json'),'utf8'));
for(const entry of manifest.students){
 const source=JSON.parse(await fs.readFile(path.join(root,'presentation-recordings',entry.file),'utf8'));
 const output={name:entry.name,tasks:{}};
 for(const id of TASKS){
  const saved=source.tasks[id],task=HOME_TASKS.find(t=>t.id===id),design=saved.design,startPose=pose(saved.startPose),moves=saved.moves.map(pose);
  if(!design?.joints.length||!moves.length)throw Error(`${entry.name}: missing ${id} design or moves`);
  for(const p of [startPose,...moves])if(p.angles.length!==design.joints.length||!p.angles.every(Number.isFinite)||!['x','z','yaw'].every(k=>Number.isFinite(p.base[k])))throw Error(`${entry.name}: inconsistent ${id} pose`);
  const completedObjects={door:openDoorState()};
  for(const before of TASKS.slice(0,TASKS.indexOf(id))){const r=source.tasks[before].savedResult;if(r?.objectPose)completedObjects[before]={pose:r.objectPose};}
  const observations=[];let lastIssue='',moveIndex=0;
  const sim=createHomeSimulation({design,task,startPose,handMesh:gripperMesh(),completedObjects,onEvent:event=>{if(event.type==='collision'&&observations.length<30)observations.push({move:moveIndex+1,message:event.message});}});
  const frames=[],timeline=[];let tick=0,current=startPose,everHeld=false,gripMisses=0;
  const capture=()=>{const p=sim.objectPose,m=sim.metrics;const f=[round(tick*DT),...p.position.map(round),...p.quaternion.map(round),round(m.gripperGap),round(m.gripperCenter),m.grasped?1:0];if(!f.every(Number.isFinite))throw Error(`${entry.name} ${id}: non-finite animation`);if(frames.at(-1)?.[0]===f[0])frames[frames.length-1]=f;else frames.push(f);};
  const advance=p=>{
   current=p;const fk=forwardKinematics(design,p.angles,p.base);sim.setHandPose(fk.handPose);sim.setRobotBodies(fk.bodies);
   const grip=sim.setGripperState(p.grip);
   if(!grip.valid&&lastIssue!==`${moveIndex}:${grip.reason}`){lastIssue=`${moveIndex}:${grip.reason}`;gripMisses++;}
   // Presentation replays the complete authored path. Contacts and failed grips
   // remain physical observations, not gates that truncate a student's talk.
   sim.step(DT);everHeld||=sim.metrics.grasped;tick++;if(tick%SAMPLE_EVERY===0)capture();
  };
  capture();
  try{
   for(moveIndex=0;moveIndex<moves.length;moveIndex++){
    const from=current,to=moves[moveIndex],n=Math.ceil((homeMoveDuration(from,to,saved.moves[moveIndex].duration??1)-1e-9)/DT);
    timeline.push({move:moveIndex,start:tick*DT,end:(tick+n)*DT});
    const opening=from.grip==='closed'&&to.grip==='open';
    for(let i=1;i<=n;i++)advance(poseBetween(from,to,i/n));
    capture();
    if(opening){const holdTicks=RELEASE_SETTLE_SECONDS/DT;timeline.push({move:moveIndex,start:tick*DT,end:(tick+holdTicks)*DT,hold:true});for(let i=0;i<holdTicks;i++)advance(to);capture();}
   }
   const holdTicks=2/DT;timeline.push({move:moves.length-1,start:tick*DT,end:(tick+holdTicks)*DT,hold:true});for(let i=0;i<holdTicks;i++)advance(moves.at(-1));capture();
   output.tasks[id]={design,startPose,moves,timeline,frames,duration:tick*DT,savedResult:saved.savedResult,observations,everHeld,gripMisses};
   console.log(`${entry.name} ${id}: ${moves.length} moves, ${(tick*DT).toFixed(1)}s, held=${everHeld}, ${observations.length} contact observations, ${gripMisses} grip misses`);
  }finally{sim.dispose();}
 }
 await fs.writeFile(path.join(root,'dist/present/data',entry.file),JSON.stringify(output));
}
await fs.writeFile(path.join(root,'dist/present/data/manifest.json'),JSON.stringify(manifest));
