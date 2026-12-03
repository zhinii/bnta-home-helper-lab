import {createHomeRun} from './engine.js';
import {forwardKinematics} from '../studio/robot.js';
import {gripperMesh} from '../studio/gripper.js';
import {getProgressionTask,PROGRESSION_TASKS,PROGRESSION_WORLD_COLLIDERS,PROGRESSION_FLOOR_REGIONS,validateProgressionDesign} from './progression.js';
const EPS=1e-7,DT=1/120,clone=value=>structuredClone(value);
const rotate=(q,v)=>{const[x,y,z,w]=q,[vx,vy,vz]=v,tx=2*(y*vz-z*vy),ty=2*(z*vx-x*vz),tz=2*(x*vy-y*vx);return[vx+w*tx+y*tz-z*ty,vy+w*ty+z*tx-x*tz,vz+w*tz+x*ty-y*tx];};
const tilt=q=>Math.acos(Math.max(-1,Math.min(1,rotate(q,[0,1,0])[1])))*180/Math.PI;

function failedRun(message,start,task,completedObjects={}){
 const saved=completedObjects?.[task.id],objectState=clone(saved||{pose:{position:task.source,quaternion:task.scenario.sourceQuaternion||[0,0,0,1]}});
 const result={status:'failed',success:false,taskSuccess:false,message,elapsed:0,progress:0,moveIndex:0,collisions:0,drops:0,ruleEvidence:{grasped:false,liftComplete:false,rollComplete:false}};
 return {step(){return result;},pause(){return result;},resume(){return result;},dispose(){},get pose(){return clone(start);},get objectPose(){return clone(objectState.pose);},get objectState(){return clone(objectState);},get result(){return {...result};}};
}

/** Adds declared lesson constraints to the same rigid-body/contact simulation
 * used by HomeRun. A rule can invalidate a run, never fabricate a success. */
export function createProgressionRun(options){
 const task=getProgressionTask(options.task),design=clone(options.design),start=clone(options.startPose||{base:design.base,angles:design.joints.map(j=>j.angle),grip:'open'}),moves=options.moves||[];
 if(!task)throw Error('Choose a progression challenge.');
 let violation=null,paused=false,wasGrasped=false;
 const evidence={grasped:false,liftComplete:false,rollComplete:false,maxLateralDrift:0,maxPitch:0,maxHeldTilt:0,maxHeight:task.source[1]};
 const check=validateProgressionDesign(design,task,{phase:options.phase||'program'});
 if(!check.valid)violation=check.message;
 if(!violation&&design.tool!=='universal-gripper')violation='The arm has no gripper. Return to Design, attach the gripper, then test again.';
 if(start.grip==='closed')violation='Start with the gripper open, then close it around the object.';
 const parked={...design.base,...start.base};
 if(['x','y','z','yaw'].some(k=>Math.abs(parked[k]||0)>.01))violation='Start from the supplied base position marked on the floor.';
 for(const point of moves){const b={...design.base,...point.base};if(['x','y','z','yaw'].some(k=>Math.abs((b[k]||0)-(parked[k]||0))>.01)){violation='Keep the supplied base parked for the entire program. Move the arm joints to reach each position.';break;}}
 design.base={...parked,mobile:false};start.base={...parked,mobile:false};
 if(violation)return failedRun(violation,start,task,options.completedObjects);
 const run=createHomeRun({...options,design,startPose:start,task,handMesh:options.handMesh||gripperMesh(),colliders:options.colliders||PROGRESSION_WORLD_COLLIDERS,floorRegions:options.floorRegions||PROGRESSION_FLOOR_REGIONS,tasks:options.tasks||PROGRESSION_TASKS,completedObjects:options.completedObjects||{},moves:moves.map(p=>({...p,base:{...design.base,...p.base,mobile:false}}))});
 const fail=message=>{if(!violation)violation=message;};
 function monitor(){
  const result=run.result,state=run.objectPose,rule=task.rules;
  const fk=forwardKinematics(design,run.pose.angles,run.pose.base),approach=rotate(fk.handPose.quaternion,[0,1,0]);
  const pitch=Math.abs(Math.asin(Math.max(-1,Math.min(1,approach[1])))*180/Math.PI),angle=tilt(state.quaternion);
  if(result.grasped){
   if(!wasGrasped&&evidence.grasped)fail('Keep one continuous grasp until the object is on its destination. Reset and try again.');
   if(!evidence.grasped&&(Math.abs(state.position[1]-task.source[1])>1||Math.hypot(state.position[0]-task.source[0],state.position[2]-task.source[2])>2))fail('Grip the object on its starting support before moving it. Do not push or scoop it out of the pickup position.');
   evidence.grasped=true;evidence.maxHeight=Math.max(evidence.maxHeight,state.position[1]);evidence.maxPitch=Math.max(evidence.maxPitch,pitch);evidence.maxHeldTilt=Math.max(evidence.maxHeldTilt,angle);
   if(rule.kind!=='position'&&pitch>rule.maxPitchDegrees+EPS)fail(`Keep the gripper approach horizontal within ${rule.maxPitchDegrees}°. Add or adjust wrist pitch while moving the shoulder and elbow.`);
   if(rule.kind==='level-lift'){
    if(angle>rule.maxTiltDegrees+.4)fail(`Keep the flower pot upright within ${rule.maxTiltDegrees}° while carrying it.`);
    if(!evidence.liftComplete){
     const drift=Math.hypot(state.position[0]-task.source[0],state.position[2]-task.source[2]);evidence.maxLateralDrift=Math.max(evidence.maxLateralDrift,drift);
     if(drift>rule.lateralTolerance+.05)fail(`Lift straight up through the guide first. The pot moved ${drift.toFixed(1)} cm sideways; the limit is ${rule.lateralTolerance} cm.`);
     if(state.position[1]>=task.source[1]+rule.liftHeight-.5)evidence.liftComplete=true;
    }
   }
   if(rule.kind==='held-roll'){
    if(!wasGrasped&&angle<80)fail('Grip the bin while it is still on its side. Turn it upright while securely held.');
    if(state.position[1]>=task.source[1]+rule.liftHeight-.5)evidence.liftComplete=true;
    if(!evidence.liftComplete&&angle<78)fail('Lift the bin clear of its table before turning it.');
    if(evidence.liftComplete&&angle<=90-rule.requiredRollDegrees)evidence.rollComplete=true;
   }
  }
  if(wasGrasped&&!result.grasped&&rule.kind==='level-lift'&&!evidence.liftComplete)fail('Complete the 35 cm straight lift before releasing the pot.');
  if(wasGrasped&&!result.grasped&&rule.kind==='held-roll'&&(!evidence.liftComplete||!evidence.rollComplete))fail('Lift the bin and turn it upright while held before releasing it.');
  wasGrasped=result.grasped;
  if(result.status==='success'){
   if(!evidence.grasped)fail('Grip and carry the object to complete this challenge.');
   if(rule.kind==='level-lift'&&!evidence.liftComplete)fail('The pot must complete the straight lift through the guide.');
   if(rule.kind==='held-roll'&&(!evidence.liftComplete||!evidence.rollComplete))fail('The bin must be lifted and turned upright while held.');
  }
 }
 function result(){const raw=run.result;return{...raw,...(violation?{status:'failed',success:false,taskSuccess:false,pathValid:false,message:violation}:{}),ruleEvidence:{...evidence}};}
 return{
  step(dt=DT){if(violation||paused||!Number.isFinite(dt)||dt<=0)return result();let remaining=Math.min(dt,.25);while(remaining>EPS&&run.result.status==='running'&&!violation){const increment=Math.min(DT,remaining);run.step(increment);monitor();remaining-=increment;}return result();},
  pause(){paused=true;run.pause();return result();},resume(){paused=false;run.resume();return result();},dispose(){run.dispose();},
  get pose(){return run.pose;},get objectPose(){return run.objectPose;},get objectState(){return run.objectState;},get result(){return result();}
 };
}

/** A planning probe tries one explicit collision-tested sample path. Failure is
 * not a claim that every possible program for this geometry is impossible. */
export async function testProgressionDesign(design,task,{signal,onProgress=()=>{},phase='plan',yieldFrame=()=>new Promise(resolve=>setTimeout(resolve,0))}={}){
 const [{initHomePhysics},{makeReferenceProgram}]=await Promise.all([import('./engine.js'),import('./progression-reference.js')]);
 const cancelled=()=>signal?.aborted;
 if(cancelled())return{valid:false,cancelled:true,message:'Planning check cancelled.'};
 const selected=getProgressionTask(task),check=validateProgressionDesign(design,selected,{phase});
 if(!check.valid)return{...check,result:null,program:null};
 let program;
 try{program=makeReferenceProgram(selected,{design});}catch(error){return{valid:false,message:`The sample path is outside this arm’s reach or joint limits. Adjust the link lengths or base position. ${error.message}`,result:null,program:null};}
 await initHomePhysics();
 const run=createProgressionRun({...program,task:selected,phase});
 try{
  let ticks=0;
  while(run.result.status==='running'&&ticks<60000){
   if(cancelled())return{valid:false,cancelled:true,message:'Planning check cancelled.'};
   run.step(1/120);ticks++;
   if(ticks%240===0){onProgress(run.result);await yieldFrame();}
  }
  const result=run.result,valid=result.status==='success';
  return{valid,message:valid?'This arm completes the sample path with real grasp, release and collision checks.':result.message,result,program};
 }finally{run.dispose();}
}
