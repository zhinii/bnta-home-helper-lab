import {TASK_IDS, designSignature, recordMilestone, programCompatible, programSignature} from './project.js';

export {recordMilestone};

/** Only a current physical result can count as a task pass. Navigation itself
 * never requires a pass: a failed experiment must lead back to revision. */
export function hasCurrentPass(project, taskId) {
  const result=project.results?.[taskId];
  return result?.success===true&&result?.verified===true&&result.signature===designSignature(project.design)&&programCompatible(project,taskId)&&(!result.programSignature||result.programSignature===programSignature(project,taskId));
}
export function availableProgramTasks(){return [0,1,2];}
export function enterTaskProgramming(project,{review=project.review===true}={}){
  project.review=review;project.selectedTask=project.stage;project.mode='program';return project;
}
/** Preserve successful evidence when available, then carry the same design
 * forward. Only a completed cumulative run may set mode=complete in the app. */
export function advanceAfterTask(project){
  const index=project.selectedTask,taskId=TASK_IDS[index];
  if(!taskId)throw Error('Choose a task before continuing.');
  if(hasCurrentPass(project,taskId)&&project.programs[taskId]?.length)recordMilestone(project,taskId);
  if(index<2){project.stage=index+1;project.selectedTask=index+1;project.mode='plan';project.review=false;}
  else {project.stage=2;project.selectedTask=2;project.mode='program';project.review=true;}
  return project;
}
