import {gripCandidate,gripState} from '../studio/gripper.js?v=home-grip-audit-1';
import {createHomeSimulation,advanceHomeSimulation,homeMoveDuration,interpolateHomePose,validateHomePose,validateHomeMotion,taskColliders,failureMessage,RELEASE_SETTLE_SECONDS} from './engine.js?v=home-grip-audit-1';
import {HOME_COLLIDERS,FLOOR_REGIONS} from './world-data.js';

const copy=structuredClone,DT=1/120;
const key=p=>JSON.stringify({base:p.base,angles:p.angles,grip:gripState(p),duration:p.duration??1});

/** Incremental teaching uses the same bodies, motion timing and failure rules as replay.
 * Invalid commands restore the last accepted physical state and are never recorded.
 * Only the ordinary full test can mark a task complete. */
export function createTeachingPreview({design,handMesh,task,startPose,completedObjects={},colliders=HOME_COLLIDERS,floorRegions=FLOOR_REGIONS}){
 const model=copy(design),start=copy(startPose),options={colliders:taskColliders(task,completedObjects,colliders),floorRegions};
 let simulation,pose,points=[],requested=[],fault=null,lastCollision=null,disposed=false;
 const reset=()=>{
  simulation?.dispose();pose=copy(start);points=[];fault=null;lastCollision=null;
  simulation=createHomeSimulation({design:model,handMesh,task,startPose:start,completedObjects,colliders,onEvent:e=>{if(e.type==='collision')lastCollision=e;}});
  const check=validateHomePose(model,start,options);if(!check.valid)fault={index:0,message:check.message};
 };
 const advance=point=>{
  const target={base:{...model.base,...point.base},angles:point.angles,grip:gripState(point)};
  const check=validateHomeMotion(model,pose,target,options);if(!check.valid)return check;
  const from=copy(pose),duration=homeMoveDuration(from,target,point.duration??1),releasing=simulation.metrics.grasped&&gripState(target)==='open';
  let elapsed=0;
  while(elapsed<duration-1e-8){
   const dt=DT;elapsed+=dt;
   const next=elapsed>=duration-1e-8?copy(target):interpolateHomePose(from,target,elapsed/duration);
   const grip=advanceHomeSimulation(simulation,model,next,dt);if(!grip.valid)return grip;
   const m=simulation.metrics;
   if(m.collisions||m.drops||m.uprightViolation)return {valid:false,message:failureMessage(m,task,lastCollision)};
   pose=next;
  }
  const releaseFrames=[];
  if(releasing){
   releaseFrames.push(copy(simulation.objectPose));
   for(let i=0;i<RELEASE_SETTLE_SECONDS/DT;i++){
    advanceHomeSimulation(simulation,model,target,DT);releaseFrames.push(copy(simulation.objectPose));
    const m=simulation.metrics;if(m.collisions||m.drops||m.uprightViolation)return {valid:false,message:failureMessage(m,task,lastCollision)};
   }
  }
  return {valid:true,releaseFrames};
 };
 const restore=accepted=>{reset();for(const point of accepted){const r=advance(point);if(!r.valid){fault={index:points.length,message:r.message};break;}points.push(copy(point));}};
 reset();
 return {
  sync(list){
   if(disposed)throw Error('Teaching preview is closed.');
   const keys=list.map(key);
   if(keys.length===requested.length&&keys.every((v,i)=>v===requested[i]))return this.status;
   const prefix=points.length<=list.length&&points.every((p,i)=>key(p)===keys[i]);
   if(!prefix||fault)reset();
   for(let i=points.length;!fault&&i<list.length;i++){
    const accepted=points.slice(),r=advance(list[i]);
    if(!r.valid){restore(accepted);fault={index:i,message:r.message};break;}
    points.push(copy(list[i]));
   }
   requested=keys;return this.status;
  },
  attempt(point){
   if(disposed)throw Error('Teaching preview is closed.');
   const repairing=fault?{...fault}:null,accepted=points.slice(),saved=simulation.checkpoint(),savedPose=copy(pose),savedCollision=lastCollision;
   // A corrected command can replace a blocked saved point from the last safe
   // physical pose. A fault is feedback, not a latch that disables all controls.
   fault=null;const result=advance(point);
   if(!result.valid){if(saved){simulation.restoreCheckpoint(saved);pose=savedPose;lastCollision=savedCollision;}else restore(accepted);fault=repairing;return result;}
   points.push(copy(point));requested=points.map(key);return {...result,...(repairing?{repairedIndex:repairing.index}:{})};
  },
  get pose(){return copy(pose);},
  get status(){
   const m=simulation.metrics,candidate=gripCandidate(simulation.handPose,simulation.objectPose,simulation.objectPoints),canGrip=!m.grasped&&gripState(pose)==='open'&&candidate.valid;
   const label=task.scenario.objectLabel||task.id;
   return {objectPose:copy(simulation.objectPose),grasped:m.grasped,gripperGap:m.gripperGap,gripperCenter:m.gripperCenter,assisted:m.gripAssisted,ready:canGrip,fault:fault?{...fault}:null,
    message:fault?`Point ${fault.index+1} is blocked. Adjust a joint or the base to correct it. ${fault.message}`:m.grasped?`Holding ${label}${m.gripAssisted?' · grip assist':''}`:canGrip?`Ready to grip ${label} · press Close`:gripState(pose)==='closed'?'Gripper empty · open and move closer':m.engaged?(m.destinationSupported?`${label} landed on the destination · test to finish`:`${label} released · pick up again if it missed`):`Gripper open · ${candidate.message||'move around the object'}`};
  },
  dispose(){if(!disposed){simulation.dispose();disposed=true;}}
 };
}
