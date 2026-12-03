import {PROGRESSION_TASKS,PROGRESSION_WORLD_COLLIDERS,PROGRESSION_FLOOR_REGIONS} from '../home/progression.js';
import {makeReferenceProgram} from '../home/progression-reference.js';
import {createProgressionRun} from '../home/progression-run.js';
const copy=value=>structuredClone(value);

export function initialObjectStates(tasks=PROGRESSION_TASKS){return Object.fromEntries(tasks.map(task=>[task.id,{pose:{position:[...task.source],quaternion:[...(task.scenario.sourceQuaternion||[0,0,0,1])]}}]));}
/** One explicit initial pose; only the beginning of the full program resets. */
export function sequenceStartPose(design){
 try{return copy(makeReferenceProgram(PROGRESSION_TASKS[0],{design}).startPose);}
 catch{return {base:copy(design.base),angles:design.joints.map(j=>j.angle||0),grip:'open'};}
}

/** Runs all recorded task fragments with one unchanged robot and world.
 * Boundaries inherit the actual preceding endpoint, never a task's sample pose.
 * Prior placed objects remain solid obstacles in subsequent task simulations. */
export function createSequenceRun({design,programs,startPose,tasks=PROGRESSION_TASKS,colliders=PROGRESSION_WORLD_COLLIDERS,floorRegions=PROGRESSION_FLOOR_REGIONS,onEvent=()=>{}}){
 const robot=copy(design),recordings=copy(programs||{}),states=initialObjectStates(tasks),completed={},taskResults={},transitions=[];
 let index=0,current=null,status='running',paused=false,elapsed=0,pose=copy(startPose||sequenceStartPose(robot)),currentStart=copy(startPose||sequenceStartPose(robot)),message='Playing the complete program.';
 function begin(){
  const task=tasks[index];
  if(!task){status='success';message='All three tasks completed in one continuous program.';return;}
  const moves=recordings[task.id]||[];currentStart=copy(pose);
  if(!moves.length){status='failed';message=`${task.short||task.id}: no recorded actions. Open this task and record its program.`;return;}
  try{current=createProgressionRun({design:robot,task,startPose:copy(pose),moves,completedObjects:completed,tasks,colliders,floorRegions,onEvent});}
  catch(error){status='failed';message=`${task.short||task.id}: ${error.message}`;return;}
  if(current.result.status==='failed'){status='failed';message=`${task.short||task.id}: ${current.result.message}`;taskResults[task.id]={...copy(current.result),startPose:copy(pose),endPose:copy(current.pose)};}
 }
 begin();
 const result=()=>({status:paused&&status==='running'?'paused':status,success:status==='success',taskSuccess:status==='success',message,activeTask:index,taskId:tasks[index]?.id||tasks.at(-1)?.id,taskResults:copy(taskResults),elapsed:elapsed+(current?.result.elapsed||0),progress:status==='success'?100:Math.min(99,(index+(current?.result.progress||0)/100)/tasks.length*100),moveIndex:current?.result.moveIndex||0,moveCount:current?.result.moveCount||0,ruleEvidence:current?.result.ruleEvidence,transitions:copy(transitions)});
 return {
  step(dt=1/120){
   if(status!=='running'||paused||!current)return result();
   current.step(dt);pose=current.pose;states[tasks[index].id]=copy(current.objectState);
   const r=current.result;
   if(r.status==='failed'){status='failed';message=`${tasks[index].short||tasks[index].id}: ${r.message}`;taskResults[tasks[index].id]={...copy(r),endPose:copy(pose)};}
   else if(r.status==='success'){
    const task=tasks[index],end=copy(pose);completed[task.id]=copy(current.objectState);taskResults[task.id]={...copy(r),startPose:copy(currentStart),endPose:end,objectState:copy(current.objectState)};elapsed+=r.elapsed||0;current.dispose();current=null;index++;
    if(index<tasks.length){transitions.push({from:task.id,to:tasks[index].id,endPose:end,startPose:copy(pose)});message=`${task.short||task.id} complete. Continuing to ${tasks[index].short||tasks[index].id}.`;}
    begin();
   }
   return result();
  },
  pause(){if(status==='running'){paused=true;current?.pause();}return result();},
  resume(){if(status==='running'){paused=false;current?.resume();}return result();},
  dispose(){current?.dispose();current=null;},
  get pose(){return copy(pose);},get objectStates(){return copy(states);},get activeTask(){return Math.min(index,tasks.length-1);},get task(){return tasks[Math.min(index,tasks.length-1)];},get result(){return result();}
 };
}
