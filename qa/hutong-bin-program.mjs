// Internal QA recipe. Students still design their own fixed tool and program.
// The contact points become genuine, ordinary recorded joint/base poses: no object pose,
// engagement flag, collision flag or success state is written by this helper.
import {Quaternion,Vector3} from '../dist/vendor/three.module.js';
import {forwardKinematics} from '../dist/studio/robot.js';
import {HOME_TASKS} from '../dist/home/world-data.js';
const box=(id,position,size)=>({id,type:'box',operation:'add',position,size,rotation:[0,0,0]});
export const binHookParts=[
  box('bin-bridge',[25,51,5],[28,8,4]),
  box('bin-post',[35,60,5],[8,18,3]),
  box('bin-toe',[35,65,10],[8,3,14]),
];
/** robot.pose accepts [tipX,tipY,tipZ,pitch,yaw,roll,reach] in world units/degrees.
 * Start near the bin, slide the fixed side hook through its open mouth, support
 * its upper wall, then turn the wrist to stand it up and clear the tool. */
export function makeBinProgram(robot,{subdivisions=1,reach=100}={}){
  const task=HOME_TASKS.find(t=>t.id==='bin'),anchor=new Vector3(35,65,17),yaw=90;
  const poseFor=([x,y,z,pitch=0])=>{
    const reference=robot.pose([0,70,0,pitch,yaw,0,reach]);
    const rotation=new Quaternion().fromArray(forwardKinematics(robot.design,reference.angles,reference.base).handPose.quaternion);
    const point=new Vector3(task.source[0]+x,y,task.source[2]+z).sub(anchor.clone().applyQuaternion(rotation));
    return robot.pose([...point.toArray(),pitch,yaw,0,reach]);
  };
  const initial=[45,26,0,0],points=[[12,26,0,0],[6,26,0,0],[6,55,0,0],[6,55,0,-35],[6,55,0,-70],[6,55,0,-105],[6,55,0,-135],[6,25,0,-135],[26,25,0,-135],[26,45,0,-135]];
  const labels=['Enter the bin opening','Support the upper wall','Lift the bin','Turn the bin a little','Continue turning','Bring the bin upright','Finish turning','Set the bin on the floor','Slide the hook clear','Raise the released hook'];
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

/** Complete first mission from the shared entrance start, including navigation.
 * The raised tool clears the parcel shelf while turning, then approaches the
 * empty bin from the open lane. No initial pose is teleported during playback. */
export function makeBinMission(robot,options={}){
  const local=makeBinProgram(robot,options),reach=options.reach??100;
  const pose=robot.pose;
  const start=pose([0,130,460,0,0,0,110]);
  const ahead=pose([0,130,320,0,0,0,110]);
  const turn={...ahead,base:{...ahead.base,yaw:90}};
  const approach=pose([-10,130,335,0,90,0,110]);
  const prefix=[ahead,turn,approach].map((p,i)=>({id:`bin-travel-${i}`,name:['Travel along the lane','Turn toward the bin','Move beside the bin'][i],...p,duration:4}));
  const from=forwardKinematics(robot.design,approach.angles,approach.base).handPose.position;
  const to=forwardKinematics(robot.design,local.start.angles,local.start.base).handPose.position;
  for(let k=1;k<=1;k++){
    const f=k,position=from.map((v,i)=>v+(to[i]-v)*f);
    prefix.push({id:`bin-approach-${k}`,name:'Lower beside the bin',...pose([...position,0,90,0,110+(reach-110)*f]),duration:4});
  }
  // Store the actual classroom commands, rather than sub-millimetre IK output.
  // Contact tasks must pass at the precision students can enter in the editor.
  const moves=[...prefix,...local.moves];
  for(const move of moves){
    move.base.x=Math.round(move.base.x);move.base.z=Math.round(move.base.z);
    move.base.yaw=Math.round(move.base.yaw*10)/10;
    move.angles=move.angles.map(angle=>Math.round(angle*10)/10);
  }
  return {start,moves,contactAnchors:local.contactAnchors};
}
