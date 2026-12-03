import {DOOR,frontDoorPose} from './world-data.js';

export const isExploring=stage=>stage==='intro'||stage==='explore';
// Retained for reading old scene utilities. The lesson always uses frontDoorPose.
export function explorationDoorPose(angle){
 const a=angle*Math.PI/180;
 return {position:[DOOR.hinge[0]+DOOR.width/2*Math.cos(a),DOOR.hinge[1],DOOR.hinge[2]-DOOR.width/2*Math.sin(a)],quaternion:[0,Math.sin(a/2),0,Math.cos(a/2)]};
}

/** The front door is fixed scenery, never a recorded action or saved result. */
export function createExplorationDoor({object,onChange=()=>{}}){
 const apply=()=>{const p=frontDoorPose();object.position.fromArray(p.position);object.quaternion.fromArray(p.quaternion);object.updateMatrixWorld(true);};
 apply();
 return {
  sync(){apply();onChange();},
  reset(){apply();onChange();},
  toggle(){apply();return false;},
  step(){},
  get enabled(){return false;},get angle(){return DOOR.openAngle;},get moving(){return false;},
  get label(){return 'Front door stays open';}
 };
}
