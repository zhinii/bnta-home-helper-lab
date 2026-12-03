import {makeRobot} from './house-robot.mjs';
import {GRIPPER_TYPE} from '../dist/studio/gripper.js';
export function gripperExample(options={}){
 const robot=makeRobot([],{a:110,b:90,...options});robot.design.tool=GRIPPER_TYPE;
 const point=(v,grip='open',name='Move')=>({...robot.pose(v),grip,name,id:crypto.randomUUID(),duration:3});
 const start=point([-10,130,300,0,90,0,110]);
 const bin=[point([-75,80,300,0,90]),point([-75,15,300,0,90]),point([-75,15,300,0,90],'closed','Close gripper'),point([-75,80,300,0,90],'closed','Lift')];
 for(let d=10;d<=90;d+=10){const a=-d*Math.PI/180;bin.push(point([-110+35*Math.cos(a),80-35*Math.sin(a),300,-d,90],'closed','Turn upright'));}
 bin.push(point([-110,55,300,-90,90],'closed','Lower'),point([-110,55,300,-90,90],'open','Open gripper'),point([-110,120,300,-90,90],'open','Move clear'),point([-110,130,300,0,90]));
 const plant=[...[
 [-110,130,100,0,90],[-110,130,-130,0,90],[-310,130,-130,0,90],[-310,61,-130,0,90]
 ].map(v=>point(v)),point([-310,61,-130,0,90],'closed','Close gripper'),...[
 [-310,130,-130,0,90],[-310,130,-300,0,90],[-439,130,-300,0,90],[-439,96,-300,0,90]
 ].map(v=>point(v,'closed')),point([-439,96,-300,0,90],'open','Open gripper'),point([-360,96,-300,0,90]),point([-360,130,-300,0,90])];
 const door=[...[
 [-110,130,-130,0,90],[-110,130,100,0,90],[-110,130,250,0,90],[0,130,280,0,180,0,70],[100,130,330,0,180,0,160]
 ].map(v=>point(v)),point([100,130,330,0,180,0,160],'closed','Close to push'),point([75,130,348,0,180,0,160],'closed','Touch door')];
 for(let d=5;d<=65;d+=5){const a=d*Math.PI/180;door.push(point([45+30*Math.cos(a)+52*Math.sin(a),130,400+30*Math.sin(a)-52*Math.cos(a),0,180,0,160,-d],'closed','Push door'));}
 const a=65*Math.PI/180,x=45+30*Math.cos(a)+52*Math.sin(a),z=400+30*Math.sin(a)-52*Math.cos(a);
 door.push(point([x,130,z+50,0,180,0,160,-65],'closed','Push clear'),point([x,130,z+120,0,180,0,160,-65],'closed','Move clear'));
 // Reach the doorstep from outside; keep the arm folded in the doorway.
 const parcel=[...[
 [110,130,400,0,180,0,70],[110,130,520,0,180,0,70],[110,130,610,0,180,0,70],[235,130,610,0,180,0,70],[235,130,520,0,0,0,70],[235,80,480,0,0,0,110],[235,13.5,480,0,0,0,110]
 ].map(v=>point(v)),point([235,13.5,480,0,0,0,110],'closed','Close gripper'),...[
 [235,80,480,0,0,0,110],[235,130,480,0,0,0,70],[235,130,520,0,0,0,70],[110,130,520,0,0,0,70],[110,130,390,0,0,0,70],[110,130,250,0,0,0,70],[300,130,250,0,-90,0,100],[325,130,186,0,-90,0,110],[325,82,186,0,-90,0,110]
 ].map(v=>point(v,'closed')),point([325,82,186,0,-90,0,110],'open','Open gripper'),point([245,82,186,0,-90,0,110]),point([245,130,186,0,-90,0,110])];
 robot.design.base=structuredClone(start.base);robot.design.joints.forEach((j,i)=>j.angle=start.angles[i]);
 return {robot,start,programs:{bin,plant,door,parcel}};
}
