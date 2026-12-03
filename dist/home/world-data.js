// World units are real centimetres; tool exports are a 1:10 classroom model.
export const HOME_START=Object.freeze({x:0,y:0,z:250,yaw:0,mobile:true,profile:'standard',supportId:'floor'});
export const HOME_BOUNDS=Object.freeze({minX:-510,maxX:510,minZ:-510,maxZ:720});
export const FLOOR_REGIONS=[{id:'house',name:'Inside the house',minX:-500,maxX:500,minZ:-500,maxZ:400},{id:'porch',name:'Front porch',minX:-300,maxX:500,minZ:400,maxZ:700}];
export const ROOMS=[
{id:'living',name:'Living room',center:[-270,35,200],bounds:{minX:-500,maxX:0,minZ:0,maxZ:400}},
{id:'kitchen',name:'Kitchen',center:[-270,35,-250],bounds:{minX:-500,maxX:0,minZ:-500,maxZ:0}},
{id:'bedroom',name:'Bedroom',center:[330,35,-300],bounds:{minX:180,maxX:500,minZ:-500,maxZ:-120}},
{id:'bathroom',name:'Bathroom',center:[350,35,0],bounds:{minX:240,maxX:500,minZ:-120,maxZ:150}},
{id:'hall',name:'Hallway',center:[110,35,160],bounds:{minX:0,maxX:240,minZ:-500,maxZ:400}},
{id:'porch',name:'Front porch',center:[160,35,540],bounds:{minX:-300,maxX:500,minZ:400,maxZ:700}}];
export const MISSIONS=[
{id:'clean',title:'Stand up the bin',short:'Bin',why:'The empty living-room bin has fallen over.',taskIds:['bin']},
{id:'flowers',title:'Move the flowers',short:'Flowers',why:'Move a flower pot from the low table to the sunny window shelf.',taskIds:['plant']},
{id:'deliver',title:'Bring the package inside',short:'Delivery',why:'The front door stays open. Bring the doorstep package to the parcel shelf.',taskIds:['parcel']}];
const floorNames=FLOOR_REGIONS.map(r=>`floor ${r.id}`);
const common={revision:3,scale:10,units:'model-mm',massUnit:'kg-real',floorBounds:HOME_BOUNDS,baseStart:[0,0,250],robotBaseSupportNames:floorNames};
export const DOOR=Object.freeze({hinge:[45,101,400],width:110,height:200,thickness:4,openAngle:-95,fixedOpen:true});
// Environment geometry is independent of project files and program results.
export function frontDoorPose(){const a=DOOR.openAngle*Math.PI/180;return {position:[DOOR.hinge[0]+DOOR.width/2*Math.cos(a),DOOR.hinge[1],DOOR.hinge[2]-DOOR.width/2*Math.sin(a)],quaternion:[0,Math.sin(a/2),0,Math.cos(a/2)]};}
export const HOME_TASKS=[
{id:'bin',mission:'clean',room:'living',title:'Stand the bin up',why:'The empty living-room bin has been knocked over.',instruction:'Stand the bin upright in its marked space, then move the tool clear.',cue:'Close the gripper around the bin. Lift, turn upright, lower and open.',source:[-110,15,300],target:[-110,20,300],scenario:{...common,id:'house-bin',objective:'upright',objectLabel:'empty bin',objectShape:'box',objectDimensions:[30,40,28],bodyGeometry:{type:'basket',wallThickness:2,bottomThickness:2,handleWidth:14,handleHeight:7,handleCenterY:12},source:[-110,15,300],sourceQuaternion:[0,0,-Math.SQRT1_2,Math.SQRT1_2],sourceSurfaceY:0,sourceSupportNames:floorNames,target:[-110,20,300],targetSurfaceY:0,targetSize:[120,80,120],destinationSupportNames:floorNames,upright:false,mass:.4}},
{id:'plant',mission:'flowers',room:'kitchen',title:'Move the flowers',why:'Move the flower pot from the low table to the window shelf.',instruction:'Lift the pot onto the sunny window shelf. Keep it upright, then move your tool clear.',cue:'Grip the pot between both jaws and keep it upright.',source:[-345,61,-130],target:[-474,96,-300],scenario:{...common,id:'house-plant',objectLabel:'flower pot',objectShape:'cylinder',objectDimensions:[26,22,26],bodyGeometry:{type:'pot',bodyHeight:22,topRadius:12,bottomRadius:8, rimHeight:2,rimRadius:13,rimCenterY:10},source:[-345,61,-130],sourceSurfaceY:50,sourceSupportNames:['flower source top'],target:[-474,96,-300],targetSurfaceY:85,targetSize:[48,90,65],destinationSupportNames:['flower shelf top'],upright:true,maxTiltDegrees:20,mass:.35}},
{id:'door',mission:'deliver',room:'hall',title:'Open the front door',why:'The package is outside. The door has its latch released and opens out toward the porch.',instruction:'Push the door with your closed gripper until it opens at least 80°, then move clear.',cue:'Push near the free edge and follow its arc. The latch is already released; no handle action is needed.',source:[100,101,400],target:[45,101,455],scenario:{...common,id:'house-door',objective:'door',objectLabel:'front door',objectShape:'box',objectDimensions:[110,200,4],source:[100,101,400],sourceSurfaceY:1,target:[45,101,455],targetSize:[130,220,130],door:DOOR,upright:false,mass:4}},
{id:'parcel',mission:'deliver',room:'porch',title:'Bring the package inside',why:'A delivery is waiting on the doorstep mat. Bring it inside so it stays dry.',instruction:'Carry the package through the open door to the parcel shelf, then move your tool clear.',cue:'Grip the sides of the box. Keep the route through the doorway clear.',source:[235,13.5,445],target:[360,82,180],scenario:{...common,id:'house-parcel',objectLabel:'package',objectShape:'box',objectDimensions:[32,24,30],bodyGeometry:{type:'basket',wallThickness:1.2,bottomThickness:1.2,topThickness:1.2,handleWidth:25,handleHeight:6,handleCenterY:6},source:[235,13.5,445],sourceQuaternion:[0,Math.SQRT1_2,0,Math.SQRT1_2],sourceSurfaceY:1.5,sourceSupportNames:['doorstep mat'],target:[360,82,180],targetSurfaceY:70,targetSize:[70,80,45],destinationSupportNames:['parcel shelf top'],upright:false,mass:.35}}
];
const boxes=[];
const box=(name,center,size,kind='furniture',color='#b69b77',extra={})=>boxes.push({name,center,size,kind,color,...extra});
for(const r of FLOOR_REGIONS)box(`floor ${r.id}`,[(r.minX+r.maxX)/2,-2,(r.minZ+r.maxZ)/2],[r.maxX-r.minX,4,r.maxZ-r.minZ],'floor',r.id==='house'?'#d1b38b':'#adb9bc');
// Full-height walls, actual window openings and a solid ceiling enclose the home.
const wall=(name,c,size)=>box(name,c,size,'wall','#e4e9e6');
for(const [lo,hi]of[[-510,-465],[-335,265],[395,510]])wall('back wall',[(lo+hi)/2,130,-505],[hi-lo,260,10]);
for(const x of[-400,330]){
 wall('back wall below window',[x,49,-505],[130,98,10]);
 wall('back wall above window',[x,226,-505],[130,68,10]);
 box('back window',[x,145,-503],[130,94,3],'glass','#b3d6df');
}
for(const [lo,hi]of[[-500,-360],[-240,400]])wall('outside wall',[-505,130,(lo+hi)/2],[10,260,hi-lo]);
wall('window wall below',[-505,49,-300],[10,98,120]);wall('window wall above',[-505,226,-300],[10,68,120]);
box('kitchen window',[-503,145,-300],[3,94,120],'glass','#b3d6df');
wall('outside wall',[505,130,-50],[10,260,910]);
wall('front wall left',[-230,130,400],[540,260,10]);wall('front wall right',[330,130,400],[340,260,10]);
wall('front wall over door',[100,235.5,400],[120,49,10]);
for(const x of[40,160])box('door frame',[x,104,400],[8,208,10],'frame','#faf6eb');
box('door lintel',[100,207,400],[128,8,10],'frame','#faf6eb');
wall('kitchen partition',[-370,130,0],[260,260,10]);
wall('bedroom partition',[180,130,-390],[10,260,220]);
wall('bedroom wall',[340,130,-120],[320,260,10]);
wall('bathroom wall',[375,130,150],[250,260,10]);
wall('bathroom side wall',[245,130,-70],[10,260,100]);
box('ceiling',[0,266,-50],[1020,12,920],'roof','#f5f2e9');
// Kitchen and living room furnishings are against walls, away from circulation.
box('kitchen cabinets',[-455,44,-90],[80,88,130],'cabinet','#a9bdba');
box('kitchen counter',[-455,91,-90],[86,6,136],'counter','#edf0eb');
box('back counter',[-300,44,-455],[300,88,80],'cabinet','#a9bdba');
box('back countertop',[-300,91,-455],[306,6,86],'counter','#edf0eb');
box('fridge',[-70,90,-450],[70,180,90],'appliance','#d8e1e4');
box('sofa seat',[-410,26,230],[110,52,210],'sofa','#7d9fa8');
box('sofa back',[-470,55,230],[20,110,220],'sofa','#658c98');
for(const z of[115,345])box('sofa arm',[-410,40,z],[120,80,15],'sofa','#6d939f');
box('coffee table',[-270,40,215],[100,6,110],'wood','#bd956d');
for(const x of[-305,-235])for(const z of[175,255])box('coffee table leg',[x,19,z],[5,38,5]);
box('bed frame',[365,22,-340],[180,44,220],'wood','#b89977');
box('bed mattress',[365,52,-340],[174,22,214],'bedding','#f0ede3');
box('bed headboard',[365,72,-456],[184,100,8],'wood','#a98b6b');
box('nightstand',[232,30,-430],[55,60,55],'wood','#b89977');
box('bathroom vanity',[450,38,30],[80,76,100],'cabinet','#b9cfca');
box('vanity top',[450,79,30],[86,6,106],'counter','#f3f3ec');
box('toilet pedestal',[345,22,-60],[35,44,48],'ceramic','#eeeeda');
box('toilet tank',[345,52,-95],[45,70,18],'ceramic','#eeeeda');
// Ordinary flat furniture; the robot has to solve contact with real surfaces.
box('flower source top',[-345,48,-130],[60,4,65],'wood','#a99478');
for(const x of[-368,-322])for(const z of[-155.5,-104.5])box('flower source leg',[x,23,z],[4,46,4],'wood','#978267');
// Shallow wall-mounted shelf directly below the kitchen window.
box('flower shelf top',[-474,83,-300],[52,4,120],'wood','#cfad76');
for(const z of[-344,-256]){
 box('flower shelf wall bracket',[-497,71,z],[4,24,4],'metal','#6c7a75');
 box('flower shelf support',[-476,79,z],[46,4,4],'metal','#6c7a75');
}
// Entry shelving sits flush against the hallway face of the bathroom wall.
box('parcel shelf top',[365,68,180],[110,4,50],'wood','#bd9970');
box('parcel shelf lower board',[365,20,180],[110,4,50],'wood','#bd9970');
for(const x of[312,418])box('parcel shelf side',[x,33,180],[4,66,50],'wood','#77938f');
box('parcel shelf back',[365,35,157],[110,70,4],'wood','#77938f');
box('stored parcel',[393,28,180],[21,12,20],'parcel','#bc956b');
box('window plant',[-476,104,-258],[18,38,18],'decoration','#71956a');
box('doorstep mat',[235,.75,445],[65,1.5,60],'rug','#9b876b');
export const HOME_COLLIDERS=boxes;
export const SCENE_INFO={title:'Home Helper Lab',place:'One home · three missions',description:'An enclosed teaching house. One unit is one real centimetre.',sources:[]};
export function roomAt(x,z){return ROOMS.find(r=>x>=r.bounds.minX&&x<=r.bounds.maxX&&z>=r.bounds.minZ&&z<=r.bounds.maxZ)?.id||'hall';}
