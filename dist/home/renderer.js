import * as THREE from '../vendor/three.module.js';
import {HomeSoftwareRenderer} from './software-renderer.js';
import {frontDoorPose} from './world-data.js';

/** Fit meaningful scene points in the camera at any viewport shape. Unlike a
 * fixed zoom distance, this keeps the two ends of a long lane visible on phones.
 * Points may be arrays or Three vectors. Padding leaves room for task labels. */
export function framePoints(camera, controls, points, {top=false,elevation=1.05,azimuth=.75,padding=1.2,minDistance=160,maxDistance=12000}={}) {
  const list=points.filter(Boolean).map(p=>p.isVector3?p.clone():new THREE.Vector3(...p));
  if(!list.length)return;
  const box=new THREE.Box3().setFromPoints(list),center=box.getCenter(new THREE.Vector3());
  const pitch=Number.isFinite(elevation)&&elevation>0?elevation:1.05;
  const direction=top?new THREE.Vector3(0,1,.0001).normalize():new THREE.Vector3(azimuth,pitch,1).normalize();
  // Keep OrbitControls' fixed world-up convention. A tiny Z offset gives the
  // overhead view a stable north direction without changing that convention.
  camera.up.set(0,1,0);
  const right=new THREE.Vector3().crossVectors(camera.up,direction).normalize();
  const up=new THREE.Vector3().crossVectors(direction,right).normalize();
  const tanV=Math.tan(THREE.MathUtils.degToRad(camera.fov)/2),tanH=tanV*Math.max(.15,camera.aspect);
  let distance=minDistance;
  for(const p of list){const v=p.clone().sub(center),toward=v.dot(direction);distance=Math.max(distance,toward+Math.abs(v.dot(right))*padding/tanH,toward+Math.abs(v.dot(up))*padding/tanV);}
  distance=Math.min(maxDistance,distance);
  camera.position.copy(center).addScaledVector(direction,distance);
  camera.near=.1;camera.far=Math.max(6000,distance+box.getSize(new THREE.Vector3()).length()*2);
  camera.updateProjectionMatrix();
  controls.target.copy(center);
  // A portrait overview can legitimately need a longer orbit distance.
  controls.maxDistance=Math.max(controls.maxDistance||0,distance*1.6);
  controls.update();
  return {center:center.toArray(),distance};
}

export function frameBounds(camera, controls, bounds, options={}) {
  const {minY=0,maxY=220,...view}=options,points=[];
  for(const x of[bounds.minX,bounds.maxX])for(const y of[minY,maxY])for(const z of[bounds.minZ,bounds.maxZ])points.push([x,y,z]);
  return framePoints(camera,controls,points,view);
}

/** Reset each physical object once. Reused watering-can aliases must retain the
 * last completed pose instead of being reset by the next task's source pose. */
export function syncTaskObjects(objects,tasks,results={}, {activeTask=0,complete=false}={}) {
  const physical=new Map();
  tasks.forEach((task,index)=>{
    const key=task.objectKey||task.id,object=objects[task.id]||objects[key];
    if(!object)return;
    if(key==='door'){physical.set(key,{object,pose:frontDoorPose(),water:null});return;}
    if(!physical.has(key))physical.set(key,{object,pose:{position:[...task.source],quaternion:[...(task.scenario.sourceQuaternion||[0,0,0,1])]},water:null});
    const result=results[task.id];
    const pose=result?.objectState?.pose||result?.objectPose||result?.pose;
    if((complete||index<activeTask)&&pose){physical.get(key).pose=pose;physical.get(key).water=result?.objectState?.water||result?.water||null;}
  });
  for(const {object,pose,water}of physical.values()){object.position.fromArray(pose.position);object.quaternion.fromArray(pose.quaternion);updateWaterLevel(object,water);}
  return physical;
}

export function updateWaterLevel(object,water) {
  const level=object?.getObjectByName('water-level');if(!level)return;
  const ratio=water&&Number.isFinite(water.volume)&&water.capacity>0?Math.max(0,Math.min(1,water.volume/water.capacity)):0;
  level.visible=ratio>.0001;level.scale.y=Math.max(.0001,ratio);level.position.y=-9+9*ratio;
}

/** Painter rendering needs smaller faces than a depth-buffer renderer. Split
 * along each triangle's longest edge without changing its surface or normals.
 * Groups and all numeric attributes are retained for ordinary Three meshes. */
export function subdivideForSVG(source,maxEdge=50){
  const position=source.attributes.position;if(!position)return source;
  const index=source.index,count=index?index.count:position.count;
  const start=Math.max(0,source.drawRange.start),end=Math.min(count,start+source.drawRange.count);
  const attributes=Object.entries(source.attributes).filter(([,a])=>!a.isInstancedBufferAttribute);
  const vertex=i=>Object.fromEntries(attributes.map(([name,a])=>[name,Array.from({length:a.itemSize},(_,c)=>a.getComponent(i,c))]));
  const midpoint=(a,b)=>Object.fromEntries(attributes.map(([name])=>[name,a[name].map((v,i)=>(v+b[name][i])/2)]));
  const edge=(a,b)=>a.position.reduce((sum,v,i)=>sum+(v-b.position[i])**2,0);
  const threshold=maxEdge*maxEdge,arrays=Object.fromEntries(attributes.map(([name])=>[name,[]])),groups=[];
  let changed=false,outputCount=0;
  const append=(a,b,c,materialIndex)=>{for(const v of[a,b,c])for(const [name]of attributes)arrays[name].push(...v[name]);const previous=groups.at(-1);if(previous&&previous.materialIndex===materialIndex)previous.count+=3;else groups.push({start:outputCount,count:3,materialIndex});outputCount+=3;};
  const split=(a,b,c,materialIndex,depth=0)=>{
    const lengths=[edge(a,b),edge(b,c),edge(c,a)],longest=Math.max(...lengths);
    if(longest<=threshold||depth>=18){append(a,b,c,materialIndex);return;}
    changed=true;const side=lengths.indexOf(longest);
    if(side===0){const m=midpoint(a,b);split(a,m,c,materialIndex,depth+1);split(m,b,c,materialIndex,depth+1);}
    else if(side===1){const m=midpoint(b,c);split(a,b,m,materialIndex,depth+1);split(a,m,c,materialIndex,depth+1);}
    else{const m=midpoint(c,a);split(a,b,m,materialIndex,depth+1);split(m,b,c,materialIndex,depth+1);}
  };
  for(let i=start;i+2<end;i+=3){const materialIndex=source.groups.find(g=>i>=g.start&&i<g.start+g.count)?.materialIndex??0;split(vertex(index?index.getX(i):i),vertex(index?index.getX(i+1):i+1),vertex(index?index.getX(i+2):i+2),materialIndex);}
  if(!changed)return source;
  const result=new THREE.BufferGeometry();
  for(const[name,a]of attributes)result.setAttribute(name,new THREE.Float32BufferAttribute(arrays[name],a.itemSize,a.normalized));
  if(source.groups.length)for(const g of groups)result.addGroup(g.start,g.count,g.materialIndex);
  result.computeBoundingBox();result.computeBoundingSphere();result.userData.svgSubdivision=true;
  return result;
}

/** Use the same Three scene, camera and real geometry on GPU-limited devices.
 * The software renderer omits shadows/textures but preserves perspective,
 * object transforms and OrbitControls' normal pointer surface.
 * Caller uses adaptive resolution and faster redraws while a control is moving. */
export function createHomeRenderer(){
  try{
    const renderer=new THREE.WebGLRenderer({antialias:true});
    renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio||1,1.8));
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    renderer.toneMapping=THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1;
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    return {renderer,fallback:false};
  }catch(error){
    const renderer=new HomeSoftwareRenderer();
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    const el=renderer.domElement;
    el.setAttribute('role','img');
    el.setAttribute('aria-label','Interactive 3D house, rendered in compatibility mode');
    Object.assign(el.style,{display:'block',position:'absolute',inset:'0',width:'100%',height:'100%',touchAction:'none',overflow:'hidden'});
    // The CPU renderer supports directional lights but not HemisphereLight/ACES
    // tone mapping. Give it a modest ambient fill and scale the scene's bright
    // WebGL lights only for the synchronous projection; restore immediately.
    const fill=new THREE.AmbientLight(new THREE.Color(.45,.45,.45),1);
    const render=renderer.render.bind(renderer);
    renderer.render=(scene,camera)=>{const lights=[];scene.traverseVisible(o=>{if(o.isDirectionalLight){lights.push([o,o.intensity]);o.intensity*=.32;}});try{return render(scene,camera);}finally{for(const[o,intensity]of lights)o.intensity=intensity;}};
    return {renderer,fallback:true,reason:String(error?.message||'WebGL unavailable')};
  }
}
