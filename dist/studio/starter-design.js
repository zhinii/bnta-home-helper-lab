import {DEFAULT_DESIGN} from './robot.js';

export const compactStarter=()=>DEFAULT_DESIGN.joints.slice(0,3).map((j,i)=>({...j,length:[20,35,30][i],width:8,angle:[0,90,-45][i]}));
export const mobileStarter=()=>DEFAULT_DESIGN.joints.map(j=>({...j,width:10}));
const originalCompact=()=>compactStarter().map(j=>({...j,width:14}));
export function isUntouchedStarter(project){
 if(project.parts?.length||project.poses?.length||project.program?.length||project.attempts?.length)return false;
 const fields=['id','name','axis','length','width','angle','min','max'];
 return [DEFAULT_DESIGN.joints,originalCompact(),compactStarter(),mobileStarter()].some(joints=>joints.length===project.joints?.length&&joints.every((j,i)=>fields.every(key=>j[key]===project.joints[i][key])));
}
// Refresh only untouched starter drafts. Custom geometry and recorded work stay intact.
export function refreshStarter(project){
 if(!project.flow?.baseChosen||!isUntouchedStarter(project))return false;
 project.joints=project.base.mobile?mobileStarter():compactStarter();
 if(!project.base.mobile)project.base.profile='compact';
 return true;
}
