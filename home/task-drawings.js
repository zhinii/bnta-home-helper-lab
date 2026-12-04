import {HOME_TASKS,HOME_COLLIDERS} from './world-data.js';
import {placementRegion} from './placement-region.js?v=home-placement-1';
export const DRAWING_TASKS=['bin','plant','parcel'];
export function drawingFacts(id){
 const task=HOME_TASKS.find(t=>t.id===id),sc=task.scenario;
 const shelf=HOME_COLLIDERS.find(c=>c.name===(id==='plant'?'flower shelf top':'parcel shelf top'));
 const region=placementRegion(task);
 return {id,width:sc.objectDimensions[0],height:sc.objectDimensions[1],depth:sc.objectDimensions[2],sourceHeight:sc.sourceSurfaceY,targetHeight:sc.targetSurfaceY,shelf:id==='bin'?null:{width:shelf.size[0],depth:shelf.size[2]},clear:id==='bin'?null:[region.size[0],region.size[2]],clearOffset:id==='bin'?null:[region.center[0]-shelf.center[0],region.center[2]-shelf.center[2]],distance:Math.round(Math.hypot(task.source[0]-task.target[0],task.source[2]-task.target[2]))};
}
const text=(x,y,value,cls='label',anchor='middle')=>`<text x="${x}" y="${y}" class="${cls}" text-anchor="${anchor}">${value}</text>`;
const line=(x1,y1,x2,y2,cls='dim')=>`<path d="M${x1} ${y1}L${x2} ${y2}" class="${cls}"/>`;
const hdim=(x1,x2,y,label)=>line(x1,y,x2,y)+line(x1,y-5,x1,y+5)+line(x2,y-5,x2,y+5)+text((x1+x2)/2,y-9,label,'dimension');
const vdim=(x,y1,y2,label,side=1)=>line(x,y1,x,y2)+line(x-5,y1,x+5,y1)+line(x-5,y2,x+5,y2)+text(x+side*10,(y1+y2)/2+6,label,'dimension',side<0?'end':'start');
const rect=(x,y,w,h,cls='object')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" class="${cls}"/>`;
const pot=(x,base,scale,ghost=false)=>`<path d="M${x-13*scale} ${base-22*scale}H${x+13*scale}L${x+8*scale} ${base}H${x-8*scale}Z" class="${ghost?'goal-object':'pot'}"/>${line(x-13*scale,base-20*scale,x+13*scale,base-20*scale,'object-line')}`;
export function taskDrawing(id,view='side'){
 const f=drawingFacts(id),s=1.5,floor=220,a=145,b=365;let svg='';
 const labels={bin:['On its side','Stand upright'],plant:['Low table','Window shelf'],parcel:['Doorstep mat','Indoor shelf']}[id];
 svg+=text(a,29,labels[0],'station')+text(b,29,labels[1],'station');
 if(view==='side'){
  svg+=line(38,floor,525,floor,'floor')+text(280,249,'Floor','label');
  if(id==='bin'){
   svg+=rect(a-f.height*s/2,floor-f.width*s,f.height*s,f.width*s)+line(a+f.height*s/2,floor-f.width*s,a+f.height*s/2,floor,'opening');
   svg+=rect(b-f.width*s/2,floor-f.height*s,f.width*s,f.height*s,'goal-object')+line(b-f.width*s/2,floor-f.height*s,b+f.width*s/2,floor-f.height*s,'opening');
   svg+=vdim(a-48,floor-f.width*s,floor,`${f.width} cm`,-1)+vdim(b+38,floor-f.height*s,floor,`${f.height} cm`);
   svg+=hdim(b-f.width*s/2,b+f.width*s/2,142,`${f.width} cm`);
  }else{
   const sy=floor-f.sourceHeight*s,ty=floor-f.targetHeight*s;
   if(id==='plant'){
    svg+=rect(a-45,sy,90,6,'furniture')+line(a-36,sy+6,a-36,floor,'furniture-line')+line(a+36,sy+6,a+36,floor,'furniture-line');
    svg+=pot(a,sy,s)+pot(b,ty,s,true)+vdim(a+32,sy-f.height*s,sy,`${f.height} cm`);
    svg+=vdim(76,sy,floor,`${f.sourceHeight} cm`,-1);
   }else{
    svg+=rect(a-48,sy,96,f.sourceHeight*s,'furniture')+rect(a-f.width*s/2,sy-f.height*s,f.width*s,f.height*s);
    svg+=rect(b-f.width*s/2,ty-f.height*s,f.width*s,f.height*s,'goal-object')+vdim(a-39,sy-f.height*s,sy,`${f.height} cm`,-1);
    svg+=hdim(a-f.width*s/2,a+f.width*s/2,sy-f.height*s-18,`${f.width} cm`);
   }
   const shelfWidth=id==='plant'?f.shelf.width:f.shelf.depth;
   svg+=rect(b-shelfWidth*s/2,ty,shelfWidth*s,6,'furniture')+line(b+shelfWidth*s/2,ty-42,b+shelfWidth*s/2,floor,'wall');
   svg+=vdim(470,ty,floor,`${f.targetHeight} cm`);
  }
 }else if(id==='bin'){
  const y=142;svg+=rect(a-f.height*s/2,y-f.depth*s/2,f.height*s,f.depth*s)+rect(b-f.width*s/2,y-f.depth*s/2,f.width*s,f.depth*s,'goal-object');
  svg+=hdim(a-f.height*s/2,a+f.height*s/2,94,`${f.height} cm`)+hdim(b-f.width*s/2,b+f.width*s/2,94,`${f.width} cm`)+vdim(b+39,y-f.depth*s/2,y+f.depth*s/2,`${f.depth} cm`);
  svg+=text(280,234,'Same floor area','label');
 }else{
  const y=140,w=f.shelf.depth*s,d=f.shelf.width*s;
  if(id==='plant'){svg+=`<circle cx="${a}" cy="${y}" r="${f.width*s/2}" class="pot"/>`+hdim(a-f.width*s/2,a+f.width*s/2,95,`${f.width} cm across`);}
  else{svg+=rect(a-f.width*s/2,y-f.depth*s/2,f.width*s,f.depth*s)+hdim(a-f.width*s/2,a+f.width*s/2,93,`${f.width} cm`)+vdim(a-40,y-f.depth*s/2,y+f.depth*s/2,`${f.depth} cm`,-1);}
  // Rotate the shelf plan on the page for a clear width/depth reading. Dimensions
  // come from the same furniture and destination data as the 3D scene.
  const sw=Math.max(f.shelf.width,f.shelf.depth)*s,sd=Math.min(f.shelf.width,f.shelf.depth)*s,swap=f.shelf.depth>f.shelf.width,cx=b+f.clearOffset[swap?1:0]*s,cy=y+f.clearOffset[swap?0:1]*s;
  svg+=rect(b-sw/2,y-sd/2,sw,sd,'furniture')+rect(cx-Math.max(...f.clear)*s/2,cy-Math.min(...f.clear)*s/2,Math.max(...f.clear)*s,Math.min(...f.clear)*s,'clear-area');
  svg+=hdim(b-sw/2,b+sw/2,y-sd/2-20,`${Math.max(f.shelf.width,f.shelf.depth)} cm`)+vdim(b+sw/2+12,y-sd/2,y+sd/2,`${Math.min(f.shelf.width,f.shelf.depth)} cm`);
  svg+=text(b,232,`Clear area ${f.clear[0]} × ${f.clear[1]} cm`,'label');
 }
 const description=`${id==='plant'?'Flower pot':id==='parcel'?'Package':'Bin'}: ${f.width} cm wide, ${f.depth} cm deep, ${f.height} cm tall. ${id==='bin'?'Stand upright in the same floor area.':`Pickup surface ${f.sourceHeight} cm above the floor; destination surface ${f.targetHeight} cm. Shelf ${f.shelf.width} by ${f.shelf.depth} cm.`}`;
 return `<svg viewBox="-24 0 608 265" role="img" aria-label="${view==='top'?'Top view (plan)':'Side view (elevation)'}. ${description}"><title>${description}</title>${svg}</svg>`;
}
export function drawingMarkup(index=0,view='side'){
 const id=DRAWING_TASKS[index],f=drawingFacts(id);
 const title={bin:'Stand the bin upright.',plant:'Move the pot; keep it upright.',parcel:'Push the door open, then bring the package inside.'}[id];
 return `<div class="drawing-controls"><div role="group" aria-label="Task drawing">${DRAWING_TASKS.map((v,i)=>`<button data-drawing-task="${i}" aria-pressed="${i===index}">${['Bin','Pot','Package'][i]}</button>`).join('')}</div><div role="group" aria-label="Drawing view"><button data-drawing-view="top" aria-pressed="${view==='top'}">Top view</button><button data-drawing-view="side" aria-pressed="${view==='side'}">Side view</button></div></div><div class="task-drawing">${taskDrawing(id,view)}</div><p class="drawing-caption"><b>${title}</b><span>${view==='top'?'Plan = looking down.':'Elevation = looking from the side.'} Dimensions in cm. Start and goal are shown separately.</span></p>`;
}
