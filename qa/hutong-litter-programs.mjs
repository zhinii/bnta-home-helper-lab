// Ground-level insertion, quick lift/tip-back, and a side roll into the cart.
// Both tasks use the same fixed two-tine extension on the common tool.
export const litter1Points=[[[0,130,320],4],[[115,130,370],4],[[115,10.25,370,-8],5],[[115,10.25,325,-8],6],[[115,18,325,15],.6],[[115,60,325,15],3],[[115,100,325,15],3],[[0,100,370,15],5],[[110,100,480,15,-90],5],[[90,100,580,15,-90],6],[[90,75,580,15,-90],4],[[90,75,580,15,-90,90],3],[[90,75,580,15,-90,90],5],[[90,130,580,15,-90,90],4]];
export const litter2Points=[[[0,130,320],4],[[-45,130,30],6],[[-45,10.25,30,-8],5],[[-45,10.25,-15,-8],6],[[-45,18,-15,15],.6],[[-45,60,-15,15],3],[[-45,100,-15,15],3],[[0,100,370,15],5],[[110,100,480,15,-90],5],[[120,100,580,15,-90],6],[[120,75,580,15,-90],4],[[120,75,580,15,-90,90],3],[[120,130,540,0,-90,90],4],[[120,130,540,0,-90,180],3],[[120,130,540,0,-90,180],5]];
export const returnAfterLitterPoints=[[[110,130,480,0,-90,0],5],[[0,130,370,0,0,0],5],[[0,130,460],4]];
const moves=(robot,points,prefix)=>points.map(([point,duration],i)=>({id:`${prefix}-${i+1}`,name:`${prefix} move ${i+1}`,...robot.pose(point),duration}));
export function makeReturnAfterLitter(robot){return moves(robot,returnAfterLitterPoints,'Return to entrance');}
export function makeLitterPrograms(robot){
 const paper=litter1Points.map(([point,duration],i)=>{
  const adjusted=[...point];
  // This arm's rounded joint commands need a slightly lower ground approach.
  if(robot.design.joints[0].length===105&&(i===2||i===3))adjusted[1]=10.1;
  return [adjusted,duration];
 });
 return {litter1:moves(robot,paper,'Collect paper'),litter2:moves(robot,[...returnAfterLitterPoints,...litter2Points],'Collect foil')};
}
