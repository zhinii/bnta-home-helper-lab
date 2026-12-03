import * as THREE from '../vendor/three.module.js';
import {HOME_BOUNDS} from './world-data.js';
import {batchStaticScene} from '../studio/batch-scene.js';

// Architectural vocabulary follows photographs of renovated Lanman Hutong.
// The surrounding block arrangement is a teaching composition, not a survey.
export const CITY_BOUNDS = Object.freeze({minX:-3500,maxX:3500,minZ:-3350,maxZ:3350});
export const CITY_CONTEXT_INFO = Object.freeze({
  bounds:CITY_BOUNDS,minY:-14,maxY:940,buildingClearance:30,
  accessible:false,scale:'One unit = one centimetre',
  description:'A simplified Beijing neighbourhood around the robot mission area.',
  references:[
    {title:'Lanman Hutong resident flower boxes',url:'https://www.bjxch.gov.cn/xcdt/xxxq/pnidpv988168.html'},
    {title:'Lanman aerial and street photographs · Beijing Planning and Natural Resources',url:'https://xinwen.bjd.com.cn/content/s65262d19e4b03181b530562a.html'},
  ],
});

/** Visual scenery only. No floor regions, physics bodies or task objects are
 * introduced here. The task world keeps its original dimensions and routes. */
export function createCityContext(){
  const group=new THREE.Group();group.name='Surrounding city · view only';
  group.userData.contextScenery=true;group.userData.accessible=false;
  const materials=new Map(),geometries=new Set(),landmarks=[];
  const material=color=>{if(!materials.has(color))materials.set(color,new THREE.MeshStandardMaterial({color,roughness:.96}));return materials.get(color);};
  const boxGeometry=new THREE.BoxGeometry(1,1,1);geometries.add(boxGeometry);
  // Pitched roofs fully cover each house cap. Omitting that hidden face avoids
  // pale wall caps bleeding through roof slopes in the painter-style fallback.
  const houseBodyGeometry=boxGeometry.clone();
  const position=houseBodyGeometry.attributes.position,index=houseBodyGeometry.index,indices=[];
  for(let i=0;i<index.count;i+=3){const face=[index.getX(i),index.getX(i+1),index.getX(i+2)];if(!face.every(v=>position.getY(v)>.49))indices.push(...face);}
  houseBodyGeometry.setIndex(indices);houseBodyGeometry.clearGroups();geometries.add(houseBodyGeometry);
  const roofGeometry=new THREE.BufferGeometry();
  roofGeometry.setAttribute('position',new THREE.Float32BufferAttribute([
    -.5,0,-.5,.5,0,-.5,.5,0,.5,-.5,0,.5,-.5,1,0,.5,1,0,
  ],3));
  roofGeometry.setIndex([0,4,5,0,5,1,3,2,5,3,5,4,0,3,4,1,5,2,0,1,2,0,2,3]);roofGeometry.computeVertexNormals();geometries.add(roofGeometry);
  const cylinderGeometry=new THREE.CylinderGeometry(1,1,1,7);geometries.add(cylinderGeometry);
  const crownGeometry=new THREE.IcosahedronGeometry(1,0);geometries.add(crownGeometry);
  function add(geometry,size,p,color,name='',parent=group){const m=new THREE.Mesh(geometry,material(color));m.position.fromArray(p);m.scale.fromArray(size);m.name=name;m.castShadow=false;m.receiveShadow=true;parent.add(m);return m;}
  const cube=(size,p,color,name='',parent=group)=>add(boxGeometry,size,p,color,name,parent);
  const roof=(w,d,rise,p,color='#48535b',parent=group)=>add(roofGeometry,[w,rise,d],p,color,'Grey pitched roof',parent);
  const cylinder=(r,h,p,color,parent=group)=>add(cylinderGeometry,[r,h,r],p,color,'',parent);
  function tree(x,z,size=1){
    const g=new THREE.Group();g.position.set(x,0,z);g.scale.setScalar(size);group.add(g);
    cylinder(10,370,[0,185,0],'#9b9483',g);
    add(crownGeometry,[135,165,130],[0,465,0],'#98aa91','Street-tree canopy',g);
    add(crownGeometry,[110,125,110],[95,440,10],'#a9b59c','Street-tree canopy',g);
  }
  function planter(x,z,alongX=true){
    const size=alongX?[95,45,36]:[36,45,95];cube(size,[x,22,z],'#717c75','Resident flower box');
    cube([size[0]-6,4,size[2]-6],[x,47,z],'#7c846c');
    for(const n of[-1,0,1]){
      const px=x+(alongX?n*27:0),pz=z+(alongX?0:n*27);
      add(crownGeometry,[18,16,17],[px,61,pz],'#819b7a');
      cube([9,5,9],[px+5,73,pz+2],n===0?'#c8ada3':'#c7b987');
    }
  }
  function facade(x,z,w,h,side,color='#a5aaa4',shop=false){
    // North/south facade with doors and small timber-framed windows.
    const edge=z+side*3;
    for(const dx of[-w*.28,w*.28]){
      cube([60,78,4],[x+dx,h*.58,edge],'#748487','Window');
      cube([66,4,7],[x+dx,h*.58+41,edge],'#c1c1b3');
      cube([4,78,7],[x+dx,h*.58,edge],'#aeb2a7');
      cube([60,4,7],[x+dx,h*.58,edge],'#aeb2a7');
    }
    cube([72,188,6],[x,94,edge],shop?'#7d6f60':'#69433b','Timber door');
    cube([4,180,7],[x,94,edge+side*2],'#af9580');
    cube([96,12,25],[x,198,edge],'#858a83','Door canopy');
    if(shop){cube([w-30,11,12],[x,h-14,edge],'#9e7264','Red shopfront trim');cube([128,32,7],[x,228,edge],'#637e7a','Small shop sign');for(let i=-2;i<=2;i++)cube([10,5,1],[x+i*18,228,edge+side*4],'#d5d4bc');}
  }
  function house(x,z,w,d,h=275,doorSide=1,variant=0){
    const walls=['#989b98','#bcb9ae','#8b9394'][variant%3];
    add(houseBodyGeometry,[w,h,d],[x,h/2,z],walls,'Courtyard house');
    roof(w+32,d+32,70,[x,h,z]);
    for(const side of[-1,1]){
      for(let y=20;y<h;y+=40)cube([w,.8,1],[x,y,z+side*(d/2+.6)],'#777e7e','Masonry course');
      cube([w+35,11,14],[x,h-3,z+side*(d/2+12)],'#36424b','Eave shadow');
    }
    cube([w+38,8,11],[x,h+72,z],'#777e7a','Roof ridge');
    // Sparse tile ribs are large enough to read at neighbourhood scale.
    for(let dx=-w/2+45;dx<w/2;dx+=85){
      const a=cube([3,3,Math.hypot(d/2+16,70)],[x+dx,h+35,z-(d+32)/4],'#90958d');a.rotation.x=-Math.atan2(70,d/2+16);
      const b=cube([3,3,Math.hypot(d/2+16,70)],[x+dx,h+35,z+(d+32)/4],'#90958d');b.rotation.x=Math.atan2(70,d/2+16);
    }
    facade(x,z+doorSide*d/2,w,h,doorSide,walls,variant===2);
    landmarks.push({kind:'house',bounds:{minX:x-w/2-16,maxX:x+w/2+16,minZ:z-d/2-16,maxZ:z+d/2+16},height:h+76});
  }
  function wall(size,p){cube(size,p,'#a7ada5','Courtyard boundary wall');cube([size[0]+3,7,size[2]+3],[p[0],p[1]+size[1]/2+3,p[2]],'#7c8983','Wall cap');}
  function courtyard(cx,cz,variant=0){
    // 13 × 12m compound: a north hall and two flanking homes around a garden.
    cube([1300,3,1200],[cx,-3,cz],'#c6c2b8','Enclosed courtyard paving');
    house(cx,cz-420,1150,340,275,1,variant);
    house(cx-470,cz+70,280,580,255,1,(variant+1)%3);
    house(cx+470,cz+70,280,580,255,1,(variant+2)%3);
    for(const sx of[-1,1])wall([485,190,17],[cx+sx*393,95,cz+570]);
    for(const sx of[-1,1]){wall([17,190,1200],[cx+sx*650,95,cz]);cube([22,225,25],[cx+sx*150,112,cz+570],'#a6ada4');}
    roof(350,115,40,[cx,220,cz+570],'#7e8882');
    cube([110,188,8],[cx-90,94,cz+572],'#986f61','Courtyard gate');
    cube([110,188,8],[cx+90,94,cz+572],'#986f61','Courtyard gate');
    planter(cx-230,cz+470);planter(cx+230,cz+470);
    tree(cx-120,cz+20,.75);
    cube([145,42,42],[cx+190,21,cz+200],'#a5a18b','Resident bench');
    landmarks.push({kind:'courtyard',bounds:{minX:cx-660,maxX:cx+660,minZ:cz-600,maxZ:cz+630}});
  }
  function midrise(x,z,w,d,floors=3){
    const h=floors*285;
    cube([w,h,d],[x,h/2,z],'#b8beb5','Distant residential block');
    cube([w+12,18,d+12],[x,h+7,z],'#929e97','Flat roof');
    if(x<0&&z<0)for(let xx=-w/2+80;xx<w/2-45;xx+=100)for(let zz=-d/2+90;zz<d/2-45;zz+=130){const panel=cube([82,5,110],[x+xx,h+35,z+zz],'#7c999e','Roof solar panel');panel.rotation.x=-.18;}
    for(const side of[-1,1])for(let floor=0;floor<floors;floor++)for(let xx=-w/2+75;xx<w/2;xx+=130){
      cube([59,94,5],[x+xx,144+floor*285,z+side*(d/2+3)],'#8d9d9c');
      cube([65,7,20],[x+xx,94+floor*285,z+side*(d/2+10)],'#c4c6b6');
    }
    landmarks.push({kind:'distant-block',bounds:{minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2},height:h+16});
  }
  // Four pavement panels surround, rather than paint over, the mission district.
  const b=CITY_BOUNDS,h=HOME_BOUNDS;
  cube([b.maxX-b.minX,5,h.minZ-b.minZ],[0,-11,(b.minZ+h.minZ)/2],'#b8b7ad','Background ground');
  cube([b.maxX-b.minX,5,b.maxZ-h.maxZ],[0,-11,(h.maxZ+b.maxZ)/2],'#b8b7ad','Background ground');
  for(const sign of[-1,1])cube([2850,5,h.maxZ-h.minZ],[sign*2075,-11,70],'#b8b7ad','Background ground');
  // Main north/south neighbourhood streets and connecting east/west streets.
  for(const x of[-2600,2600]){
    cube([520,2,6700],[x,-7,0],'#9fa9a4','Outer city street');
    for(const side of[-1,1])cube([95,4,6700],[x+side*307.5,-6,0],'#bdc3b8','City sidewalk');
    for(let z=-2950;z<3200;z+=240)cube([7,.4,80],[x,-5.7,z],'#d8d9c4');
  }
  for(const z of[-1900,1750]){
    cube([7000,2,350],[0,-7,z],'#a8b0a9','Neighbourhood street');
    for(const side of[-1,1])cube([7000,4,80],[0,-6,z+side*215],'#c2c8bc','Paved footway');
  }
  // Short continuation lanes visually connect the central cutaway to the block.
  cube([360,2,990],[0,-6,-1035],'#b8c1b6','Background lane north');
  cube([500,2,810],[0,-6,1085],'#b8c1b6','Background lane south');
  for(let z=-1450;z<1540;z+=120)if(z<-560||z>700)for(const x of[-120,0,120])cube([.6,.3,110],[x,-4.7,z],'#a8b4ac');
  // Nearby roofscape leaves a generous setback around all mission cameras.
  courtyard(-1650,-540,0);courtyard(1650,-540,1);
  courtyard(-1650,940,2);courtyard(1650,940,0);
  courtyard(-820,-2660,1);courtyard(780,-2660,2);
  house(-900,2670,1050,620,270,-1,2);house(850,2670,1080,620,285,-1,0);
  // Closely adjoining lane frontage makes the mission part of a continuous block.
  for(const side of[-1,1]){
    house(side*835,-180,280,520,245,1,side<0?2:0);
    house(side*830,435,270,420,260,-1,side<0?0:2);
    house(side*470,-775,520,360,250,1,side<0?1:2);
    house(side*510,1080,430,540,260,-1,side<0?2:1);
    planter(side*680,80,false);
  }
  // Only a few low-rise urban blocks, on the distant edge, establish city context.
  midrise(-3130,-2420,570,650,3);midrise(3130,-2420,570,650,3);
  midrise(-3140,2540,560,900,3);midrise(3140,2540,560,900,2);
  for(const x of[-2260,2260])for(const z of[-1420,-700,300,1150,2350])tree(x,z,.9);
  for(const [x,z]of[[-1350,2250],[-500,2250],[600,2250],[1450,2250],[-1350,-1650],[1300,-1650]])tree(x,z,.85);
  // Tall, plain lantern lights and dark flower boxes follow the street photos.
  for(const [x,z]of[[-2290,-1300],[2290,-1300],[-2290,1350],[2290,1350],[450,2230],[-450,-1650]]){cylinder(4,330,[x,165,z],'#78847e');cube([45,5,8],[x+18,327,z],'#78847e');cube([22,34,22],[x+36,305,z],'#c5c8b6');cube([30,7,30],[x+36,326,z],'#78847e');}
  // Small everyday objects belong to scenery, outside the pedestrian mission.
  for(const [x,z]of[[-2180,-1200],[2180,-1200],[-2180,1550],[2180,1550]])planter(x,z,false);
  for(const [x,z,color]of[[-2600,-1050,'#a3afb1'],[2600,850,'#b1aaa0'],[-2600,2400,'#9aa8a2']]){
    cube([168,63,360],[x,53,z],color,'Parked car on perimeter street');cube([148,58,185],[x,109,z-20],'#839696');
    for(const sx of[-1,1])for(const sz of[-1,1])cube([20,43,43],[x+sx*82,30,z+sz*116],'#737e79');
  }
  // Mission outline is pedagogical, not a physical fence or an added obstacle.
  for(const side of[-1,1]){
    cube([HOME_BOUNDS.maxX-HOME_BOUNDS.minX+14,1,5],[0,-.8,side<0?HOME_BOUNDS.minZ-6:HOME_BOUNDS.maxZ+6],'#3b8e88','Mission area edge');
    cube([5,1,HOME_BOUNDS.maxZ-HOME_BOUNDS.minZ+14],[side<0?HOME_BOUNDS.minX-6:HOME_BOUNDS.maxX+6,-.8,70],'#3b8e88','Mission area edge');
  }
  const batchStats=batchStaticScene(group);
  const usedGeometries=new Set();group.traverse(o=>{if(o.isMesh){o.userData.contextScenery=true;o.userData.accessible=false;o.geometry.userData.contextScenery=true;usedGeometries.add(o.geometry);}});
  // Source primitives are no longer used after batching except in singleton buckets.
  for(const g of geometries)if(!usedGeometries.has(g))g.dispose();
  return {group,bounds:CITY_BOUNDS,landmarks,batchStats,dispose(){group.removeFromParent();usedGeometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());}};
}
