import * as THREE from '../vendor/three.module.js';

// Architectural scale is 1:10: one world unit is one model millimetre.
// 100 model mm represent 1 real metre. Masses refer to the real reference object;
// TaskSimulation uses the same 0.01 m/world-unit conversion. This is an idealised
// rigid-body teaching model, not a prediction of a miniature printed arm's loads.
const model = { revision:3, scale:10, units:'model-mm', massUnit:'kg-real' };
export const SCENARIOS = {
  kitchen: {
    ...model, id:'kitchen', title:'Kitchen', zh:'厨房', subtitle:'Clear the table',
    recommendedBase:'fixed',
    missionBrief:'Move the cup onto the tray. Keep it upright.', missionBriefZh:'把杯子移到托盘上，保持直立。',
    pickupLabel:'Cup on the table', pickupLabelZh:'桌上的杯子',
    dropoffLabel:'Green serving tray', dropoffLabelZh:'绿色托盘',
    mobilityHint:'Both places are on the same table. A fixed base is a good starting point.', mobilityHintZh:'起点和终点在同一张桌上，可以先试试固定底座。',
    task:'Lift the cup by its handle or support it with your fixed tool. Place it upright on the green serving tray.',
    taskZh:'用固定工具钩住杯把或托住杯子，将杯子直立放到绿色托盘内。',
    objectLabel:'Handled cup', objectLabelZh:'带把手的杯子', objectShape:'cylinder',
    objectDimensions:[10,12,10], bodyDimensions:[10,12,10], overallDimensions:[16.6,12,10],
    handle:{center:[7.2,0,0],radius:3.6,tube:.8,plane:'xy'},
    bodyGeometry:{radius:5,height:12,baseThickness:.7,wallThickness:.7,handle:{center:[7.2,0,0],radius:3.6,tube:.8}},
    source:[-70,81,-10], sourceSurfaceY:75, sourceSupportNames:['dining table top'],
    target:[50,83,-10], targetSurfaceY:77, targetSize:[46,40,31], destinationSupportNames:['serving tray floor'],
    baseStart:[0,0,100], floorBounds:{minX:-240,maxX:240,minZ:-210,maxZ:210},
    accent:'#e29c61', icon:'cup', upright:true, mass:.25,
    note:'1:10 model. The 10 × 12 × 10 mm cup represents a 100 × 120 × 100 mm mug. Its handle has a 5.6 mm vertical opening. The dining table is 75 mm high; the tray floor is 77 mm high.',
    noteZh:'1:10 模型。10 × 12 × 10 毫米杯子代表实物 100 × 120 × 100 毫米的马克杯。杯把垂直净开口为 5.6 毫米。餐桌高 75 毫米，托盘底面高 77 毫米。',
  },
  bedroom: {
    ...model, revision:5, id:'bedroom', title:'Bedroom', zh:'卧室', subtitle:'Put laundry away',
    recommendedBase:'mobile',
    missionBrief:'Carry the socks to the basket beside the back wall.', missionBriefZh:'把袜子搬到后墙边的洗衣篮里。',
    pickupLabel:'Socks on the bench', pickupLabelZh:'长凳上的袜子',
    dropoffLabel:'Basket between the nightstand and desk', dropoffLabelZh:'床头柜和书桌之间的洗衣篮',
    mobilityHint:'The basket is beside the back wall. Wheels help you carry the socks from the bench through the open aisle.', mobilityHintZh:'洗衣篮在后墙边。轮子可以帮助机器人沿着空旷过道把袜子从长凳搬过去。',
    task:'Slide your fixed tool under the sock bundle at the bench edge, then place it inside the laundry basket.',
    taskZh:'将固定工具滑到长凳边缘的袜子团下方，再将袜子放入洗衣篮。',
    objectLabel:'Rolled sock bundle', objectLabelZh:'卷起的袜子', objectShape:'box',
    objectDimensions:[16,8,10], bodyDimensions:[16,8,10], bodyGeometry:{cornerRadius:1},
    source:[-105,49,91], sourceSurfaceY:45, sourceSupportNames:['laundry bench top'],
    target:[10,6,-180], targetSurfaceY:2, targetSize:[41,60,31], destinationSupportNames:['laundry basket floor'],
    baseStart:[-10,0,145], floorBounds:{minX:-210,maxX:210,minZ:-200,maxZ:200},
    accent:'#b596cc', icon:'bed', upright:false, mass:.08,
    note:'1:10 model. The sock bundle represents 160 × 80 × 100 mm of laundry. It overhangs the bench by 3.5 mm, leaving an accessible edge for a scoop. Fabric is represented by a rigid bundle. The basket stands beside the back wall, between the nightstand and desk.',
    noteZh:'1:10 模型。袜子团代表实物 160 × 80 × 100 毫米的衣物。袜子伸出凳面边缘 3.5 毫米，可从下方插入铲形工具。布料按刚体处理，洗衣篮靠后墙放在床头柜和书桌之间。',
  },
  classroom: {
    ...model, revision:4, id:'classroom', title:'Classroom', zh:'教室', subtitle:'Collect the litter',
    recommendedBase:'mobile',
    missionBrief:'Carry the paper across the classroom to the recycling bin.', missionBriefZh:'把纸球搬到教室另一边的回收箱。',
    pickupLabel:'Paper in the left aisle', pickupLabelZh:'左侧过道里的纸球',
    dropoffLabel:'Recycling bin across the room', dropoffLabelZh:'教室另一边的回收箱',
    mobilityHint:'The paper and bin are far apart. Omni wheels let you move sideways through the clear aisle.', mobilityHintZh:'纸球和回收箱相距较远。全向轮能让机器人沿着空旷过道横向移动。',
    // A clear floor route for the visual guide, never an automatic program.
    travelWaypoints:[[-245,0,220],[210,0,220]],
    task:'Collect the paper ball from the left aisle with a fixed scoop or supporting tool. Carry it across the room and place it in the recycling bin.',
    taskZh:'用固定铲形或承托工具收集左侧过道里的纸球，将它搬到教室另一边的回收箱内。',
    objectLabel:'Paper ball', objectLabelZh:'纸球', objectShape:'sphere',
    objectDimensions:[12,12,12], bodyDimensions:[12,12,12], bodyGeometry:{radius:6},
    source:[-100,6,165], sourceSurfaceY:0, sourceSupportNames:['floor'],
    target:[250,8,155], targetSurfaceY:2, targetSize:[31,65,31], destinationSupportNames:['recycling bin floor'],
    baseStart:[-100,0,220], floorBounds:{minX:-300,maxX:300,minZ:-260,maxZ:260},
    accent:'#5fa5c9', icon:'school', upright:false, mass:.005,
    note:'1:10 model. The 12 mm paper ball represents 120 mm of crumpled paper. It starts on the floor in the aisle. A thin, sloping scoop edge can roll the ball onto a supporting surface. The bin is 45 mm tall.',
    noteZh:'1:10 模型。直径 12 毫米的纸球代表直径 120 毫米的废纸团，起点位于过道地面。薄斜面的铲口可以让纸球滚到承托面上。回收箱高 45 毫米。',
  },
  garden: {
    ...model, revision:4, id:'garden', title:'Garden', zh:'花园', subtitle:'Move a potted plant',
    recommendedBase:'mobile',
    missionBrief:'Move the pot to the stand across the garden. Keep it upright.', missionBriefZh:'把花盆搬到花园另一边的花架上，保持直立。',
    pickupLabel:'Tall plant stand', pickupLabelZh:'高花架上的花盆',
    dropoffLabel:'Low stand across the garden', dropoffLabelZh:'花园另一边的矮花架',
    mobilityHint:'The stands are on opposite sides of the garden. Omni wheels help the robot carry the pot between them.', mobilityHintZh:'两个花架位于花园两侧。全向轮可以帮助机器人在花架之间搬运花盆。',
    travelWaypoints:[[-180,0,180],[180,0,180]],
    task:'Support the pot from below. Carry it upright from the tall slatted stand to the lower stand on the other side of the garden.',
    taskZh:'从下方托住花盆，将盆栽从较高的条板花架直立搬到花园另一边的矮花架上。',
    objectLabel:'Potted plant', objectLabelZh:'盆栽', objectShape:'cylinder',
    objectDimensions:[30,30,30], bodyDimensions:[30,30,30],
    bodyGeometry:{topRadius:14.5,bottomRadius:11.5,bodyHeight:28,bodyCenterY:-1,rimRadius:15,rimHeight:2,rimCenterY:14},
    source:[-180,75,-5], sourceSurfaceY:60, sourceSupportNames:['plant stand source rail left','plant stand source rail right'],
    target:[180,55,-10], targetSurfaceY:40, targetSize:[45,70,45], destinationSupportNames:['plant stand target rail left','plant stand target rail right'],
    baseStart:[-180,0,130], floorBounds:{minX:-300,maxX:300,minZ:-260,maxZ:260},
    accent:'#6ba77a', icon:'plant', upright:true, mass:3,
    note:'1:10 model. The tapered pot is 30 mm wide including its rim and 30 mm tall (300 × 300 mm in real life). Both stands have open slots: fork tines centred 11 mm either side of the pot can slide between the support rails. Leaves are decorative.',
    noteZh:'1:10 模型。带盆沿的锥形花盆宽 30 毫米、高 30 毫米，代表实物 300 × 300 毫米。两个花架都留有插槽：叉齿可在花盆中心左右各 11 毫米处滑入承重条板之间。叶片仅用于展示。',
  },
};

// Only explicit, level, solid surfaces may support a robot base. Obstacle and
// full-footprint checks still apply: a tabletop's tray or books are not free space.
for (const scenario of Object.values(SCENARIOS)) {
  scenario.placementSurfaces = [{
    id:'floor', label:scenario.id==='garden'?'Garden floor':'Floor',
    labelZh:scenario.id==='garden'?'花园地面':'地面', y:0,
    bounds:{...scenario.floorBounds}, colliderName:'floor',
  }];
}
SCENARIOS.kitchen.placementSurfaces.push({
  id:'dining-table', label:'Dining table', labelZh:'餐桌', y:75,
  bounds:{minX:-90,maxX:90,minZ:-50,maxZ:30}, colliderName:'dining table top',
});

const materialCache=new Map(), boxCache=new Map();
function mat(color,roughness=.72,metalness=0){const key=`${color}-${roughness}-${metalness}`;if(!materialCache.has(key))materialCache.set(key,new THREE.MeshStandardMaterial({color,roughness,metalness}));return materialCache.get(key)}
function roundedBoxGeometry(w,h,d,r=2){
  r=Math.min(r,w/2-.01,h/2-.01,d/2-.01);if(r<=.01)return new THREE.BoxGeometry(w,h,d);
  const key=[w,h,d,r].join(',');if(boxCache.has(key))return boxCache.get(key);
  const geo=new THREE.BoxGeometry(w,h,d,4,4,4),p=geo.attributes.position;
  const inner=new THREE.Vector3(w/2-r,h/2-r,d/2-r),v=new THREE.Vector3(),q=new THREE.Vector3(),n=new THREE.Vector3();
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);q.set(Math.max(-inner.x,Math.min(inner.x,v.x)),Math.max(-inner.y,Math.min(inner.y,v.y)),Math.max(-inner.z,Math.min(inner.z,v.z)));n.copy(v).sub(q).normalize();v.copy(q).addScaledVector(n,r);p.setXYZ(i,v.x,v.y,v.z)}
  geo.computeVertexNormals();boxCache.set(key,geo);return geo;
}
function mesh(geo,color,parent,pos=[0,0,0],roughness=.72,metalness=0){const o=new THREE.Mesh(geo,typeof color==='object'?color:mat(color,roughness,metalness));o.position.fromArray(pos);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
function box(parent,size,pos,color,r=1.5){return mesh(roundedBoxGeometry(...size,r),color,parent,pos)}
function cyl(parent,rt,rb,h,pos,color,segments=32){return mesh(new THREE.CylinderGeometry(rt,rb,h,segments),color,parent,pos)}
function sphere(parent,r,pos,color,scale=[1,1,1],segments=20){const s=mesh(new THREE.SphereGeometry(r,segments,12),color,parent,pos);s.scale.fromArray(scale);return s}
function ring(parent,r,t,pos,color,rotation=[Math.PI/2,0,0],arc=Math.PI*2){const o=mesh(new THREE.TorusGeometry(r,t,8,40,arc),color,parent,pos);o.rotation.set(...rotation);return o}
function rod(parent,a,b,r,color){const from=new THREE.Vector3(...a),to=new THREE.Vector3(...b),delta=to.clone().sub(from);const o=cyl(parent,r,r,delta.length(),from.clone().add(to).multiplyScalar(.5).toArray(),color,12);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());return o}
function group(parent,pos=[0,0,0],rot=0){const g=new THREE.Group();g.position.fromArray(pos);g.rotation.y=rot;parent.add(g);return g}
function collider(list,name,center,size){list.push({name,center:[...center],size:[...size]})}
function block(parent,list,name,size,pos,color,r=1.5){const o=box(parent,size,pos,color,r);o.name=name;o.userData.colliderName=name;collider(list,name,pos,size);return o}

function textSprite(text,color='#56647a',background='rgba(255,255,255,0)',size=[66,18]){
  if(typeof document==='undefined')return new THREE.Group();
  const c=document.createElement('canvas');c.width=512;c.height=128;const ctx=c.getContext('2d');ctx.fillStyle=background;ctx.fillRect(0,0,c.width,c.height);ctx.font='700 45px system-ui, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(text,256,64);const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true,depthWrite:false}));s.scale.set(...size,1);return s;
}
function wallLabel(parent,text,pos,color='#63758d'){const s=textSprite(text,color);s.position.fromArray(pos);parent.add(s);return s}
function floor(parent,list,info){
  const b=info.floorBounds,w=b.maxX-b.minX,d=b.maxZ-b.minZ;
  block(parent,list,'floor',[w,6,d],[(b.minX+b.maxX)/2,-3,(b.minZ+b.maxZ)/2],info.id==='garden'?'#d4d6bf':info.id==='bedroom'?'#dec4a9':'#e7e7df',0);
  // Flush floor finishes: these lines are decoration, not raised task mats.
  const points=[];
  const step=info.id==='bedroom'?20:info.id==='garden'?50:60;
  for(let x=b.minX+step;x<b.maxX;x+=step)points.push(new THREE.Vector3(x,.012,b.minZ),new THREE.Vector3(x,.012,b.maxZ));
  if(info.id!=='bedroom')for(let z=b.minZ+step;z<b.maxZ;z+=step)points.push(new THREE.Vector3(b.minX,.012,z),new THREE.Vector3(b.maxX,.012,z));
  else for(let row=0,x=b.minX;x<b.maxX;x+=step,row++)for(let z=b.minZ+60+(row%3)*30;z<b.maxZ;z+=90)points.push(new THREE.Vector3(x,.014,z),new THREE.Vector3(Math.min(x+step,b.maxX),.014,z));
  parent.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:info.id==='bedroom'?'#bca080':'#bfc5bc',transparent:true,opacity:.45})));
  box(parent,[w+6,3,d+6],[(b.minX+b.maxX)/2,-7.5,(b.minZ+b.maxZ)/2],info.id==='garden'?'#a6b594':'#ced7d7',1);
}
function roomWalls(parent,list,info){
  if(info.id==='garden')return;
  const b=info.floorBounds,w=b.maxX-b.minX,d=b.maxZ-b.minZ,h=260;
  const color=info.id==='bedroom'?'#e9dfe9':info.id==='classroom'?'#dce8e8':'#e7e8e3';
  block(parent,list,'back wall',[w,h,8],[0,h/2,b.minZ-4],color,.5);
  block(parent,list,'left wall',[8,h,d],[b.minX-4,h/2,0],color,.5);
  box(parent,[w,7,1],[0,3.5,b.minZ+.5],'#fdfbf5',.2);box(parent,[1,7,d],[b.minX+.5,3.5,0],'#fdfbf5',.2);
  box(parent,[w+8,3,10],[-2,h+1.5,b.minZ-4],'#fafaf5',.5);box(parent,[10,3,d],[b.minX-4,h+1.5,0],'#fafaf5',.5);
}
function windowPanel(parent,pos,w=110,h=90){
  const g=group(parent,pos);box(g,[w+8,h+8,4],[0,0,0],'#fbfaf6',.7);box(g,[w,h,1],[0,0,2.5],'#c4dfed',0);
  box(g,[2,h,2],[0,0,3.5],'#f8f8f3',.2);box(g,[w,2,2],[0,0,3.5],'#f8f8f3',.2);box(g,[w+14,3,10],[0,-h/2-4,5],'#fbfaf6',.5);return g;
}
function plant(parent,pos,scale=1,color='#5d9670'){
  const g=group(parent,pos);g.scale.setScalar(scale);cyl(g,13,10,19,[0,9.5,0],'#ce9170');cyl(g,13.5,13.5,3,[0,18,0],'#d99e7b');cyl(g,11.5,11.5,1,[0,19,0],'#5e4b37');
  rod(g,[0,20,0],[0,54,0],1.2,'#60815b');
  for(let i=0;i<6;i++){const a=i*2.39996,yy=24+i*4;const leaf=sphere(g,8,[Math.cos(a)*8,yy+3,Math.sin(a)*8],i%2?color:'#7ca276',[1.55,.32,.66],12);leaf.rotation.y=-a;leaf.rotation.z=(i%2?.45:-.4);rod(g,[0,yy,0],[Math.cos(a)*8,yy+3,Math.sin(a)*8],.55,'#60815b')}
  return g;
}
function book(parent,pos,size,color,rot=0){const g=group(parent,pos,rot);box(g,size,[0,0,0],color,.3);box(g,[size[0]-1,size[1]-.5,size[2]-1],[.3,0,0],'#f8f4e8',.1);box(g,[1,size[1]+.1,size[2]+.1],[-size[0]/2+.3,0,0],color,.1);return g}
function table(parent,list,name,x,z,w,d,top,color='#c6a47c',legColor='#887562',thickness=3,legWidth=5){
  block(parent,list,name+' top',[w,thickness,d],[x,top-thickness/2,z],color,.4);
  const legH=top-thickness;
  for(const sx of [-1,1])for(const sz of [-1,1])block(parent,list,name+` leg ${sx} ${sz}`,[legWidth,legH,legWidth],[x+sx*(w/2-6),legH/2,z+sz*(d/2-6)],legColor,.2);
}
function chair(parent,list,name,x,z,seatTop=45,color='#809c98',side=0,backSign=-1){
  block(parent,list,name+' seat',[40,3,40],[x,seatTop-1.5,z],color,1);
  block(parent,list,name+' back',side?[3,40,40]:[40,40,3],[x+(side?side*18:0),seatTop+20,z+(side?0:backSign*18)],color,1);
  for(const sx of [-1,1])for(const sz of [-1,1])block(parent,list,name+` leg ${sx} ${sz}`,[3,seatTop-3,3],[x+sx*16,(seatTop-3)/2,z+sz*16],'#7e847d',.2);
}
function goalOutline(parent,info){
  const [x,,z]=info.target,[w,,d]=info.targetSize,y=info.targetSurfaceY+.06;
  const points=[[x-w/2,y,z-d/2],[x+w/2,y,z-d/2],[x+w/2,y,z+d/2],[x-w/2,y,z+d/2]].map(p=>new THREE.Vector3(...p));
  const outline=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:'#48a77a',transparent:true,opacity:.9}));outline.name='destination-outline';outline.userData.surfaceY=info.targetSurfaceY;parent.add(outline);
}
function container(parent,list,name,x,z,w,d,floorTop,wallTop,color,thickness=2){
  block(parent,list,name+' floor',[w,floorTop,d],[x,floorTop/2,z],color,.3);
  const h=wallTop-floorTop;
  for(const side of [-1,1]){
    block(parent,list,name+' side '+side,[thickness,h,d],[x+side*(w-thickness)/2,floorTop+h/2,z],color,.4);
    block(parent,list,name+' end '+side,[w-2*thickness,h,thickness],[x,floorTop+h/2,z+side*(d-thickness)/2],color,.4);
  }
}
function kitchen(parent,list){
  windowPanel(parent,[30,165,-207],110,90);
  block(parent,list,'kitchen cabinets',[290,87,60],[-35,43.5,-178],'#eee9df',.6);
  block(parent,list,'kitchen counter top',[294,3,64],[-35,88.5,-178],'#c2ac92',.5);
  for(let x=-150;x<=90;x+=60){box(parent,[56,72,1.5],[x,42,-147.3],x===-150?'#74968b':'#e4ded3',.5);box(parent,[17,1.7,2],[x,69,-145.5],'#8b8173',.3)}
  // The sink and hob are flush with the 900 mm high worktop.
  box(parent,[49,.6,39],[-15,90.3,-178],'#a8b5b8',3);box(parent,[41,.7,31],[-15,90.7,-178],'#74909a',3);
  rod(parent,[-15,90,-199],[-15,112,-199],1.2,'#bdc9c9');rod(parent,[-15,112,-199],[-15,112,-184],1.2,'#bdc9c9');rod(parent,[-15,112,-184],[-15,106,-184],1.2,'#bdc9c9');collider(list,'sink faucet',[-15,101,-191.5],[2.4,24,17.4]);
  box(parent,[59,1,51],[-120,90.5,-178],'#38414a',1);for(const x of [-135,-105])for(const z of [-191,-165])ring(parent,7,.7,[x,91.4,z],'#69727a');
  box(parent,[51,42,2],[-120,37,-146],'#3c434a',1);box(parent,[40,29,1],[-120,36,-144.7],'#586574',.7);box(parent,[34,2,3],[-120,62,-144],'#bfc5c7',.4);
  for(const x of [-150,-85]){block(parent,list,'upper cabinet '+x,[60,65,32],[x,182.5,-194],'#ebeee6',.7);box(parent,[1.5,16,2],[x+21,166,-176.5],'#8e9c91',.2)}
  block(parent,list,'refrigerator',[70,180,70],[180,90,-173],'#c2d1ce',1.5);box(parent,[66,71,2],[180,140,-137],'#d7e1df',1);box(parent,[66,99,2],[180,52,-137],'#d7e1df',1);box(parent,[2,26,3],[156,137,-134.5],'#7f9996',.4);box(parent,[2,30,3],[156,72,-134.5],'#7f9996',.4);
  // 1800 × 800 mm dining table. The front approach is kept free for the robot.
  table(parent,list,'dining table',0,-10,180,80,75,'#ceb18d','#947b61',3,6);
  chair(parent,list,'dining chair left',-54,-83,45,'#91a99e');chair(parent,list,'dining chair right',54,-83,45,'#91a99e');
  // Serving tray rests directly on the table, with a 2 mm base and 5 mm lip.
  block(parent,list,'serving tray floor',[50,2,35],[50,76,-10],'#91b49a',.3);
  for(const side of [-1,1]){block(parent,list,'serving tray side '+side,[2,5,35],[50+side*24,79.5,-10],'#759a80',.3);block(parent,list,'serving tray end '+side,[46,5,2],[50,79.5,-10+side*16.5],'#759a80',.3)}
  wallLabel(parent,'KITCHEN',[40,240,-203],'#577e73');
}
function bedroom(parent,list){
  windowPanel(parent,[91,165,-197],110,90);
  // A 1000 × 2000 mm single bed fits against the rear wall, head to the wall.
  block(parent,list,'bed frame',[100,32,200],[-145,16,-90],'#aa9280',1.4);
  block(parent,list,'bed headboard',[104,90,5],[-145,45,-192.5],'#bba3b4',1.5);
  block(parent,list,'bed mattress',[98,16,196],[-145,40,-90],'#f3eee7',3);
  block(parent,list,'bed blanket',[98,3,139],[-145,49.5,-62.5],'#b0a7c8',1.5);
  block(parent,list,'bed pillow',[66,8,40],[-145,52,-159],'#faf4ec',3);
  for(let x=-184;x<-98;x+=13)box(parent,[1,.15,137],[x,51.08,-62.5],'#c8bfd9',.1);
  block(parent,list,'nightstand',[40,50,40],[-66,25,-167],'#c7ad91',.7);box(parent,[35,17,1],[-66,35,-146.5],'#ddc2a2',.4);sphere(parent,1.1,[-66,35,-145],'#927a65');
  cyl(parent,8,8,1.5,[-66,50.75,-167],'#8c8796');rod(parent,[-66,51,-167],[-66,71,-167],1,'#a09aa6');cyl(parent,9,13,15,[-66,78.5,-167],'#f2dfb8');collider(list,'bedside lamp',[-66,68,-167],[26,36,26]);
  // A low laundry bench at the foot of the bed: source bundle overhangs its front edge.
  table(parent,list,'laundry bench',-145,75,100,35,45,'#c3a8ae','#a68b8c',4,5);
  block(parent,list,'wardrobe',[60,200,100],[-180,100,145],'#ddcfbf',.8);
  for(const z of [120,170]){box(parent,[1,190,47],[-149,101,z],'#e9ded0',.4);box(parent,[2,18,1.5],[-147.5,105,z+(z===120?17:-17)],'#9a8b7d',.2)}
  table(parent,list,'bedroom desk',125,-164,120,60,74,'#d2b796','#9f8970',3,5);
  chair(parent,list,'bedroom desk chair',125,-104,44,'#b6a2b8',0,1);
  book(parent,[95,76,-168],[21,4,29],'#7799b8');book(parent,[98,79.5,-169],[19,3,26],'#d5a77e');collider(list,'desk books',[97,77.5,-169],[25,7,30]);
  plant(parent,[163,74,-178],.45);collider(list,'desk plant pot',[163,78.5,-178],[12,9,12]);
  // Keep the basket against the back wall, in the gap between the nightstand and desk.
  const [basketX,,basketZ]=SCENARIOS.bedroom.target;
  container(parent,list,'laundry basket',basketX,basketZ,45,35,2,45,'#c4ad88');
  // Shallow weave marks remain within the solid, explicitly modelled basket walls.
  for(let y=7;y<43;y+=5){box(parent,[40,.5,.15],[basketX,y,basketZ+17.55],'#a18e71',0);box(parent,[.15,.5,30],[basketX+22.55,y,basketZ],'#a18e71',0)}
  wallLabel(parent,'BEDROOM',[90,240,-193],'#8e779e');
}
function classroom(parent,list){
  block(parent,list,'teaching board',[240,100,5],[-30,165,-257.5],'#a18a6d',.6);box(parent,[232,92,1],[-30,165,-254.5],'#426f65',.4);block(parent,list,'board ledge',[245,3,9],[-30,113.5,-254],'#baa488',.3);
  for(let i=0;i<3;i++)box(parent,[66-i*10,.6,.3],[-90+i*4,193-i*13,-253.7],'#c9dcd0',0);
  const triangle=new THREE.BufferGeometry().setFromPoints([[15,142,-253.7],[57,142,-253.7],[36,184,-253.7],[15,142,-253.7]].map(v=>new THREE.Vector3(...v)));parent.add(new THREE.Line(triangle,new THREE.LineBasicMaterial({color:'#dfdba8'})));
  // Eight individual 600 × 450 mm desks, 720 mm high; 700 mm clear side aisles.
  for(const [row,z] of [-80,70].entries())for(const [col,x] of [-190,-60,70,200].entries()){
    const i=row*4+col;table(parent,list,'school desk '+i,x,z,60,45,72,'#d9b780','#657b88',2.5,3);
    // Chairs face the board: their backrests sit behind the seat, towards +Z.
    chair(parent,list,'school chair '+i,x,z+48,43,'#76a2b5',0,1);
    book(parent,[x-13,73.5,z],[16,3,22],i%2?'#cc9277':'#7b91bd');collider(list,'school book '+i,[x-13,73.5,z],[16,3,22]);
    box(parent,[18,.2,24],[x+15,72.13,z],'#fbf7ec',.1);rod(parent,[x+10,72.5,z-7],[x+20,72.5,z+7],.35,'#ddb254');
  }
  table(parent,list,'teacher desk',175,-207,120,60,74,'#c3a479','#7d7569',3,5);
  // Open cubby shelf, with true side and horizontal boards rather than a solid block.
  for(const z of [-35,85])block(parent,list,'cubby side '+z,[36,110,3],[-279,55,z],'#cdb795',.4);
  block(parent,list,'cubby back',[3,110,123],[-298.5,55,25],'#c5ac88',.3);
  for(const y of [2,38,74,110])block(parent,list,'cubby shelf '+y,[40,3,123],[-279,y,25],'#d6bd98',.3);
  for(const z of [-4,34])block(parent,list,'cubby divider '+z,[38,106,2],[-279,55,z],'#cdb795',.3);
  for(const [i,z] of [-20,15,56].entries())for(let k=0;k<3;k++)box(parent,[20,25+k*2,5],[-271,52+k,z+k*5],['#90b5a8','#dbb575','#879fc3'][i],.3);
  cyl(parent,15,15,2,[218,190,-258],'#f3f2e7').rotation.x=Math.PI/2;ring(parent,14,1,[218,190,-256.4],'#84948e',[0,0,0]);rod(parent,[218,190,-255],[218,199,-255],.5,'#5d6e69');rod(parent,[218,190,-255],[225,187,-255],.5,'#5d6e69');
  container(parent,list,'recycling bin',250,155,35,35,2,45,'#68a294');
  const recycle=textSprite('RECYCLE','#e3f0e8','rgba(0,0,0,0)',[30,7]);recycle.position.set(250,27,172.7);parent.add(recycle);
  wallLabel(parent,'CLASSROOM',[-30,242,-252],'#4e7e85');
}
function plantStand(parent,list,which,x,z,top){
  const color=which==='target'?'#a5bca1':'#b79872';
  // Two narrow central longitudinal slats carry the pot. Outer perimeter rails
  // brace the stand; the slots at x=±11 mm accept fork tines without intersecting
  // its real supporting structure. Each part is both visible and collidable.
  for(const side of [-1,1]){
    block(parent,list,`plant stand ${which} rail ${side<0?'left':'right'}`,[4,5,50],[x+side*6,top-2.5,z],color,.25);
    block(parent,list,`plant stand ${which} outer rail ${side}`,[4,5,50],[x+side*23,top-2.5,z],color,.25);
    for(const end of [-1,1])block(parent,list,`plant stand ${which} leg ${side} ${end}`,[4,top-5,4],[x+side*23,(top-5)/2,z+end*21],color,.25);
    for(const end of [-1,1])block(parent,list,`plant stand ${which} slat cleat ${side} ${end}`,[4,6,4],[x+side*6,top-8,z+end*21],color,.2);
    // End braces are lower than the fork entry plane by 9 mm.
    block(parent,list,`plant stand ${which} cross brace ${side}`,[50,4,4],[x,top-13,z+side*21],color,.25);
  }
}
function garden(parent,list){
  // 1.5 m rear fence and matching side fence define the garden boundary.
  for(let x=-288;x<=288;x+=24)box(parent,[18,150,5],[x,75,-257.5],'#d4c0a0',.7);
  for(const y of [40,115])box(parent,[600,7,7],[0,y,-253.5],'#b69a75',.4);collider(list,'garden back fence',[0,75,-257.5],[600,150,5]);
  for(let z=-248;z<=248;z+=24)box(parent,[5,150,18],[-297.5,75,z],'#d4c0a0',.7);
  for(const y of [40,115])box(parent,[7,7,520],[-293.5,y,0],'#b69a75',.4);collider(list,'garden side fence',[-297.5,75,0],[5,150,520]);
  // A 2.4 × .9 m raised bed is set back from the 1.2 m work aisle.
  block(parent,list,'raised garden bed',[240,45,90],[-120,22.5,-195],'#9f7551',.6);box(parent,[230,1,80],[-120,45.5,-195],'#705b42',.4);
  for(const x of [-205,-140,-75])for(const z of [-218,-173]){
    rod(parent,[x,46,z],[x,91,z],.65,'#71935e');for(let i=0;i<4;i++){const a=i*2.4;const leaf=sphere(parent,7,[x+Math.cos(a)*6,62+i*7,z+Math.sin(a)*6],'#7ca36e',[1,.25,.6],12);leaf.rotation.y=-a}
  }
  for(const x of [-205,-140]){rod(parent,[x,45,-218],[x,135,-218],.9,'#b3a080');for(let i=0;i<3;i++)sphere(parent,3,[x+6,77+i*15,-214],'#d98a5c')}
  table(parent,list,'potting bench',180,-201,150,60,90,'#b29472','#927650',4,5);
  block(parent,list,'potting bench shelf',[138,3,49],[180,30,-201],'#a88b66',.4);
  plant(parent,[225,90,-210],.7);collider(list,'potting bench plant pot',[225,97,-210],[19,14,19]);
  cyl(parent,12,9,18,[143,99,-211],'#bc8766');collider(list,'spare terracotta pot',[143,99,-211],[24,18,24]);
  const info=SCENARIOS.garden;
  plantStand(parent,list,'source',info.source[0],info.source[2],info.sourceSurfaceY);
  plantStand(parent,list,'target',info.target[0],info.target[2],info.targetSurfaceY);
  // A watering can and hose are parked beside the beds, outside the central aisle.
  cyl(parent,14,13,24,[249,12,100],'#75a1a0');rod(parent,[261,12,100],[280,28,100],2.3,'#75a1a0');ring(parent,11,1.6,[238,23,100],'#75a1a0',[0,0,0],Math.PI*1.6);collider(list,'watering can',[259,15,100],[46,30,28]);
  const hosePts=[];for(let i=0;i<=60;i++){const a=i/60*Math.PI*5;hosePts.push(new THREE.Vector3(-254+Math.cos(a)*(21-i*.12),1.2,55+Math.sin(a)*(21-i*.12)))}mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hosePts),64,1.2,6,false),'#7d9c76',parent);collider(list,'coiled hose',[-254,1.2,55],[44,2.4,44]);
  plant(parent,[-255,0,185],1.25);collider(list,'ornamental pot',[-255,12,185],[34,24,34]);
  wallLabel(parent,'GARDEN',[45,173,-253],'#628565');
}

export function createObjectVisual(id){
  if(!Object.hasOwn(SCENARIOS,id))id='kitchen';
  const g=new THREE.Group();g.name='mission-object';g.userData.scenario=id;
  if(id==='kitchen'){
    const {radius:r,height:h,baseThickness:b,wallThickness:t,handle}=SCENARIOS.kitchen.bodyGeometry;
    // Open cup, including its inner wall and rim: the aperture is not painted on.
    mesh(new THREE.CylinderGeometry(r,r,h,32,1,true),'#edb477',g);
    const innerMat=mat('#dfaa75').clone();innerMat.side=THREE.BackSide;
    mesh(new THREE.CylinderGeometry(r-t,r-t,h-b,32,1,true),innerMat,g,[0,b/2,0]);
    cyl(g,r,r,b,[0,-h/2+b/2,0],'#edb477');
    const lip=mesh(new THREE.RingGeometry(r-t,r,32),'#f5d09e',g,[0,h/2,0]);lip.rotation.x=-Math.PI/2;
    ring(g,handle.radius,handle.tube,handle.center,'#e6a86b',[0,0,0]);
  }else if(id==='bedroom'){
    box(g,[16,8,10],[0,0,0],'#cfabc0',1);
    for(const x of [-5,-2,1,4])box(g,[.7,8,9.3],[x,0,0],'#e4c7d5',.3);
  }else if(id==='classroom'){
    const geo=new THREE.IcosahedronGeometry(6,2);const ball=mesh(geo,new THREE.MeshStandardMaterial({color:'#f7efd9',flatShading:true,roughness:.9}),g);ball.rotation.set(.1,.7,.2);
    ball.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo,12),new THREE.LineBasicMaterial({color:'#d6ccb8',transparent:true,opacity:.34})));
  }else{
    const b=SCENARIOS.garden.bodyGeometry;
    cyl(g,b.topRadius,b.bottomRadius,b.bodyHeight,[0,b.bodyCenterY,0],'#c4815d');cyl(g,b.rimRadius,b.rimRadius,b.rimHeight,[0,b.rimCenterY,0],'#d89770');cyl(g,13.7,13.7,.3,[0,14.55,0],'#604d39');
    const foliage=group(g);foliage.name='decorative-foliage';foliage.userData.decorative=true;
    rod(foliage,[0,15.2,0],[0,55,0],.7,'#71985f');for(let i=0;i<7;i++){const a=i*2.4,y=23+i*4.5;const l=sphere(foliage,7,[Math.cos(a)*7,y,Math.sin(a)*7],i%2?'#91b277':'#6f9c65',[1.5,.28,.6],12);l.rotation.y=-a;l.rotation.z=.2*Math.cos(a);rod(foliage,[0,y-2,0],[Math.cos(a)*7,y,Math.sin(a)*7],.4,'#71985f')}
  }
  return g;
}

export function createEnvironment(id='kitchen'){
  if(!Object.hasOwn(SCENARIOS,id))id='kitchen';const info=SCENARIOS[id],root=new THREE.Group(),colliders=[];root.name=`environment-${id}`;
  floor(root,colliders,info);roomWalls(root,colliders,info);({kitchen,bedroom,classroom,garden})[id](root,colliders);goalOutline(root,info);
  root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
  return {group:root,colliders,objectVisual:createObjectVisual(id),...info,source:[...info.source],target:[...info.target],targetSize:[...info.targetSize],baseStart:[...info.baseStart],floorBounds:{...info.floorBounds},placementSurfaces:info.placementSurfaces.map(surface=>({...surface,bounds:{...surface.bounds}})),sourceSupportNames:[...info.sourceSupportNames],destinationSupportNames:[...info.destinationSupportNames]};
}
