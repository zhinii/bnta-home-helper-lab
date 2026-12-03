import {Quaternion,Vector3} from '../dist/vendor/three.module.js';
import {forwardKinematics} from '../dist/studio/robot.js';
import {makeRobot,fixtureParts} from './house-robot.mjs';
import {makeBinProgram} from './generic-bin-program.mjs';
export {makeRobot,fixtureParts};
export function housePrograms(robot,{doorSweep=55}={}){
 const bin=makeBinProgram(robot,{reach:110,anchorPoint:[0,60,3]});bin.moves.unshift({id:'lower-to-bin',name:'Approach the bin',...bin.start,duration:4});bin.start=robot.pose([-10,130,335,0,90,0,110]);
 // Translate the reference route to the generic tool’s contact centre and
 // retain the doorway travel lane. Every point uses ordinary joint/base commands.
 const convert=(pts,prefix)=>pts.map((p,i)=>{
  let pose=robot.pose(p);
  if((prefix==='flowers'&&i>=5)||(prefix==='parcel'&&i>=6&&!(i>=18&&i<=20))){
   const fk=forwardKinematics(robot.design,pose.angles,pose.base);
   const forkCenter=(robot.design.parts.find(p=>p.id==='left-tine')?.position[0]??-10.5)+10.5;
   const offset=new Vector3(-35-forkCenter,0,-2).applyQuaternion(new Quaternion(...fk.handPose.quaternion));
   pose=robot.pose(p.map((v,j)=>j<3?v+offset.getComponent(j):v));
  }
  return {id:prefix+i,name:`Point ${i+1}`,...pose,duration:4};
 });
 const plant=convert([
 [-48,103,335,-135,90,0,100],[2,130,335,0,90,0,50],
 [-60,130,180,0,90,0,70],[-60,130,-165,0,90,0,70],[-250,130,-165,0,90,0,100],
 [-240,53,-165,0,90],[-302,53,-165,0,90],[-302,80,-165,0,90],
 [-270,80,-165,0,90],[-270,130,-165,0,90,0,70],[-424,130,-335,0,90,0,85],
 [-424,88,-335,0,90,0,85],[-424,88,-335,0,90,0,85],[-350,88,-335,0,90,0,85],[-350,130,-335,0,90,0,85]
 ],'flowers');
 // Recorded push and withdrawal points physically open the hinged door.
 const doorPoints=[[-200,130,-335,0,90,0,70],[-60,130,-165,0,90,0,70],[0,130,100,0,0,0,70],[0,130,300,0,180,0,70],[90,130,300,0,180,0,160],[90,130,329,0,180,0,160]];
 for(let i=1;i<=Math.ceil(doorSweep/5);i++){const deg=Math.min(i*5,doorSweep),a=deg*Math.PI/180;doorPoints.push([45+45*Math.cos(a)+68*Math.sin(a),130,400+45*Math.sin(a)-68*Math.cos(a),0,180,0,160,-deg]);}
 const lastDoor=doorPoints.at(-1);doorPoints.push([lastDoor[0],130,lastDoor[2]+50,0,180,0,160,-doorSweep],[lastDoor[0],130,lastDoor[2]+120,0,180,0,160,-doorSweep]);
 const door=convert(doorPoints,'door');
 const parcel=convert([
 [110,130,470,0,180,0,70],[110,130,570,0,180,0,70],[110,130,615,0,180,0,70],[315,130,615,0,180,0,70],[315,130,495,0,0,0,70],[270,130,495,0,0,0,70],
 [270,130,540,0,0,0,85],[270,100,540,0,0,0,85],[270,70,540,0,0,0,85],[270,40,540,0,0,0,85],[270,19.5,540,0,0,0,85],[270,19.5,495,0,0,0,110],[270,30,495,0,0,0,110],[270,60,495,0,0,0,110],[270,130,495,0,0,0,70],
 [270,130,530,0,0,0,55],[350,130,500,0,0,0,70],[350,130,520,0,0,0,70],[115,130,520,0,0,0,70],[115,130,400,0,0,0,70],[115,130,230,0,0,0,70],
 [215,130,330,0,-90,0,70],[310,130,215,0,-90,0,85],[310,88,215,0,-90,0,85],[310,88,215,0,-90,0,85],[230,88,215,0,-90,0,85],[230,130,215,0,-90,0,85]
 ],'parcel');
 parcel[21].duration=8;
 const programs={bin:bin.moves,plant,door,parcel};for(const list of Object.values(programs))for(const m of list){m.base.x=Math.round(m.base.x);m.base.z=Math.round(m.base.z);m.angles=m.angles.map(v=>Math.round(v*10)/10);}
 return {start:bin.start,programs};
}
