import * as THREE from '../vendor/three.module.js';
import {HOME_COLLIDERS,HOME_TASKS,FLOOR_REGIONS} from './world-data.js';
import {placementRegion} from './placement-region.js?v=home-placement-1';
import {batchStaticScene} from '../studio/batch-scene.js?v=home-startup-2';
export function createHome(){
 const group=new THREE.Group();group.name='Family home';
 const materials=new Map(),geometries=new Set(),cameraShell=[];
 function shell(m,roof=false){m.userData.noBatch=true;m.userData.cameraRoof=roof;m.userData.cameraCastShadow=m.castShadow;m.material=m.material.clone();m.material.side=THREE.DoubleSide;materials.set(`shell-${cameraShell.length}`,m.material);cameraShell.push(m);return m;}
 const mat=(color,extra={})=>{const key=color+JSON.stringify(extra);if(!materials.has(key))materials.set(key,new THREE.MeshStandardMaterial({color,roughness:.82,...extra}));return materials.get(key)};
 function mesh(geometry,color,parent=group,position=[0,0,0],extra={}){geometries.add(geometry);const m=new THREE.Mesh(geometry,mat(color,extra));m.position.fromArray(position);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
 const cube=(size,p,color,parent=group,extra={})=>mesh(new THREE.BoxGeometry(...size),color,parent,p,extra);
 const cylinder=(rt,rb,h,p,color,parent=group)=>mesh(new THREE.CylinderGeometry(rt,rb,h,16),color,parent,p);
 const sphere=(r,p,color,parent=group)=>mesh(new THREE.SphereGeometry(r,10,7),color,parent,p);
 function line(a,b,width,color,parent=group){const delta=new THREE.Vector3(...b).sub(new THREE.Vector3(...a));const m=cylinder(width,width,delta.length(),a,color,parent);m.position.fromArray(a.map((v,i)=>(v+b[i])/2));m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());return m;}
 for(const d of HOME_COLLIDERS){if(d.name==='window plant')continue;const m=cube(d.size,d.center,d.color,group,d.kind==='glass'?{transparent:true,opacity:.23,depthWrite:false}:{});m.name=d.name;if(d.kind==='glass')m.castShadow=false;if(['wall','roof','frame'].includes(d.kind))shell(m,d.kind==='roof');}
 // Distinct room surfaces, plank seams and rugs give scale without hiding objects.
 cube([475,.3,490],[-255,.2,-250],'#c5d0cc');cube([250,.4,260],[375,.3,15],'#c1d1d4');
 for(let x=-490;x<500;x+=35)cube([.55,.2,890],[x,.13,-50],'#bda17c');
 for(let z=-485;z<0;z+=50)cube([475,.2,.5],[-255,.5,z],'#aebfba');
 cube([150,.6,240],[-260,.5,210],'#d9a989');
 cube([166,2,138],[365,65,-315],'#879faa');
 for(const x of[320,408])cube([65,12,42],[x,68,-415],'#f6f2e7');
 for(const z of[165,230,295])cube([102,5,60],[-405,55,z],'#8eafb7');
 cube([70,1,50],[-270,44,215],'#e8ddc4');cube([20,3,28],[-280,46,215],'#cf7765');
 // Windows, cabinet fronts and fixtures make the primitive shapes recognisable.
 for(const x of[-400,330]){for(const dx of[-65,0,65])cube([4,98,5],[x+dx,145,-495],'#f7f3e8');for(const y of[98,145,192])cube([138,4,5],[x,y,-495],'#f7f3e8');}
 for(const x of[-405,-305,-205]){cube([2,72,1],[x,44,-413],'#7c9e9c');cube([20,3,3],[x+35,75,-411],'#5f7375');}
 cube([58,2,45],[-340,95,-455],'#657b81');cube([47,1,34],[-340,96,-455],'#a9c0c6');
 line([-340,95,-475],[-340,111,-475],2,'#708c93');line([-340,111,-475],[-340,111,-457],2,'#708c93');
 for(const x of[-210,-170])for(const z of[-470,-435])cylinder(12,12,1,[x,95,z],'#46565d');
 cube([64,1,1],[-70,130,-404],'#859ca3');cube([3,28,3],[-43,151,-403],'#7c9298');
 cylinder(23,19,9,[345,47,-55],'#faf8ec');cylinder(14,14,1,[345,52,-55],'#738c94');
 cube([40,2,58],[450,83,30],'#7d999e');cube([65,65,2],[498,125,30],'#b5d4da').rotation.y=Math.PI/2;
 for(const z of[-360,-300,-240])cube([5,98,4],[-495,145,z],'#f7f3e8');

 // Pitched roof over the continuous indoor ceiling.
 const roofSlope=Math.atan2(86,535),roofLength=Math.hypot(535,86);
 for(const sign of[-1,1]){const roof=shell(cube([roofLength,10,970],[sign*267.5,318,-50],'#52646b'),true);roof.rotation.z=-sign*roofSlope;}
 for(const z of[-535,435]){const shape=new THREE.Shape();shape.moveTo(-535,275);shape.lineTo(535,275);shape.lineTo(0,361);shape.closePath();shell(mesh(new THREE.ShapeGeometry(shape),'#e4e9e6',group,[0,0,z],{side:THREE.DoubleSide}),true);}
 for(const [x,z]of[[-250,220],[-250,-250],[100,100],[350,-280],[360,30]]){const lamp=cylinder(16,16,3,[x,256,z],'#fff4cf');lamp.material=mat('#fff4cf',{emissive:'#fff4cf',emissiveIntensity:.35});}
 // Sunlight through the side window contrasts with the pot's shaded position.
 // Flat translucent patches are light, not physical obstacles or task markers.
 function lightPatch(points,y,color,opacity){const sh=new THREE.Shape();points.forEach(([x,z],i)=>i?sh.lineTo(x,-z):sh.moveTo(x,-z));sh.closePath();const m=mesh(new THREE.ShapeGeometry(sh),color,group,[0,y,0],{transparent:true,opacity,depthWrite:false,side:THREE.DoubleSide,emissive:color,emissiveIntensity:.25});m.rotation.x=-Math.PI/2;m.castShadow=false;return m;}
 lightPatch([[-489,-363],[-489,-238],[-350,-205],[-350,-330]],.72,'#ffe4a2',.22);
 for(const z of[-345,-294])lightPatch([[-488,z],[-488,z+41],[-368,z+70],[-368,z+29]],.76,'#fff1c5',.18);
 lightPatch([[-388,-167],[-388,-93],[-303,-93],[-303,-167]],.77,'#4d6169',.18);
 // A parcel pictogram repeats the actual brown box, tape and address label.
 function parcelIcon(parent,x,y,z,scale=1){cube([25*scale,18*scale,.4],[x,y,z],'#ba9166',parent);cube([4*scale,18*scale,.5],[x,y,z+.3],'#e8c98b',parent);cube([8*scale,6*scale,.5],[x-6*scale,y-3*scale,z+.6],'#fff6e5',parent);}
 const letters={P:['11110','10001','10001','11110','10000','10000','10000'],A:['01110','10001','10001','11111','10001','10001','10001'],R:['11110','10001','10001','11110','10100','10010','10001'],C:['01111','10000','10000','10000','10000','10000','01111'],E:['11111','10000','10000','11110','10000','10000','11111'],L:['10000','10000','10000','10000','10000','10000','11111'],S:['01111','10000','10000','01110','00001','00001','11110']};
 function blockLabel(text,x,y,z,pixel=1.15){const width=(text.length*6-1)*pixel;[...text].forEach((letter,i)=>letters[letter].forEach((row,r)=>[...row].forEach((on,c)=>{if(on==='1')cube([pixel*.9,pixel*.9,.3],[x-width/2+(i*6+c+.5)*pixel,y+(3-r)*pixel,z],'#33594f');})));}
 cube([56,25,.5],[365,88,155.4],'#f4edda');blockLabel('PARCELS',365,94,155.8,1);parcelIcon(group,365,82,156.1,.65);
 // A smaller delivered box belongs on the lower shelf; the upper shelf is empty.
 cube([3,.4,20.2],[393,34.2,180],'#e3c58f');cube([3,12,.4],[393,28,190.3],'#e3c58f');cube([7,5,.4],[387,26.5,190.6],'#f5ecd9');
 // Another small plant make the window shelf's purpose readable.
 cylinder(9,7,14,[-476,92,-258],'#e4d6bc');cylinder(7.5,7.5,1,[-476,99,-258],'#655541');
 for(const [dx,dz,h]of[[-4,0,17],[3,2,23],[0,-4,20]]){line([-476,99,-258],[-476+dx,99+h,-258+dz],.7,'#5d825e');const leaf=sphere(5,[-476+dx,99+h,-258+dz],'#71956a');leaf.scale.set(.6,1.4,.6);}
 // A modest lawn and fence are scenery only; the house and porch are usable.
 const contextGroup=new THREE.Group();cube([1450,4,1500],[0,-8,70],'#8eae86',contextGroup);
 for(const x of[-650,650]){cube([8,55,1450],[x,20,70],'#d2c5ad',contextGroup);}
 for(const x of[-590,590]){cylinder(8,10,120,[x,50,-440],'#8e7960',contextGroup);sphere(55,[x,145,-440],'#668e70',contextGroup);}
 group.add(contextGroup);
 const guides=new THREE.Group();
 function outline(p,size,color,id){const start=guides.children.length;for(const sign of[-1,1]){cube([size[0],.3,1.3],[p[0],p[1],p[2]+sign*size[1]/2],color,guides);cube([1.3,.3,size[1]],[p[0]+sign*size[0]/2,p[1],p[2]],color,guides);}guides.children.slice(start).forEach(o=>o.userData.taskId=id);}
 for(const t of HOME_TASKS.filter(t=>t.id!=='door')){const r=placementRegion(t);outline([r.center[0],t.scenario.targetSurfaceY+.5,r.center[2]],[r.size[0],r.size[2]],'#d7a44e',t.id);}
 // Door swing guide on the porch; it is a physical hinge, not a teleport.
 const arc=[];for(let i=0;i<=24;i++){const a=i/24*Math.PI/2;arc.push(new THREE.Vector3(45+110*Math.cos(a),.6,400+110*Math.sin(a)));}
 const doorGuide=new THREE.Line(new THREE.BufferGeometry().setFromPoints(arc),new THREE.LineBasicMaterial({color:0xc09253}));doorGuide.userData.taskId='door';guides.add(doorGuide);
 const objects={};
 const bin=new THREE.Group();bin.name='Small empty bin';basket(bin,[30,40,28],2,'#268c7b');
 // A clear recycling mark distinguishes the empty bin from delivery cartons.
 for(const face of[-1,1]){
  cube([13,14,.3],[0,-2,face*14.2],'#d8e8df',bin);
  const points=[[-4,-5],[4,-5],[0,3]];
  for(let i=0;i<3;i++){const a=points[i],b=points[(i+1)%3],dx=b[0]-a[0],dy=b[1]-a[1],n=Math.hypot(dx,dy),end=[b[0]-dx/n,b[1]-dy/n,face*14.5];line([a[0],a[1],face*14.5],end,.65,'#376b5d',bin);const sh=new THREE.Shape();sh.moveTo(0,1.6);sh.lineTo(-1.5,-1);sh.lineTo(1.5,-1);sh.closePath();const head=mesh(new THREE.ShapeGeometry(sh),'#376b5d',bin,[b[0]-dx/n,b[1]-dy/n,face*14.6],{side:THREE.DoubleSide});head.rotation.z=Math.atan2(dy,dx)-Math.PI/2;}
 }
 objects.bin=bin;
 function basket(parent,[w,h,d],t,color,g={}){
  cube([w,t,d],[0,-h/2+t/2,0],color,parent);
  for(const sign of[-1,1])cube([w,h-t,t],[0,t/2,sign*(d-t)/2],color,parent);
  const openingW=g.handleWidth??14,openingH=g.handleHeight??7,handleY=g.handleCenterY??12,lo=handleY-openingH/2,hi=handleY+openingH/2,innerD=d-2*t;
  for(const sign of[-1,1]){
   const x=sign*(w-t)/2;
   cube([t,lo+h/2-t,innerD],[x,(-h/2+t+lo)/2,0],color,parent);
   cube([t,h/2-hi,innerD],[x,(hi+h/2)/2,0],color,parent);
   for(const zs of[-1,1])cube([t,openingH,(innerD-openingW)/2],[x,handleY,zs*(innerD+openingW)/4],color,parent);
  }
  if(!g.handleWidth)for(const z of[-d/2-.1,d/2+.1])for(let x=-10;x<=10;x+=5)cube([.6,h-10,.3],[x,-1,z],'#4b7b6c',parent);
 }

 const plant=new THREE.Group();plant.name='Flower pot';
 cylinder(12,8,22,[0,0,0],'#d57843',plant);cylinder(13,13,2,[0,10,0],'#dc9b70',plant);cylinder(11,11,.5,[0,11,0],'#655541',plant);
 // Healthy flowers are an object to move, not a plant-care problem.
 for(const [x,z,h,color]of[[-4,-2,27,'#f2c34b'],[4,3,33,'#e87991'],[0,-4,38,'#f2d45c']]){
  const curve=new THREE.QuadraticBezierCurve3(new THREE.Vector3(x,11,z),new THREE.Vector3(x-3,h+8,z),new THREE.Vector3(x-1,h+2,z+2));
  const points=curve.getPoints(7);for(let i=1;i<points.length;i++)line(points[i-1].toArray(),points[i].toArray(),.7,'#6f8161',plant);
  const leaf=sphere(4,[x+1,h-10,z],'#88956d',plant);leaf.scale.set(1.5,.4,.65);leaf.rotation.z=-.65;
  const flower=new THREE.Group();flower.position.copy(points.at(-1));flower.rotation.z=.12;plant.add(flower);
  for(let i=0;i<5;i++){const a=i/5*Math.PI*2;const petal=sphere(2.8,[Math.cos(a)*3,0,Math.sin(a)*3],color,flower);petal.scale.y=.5;}sphere(1.7,[0,.3,0],'#c3a66b',flower);
 }
 // A care label gives a sunlight clue without telling the student what to do.
 cube([11,13,.35],[0,1,10.5],'#f5e8bd',plant);
 const sun=cylinder(2.2,2.2,.45,[0,1,10.85],'#d49a30',plant);sun.rotation.x=Math.PI/2;
 for(let i=0;i<8;i++){const a=i*Math.PI/4;line([Math.cos(a)*3,1+Math.sin(a)*3,11.1],[Math.cos(a)*4.7,1+Math.sin(a)*4.7,11.1],.38,'#d49a30',plant);}
 objects.plant=plant;
 const parcel=new THREE.Group();basket(parcel,[32,24,30],1.2,'#d69a45',{handleWidth:25,handleHeight:6,handleCenterY:6});cube([32,1.2,30],[0,11.4,0],'#d69a45',parcel);cube([5,.4,30.3],[0,12.2,0],'#e2c795',parcel);cube([13,10,.4],[0,0,15.2],'#f3ecd9',parcel);objects.parcel=parcel;
 const door=new THREE.Group();door.name='Outward-opening front door';cube([110,200,4],[0,0,0],'#6b9299',door);
 for(const sign of[-1,1]){for(const y of[-52,42])cube([83,65,.7],[0,y,sign*2.4],'#82a4a9',door);cube([12,27,1],[42,-6,sign*3],'#e9c879',door);line([39,-6,sign*4],[48,-6,sign*4],1.5,'#827258',door);}objects.door=door;
 door.traverse(m=>{if(m.isMesh)shell(m);});
 for(const t of HOME_TASKS){const o=objects[t.id];o.position.fromArray(t.source);o.quaternion.fromArray(t.scenario.sourceQuaternion||[0,0,0,1]);o.userData.taskId=t.id;}
 // A consistent, depth-tested cue distinguishes the three pickup objects.
 const highlights=new Map();
 const discoveryCues=new THREE.Group();discoveryCues.name='Movable object cues';
 for(const t of HOME_TASKS.filter(t=>['bin','plant','parcel'].includes(t.id))){
  objects[t.id].userData.movable=true;
  const highlight=[];objects[t.id].traverse(node=>{if(!node.isMesh)return;const material=node.material.clone();node.material=material;materials.set(t.id+':highlight:'+highlight.length,material);highlight.push({material,color:material.color.clone(),emissive:material.emissive.clone(),intensity:material.emissiveIntensity});});highlights.set(t.id,highlight);
  const cue=new THREE.Group();cue.userData.taskId=t.id;cue.position.set(t.source[0],t.scenario.sourceSurfaceY+.8,t.source[2]);
  const radius=Math.max(t.scenario.objectDimensions[0],t.scenario.objectDimensions[2])/2+7;
  const ring=mesh(new THREE.TorusGeometry(radius,.85,6,48),'#19b5aa',cue,[0,0,0],{emissive:'#138c83',emissiveIntensity:.3});ring.rotation.x=-Math.PI/2;ring.castShadow=false;
  const selected=mesh(new THREE.CircleGeometry(radius-2,40),'#19b5aa',cue,[0,-.1,0],{transparent:true,opacity:.16,depthWrite:false,side:THREE.DoubleSide});selected.rotation.x=-Math.PI/2;selected.visible=false;selected.castShadow=false;selected.name='Selected object';
  cue.userData.selected=selected;discoveryCues.add(cue);
 }
 objects.door.userData.movable=false;
 function setDiscovery(visible,found=[],seen=[]){
  discoveryCues.visible=visible;
  for(const cue of discoveryCues.children){const id=cue.userData.taskId,active=visible&&seen.includes(id);cue.visible=active;cue.userData.selected.visible=found.includes(id);
   for(const h of highlights.get(id)){h.material.color.copy(h.color);h.material.emissive.copy(h.emissive);h.material.emissiveIntensity=h.intensity;if(active){h.material.color.lerp(new THREE.Color('#5de5cd'),.22);h.material.emissive.set('#20bca5');h.material.emissiveIntensity=.35;}}
  }
 }
 // Context is returned separately for floor-picking occlusion checks.
 group.remove(contextGroup);batchStaticScene(group);group.add(contextGroup,guides,discoveryCues);
 const allGeometries=new Set(geometries);group.traverse(o=>{if(o.geometry)allGeometries.add(o.geometry)});
 function updateCameraCutaway(enabled,camera,targets=[]){
  const blocked=new Set();
  if(enabled){
   group.updateMatrixWorld(true);door.updateMatrixWorld(true);
   // Rays alone miss a camera inside a solid or very close to its near plane.
   for(const m of cameraShell){if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();const local=m.worldToLocal(camera.position.clone()),bounds=m.geometry.boundingBox.clone().expandByScalar(12);if(bounds.containsPoint(local))blocked.add(m);}
   for(const point of targets){const end=new THREE.Vector3(...point),direction=end.clone().sub(camera.position),ray=new THREE.Raycaster(camera.position,direction.clone().normalize(),0,Math.max(0,direction.length()-2));for(const hit of ray.intersectObjects(cameraShell,false))blocked.add(hit.object);}
  }
  for(const m of cameraShell){m.visible=true;const faded=enabled&&blocked.has(m);m.material.opacity=faded?.1:1;m.material.transparent=faded;m.material.depthWrite=!faded;m.castShadow=!faded&&m.userData.cameraCastShadow;}
 }
 return {group,objects,guides,discoveryCues,setDiscovery,updateCameraCutaway,context:{group:contextGroup},colliders:HOME_COLLIDERS.map(c=>({...c,center:[...c.center],size:[...c.size]})),dispose(){group.removeFromParent();Object.values(objects).forEach(o=>o.removeFromParent());allGeometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());}};
}
