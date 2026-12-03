/** Household engineering sequence. Distances are real centimetres.
 * Axis counts describe the supplied serial-arm kit, not all possible robots. */
export const STANDARD_BASE=Object.freeze({x:0,y:0,z:0,yaw:0,mobile:false,profile:'standard',supportId:'floor'});
export const PROGRESSION_FLOOR_REGIONS=Object.freeze([{id:'workcell',name:'House floor',minX:-400,maxX:400,minZ:-400,maxZ:300}]);
export const PROGRESSION_FLOOR=PROGRESSION_FLOOR_REGIONS;
export const PROGRESSION_JOINTS=Object.freeze([
 {id:'base-turn',name:'Base rotation',axis:'y',length:20,minLength:16,maxLength:26,width:12,angle:0,min:-100,max:100,role:'Reach around the base'},
 {id:'shoulder',name:'Shoulder',axis:'x',length:80,minLength:60,maxLength:110,width:12,angle:50,min:0,max:125,role:'Raise the upper arm'},
 {id:'elbow',name:'Elbow',axis:'x',length:65,minLength:45,maxLength:90,width:10,angle:-50,min:-145,max:20,role:'Extend and fold the forearm'},
 {id:'wrist-pitch',name:'Wrist pitch',axis:'x',length:20,minLength:15,maxLength:30,width:10,angle:0,min:-150,max:150,role:'Keep the gripper level as the arm moves'},
 {id:'wrist-roll',name:'Wrist roll',axis:'z',length:15,minLength:12,maxLength:25,width:10,angle:0,min:-120,max:120,role:'Turn an object around the approach direction'}
]);
const rad=d=>d*Math.PI/180;
export function radialPoint(radius,height,yaw=0){return[-Math.sin(rad(yaw))*radius,height,-Math.cos(rad(yaw))*radius];}
const box=(name,center,size,color,extra={})=>({name,center,size,kind:'furniture',color,...extra});
const floor=()=>box('floor workcell',[0,-2,-50],[800,4,700],'#dce2df',{kind:'floor'});
const platform=(name,point,top,size=54,color='#bda888')=>box(name,[point[0],top/2,point[2]],[size,top,size],color);
const common={revision:1,scale:10,units:'model-mm',massUnit:'kg-real',robotBaseSupportNames:['floor workcell'],mass:.35};
const parcelRadius=20+Math.sqrt(80*80-50*50)+65+34;
const parcelSource=radialPoint(parcelRadius,82,-75),parcelTarget=radialPoint(parcelRadius,82,-45);
const plantSource=radialPoint(170,81,-15),plantTarget=radialPoint(170,96,15);
const binSource=radialPoint(170,65,45),binTarget=radialPoint(170,70,75);
const dockYaw=rad(75),dockQ=[0,Math.sin(dockYaw/2),0,Math.cos(dockYaw/2)];
const dockRail=side=>box(`bin dock ${side<0?'left':'right'} rail`,[binTarget[0]+side*11*Math.cos(dockYaw),25,binTarget[2]-side*11*Math.sin(dockYaw)],[6,50,28],'#84a9a3',{quaternion:dockQ});
export const PROGRESSION_TASKS=[
 {id:'parcel',index:0,axes:3,title:'Reach and place',short:'Parcel',objectName:'parcel',source:parcelSource,target:parcelTarget,
  why:'Move a parcel from the collection table to the delivery table.',
  instruction:'Build base rotation, a shoulder and an elbow. Grip, lift clear, swing across, lower and release.',
  question:'Can your three positioning joints reach both tables without a collision?',
  upgrade:'Three joints position the gripper. Gripper opening is a separate action, not an arm axis.',
  rules:{kind:'position',requiredAxes:3},
  colliders:[floor(),platform('parcel collection table',parcelSource,70),platform('parcel delivery table',parcelTarget,70,54,'#84a9a3')],
  scenario:{...common,id:'progression-parcel',objectLabel:'parcel',objectShape:'box',objectDimensions:[26,24,24],source:parcelSource,sourceQuaternion:[0,Math.sin(rad(-45)/2),0,Math.cos(rad(-45)/2)],target:parcelTarget,targetSize:[54,70,54],sourceSurfaceY:70,targetSurfaceY:70,sourceSupportNames:['parcel collection table'],destinationSupportNames:['parcel delivery table'],upright:false}},
 {id:'plant',index:1,axes:4,title:'Lift without tipping',short:'Plant',objectName:'flower pot',source:plantSource,target:plantTarget,
  why:'The pot must rise straight out of a narrow storage space before moving to its higher shelf.',
  instruction:'Add wrist pitch. Lift the pot straight up by 35 cm within the guide, keep it upright, then carry it to the higher shelf.',
  question:'How will you keep the gripper level while the shoulder and elbow change angle?',
  upgrade:'The fourth joint controls pitch independently of position. Keep your existing links and add a wrist.',
  rules:{kind:'level-lift',requiredAxes:4,liftHeight:35,lateralTolerance:2,maxPitchDegrees:3,maxTiltDegrees:3},
  colliders:[floor(),platform('plant collection table',plantSource,70),platform('plant destination shelf',plantTarget,85,54,'#84a9a3')],
  scenario:{...common,id:'progression-plant',objectLabel:'flower pot',objectShape:'cylinder',objectDimensions:[26,22,26],bodyGeometry:{type:'pot',bodyHeight:22,topRadius:12,bottomRadius:8,rimHeight:2,rimRadius:13,rimCenterY:10},source:plantSource,target:plantTarget,targetSize:[54,80,54],sourceSurfaceY:70,targetSurfaceY:85,sourceSupportNames:['plant collection table'],destinationSupportNames:['plant destination shelf'],upright:true,maxTiltDegrees:3,maxReleaseFall:3}},
 {id:'bin',index:2,axes:5,title:'Turn and dock',short:'Bin',objectName:'empty bin',source:binSource,target:binTarget,
  why:'The bin is lying on its side. Pick it up from the front and stand it upright in the slotted dock.',
  instruction:'Add wrist roll. Approach horizontally, lift clear, turn the held bin 90°, and lower it onto the two support rails. Open and withdraw through the gap.',
  question:'Can you rotate the bin while keeping the gripper approach horizontal?',
  upgrade:'The fifth joint rolls the gripper around its approach direction. The dock gap gives the lower jaw room to release.',
  rules:{kind:'held-roll',requiredAxes:5,maxPitchDegrees:3,liftHeight:25,requiredRollDegrees:80},
  colliders:[floor(),platform('bin collection table',binSource,50,56),dockRail(-1),dockRail(1)],
  scenario:{...common,id:'progression-bin',objective:'upright',objectLabel:'empty bin',objectShape:'box',objectDimensions:[30,40,28],bodyGeometry:{type:'basket',wallThickness:2,bottomThickness:2,handleWidth:14,handleHeight:7,handleCenterY:12},source:binSource,sourceQuaternion:[-Math.sin(rad(45)/2)*Math.SQRT1_2,Math.sin(rad(45)/2)*Math.SQRT1_2,-Math.cos(rad(45)/2)*Math.SQRT1_2,Math.cos(rad(45)/2)*Math.SQRT1_2],target:binTarget,targetSize:[60,80,60],sourceSurfaceY:50,targetSurfaceY:50,sourceSupportNames:['bin collection table'],destinationSupportNames:['bin dock left rail','bin dock right rail'],upright:false,maxTiltDegrees:5}}
];
// One physical room: every task support stays present during every replay.
export const PROGRESSION_WORLD_COLLIDERS=Object.freeze([...new Map(PROGRESSION_TASKS.flatMap(t=>t.colliders).map(c=>[c.name,c])).values(),
 box('house back wall',[0,100,-405],[820,200,10],'#d9e2db',{kind:'wall'}),
 ...[-1,1].map(side=>box('house side wall '+side,[side*405,30,-50],[10,60,700],'#d9e2db',{kind:'wall'})),
 ...[-1,1].map(side=>box('house front wall '+side,[side*230,25,305],[340,50,10],'#d9e2db',{kind:'wall'})),
 box('front door · always open',[-60+60*Math.cos(rad(-95)),101,305-60*Math.sin(rad(-95))],[120,200,4],'#6b9299',{kind:'door',quaternion:[0,Math.sin(rad(-95)/2),0,Math.cos(rad(-95)/2)]})]);
export const getProgressionTask=value=>typeof value==='object'?value:typeof value==='number'?PROGRESSION_TASKS[value]:PROGRESSION_TASKS.find(t=>t.id===value);
export const progressionSummary=()=>PROGRESSION_TASKS.map(t=>({id:t.id,title:t.title,axes:t.axes,requirement:t.instruction}));
export const progressionColliders=task=>getProgressionTask(task)?.colliders||[];
export function validateProgressionDesign(design,task,{phase='program'}={}){
 const stage=getProgressionTask(task),joints=design?.joints||[];
 if(!stage)return{valid:false,message:'Choose a challenge.'};
 if(!design?.base||['x','y','z','yaw'].some(k=>Math.abs(design.base[k]||0)>.01)||design.base.mobile)return{valid:false,message:'Use the supplied fixed base at its marked workcell position.'};
 if(!joints.length)return{valid:false,message:'This is only a base. Add an arm link, then try the movement again.'};
 if(joints.length>5)return{valid:false,message:'This kit supports up to five arm joints.'};
 for(let i=0;i<joints.length;i++){const j=joints[i],spec=PROGRESSION_JOINTS[i];if(!['x','y','z'].includes(j.axis))return{valid:false,message:`Choose a movement axis for joint ${i+1}.`};if(!Number.isFinite(j.length)||j.length<spec.minLength||j.length>spec.maxLength)return{valid:false,message:`Set ${spec.name.toLowerCase()} length from ${spec.minLength} to ${spec.maxLength} cm.`};}
 return{valid:true,message:'Arm geometry is ready for a physical test.'};
}
