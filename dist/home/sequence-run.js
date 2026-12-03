import {createHomeRun} from './engine.js';
import {gripperMesh,isGripper} from '../studio/gripper.js';
import {buildHand} from '../studio/hand-cad.js';
import {HOME_TASKS} from './world-data.js';
import {playbackSegments,openDoorState} from './task-sequence.js';

/** Re-test every saved segment with its own arm; retain the placed objects. */
export function createSequenceRun(project,{makeRun=createHomeRun}={}){
  const segments=playbackSegments(project),completed={door:openDoorState()};
  let index=0,current,status='running',transition=0,disposed=false,totalElapsed=0;
  const start=()=>{
    const segment=segments[index];
    current=makeRun({design:segment.design,handMesh:isGripper(segment.design)?gripperMesh():buildHand(segment.design.parts),task:HOME_TASKS.find(t=>t.id===segment.id),startPose:segment.startPose,moves:segment.moves,completedObjects:structuredClone(completed)});
  };
  start();
  return {
    get taskId(){return segments[index].id;},get design(){return segments[index].design;},get segmentIndex(){return index;},get transitioning(){return transition>0;},
    get completedObjects(){return structuredClone(completed);},get pose(){return current.pose;},get objectPose(){return current.objectPose;},get objectState(){return current.objectState;},
    get result(){const r=current.result;return {...r,status,elapsed:totalElapsed,progress:status==='success'?100:(index*100+r.progress)/3,message:transition>0?'Task complete. Loading the next saved arm and its recorded start…':status==='success'?'Package, pot and bin completed with their saved arm designs.':r.message};},
    step(dt){
      if(disposed||status!=='running'||!Number.isFinite(dt)||dt<=0)return;
      totalElapsed+=dt;
      if(transition>0){transition=Math.max(0,transition-dt);if(!transition){current.dispose();index++;start();}return;}
      current.step(dt);
      if(current.result.status==='failed'){status='failed';return;}
      if(current.result.status==='success'){
        completed[segments[index].id]=structuredClone(current.objectState||{pose:current.objectPose});
        if(index===segments.length-1)status='success';else transition=1.25;
      }
    },
    pause(){if(status==='running'){status='paused';current.pause();}},
    resume(){if(status==='paused'){status='running';if(!transition)current.resume();}},
    dispose(){if(!disposed){current.dispose();disposed=true;status='stopped';}}
  };
}
