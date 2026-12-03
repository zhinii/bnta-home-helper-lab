import {SCENARIOS} from './environments.js';
import {baseMotionFitsBounds} from './program.js';
import {projectFingerprint,createAttempt} from './project-store.js';

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const clone = value => JSON.parse(JSON.stringify(value));
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const words = {
 programTitle:['Teach the moves','教机器人行动'],
 programIntro:['Move the robot, then add each position in order.','调整机器人，按顺序加入各个位置。'],
 empty:['Your program starts here','从这里开始编程'],
 emptyHint:['Move to your first position, then choose “Add this move”.','调整到第一个位置，然后点击“加入这一步动作”。'],
 moves:['Your moves','你的动作序列'],editShort:['Edit','编辑'],edit:['Edit this move','编辑这一步'],seconds:['Seconds','秒数'],name:['Name','名称'],up:['Move earlier','提前'],down:['Move later','延后'],duplicate:['Copy','复制'],remove:['Delete','删除'],
 inspect:['See joint positions','查看关节位置'],repeat:['Repeat','重复'],times:['Times','次数'],ungroup:['Remove repeat','取消重复组'],joint:['Joint','关节'],angle:['Angle','角度'],distance:['Distance','距离'],wait:['Wait','等待'],drive:['Drive base','移动底座'],turn:['Turn base','转动底座'],
 more:['More instructions','更多指令'],moreShort:['More','更多'],reviewMove:['Review a move','检查动作'],allChecks:['All checks','全部检查'],moreHint:['Use these when your program needs a pause, one joint move or a repeat.','需要暂停、单独移动关节或重复时，可以使用这些指令。'],addWait:['Add a wait','添加等待'],addJoint:['Move one joint','移动一个关节'],addDrive:['Add a base drive','添加底座移动'],addTurn:['Add a base turn','添加底座转向'],repeatSelected:['Repeat selected moves','重复选中的动作'],selectMoves:['Select consecutive moves, then repeat them.','先选择连续的动作，再设置重复。'],select:['Select for repeat','选择用于重复'],selectConsecutive:['Choose one or more consecutive moves first.','请先选择一条或多条连续动作。'],
 controlTitle:['Move your robot','调整机器人'],chooseJoint:['Choose a joint','选择关节'],jointHint:['Slide to move this joint.','拖动滑块移动这个关节。'],baseTitle:['Move the omni-wheel base','移动全向轮底座'],baseHint:['Slide sideways as well as forward and back.','可以向左右平移，也可以前进和后退。'],forward:['Forward','前进'],back:['Back','后退'],left:['Slide left','向左平移'],right:['Slide right','向右平移'],
 capture:['Add this move','加入这一步动作'],moveName:['Name this move (optional)','动作名称（选填）'],added:['Move added to your program.','动作已加入程序。'],captureHint:['Rehearsal: the object moves during the test.','动作预演：物体在测试时才会移动。'],
 precision:['Fine controls','精细调整'],precisionHint:['Use exact values when the tool needs a small adjustment.','工具需要微调时，可以输入精确数值。'],heading:['Base heading','底座朝向'],start:['Use this as the starting position','将此设为起始位置'],resetPose:['Return to starting position','回到起始位置'],saved:['Saved positions','已保存姿态'],savePosition:['Save this position for later','保存此姿态备用'],reuse:['Add to program','加入程序'],update:['Replace with current position','用当前姿态更新'],previewPose:['Show this position','显示此姿态'],
 approach:['Approach the object','接近物体'],lift:['Lift the object','抬起物体'],carry:['Carry to the destination','搬到目标位置'],lower:['Put the object down','放下物体'],withdraw:['Move the tool away','移开工具'],move:['Move','动作'],
 needsFix:['One fix before the test','测试前先改一处'],checkingTool:['Preparing your tool…','正在准备工具…'],testError:['The test stopped','测试已停止'],testErrorHint:['Check the instruction message, then try again.','检查指令提示，再试一次。'],
 testTitle:['Try your robot','试试你的机器人'],testIntro:['Run your moves and watch the object.','运行你的动作，观察物体。'],run:['Run test','开始测试'],again:['Run again','再试一次'],resume:['Continue test','继续测试'],pause:['Pause','暂停'],stop:['Stop and reset','停止并重置'],ready:['Ready to try','准备测试'],running:['Testing your moves…','正在测试动作…'],settling:['Checking the final placement…','正在检查最终放置…'],paused:['Test paused','测试已暂停'],success:['You completed the task!','任务完成！'],incomplete:['Try one change','改一处，再试试'],stale:['Your design changed','设计已修改'],staleHint:['Run the test again to check your latest design.','请重新测试最新设计。'],
 successHint:['The object is resting at its destination, and every part of the robot has moved away.','物体已稳稳放在目标位置，机器人各部分均已移开。'],readyHint:['Start from the pickup point. Your fixed tool must carry the object using contact.','从取物点开始。固定工具要通过接触来承托和搬运物体。'],runningHint:['Watch the next move. You can pause to inspect what happens.','观察下一步动作。需要仔细查看时，可以暂停。'],settlingHint:['Let the object come to rest before judging the result.','等待物体静止后再判断结果。'],pausedHint:['Continue when you are ready, or stop to change your moves.','准备好后继续测试，或停止测试后修改动作。'],collisionHint:['The robot touched an obstacle. Give it more space in your movement sequence.','机器人碰到了障碍物。请调整动作，让路径留出更多空间。'],dropHint:['The object fell. Change your tool or add a gentler move that keeps it supported.','物体掉落了。请修改工具，或添加更平稳、能持续承托物体的动作。'],tipHint:['The object tipped too far. Keep the tool level while you carry it.','物体倾斜过大。搬运时请让工具保持水平。'],releaseHint:['The robot is still touching the object. Add one more move to withdraw the tool.','机器人仍然接触着物体。请再添加一步，让工具退出。'],supportHint:['Place the object on the destination surface before moving the tool away.','先把物体放到目标支撑面上，再移开工具。'],pickupHint:['The tool did not pick up the object yet. Adjust its shape or its approach.','工具还没有取起物体。请调整工具形状或接近动作。'],transportHint:['The object has not reached the destination. Add moves that carry it there.','物体还没到达目标位置。请继续添加搬运动作。'],editProgram:['Change my moves','修改动作'],editTool:['Change my tool','修改工具'],
 picked:['Made contact','接触物体'],moved:['Moved the object','搬动物体'],placed:['Placed and released','放好并移开'],details:['Details and history','详情和记录'],elapsed:['Time','用时'],contacts:['Obstacle contacts','障碍物接触'],drops:['Drops','掉落'],remaining:['Distance to target','距目标距离'],reflection:['What will you try or change next?','下一次你要尝试或修改什么？'],record:['Save this attempt','保存本次尝试'],recorded:['Attempt saved','本次尝试已保存'],recordHint:['Save the result and your idea before changing the design.','修改设计前，可以保存结果和想法。'],noAttempts:['Your saved attempts will appear here.','保存后的尝试会显示在这里。'],previous:['Previous attempts','之前的尝试'],restore:['Restore this design and program','恢复此设计和程序'],noReflection:['No note saved.','没有保存备注。'],notReady:['Finish the test before saving an attempt.','请先完成测试，再保存尝试。'],savedToast:['Attempt saved with this design and program.','结果、设计和程序已一同保存。'],
 outside:['Keep the whole base inside the room.','请让整个底座保持在房间内。'],angleLimit:['Use an angle inside this joint’s limits.','请输入该关节限位内的角度。'],changedJoints:['This position no longer matches your joints. Adjust the robot and replace this position.','此姿态已不适用于当前关节。请调整机器人，再用当前姿态更新。'],startSet:['Starting position updated. Test your moves again.','起始位置已更新，请重新测试动作。'],poseSaved:['Position saved for later.','姿态已保存，可稍后使用。'],physicsLimit:['This is a simplified contact simulation.','这是简化的接触模拟。'],
};
const t = (ctx,key) => words[key]?.[ctx.state.lang === 'zh' ? 1 : 0] ?? key;
let chosenJoint = null, moveNameDraft = '';
const closeDialog=()=>$('#dialog')?.close();
function showDialog(ctx,html){ctx.openDialog(html)}

function currentPose(ctx) {
 return ctx.livePose || {angles:ctx.state.joints.map(j=>j.angle),base:{...ctx.state.base}};
}
function label(ctx,block) {
 if(block.type==='pose')return block.label || t(ctx,'move');
 if(block.type==='joint')return `${t(ctx,'joint')} ${ctx.state.joints.findIndex(j=>j.id===block.jointId)+1}`;
 if(block.type==='repeat')return `${t(ctx,'repeat')} ×${block.count}`;
 return t(ctx,block.type);
}
function locate(ctx,path) {
 const route=path.split('.').map(Number);let list=ctx.state.program;
 for(const i of route.slice(0,-1))list=list[i].steps;
 const index=route.at(-1);return {list,index,block:list[index]};
}
function fresh(ctx,block) { return {...clone(block),id:ctx.uid(),...(block.type==='repeat'?{steps:block.steps.map(b=>fresh(ctx,b))}:{})}; }
function addBlock(ctx,block) { ctx.change(()=>ctx.state.program.push(fresh(ctx,block))); }
function defaultMoveName(ctx) {
 const n=ctx.state.program.filter(b=>b.type==='pose').length;
 return n<5?t(ctx,['approach','lift','carry','lower','withdraw'][n]):`${t(ctx,'move')} ${n+1}`;
}

function moveFields(ctx,block,path) {
 const {state}=ctx,esc=ctx.esc||escapeHTML;
 return `${block.type==='pose'?`<label>${t(ctx,'name')}<input data-block-field="label" data-path="${path}" maxlength="60" value="${esc(block.label||'')}"></label><details class="pose-values"><summary>${t(ctx,'inspect')}</summary><p>${block.angles.map((a,i)=>`J${i+1}: ${Number(a).toFixed(1)}°`).join(' · ')}<br>X ${Number(block.base?.x??state.base.x).toFixed(1)}, Z ${Number(block.base?.z??state.base.z).toFixed(1)}</p></details>`:''}${block.type==='joint'?`<label>${t(ctx,'joint')}<select data-block-field="jointId" data-path="${path}">${state.joints.map((j,i)=>`<option value="${esc(j.id)}" ${j.id===block.jointId?'selected':''}>${t(ctx,'joint')} ${i+1}</option>`).join('')}</select></label>`:''}${['joint','drive','turn','repeat'].includes(block.type)?`<label>${t(ctx,block.type==='repeat'?'times':block.type==='drive'?'distance':'angle')}<input data-path="${path}" data-block-field="${block.type==='repeat'?'count':block.type==='drive'?'distance':'angle'}" type="number" ${block.type==='repeat'?'min="1" max="20" step="1"':''} value="${esc(block.type==='repeat'?block.count:block.type==='drive'?block.distance:block.angle)}"></label>`:''}${block.type!=='repeat'?`<label>${t(ctx,'seconds')}<input type="number" min="0.017" max="600" step=".1" data-path="${path}" data-block-field="duration" value="${esc(block.duration??'')}"></label>`:''}`;
}
function editMove(ctx,path) {
 const {list,index,block}=locate(ctx,path),esc=ctx.esc||escapeHTML;
 showDialog(ctx,`<h2>${t(ctx,'edit')}</h2><p>${esc(label(ctx,block))}</p>${moveFields(ctx,block,path)}<div class="program-actions">${block.type==='pose'?`<button data-block-action="preview">${t(ctx,'previewPose')}</button><button data-block-action="update">${t(ctx,'update')}</button>`:''}<button data-block-action="up" ${index===0?'disabled':''}>${t(ctx,'up')}</button><button data-block-action="down" ${index===list.length-1?'disabled':''}>${t(ctx,'down')}</button><button data-block-action="copy">${t(ctx,'duplicate')}</button><button data-block-action="delete">${t(ctx,'remove')}</button>${block.type==='repeat'?`<button data-block-action="ungroup">${t(ctx,'ungroup')}</button>`:''}</div>`);
 $$('[data-block-field]').forEach(el=>el.onchange=()=>ctx.change(()=>{const key=el.dataset.blockField;block[key]=['jointId','label'].includes(key)?el.value:el.value===''?null:Number(el.value)}));
 $$('[data-block-action]').forEach(el=>el.onclick=()=>{
  if(!ctx.canEdit())return;
  const action=el.dataset.blockAction;
  if(action==='preview'){
   const layout=ctx.state.joints.map(j=>j.id);
   if(block.angles.length!==layout.length||!Array.isArray(block.jointIds)||block.jointIds.length!==layout.length||block.jointIds.some((id,i)=>id!==layout[i])||block.angles.some((angle,i)=>!Number.isFinite(angle)||angle<ctx.state.joints[i].min||angle>ctx.state.joints[i].max)){ctx.toast(t(ctx,'changedJoints'));return}
   closeDialog();updatePose(ctx,{angles:[...block.angles],base:{...ctx.state.base,...block.base}});renderProgramDock(ctx);return;
  }
  closeDialog();ctx.change(()=>{
   switch(action){
    case 'update':block.angles=[...currentPose(ctx).angles];block.base={...currentPose(ctx).base};block.jointIds=ctx.state.joints.map(j=>j.id);break;
    case 'up':if(index>0)[list[index-1],list[index]]=[list[index],list[index-1]];break;
    case 'down':if(index+1<list.length)[list[index+1],list[index]]=[list[index],list[index+1]];break;
    case 'copy':list.splice(index+1,0,fresh(ctx,block));break;
    case 'delete':list.splice(index,1);break;
    case 'ungroup':list.splice(index,1,...block.steps);break;
   }
  });
 });
}
function moreInstructions(ctx){
 const {state}=ctx,esc=ctx.esc||escapeHTML;
 showDialog(ctx,`<h2>${t(ctx,'more')}</h2><p>${t(ctx,'moreHint')}</p><div class="program-actions"><button id="moreFineControls">${t(ctx,'precision')}</button><button id="addWait">${t(ctx,'addWait')}</button><button id="addJointMove" ${state.joints.length?'':'disabled'}>${t(ctx,'addJoint')}</button>${state.base.mobile?`<button id="addDrive">${t(ctx,'addDrive')}</button><button id="addTurn">${t(ctx,'addTurn')}</button>`:''}</div>${state.program.length?`<h3>${t(ctx,'repeatSelected')}</h3><p>${t(ctx,'selectMoves')}</p><div class="repeat-selection">${state.program.map((block,index)=>`<label class="repeat-choice"><input type="checkbox" data-select-block="${index}"><span>${index+1}. ${esc(label(ctx,block))}</span></label>`).join('')}</div><button id="repeatProgram" class="button secondary">${t(ctx,'repeatSelected')}</button>`:''}`);
 $('#moreFineControls').onclick=()=>{closeDialog();fineControls(ctx)};
 const append=block=>{if(!ctx.canEdit())return;closeDialog();addBlock(ctx,block)};
 $('#addWait').onclick=()=>append({type:'wait',duration:1});
 $('#addJointMove').onclick=()=>{const j=state.joints[0];if(j)append({type:'joint',jointId:j.id,angle:j.angle,duration:2})};
 $('#addDrive')?.addEventListener('click',()=>append({type:'drive',distance:20,duration:2}));
 $('#addTurn')?.addEventListener('click',()=>append({type:'turn',angle:45,duration:2}));
 $('#repeatProgram')?.addEventListener('click',()=>{
  const selected=$$('[data-select-block]:checked').map(el=>+el.dataset.selectBlock);
  if(!selected.length||selected.some((n,i)=>i>0&&n!==selected[i-1]+1)){ctx.toast(t(ctx,'selectConsecutive'));return}
  if(!ctx.canEdit())return;closeDialog();ctx.change(()=>{const steps=state.program.splice(selected[0],selected.length);state.program.splice(selected[0],0,{id:ctx.uid(),type:'repeat',count:2,steps})});
 });
}
function reviewValidation(ctx){
 const validation=ctx.programValidation(),esc=ctx.esc||escapeHTML;
 const messages=validation.errorDetails?.length?validation.errorDetails.map(detail=>ctx.validationMessage({...validation,errorDetails:[detail]})):validation.errors?.length?validation.errors:[ctx.validationMessage(validation)];
 const instruction=validation.errorDetails?.[0]?.params?.instruction;
 const first=Number.isInteger(instruction)&&instruction>0?ctx.state.program[instruction-1]:null;
 const choices=[];
 const collect=(blocks,prefix='')=>blocks.forEach((block,index)=>{const path=prefix+index;choices.push({path,block});if(block.type==='repeat')collect(block.steps,path+'.')});
 if(first&&first.type!=='repeat')choices.push({path:String(instruction-1),block:first});else collect(ctx.state.program);
 showDialog(ctx,`<h2>${t(ctx,'reviewMove')}</h2><p class="validation-message">${esc(messages[0]||t(ctx,'needsFix'))}</p><div class="program-actions">${choices.map(({path,block})=>`<button data-review-move="${path}">${t(ctx,'editShort')} ${path.split('.').map(i=>+i+1).join('.')}: ${esc(label(ctx,block))}</button>`).join('')}</div>${messages.length>1?`<details class="advanced-settings"><summary>${t(ctx,'allChecks')} (${messages.length})</summary><ul class="validation-messages">${messages.map(message=>`<li>${esc(message)}</li>`).join('')}</ul></details>`:''}`);
 $$('[data-review-move]').forEach(button=>button.onclick=()=>{closeDialog();editMove(ctx,button.dataset.reviewMove)});
}
export function renderProgramPanel(ctx) {
 const {state}=ctx,esc=ctx.esc||escapeHTML,validation=ctx.programValidation();
 const cards=(blocks,prefix='')=>blocks.map((block,index)=>{
  const path=prefix+index,ordinal=path.split('.').map(i=>+i+1).join('.');
  return `<article class="program-step" data-block-id="${esc(block.id)}"><div class="program-step-heading"><span class="step-number">${ordinal}</span><strong>${esc(label(ctx,block))}</strong><button data-edit-move="${path}" aria-label="${esc(t(ctx,'edit')+' '+ordinal)}">${t(ctx,'editShort')}</button></div>${block.type==='repeat'?`<div class="repeat-children">${cards(block.steps,path+'.')}</div>`:''}</article>`;
 }).join('');
 $('#sidebar').innerHTML=`<div class="step-intro"><div class="program-heading"><h2 id="wizardTitle" tabindex="-1">${t(ctx,'programTitle')}</h2><button id="moreInstructions" class="button secondary" aria-label="${t(ctx,'more')}">${t(ctx,'moreShort')}</button></div><p>${t(ctx,'programIntro')}</p></div>${state.program.length?`<div class="program-sequence" aria-label="${t(ctx,'moves')}">${cards(state.program)}</div>`:`<div class="empty-card"><strong>${t(ctx,'empty')}</strong><p>${t(ctx,'emptyHint')}</p></div>`}${state.program.length&&!validation.valid?`<button id="reviewValidation" class="button secondary validation-review">${t(ctx,'reviewMove')}</button>`:''}`;
 $$('[data-edit-move]').forEach(button=>button.onclick=()=>editMove(ctx,button.dataset.editMove));
 $('#moreInstructions').onclick=()=>moreInstructions(ctx);
 $('#reviewValidation')?.addEventListener('click',()=>reviewValidation(ctx));
}

function updatePose(ctx,pose) {
 ctx.livePose=pose;ctx.robot?.update(pose.angles,pose.base);ctx.updateHUD();
}
function changeLiveBase(ctx,candidate) {
 if(!ctx.canEdit())return;
 const before=currentPose(ctx),bounds=SCENARIOS[ctx.state.scenario].floorBounds;
 if(!['x','z','yaw'].every(key=>Number.isFinite(candidate[key]))||!baseMotionFitsBounds(before.base,candidate,bounds)){
  ctx.toast(t(ctx,'outside'));return false;
 }
 updatePose(ctx,{angles:[...before.angles],base:candidate});return true;
}

function poseBlock(ctx){return {id:ctx.uid(),type:'pose',label:moveNameDraft.trim()||defaultMoveName(ctx),angles:[...currentPose(ctx).angles],jointIds:ctx.state.joints.map(j=>j.id),base:{...currentPose(ctx).base},duration:3}}
function bindLiveControls(ctx){
 $$('[data-live-joint],[data-live-angle]').forEach(el=>{
  const apply=()=>{
   if(!ctx.canEdit())return;
   const i=+(el.dataset.liveJoint??el.dataset.liveAngle),value=Number(el.value),j=ctx.state.joints[i];
   if(el.value===''||!Number.isFinite(value)||value<j.min||value>j.max){ctx.toast(t(ctx,'angleLimit'));el.value=currentPose(ctx).angles[i];return}
   const current=currentPose(ctx);updatePose(ctx,{angles:current.angles.map((v,n)=>n===i?value:v),base:{...current.base}});
  };
  if(el.type==='range')el.oninput=apply;else el.onchange=apply;
 });
 $$('[data-live-base]').forEach(el=>el.onchange=()=>{
  if(el.value===''||!changeLiveBase(ctx,{...currentPose(ctx).base,[el.dataset.liveBase]:Number(el.value)}))el.value=currentPose(ctx).base[el.dataset.liveBase];
 });
}
function fineControls(ctx){
 const {state}=ctx,esc=ctx.esc||escapeHTML,pose=currentPose(ctx),index=state.joints.findIndex(j=>j.id===chosenJoint),joint=state.joints[index];
 showDialog(ctx,`<h2>${t(ctx,'precision')}</h2><p>${t(ctx,'precisionHint')}</p><label for="poseName">${t(ctx,'moveName')}</label><input id="poseName" maxlength="60" placeholder="${esc(defaultMoveName(ctx))}" value="${esc(moveNameDraft)}">${joint?`<label>${t(ctx,'angle')} · ${t(ctx,'joint')} ${index+1}<input id="liveN${index}" data-live-angle="${index}" type="number" min="${joint.min}" max="${joint.max}" step=".1" value="${Number(pose.angles[index]).toFixed(1)}"></label>`:''}${state.base.mobile?`<div class="axis-grid">${['x','z','yaw'].map(key=>`<label>${key==='yaw'?t(ctx,'heading'):key.toUpperCase()}<input data-live-base="${key}" type="number" step=".1" value="${Number(pose.base[key]).toFixed(1)}"></label>`).join('')}</div>`:''}<div class="program-actions"><button id="setStartPose">${t(ctx,'start')}</button><button id="resetTeachPose">${t(ctx,'resetPose')}</button><button id="saveReusablePose">${t(ctx,'savePosition')}</button></div>${state.poses.length?`<h3>${t(ctx,'saved')}</h3>${state.poses.map((p,i)=>`<details class="pose-card"><summary>${esc(p.label||t(ctx,'move'))}</summary><p>${p.angles.map((v,j)=>`J${j+1}: ${Number(v).toFixed(1)}°`).join(' · ')}</p><div class="program-actions"><button data-reuse-pose="${i}">${t(ctx,'reuse')}</button><button data-update-pose="${i}">${t(ctx,'update')}</button><button data-delete-pose="${i}">${t(ctx,'remove')}</button></div></details>`).join('')}`:''}`);
 $('#poseName').oninput=event=>{moveNameDraft=event.target.value};bindLiveControls(ctx);
 $('#saveReusablePose').onclick=()=>{if(!ctx.canEdit())return;const block=poseBlock(ctx);closeDialog();ctx.change(()=>ctx.state.poses.push(block));ctx.toast(t(ctx,'poseSaved'))};
 $('#setStartPose').onclick=()=>{if(!ctx.canEdit())return;closeDialog();ctx.change(()=>{const current=currentPose(ctx);ctx.state.joints.forEach((j,i)=>j.angle=current.angles[i]);ctx.state.base={...current.base}});ctx.toast(t(ctx,'startSet'))};
 $('#resetTeachPose').onclick=()=>{if(!ctx.canEdit())return;updatePose(ctx,{angles:ctx.state.joints.map(j=>j.angle),base:{...ctx.state.base}});renderProgramDock(ctx)};
 $$('[data-reuse-pose]').forEach(el=>el.onclick=()=>{if(!ctx.canEdit())return;closeDialog();addBlock(ctx,ctx.state.poses[+el.dataset.reusePose])});
 $$('[data-update-pose]').forEach(el=>el.onclick=()=>{if(!ctx.canEdit())return;closeDialog();ctx.change(()=>{const p=ctx.state.poses[+el.dataset.updatePose],current=currentPose(ctx);p.angles=[...current.angles];p.base={...current.base};p.jointIds=ctx.state.joints.map(j=>j.id)})});
 $$('[data-delete-pose]').forEach(el=>el.onclick=()=>{if(!ctx.canEdit())return;closeDialog();ctx.change(()=>ctx.state.poses.splice(+el.dataset.deletePose,1))});
 updateStudentProgramUI(ctx);
}
export function renderProgramDock(ctx) {
 const {state}=ctx,esc=ctx.esc||escapeHTML,pose=currentPose(ctx);
 if(!state.joints.some(j=>j.id===chosenJoint))chosenJoint=state.joints[0]?.id;
 const index=state.joints.findIndex(j=>j.id===chosenJoint),joint=state.joints[index];ctx.robot?.selectJoint?.(chosenJoint);
 $('#programDock').innerHTML=`<div class="teach-controls-grid">${joint?`<div class="joint-control"><label for="activeTeachJoint">${t(ctx,'chooseJoint')}</label><select id="activeTeachJoint" aria-label="${t(ctx,'chooseJoint')}">${state.joints.map((j,i)=>`<option value="${esc(j.id)}" ${j.id===chosenJoint?'selected':''}>${t(ctx,'joint')} ${i+1}</option>`).join('')}</select><label for="liveJ${index}">${t(ctx,'angle')} <output id="liveV${index}">${Number(pose.angles[index]).toFixed(1)}°</output></label><input id="liveJ${index}" data-live-joint="${index}" type="range" min="${joint.min}" max="${joint.max}" step=".1" value="${pose.angles[index]}" aria-label="${t(ctx,'joint')} ${index+1}"></div>`:''}${state.base.mobile?`<div class="base-control"><div class="base-pad" aria-label="${t(ctx,'baseTitle')}"><button data-slide-base="forward" class="pad-forward">${t(ctx,'forward')}</button><button data-slide-base="left" class="pad-left">${t(ctx,'left')}</button><button data-slide-base="right" class="pad-right">${t(ctx,'right')}</button><button data-slide-base="back" class="pad-back">${t(ctx,'back')}</button></div></div>`:''}<div class="move-capture"><button id="capturePose" class="button primary">${t(ctx,'capture')}</button><button id="fineControls" class="button secondary">${t(ctx,'precision')}</button></div></div><p class="rehearsal-note">${t(ctx,'captureHint')}</p>`;
 $('#activeTeachJoint')?.addEventListener('change',event=>{chosenJoint=event.target.value;renderProgramDock(ctx)});bindLiveControls(ctx);
 $$('[data-slide-base]').forEach(el=>el.onclick=()=>{
  const before=currentPose(ctx).base,candidate={...before},yaw=before.yaw*Math.PI/180;
  const direction=el.dataset.slideBase,forward=direction==='forward'?20:direction==='back'?-20:0,side=direction==='right'?20:direction==='left'?-20:0;
  candidate.x+=Math.cos(yaw)*side-Math.sin(yaw)*forward;candidate.z-=Math.sin(yaw)*side+Math.cos(yaw)*forward;changeLiveBase(ctx,candidate);
 });
 $('#capturePose').onclick=()=>{if(!ctx.canEdit())return;const block=poseBlock(ctx);moveNameDraft='';ctx.change(()=>ctx.state.program.push(block));ctx.toast(t(ctx,'added'))};
 $('#fineControls').onclick=()=>fineControls(ctx);updateStudentProgramUI(ctx);
}

function runState(ctx) {
 const current=ctx.runFingerprint===projectFingerprint(ctx.state),metrics=current?(ctx.lastMetrics||ctx.simulation?.metrics):null;
 const running=!!ctx.simActive,paused=ctx.runner?.state.status==='paused'||(!running&&ctx.runner?.state.status==='complete'&&ctx.settleTime>0),complete=ctx.runner?.state.status==='complete'&&!running&&ctx.settleTime<=0;
 return {current,metrics,running,paused,complete,error:ctx.runner?.state.status==='error',success:complete&&!!metrics?.success};
}
function resultCopy(ctx,status) {
 const {metrics:m,running,paused,complete,success}=status;
 if(ctx.resultStale)return ['stale','staleHint'];
 if(running)return ctx.runner?.state.status==='complete'?['settling','settlingHint']:['running','runningHint'];
 if(paused)return ['paused','pausedHint'];
 if(status.error)return ['testError','testErrorHint'];
 if(success)return ['success','successHint'];
 if(complete&&m){
  if(m.collisions)return ['incomplete','collisionHint'];
  if(m.drops)return ['incomplete','dropHint'];
  if(m.uprightViolation)return ['incomplete','tipHint'];
  if(!m.engaged)return ['incomplete','pickupHint'];
  if(m.distance<30&&(m.touchingHand||m.touchingRobot))return ['incomplete','releaseHint'];
  if(m.transported&&m.distance<30)return ['incomplete','supportHint'];
  return ['incomplete','transportHint'];
 }
 return ['ready','readyHint'];
}
function saveAttempt(ctx){
 const status=runState(ctx);
 if(!status.complete||!status.current||!status.metrics||ctx.resultStale||ctx.attemptRecorded){ctx.toast(t(ctx,'notReady'));return}
 ctx.attemptRecorded=true;ctx.state.attempts.push(createAttempt(ctx.state,status.metrics,{reflection:ctx.state.reflection,fingerprint:ctx.runFingerprint}));ctx.state.attempts=ctx.state.attempts.slice(-30);ctx.persist();closeDialog();updateStudentProgramUI(ctx);ctx.toast(t(ctx,'savedToast'));
}
function recordDialog(ctx){
 const esc=ctx.esc||escapeHTML;
 showDialog(ctx,`<h2>${t(ctx,'record')}</h2><section id="recordPanel" class="record-panel"><label for="reflection">${t(ctx,'reflection')}</label><textarea id="reflection" rows="3" maxlength="1000">${esc(ctx.state.reflection||'')}</textarea><p>${t(ctx,'recordHint')}</p><button id="recordAttempt" class="button primary">${t(ctx,'record')}</button></section>`);
 $('#reflection').oninput=event=>{ctx.state.reflection=event.target.value;ctx.persist()};$('#recordAttempt').onclick=()=>saveAttempt(ctx);updateStudentProgramUI(ctx);
}
function testDetails(ctx){
 showDialog(ctx,`<h2>${t(ctx,'details')}</h2><dl class="test-metrics"><div><dt>${t(ctx,'elapsed')}</dt><dd><span id="elapsedMetric">0.0</span> s</dd></div><div><dt>${t(ctx,'contacts')}</dt><dd id="collisionMetric">0</dd></div><div><dt>${t(ctx,'drops')}</dt><dd id="dropMetric">0</dd></div><div><dt>${t(ctx,'remaining')}</dt><dd><span id="distanceMetric">—</span> mm</dd></div></dl><div id="eventFeed" class="event-feed"></div><h3>${t(ctx,'previous')}</h3><div id="attemptList">${historyHTML(ctx)}</div><p>${t(ctx,'physicsLimit')}</p>`);bindHistory(ctx);updateStudentProgramUI(ctx);
}
export function renderTestPanel(ctx) {
 $('#sidebar').innerHTML=`<div class="step-intro"><h2 id="wizardTitle" tabindex="-1">${t(ctx,'testTitle')}</h2><p>${t(ctx,'testIntro')}</p></div><section class="result-card"><h3 id="resultHeading">${t(ctx,'ready')}</h3><p id="resultMessage">${t(ctx,'readyHint')}</p><div class="progress-line"><i id="resultProgress" style="width:0%"></i></div><div class="result-checks" id="resultChecks"></div></section><div class="test-controls"><button id="runProgram" class="button primary">${t(ctx,'run')}</button><button id="pauseProgram" class="button secondary" hidden>${t(ctx,'pause')}</button><button id="resetProgram" class="button secondary" hidden>${t(ctx,'stop')}</button></div><div id="testRevisionActions" class="program-actions" hidden><button id="reviseProgram">${t(ctx,'editProgram')}</button><button id="reviseTool">${t(ctx,'editTool')}</button></div><div class="test-secondary-actions"><button id="openRecordAttempt" class="button secondary" hidden>${t(ctx,'record')}</button><button id="openTestDetails" class="button quiet">${t(ctx,'details')}</button></div>`;
 $('#runProgram').onclick=()=>{if(ctx.testGate&&!ctx.testGate().allowed){updateStudentProgramUI(ctx);return}ctx.startProgram(false)};
 $('#pauseProgram').onclick=()=>{ctx.runner?.pause();ctx.simActive=false;ctx.updateHUD()};$('#resetProgram').onclick=()=>ctx.resetTask();
 $('#reviseProgram').onclick=event=>ctx.setStage(event.currentTarget.dataset.stage||'program');$('#reviseTool').onclick=()=>ctx.setStage('hand');
 $('#openRecordAttempt').onclick=()=>recordDialog(ctx);$('#openTestDetails').onclick=()=>testDetails(ctx);updateStudentProgramUI(ctx);
}

function historyHTML(ctx) {
 const esc=ctx.esc||escapeHTML,attempts=ctx.state.attempts;
 if(!attempts.length)return `<p>${t(ctx,'noAttempts')}</p>`;
 return attempts.slice().reverse().map((a,n)=>`<details class="attempt-card"><summary>${esc((ctx.state.lang==='zh'?SCENARIOS[a.scenario]?.zh:SCENARIOS[a.scenario]?.title)||a.scenario)} · ${a.success?'✓':t(ctx,'incomplete')}</summary><p>${esc(a.date||'')}<br>${t(ctx,'contacts')}: ${a.collisions??0} · ${t(ctx,'drops')}: ${a.drops??0}</p><p>${esc(a.reflection||t(ctx,'noReflection'))}</p>${a.snapshot&&ctx.restoreAttempt?`<button data-restore-attempt="${attempts.length-1-n}">${t(ctx,'restore')}</button>`:''}</details>`).join('');
}
function bindHistory(ctx) { $$('[data-restore-attempt]').forEach(el=>el.onclick=()=>{if(ctx.canEdit()){closeDialog();ctx.restoreAttempt(+el.dataset.restoreAttempt)}}); }

export function updateStudentProgramUI(ctx) {
 const stage=ctx.getStage?.(),status=runState(ctx),pose=currentPose(ctx),locked=status.running||status.paused;
 $$('[data-live-joint],[data-live-angle],[data-live-base],[data-slide-base],#capturePose,#setStartPose,#saveReusablePose,#resetTeachPose,#activeTeachJoint').forEach(el=>el.disabled=locked);
 for(let i=0;i<pose.angles.length;i++){
  const value=$('#liveV'+i),range=$('#liveJ'+i),number=$('#liveN'+i);
  if(value)value.textContent=Number(pose.angles[i]).toFixed(1)+'°';
  if(range&&document.activeElement!==range)range.value=pose.angles[i];
  if(number&&document.activeElement!==number)number.value=Number(pose.angles[i]).toFixed(1);
 }
 $$('[data-live-base]').forEach(el=>{if(document.activeElement!==el)el.value=Number(pose.base[el.dataset.liveBase]).toFixed(1)});
 $$('[data-block-id]').forEach(el=>el.classList.toggle('active',el.dataset.blockId===ctx.runner?.state.blockId));
 if(stage!=='test'||!$('#resultHeading'))return;
 const [heading,message]=resultCopy(ctx,status),m=status.metrics,gate=ctx.testGate?.()||{allowed:!ctx.handPending,reasonKey:'geometryUpdating'};
 const idleInvalid=!status.running&&!status.paused&&!status.complete&&!status.error&&!gate.allowed;
 $('#resultHeading').textContent=t(ctx,idleInvalid?(gate.reasonKey==='geometryUpdating'?'checkingTool':'needsFix'):heading);$('#resultHeading').classList.toggle('success',status.success);
 $('#resultMessage').textContent=idleInvalid?(gate.reasonKey==='fixProgram'?ctx.validationMessage(ctx.programValidation()):ctx.T('gate_'+gate.reasonKey)):status.error&&(ctx.runner.state.errorDetails?.length||ctx.runner.state.errors?.length)?ctx.validationMessage(ctx.runner.state):t(ctx,message);
 $('#resultProgress').style.width=(m?.progress||0)+'%';
 $('#resultChecks').innerHTML=(m?[[t(ctx,'picked'),!!m.engaged],[t(ctx,'moved'),!!m.transported],[t(ctx,'placed'),status.success]]:[]).map(([text,done])=>`<div class="result-check ${done?'complete':''}"><span aria-hidden="true">${done?'✓':'○'}</span> ${text}</div>`).join('');
 $('#runProgram').hidden=status.running;
 $('#runProgram').disabled=!gate.allowed;
 $('#runProgram').textContent=t(ctx,status.paused?'resume':status.complete?'again':'run');
 $('#pauseProgram').hidden=!status.running;
 $('#resetProgram').hidden=!(status.running||status.paused);
 const correction={designTool:'hand',connectTool:'hand',addMovement:'program',fixProgram:'program',recapturePositions:'program',chooseRoom:'room',seeTask:'task',chooseBase:'base',addJoint:'arm'}[gate.reasonKey];
 const normalRevision=status.complete||ctx.resultStale;
 $('#reviseProgram').dataset.stage=idleInvalid&&correction&&correction!=='hand'?correction:'program';
 $('#reviseProgram').textContent=idleInvalid&&correction&&!['hand','program'].includes(correction)?ctx.T('step_'+correction):t(ctx,'editProgram');
 $('#reviseProgram').hidden=idleInvalid?!(correction&&correction!=='hand'):!(normalRevision||status.error);
 $('#reviseTool').hidden=idleInvalid?correction!=='hand':!normalRevision;
 $('#testRevisionActions').hidden=$('#reviseProgram').hidden&&$('#reviseTool').hidden;
 $('#openRecordAttempt').hidden=!status.complete||!!ctx.resultStale;
 for(const button of [$('#openRecordAttempt'),$('#recordAttempt')].filter(Boolean)){button.disabled=!!ctx.attemptRecorded||!status.complete||!status.current;button.textContent=t(ctx,ctx.attemptRecorded?'recorded':'record')}
 if($('#elapsedMetric'))$('#elapsedMetric').textContent=Number(m?.elapsed||0).toFixed(1);
 if($('#collisionMetric'))$('#collisionMetric').textContent=m?.collisions||0;
 if($('#dropMetric'))$('#dropMetric').textContent=m?.drops||0;
 if($('#distanceMetric'))$('#distanceMetric').textContent=m?Math.round(m.distance):'—';
 if($('#eventFeed')&&ctx.events&&ctx.physicsMessage)$('#eventFeed').innerHTML=ctx.events.slice(-5).map(e=>`<p>${escapeHTML(ctx.physicsMessage(e))}</p>`).join('');
}
