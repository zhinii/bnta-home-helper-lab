// Internal verification designs; these are never pre-filled in the student builder.
import {binHookParts} from './hutong-bin-program.mjs';
const box=(id,position,size,type='box')=>({id,type,position,size,rotation:[0,0,0],operation:'add'});
const cradleParts=[box('neck',[0,16,4],[26,16,8]),box('ramp',[0,45,3],[8,50,6],'wedge'),box('left-wall',[-12,45,11],[2,48,16]),box('right-wall-front',[12,45,5],[2,48,10]),box('right-wall-back',[12,29,21],[2,12,36]),box('right-upper',[12,45,36],[2,48,3]),box('frontwall',[0,68,7],[8,3,14]),box('backwall',[0,23,12],[26,3,18])];

const auxParts=[box('aux-bridge',[-19,16,4],[52,12,8]),box('aux-tine-left',[-40.5,43,.5],[1.5,54,1]),box('aux-tine-right',[-29.5,43,.5],[1.5,54,1]),box('aux-backstop',[-35,20,7],[10,4,14])];
export const fixtureParts=[...cradleParts,...auxParts,...binHookParts];
export function makeRobot(parts=fixtureParts,{a=95,b=85,reach=110,name='arched'}={}){
const design={base:{x:0,y:0,z:570,yaw:0,mobile:true,driveType:'omni',profile:'standard',supportId:'floor'},joints:[['shoulder','x',a],['elbow','x',b],['wrist','x',20],['roll','z',15]].map(([id,axis,length])=>({id,name:id,axis,length,width:8,angle:0,min:-180,max:180})),parts};
function pose([x,y,z,pitch=0,yaw=0,roll=0,r=reach]){
const p=pitch*Math.PI/180,yr=y-32-35*Math.sin(p),rr=r-35*Math.cos(p),c=(rr*rr+yr*yr-a*a-b*b)/(2*a*b);if(c< -1||c>1)throw Error(`Unreachable ${[x,y,z,pitch,yaw,roll,r]}`);const elbow=-Math.acos(c),shoulder=Math.atan2(yr,rr)-Math.atan2(b*Math.sin(elbow),a+b*Math.cos(elbow));const angles=[shoulder*180/Math.PI,elbow*180/Math.PI,pitch-(shoulder+elbow)*180/Math.PI,roll];const q=yaw*Math.PI/180;const base={...design.base,x:x+Math.sin(q)*r,z:z+Math.cos(q)*r,yaw};return {base,angles};
}
return {design,pose};}
