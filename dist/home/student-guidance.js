// Plain-language guidance derived from the current lesson state.
export const JOB_SUMMARIES={
 bin:'Stand the knocked-over bin upright, then move the tool clear.',
 plant:'Move the flower pot from the low table to the sunny window shelf.',
 parcel:'Bring the package through the open doorway to the indoor parcel shelf. The front door stays open.'
};
export function recordingGuidance({count,dirty,editing=false,inserting=false,index=0}){
 if(editing)return inserting?`New position after ${index} · move, then Insert.`:`Change position ${index+1}, then press Update.`;
 if(dirty)return `Record position ${count+1}. It saves the wheels, joints and gripper together.`;
 if(count===0)return 'Move the robot or change the gripper. Then record.';
 if(count===1)return 'Position 1 recorded. Move again, then record position 2.';
 return `${count} positions recorded. Test them, then improve your route.`;
}
export function contactGuidance(message=''){
 if(/end effector and Base|Base and end effector/i.test(message))return {self:true,title:'Your tool touches the robot base',text:'Lengthen Link 1 or add a bending link to move the tool clear. Touching parts have red outlines on the robot.'};
 if(/robot parts collided/i.test(message))return {self:true,title:'Two robot parts touch',text:'Change a joint angle or link length to separate the red outlines. Moving the whole robot will not fix this.'};
 return {self:false,title:'Your robot touches an obstacle',text:'Adjust the arm, or choose a starting place clear of furniture and walls.'};
}
export function armGuidance(joints){
 if(!joints.length)return 'Add your first link, then try its movement.';
 if(joints.every(j=>j.axis==='y'))return 'Turn joints swivel. Add a bending joint if your tool needs to lift or lower.';
 return 'Try each joint. Can your tool reach both the object and its destination?';
}
