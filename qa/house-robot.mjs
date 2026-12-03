import {makeRobot as originalRobot} from './hutong-fixture-design.mjs';
import {toolParts} from '../dist/home/tool-choices.js';
export const fixtureParts=toolParts('carrier');
export function makeRobot(parts=fixtureParts,options={}){
 const robot=originalRobot(parts,{a:110,b:90,...options}),originalPose=robot.pose;
 robot.design.joints.push({id:'tool-turn',name:'Tool turn',axis:'y',length:30,width:8,angle:0,min:-180,max:180});
 robot.pose=point=>{const [x,y,z,pitch=0,yaw=0,roll=0,reach=110,wrist=0]=point;
  // The last thirty-centimetre link is horizontal for the door and shares the
  // original pitch for other jobs. Existing hook/fork contact positions stay exact.
  const p=pitch*Math.PI/180,a=(yaw+wrist)*Math.PI/180;
  const pose=originalPose([x+30*Math.sin(a)*Math.cos(p),y-30*Math.sin(p),z+30*Math.cos(a)*Math.cos(p),pitch,yaw,roll,reach]);
  pose.angles.push(wrist);return pose;
 };return robot;
}
