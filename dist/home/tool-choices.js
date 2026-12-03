const box=(id,position,size)=>({id,type:'box',position,size,rotation:[0,0,0],operation:'add'});
const fork=[box('neck',[0,17,3],[30,14,6]),box('backstop',[0,22,7],[30,4,14]),box('left-tine',[-10.5,46,1.5],[2.5,50,3]),box('right-tine',[10.5,46,1.5],[2.5,50,3])];
const sideHook=[box('bin-bridge',[25,51,5],[28,8,4]),box('bin-post',[35,60,5],[8,18,3]),box('bin-toe',[35,65,10],[8,3,14])];
const hook=[box('neck',[0,31,4],[14,42,8]),box('hook-bridge',[18,51,4],[42,8,4]),...sideHook.slice(1)];
// Separate the working ends so the hook brace cannot enter a carried package.
const combined=[box('neck',[0,16,4],[26,12,8]),box('fork-bridge',[-19,16,4],[52,12,8]),...fork.slice(1).map(p=>({...p,size:p.id==='backstop'?[23.5,4,14]:p.size,position:[p.position[0]-34,...p.position.slice(1)]})),box('hook-spine',[12,36,5],[6,44,10]),...sideHook];

// The curved cradle is one open support with a rounded heel and two straight
// leading edges. All contacts are passive; there are no jaws or task-specific hooks.
const cradle=[box('neck',[0,17,3],[18,14,6]),...Array.from({length:12},(_,i)=>{
 const angle=Math.PI+(i+.5)*Math.PI/12;
 return {...box('curve-'+i,[10.5*Math.cos(angle),28+10.5*Math.sin(angle),1.5],[3,3.2,3]),rotation:[0,0,angle*180/Math.PI-360]};
}),box('left-tine',[-10.5,49.5,1.5],[2.5,43,3]),box('right-tine',[10.5,49.5,1.5],[2.5,43,3])];

export const TOOL_REVISION=3;
export const TOOL_CHOICES=[
 {id:'fork',name:'Fork',hint:'Two straight prongs',tasks:['bin','plant','door','parcel']},
 {id:'cradle',name:'Round cradle',hint:'Open curved support',tasks:['bin','plant','door','parcel']}
];
export function toolParts(id){
 // Old shapes remain available to verify and reopen previous projects. They are
 // not offered in the current picker and are never silently substituted.
 const parts={fork,cradle,hook,carrier:combined}[id];
 if(!parts)throw Error('Choose a fixed tool.');
 return structuredClone(parts);
}
export function matchingToolChoice(choice,parts){
 if(choice?.revision!==TOOL_REVISION||!TOOL_CHOICES.some(t=>t.id===choice.id))return null;
 const expected=toolParts(choice.id),shape=p=>JSON.stringify([p.type,p.operation,p.position,p.size,p.rotation]);
 return parts.length===expected.length&&parts.every((p,i)=>shape(p)===shape(expected[i]))
  ?{id:choice.id,revision:TOOL_REVISION}:null;
}
export function toolGuidance(choice,taskId){
 if(!TOOL_CHOICES.some(t=>t.id===choice?.id))return {title:'Your saved or edited tool',text:'Check its fit beside each object. Test contact by running your recorded points.'};
 return {
  plant:{title:'Support from below',text:'Slide around the pot’s narrow base. Lift upright, lower onto the shelf, then slide out.'},
  parcel:{title:'Use the carrying openings',text:'Slide both tips into the openings. Lift, carry level, lower onto the shelf, then slide out.'},
  bin:{title:'Lift and turn the bin',text:'Slide the tips into the open bin. Lift its upper wall, turn upright, lower, then withdraw.'},
  door:{title:'Push the unlatched door',text:'Press near the free edge. Follow the door’s swing, then move your tool clear.'}
 }[taskId];
}
export function toolIcon(id){
 const shape=id==='fork'?'<path d="M22 8v42h36V8M22 37h36M40 50v15"/>':'<path d="M22 8v30a18 18 0 0 0 36 0V8M40 56v9"/>';
 return `<svg viewBox="0 0 80 72" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">${shape}</g></svg>`;
}
