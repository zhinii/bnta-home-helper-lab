import {makePart,normalizeParts} from './hand-cad.js';

const $=selector=>document.querySelector(selector);
const $$=selector=>[...document.querySelectorAll(selector)];
const text=(ctx,en,zh)=>ctx.state.lang==='zh'?zh:en;
const number=value=>Number.isInteger(value)?String(value):String(Number(Number(value).toFixed(4)));
const icons={
 box:'<path d="m4 8 9-5 10 5v12l-10 5-9-5z"/><path d="m4 8 9 5 10-5m-10 5v12" fill="none"/>',
 wedge:'<path d="m3 22 22-13v13z"/><path d="m3 22 5-5L25 5v4"/>',
 cylinder:'<path d="M5 7v14c0 5 18 5 18 0V7"/><ellipse cx="14" cy="7" rx="9" ry="4"/>',
 ring:'<ellipse cx="14" cy="15" rx="11" ry="8"/><ellipse cx="14" cy="14" rx="6" ry="4" fill="white"/>',
};
const shapeName=(ctx,type)=>({box:text(ctx,'Block','方块'),wedge:text(ctx,'Ramp','斜坡'),cylinder:text(ctx,'Cylinder','圆柱'),ring:text(ctx,'Ring','圆环')})[type]||type;
const axisName=(ctx,axis)=>({x:text(ctx,'Bend forward and back','前后弯曲'),y:text(ctx,'Turn left and right','左右转动'),z:text(ctx,'Bend to either side','向两侧弯曲')})[axis];
const builtInName=(ctx,name)=>ctx.state.lang==='zh'?({'Base turn':'底部转动','Shoulder':'肩关节','Elbow':'肘关节','Wrist':'腕关节'}[name]||name):name;
function range(ctx,id,label,value,min,max,unit){
 return `<div class="slider"><div class="slider-head"><label for="${id}Range">${ctx.esc(label)}</label><span><input id="${id}Number" type="number" min="${min}" max="${max}" step="0.1" value="${number(value)}" aria-label="${ctx.esc(label)}"> ${unit}</span></div><input id="${id}Range" type="range" min="${min}" max="${max}" step="0.1" value="${value}" aria-label="${ctx.esc(label)}"></div>`;
}
function validNumber(input){return input.value.trim()!==''&&Number.isFinite(Number(input.value))}
function changePart(ctx,id,fn){
 ctx.change(()=>{
  const part=ctx.state.parts.find(item=>item.id===id);
  if(!part)return;
  fn(part);
  ctx.state.parts=normalizeParts(ctx.state.parts);
 },{geometry:true});
}

function optionError(ctx,input){
 const valid=validNumber(input);
 input.setAttribute('aria-invalid',String(!valid));
 const message=$('#designOptionMessage');
 if(message)message.textContent=valid?'':text(ctx,'Enter a number before applying this change.','请输入数字后再修改。');
 return !valid;
}
function closeOptions(){ $('#dialog').close() }
function openArmOptions(ctx){
 const joint=ctx.state.joints.find(j=>j.id===ctx.selectedJoint);if(!joint)return;
 const index=ctx.state.joints.indexOf(joint),esc=ctx.esc;
 ctx.openDialog(`<div class="design-options"><h2>${text(ctx,'Link options','连杆选项')}</h2>
  <label class="field"><span>${text(ctx,'Link name','连杆名称')}</span><input id="jointName" maxlength="60" value="${esc(joint.name)}"></label>
  ${range(ctx,'jointWidth',text(ctx,'Width','宽度'),joint.width,8,40,'mm')}
  <div class="axis-grid"><label>${text(ctx,'Minimum angle','最小角度')} °<input id="jointMin" type="number" min="-360" max="${joint.max}" step="0.1" value="${joint.min}"></label><label>${text(ctx,'Maximum angle','最大角度')} °<input id="jointMax" type="number" min="${joint.min}" max="360" step="0.1" value="${joint.max}"></label></div>
  <p id="designOptionMessage" class="stage-error" role="status"></p>
  <div class="sub-actions"><button id="duplicateJoint">${text(ctx,'Duplicate','复制')}</button><button id="jointUp" ${index===0?'disabled':''}>${text(ctx,'Move earlier','前移')}</button><button id="jointDown" ${index===ctx.state.joints.length-1?'disabled':''}>${text(ctx,'Move later','后移')}</button><button id="removeJoint" class="danger">${text(ctx,'Remove link','删除连杆')}</button></div>
  <button id="finishDesignOptions" class="button primary full">${text(ctx,'Done','完成')}</button></div>`);
 ctx.bindSlider('jointWidth',value=>{joint.width=value;ctx.rebuildRobot()});
 $('#jointName').onchange=e=>ctx.change(()=>joint.name=e.target.value.slice(0,60));
 $('#jointMin').onchange=e=>{
  if(optionError(ctx,e.target))return;
  ctx.change(()=>{joint.min=Math.max(-360,Math.min(joint.max,Number(e.target.value)));joint.angle=Math.max(joint.min,joint.angle)},{structural:true});
  e.target.value=joint.min;$('#jointMax').min=joint.min;
 };
 $('#jointMax').onchange=e=>{
  if(optionError(ctx,e.target))return;
  ctx.change(()=>{joint.max=Math.min(360,Math.max(joint.min,Number(e.target.value)));joint.angle=Math.min(joint.max,joint.angle)},{structural:true});
  e.target.value=joint.max;$('#jointMin').max=joint.max;
 };
 $('#duplicateJoint').onclick=()=>{
  if(!ctx.canEdit())return;
  closeOptions();ctx.change(()=>{const duplicated={...joint,id:ctx.uid(),name:(joint.name+text(ctx,' copy',' 副本')).slice(0,60)};ctx.state.joints.splice(ctx.state.joints.indexOf(joint)+1,0,duplicated);ctx.selectedJoint=duplicated.id},{structural:true});
 };
 $('#removeJoint').onclick=()=>{
  if(!ctx.canEdit())return;
  closeOptions();ctx.change(()=>ctx.state.joints.splice(ctx.state.joints.indexOf(joint),1),{structural:true});
 };
 for(const [id,delta] of [['jointUp',-1],['jointDown',1]])$('#'+id).onclick=()=>{
  if(!ctx.canEdit())return;
  ctx.change(()=>{const current=ctx.state.joints.indexOf(joint),next=current+delta;if(next<0||next>=ctx.state.joints.length)return;[ctx.state.joints[current],ctx.state.joints[next]]=[ctx.state.joints[next],ctx.state.joints[current]]},{structural:true});
  $('#jointUp').disabled=ctx.state.joints.indexOf(joint)===0;$('#jointDown').disabled=ctx.state.joints.indexOf(joint)===ctx.state.joints.length-1;
 };
 $('#finishDesignOptions').onclick=closeOptions;
}

export function renderArmPanel(ctx){
 const state=ctx.state,esc=ctx.esc;
 if(!state.joints.some(j=>j.id===ctx.selectedJoint))ctx.selectedJoint=state.joints[0]?.id??null;
 const joint=state.joints.find(j=>j.id===ctx.selectedJoint);
 $('#sidebar').innerHTML=`
  <div class="step-intro"><h2 id="wizardTitle" tabindex="-1">${text(ctx,'Build your arm','搭建机械臂')}</h2><p>${text(ctx,'Choose a link, adjust its reach, then try its movement.','选择连杆，调整长度，再试着转动。')}</p></div>
  <div class="selection-row">${joint?`<select id="activeDesignJoint" aria-label="${text(ctx,'Choose a link','选择连杆')}">${state.joints.map((j,i)=>`<option value="${esc(j.id)}" ${j.id===joint.id?'selected':''}>${text(ctx,'Link','连杆')} ${i+1} · ${esc(builtInName(ctx,j.name))}</option>`).join('')}</select>`:''}<button id="addJoint" class="button secondary">${text(ctx,'Add link','添加连杆')}</button></div>
  ${joint?`<section class="selected-part-panel" aria-label="${text(ctx,'Selected link','所选连杆')}">
   ${range(ctx,'jointLength',text(ctx,'Length','长度'),joint.length,20,220,'mm')}
   <label class="field"><span>${text(ctx,'Movement','转动方式')}</span><select id="jointAxis">${['x','y','z'].map(axis=>`<option value="${axis}" ${joint.axis===axis?'selected':''}>${axisName(ctx,axis)}</option>`).join('')}</select></label>
   ${range(ctx,'jointAngle',text(ctx,'Try this joint','试着转动'),joint.angle,joint.min,joint.max,'°')}
   <div class="design-actions"><button id="armAdvanced" class="button secondary">${text(ctx,'More link options','更多连杆选项')}</button></div>
  </section>`:`<div class="empty-card"><p>${text(ctx,'Add a link to begin your arm.','先添加一根连杆。')}</p></div>`}`;
 if(joint)$('#activeDesignJoint').onchange=e=>{
  if(!ctx.canEdit())return;ctx.selectedJoint=e.target.value;ctx.robot?.selectJoint(ctx.selectedJoint);ctx.renderArm();
 };
 $('#addJoint').onclick=()=>ctx.change(()=>{
  const compact=!ctx.state.base.mobile&&ctx.state.base.profile==='compact';
  const item={id:ctx.uid(),name:text(ctx,'Joint','关节')+' '+(ctx.state.joints.length+1),axis:'x',length:compact?30:45,angle:0,min:-150,max:150,width:compact?8:10};
  ctx.state.joints.push(item);ctx.selectedJoint=item.id;
 },{structural:true});
 if(!joint)return;
 $('#jointAxis').onchange=e=>ctx.change(()=>joint.axis=e.target.value,{structural:true});
 ctx.bindSlider('jointLength',value=>{joint.length=value;ctx.rebuildRobot();ctx.updateMetrics()});
 ctx.bindSlider('jointAngle',value=>{joint.angle=value;ctx.rebuildRobot()});
 $('#armAdvanced').onclick=()=>{if(ctx.canEdit())openArmOptions(ctx)};
}

export function updateToolStatus(ctx){
 const status=$('#studentToolStatus');if(!status)return;
 let message,kind;
 if(ctx.handPending){message=text(ctx,'Checking the tool…','正在检查工具…');kind='pending'}
 else if(!ctx.state.parts.length){message=text(ctx,'Add your first shape. Keep it joined to the starting plate.','添加第一个形状，并让它与起始安装板连接。');kind='empty'}
 else if(ctx.handData?.valid){message=text(ctx,'Your tool is one connected piece.','工具已连成一体。');kind='valid'}
 else if(ctx.handData?.hasDesign===false){message=text(ctx,'Add a solid shape joined to the starting plate.','添加实体形状，并让它与起始安装板连接。');kind='invalid'}
 else{message=text(ctx,'Make your shapes overlap so the tool stays in one piece.','让形状相互重叠，连接成一个整体。');kind='invalid'}
 status.textContent=message;status.className=`part-status ${kind}`;status.dataset.state=kind;
}

function openShapeOptions(ctx){
 const selected=ctx.state.parts.find(part=>part.id===ctx.selectedPart);if(!selected)return;
 const id=selected.id;
 ctx.openDialog(`<div class="design-options"><h2>${text(ctx,'Shape options','形状选项')}</h2>
  <label class="field"><span>${text(ctx,'What does this shape do?','这个形状的作用')}</span><select id="shapeOperation"><option value="add" ${selected.operation==='add'?'selected':''}>${text(ctx,'Add material','添加材料')}</option><option value="cut" ${selected.operation==='cut'?'selected':''}>${text(ctx,'Cut an opening','切除开口')}</option></select></label>
  ${['position','rotation'].map(key=>`<h3>${key==='position'?text(ctx,'Exact position','精确位置'):text(ctx,'Rotation','旋转')} ${key==='position'?'(mm)':'(°)'}</h3><div class="axis-grid">${['X','Y','Z'].map((axis,index)=>`<label>${axis}<input type="number" data-vector="${key}" data-axis="${index}" min="${key==='rotation'?-180:index===0?-150:-100}" max="${key==='rotation'?180:index===1?220:150}" step="0.1" value="${number(selected[key][index])}" aria-label="${key==='position'?text(ctx,'Position','位置'):text(ctx,'Rotation','旋转')} ${axis}"></label>`).join('')}</div>`).join('')}
  <p id="designOptionMessage" class="stage-error" role="status"></p>
  <div class="sub-actions"><button id="duplicatePart">${text(ctx,'Duplicate','复制')}</button><button id="mirrorPart">${text(ctx,'Mirror','镜像')}</button><button id="removePart" class="danger">${text(ctx,'Remove shape','删除形状')}</button></div>
  <p class="stage-hint">${text(ctx,'X: width · Y: forward · Z: up. The starting plate stays protected.','X：宽度 · Y：前方 · Z：上方。起始安装板受到保护。')}</p>
  <button id="finishDesignOptions" class="button primary full">${text(ctx,'Done','完成')}</button></div>`);
 $('#shapeOperation').onchange=e=>changePart(ctx,id,part=>part.operation=e.target.value==='cut'?'cut':'add');
 $$('[data-vector]').forEach(input=>input.onchange=()=>{
  if(optionError(ctx,input))return;
  const vector=input.dataset.vector,axis=Number(input.dataset.axis);
  changePart(ctx,id,part=>part[vector][axis]=Number(input.value));
  const updated=ctx.state.parts.find(part=>part.id===id);if(updated)input.value=number(updated[vector][axis]);
 });
 const duplicate=mirror=>{
  if(!ctx.canEdit())return;
  const original=ctx.state.parts.find(part=>part.id===id);if(!original)return;
  closeOptions();ctx.change(()=>{
   const part={...ctx.copy(original),id:ctx.uid()};
   if(mirror){part.position[0]*=-1;part.rotation[1]*=-1;part.rotation[2]*=-1}else part.position[0]+=8;
   ctx.state.parts.push(part);ctx.state.parts=normalizeParts(ctx.state.parts);ctx.selectedPart=part.id;
  },{geometry:true});
 };
 $('#duplicatePart').onclick=()=>duplicate(false);$('#mirrorPart').onclick=()=>duplicate(true);
 $('#removePart').onclick=()=>{
  if(!ctx.canEdit())return;
  closeOptions();ctx.change(()=>{ctx.state.parts=normalizeParts(ctx.state.parts.filter(part=>part.id!==id));ctx.selectedPart=ctx.state.parts.at(-1)?.id??null},{geometry:true});
 };
 $('#finishDesignOptions').onclick=closeOptions;
}

export function renderHandPanel(ctx){
 const state=ctx.state,esc=ctx.esc;
 if(!state.parts.some(part=>part.id===ctx.selectedPart))ctx.selectedPart=state.parts.at(-1)?.id??null;
 const selected=state.parts.find(part=>part.id===ctx.selectedPart);
 const dimensions=[text(ctx,'Width','宽度'),text(ctx,'Length','长度'),text(ctx,'Thickness','厚度')];
 $('#sidebar').innerHTML=`
  <div class="step-intro"><h2 id="wizardTitle" tabindex="-1">${text(ctx,'Design your fixed tool','设计固定工具')}</h2><p>${text(ctx,'Join shapes into one solid tool. Drag the handles to move them.','把形状连成一个整体，拖动控件调整位置。')}</p></div>
  <div class="shape-palette palette" aria-label="${text(ctx,'Add a shape','添加形状')}">${['box','wedge','cylinder','ring'].map(type=>`<button class="shape-choice" data-add-shape="${type}" aria-label="${text(ctx,'Add','添加')} ${shapeName(ctx,type)}"><svg viewBox="0 0 28 28" aria-hidden="true">${icons[type]}</svg><span>${shapeName(ctx,type)}</span></button>`).join('')}</div>
  ${selected?`<div class="selection-row"><select id="activeDesignPart" aria-label="${text(ctx,'Choose a shape to edit','选择要编辑的形状')}">${state.parts.map((part,index)=>`<option value="${esc(part.id)}" ${part.id===selected.id?'selected':''}>${shapeName(ctx,part.type)} ${index+1}${part.operation==='cut'?text(ctx,' · Cut',' · 切除'):''}</option>`).join('')}</select></div>
  <section class="selected-part-panel" aria-label="${text(ctx,'Selected shape','所选形状')}">
   <div class="shape-dimensions axis-grid">${dimensions.map((label,axis)=>`<label>${label}<span class="unit"> mm</span><input type="number" data-size-axis="${axis}" min="${selected.type==='ring'&&axis<2?10:1}" max="220" step="0.1" value="${number(selected.size[axis])}" aria-label="${label}"></label>`).join('')}</div>
   <div class="design-actions"><button id="toolAdvanced" class="button secondary">${text(ctx,'More shape options','更多形状选项')}</button></div>
  </section>`:''}
  <div id="studentToolStatus" class="part-status" role="status" aria-live="polite"></div>`;
 updateToolStatus(ctx);
 $$('[data-add-shape]').forEach(button=>button.onclick=()=>ctx.change(()=>{
  const part=makePart(button.dataset.addShape,ctx.uid());ctx.state.parts.push(part);ctx.state.parts=normalizeParts(ctx.state.parts);ctx.selectedPart=part.id;
 },{geometry:true}));
 if(!selected)return;
 $('#activeDesignPart').onchange=e=>{
  if(!ctx.canEdit())return;ctx.selectedPart=e.target.value;ctx.renderHand();ctx.rebuildHandEditor();
 };
 $$('[data-size-axis]').forEach(input=>input.onchange=()=>{
  if(!validNumber(input)){input.setAttribute('aria-invalid','true');return}
  input.removeAttribute('aria-invalid');
  const axis=Number(input.dataset.sizeAxis),min=selected.type==='ring'&&axis<2?10:1;
  const next=Math.max(min,Math.min(220,Number(input.value)));
  changePart(ctx,selected.id,part=>{
   // Resizing keeps an unrotated shape anchored at its near edge and underside.
   const previous=part.size[axis];part.size[axis]=next;
   if((axis===1||axis===2)&&part.rotation.every(angle=>Math.abs(angle)<1e-8))part.position[axis]+=(next-previous)/2;
  });
 });
 $('#toolAdvanced').onclick=()=>{if(ctx.canEdit())openShapeOptions(ctx)};
}
