import {HOME_COLLIDERS} from './world-data.js';

/** The painted goal and the physics check share the usable destination surface. */
export function placementRegion(task,colliders=HOME_COLLIDERS){
 const sc=task.scenario,center=[...(task.target||sc.target)],size=[...sc.targetSize];
 if(!['plant','parcel'].includes(task.id))return {center,size};
 const shelf=colliders.find(c=>sc.destinationSupportNames?.includes(c.name));
 if(!shelf)return {center,size};
 const minX=shelf.center[0]-shelf.size[0]/2,maxX=shelf.center[0]+shelf.size[0]/2;
 const minZ=shelf.center[2]-shelf.size[2]/2;let maxZ=shelf.center[2]+shelf.size[2]/2;
 // The permanent plant occupies the far end of the flower shelf.
 if(task.id==='plant'){
  const plant=colliders.find(c=>c.name==='window plant');
  if(plant)maxZ=Math.min(maxZ,plant.center[2]-plant.size[2]/2);
 }
 return {center:[(minX+maxX)/2,center[1],(minZ+maxZ)/2],size:[maxX-minX,size[1],maxZ-minZ]};
}
