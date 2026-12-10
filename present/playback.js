import {Quaternion} from '../vendor/three.module.js';

export const TASKS=['parcel','plant','bin'];
export const LABELS={parcel:'Package',plant:'Pot',bin:'Bin'};
export const SPEEDS=[.5,.75,1,1.25,1.5,2];
const copy=structuredClone;
const mix=(a,b,t)=>a+(b-a)*t;
export function poseBetween(from,to,t){
 t=Math.max(0,Math.min(1,t));
 const turn=((to.base.yaw-from.base.yaw+180)%360+360)%360-180;
 return {base:{...from.base,...to.base,x:mix(from.base.x,to.base.x,t),y:mix(from.base.y||0,to.base.y||0,t),z:mix(from.base.z,to.base.z,t),yaw:from.base.yaw+turn*t},angles:from.angles.map((v,i)=>mix(v,to.angles[i],t)),grip:t>=1?to.grip:from.grip};
}
function lowerIndex(list,time,get){
 let low=0,high=list.length-1;
 while(low<high){const mid=Math.ceil((low+high)/2);if(get(list[mid])<=time)low=mid;else high=mid-1;}
 return low;
}
export function sampleClip(clip,seconds){
 const time=Math.max(0,Math.min(clip.duration,Number(seconds)||0));
 const index=lowerIndex(clip.timeline,time,s=>s.start),segment=clip.timeline[index];
 const from=segment.move===0?clip.startPose:clip.moves[segment.move-1],to=clip.moves[segment.move];
 const pose=segment.hold?copy(to):poseBetween(from,to,(time-segment.start)/(segment.end-segment.start));
 const fi=lowerIndex(clip.frames,time,f=>f[0]),a=clip.frames[fi],b=clip.frames[Math.min(fi+1,clip.frames.length-1)];
 const t=b[0]>a[0]?(time-a[0])/(b[0]-a[0]):0;
 const q=new Quaternion(...a.slice(4,8)).slerp(new Quaternion(...b.slice(4,8)),t);
 return {time,pose,moveIndex:segment.move,objectPose:{position:a.slice(1,4).map((v,i)=>mix(v,b[i+1],t)),quaternion:q.toArray()},gap:mix(a[8],b[8],t),centre:mix(a[9],b[9],t),holding:!!a[10]};
}
/** Playback changes the clock only; speed and seeking never rerun the physics. */
export function createPlaybackClock(duration){
 let time=0,speed=1,playing=false;
 return {get time(){return time;},get speed(){return speed;},get playing(){return playing;},get ended(){return time>=duration;},
  setSpeed(value){if(!SPEEDS.includes(Number(value)))throw Error('Choose a supported playback speed.');speed=Number(value);},
  play(){if(time>=duration)time=0;playing=true;},pause(){playing=false;},
  seek(value){time=Math.max(0,Math.min(duration,Number(value)||0));if(duration-time<.00001)time=duration;playing=false;},
  step(dt){if(playing&&Number.isFinite(dt)&&dt>0){time=Math.min(duration,time+dt*speed);if(time>=duration)playing=false;}return time;}
 };
}
