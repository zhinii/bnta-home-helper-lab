import {initHandCAD,buildHand} from './hand-cad.js';
const initialized=initHandCAD();
self.onmessage=async({data})=>{
 try {
  await initialized;
  const mesh=buildHand(data.parts);
  self.postMessage({id:data.id,key:data.key,mesh},[mesh.positions.buffer,mesh.indices.buffer]);
 } catch(error) {
  self.postMessage({id:data.id,key:data.key,error:String(error.message||error)});
 }
};
