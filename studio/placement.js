import {forwardKinematics,getBaseFootprint} from './robot.js?v=home-grip-audit-1';

const EPS=.001,CONTACT_TOLERANCE=.5;
const finite=value=>typeof value==='number'&&Number.isFinite(value);
const validBounds=b=>b&&['minX','maxX','minZ','maxZ'].every(k=>finite(b[k]))&&b.minX<b.maxX&&b.minZ<b.maxZ;
const rotate=(q,v)=>{const[x,y,z,w]=q,[vx,vy,vz]=v,tx=2*(y*vz-z*vy),ty=2*(z*vx-x*vz),tz=2*(x*vy-y*vx);return[vx+w*tx+y*tz-z*ty,vy+w*ty+z*tx-x*tz,vz+w*tz+x*ty-y*tx]};
const normalQuaternion=q=>{if(!Array.isArray(q)||q.length!==4||!q.every(finite))return[0,0,0,1];const n=Math.hypot(...q);return n? q.map(v=>v/n):[0,0,0,1]};

/** World bounds of the actual robot/environment collider, including yaw and cylinders. */
export function descriptorBounds(descriptor){
 const p=descriptor.position||descriptor.center,q=normalQuaternion(descriptor.quaternion);
 if(!Array.isArray(p)||p.length!==3||!p.every(finite)||!Array.isArray(descriptor.size)||descriptor.size.length!==3||!descriptor.size.every(v=>finite(v)&&v>0))return null;
 let extent;
 if(descriptor.shape==='cylinder'&&finite(descriptor.radius)&&finite(descriptor.halfHeight)){
  const axis=rotate(q,[0,1,0]);extent=axis.map(v=>Math.abs(v)*descriptor.halfHeight+Math.sqrt(Math.max(0,1-v*v))*descriptor.radius);
 }else{
  const axes=[[1,0,0],[0,1,0],[0,0,1]].map(v=>rotate(q,v));extent=[0,1,2].map(i=>axes.reduce((sum,axis,j)=>sum+Math.abs(axis[i])*descriptor.size[j]/2,0));
 }
 return {min:p.map((v,i)=>v-extent[i]),max:p.map((v,i)=>v+extent[i])};
}
const overlap=(a,b,tolerance=EPS)=>a&&b&&[0,1,2].every(i=>Math.min(a.max[i],b.max[i])-Math.max(a.min[i],b.min[i])>tolerance);
const horizontalOverlap=(a,b)=>a&&b&&[0,2].every(i=>Math.min(a.max[i],b.max[i])-Math.max(a.min[i],b.min[i])>EPS);
const withinSurface=(bounds,surface,tolerance=EPS)=>bounds.min[0]>=surface.bounds.minX-tolerance&&bounds.max[0]<=surface.bounds.maxX+tolerance&&bounds.min[2]>=surface.bounds.minZ-tolerance&&bounds.max[2]<=surface.bounds.maxZ+tolerance;

/** The floor remains available for legacy scenes; only explicitly declared tops accept fixed robots. */
export function getPlacementSurfaces(scenario={},base={}){
 const declared=Array.isArray(scenario.placementSurfaces)?scenario.placementSurfaces:[];
 const surfaces=declared.filter(s=>s&&typeof s.id==='string'&&finite(s.y)&&s.y>=0&&validBounds(s.bounds)&&typeof s.colliderName==='string');
 if(!surfaces.some(s=>s.id==='floor')&&validBounds(scenario.floorBounds))surfaces.unshift({id:'floor',label:'Floor',labelZh:'地板',y:0,bounds:{...scenario.floorBounds},colliderName:'floor'});
 return surfaces.filter(s=>!base.mobile||(s.id==='floor'&&s.y===0)).map(s=>({...s,bounds:{...s.bounds}}));
}

/** Only the selected, real horizontal support may touch the underside of a fixed base. */
export function isSelectedBaseSupportContact(scenario,body,environment){
 if(body?.kind!=='base'||typeof body.supportId!=='string'||!finite(body.supportSurfaceY))return false;
 const surface=getPlacementSurfaces(scenario).find(s=>s.id===body.supportId&&s.colliderName===environment?.name);
 if(!surface||Math.abs(surface.y-body.supportSurfaceY)>EPS)return false;
 const b=descriptorBounds(body),e=descriptorBounds(environment);
 return !!b&&!!e&&Math.abs(e.max[1]-surface.y)<=EPS&&b.min[1]>=surface.y-CONTACT_TOLERANCE&&withinSurface(b,surface)&&horizontalOverlap(b,e);
}

/** Check a click before committing it: no floating, edge overhang, furniture overlap or blocked initial arm. */
export function evaluatePlacement({base={},design={},scenario={},colliders=[],surfaceId,x,z}={}){
 const all=getPlacementSurfaces(scenario),surface=all.find(s=>s.id===surfaceId);
 const candidate={...base,x,z,y:surface?.y??0,supportId:surface?.id??surfaceId};
 const result=(valid,reasonKey='',extra={})=>({valid,reasonKey,base:candidate,surface,...extra});
 if(!surface||!finite(x)||!finite(z))return result(false,'placementSurface');
 if(base.mobile&&(surface.id!=='floor'||surface.y!==0))return result(false,'placementFloorOnly');
 const support=colliders.find(c=>c.name===surface.colliderName),supportBounds=descriptorBounds(support||{});
 if(!supportBounds||Math.abs(supportBounds.max[1]-surface.y)>EPS)return result(false,'placementSurface');
 const f=getBaseFootprint(candidate),footprint={min:[x-f.halfX,surface.y,z-f.halfZ],max:[x+f.halfX,surface.y+1,z+f.halfZ]};
 if(!withinSurface(footprint,surface))return result(false,'placementEdge');
 // A floor click beneath furniture is not an empty placement location, even if
 // a short chassis could fit temporarily below the tabletop or chair seat.
 for(const obstacle of colliders){
  if(obstacle.name===surface.colliderName)continue;
  const bounds=descriptorBounds(obstacle);
  if(bounds&&bounds.max[1]>surface.y+CONTACT_TOLERANCE&&horizontalOverlap(footprint,bounds))return result(false,'placementBlocked',{obstacle:obstacle.name});
 }
 const bodies=forwardKinematics({...design,base:candidate},undefined,candidate).bodies;
 const source=scenario.source,dims=scenario.overallDimensions||scenario.objectDimensions;
 const sourceBounds=Array.isArray(source)&&Array.isArray(dims)?descriptorBounds({center:source,size:dims}):null;
 for(const body of bodies){
  const bounds=descriptorBounds(body);
  if(sourceBounds&&overlap(bounds,sourceBounds))return result(false,'placementObjectBlocked',{part:body.name});
  for(const obstacle of colliders){
   if(!overlap(bounds,descriptorBounds(obstacle)))continue;
   if(isSelectedBaseSupportContact(scenario,body,obstacle))continue;
   // Legacy floor-running bases use shallow chassis bounds below the plane.
   if(surface.id==='floor'&&obstacle.name===surface.colliderName&&(body.kind==='base'||body.kind==='wheel')&&bounds.min[1]>=-.5)continue;
   return result(false,body.kind==='base'||body.kind==='wheel'?'placementBlocked':'placementArmBlocked',{obstacle:obstacle.name,part:body.name});
  }
 }
 return result(true);
}
