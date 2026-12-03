import {forwardKinematics,getBaseProfile} from '../studio/robot.js';
import {Quaternion,Vector3} from '../vendor/three.module.js';
import {gripperBoxes} from '../studio/gripper.js';

const W=600,H=330,DEG=Math.PI/180,clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const copy=value=>structuredClone(value),round=value=>Math.round(value*10)/10;
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const point=(p,view)=>view==='top'?[-p[2],p[0]]:[-p[2],-p[1]];
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const scale=(a,v)=>a.map(x=>x*v);
const distance=(a,b)=>Math.hypot(...sub(a,b));
function localDesign(design){return {...design,base:{...design.base,x:0,y:0,z:0,yaw:0}};}
function boxVertices(center,size,quaternion=[0,0,0,1]){
 const q=new Quaternion(...quaternion),result=[];
 for(const x of[-1,1])for(const y of[-1,1])for(const z of[-1,1])result.push(new Vector3(x*size[0]/2,y*size[1]/2,z*size[2]/2).applyQuaternion(q).add(new Vector3(...center)).toArray());
 return result;
}
/** Reference geometry uses the workcell's same transform and real dimensions. */
export function taskReferenceGeometry(context){
 if(!context?.point||!context?.objectDimensions)return [];
 const references=(context.supports||[]).map(s=>({kind:'support',name:s.name,vertices:boxVertices(s.center,s.size,s.quaternion)}));
 const transform=p=>new Vector3(...p).applyQuaternion(new Quaternion(...(context.quaternion||[0,0,0,1]))).add(new Vector3(...context.point)).toArray();
 if(context.taskId==='plant'){
  const body=context.bodyGeometry||{},bottom=body.bottomRadius||8,top=body.topRadius||12,height=body.bodyHeight||context.objectDimensions[1],vertices=[];
  for(const [y,r]of [[-height/2,bottom],[height/2,top]])for(let i=0;i<24;i++)vertices.push(transform([r*Math.cos(i*Math.PI/12),y,r*Math.sin(i*Math.PI/12)]));
  references.push({kind:'object',name:'plant',vertices});
  references.push({kind:'rim',name:'pot rim',vertices:Array.from({length:24},(_,i)=>transform([(body.rimRadius||13)*Math.cos(i*Math.PI/12),body.rimCenterY||10,(body.rimRadius||13)*Math.sin(i*Math.PI/12)]))});
  // Keep the flowers recognisable without treating foliage as grasp geometry.
  for(const [x,z,h]of [[-5,-2,35],[5,1,40],[0,5,30]])references.push({kind:'flower',name:'flower',vertices:[transform([0,height/2,0]),transform([x,h,z])]});
 }else references.push({kind:'object',name:context.taskId,vertices:boxVertices(context.point,context.objectDimensions,context.quaternion)});
 return references;
}
function hull(points){
 const sorted=points.map(p=>p.map(round)).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).filter((p,i,a)=>!i||p[0]!==a[i-1][0]||p[1]!==a[i-1][1]);if(sorted.length<3)return sorted;
 const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const lower=[],upper=[];for(const p of sorted){while(lower.length>1&&turn(lower.at(-2),lower.at(-1),p)<=0)lower.pop();lower.push(p);}for(const p of [...sorted].reverse()){while(upper.length>1&&turn(upper.at(-2),upper.at(-1),p)<=0)upper.pop();upper.push(p);}return lower.slice(0,-1).concat(upper.slice(0,-1));
}
/** True orthographic projection of the same joint centres used by the 3D arm. */
export function armDiagramGeometry(design,{view='side',frame=null,context=null}={}){
 view=view==='top'?'top':'side';const model=localDesign(design),fk=forwardKinematics(model),profile=getBaseProfile(model.base);
 const nodes=fk.joints.map(j=>j.position);nodes.push(fk.tip);
 const root=[0,profile.rootHeight,0],baseWorld=view==='top'?[[-profile.halfX,0,profile.halfZ],[profile.halfX,0,-profile.halfZ]]:[[0,0,profile.halfZ],[0,profile.rootHeight,-profile.halfZ]];
 const q=new Quaternion(...fk.handPose.quaternion),origin=new Vector3(...fk.tip);
 const transform=p=>new Vector3(...p).applyQuaternion(q).add(origin).toArray();
 const toolLines=design.joints.length&&design.tool!==null?gripperBoxes().map(b=>boxVertices(b.position,b.size).map(transform)):[];
 const reference=taskReferenceGeometry(context),projected=[...nodes,...baseWorld,...toolLines.flat(),...reference.flatMap(r=>r.vertices)].map(p=>point(p,view));
 if(!frame){const xs=projected.map(p=>p[0]),ys=projected.map(p=>p[1]),minX=Math.min(-40,...xs),maxX=Math.max(60,...xs),minY=Math.min(-40,...ys),maxY=Math.max(10,...ys);const unit=Math.min((W-150)/Math.max(100,maxX-minX),(H-150)/Math.max(100,maxY-minY));frame={scale:unit,offsetX:(W-(maxX+minX)*unit)/2,offsetY:(H-15-(maxY+minY)*unit)/2};}
 const project=p=>{const [x,y]=point(p,view);return [x*frame.scale+frame.offsetX,y*frame.scale+frame.offsetY];};
 return {view,frame,fk,nodes,points:nodes.map(project),root:project(root),base:baseWorld.map(project),toolLines:toolLines.map(line=>{const boundary=hull(line.map(project));return [...boundary,boundary[0]];}),reference:reference.map(r=>({...r,points:r.vertices.map(project)})),context,project};
}
/** A top projection cannot determine an upward-vs-downward bend; do not pretend it can. */
export function diagramCapabilities(design,index,view='side'){
 const g=armDiagramGeometry(design,{view}),joint=g.fk.joints[index];if(!joint)return {angle:false,length:false,hint:'Add a link to begin your arm.'};
 const v=sub(g.nodes[index+1],joint.position),perpendicular=sub(v,scale(joint.axis,dot(v,joint.axis))),normal=view==='top'?[0,1,0]:[1,0,0];
 const length=distance(g.points[index],g.points[index+1])>.8;
 const roll=Math.hypot(...perpendicular)<.05,angle=!roll&&Math.abs(dot(joint.axis,normal))>.12;
 let hint='Select a joint. Drag the round handle to turn it; drag the diamond to change length.';
 if(roll)hint='This joint turns the tool. Adjust its angle in the controls and watch the 3D view.';
 else if(!angle)hint=`This joint bends out of this view. Try ${view==='top'?'Side':'Top'} view or use the angle control.`;
 else if(!length)hint='This link points into the page. Change the view or use the length control.';
 return {angle,length,hint};
}
function rotate(v,axis,radians){const c=Math.cos(radians),s=Math.sin(radians);return add(add(scale(v,c),scale(cross(axis,v),s)),scale(axis,dot(axis,v)*(1-c)));}
/** Target is a point in SVG coordinates. Only the named property changes. */
export function solveDiagramDrag(design,index,key,target,{view='side',frame=null}={}){
 const g=armDiagramGeometry(design,{view,frame}),joint=design.joints[index],cap=diagramCapabilities(design,index,view);if(!joint||!['angle','length'].includes(key)||!Array.isArray(target)||target.length!==2||!target.every(Number.isFinite)||!cap[key])return null;
 const origin=g.fk.joints[index].position,end=g.nodes[index+1],current=key==='length'?joint.length:joint.angle;
 if(key==='length'){
  if(!joint.length)return null;
  const gradient=scale(sub(g.points[index+1],g.points[index]),1/joint.length),denom=dot(gradient,gradient);
  if(denom<1e-8)return null;
  return round(clamp(joint.length+dot(sub(target,g.points[index+1]),gradient)/denom,joint.minLength??10,joint.maxLength??220));
 }
 const axis=g.fk.joints[index].axis,v=sub(end,origin),min=joint.min??-180,max=joint.max??180;
 const score=angle=>{const p=g.project(add(origin,rotate(v,axis,(angle-current)*DEG)));return dot(sub(p,target),sub(p,target))+1e-8*(angle-current)**2;};
 let best=clamp(current,min,max),bestScore=score(best);
 for(let angle=min;angle<=max;angle+=5){const s=score(angle);if(s<bestScore){bestScore=s;best=angle;}}
 if(score(max)<bestScore){best=max;bestScore=score(max);}
 for(const step of [.5,.05]){const start=Math.max(min,best-step*10),end=Math.min(max,best+step*10);for(let angle=start;angle<=end+1e-9;angle+=step){const s=score(angle);if(s<bestScore){bestScore=s;best=angle;}}}
 return round(clamp(best,min,max));
}
const text=(x,y,value,extra='')=>`<text x="${round(x)}" y="${round(y)}" text-anchor="middle" ${extra.includes('fill=')?'':'fill="#294b55"'} font-family="inherit" ${extra.includes('font-size=')?'':'font-size="20"'} ${extra}>${escape(value)}</text>`;
const path=line=>`M${line.map(p=>p.map(round).join(' ')).join('L')}`;
function referenceMarkup(g){
 if(!g.context||!g.reference.length)return '';
 let out='<g data-task-context aria-label="Task object and furniture at the same scale as the robot">';
 const color=g.context.pose==='place'?'#187868':'#ad7425',fill=g.context.pose==='place'?'#d9eee5':'#fae8c8';
 for(const ref of g.reference){
  if(ref.kind==='flower'){const top=ref.points[1];out+=`<path d="${path(ref.points)}" fill="none" stroke="#738a5a" stroke-width="2"/><circle cx="${top[0]}" cy="${top[1]}" r="${Math.max(2.5,4*g.frame.scale)}" fill="#bd8492"/>`;continue;}
  if(ref.kind==='rim'){out+=`<path d="${path(ref.points)}Z" fill="none" stroke="${color}" stroke-width="3"/>`;continue;}
  const boundary=hull(ref.points);out+=`<path d="${path(boundary)}Z" fill="${ref.kind==='support'?'#e5e3db':fill}" stroke="${ref.kind==='support'?'#9a9f92':color}" stroke-width="${ref.kind==='support'?1.5:2.5}" stroke-linejoin="round"/>`;
  if(ref.kind==='object'){
   // The opening on the bin makes its orientation legible in both views.
   if(ref.name==='bin'){
    const rim=[2,3,7,6,2].map(i=>ref.points[i]);out+=`<path data-bin-opening d="${path(rim)}" fill="none" stroke="${color}" stroke-width="4"/>`;
   }else if(ref.name==='parcel'){
    const centre=[scale(add(ref.points[2],ref.points[6]),.5),scale(add(ref.points[3],ref.points[7]),.5)];out+=`<path d="${path(centre)}" fill="none" stroke="${color}" stroke-width="4"/>`;
   }
  }
 }
 const label=g.context.label||(g.context.pose==='place'?'Finish: ':'Start: ')+({bin:g.context.pose==='place'?'bin upright':'fallen bin',plant:g.context.pose==='place'?'pot on shelf':'pot on table',parcel:g.context.pose==='place'?'package on shelf':'doorstep package'}[g.context.taskId]||'task object');
 out+=`<rect x="301" y="13" width="285" height="30" rx="7" fill="${fill}"/>`+text(443,34,label,`font-size="16" font-weight="650" fill="${color}"`);
 return out+'</g>';
}

function diagramContents(design,options={}){
 const g=armDiagramGeometry(design,options),selected=clamp(options.selected??0,0,Math.max(0,design.joints.length-1)),cap=diagramCapabilities(design,selected,g.view);let out='';
 out+=`<title>Editable ${g.view==='top'?'top':'side'} view of your robot arm. Dimensions in centimetres.</title>`;
 out+=referenceMarkup(g);
 if(g.view==='side'){const floor=g.project([0,0,0])[1];out+=`<path d="M25 ${floor}H575" stroke="#cedbd6" stroke-width="2"/>`;}
 const [b1,b2]=g.base,x=Math.min(b1[0],b2[0]),y=Math.min(b1[1],b2[1]),w=Math.abs(b1[0]-b2[0]),h=Math.abs(b1[1]-b2[1]);
 out+=`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7" fill="#d5e1e7" stroke="#526f7c" stroke-width="2"/>`;
 if(g.view==='side'&&design.base.mobile){out+=`<circle cx="${x+w*.2}" cy="${y+h}" r="8" fill="#344f5a"/><circle cx="${x+w*.8}" cy="${y+h}" r="8" fill="#344f5a"/>`;}
 out+=text(x+w/2,Math.min(H-15,y+h+33),'Standard base','font-size="17"');
 for(let i=0;i<design.joints.length;i++){
  const line=[g.points[i],g.points[i+1]],active=i===selected;
  out+=`<g role="button" tabindex="0" data-arm-select="${i}" aria-label="Select link ${i+1}, ${round(design.joints[i].length)} centimetres"><path d="${path(line)}" stroke="transparent" stroke-width="28" fill="none"/><path d="${path(line)}" stroke="${active?'#147d74':'#90aaa9'}" stroke-width="${active?12:8}" stroke-linecap="round" fill="none"/></g>`;
  // Keep dimensions in a fixed legend: short wrist links otherwise overlap
  // both their neighbours' dimensions and joint numbers when folded.
 }
 for(const line of g.toolLines)out+=`<path data-arm-gripper d="${path(line)}" stroke="#a57429" stroke-width="2" stroke-linejoin="round" fill="#f4dba8"/>`;
 const labelPoints=[];
 for(let i=0;i<design.joints.length;i++){
  const p=g.points[i],active=i===selected;
  const candidates=[[0,0],[0,-32],[0,32],[30,-20],[-30,20],[45,0],[-45,0]].map(d=>[clamp(p[0]+d[0],18,W-18),clamp(p[1]+d[1],54,H-45)]);
  const q=candidates.find(c=>labelPoints.every(v=>distance(c,v)>31))||candidates.at(-1);labelPoints.push(q);
  if(distance(p,q)>1)out+=`<path d="${path([p,q])}" stroke="#147d74" stroke-width="1.3"/><circle cx="${p[0]}" cy="${p[1]}" r="3" fill="#147d74"/>`;
  out+=`<g role="button" tabindex="0" data-arm-select="${i}" aria-label="Select joint ${i+1}"><circle cx="${q[0]}" cy="${q[1]}" r="13" fill="${active?'#147d74':'#fff'}" stroke="#147d74" stroke-width="2"/>${text(q[0],q[1]+5,`${i+1}`,`fill="${active?'#fff':'#147d74'}" font-size="17" font-weight="700"`)}</g>`;
 }
 if(design.joints.length){const start=g.points[selected],end=g.points[selected+1],d=sub(end,start),n=Math.hypot(...d)||1,perp=[-d[1]/n,d[0]/n],mid=scale(add(start,end),.5);
  if(cap.angle){const raw=add(end,scale(perp,-29)),h=[clamp(raw[0],20,W-20),clamp(raw[1],48,H-40)];out+=`<path d="${path([end,h])}" stroke="#e2a142" stroke-dasharray="3 3"/><g role="slider" tabindex="0" aria-label="Turn joint ${selected+1}; drag the round handle or use arrow keys" aria-valuemin="${design.joints[selected].min??-180}" aria-valuemax="${design.joints[selected].max??180}" aria-valuenow="${round(design.joints[selected].angle)}" data-arm-handle="angle" data-arm-index="${selected}"><circle cx="${h[0]}" cy="${h[1]}" r="13" fill="#fff4d7" stroke="#af7725" stroke-width="2"/><path d="M${h[0]-6} ${h[1]}a6 6 0 1 1 6 6" stroke="#946018" stroke-width="2" fill="none"/></g>`;}
  if(cap.length){const raw=add(mid,scale(perp,58)),h=[clamp(raw[0],20,W-20),clamp(raw[1],48,H-40)];out+=`<g role="slider" tabindex="0" aria-label="Link ${selected+1} length; drag the diamond or use arrow keys" aria-valuemin="${design.joints[selected].minLength??10}" aria-valuemax="${design.joints[selected].maxLength??220}" aria-valuenow="${round(design.joints[selected].length)}" data-arm-handle="length" data-arm-index="${selected}"><path d="M${h[0]} ${h[1]-12}L${h[0]+12} ${h[1]}L${h[0]} ${h[1]+12}L${h[0]-12} ${h[1]}Z" fill="#fff" stroke="#147d74" stroke-width="2"/></g>`;}
 }
 if(!design.joints.length){out+=`<circle data-arm-mount cx="${g.root[0]}" cy="${g.root[1]}" r="7" fill="#fff" stroke="#147d74" stroke-width="2"/>`;out+=text(clamp(g.root[0],105,W-105),Math.max(54,g.root[1]-24),'Add your first link here','font-size="17"');}
 const ruler=20*g.frame.scale;out+=`<path d="M28 302v6m0-3h${ruler}m0-3v6" stroke="#526f7c" stroke-width="2"/>`+text(28+ruler/2,294,'20 cm','font-size="14"');
 return {contents:out,geometry:g,hint:cap.hint};
}
export function armDiagramMarkup(design,options={}){
 const d=diagramContents(design,options);return `<div class="arm-diagram" style="min-height:0;display:grid;grid-template-rows:minmax(0,1fr) auto auto;gap:8px"><svg class="arm-schematic" viewBox="0 0 ${W} ${H}" role="group" aria-label="Editable robot arm diagram" style="width:100%;height:100%;min-height:0;touch-action:none;overflow:visible;user-select:none">${d.contents}</svg><div class="arm-dimension-legend" aria-label="Link lengths" style="display:flex;gap:6px;flex-wrap:wrap">${design.joints.map((j,i)=>`<span data-link-dimension="${i}" style="padding:6px 8px;border-radius:6px;background:${i===options.selected?'#d9eee5':'#eef3f2'};font-size:13px;white-space:nowrap"><b>${i+1}</b> · ${round(j.length)} cm</span>`).join('')}</div><p class="arm-diagram-hint" role="status">${escape(d.hint)}</p></div>`;
}
/** Events stay on the SVG root, so live redraws retain pointer capture. */
export function bindArmDiagram(container,options){
 let design=copy(options.design),view=options.view==='top'?'top':'side',selected=options.selected??0,context=options.context||null,drag=null,disposed=false;
 const svg=container.querySelector('.arm-schematic'),hint=container.querySelector('.arm-diagram-hint');if(!svg)throw Error('The arm diagram SVG is missing.');
 const tell=message=>{if(hint)hint.textContent=message;options.onHint?.(message);};
 const redraw=()=>{const d=diagramContents(design,{view,selected,context,frame:drag?.frame});svg.innerHTML=d.contents;container.querySelectorAll?.('[data-link-dimension]').forEach(el=>{const i=+el.dataset.linkDimension;if(design.joints[i])el.innerHTML=`<b>${i+1}</b> · ${round(design.joints[i].length)} cm`;});if(hint&&!drag)hint.textContent=d.hint;};
 const svgPoint=event=>{const matrix=svg.getScreenCTM();if(!matrix)return null;const p=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());return [p.x,p.y];};
 const select=event=>{const control=event.target.closest?.('[data-arm-select]');if(!control||!svg.contains(control))return false;selected=+control.dataset.armSelect;redraw();options.onSelect?.(selected);return true;};
 const down=event=>{if(event.button!==0)return;const handle=event.target.closest?.('[data-arm-handle]');if(!handle){select(event);return;}const p=svgPoint(event);if(!p)return;event.preventDefault();const index=+handle.dataset.armIndex,key=handle.dataset.armHandle,g=armDiagramGeometry(design,{view,context});drag={pointerId:event.pointerId,index,key,initial:copy(design),frame:g.frame,start:p,end:g.points[index+1],last:design.joints[index][key]};svg.setPointerCapture(event.pointerId);};
 const move=event=>{if(!drag||event.pointerId!==drag.pointerId)return;const p=svgPoint(event);if(!p)return;event.preventDefault();const target=add(drag.end,sub(p,drag.start)),value=solveDiagramDrag(drag.initial,drag.index,drag.key,target,{view,frame:drag.frame});if(value===null||value===drag.last)return;drag.last=value;design.joints[drag.index][drag.key]=value;redraw();tell(`${drag.key==='length'?'Link':'Joint'} ${drag.index+1}: ${value}${drag.key==='length'?' cm':'°'}`);options.onPreview?.(drag.index,drag.key,value);};
 const finish=(event,cancel=false)=>{if(!drag||(event?.pointerId!==undefined&&event.pointerId!==drag.pointerId))return;const d=drag;drag=null;if(svg.hasPointerCapture?.(d.pointerId))svg.releasePointerCapture(d.pointerId);if(cancel){design=d.initial;redraw();options.onPreview?.(d.index,d.key,d.initial.joints[d.index][d.key]);tell('Change cancelled.');return;}redraw();if(d.last!==d.initial.joints[d.index][d.key])options.onCommit?.(d.index,d.key,d.last);};
 const up=event=>finish(event),cancel=event=>finish(event,true),lost=event=>{if(drag)finish(event,true);};
 const key=event=>{const control=event.target.closest?.('[data-arm-select]'),handle=event.target.closest?.('[data-arm-handle]');if(control&&['Enter',' '].includes(event.key)){event.preventDefault();select(event);return;}if(!handle||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return;event.preventDefault();const index=+handle.dataset.armIndex,key=handle.dataset.armHandle,j=design.joints[index],direction=['ArrowLeft','ArrowDown'].includes(event.key)?-1:1;const value=round(clamp(j[key]+direction*5,key==='length'?(j.minLength??10):j.min??-180,key==='length'?(j.maxLength??220):j.max??180));if(value!==j[key]){j[key]=value;redraw();options.onCommit?.(index,key,value);svg.querySelector(`[data-arm-handle="${key}"]`)?.focus();}};
 svg.addEventListener('pointerdown',down);svg.addEventListener('pointermove',move);svg.addEventListener('pointerup',up);svg.addEventListener('pointercancel',cancel);svg.addEventListener('lostpointercapture',lost);svg.addEventListener('keydown',key);
 return {update(next,nextOptions={}){if(disposed)return;design=copy(next);view=nextOptions.view===undefined?view:nextOptions.view==='top'?'top':'side';selected=nextOptions.selected??selected;if('context' in nextOptions)context=nextOptions.context;redraw();},dispose(){if(disposed)return;finish(null,true);disposed=true;svg.removeEventListener('pointerdown',down);svg.removeEventListener('pointermove',move);svg.removeEventListener('pointerup',up);svg.removeEventListener('pointercancel',cancel);svg.removeEventListener('lostpointercapture',lost);svg.removeEventListener('keydown',key);}};
}
