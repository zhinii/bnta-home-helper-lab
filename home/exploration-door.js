import {DOOR} from './world-data.js';
import {canWalkAt} from './walk-camera.js';

export const isExploring=stage=>stage==='intro'||stage==='explore';
export function explorationDoorPose(angle){
 const a=angle*Math.PI/180;
 return {position:[DOOR.hinge[0]+DOOR.width/2*Math.cos(a),DOOR.hinge[1],DOOR.hinge[2]-DOOR.width/2*Math.sin(a)],quaternion:[0,Math.sin(a/2),0,Math.cos(a/2)]};
}
// Temporary walking access. Never reads or writes robot programs/results.
export function createExplorationDoor({object,fixedOpen=false,getViewer=()=>null,onChange=()=>{},onBlocked=()=>{}}){
 if(fixedOpen){const apply=()=>{const p=explorationDoorPose(DOOR.openAngle);object.position.fromArray(p.position);object.quaternion.fromArray(p.quaternion);object.updateMatrixWorld(true);};apply();return {sync:apply,reset:apply,toggle:()=>false,step:()=>{},enabled:false,angle:DOOR.openAngle,moving:false,label:'Door stays open'};}
 let enabled=false,angle=0,target=0;
 const apply=()=>{if(!enabled)return;const p=explorationDoorPose(angle);object.position.fromArray(p.position);object.quaternion.fromArray(p.quaternion);object.updateMatrixWorld(true);};
 const clear=(from,to)=>{
  const viewer=getViewer();if(!viewer)return true;
  const steps=Math.max(1,Math.ceil(Math.abs(to-from)/2));
  for(let i=1;i<=steps;i++){const p=explorationDoorPose(from+(to-from)*i/steps);if(!canWalkAt(viewer.x,viewer.z,[{center:p.position,quaternion:p.quaternion,size:[DOOR.width,DOOR.height,DOOR.thickness]}]))return false;}
  return true;
 };
 const blocked=()=>{target=angle;onBlocked('Step back from the door so it can swing.');onChange();};
 return {
  sync(stage){enabled=isExploring(stage);if(!enabled)angle=target=0;apply();onChange();},
  reset(){angle=target=0;apply();onChange();},
  toggle(){if(!enabled||angle!==target)return false;const next=angle<-80?0:DOOR.openAngle;if(!clear(angle,next)){blocked();return false;}target=next;onChange();return true;},
  step(dt){if(!enabled||angle===target||!Number.isFinite(dt)||dt<=0)return;const distance=Math.min(190*Math.min(dt,.1),Math.abs(target-angle)),next=angle+Math.sign(target-angle)*distance;if(!clear(angle,next)){blocked();return;}angle=next;apply();onChange();},
  get enabled(){return enabled;},get angle(){return angle;},get moving(){return angle!==target;},
  get label(){return angle!==target?(target<angle?'Opening…':'Closing…'):angle<-80?'Close front door':'Open front door';}
 };
}
