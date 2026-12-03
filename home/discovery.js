import * as THREE from '../vendor/three.module.js';
import {DISCOVERABLE} from './lesson.js';

export const DISCOVERY_ITEMS=Object.freeze([
 {id:'bin',name:'Bin',location:'Living room'},
 {id:'plant',name:'Flower pot',location:'Kitchen'},
 {id:'parcel',name:'Package',location:'Front porch'}
]);
export const discoveryComplete=found=>DISCOVERABLE.every(id=>found.includes(id));
export function discoveryListMarkup(found){
 return `<div class="discovery-heading"><h2>Your discoveries</h2><span id="discoveryCount" role="status">${found.length} / 3</span></div><ol class="discovery-list">${DISCOVERY_ITEMS.map((item,i)=>{
  const known=found.includes(item.id);
  return `<li data-discovery="${item.id}" class="${known?'found':''}"><span class="discovery-number" aria-hidden="true">${known?'✓':i+1}</span><div><small>Item ${i+1}${known?' · Found':''}</small><strong>${known?item.name:'Not found yet'}</strong><span class="discovery-location">${known?item.location:'Location unknown'}</span></div></li>`;
 }).join('')}</ol><p class="discovery-instruction">Walk around and look. Objects glow when you spot them.</p>`;
}
function visibleNode(node,ignored){for(let p=node;p;p=p.parent)if(!p.visible||ignored.includes(p))return false;return true;}
function taskId(node){for(let p=node;p;p=p.parent)if(p.userData.taskId)return p.userData.taskId;return null;}
/** Only visible, nearby object geometry can be discovered, never hidden room markers.
 * Several torso samples allow partial views without revealing objects through walls. */
export function visibleDiscoveries({camera,objects,world,ignored=[],maxDistance=420,screenVisible=()=>true}){
 camera.updateMatrixWorld(true);world.updateMatrixWorld(true);
 for(const object of Object.values(objects))object.updateMatrixWorld(true);
 const ray=new THREE.Raycaster(),roots=[world,...Object.values(objects)],seen=[];
 for(const id of DISCOVERABLE){
  const object=objects[id];if(!object||!visibleNode(object,ignored))continue;
  const center=object.getWorldPosition(new THREE.Vector3()),projected=center.clone().project(camera);
  if(center.distanceTo(camera.position)>maxDistance||projected.z< -1||projected.z>1||Math.abs(projected.x)>.9||Math.abs(projected.y)>.86||!screenVisible(projected))continue;
  const size=new THREE.Box3().setFromObject(object).getSize(new THREE.Vector3());
  const samples=[[0,0,0],[size.x*.22,0,0],[-size.x*.22,0,0],[0,Math.min(12,size.y*.22),0],[0,-Math.min(7,size.y*.2),0]];
  const clear=samples.some(offset=>{
   const point=center.clone().add(new THREE.Vector3(...offset));
   ray.set(camera.position,point.clone().sub(camera.position).normalize());ray.far=camera.position.distanceTo(point)+Math.max(size.x,size.z);
   const hit=ray.intersectObjects(roots,true).find(h=>h.object.isMesh&&visibleNode(h.object,ignored)&&!(h.object.material?.transparent&&h.object.material.opacity<.5));
   return hit&&taskId(hit.object)===id;
  });
  if(clear)seen.push(id);
 }
 return seen;
}
/** A brief continuous look avoids discoveries from a one-frame sweep or a resumed tab. */
export function createDiscoveryTracker({dwell=.55}={}){
 const time=new Map();
 return {reset(){time.clear();},step(visible,found,dt){
  const elapsed=Number.isFinite(dt)&&dt>0&&dt<=.3?dt:0,seen=new Set(visible),newlyFound=[];
  for(const id of DISCOVERABLE){if(!seen.has(id)||found.includes(id)){time.delete(id);continue;}
   const held=(time.get(id)||0)+elapsed;time.set(id,held);if(held>=dwell){newlyFound.push(id);time.delete(id);}
  }
  return newlyFound;
 }};
}
