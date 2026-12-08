import {createHomeRun} from './engine.js?v=home-grip-audit-1';
import {gripperMesh,isGripper} from '../studio/gripper.js?v=home-grip-audit-1';
import {buildHand} from '../studio/hand-cad.js';
import {HOME_TASKS} from './world-data.js';
import {playbackSegments,openDoorState} from './task-sequence.js?v=home-grip-audit-1';

/** Re-test every saved segment with its own arm; retain the placed objects. */
export function createSequenceRun(project,{makeRun=createHomeRun}={}){
  const segments=playbackSegments(project),completed={door:openDoorState()};
  let index=0,current,status='running',transition=0,disposed=false,totalElapsed=0;
  const outcomes=[];
  const start=()=>{
    const segment=segments[index];
    current=makeRun({design:segment.design,handMesh:isGripper(segment.design)?gripperMesh():buildHand(segment.design.parts),task:HOME_TASKS.find(t=>t.id===segment.id),startPose:segment.startPose,moves:segment.moves,completedObjects:structuredClone(completed)});
  };
  start();
  return {
    get taskId(){return segments[index].id;},get design(){return segments[index].design;},get segmentIndex(){return index;},get transitioning(){return transition>0;},
    get completedObjects(){return structuredClone(completed);},get pose(){return current.pose;},get objectPose(){return current.objectPose;},get objectState(){return current.objectState;},
    get result(){const r=current.result,finished=['success','completed'].includes(status),failedTasks=outcomes.filter(o=>!o.success);return {...r,status,outcomes:structuredClone(outcomes),failedTasks:structuredClone(failedTasks),elapsed:totalElapsed,progress:finished?100:(index*100+(transition?100:r.progress))/3,message:transition>0?`${r.status==='success'?'Task passed.':'Attempt saved with feedback.'} Loading the next saved arm and its recorded start…`:status==='success'?'Package, pot and bin completed with their saved arm designs.':status==='completed'?`All three programs played. ${failedTasks.length} ${failedTasks.length===1?'task needs':'tasks need'} improvement; all designs and recordings are kept.`:r.message};},
    step(dt){
      if(disposed||status!=='running'||!Number.isFinite(dt)||dt<=0)return;
      totalElapsed+=dt;
      if(transition>0){transition=Math.max(0,transition-dt);if(!transition){current.dispose();index++;start();}return;}
      current.step(dt);
      if(['success','failed'].includes(current.result.status)){
        outcomes.push({id:segments[index].id,success:current.result.status==='success',message:current.result.message});
        completed[segments[index].id]=structuredClone(current.objectState||{pose:current.objectPose});
        if(index===segments.length-1)status=outcomes.every(o=>o.success)?'success':'completed';else transition=1.25;
      }
    },
    pause(){if(status==='running'){status='paused';current.pause();}},
    resume(){if(status==='paused'){status='running';if(!transition)current.resume();}},
    dispose(){if(!disposed){current.dispose();disposed=true;status='stopped';}}
  };
}
