import * as THREE from '../vendor/three.module.js';
import {HOME_START,HOME_TASKS,HOME_COLLIDERS} from './world-data.js';
import {GRIPPER_TYPE} from '../studio/gripper.js?v=home-grip-audit-1';

export const DESIGN_TASK_IDS=Object.freeze(['parcel','plant','bin']);
export const PLAN_REACH_DISTANCE=130;
const copy=value=>structuredClone(value);
const safeIndex=value=>Number.isInteger(value)&&value>=0&&value<3?value:0;
export const planTaskIndexToTaskId=index=>DESIGN_TASK_IDS[safeIndex(index)];

/** A supplied chassis and a single home start. Planning never relocates this base. */
export function standardBase(){return {...HOME_START,driveType:'omni',mobile:true,profile:'standard',supportId:'floor'};}

/** Reference arm for internal examples. Student projects always start empty. */
export function starterArm(){
 return [[70,60,14],[55,-45,12],[25,-15,10]].map(([length,angle,width],i)=>({
  id:`plan-link-${i+1}`,name:`Link ${i+1}`,axis:'x',length,angle,width,min:-180,max:180
 }));
}

export function normalizeDesignPlan(raw){
 return {
  task:safeIndex(raw?.task),view:raw?.view==='top'?'top':'side',pose:raw?.pose==='place'?'place':'pickup',
  reviewed:[0,1,2].map(i=>raw?.reviewed?.[i]===true),initialized:raw?.initialized===true
 };
}

/** Initialize a genuinely untouched new robot once; never replace a saved design. */
export function prepareDesignPlan(project){
 if(!project||typeof project!=='object'||!project.design)throw new Error('Open a robot project before planning.');
 const prior=normalizeDesignPlan(project.designPlan),d=project.design;
 const untouched=!prior.initialized&&!project.baseChosen&&!project.basePlaced&&
  d.tool===GRIPPER_TYPE&&Array.isArray(d.joints)&&d.joints.length===0&&Array.isArray(d.parts)&&d.parts.length===0&&
  !Object.values(project.programs||{}).some(moves=>Array.isArray(moves)&&moves.length)&&!Object.keys(project.results||{}).length;
 if(untouched){d.base=standardBase();project.baseChosen=true;project.basePlaced=true;}
 project.designPlan={...prior,initialized:true};
 return project.designPlan;
}

/** Viewing another task does not alter geometry, starting pose, programs or results. */
export function selectDesignTask(project,index){
 if(!Number.isInteger(index)||index<0||index>=DESIGN_TASK_IDS.length)throw new Error('Choose the bin, pot or package.');
 const p=prepareDesignPlan(project);p.task=index;p.pose='pickup';return p;
}
export function markTaskReviewed(project,index=project.designPlan?.task??0){
 if(!Number.isInteger(index)||index<0||index>=DESIGN_TASK_IDS.length)throw new Error('Choose the bin, pot or package.');
 const p=prepareDesignPlan(project);p.reviewed[index]=true;return p;
}

/** A representative stopping position in task-local coordinates, not a route or
 * success claim. Furniture dimensions/height come unchanged from the real scene. */
export function previewForTask(index=0,pose='pickup'){
 const taskId=planTaskIndexToTaskId(index),taskIndex=HOME_TASKS.findIndex(t=>t.id===taskId),t=HOME_TASKS[taskIndex],placing=pose==='place';
 const worldPoint=copy(placing?t.target:t.source),yaw=taskId==='parcel'?0:90;
 const r=yaw*Math.PI/180,exampleBase={...standardBase(),x:worldPoint[0]+Math.sin(r)*PLAN_REACH_DISTANCE,z:worldPoint[2]+Math.cos(r)*PLAN_REACH_DISTANCE,yaw};
 const inverse=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),-r);
 const localPoint=world=>new THREE.Vector3(...world).sub(new THREE.Vector3(exampleBase.x,0,exampleBase.z)).applyQuaternion(inverse).toArray().map(v=>Math.abs(v)<1e-8?0:v);
 const localQuaternion=q=>inverse.clone().multiply(new THREE.Quaternion(...(q||[0,0,0,1]))).toArray();
 const worldQuaternion=placing?(taskId==='parcel'?t.scenario.sourceQuaternion:[0,0,0,1]):t.scenario.sourceQuaternion;
 const prefix=taskId==='plant'?(placing?'flower shelf':'flower source'):taskId==='parcel'?(placing?'parcel shelf':'doorstep mat'):null;
 const transform=c=>({...copy(c),center:localPoint(c.center),quaternion:localQuaternion(c.quaternion)});
 const supports=prefix?HOME_COLLIDERS.filter(c=>c.name.startsWith(prefix)).map(transform):[];
 const wall=placing&&taskId!=='bin'?HOME_COLLIDERS.find(c=>c.name===(taskId==='plant'?'window wall below':'bathroom wall')):null;
 const surfaceHeight=placing?t.scenario.targetSurfaceY:t.scenario.sourceSurfaceY;
 const title={bin:placing?'Stand the bin upright':'Pick up the fallen bin',plant:placing?'Place the pot on the shelf':'Lift the pot from the table',parcel:placing?'Place the package on the shelf':'Pick up the doorstep package'}[taskId];
 return {taskId,taskIndex,pose:placing?'place':'pickup',point:localPoint(worldPoint),quaternion:localQuaternion(worldQuaternion),
  worldPoint,exampleBase,surfaceHeight,objectDimensions:copy(t.scenario.objectDimensions),supports,wall:wall?transform(wall):null,
  label:title,note:'Example stopping position · move the base when programming',distance:PLAN_REACH_DISTANCE,
  targetSize:copy(t.scenario.targetSize),objectShape:t.scenario.objectShape,bodyGeometry:copy(t.scenario.bodyGeometry)};
}
