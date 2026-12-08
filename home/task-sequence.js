import {HOME_TASKS,DOOR} from './world-data.js';
import {makeMove,designFingerprint,programFingerprint} from './project.js?v=home-grip-audit-1';
import {samePose} from './workflow.js?v=home-grip-audit-1';

export const TASK_ORDER=Object.freeze(['parcel','plant','bin']);
export const TASK_LABELS=Object.freeze({parcel:'Package',plant:'Pot',bin:'Bin'});
const copy=v=>structuredClone(v);
export const taskIndex=id=>HOME_TASKS.findIndex(t=>t.id===id);
export const activeId=p=>HOME_TASKS[p.activeTask].id;
export const designPose=d=>({base:copy(d.base),angles:d.joints.map(j=>j.angle),grip:'open'});
export function rememberDesign(p){p.taskDesigns[activeId(p)]=copy(p.design);}
export function taskStart(p,id=activeId(p)){return copy(p.taskStarts[id]||designPose(p.taskDesigns[id]||p.design));}
export function invalidateTask(p,id=activeId(p)){
  const from=TASK_ORDER.indexOf(id);
  for(const key of TASK_ORDER.slice(Math.max(0,from)))delete p.results[key];
  p.playbackVerified=false;
}
export function archiveCurrentProgram(p,oldDesign){
  const id=activeId(p),list=p.programs[id];
  if(list.length){
    const attempts=p.archives[id]||=[];
    if(attempts.length>=50)throw Error('This task has 50 saved attempts. Save your project and remove an old attempt before changing its arm.');
    attempts.push({design:copy(oldDesign),startPose:taskStart(p,id),moves:copy(list)});
    p.programs[id]=[];
  }
  delete p.taskStarts[id];invalidateTask(p,id);rememberDesign(p);
}
export function canOpenTask(p,id){
  return TASK_ORDER.includes(id)&&TASK_ORDER.slice(0,TASK_ORDER.indexOf(id)).every(key=>(p.results[key]?.success||p.results[key]?.attempted));
}
export function restoreAttempt(p,index){
  const id=activeId(p),attempts=p.archives[id]||[],attempt=attempts[index];
  if(!attempt)throw Error('Choose a saved attempt.');
  attempts.splice(index,1);
  if(p.programs[id].length)attempts.push({design:copy(p.design),startPose:taskStart(p,id),moves:copy(p.programs[id])});
  p.design=copy(attempt.design);p.taskDesigns[id]=copy(attempt.design);
  p.taskStarts[id]=copy(attempt.startPose);p.programs[id]=copy(attempt.moves);
  invalidateTask(p,id);p.draft=null;p.stage='program';
}
export function openTask(p,id){
  if(!TASK_ORDER.includes(id)||!canOpenTask(p,id))throw Error('Test the previous task first. It does not have to pass.');
  rememberDesign(p);
  const previous=TASK_ORDER[TASK_ORDER.indexOf(id)-1];
  p.design=copy(p.taskDesigns[id]||p.taskDesigns[previous]||p.design);
  p.activeTask=taskIndex(id);p.taskDesigns[id]=copy(p.design);
  p.designPlan={...p.designPlan,task:TASK_ORDER.indexOf(id),pose:'pickup'};
  p.stage='explore';p.draft=null;
  return p.design;
}
export function prepareRecording(p){
  rememberDesign(p);const id=activeId(p);
  p.taskStarts[id]||=designPose(p.design);
  p.stage='program';return taskStart(p,id);
}
export function moveLabel(from,to){
  return [Math.hypot(to.base.x-from.base.x,to.base.z-from.base.z)>.01?'Travel':'',Math.abs(to.base.yaw-from.base.yaw)>.01?'Turn':'',to.angles.some((v,i)=>Math.abs(v-from.angles[i])>.01)?'Arm':'',from.grip!==to.grip?(to.grip==='closed'?'Close gripper':'Open gripper'):''].filter(Boolean).join(' + ')||'Hold';
}
/** Only robot controls call this; camera, playback and list previews never record. */
export function recordMovement(p,from,to){
  if(p.stage!=='program')return null;
  if(samePose(from,to))return null;
  const id=activeId(p),list=p.programs[id];
  if(list.length>=2000)throw Error('Recording limit reached (2,000 movements). Delete positions before recording more.');
  const last=list.at(-1)||taskStart(p,id);
  if(!samePose(from,last))throw Error('Continue recording from the last saved position.');
  const move=createRecordedMovement(from,to);
  list.push(move);invalidateTask(p,id);return move;
}
export function createRecordedMovement(from,to){
 const move=makeMove(to,moveLabel(from,to));
 const turn=Math.abs(((to.base.yaw-from.base.yaw+180)%360+360)%360-180);
 move.duration=Math.max(from.grip!==to.grip?0.45:0.08,Math.hypot(to.base.x-from.base.x,to.base.z-from.base.z)/80,turn/35,...to.angles.map((a,i)=>Math.abs(a-from.angles[i])/35));
 return move;
}
export function openDoorState(){
  const a=DOOR.openAngle*Math.PI/180;
  return {pose:{position:[DOOR.hinge[0]+DOOR.width/2*Math.cos(a),DOOR.hinge[1],DOOR.hinge[2]-DOOR.width/2*Math.sin(a)],quaternion:[0,Math.sin(a/2),0,Math.cos(a/2)]}};
}
export function completedBefore(p,id=activeId(p),records=p.results){
  const states={door:openDoorState()};
  for(const key of TASK_ORDER.slice(0,TASK_ORDER.indexOf(id)))if(records[key]?.success||records[key]?.attempted)states[key]=copy(records[key].objectState||{pose:records[key].objectPose});
  return states;
}
export function makeResult(p,run){
  return {attempted:true,success:run.result.status==='success',message:run.result.message||'',moveIndex:run.result.moveIndex??0,fingerprint:designFingerprint(p.design),movesFingerprint:programFingerprint(p.programs[activeId(p)]),startPose:taskStart(p),endPose:copy(run.pose),objectPose:copy(run.objectPose),objectState:copy(run.objectState||{pose:run.objectPose})};
}
/** Build an immutable replay plan. Each segment owns its saved arm and start. */
export function playbackSegments(p){
  return TASK_ORDER.map(id=>{
    const design=p.taskDesigns[id],moves=p.programs[id],result=p.results[id];
    if(!design||!moves?.length||!(result?.success||result?.attempted)||result.fingerprint!==designFingerprint(design)||result.movesFingerprint!==programFingerprint(moves))throw Error(`Test the ${TASK_LABELS[id].toLowerCase()} program first. It does not have to pass.`);
    return {id,design:copy(design),startPose:taskStart(p,id),moves:copy(moves)};
  });
}
