// Internal QA recipe. Students still design their own fixed tool and program.
// The contact points become genuine, ordinary recorded joint/base poses: no object pose,
// engagement flag, collision flag or success state is written by this helper.
import {Quaternion,Vector3} from '../dist/vendor/three.module.js';
import {forwardKinematics} from '../dist/studio/robot.js';
import {HOME_TASKS} from '../dist/home/world-data.js';
/** robot.pose accepts [tipX,tipY,tipZ,pitch,yaw,roll,reach] in world units/degrees.
 * Start near the bin, slide the fixed fork through its open mouth, support
 * its upper wall, then turn the wrist to stand it up and clear the tool. */
export function makeBinProgram(robot,{subdivisions=1,reach=100,anchorPoint=[0,60,3]}={}){
  const task=HOME_TASKS.find(t=>t.id==='bin'),anchor=new Vector3(...anchorPoint),yaw=90;
  const poseFor=([x,y,z,pitch=0])=>{
    const reference=robot.pose([0,70,0,pitch,yaw,0,reach]);
    const rotation=new Quaternion().fromArray(forwardKinematics(robot.design,reference.angles,reference.base).handPose.quaternion);
    const point=new Vector3(task.source[0]+x,y,task.source[2]+z).sub(anchor.clone().applyQuaternion(rotation));
    return robot.pose([...point.toArray(),pitch,yaw,0,reach]);
  };
  const initial=[45,26,0,0],points=[[12,26,0,0],[6,26,0,0],[6,55,0,0],[6,55,0,-35],[6,55,0,-70],[6,55,0,-105],[6,55,0,-135],[6,25,0,-135],[26,25,0,-135],[26,45,0,-135]];
  const labels=['Enter the bin opening','Support the upper wall','Lift the bin','Turn the bin a little','Continue turning','Bring the bin upright','Finish turning','Set the bin on the floor','Slide the tool clear','Raise the released tool'];
  const start=poseFor(initial),moves=[];let previous=initial;
  for(let s=0;s<points.length;s++){
    const next=points[s];
    for(let k=1;k<=subdivisions;k++){
      const point=previous.map((v,i)=>v+(next[i]-v)*k/subdivisions);
      moves.push({id:`bin-${s}-${k}`,name:labels[s],...poseFor(point),duration:4/subdivisions});
    }
    previous=next;
  }
  return {start,moves,contactAnchors:[initial,...points]};
}

