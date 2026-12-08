import {gripState} from '../studio/gripper.js?v=home-grip-audit-1';
import {selectedTaskIndices} from './lesson.js';
import {HOME_TASKS} from './world-data.js';

export function samePose(a,b) {
  const turn=((a.base.yaw-b.base.yaw+180)%360+360)%360-180;
  return gripState(a)===gripState(b)&&Math.hypot(a.base.x-b.base.x,a.base.z-b.base.z)<.01 &&
    Math.abs(turn)<.01 && a.angles.length===b.angles.length &&
    a.angles.every((v,i)=>Math.abs(v-b.angles[i])<.01);
}

// Finish an unchanged edit without invalidating a verified task or its name.
export function updateRecordedPose(move,pose,name) {
  if(samePose(move,pose))return false;
  move.base={...pose.base};move.angles=[...pose.angles];move.name=name;if(pose.grip!==undefined)move.grip=gripState(pose);
  return true;
}

// Earlier programs remain reviewable. The first unfinished task is the only
// new task available, so the student designs and programs one task at a time.
export function reachableTasks(project) {
  const available=[];
  for(const index of selectedTaskIndices(project)) {
    available.push(index);
    const result=project.results[HOME_TASKS[index].id];
    if(!result?.success&&!result?.attempted)break;
  }
  return available;
}

// Only a completed physical test replaces evidence from an earlier run.
// Cancelling, pausing or exporting a running test cannot invalidate that evidence.
export function finishTaskTest(project,status,record) {
  if(!['success','failed'].includes(status))return false;
  const order=selectedTaskIndices(project);
  for(const i of order.slice(Math.max(0,order.indexOf(project.activeTask))))delete project.results[HOME_TASKS[i].id];
  if(record)project.results[HOME_TASKS[project.activeTask].id]={...record,attempted:true,success:status==='success'};
  return true;
}

// One deliberate press advances one stage, including browsers that dispatch
// a second click after the next stage has replaced the current controls.
export function createNavigationGate(now = () => performance.now(), delay = 450) {
  let last = -Infinity;
  return event => {
    const time = now();
    if (event?.detail > 1 || time - last < delay) return false;
    last = time;
    return true;
  };
}

export function programSelection(index, count) {
  const selectedMove = Math.max(0, Math.min(Number.isInteger(index) ? index : 0, count - 1));
  return {selectedMove, page: Math.floor(selectedMove / 6)};
}

export function recordedPose(moves, index, fallback) {
  const pose = moves[index] || fallback;
  return {base:{...pose.base}, angles:[...pose.angles],...(pose.grip!==undefined?{grip:gripState(pose)}:{})};
}

export function saveDiscoveryIdea(project, id, note) {
  const added = !project.discovery.found.includes(id);
  project.discovery.notes[id] = note;
  if (added) {
    project.discovery.found.push(id);
    project.discovery.reviewed = false;
    project.results = {};
    project.activeTask = selectedTaskIndices(project)[0] ?? 0;
  }
  // Rewording an observation does not change robot geometry or task order.
  return added;
}

/** Insert a pause at the selected recorded pose, never at the current preview. */
export function insertWaitAfter(points,index){
 if(!Number.isInteger(index)||index<0||index>=points.length)throw new RangeError('Select a recorded position first.');
 const pose=recordedPose(points,index);
 const wait={...points[index],id:globalThis.crypto.randomUUID(),name:'Wait',base:pose.base,angles:pose.angles,duration:5};
 points.splice(index+1,0,wait);
 return index+1;
}
