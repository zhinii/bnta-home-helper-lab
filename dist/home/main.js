import {createTCPGuide} from './tcp-guide.js?v=home-grip-audit-1';
import {createInspectionCamera} from './inspection-camera.js';
import {createTeachingPreview} from './teaching-preview.js?v=home-grip-audit-1';
import {TASK_ORDER,TASK_LABELS,activeId,taskIndex,rememberDesign,taskStart,archiveCurrentProgram,restoreAttempt,canOpenTask,openTask,prepareRecording,recordMovement,createRecordedMovement,invalidateTask,completedBefore,makeResult,playbackSegments} from './task-sequence.js?v=home-grip-audit-1';
import {createSequenceRun} from './sequence-run.js?v=home-grip-audit-1';
import {GRIPPER_TYPE,isGripper,gripState,gripperMesh,createGripperVisual} from '../studio/gripper.js?v=home-grip-audit-1';
import {taskDrawing} from './task-drawings.js?v=home-placement-1';
import {prepareDesignPlan,normalizeDesignPlan,selectDesignTask,markTaskReviewed,DESIGN_TASK_IDS,standardBase,previewForTask} from './design-plan.js?v=home-grip-audit-1';
import {armDiagramMarkup,bindArmDiagram} from './arm-diagram.js?v=home-grip-audit-1';
import {createDesignWorkcell} from './design-workcell.js?v=home-grip-audit-1';
import {planMarkup,bindPlan,planInputValid,linkPlanMarkup} from './planning.js';
import {installTutorial} from './tutorial.js';
import {TASK_BRIEFS,briefForTask,briefTabs,briefCard} from './briefing.js';
import {recordingGuidance,contactGuidance} from './student-guidance.js';
import * as THREE from '../vendor/three.module.js';
import {createWalkCamera,mapMarkup,ROOM_VIEWS,clearSight} from './walk-camera.js';
import {OrbitControls} from '../vendor/OrbitControls.js?v=home-startup-2';
import {createHome} from './world.js?v=home-placement-1';
import {createExplorationDoor,explorationDoorPose,isExploring} from './exploration-door.js';

import {isMissionFloorPoint,BACKGROUND_MESSAGE} from './interaction.js';
import {createHomeRenderer,framePoints,frameBounds,syncTaskObjects} from './renderer.js';
import {HOME_TASKS,ROOMS,HOME_START,HOME_BOUNDS,HOME_COLLIDERS,roomAt} from './world-data.js';
import {selectedTaskIndices,previousTaskIndex,nextTaskIndex} from './lesson.js';
import {createNavigationGate,programSelection,recordedPose,samePose,reachableTasks,updateRecordedPose,insertWaitAfter,finishTaskTest} from './workflow.js?v=home-grip-audit-1';
import {TOOL_CHOICES,TOOL_REVISION,toolParts,toolGuidance,toolIcon} from './tool-choices.js';
import {renderBuilder,readBuilderNumber} from './builder.js';
import {createProject,normalizeProject,designFingerprint,programFingerprint,validateMoves,makeMove,emptyPrograms} from './project.js?v=home-grip-audit-1';
import {createRobot,forwardKinematics} from '../studio/robot.js?v=home-grip-audit-1';
import {initHandCAD,buildHand,binarySTL} from '../studio/hand-cad.js';
import {initHomePhysics,createHomeRun,validateHomeMotion,validateHomePose,taskColliders,checkInitialRobotPose} from './engine.js?v=home-grip-audit-1';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],clone=v=>JSON.parse(JSON.stringify(v));
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const STAGES=['intro','explore','program','test','complete'];
const LABELS={intro:'Your tasks',explore:'Design one arm',base:'Choose your wheels',arm:'Build your arm',tool:'Try your gripper',program:'Teach your robot',test:'Test your program',complete:'Home missions complete'};
const MISSION_INFO=[
 {id:'clean',name:'The bin',title:'Stand up the bin',why:'Stand the empty living-room bin upright.',help:'Stand the empty bin upright, then move your tool clear.'},
 {id:'flowers',name:'The flowers',title:'Move the flower pot',why:'Move the flower pot from the low table to the kitchen window shelf.',help:'Carry the pot upright and set it on the shelf.'},
 {id:'deliver',name:'The delivery',title:'Bring the package inside',why:'A package is waiting on the doorstep. The front door stays open.',help:'Carry the package to the parcel shelf.'}
];
const TARGET_NAMES=['Stand upright','Sunny window shelf','Open toward the porch','Parcel shelf'];
const NAMES=['Empty bin','Flower pot','Front door','Package'];
const TOOL_REFERENCES=[0,1,2,3];
let toolWorkshop=false,toolOnRobot=false,interactionUntil=0;
let explorationDoor=null;
let briefingView='object',plannedLink=0,editorGripper=null,designScene,designWorkcell,diagramBinding=null,designPreview=null,designPane='arm';
const isRobotChaseStage=()=>['program','test','complete'].includes(state.stage);
const isDesignPlanning=()=>state.stage==='explore'&&exploreMode!=='places';
let previewTask=0,exploreMode='missions',cameraMode='home',focusedTask=0,focusedRoom=null;
const preview=()=>HOME_TASKS[previewTask]||HOME_TASKS[0];

let state=createProject(),history=[],ready=false,selectedJoint=0,selectedPart=0,toolMode='shape',programMode='drive',selectedMove=0,page=0,smallMove=false,toolReference=0,programError='',measuring=false,measurePoints=[],run=null,runSaved=false,editingMove=null;
let previousProject=null,draftSaveTimer=null,insertingPoint=false;
let playbackOriginal=null,replaySegment=-1;
let teachingPreview=null,teachingKey=null,teachingState=null,teachingFall=null;
let previewDirty=false,previewOrigin=null,contactCache={key:null,result:null};
const allowNavigation=createNavigationGate();
let graphicsFallback=false,lastDraw=0,graphicsRevision=0,lastDrawKey='',lastRunUiKey='';
let tcpGuide,tcpGuideEnabled=true,inspection,walk,scene,editorScene,camera,renderer,orbit,home,robot,handData,livePose,editorGroup,routeLine,measureLine,waterStream,placementGhost,jointGuide,collisionGuide,markerNodes=[],lastTime=0,lastUi=0,top=false;
// Each document begins with a new project. Saved files are restored only by Open.
const plan=()=>selectedTaskIndices(state),firstTask=()=>plan()[0]??0;
const task=()=>HOME_TASKS[state.activeTask],moves=()=>state.programs[task().id];
const taskHint=()=>({bin:'Stand the bin upright, then move clear.',plant:'Carry the pot upright. Set it on the shelf.',door:'Push the door open, then move clear.',parcel:'Bring the package to the parcel shelf.'}[task().id]);
function toast(text){$('#toast').textContent=text;$('#toast').classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').classList.remove('show'),4500);}
function projectSnapshot(){
 if(playbackOriginal)return clone(playbackOriginal);
 rememberDesign(state);
 const saved=clone(state);saved.draft=null;
 if(state.stage==='program'&&livePose&&(previewDirty||editingMove!==null))saved.draft={kind:'program',taskId:task().id,designFingerprint:designFingerprint(state.design),programFingerprint:programFingerprint(moves()),pose:clone(livePose),origin:clone(previewOrigin||livePose),editingId:editingMove===null||insertingPoint?null:moves()[editingMove].id,insertAfterId:insertingPoint?moves()[editingMove-1].id:null,selectedJoint,mode:programMode};
 if(run&&['running','paused'].includes(run.result.status))saved.stage='program';
 return saved;
}
function save(){clearTimeout(draftSaveTimer);$('#saveStatus').textContent=state.stage==='program'&&editingMove===null?`${moves().length} recorded · Save a file to keep your work`:'Save a file to keep your work';$('#saveFile').title='Download a project file. Every new visit starts fresh.';}
function saveDraft(){clearTimeout(draftSaveTimer);draftSaveTimer=setTimeout(save,150);}
function restoreDraft(){
 const draft=state.draft;state.draft=null;if(!draft)return;
 if(draft.kind==='observation')return; // Legacy notes remain in the project; discovery no longer uses a form.
 else{livePose=clone(draft.pose);previewOrigin=clone(draft.origin);previewDirty=!samePose(livePose,previewOrigin);insertingPoint=!!draft.insertAfterId;editingMove=insertingPoint?moves().findIndex(m=>m.id===draft.insertAfterId)+1:draft.editingId===null?null:moves().findIndex(m=>m.id===draft.editingId);selectedJoint=draft.selectedJoint;programMode=draft.mode;if(editingMove!==null)selectedMove=editingMove;robot?.update(livePose.angles,livePose.base);syncGripper();}
}
function snapshot(){history.push(JSON.stringify(state));if(history.length>40)history.shift();}
function resetSelections(){selectedJoint=Math.min(selectedJoint,Math.max(0,state.design.joints.length-1));selectedPart=Math.min(selectedPart,Math.max(0,state.design.parts.length-1));selectedMove=Math.min(selectedMove,Math.max(0,moves().length-1));page=Math.floor(selectedMove/6);editingMove=null;insertingPoint=false;}
function undo(){if(!history.length)return;diagramBinding?.dispose();diagramBinding=null;designPreview=null;stopRun();const planning=state.planning;state=normalizeProject(JSON.parse(history.pop()));state.planning=planning;programError='';resetSelections();resetLive();syncObjects();rebuild();render();focusStage();save();}
function mutate(fn,{design=false}={}){
 if(run&&['running','paused'].includes(run.result.status))return;
 const before=clone(state),oldDesign=clone(state.design);snapshot();
 try{fn();if(JSON.stringify(state)===history.at(-1)){history.pop();render();return;}
 if(design){archiveCurrentProgram(state,oldDesign);resetSelections();if(before.programs[activeId(state)].length)toast('Previous attempt kept. Record this task again with your changed arm. Other task designs and recordings are kept.');}
 }catch(error){state=before;history.pop();toast(error.message);render();return;}
 save();if(design){resetLive();syncObjects();rebuild();}render();
}
function startPose(){return taskStart(state);}
function resetLive(){previewDirty=false;livePose=state.stage==='program'?recordedPose(moves(),moves().length-1,startPose()):startPose();}
function stopRun(){teachingFall=null;teachingPreview?.dispose();teachingPreview=null;teachingKey=null;teachingState=null;disposeGroup(collisionGuide);collisionGuide=null;if(waterStream)waterStream.visible=false;if(run){run.dispose();run=null;}if(playbackOriginal){state=playbackOriginal;playbackOriginal=null;replaySegment=-1;}runSaved=false;}
function setStage(stage){if(['base','arm','tool'].includes(stage))stage='explore';designPreview=null;stopRun();if(stage==='explore'){prepareDesignPlan(state);state.designPlan.task=TASK_ORDER.indexOf(activeId(state));}if(stage==='program')prepareRecording(state);toolOnRobot=false;state.stage=stage;programError='';editingMove=null;insertingPoint=false;measuring=false;measurePoints=[];if(measureLine){scene.remove(measureLine);measureLine.geometry.dispose();measureLine.material.dispose();measureLine=null;}if(['explore','base','arm','tool','program'].includes(stage)){resetLive();selectedMove=Math.min(selectedMove,Math.max(0,moves().length-1));page=Math.floor(selectedMove/6);}save();if(ready){syncObjects();rebuild();render();focusStage();}}
function navigateNext(event){
 if(!allowNavigation(event))return;
 if(state.stage==='intro'){exploreMode='missions';openTask(state,'parcel');setStage('explore');}
 else if(state.stage==='explore'){
  if(exploreMode==='places'){exploreMode='missions';render();focusStage();return;}
  if(!state.design.joints.length||!handData?.valid)return;
  markTaskReviewed(state);programMode='drive';setStage('program');
 }else if(state.stage==='program')beginTest();
 else if(state.stage==='test'&&['success','failed'].includes(run?.result.status)){
  continueToNextTask();
 }
}
function continueToNextTask(){
 const next=TASK_ORDER[TASK_ORDER.indexOf(activeId(state))+1];
 stopRun();if(next){openTask(state,next);selectedMove=0;page=0;selectedJoint=0;setStage('explore');}else setStage('complete');
}
function saveAttemptAndContinue(){
 if(!moves().length||editingMove!==null||previewDirty||teachingFall)return;
 rememberDesign(state);
 if(!state.results[activeId(state)]){
  const status=refreshTeachingPreview(),objectPose=status?.objectPose||{position:home.objects[task().id].position.toArray(),quaternion:home.objects[task().id].quaternion.toArray()};
  state.results[activeId(state)]=makeResult(state,{result:{status:'failed',message:'Attempt saved without a passing test. You can return to test or improve it later.',moveIndex:status?.fault?.index??moves().length-1},pose:livePose,objectPose,objectState:{pose:objectPose}});
 }
 save();continueToNextTask();
}
function navigateBack(event){
 if(!allowNavigation(event)||run&&['running','paused'].includes(run.result.status))return;
 if(state.stage==='program'&&editingMove!==null){toast('Update or cancel the point edit first.');return;}
 if(state.stage==='intro')return;
 if(state.stage==='explore'){setStage('intro');return;}
 if(state.stage==='test'||state.stage==='complete')setStage('program');else setStage('explore');
}
function header(title,sub=''){return`<div><h2>${esc(title)}</h2>${sub?`<p>${esc(sub)}</p>`:''}</div>`;}
function missionStatus(){const available=reachableTasks(state),busy=run&&['running','paused'].includes(run.result.status);return `<div class="mission-status" role="group" aria-label="Your task programs">${plan().map(i=>`<button data-task="${i}" ${busy||!available.includes(i)||editingMove!==null||previewDirty?'disabled':''} aria-pressed="${state.activeTask===i}" title="${available.includes(i)?'Review this task program':'Test the previous task first; a pass is not required'}">${TASK_LABELS[HOME_TASKS[i].id]}${state.results[HOME_TASKS[i].id]?.success?' ✓':state.results[HOME_TASKS[i].id]?.attempted?' · tried':''}</button>`).join('')}</div>`;}
function bindTaskPrograms(){$$('[data-task]').forEach(b=>b.onclick=()=>{const index=+b.dataset.task;if(index===state.activeTask&&state.stage==='program')return;if(!reachableTasks(state).includes(index)||editingMove!==null||previewDirty||run&&['running','paused'].includes(run.result.status))return;stopRun();openTask(state,HOME_TASKS[index].id);programMode='drive';selectedMove=0;page=0;setStage(state.programs[HOME_TASKS[index].id].length?'program':'explore');});}
function selectBrief(index){state.introIndex=index;previewTask=TASK_BRIEFS[index].taskIndex;briefingView='object';save();render();focusBriefView('object');}
function focusBriefView(view){
 briefingView=view;const b=TASK_BRIEFS[state.introIndex],t=HOME_TASKS[b.taskIndex];previewTask=b.taskIndex;
 syncObjects();
 if(view==='goal'){
  const object=home.objects[b.id];object.position.fromArray(t.target);object.quaternion.fromArray(b.id==='parcel'?(t.scenario.sourceQuaternion||[0,0,0,1]):[0,0,0,1]);object.updateMatrixWorld(true);
  if(b.id==='parcel'){const opened=explorationDoorPose(-95);home.objects.door.position.fromArray(opened.position);home.objects.door.quaternion.fromArray(opened.quaternion);}
  cameraMode='job';focusedTask=b.taskIndex;useWalk();walk.lookAt(t.target,ROOM_VIEWS[b.targetRoom]?.position);refreshView();
 }else if(view==='door')focusJob(2);else focusJob(b.taskIndex);
 document.querySelectorAll('[data-brief-view]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.briefView===view)));
 home.setDiscovery?.(view==='object',[],[b.id]);home.guides.visible=false;
 $('#sceneMessage').textContent=view==='door'?'Push the unlatched door outward.':view==='goal'?'Finished: '+b.goal:'Start: '+b.start;
}
function renderBriefing(panel){
 const brief=TASK_BRIEFS[state.introIndex];
 panel.innerHTML=header('Package. Pot. Bin.','Design and program the package first. Adapt that arm for the pot, then the bin.')+`<button id="watchExample" class="primary">Watch a working robot</button><div class="mission-overview">${TASK_BRIEFS.map((b,i)=>`<button data-brief="${i}" aria-pressed="${state.introIndex===i}"><strong>${b.title}</strong><span>${['First: design + program','Next: adapt + program','Last: rotate + program'][i]}</span></button>`).join('')}</div><div class="brief-comparison" role="group" aria-label="Object start and intended finish"><button data-brief-view="object" aria-pressed="${briefingView==='object'}"><img src="media/task-${brief.id}-start.jpg" alt="${esc(brief.start)}"><strong>Start</strong><span>${esc(brief.start)}</span></button><button data-brief-view="goal" aria-pressed="${briefingView==='goal'}"><img src="media/task-${brief.id}-goal.jpg" alt="${esc(brief.goal)}"><strong>Finish here</strong><span>${esc(brief.goal)}</span></button></div><p class="intro-note">Start with the supplied base and add your own links. Try a three-axis arm for the package. Each task keeps its own design and automatically recorded program.</p>`;
 panel.querySelectorAll('[data-brief]').forEach(b=>b.onclick=()=>selectBrief(+b.dataset.brief));
 panel.querySelectorAll('[data-brief-view]').forEach(b=>b.onclick=()=>focusBriefView(b.dataset.briefView));
 $('#watchExample').onclick=()=>$('#watchTutorial').click();
}
function showTaskBrief(index=TASK_BRIEFS.indexOf(briefForTask(state.activeTask))){
 if(document.querySelector('dialog[open]'))return;walk?.stop();if(run?.result.status==='running'){run.pause();render();}
 const d=document.createElement('dialog');d.className='task-brief-dialog';d.setAttribute('aria-label','Task brief');
 const draw=()=>{d.innerHTML='<div class="brief-dialog-heading"><b>One robot · three tasks</b><button data-close>Close</button></div>'+briefTabs(index)+briefCard(index,{controls:false});d.querySelector('[data-close]').onclick=()=>d.close();d.querySelectorAll('[data-brief]').forEach(b=>b.onclick=()=>{index=+b.dataset.brief;draw();d.querySelector(`[data-brief="${index}"]`).focus();});};draw();
 d.addEventListener('close',()=>{d.remove();$('#taskBrief').focus({preventScroll:true});},{once:true});document.body.append(d);d.showModal();
}
function renderTaskDrawing(){
 let box=$('#planningDrawing');if(!box){box=document.createElement('section');box.id='planningDrawing';box.setAttribute('aria-label','Task dimensions');$('#workspace').append(box);}
 let arm=$('#armDiagramPane');if(!arm){arm=document.createElement('section');arm.id='armDiagramPane';arm.setAttribute('aria-label','Editable arm diagram');$('#workspace').append(arm);}
 let tabs=$('#designPaneTabs');if(!tabs){tabs=document.createElement('div');tabs.id='designPaneTabs';tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Planning views');$('#workspace').append(tabs);}
 let caption=$('#designLiveCaption');if(!caption){caption=document.createElement('div');caption.id='designLiveCaption';$('#view').append(caption);}
 const shown=isDesignPlanning();box.hidden=arm.hidden=tabs.hidden=caption.hidden=!shown;document.body.dataset.drawing='false';document.body.dataset.design=String(shown);document.body.dataset.designPane=designPane;
 if(!shown){diagramBinding?.dispose();diagramBinding=null;return;}
 const p=state.designPlan,taskId=DESIGN_TASK_IDS[p.task];walk?.setEnabled(false);orbit.enabled=true;cameraMode='design';
 tabs.innerHTML=['arm','3d','task'].map((id,i)=>`<button data-design-pane="${id}" aria-pressed="${designPane===id}">${['Edit arm','Live 3D','Task sizes'][i]}</button>`).join('');
 tabs.querySelectorAll('button').forEach(b=>b.onclick=()=>{designPane=b.dataset.designPane;document.body.dataset.designPane=designPane;tabs.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.designPane===designPane)));interactNow();});
 const viewButtons=`<div role="group" aria-label="Drawing view"><button data-plan-view="top" aria-pressed="${p.view==='top'}">Top</button><button data-plan-view="side" aria-pressed="${p.view==='side'}">Side</button></div>`;
 box.innerHTML=`<div class="design-pane-heading"><h3>Task sizes · cm</h3>${viewButtons}</div><div class="task-drawing">${taskDrawing(taskId,p.view)}</div><p class="design-pane-note">${p.view==='top'?'Top = looking down.':'Side = looking from the side.'} Start and finish shown separately.</p>`;
 diagramBinding?.dispose();diagramBinding=null;
 arm.innerHTML=`<div class="design-pane-heading"><h3>Edit your arm · ${p.view==='top'?'top':'side'}</h3>${viewButtons}</div><div id="armDiagramContent"></div>`;
 $$('[data-plan-view]').forEach(b=>b.onclick=()=>{state.designPlan.view=b.dataset.planView;save();renderTaskDrawing();});
 const context=previewForTask(p.task,p.pose);
 const content=$('#armDiagramContent');content.innerHTML=armDiagramMarkup(state.design,{view:p.view,selected:selectedJoint,context});
 diagramBinding=bindArmDiagram(content,{design:state.design,view:p.view,selected:selectedJoint,context,
  onSelect:index=>{selectedJoint=index;render();},
  onPreview:(index,key,value)=>previewPlannedArm(index,key,value),
  onCommit:(index,key,value)=>{designPreview=null;mutate(()=>{state.design.joints[index][key]=value;},{design:true});$(`[data-arm-handle="${key}"]`)?.focus({preventScroll:true});},
  onHint:text=>{const hint=$('#designHint');if(hint)hint.textContent=text;}
 });
 updateDesignPreview();caption.innerHTML=`<strong>Live 3D · ${p.pose==='pickup'?'pickup':'finished position'}</strong><span>Your design updates as you edit · drag to look around</span>`;
}
function updateDesignPreview(){
 if(!designWorkcell||!isDesignPlanning())return;const p=state.designPlan;
 const change=designWorkcell.update(designPreview||state.design,{taskIndex:p.task,pose:p.pose,selected:selectedJoint});
 if(change?.contextChanged||change?.geometryChanged&&!designPreview)designWorkcell.frame(camera,orbit);graphicsRevision++;
}
function previewPlannedArm(index,key,value){
 if(!state.design.joints[index])return;designPreview=value===state.design.joints[index][key]?null:clone(state.design);if(designPreview)designPreview.joints[index][key]=value;interactNow();
 updateDesignPreview();diagramBinding?.update(designPreview||state.design,{selected:index,view:state.designPlan.view,context:previewForTask(state.designPlan.task,state.designPlan.pose)});
 const input=$(`[data-number="${key}"]`),range=$(`[data-range="${key}"]`);if(input)input.value=Number(value.toFixed(1));if(range)range.value=value;
}
function syncGripper(){const value=gripState(livePose),physical=run?.result??(state.stage==='program'?teachingState:null);robot?.setGripper(value,physical?.gripperGap,physical?.gripperCenter);editorGripper?.update(value);graphicsRevision++;}
function gripperButtons(){return isGripper(state.design)?`<div class="gripper-controls" role="group" aria-label="Gripper"><span>Gripper</span><button data-grip="open" aria-pressed="${gripState(livePose)==='open'}">Open</button><button data-grip="closed" aria-pressed="${gripState(livePose)==='closed'}">Close</button></div>`:'';}
function bindGripperButtons(recording=false){$$('[data-grip]').forEach(b=>b.onclick=()=>{const previous=clone(livePose);programError='';showProgramError('');livePose.grip=b.dataset.grip;syncGripper();if(recording)markPreviewChanged(previous);render();});}
function needsStandardBase(){const b=state.design.base,d=standardBase();return !state.baseChosen||!state.basePlaced||Object.keys(d).some(k=>b[k]!==d[k]);}
function useStandardStart(){mutate(()=>{state.design.base=standardBase();state.baseChosen=true;state.basePlaced=true;},{design:true});toast('Standard base and start applied. This task will record from this start. Earlier task recordings are kept.');}
function renderDesignBrief(panel){
 const p=state.designPlan,b=TASK_BRIEFS[p.task];panel.classList.add('design-plan-panel');
 if(needsStandardBase()||!isGripper(state.design)){
  panel.innerHTML=header('Continue with this arm','This older project needs the supplied base and universal gripper.')+`<p class=hint>Your links and joints are kept. Applying the base keeps this task’s old recording as a previous attempt. Record the changed arm from the supplied start.</p>${needsStandardBase()?'<button id=useStandardBase class=primary>Use supplied base and start</button>':''}${!isGripper(state.design)?'<button id=convertPlanGripper>Use the universal gripper</button>':''}`;
  $('#useStandardBase')?.addEventListener('click',useStandardStart);
  $('#convertPlanGripper')?.addEventListener('click',()=>mutate(()=>{state.design.tool=GRIPPER_TYPE;state.design.parts=[];state.toolChoice=null;},{design:true}));return;
 }
 panel.innerHTML=`<div class="design-task-heading"><span>TASK ${p.task+1} OF 3</span><h2>${['The package','The flower pot','The bin'][p.task]}</h2></div><div class="design-task-tabs" role="group" aria-label="Design for each task">${TASK_BRIEFS.map((v,i)=>`<button data-design-task="${i}" ${canOpenTask(state,v.id)?'':'disabled'} aria-pressed="${p.task===i}">${['Package','Pot','Bin'][i]}${state.results[v.id]?.success?' ✓':state.results[v.id]?.attempted?' · tried':''}</button>`).join('')}</div><div class="design-context-controls" role="group" aria-label="Preview pickup or finish"><button data-plan-pose="pickup" aria-pressed="${p.pose==='pickup'}">At the start</button><button data-plan-pose="place" aria-pressed="${p.pose==='place'}">At the finish</button></div><div id="builder" class="builder-content"></div><p id="designHint" class="design-thinking">${['Try three axes first. Can it reach the doorstep and the shelf?','Your package arm is copied here. Adjust its reach or joints to lift the pot and keep it upright.','Your pot arm is copied here. Add or reorient a joint if needed to turn the bin upright.'][p.task]} ${moves().length?'Changing this arm keeps the old recording as a previous attempt and starts a new recording for this task.':''}</p>`;
 panel.querySelectorAll('[data-design-task]').forEach(button=>button.onclick=()=>{openTask(state,TASK_BRIEFS[+button.dataset.designTask].id);selectedJoint=0;setStage('explore');});
 panel.querySelectorAll('[data-plan-pose]').forEach(button=>button.onclick=()=>{p.pose=button.dataset.planPose;save();render();focusStage();});
 renderBuilder($('#builder'),{design:state.design,baseChosen:true,mode:'arm',selectedJoint,canUndo:!!history.length,
  onPreview:(key,value)=>previewPlannedArm(selectedJoint,key,value),
  onChange:fn=>{designPreview=null;mutate(()=>fn(state.design),{design:true});},
  onSelect:(kind,index)=>{selectedJoint=index;render();},onUndo:undo,onFocus:()=>updateDesignPreview()
 });
}
function showPreviousAttempts(){
 if(editingMove!==null||previewDirty){toast('Update or cancel this point first.');return;}
 const attempts=state.archives[activeId(state)]||[],dialog=document.createElement('dialog');dialog.className='place-dialog';
 dialog.innerHTML=`<h2>Previous ${TASK_LABELS[activeId(state)].toLowerCase()} attempts</h2><p>Restore an arm with its recording, then test it again. Your current recording becomes a previous attempt.</p><div class=attempt-list>${attempts.map((a,i)=>`<button data-attempt=${i}>Restore attempt ${i+1} · ${a.design.joints.length} joints · ${a.moves.length} movements</button>`).reverse().join('')}</div><button data-close>Keep working</button>`;
 for(const button of dialog.querySelectorAll('[data-attempt]'))button.onclick=()=>{snapshot();restoreAttempt(state,+button.dataset.attempt);dialog.close();resetSelections();programMode='drive';setStage('program');};
 dialog.querySelector('[data-close]').onclick=()=>dialog.close();dialog.onclose=()=>dialog.remove();document.body.append(dialog);dialog.showModal();
}
function showPlan(){
 if(previewDirty||editingMove!==null){toast('Record, update or reset this point before changing the arm.');return;}
 if(run&&['running','paused'].includes(run.result.status)){toast('Stop the test before changing the arm.');return;}
 state.designPlan=normalizeDesignPlan(state.designPlan);state.designPlan.task=TASK_ORDER.indexOf(activeId(state));exploreMode='missions';setStage('explore');
}
function render(){
 if(!ready)return;const focused=document.activeElement,focusId=focused?.id,focusData=focused?.dataset?Object.entries(focused.dataset).filter(([k])=>['mode','base','toolChoice','selectOffset','movement','toolMode','range','brief','briefView'].includes(k)):[];graphicsRevision++;document.body.dataset.stage=state.stage;document.body.dataset.placing=String(state.stage==='base'&&measuring);$('#stepLabel').textContent=state.stage==='intro'?'Package · Pot · Bin':`${TASK_LABELS[activeId(state)]} · ${state.stage==='explore'?'Design':state.stage==='program'?'Program':state.stage==='test'?'Playback':'Complete'}`;$('#stageTrack').innerHTML=STAGES.slice(0,-1).map((s,i)=>`<span class="${i<=STAGES.indexOf(state.stage)?'done':''}"></span>`).join('');$('#robotView').disabled=!state.baseChosen;$('#referenceChoices').innerHTML=state.stage==='tool'&&!toolOnRobot?TOOL_REFERENCES.filter(i=>plan().includes(i)).map(i=>`<button data-reference="${i}" class="${i===toolReference?'active':''}">${i===2?'Door':NAMES[i]}</button>`).join(''):'';$$('[data-reference]').forEach(b=>b.onclick=()=>{toolReference=+b.dataset.reference;buildEditor();focusEditor();render();});
 const panel=$('#panel'),s=state.stage;panel.classList.toggle('design-plan-panel',isDesignPlanning());renderTaskDrawing();home.setDiscovery?.(s==='intro'&&briefingView==='object',[],[TASK_BRIEFS[state.introIndex].id]);$('#taskBrief').hidden=false;$('#myPlan').hidden=['intro','explore'].includes(s);$('#watchTutorial').hidden=false;$('#myPlan').textContent='Edit my arm';$('#homeView').textContent=s==='tool'?'Tool close-up':'Walk view';$('#cityView').hidden=true;$('#robotView').hidden=!state.baseChosen||['intro','explore','tool'].includes(s);$('#jobView').hidden=['intro','base','arm','tool'].includes(s)||(s==='explore'&&exploreMode!=='places');$('#robotView').hidden=!state.baseChosen||['intro','explore'].includes(s);$('#robotView').textContent=s==='tool'?'Try on robot':'Recenter robot';$('#jobView').textContent='Focus object';home.guides.visible=true;home.guides.children.forEach(o=>o.visible=s==='intro'?o.userData.taskId===(briefingView==='door'?'door':TASK_BRIEFS[state.introIndex].id):plan().some(i=>HOME_TASKS[i].id===o.userData.taskId));$('.one-robot').textContent='Design · program · adapt';
 if(s==='intro'){
  renderBriefing(panel);
 }else if(s==='explore'){
  renderDesignBrief(panel);
 }else if(s==='tool'&&!toolWorkshop){renderToolChoices(panel);
 }else if(['base','arm','tool'].includes(s)){
  panel.innerHTML=header(s==='base'?'Choose how it travels':s==='arm'?'Build your arm':'Design one fixed tool',s==='base'?'Choose wheels, then pick a start inside the house.':s==='arm'?'Add links and choose how each joint moves.':'Build a shape that can help with every mission.')+(s==='arm'?linkPlanMarkup(state.planning,selectedJoint):'')+'<div id="builder" class="builder-content"></div>';
  renderBuilder($('#builder'),{design:state.design,baseChosen:state.baseChosen,mode:s,selectedJoint,selectedPart,toolMode,handData,onPreview:(key,value)=>previewArm(key,value),onChange:fn=>mutate(()=>{fn(state.design);if(s==='tool')state.toolChoice=null;if(s==='base')state.baseChosen=true;},{design:true}),onSelect:(kind,index)=>{if(kind==='joint')selectedJoint=index;else selectedPart=index;render();robot?.selectJoint(state.design.joints[selectedJoint]?.id);if(kind==='part')buildEditor();updateJointGuide();},onToolMode:m=>{toolMode=m;render();},onUndo:undo,canUndo:!!history.length,onFocus:kind=>kind==='placement'?beginPlacement():kind==='object'?focusTask(toolReference):s==='tool'?focusEditor():focusRobot()});
  if(s==='tool'){$('#builder .builder-actions').insertAdjacentHTML('beforeend','<button id="simpleTools">Tool choices</button>');$('#simpleTools').onclick=()=>{toolWorkshop=false;render();};}
  if(s==='base'&&state.baseChosen){panel.insertAdjacentHTML('beforeend',`<button id="placeBase" class="${measuring?'active':'primary'}">${measuring?'Click a clear floor point':state.basePlaced?'Change starting point':'Choose starting point'}</button><p class="hint ${state.basePlaced&&!startCheck().valid?'error':''}">${state.basePlaced?(startCheck().valid?'Start selected. You can continue.':startCheck().message):'Start inside the house, clear of furniture.'}</p>`);$('#placeBase').onclick=()=>{if(measuring){measuring=false;render();}else beginPlacement();};}

 }else if(s==='program')renderProgram(panel);
 else if(s==='test')renderTest(panel);
 else if(s==='complete'){
  panel.innerHTML=header('Three tasks. Three saved arms.','Play the package, pot and bin in order. The saved arm design changes between tasks.')+missionStatus()+`<div class="result-grid">${TASK_ORDER.map(id=>`<div class="result-item"><span>${state.results[id]?.success?'✓':'○'}</span><div><b>${TASK_LABELS[id]}</b><p>${state.taskDesigns[id]?.joints.length||0} joints · ${state.programs[id].length} recorded movements · ${state.results[id]?.success?'Passed':'Attempt saved · can improve later'}</p></div></div>`).join('')}</div><button id="playAll" class="primary">Play all three tasks</button><p class="hint">Each task loads its saved arm and starting position. Each attempt keeps its outcome. Playback continues to the next task if an attempt does not pass.</p><button id="saveComplete">Save all designs and programs</button>`;
  $('#playAll').onclick=beginAll;
 }
 $('#exportTool')?.addEventListener('click',()=>{download(binarySTL(handData),'home-helper-tool.stl');toast('Tool exported at 1:10 scale for printing.');});$('#saveComplete')?.addEventListener('click',saveFile);
 if(['arm','tool'].includes(s))renderConstructionCheck(panel);
 if(['explore','program'].includes(s)&&state.archives[activeId(state)]?.length){panel.insertAdjacentHTML('beforeend',`<button id=previousAttempts>Previous attempts (${state.archives[activeId(state)].length})</button>`);$('#previousAttempts').onclick=showPreviousAttempts;}
 bindTaskPrograms();$('#contextTitle').textContent=s==='complete'?'All task programs saved':s==='tool'?'One gripper for all three tasks':s==='base'?'Choose your wheels and starting point':s==='arm'?'Build your robot':s==='intro'?'Your three tasks':s==='explore'?'Make a plan, then try it':task().title;$('#contextText').textContent=s==='complete'?'Save your robot and programs.':s==='tool'?'Open to release · close to hold':s==='base'?'Click an open part of the floor.':s==='arm'?'Check how the joints move together.':s==='program'?'Movements record automatically. Pickup and collisions are checked as you move.':s==='explore'?'Design this task, then program it. Earlier arms and recordings stay saved.':s==='test'?'Watch, test and improve.':s==='intro'?'Review the object and its goal before building.':preview().cue;
 if(s==='program'){
  refreshTeachingPreview();
  const nextTask=TASK_ORDER[TASK_ORDER.indexOf(activeId(state))+1];
  if(moves().length){panel.insertAdjacentHTML('beforeend',`<button id="continueAttempt" ${editingMove!==null||previewDirty||teachingFall?'disabled':''}>${nextTask?`Save attempt & continue to ${TASK_LABELS[nextTask].toLowerCase()}`:'Save attempt & finish'}</button>`);$('#continueAttempt').onclick=saveAttemptAndContinue;}
 }
 updateViewButtons();if(s!=='intro')$('#sceneMessage').textContent='';updateNavigation();renderMarkers();drawRoute();updateJointGuide();if(['arm','tool','program'].includes(s))showContactGuide(currentContact());if(placementGhost)placementGhost.visible=false;
 if(focused&&!focused.isConnected){const replacement=focusId?document.getElementById(focusId):focusData.length?[...panel.querySelectorAll('button,input')].find(e=>focusData.every(([k,v])=>e.dataset[k]===v)):null;replacement?.focus({preventScroll:true});}
}
function updateNavigation(){
 const s=state.stage,next=$('#next'),back=$('#back');if($('#continueAttempt'))$('#continueAttempt').disabled=!!teachingFall||editingMove!==null||previewDirty||!moves().length;
 if(playbackOriginal){next.hidden=back.hidden=true;$('#stepHint').textContent='Continuous replay uses each task’s saved arm design.';return;}
 next.hidden=s==='complete';back.hidden=s==='intro';back.disabled=!!(run&&['running','paused'].includes(run.result.status));back.textContent=s==='program'?'Edit this arm':s==='explore'?'Task overview':'Back to program';next.disabled=false;
 const id=activeId(state),label=TASK_LABELS[id],nextId=TASK_ORDER[TASK_ORDER.indexOf(id)+1];
 next.textContent=s==='intro'?'Design for the package':s==='explore'?`Program ${label.toLowerCase()}`:s==='program'?`Test & save ${label.toLowerCase()}`:nextId?`Design for the ${TASK_LABELS[nextId].toLowerCase()}`:'Finish & play all';
 let hint='';
 if(s==='explore'){hint=id==='parcel'?'When your arm is ready, program this task.':'Your previous task’s design and recording stay saved.';next.disabled=!state.design.joints.length||!handData?.valid||needsStandardBase();if(!state.design.joints.length)hint='Add your first link. For the package, try a three-axis arm.';}
 if(s==='program'){const check=validateMoves(state.design,moves());next.disabled=!!teachingFall||!check.valid||!handData?.valid||editingMove!==null||!startCheck().valid||!startingContact().valid||!!teachingState?.fault;hint=editingMove!==null?'Update or cancel the point edit first.':!moves().length?'Move the base, a joint or the gripper. It records automatically.':'Test the saved movements. Your attempt is saved whether it passes or needs improvement.';}
 if(s==='test'){const finished=['success','failed'].includes(run?.result.status);next.disabled=!finished;if(finished&&run.result.status==='failed')next.textContent=nextId?`Continue to ${TASK_LABELS[nextId].toLowerCase()}`:'Finish & play all';hint=!finished?'Let the test finish or stop it to edit.':run.result.status==='failed'?'Attempt saved. Continue now, or return to improve it later.':'Task saved. Continue by adapting a copy of this arm.';}
 $('#stepHint').textContent=hint;
}
function renderProgram(panel){
 if(!state.baseChosen||!state.basePlaced||!startCheck().valid){panel.innerHTML=header('Make room for your robot')+`<div class="error">${esc(startCheck().message||'Apply the supplied base before programming.')}</div><button id="repairArm" class="primary">Adjust my arm</button>${needsStandardBase()?'<button id="repairStart">Use supplied base and start</button><p class="hint">This keeps the arm and archives this task’s recording so you can record from the supplied start.</p>':'<p class="hint">Adjust its starting angles to keep the arm clear of the floor and furniture.</p>'}`;$('#repairArm').onclick=()=>setStage('explore');$('#repairStart')?.addEventListener('click',useStandardStart);return;}

 const contact=startingContact();if(!contact.valid){const help=contactGuidance(contact.message);panel.innerHTML=header(help.title)+missionStatus()+`<div class="error" role="alert">${esc(help.text)}</div><button id="repairArm" class="primary">Adjust my arm</button><p class="hint">Change its starting angles so the links and gripper are clear of the floor, base and each other.</p>`;$('#repairArm').onclick=()=>setStage('explore');return;}
 const count=moves().length;
 panel.innerHTML=header(`Program the ${TASK_LABELS[activeId(state)].toLowerCase()}`)+missionStatus()+`<div class="recording-banner" role="status"><strong>${editingMove!==null?'Editing a saved point':programMode==='moves'?'Reviewing saved movements':'Auto-recording ON'}</strong><span>${editingMove!==null?'Update replaces this point; Cancel keeps it.':programMode==='moves'?'Viewing points and moving the camera do not record.':'Base · joints · gripper'}</span></div><div class="tabs"><button data-mode="drive" aria-pressed="${programMode!=='moves'}" class="${programMode!=='moves'?'active':''}">Robot controls</button><button data-mode="moves" ${editingMove===null&&!previewDirty?'':'disabled'} aria-pressed="${programMode==='moves'}" class="${programMode==='moves'?'active':''}">Positions (${count})</button></div><div id="programControls"></div><div id="programError" class="error" role="status">${esc(programError)}</div>`;
 $$('[data-mode]').forEach(b=>b.onclick=()=>{const oldMode=programMode;programMode=b.dataset.mode;if(oldMode==='moves'&&programMode!=='moves'&&editingMove===null){livePose=recordedPose(moves(),moves().length-1,startPose());robot.update(livePose.angles,livePose.base);syncGripper();}programError='';saveDraft();render();if(programMode!=='moves')ensureRobotVisible(true);});const c=$('#programControls');c.className='builder-content';
 if(programMode!=='moves'){
  c.innerHTML=`<section class="base-control-section" aria-label="Base movement"><div class="control-heading"><h3>Move base</h3><span>Arrows follow the robot</span></div><div class="base-control-row"><div class="base-arrow-pad" role="group" aria-label="Move the base relative to its heading"><button data-drive="forward" class="arrow-forward" aria-label="Move base forward" title="Forward"><span aria-hidden="true">↑</span></button><button data-drive="left" class="arrow-left" aria-label="Move base left" title="Left" ${state.design.base.driveType==='wheels'?'disabled':''}><span aria-hidden="true">←</span></button><span class="arrow-center" aria-hidden="true">Base</span><button data-drive="right" class="arrow-right" aria-label="Move base right" title="Right" ${state.design.base.driveType==='wheels'?'disabled':''}><span aria-hidden="true">→</span></button><button data-drive="back" class="arrow-back" aria-label="Move base backward" title="Backward"><span aria-hidden="true">↓</span></button></div><div class="base-options"><div class="base-turns" role="group" aria-label="Turn the base"><button data-drive="turnLeft" aria-label="Turn base left"><span aria-hidden="true">↶</span> Turn left</button><button data-drive="turnRight" aria-label="Turn base right"><span aria-hidden="true">↷</span> Turn right</button></div><div class="movement-step"><span>Step</span><button id="smallStep" aria-pressed="${smallMove}">2 cm</button><button id="bigStep" aria-pressed="${!smallMove}">30 cm</button></div><button id="clickRoute" aria-pressed="${measuring}">Pick floor position</button></div></div></section><section class="all-joints" aria-label="All arm joints"><h3>Arm joints</h3><div class="joint-control-list">${state.design.joints.map((joint,i)=>`<div class="joint-control" data-joint-control="${i}"><div class="joint-control-label"><label for="teachRange-${i}">${i+1} · ${esc(joint.name||'Joint '+(i+1))}</label><span class="joint-angle-value"><input id="teachAngle-${i}" data-teach-angle="${i}" aria-label="Joint ${i+1} angle in degrees" type="number" min="${joint.min}" max="${joint.max}" step="0.1" value="${Number((livePose.angles[i]||0).toFixed(1))}"><span aria-hidden="true">°</span></span></div><input id="teachRange-${i}" data-teach-range="${i}" aria-label="Joint ${i+1}: ${esc(joint.name||'Joint')}" type="range" min="${joint.min}" max="${joint.max}" step="1" value="${livePose.angles[i]||0}"></div>`).join('')}</div></section>${recordButtons()}`;
  $$('[data-drive]').forEach(b=>b.onclick=()=>drive(b.dataset.drive));$('#smallStep').onclick=()=>{smallMove=true;render();};$('#bigStep').onclick=()=>{smallMove=false;render();};$('#clickRoute').onclick=()=>{measuring=!measuring;render();$('#sceneMessage').textContent=measuring?'Choose a clear floor point. The move records automatically.':'';};
  state.design.joints.forEach((joint,index)=>{
   const angle=$(`#teachAngle-${index}`),slider=$(`#teachRange-${index}`);
   let shownAngle=angle.value;
   const select=()=>{selectedJoint=index;robot.selectJoint(joint.id);updateJointGuide();};
   const moveJoint=value=>{const previous=clone(livePose);select();livePose.angles[index]=value;robot.update(livePose.angles,livePose.base);syncGripper();programError='';showProgramError('');updateJointGuide();markPreviewChanged(previous);angle.value=String(Number(livePose.angles[index].toFixed(1)));slider.value=livePose.angles[index];shownAngle=angle.value;};
   slider.onfocus=select;angle.onfocus=select;
   slider.oninput=e=>{interactNow();moveJoint(+e.target.value);};
   const commit=e=>{if(e.target.value===shownAngle)return;const r=readBuilderNumber(e.target.value,joint.min,joint.max,'Angle');if(!r.ok){e.target.value=shownAngle;showProgramError(r.message);return;}moveJoint(r.value);};
   angle.onchange=commit;angle.onblur=commit;angle.onkeydown=e=>{if(e.key==='Enter'){commit(e);e.target.blur();}};
  });
 }else{
  ({selectedMove,page}=programSelection(selectedMove,count));livePose=recordedPose(moves(),selectedMove,startPose());robot.update(livePose.angles,livePose.base);syncGripper();const begin=page*6,chosen=moves()[selectedMove];c.innerHTML=count?`<div class="page-nav"><button id="prevPage" aria-label="Previous six points" ${page===0?'disabled':''}>Previous</button><span>${begin+1}–${Math.min(begin+6,count)} of ${count}</span><button id="nextPage" aria-label="Next six points" ${begin+6>=count?'disabled':''}>Next</button></div><div class="move-grid">${moves().slice(begin,begin+6).map((m,i)=>`<button data-move="${begin+i}" class="${selectedMove===begin+i?'active':''}" aria-label="Select point ${begin+i+1}: ${esc(m.name)}"><b>${begin+i+1}</b>${esc(m.name)}${isGripper(state.design)?' · '+(gripState(m)==='closed'?'Closed':'Open'):''}${' · '+Number(m.duration.toFixed(1))+'s'}</button>`).join('')}</div><div class="move-time"><label for="moveTime">Time (seconds)</label><input id="moveTime" type="number" min="0.1" max="120" step="0.1" value="${Number(chosen.duration.toFixed(1))}"><button id="waitMove" title="Insert a 5-second pause after this position">Add wait</button><button id="undoMoves" aria-label="Undo program change" ${history.length&&JSON.parse(history.at(-1)).stage==='program'?'':'disabled'}>Undo</button></div><div class="move-actions"><button id="editPosition">Edit point ${selectedMove+1}</button><button id="insertPoint" aria-label="Insert point after ${selectedMove+1}">Insert after</button><button id="deleteMove" class="danger">Delete</button><button id="earlier" ${selectedMove===0?'disabled':''}>Earlier</button><button id="later" ${selectedMove===count-1?'disabled':''}>Later</button></div>`:`<div class="tip">Move the base, arm or gripper. Movements record automatically; return here to edit their order and timing.</div><button id="undoMoves" ${history.length&&JSON.parse(history.at(-1)).stage==='program'?'':'disabled'}>Undo program change</button>`;
  $('#undoMoves')?.addEventListener('click',undo);
  if($('#moveTime')){let shownTime=$('#moveTime').value;const commitTime=e=>{if(e.target.value===shownTime)return;const r=readBuilderNumber(e.target.value,.1,120,'Move time');if(!r.ok){e.target.value=chosen.duration;toast(r.message);return;}if(r.value===chosen.duration)return;shownTime=String(r.value);programError='';changeMoves(()=>{chosen.duration=r.value;});};$('#moveTime').onchange=commitTime;$('#moveTime').onblur=commitTime;$('#moveTime').onkeydown=e=>{if(e.key==='Enter'){commitTime(e);e.target.blur();}};}
  $$('[data-move]').forEach(b=>b.onclick=()=>{previewDirty=false;selectedMove=+b.dataset.move;livePose=recordedPose(moves(),selectedMove,startPose());robot.update(livePose.angles,livePose.base);syncGripper();render();});$('#prevPage')?.addEventListener('click',()=>selectProgramPage(page-1));$('#nextPage')?.addEventListener('click',()=>selectProgramPage(page+1));$('#deleteMove')?.addEventListener('click',()=>changeMoves(()=>{moves().splice(selectedMove,1);selectedMove=Math.max(0,selectedMove-1);}));$('#earlier')?.addEventListener('click',()=>changeMoves(()=>{const a=moves();[a[selectedMove-1],a[selectedMove]]=[a[selectedMove],a[selectedMove-1]];selectedMove--;}));$('#later')?.addEventListener('click',()=>changeMoves(()=>{const a=moves();[a[selectedMove+1],a[selectedMove]]=[a[selectedMove],a[selectedMove+1]];selectedMove++;}));$('#insertPoint')?.addEventListener('click',()=>{insertingPoint=true;editingMove=selectedMove+1;livePose=recordedPose(moves(),selectedMove,startPose());previewOrigin=clone(livePose);previewDirty=false;programMode='drive';robot.update(livePose.angles,livePose.base);syncGripper();save();render();focusRobot();});$('#editPosition')?.addEventListener('click',()=>{previewDirty=false;insertingPoint=false;editingMove=selectedMove;livePose=recordedPose(moves(),selectedMove,startPose());previewOrigin=clone(livePose);saveDraft();robot.update(livePose.angles,livePose.base);syncGripper();programMode='drive';render();focusRobot();});
 }
 $('#fixTeachingPoint')?.addEventListener('click',()=>{if(!teachingState?.fault)return;selectedMove=teachingState.fault.index;editingMove=selectedMove;insertingPoint=false;programMode='drive';previewDirty=false;livePose=recordedPose(moves(),selectedMove,startPose());previewOrigin=clone(livePose);robot.update(livePose.angles,livePose.base);render();});
 bindGripperButtons(true);$('#undoLastMovement')?.addEventListener('click',()=>{if(!moves().length)return;changeMoves(()=>moves().pop());livePose=recordedPose(moves(),moves().length-1,startPose());robot.update(livePose.angles,livePose.base);syncGripper();render();});$('#record')?.addEventListener('click',captureMove);$('#waitMove')?.addEventListener('click',()=>{const index=selectedMove;programError='';changeMoves(()=>{selectedMove=insertWaitAfter(moves(),index);});toast('5-second wait added after the selected position.');});$('#cancelEdit')?.addEventListener('click',()=>{livePose=recordedPose(moves(),insertingPoint?editingMove-1:editingMove,startPose());editingMove=null;insertingPoint=false;previewDirty=false;programError='';save();robot.update(livePose.angles,livePose.base);syncGripper();render();updateJointGuide();});$('#startPosition')?.addEventListener('click',()=>{livePose=recordedPose(moves(),moves().length-1,startPose());previewDirty=false;robot.update(livePose.angles,livePose.base);syncGripper();programError='';save();render();focusRobot();});

}
function selectProgramPage(nextPage){programError='';previewDirty=false;page=Math.max(0,Math.min(nextPage,Math.floor(Math.max(0,moves().length-1)/6)));selectedMove=page*6;const m=moves()[selectedMove];if(m){livePose=recordedPose(moves(),selectedMove,startPose());robot.update(livePose.angles,livePose.base);syncGripper();}render();}
function recordButtons(){return gripperButtons()+`<div class=grip-feedback role=status><span id=gripStatus></span><button id=fixTeachingPoint hidden>Fix blocked point</button></div>`+ (editingMove!==null?`<div class="record-row"><button id="record" class="primary">${insertingPoint?'Insert position':'Update position'}</button><button id="cancelEdit">Cancel</button></div>`:'')+`<div class="recording-summary"><div class="program-count" role="status">${moves().length} movements saved${editingMove===null?' automatically':''}</div>${editingMove===null?`<button id="undoLastMovement" ${moves().length?'':'disabled'}>Undo last</button>`:''}</div>`;}

function changeMoves(fn){mutate(()=>{fn();({selectedMove,page}=programSelection(selectedMove,moves().length));invalidateTask(state);});if(programMode==='moves'){livePose=recordedPose(moves(),selectedMove,startPose());previewDirty=false;robot.update(livePose.angles,livePose.base);syncGripper();}syncObjects();}
function moveName(previous,current){const travel=Math.hypot(current.base.x-previous.base.x,current.base.z-previous.base.z)>.01,turn=Math.abs(current.base.yaw-previous.base.yaw)>.01,arm=current.angles.some((v,i)=>Math.abs(v-previous.angles[i])>.01);return [travel?'Travel':'',turn?'Turn':'',arm?'Arm':'',gripState(previous)!==gripState(current)?(gripState(current)==='closed'?'Close gripper':'Open gripper'):''].filter(Boolean).join(' + ')||'Hold';}
function captureMove(){
 if(editingMove!==null&&!insertingPoint&&samePose(moves()[editingMove],livePose)){editingMove=null;previewDirty=false;programError='';save();render();toast('Point unchanged.');return;}
 const index=editingMove===null?moves().length:editingMove,previous=index?moves()[index-1]:startPose();
 if((editingMove===null||insertingPoint)&&samePose(previous,livePose)){programError='Move the robot or change the gripper, then record.';render();return;}
 const check=validateHomeMotion(state.design,previous,livePose,motionOptions());if(!check.valid){programError=check.message;render();return;}
 const following=moves()[insertingPoint?index:index+1],outgoing=following?validateHomeMotion(state.design,livePose,following,motionOptions()):null;
 programError=outgoing&&!outgoing.valid?`Point kept. Route to the next point is blocked: ${outgoing.message}`:'';previewDirty=false;
 changeMoves(()=>{if(editingMove===null||insertingPoint){const m=makeMove(livePose,moveName(previous,livePose));m.duration=Math.max(1,Math.hypot(m.base.x-previous.base.x,m.base.z-previous.base.z)/80,...m.angles.map((a,i)=>Math.abs(a-previous.angles[i])/35));moves().splice(index,0,m);selectedMove=index;page=Math.floor(index/6);}else updateRecordedPose(moves()[index],livePose,moveName(previous,livePose));editingMove=null;insertingPoint=false;});drawRoute();toast(`Position ${selectedMove+1} recorded. ${moves().length<2?'Move again to add the next position.':'Test your positions when ready.'}`);
}
function drive(direction){const p=clone(livePose),d=smallMove?2:30,a=p.base.yaw*Math.PI/180;if(direction==='turnLeft')p.base.yaw+=smallMove?2:15;else if(direction==='turnRight')p.base.yaw-=smallMove?2:15;else{const forward=direction==='forward'?-d:direction==='back'?d:0,side=direction==='left'?-d:direction==='right'?d:0;p.base.x+=side*Math.cos(a)+forward*Math.sin(a);p.base.z+=-side*Math.sin(a)+forward*Math.cos(a);}p.base.yaw=((p.base.yaw+180)%360+360)%360-180;applyLive(p);}
function teachingPoints(pose=livePose){
 if(editingMove!==null){
  const before=editingMove?moves()[editingMove-1]:startPose(),point=createRecordedMovement(before,pose);
  if(!insertingPoint&&moves()[editingMove])point.duration=moves()[editingMove].duration;
  return [...moves().slice(0,editingMove),point];
 }
 return programMode==='moves'?moves().slice(0,selectedMove+1):moves();
}
function refreshTeachingPreview(pose=livePose){
 if(!ready||state.stage!=='program'||!isGripper(state.design)||!handData?.valid||!state.design.joints.length)return null;
 const completed=priorObjects(),key=JSON.stringify([activeId(state),designFingerprint(state.design),startPose(),completed]);
 if(key!==teachingKey){teachingPreview?.dispose();teachingPreview=createTeachingPreview({design:state.design,handMesh:handData,task:task(),startPose:startPose(),completedObjects:completed,colliders:home.colliders});teachingKey=key;}
 teachingState=teachingPreview.sync(teachingPoints(pose));
 const object=home.objects[task().id],shown=teachingFall?.frames[Math.min(teachingFall.frames.length-1,Math.floor((performance.now()-teachingFall.started)/1000*120))]||teachingState.objectPose;object.position.fromArray(shown.position);object.quaternion.fromArray(shown.quaternion);object.updateMatrixWorld(true);
 const controls=$('#programControls');if(controls)controls.inert=!!teachingFall;if(teachingFall){$$('[data-mode],[data-task]').forEach(b=>b.disabled=true);$('#sceneMessage').textContent='Released · falling and settling…';}
 const label=$('#gripStatus');if(label){label.textContent=teachingFall?'Released · falling and settling…':teachingState.message;label.parentElement.dataset.state=teachingState.fault?'blocked':teachingState.grasped?'holding':teachingState.ready?'ready':'open';}
 const fix=$('#fixTeachingPoint');if(fix){fix.hidden=!teachingState.fault||editingMove!==null;fix.textContent=`Fix point ${(teachingState.fault?.index??0)+1}`;}
 syncGripper();return teachingState;
}
function checkTeachingMove(previous){
 if(teachingFall)return {valid:false,message:'Let the released object settle first.'};
 if(samePose(previous,livePose))return {valid:true};
 if(!isGripper(state.design))return {valid:true};
 if(editingMove!==null){
  const status=refreshTeachingPreview();
  if(status?.fault){const message=status.message;refreshTeachingPreview(previous);return {valid:false,message};}
  return {valid:true};
 }
 const status=refreshTeachingPreview(previous);
 return teachingPreview.attempt(createRecordedMovement(status?.fault?teachingPreview.pose:previous,livePose));
}
function markPreviewChanged(previous){
 const check=checkTeachingMove(previous);
 if(!check.valid){livePose=clone(previous);refreshTeachingPreview();robot.update(livePose.angles,livePose.base);syncGripper();showProgramError(check.message);updateJointGuide();toast(check.message);return false;}
 if(state.stage==='program'&&editingMove===null){
  if(check.releaseFrames?.length)teachingFall={frames:check.releaseFrames,started:performance.now()};
  try{if(check.repairedIndex!==undefined){const index=check.repairedIndex,point=moves()[index],before=index?moves()[index-1]:startPose();Object.assign(point,createRecordedMovement(before,livePose),{id:point.id});invalidateTask(state);selectedMove=index;page=Math.floor(index/6);toast(`Point ${index+1} corrected. Keep programming.`);}else{const point=recordMovement(state,previous,livePose);if(point){selectedMove=moves().length-1;page=Math.floor(selectedMove/6);}}}
  catch(error){livePose=clone(previous);robot.update(livePose.angles,livePose.base);syncGripper();showProgramError(error.message);toast(error.message);const angle=$(`#teachAngle-${selectedJoint}`),slider=$(`#teachRange-${selectedJoint}`);if(angle)angle.value=livePose.angles[selectedJoint];if(slider)slider.value=livePose.angles[selectedJoint];}
  previewDirty=false;previewOrigin=null;
  const count=$('.program-count');if(count)count.textContent=`${moves().length} movements saved automatically`;
  const tab=$('[data-mode="moves"]');if(tab)tab.textContent=`Positions (${moves().length})`;const undoLast=$('#undoLastMovement');if(undoLast)undoLast.disabled=!moves().length;
  if(check.repairedIndex!==undefined&&check.repairedIndex<moves().length-1){programMode='moves';render();}refreshTeachingPreview();if(!$('#continueAttempt')&&moves().length){const nextTask=TASK_ORDER[TASK_ORDER.indexOf(activeId(state))+1];$('#panel').insertAdjacentHTML('beforeend',`<button id=continueAttempt>${nextTask?`Save attempt & continue to ${TASK_LABELS[nextTask].toLowerCase()}`:'Save attempt & finish'}</button>`);$('#continueAttempt').onclick=saveAttemptAndContinue;}save();updateNavigation();drawRoute();return true;
 }
if(!previewDirty)previewOrigin=clone(previous);previewDirty=!samePose(previewOrigin,livePose);const programTab=$('[data-mode="moves"]');if(programTab)programTab.disabled=previewDirty||editingMove!==null;$$('[data-task]').forEach(b=>b.disabled=previewDirty||editingMove!==null||!reachableTasks(state).includes(+b.dataset.task));const count=$('.program-count');if(count)count.textContent=recordingGuidance({count:moves().length,dirty:previewDirty,editing:editingMove!==null,inserting:insertingPoint,index:editingMove});const record=$('#record');if(record)record.disabled=editingMove===null&&!previewDirty;const reset=$('#startPosition');if(reset)reset.hidden=!previewDirty;refreshTeachingPreview();ensureRobotVisible(true);saveDraft();updateNavigation();return true;}
function showProgramError(message){programError=message;const el=$('#programError');if(el)el.textContent=message;$('.rehearsal')?.classList.toggle('hidden',!!message||programMode==='moves');}
function applyLive(p){const from=teachingState?.fault&&teachingPreview?teachingPreview.pose:livePose,result=validateHomeMotion(state.design,from,p,motionOptions());if(!result.valid){programError=result.message;showProgramError(programError);return false;}const previous=livePose;livePose=p;robot.update(livePose.angles,livePose.base);syncGripper();programError='';showProgramError('');updateJointGuide();return markPreviewChanged(previous);}
function beginTest(){if(!startingContact().valid){programError=startingContact().message;render();return;}if(editingMove!==null||previewDirty){programError=editingMove!==null?'Update or cancel this point first.':'Record your change or reset the preview first.';render();return;}if(!startCheck().valid){programError=startCheck().message;render();return;}const check=validateMoves(state.design,moves());if(!check.valid){programError=check.errors[0];render();return;}stopRun();rememberDesign(state);state.stage='test';resetLive();syncObjects();run=createHomeRun({design:state.design,handMesh:handData,task:task(),startPose:startPose(),moves:clone(moves()),colliders:home.colliders,completedObjects:priorObjects()});runSaved=false;finishRun();save();render();focusRobot();}
function finishRun(){
 if(!run||runSaved||!['success','failed','completed'].includes(run.result.status))return;
 runSaved=true;
 if(playbackOriginal){playbackOriginal.playbackVerified=run.result.status==='success';save();return;}
 invalidateTask(state);
 rememberDesign(state);state.results[activeId(state)]=makeResult(state,run);toast(run.result.status==='success'?`${TASK_LABELS[activeId(state)]} passed. Arm and recording saved.`:`${TASK_LABELS[activeId(state)]} attempt saved. You can continue to the next task.`);
 save();
}
function renderTest(panel){if(playbackOriginal){renderReplayTest(panel);return;}const r=run?.result;disposeGroup(collisionGuide);collisionGuide=null;if(r?.status==='failed'){const obstacle=HOME_COLLIDERS.find(c=>r.message?.includes(c.name));if(obstacle){collisionGuide=new THREE.Mesh(new THREE.BoxGeometry(...obstacle.size.map(n=>n+3)),new THREE.MeshBasicMaterial({color:0xd4432b,transparent:true,opacity:.35,depthWrite:false}));collisionGuide.position.fromArray(obstacle.center);if(obstacle.quaternion)collisionGuide.quaternion.fromArray(obstacle.quaternion);scene.add(collisionGuide);graphicsRevision++;focusJob();}}const success=r?.status==='success',failed=r?.status==='failed';panel.innerHTML=header(task().title)+missionStatus()+`<div class="run-card ${success?'success':failed?'failed':''}"><h3>${success?'Task saved!':failed?'Attempt saved · not yet passed':r?.status==='paused'?'Paused':r?'Running your program':'Ready to run'}</h3><p id="runMessage">${esc(r?.message||task().instruction)}</p>${failed?'<p>You can continue to the next task now, or improve this attempt later.</p>':''}<div id="moveProgress" class="hint">${r?(r.settling?'Checking the placement':`Move ${Math.min(r.moveIndex+1,r.moveCount)} of ${r.moveCount}`):`${moves().length} recorded points`}</div><div class="run-progress"><span style="width:${r?.progress||0}%"></span></div>${r?.water?`<div class="water-meter"><span>Can: ${Math.round(r.water.volume/r.water.capacity*100)}%</span><span>Plant: ${Math.min(100,Math.round(r.water.delivered/r.water.required*100))}%</span><span>Spilled: ${Math.round(r.water.spilled*1000)} mL</span></div>`:''}<div class="checks ${r?.water?'hidden':''}"><span class="check ${r?.engaged?'done':''}">${r?.engaged?'✓':'○'} Tool made contact</span><span id="releaseCheck" class="check ${r?.released&&r?.engaged?'done':''}">${r?.released&&r?.engaged?'✓':'○'} Object released · tool clear</span><span class="check ${success?'done':''}">${success?'✓':'○'} ${task().scenario.objective==='door'?'Door open and tool clear':task().scenario.objective==='upright'?'Bin upright and released':task().scenario.objective==='water'?'Plant watered and can returned':'Resting inside the success area'}</span></div></div><div class="action-row">${r&&['running','paused'].includes(r.status)?`<button id="pauseRun" class="primary">${r.status==='paused'?'Continue':'Pause'}</button><button id="stopRun">Stop & edit</button>`:`<button id="retryRun" class="${failed?'':'primary'}">${r?'Run again':'Run program'}</button><button id="editMoves">${failed?'Improve this attempt':'Edit moves'}</button>`}</div>${failed?'<button id="reviseDesign">Revise the same robot</button>':''}`;
 bindTaskPrograms();$('#pauseRun')?.addEventListener('click',()=>{if(run.result.status==='paused')run.resume();else run.pause();render();});$('#stopRun')?.addEventListener('click',()=>setStage('program'));$('#retryRun')?.addEventListener('click',beginTest);$('#editMoves')?.addEventListener('click',()=>{const index=Math.max(0,Math.min(r?.moveIndex||0,moves().length-1));setStage('program');if(failed&&moves().length){selectedMove=index;editingMove=index;programMode='drive';livePose=recordedPose(moves(),index,startPose());previewOrigin=clone(livePose);robot.update(livePose.angles,livePose.base);syncGripper();save();render();focusRobot();}});$('#reviseDesign')?.addEventListener('click',()=>setStage('arm'));
}
function beginAll(){
 if(playbackOriginal)stopRun();
 rememberDesign(state);
 try{playbackSegments(state);}catch(error){toast(error.message);return;}
 const original=clone(state);stopRun();playbackOriginal=original;
 run=createSequenceRun(original);runSaved=false;replaySegment=0;
 state=clone(original);state.stage='test';state.activeTask=taskIndex(run.taskId);state.design=clone(run.design);livePose=clone(run.pose);
 syncObjects();rebuild();render();focusRobot();
}
function renderReplayTest(panel){
 const r=run.result;
 panel.innerHTML=header('Play all three tasks',`${TASK_LABELS[run.taskId]} · ${run.segmentIndex+1} of 3 · ${run.design.joints.length} joints`)+`<div class="run-card ${r.status==='success'?'success':['failed','completed'].includes(r.status)?'failed':''}"><h3>${r.status==='success'?'All three passed':r.status==='completed'?'All three programs played':r.status==='failed'?'Playback stopped':r.status==='paused'?'Paused':run.transitioning?'Changing arm design':'Playing saved program'}</h3><p id="runMessage">${esc(r.message)}</p><div id="moveProgress" class="hint">${run.transitioning?'Loading the next saved arm and start':`Move ${Math.min(r.moveIndex+1,r.moveCount)} of ${r.moveCount}`}</div><div class="run-progress"><span style="width:${r.progress}%"></span></div></div><div class="action-row">${['running','paused'].includes(r.status)?`<button id="pauseAll">${r.status==='paused'?'Resume':'Pause'}</button>`:'<button id="againAll">Play all again</button>'}<button id="endAll">Back to my tasks</button></div><p class="hint">Each segment uses its own saved arm and starting position. Each task keeps its outcome and final object position. An unsuccessful attempt does not stop the next program.</p>`;
 $('#pauseAll')?.addEventListener('click',()=>{if(run.result.status==='paused')run.resume();else run.pause();render();});
 $('#againAll')?.addEventListener('click',beginAll);
 $('#endAll').onclick=()=>{stopRun();setStage('complete');};
}
function download(data,name,type='application/octet-stream'){const u=URL.createObjectURL(new Blob([data],{type}));const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
function openProject(loaded){diagramBinding?.dispose();diagramBinding=null;designPreview=null;if(['base','arm','tool'].includes(loaded.stage))loaded.stage='explore';if(loaded.stage==='explore')prepareDesignPlan(loaded);stopRun();clearTimeout(draftSaveTimer);previousProject=projectSnapshot();history=[];state=loaded;plannedLink=0;exploreMode='missions';programMode="drive";explorationDoor.reset();measuring=false;measurePoints=[];if(measureLine){disposeGroup(measureLine);measureLine=null;}programError='';previewTask=state.stage==='intro'?TASK_BRIEFS[state.introIndex].taskIndex:firstTask();briefingView='object';toolWorkshop=false;toolOnRobot=false;selectedJoint=0;selectedPart=0;selectedMove=0;page=0;editingMove=null;insertingPoint=false;resetLive();rebuild();restoreDraft();syncObjects();render();focusStage();save();toast(loaded.notice||'Project opened. Save a file before leaving; new visits start fresh.'); }
function newProject(){if(run&&['running','paused'].includes(run.result.status)){toast('Stop the test before changing projects.');return;}const d=document.createElement('dialog');d.className='place-dialog';d.innerHTML=`<h2>Your projects</h2><p>Every new visit starts fresh. Save a project file to continue later. During this visit, you can restore the last project you opened.</p><div class="action-row"><button id="cancelNew" autofocus>Keep working</button><button id="confirmNew" class="primary">Save & start new</button></div>${previousProject?'<button id="restorePrevious" class="full">Restore previous project</button>':''}`;document.body.appendChild(d);d.querySelector('#cancelNew').onclick=()=>d.close();d.querySelector('#confirmNew').onclick=()=>{saveFile();d.close();openProject(createProject());};d.querySelector('#restorePrevious')?.addEventListener('click',()=>{const restored=normalizeProject(previousProject);d.close();openProject(restored);});d.onclose=()=>d.remove();d.showModal();}
function saveFile(){if(!planInputValid(document))return;const saved=projectSnapshot();download(JSON.stringify(saved,null,2),'home-helper-robot.json','application/json');toast(saved.draft?.kind==='program'?'Project and unfinished position saved. Record the point before running.':saved.draft?.kind==='observation'?'Project and unfinished idea saved.':'Project saved as a file. Use Open to continue later.');}
function sourcePose(t){return {position:t.source,quaternion:t.scenario.sourceQuaternion||[0,0,0,1]};}
function setWaterLevel(volume=0,capacity=1){const level=home?.objects.water1?.getObjectByName('water-level');if(level){const ratio=Math.max(0,Math.min(1,volume/capacity));level.visible=ratio>.001;level.scale.y=ratio;level.position.y=-9+9*ratio;}}
function syncObjects(){
 if(!home)return;
 const records=playbackOriginal?run?.completedObjects||{}:completedBefore(state);
 if(state.stage==='complete'&&!playbackOriginal)for(const id of TASK_ORDER)if(state.results[id])records[id]=state.results[id].objectState||{pose:state.results[id].objectPose};
 syncTaskObjects(home.objects,HOME_TASKS,records,{complete:true});explorationDoor?.sync(state.stage);if(state.stage==='program')refreshTeachingPreview();
}
function updateWater(water){if(!water){if(waterStream)waterStream.visible=false;return;}setWaterLevel(water.volume,water.capacity);let stream=water.stream;if(water.filling&&!stream){const p=home.objects[task().id].position;stream={from:task().scenario.waterStation.position,to:[p.x,p.y+8,p.z],aimed:true};}if(!waterStream){waterStream=new THREE.Line(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0x209acc}));scene.add(waterStream);}waterStream.visible=!!stream;if(stream){waterStream.geometry.dispose();waterStream.geometry=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...stream.from),new THREE.Vector3(...stream.to)]);waterStream.material.color.set(stream.aimed?0x209acc:0xc48d53);}}

function disposeGroup(group){if(!group)return;group.removeFromParent();group.traverse(o=>{o.geometry?.dispose();if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.dispose());});}
function rebuild(){if(!ready)return;robot?.dispose();try{handData=isGripper(state.design)?gripperMesh():buildHand(state.design.parts);}catch(e){handData=null;toast('The tool could not be built. Undo the last shape change.');}robot=createRobot(state.design,handData);scene.add(robot.group);robot.group.visible=state.baseChosen&&!['intro','explore','tool'].includes(state.stage);robot.update(livePose.angles,livePose.base);syncGripper();robot.selectJoint(state.design.joints[selectedJoint]?.id);buildEditor();if(state.stage==='tool')focusEditor(false);}
function buildEditor(){if(!plan().includes(toolReference))toolReference=firstTask();disposeGroup(editorGroup);editorGroup=new THREE.Group();editorScene.add(editorGroup);const t=HOME_TASKS[toolReference],height=t.id==='door'?101:t.scenario.sourceSurfaceY||0;
 if(handData?.positions&&!handData.gripper){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(handData.positions,3));g.setIndex(new THREE.BufferAttribute(handData.indices,1));g.computeVertexNormals();const mesh=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:0xe1a343,roughness:.55}));mesh.rotation.x=-Math.PI/2;mesh.position.y=height;editorGroup.add(mesh);}
 if(handData?.gripper){editorGripper=createGripperVisual();editorGripper.group.rotation.x=-Math.PI/2;editorGripper.group.position.set(-20,height+t.scenario.objectDimensions[1]/2,0);editorGroup.add(editorGripper.group);editorGripper.update(gripState(livePose));}else editorGripper=null;
 const part=state.design.parts[selectedPart];if(part){const g=new THREE.Group();g.rotation.x=-Math.PI/2;g.position.y=height;const shape=new THREE.Mesh(new THREE.BoxGeometry(...part.size),new THREE.MeshBasicMaterial());shape.position.fromArray(part.position);shape.rotation.set(...part.rotation.map(v=>v*Math.PI/180));g.add(shape);g.updateMatrixWorld(true);const outline=new THREE.BoxHelper(shape,0x127c86);editorGroup.add(outline);shape.geometry.dispose();shape.material.dispose();}
 const reference=home.objects[t.id].clone(true);reference.traverse(o=>{if(o.geometry)o.geometry=o.geometry.clone();if(o.material)o.material=o.material.clone();});reference.position.set(t.id==='door'?140:75,t.source[1],0);reference.quaternion.fromArray(t.scenario.sourceQuaternion||[0,0,0,1]);editorGroup.add(reference);
 const box=(x,y,z,w,h,d,color)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color}));m.position.set(x,y,z);editorGroup.add(m);return m;};
 box(40,-2,0,240,4,160,0xe1e7eb).userData.background=true;
 const supports=t.id==='plant'?['flower source']:t.id==='parcel'?['doorstep mat','parcel source']:[];
 for(const c of HOME_COLLIDERS.filter(c=>supports.some(prefix=>c.name.startsWith(prefix))))box(75+c.center[0]-t.source[0],c.center[1],c.center[2]-t.source[2],...c.size,c.color);
 if(t.id==='plant')for(const c of HOME_COLLIDERS.filter(c=>c.name.startsWith('flower shelf')))box(165+c.center[0]-t.target[0],c.center[1],c.center[2]-t.target[2],...c.size,c.color);const grid=new THREE.GridHelper(220,22,0xc0ccd6,0xd9e1e7);grid.position.y=.05;grid.position.x=40;grid.userData.background=true;editorGroup.add(grid);
}
function useWalk(){inspection?.disable();home?.updateCameraCutaway(false);orbit.enabled=false;top=false;walk.setEnabled(true);}
function walkObstacles(){const list=[...HOME_COLLIDERS];if(home)for(const [id,obj]of Object.entries(home.objects)){const t=HOME_TASKS.find(t=>t.id===id);list.push({name:id,center:obj.position.toArray(),size:t.scenario.objectDimensions,quaternion:obj.quaternion.toArray()});}return list;}
function updateDoorControl(){const b=$('#exploreDoor');b.hidden=true;b.textContent=explorationDoor?.label||'Open front door';b.disabled=!!explorationDoor?.moving;}
function toggleExploreDoor(){walk?.stop();explorationDoor?.toggle();}
function updateViewButtons(){
 updateDoorControl();
 const editor=cameraMode==='editor';$('#homeView').setAttribute('aria-pressed',String(cameraMode==='home'||editor));$('#cityView').setAttribute('aria-pressed','false');$('#jobView').setAttribute('aria-pressed',String(cameraMode==='job'));$('#robotView').setAttribute('aria-pressed',String(cameraMode==='robot'));
 $('#tcpGuide').hidden=!['program','test','complete'].includes(state.stage);$('#tcpGuide').setAttribute('aria-pressed',String(tcpGuideEnabled));$('#topView').hidden=!editor&&!inspection?.enabled;$('#followRobot').hidden=true;if(isRobotChaseStage()){$('#homeView').hidden=true;$('#jobView').hidden=true;$('#topView').hidden=true;$('#robotView').textContent='Reset camera';}else $('#homeView').hidden=false;$('#topView').setAttribute('aria-pressed',String(top));$('#topView').textContent=top?'3D view':'Top view';
 $('#sceneHint').textContent=inspection?.enabled?(inspection.behind?(measuring?'Click floor to move base · drag to orbit robot':'Drag to orbit robot · scroll/pinch to zoom'):'Drag to orbit · scroll/pinch to zoom'):editor?'Drag to turn the tool · wheel to zoom':measuring?'Tap floor to choose a point · drag to look':state.stage==='intro'?'Choose a task · see its object and goal':'Drag the scene to look around';
}
function refreshView(){updateViewButtons();renderMarkers();if(state.stage==='explore'&&exploreMode==='places'){$('#contextTitle').textContent=cameraMode==='room'?focusedRoom.name:'House walkthrough';$$('[data-room]').forEach(b=>{const active=b.dataset.room===(cameraMode==='room'?focusedRoom.id:'all');b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});}graphicsRevision++;}
function beginPlacement(){measuring=true;render();focusHome();$('#sceneMessage').textContent='Click a clear place on the floor to start.';}
function ensureRobotVisible(){if(inspection?.enabled&&livePose)inspection.follow(livePose.base);}
function useInspection(points,{overhead=false}={}){
 walk.setEnabled(false);document.body.dataset.camera='orbit';$('#miniMap').hidden=false;
 renderer.domElement.setAttribute('aria-label',isRobotChaseStage()?'Third-person orbit camera. Drag to look around the robot from any angle. Scroll or pinch to zoom. Follows robot movement and turns.':'Robot orbit view. Drag to orbit and scroll to zoom.');
 inspection.focus(points,livePose?.base||HOME_START,{behind:isRobotChaseStage(),top:overhead});top=overhead;refreshView();
}
function robotCameraPoints(){
 const box=new THREE.Box3().setFromObject(robot.group),fk=forwardKinematics(state.design,livePose.angles,livePose.base),object=home.objects[task().id];
 if(object.position.distanceTo(new THREE.Vector3(...fk.handPose.position))<90)box.union(new THREE.Box3().setFromObject(object));
 return [box.min.x,box.max.x].flatMap(x=>[box.min.y,box.max.y].flatMap(y=>[box.min.z,box.max.z].map(z=>[x,y,z])));
}
function focusHome(){if(isRobotChaseStage()&&state.baseChosen)return focusRobot();cameraMode='home';useWalk();walk.visit('home');refreshView();}
function focusCity(){focusHome();}
function focusRoom(){if(!focusedRoom)return focusHome();cameraMode='room';useWalk();walk.visit(focusedRoom.id);refreshView();}
function focusTask(index=state.activeTask){focusJob(index);}
function focusJob(index=['intro','explore'].includes(state.stage)?previewTask:state.activeTask){if(isRobotChaseStage()&&state.baseChosen)return focusRobot();cameraMode='job';focusedTask=index;const t=HOME_TASKS[index],source=['intro','explore'].includes(state.stage)?t.source:home.objects[t.id].position.toArray();if(['program','test','complete'].includes(state.stage)){useInspection([source,source.map((n,i)=>n+(i===1?50:0))]);}else{useWalk();walk.lookAt(source,ROOM_VIEWS[t.room]?.position);refreshView();}}
function focusRobot(){if(state.stage==='tool'){toolWorkshop=false;toolOnRobot=true;robot.group.visible=true;render();}if(!state.baseChosen)return focusHome();cameraMode='robot';useInspection(robotCameraPoints());if(['arm','tool','program'].includes(state.stage))showContactGuide(currentContact());}
function focusEditor(){inspection?.disable();home?.updateCameraCutaway(false);toolOnRobot=false;if(robot)robot.group.visible=false;cameraMode='editor';walk.setEnabled(false);orbit.enabled=true;camera.fov=43;top=false;camera.updateProjectionMatrix();const b=new THREE.Box3();for(const child of editorGroup.children)if(!child.userData.background)b.union(new THREE.Box3().setFromObject(child));frameBounds(camera,orbit,{minX:b.min.x,maxX:b.max.x,minZ:b.min.z,maxZ:b.max.z},{minY:b.min.y,maxY:b.max.y,top,padding:1.35,minDistance:170});refreshView();}
function reframeView(){if(inspection?.enabled){graphicsRevision++;return;}if(isDesignPlanning()){designWorkcell?.frame(camera,orbit);graphicsRevision++;return;}if(cameraMode==='editor'){const oldTop=top;focusEditor();if(oldTop){top=true;const b=new THREE.Box3().setFromObject(editorGroup);frameBounds(camera,orbit,{minX:b.min.x,maxX:b.max.x,minZ:b.min.z,maxZ:b.max.z},{minY:b.min.y,maxY:b.max.y,top,padding:1.35,minDistance:170});refreshView();}}else walk.refresh();}
function focusStage(){if(isDesignPlanning()){inspection?.disable();home?.updateCameraCutaway(false);walk?.setEnabled(false);orbit.enabled=true;cameraMode='design';camera.fov=43;camera.updateProjectionMatrix();updateDesignPreview();designWorkcell?.frame(camera,orbit);graphicsRevision++;return;}if(state.stage==='tool'){if(handData?.valid&&!constructionContact().valid)focusContact();else focusEditor();}else if(state.stage==='intro')focusBriefView(briefingView);else if(state.stage==='base')focusHome();else if(state.stage==='arm')focusRobot();else if(['program','test'].includes(state.stage))focusRobot();else focusHome();}
function clearMeasurement(){measurePoints=[];if(measureLine){disposeGroup(measureLine);measureLine=null;}}
function renderMarkers(){const s=state.stage;markerNodes=[];$('#markers').innerHTML='';if(s==='complete'||isDesignPlanning()||(s==='tool'&&toolOnRobot))return;const data=[];if(s==='intro'&&briefingView==='goal'){const t=HOME_TASKS[TASK_BRIEFS[state.introIndex].taskIndex];data.push({p:t.target,text:'Finished · '+TARGET_NAMES[HOME_TASKS.indexOf(t)],className:'target'});}else if(s==='tool'){const h=toolReference===2?101:HOME_TASKS[toolReference].scenario.sourceSurfaceY||0;data.push({p:[0,h,0],text:'Arm mount',className:'target'},{p:[toolReference===2?140:75,HOME_TASKS[toolReference].source[1],0],text:NAMES[toolReference],className:''});}else
 if(cameraMode==='city'){data.push({p:[0,30,70],text:'Robot mission area',className:'target city-marker'});}
 else if(s==='base'){if(state.baseChosen)data.push({p:[state.design.base.x,12,state.design.base.z],text:state.basePlaced?'Start here':'Choose a start',className:'target'});}
 else{const t=s==='intro'&&briefingView==='door'?HOME_TASKS[2]:['intro','explore'].includes(s)?preview():task(),i=HOME_TASKS.indexOf(t),isWater=t.scenario.objective==='water',source=['intro','explore'].includes(s)?t.source:sourcePose(t).position;if(t.scenario.objective==='door'){data.push({p:[140,105,395],text:'Push door outward',className:'target'});}else if(t.scenario.objective==='upright'){data.push({p:source,text:'Tipped bin · stand upright',className:'target'});}else if(isWater){data.push({p:source,text:'Can · fill & return',className:''},{p:t.target,text:TARGET_NAMES[i],className:'target'});}else data.push({p:source,text:t.sourceLabel||('Pick up · '+NAMES[i]),className:''},{p:t.target,text:t.targetLabel||('Place · '+TARGET_NAMES[i]),className:'target'});}

 for(const d of data){const el=document.createElement('span');el.className=`marker ${d.className}`;el.textContent=d.text;$('#markers').appendChild(el);markerNodes.push({...d,el});}}
function updateMarkers(){const rect=$('#view').getBoundingClientRect(),placed=[];for(const d of markerNodes){const p=new THREE.Vector3(d.p[0],d.p[1]+17,d.p[2]).project(camera);const target=new THREE.Vector3(d.p[0],d.p[1]+17,d.p[2]),ray=new THREE.Raycaster(camera.position,target.clone().sub(camera.position).normalize(),0,camera.position.distanceTo(target)-3);const blocked=walk?.enabled&&ray.intersectObject(home.group,true).some(h=>h.object.isMesh&&!h.object.material?.transparent);d.el.style.display=blocked||p.z>1||p.z< -1||Math.abs(p.x)>1||Math.abs(p.y)>1?'none':'';const half=d.el.offsetWidth/2,x=Math.max(half+6,Math.min(rect.width-half-6,(p.x+1)*rect.width/2));let y=Math.max(73,Math.min(rect.height-32,(1-p.y)*rect.height/2-28));for(const prev of placed)if(Math.abs(x-prev.x)<half+prev.half+5&&Math.abs(y-prev.y)<28)y=Math.min(rect.height-32,prev.y+28);d.el.style.left=`${x}px`;d.el.style.top=`${y}px`;placed.push({x,y,half});}}
function drawRoute(){
 disposeGroup(routeLine);routeLine=null;if(!['program','test'].includes(state.stage)||!moves().length)return;
 routeLine=new THREE.Group();scene.add(routeLine);const poses=[startPose(),...moves()];
 for(const [kind,color]of[['base',0x438d94],['hand',0xd89c34]]){
  const pts=poses.map(p=>kind==='base'?new THREE.Vector3(p.base.x,2,p.base.z):new THREE.Vector3(...forwardKinematics(state.design,p.angles,p.base).handPose.position));
  routeLine.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color,transparent:true,opacity:.7})));
  for(let i=0;i<pts.length;i++){if(i>0&&i-1!==selectedMove&&poses.length>100)continue;const dot=new THREE.Mesh(new THREE.SphereGeometry(i-1===selectedMove?4:2.2,8,6),new THREE.MeshBasicMaterial({color:i-1===selectedMove?0xe88928:color}));dot.position.copy(pts[i]);routeLine.add(dot);}
 }
}
function priorObjects(){return completedBefore(state);}
function motionOptions(){return {colliders:taskColliders(task(),priorObjects())};}
function constructionContact(){
 if(!state.basePlaced||!state.design.joints.length||!handData?.valid)return {valid:true};
 const options={design:state.design,handMesh:handData,task:HOME_TASKS[firstTask()],startPose:{base:state.design.base,angles:state.design.joints.map(j=>j.angle)},completedObjects:[]};
 const key=JSON.stringify([options.design,options.task.id,options.startPose]);if(key!==contactCache.key)contactCache={key,result:checkInitialRobotPose(options)};return contactCache.result;
}
function currentContact(){return state.stage==='program'?startingContact():['arm','tool'].includes(state.stage)?constructionContact():{valid:true};}
function focusContact(){focusRobot();showContactGuide(currentContact());}
function renderConstructionCheck(panel){
 const contact=constructionContact();if(contact.valid)return;
 const help=contactGuidance(contact.message);
 if(state.stage==='tool'&&toolWorkshop){panel.insertAdjacentHTML('beforeend',`<div class="construction-check compact" role="alert"><b>${esc(help.title)}</b><button id="constructionRepair" class="primary">See & fix</button></div>`);$('#constructionRepair').onclick=focusContact;return;}
 panel.insertAdjacentHTML('beforeend',`<div class="construction-check" role="alert"><b>${esc(help.title)}</b><p>${esc(help.text)}</p>${state.stage==='arm'&&help.self?'':`<div class="action-row"><button id="constructionRepair" class="primary">${state.stage==='arm'?'Show touching parts':'Adjust the arm'}</button><button id="constructionOther">${help.self?(toolOnRobot?'Change tool':'Show touching parts'):'Move starting point'}</button></div>`}</div>`);
 $('#constructionRepair')?.addEventListener('click',()=>state.stage==='arm'?focusContact():setStage('arm'));$('#constructionOther')?.addEventListener('click',()=>{if(!help.self)setStage('base');else if(state.stage==='tool'&&!toolOnRobot)focusContact();else{toolOnRobot=false;toolWorkshop=false;setStage('tool');focusEditor();render();}});showContactGuide(contact);
}
function showContactGuide(contact){
 disposeGroup(collisionGuide);collisionGuide=null;if(contact.valid||cameraMode==='editor'||!robot?.group.visible)return;
 const fk=forwardKinematics(state.design,livePose.angles,livePose.base),group=new THREE.Group();
 const outline=(size,pos,quat)=>{const mesh=new THREE.Mesh(new THREE.BoxGeometry(...size),new THREE.MeshBasicMaterial());mesh.position.fromArray(pos);mesh.quaternion.fromArray(quat);mesh.updateMatrixWorld(true);const helper=new THREE.BoxHelper(mesh,0xc53327);helper.material.depthTest=false;helper.renderOrder=20;group.add(helper);mesh.geometry.dispose();mesh.material.dispose();};
 for(const body of fk.bodies)if(contact.message.includes(body.name)||/Base/.test(contact.message)&&['base','wheel'].includes(body.kind))outline(body.size,body.position,body.quaternion);
 if(/end effector/i.test(contact.message)&&handData?.positions){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(handData.positions,3));const mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial());mesh.position.fromArray(fk.handPose.position);mesh.quaternion.fromArray(fk.handPose.quaternion);mesh.updateMatrixWorld(true);const helper=new THREE.BoxHelper(mesh,0xc53327);helper.material.depthTest=false;helper.renderOrder=20;group.add(helper);g.dispose();mesh.material.dispose();}
 collisionGuide=group;scene.add(group);graphicsRevision++;
}
function startingContact(){const options={design:state.design,handMesh:handData,task:task(),startPose:startPose(),completedObjects:priorObjects()};const key=JSON.stringify([options.design,options.task.id,options.startPose,options.completedObjects]);if(key!==contactCache.key)contactCache={key,result:checkInitialRobotPose(options)};return contactCache.result;}
function startCheck(base=state.design.base){const design={...state.design,base,joints:state.design.joints.length?state.design.joints:[{axis:'y',length:0,min:-180,max:180,angle:0}]};const pose=state.stage==='program'?startPose():{base,angles:design.joints.map(j=>j.angle||0)};const check=validateHomePose(design,pose,motionOptions());return check.valid?check:{...check,message:check.obstacle?`Starting point overlaps ${check.obstacle}. Choose a clear place on the floor.`:check.message};}
function floorPointer(event){const rect=renderer.domElement.getBoundingClientRect(),ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1),camera);const p=new THREE.Vector3();if(!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),0),p))return null;const hits=ray.intersectObjects([home.group,...Object.values(home.objects)],true),front=hits.find(h=>{if(!h.object.isMesh||h.object.material?.transparent)return false;for(let o=h.object;o;o=o.parent)if(!o.visible)return false;return true;});return {p,allowed:isMissionFloorPoint(p)&&!(front&&front.distance<camera.position.distanceTo(p)-2)};}
function previewPlacement(event){if(state.stage!=='base'||!measuring||!state.baseChosen)return;const hit=floorPointer(event);if(!hit)return;const valid=hit.allowed&&startCheck({...state.design.base,x:hit.p.x,z:hit.p.z}).valid;if(!placementGhost){placementGhost=new THREE.Mesh(new THREE.BoxGeometry(71,32,65),new THREE.MeshBasicMaterial({transparent:true,opacity:.36,depthWrite:false}));scene.add(placementGhost);}placementGhost.visible=true;placementGhost.position.set(hit.p.x,16,hit.p.z);placementGhost.rotation.y=state.design.base.yaw*Math.PI/180;placementGhost.material.color.set(valid?0x16886b:0xc84638);$('#sceneMessage').textContent=valid?'Clear space · click to place your robot':'Cannot place here · choose open floor or porch';graphicsRevision++;}
function updateJointGuide(){disposeGroup(jointGuide);jointGuide=null;if(!['arm','program'].includes(state.stage)||!state.design.joints[selectedJoint]||(state.stage==='program'&&programMode==='moves'))return;const j=forwardKinematics(state.design,livePose.angles,livePose.base).joints[selectedJoint];if(!j)return;const axis=new THREE.Vector3(...j.axis),center=new THREE.Vector3(...j.position),u=new THREE.Vector3(0,1,0);if(Math.abs(u.dot(axis))>.9)u.set(1,0,0);u.cross(axis).normalize();const v=new THREE.Vector3().crossVectors(axis,u),points=[];for(let i=0;i<=32;i++){const a=i/32*Math.PI*1.65;points.push(center.clone().addScaledVector(u,23*Math.cos(a)).addScaledVector(v,23*Math.sin(a)));}jointGuide=new THREE.Group();jointGuide.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:0xdb841c})));const arrow=new THREE.ArrowHelper(points.at(-1).clone().sub(points.at(-2)).normalize(),points.at(-1),8,0xdb841c,6,4);jointGuide.add(arrow);scene.add(jointGuide);graphicsRevision++;}
function onSceneTap(event){if(state.stage==='intro')return false;if(measuring){onFloorClick(event);return true;}return false;}
function onFloorClick(event){if(!measuring)return;const hit=floorPointer(event);if(!hit||!hit.allowed){toast('Choose visible, clear floor. Walk closer if a wall is in the way.');return;}const p=hit.p;
 if(state.stage==='base'&&state.baseChosen){const candidate={...state.design.base,x:Math.round(p.x),z:Math.round(p.z)},d={...state.design,joints:state.design.joints.length?state.design.joints:[{axis:'y',length:0,min:-180,max:180}]};const check=startCheck(candidate);if(!check.valid){toast(check.message);return;}mutate(()=>{state.design.base=candidate;state.basePlaced=true;},{design:true});resetLive();rebuild();measuring=false;render();focusRobot();toast('Starting point selected.');return;}
 if(state.stage==='program'&&programMode!=='moves'){if(state.design.base.driveType==='wheels'){const yaw=livePose.base.yaw*Math.PI/180,side=(p.x-livePose.base.x)*Math.cos(yaw)-(p.z-livePose.base.z)*Math.sin(yaw);if(Math.abs(side)>3){programError='Turn the base toward this point first. Regular wheels cannot slide sideways.';showProgramError(programError);return;}}const n=clone(livePose);if(state.design.base.driveType==='wheels'){const yaw=n.base.yaw*Math.PI/180,along=(p.x-n.base.x)*Math.sin(yaw)+(p.z-n.base.z)*Math.cos(yaw);n.base.x+=along*Math.sin(yaw);n.base.z+=along*Math.cos(yaw);}else{n.base.x=Math.round(p.x);n.base.z=Math.round(p.z);}if(applyLive(n))$('#sceneMessage').textContent='Movement recorded automatically.';return;}
 if(state.stage==='explore'){if(measurePoints.length===2)clearMeasurement();measurePoints.push(p);if(measurePoints.length===2){if(measureLine)disposeGroup(measureLine);measureLine=new THREE.Line(new THREE.BufferGeometry().setFromPoints(measurePoints.map(v=>v.clone().setY(3))),new THREE.LineBasicMaterial({color:0xb57d18}));scene.add(measureLine);$('#distanceHint').textContent=`${Math.round(measurePoints[0].distanceTo(measurePoints[1]))} cm in a straight line. Plan around walls and furniture.`;}else $('#distanceHint').textContent='Now click the end point.';}
}
function sceneObjectAt(event){
 const rect=renderer.domElement.getBoundingClientRect(),ray=new THREE.Raycaster();scene.updateMatrixWorld(true);ray.setFromCamera(new THREE.Vector2((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1),camera);
 const hit=ray.intersectObjects([...Object.values(home.objects),home.group],true).find(hit=>{
  // Raycaster includes invisible descendants; hidden destination guides must
  // never become selectable pickup objects or allow selection through walls.
  for(let node=hit.object;node;node=node.parent)if(!node.visible||node===home.guides)return false;
  return true;
 });
 if(!hit)return null;let obj=hit.object;while(obj&&!obj.userData.taskId)obj=obj.parent;return obj;
}
function interactNow(){interactionUntil=performance.now()+250;graphicsRevision++;}
function previewArm(key,value){
 if(state.stage!=='arm')return;interactNow();
 if(key==='angle'){livePose.angles[selectedJoint]=value;robot.update(livePose.angles,livePose.base);syncGripper();}else if(key==='length'){const d=clone(state.design);d.joints[selectedJoint].length=value;robot.dispose();robot=createRobot(d,handData);scene.add(robot.group);robot.update(livePose.angles,livePose.base);syncGripper();}
 updateJointGuide();
}
function renderToolChoices(panel){
 if(!isGripper(state.design)){
  panel.innerHTML=header('Use the universal gripper','This older project has a fixed tool. Switching keeps the arm and clears previous test results.')+'<button id="useGripper" class="primary">Use universal gripper</button>';
  $('#useGripper').onclick=()=>{mutate(()=>{state.design.tool=GRIPPER_TYPE;state.design.parts=[];state.toolChoice=null;Object.values(state.programs).forEach(list=>list.forEach(p=>p.grip='open'));},{design:true});};return;
 }
 panel.innerHTML=header('Try your gripper','The same two jaws hold the bin, pot and package.')+`<div class="gripper-card"><b>Open, move into position, then close.</b><p>Centre the object between the jaws. Lower it onto its destination before opening.</p></div>`+gripperButtons()+`<p class="hint">For the door, close the empty gripper and push near the free edge. The latch is already released.</p><button id="tryTool">${toolOnRobot?'Gripper close-up':'Try on robot'}</button>`;
 bindGripperButtons();$('#tryTool').onclick=()=>{if(toolOnRobot)focusEditor();else focusRobot();render();};
}

async function init(){
 try{window.homeStartup?.stage('Preparing 3D graphics');scene=new THREE.Scene();scene.background=new THREE.Color(0xe7eef4);editorScene=new THREE.Scene();editorScene.background=new THREE.Color(0xeaf0f5);designScene=new THREE.Scene();designScene.background=new THREE.Color(0xeaf0f5);for(const s of[scene,editorScene,designScene]){s.add(new THREE.HemisphereLight(0xffffff,0x8994a0,1.25));const l=new THREE.DirectionalLight(0xfff3dd,2.2);l.position.set(-450,900,350);l.castShadow=true;l.shadow.mapSize.set(2048,2048);Object.assign(l.shadow.camera,{left:-1000,right:1000,top:1000,bottom:-1000,near:1,far:2800});l.shadow.bias=-.00015;l.shadow.normalBias=.5;s.add(l);}camera=new THREE.PerspectiveCamera(43,1,.1,6000);const graphics=createHomeRenderer();renderer=graphics.renderer;graphicsFallback=graphics.fallback;if(graphicsFallback){const note=document.createElement('div');note.className='graphics-note';note.textContent='Basic graphics mode';$('#view').appendChild(note);}$('#view').prepend(renderer.domElement);orbit=new OrbitControls(camera,renderer.domElement);orbit.enableDamping=true;orbit.addEventListener('change',()=>{interactionUntil=performance.now()+180;});orbit.maxPolarAngle=Math.PI*.48;orbit.minDistance=50;orbit.maxDistance=3500;inspection=createInspectionCamera(camera,orbit);
 window.homeStartup?.stage('Building the house');previewTask=firstTask();home=createHome();tcpGuide=createTCPGuide(home.colliders);scene.add(tcpGuide.group);scene.add(home.group,...new Set(Object.values(home.objects)));designWorkcell=createDesignWorkcell(home.objects);designScene.add(designWorkcell.group);$('#miniMap').innerHTML=mapMarkup();walk=createWalkCamera({camera,element:renderer.domElement,pad:$('#walkControls'),map:$('#miniMap'),onChange:interactNow,onTap:onSceneTap,getObstacles:walkObstacles,getRobot:()=>robot?.group.visible?(livePose?.base||state.design.base):null});explorationDoor=createExplorationDoor({object:home.objects.door,fixedOpen:true,getViewer:()=>walk?.pose,onChange:()=>{updateDoorControl();interactNow();},onBlocked:toast});$('#exploreDoor').onclick=toggleExploreDoor;syncObjects();window.homeStartup?.stage('Starting the modeling and physics engines');let cadReady=false,physicsReady=false;await Promise.all([initHandCAD().then(()=>{cadReady=true;if(!physicsReady)window.homeStartup?.stage('Starting the physics engine');}),initHomePhysics().then(()=>{physicsReady=true;if(!cadReady)window.homeStartup?.stage('Starting the modeling engine');})]);window.homeStartup?.stage('Drawing the house');ready=true;resetLive();rebuild();restoreDraft();render();focusStage();save();if(state.notice)toast(state.notice);$('#watchTutorial').disabled=false;installTutorial({button:$('#watchTutorial'),showInitially:false,beforeOpen:()=>{walk?.stop();if(run?.result.status==='running'){run.pause();render();}}});
 const resize=()=>{const el=$('#view'),w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();graphicsRevision++;reframeView();};new ResizeObserver(resize).observe($('#view'));resize();focusStage();let orbitTap=null;renderer.domElement.addEventListener('pointerdown',e=>{if(e.isPrimary===false){orbitTap=null;return;}if(inspection.enabled&&e.button===0)orbitTap={x:e.clientX,y:e.clientY,id:e.pointerId,moved:false};});renderer.domElement.addEventListener('pointermove',e=>{if(orbitTap&&Math.hypot(e.clientX-orbitTap.x,e.clientY-orbitTap.y)>5)orbitTap.moved=true;});renderer.domElement.addEventListener('pointerup',e=>{const tap=orbitTap;orbitTap=null;if(inspection.enabled&&tap?.id===e.pointerId&&!tap.moved&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<5)onSceneTap(e);});renderer.domElement.addEventListener('pointercancel',()=>orbitTap=null);renderer.domElement.addEventListener('pointermove',previewPlacement);renderer.domElement.addEventListener('pointerleave',()=>{if(placementGhost){placementGhost.visible=false;graphicsRevision++;}});
 $('#myPlan').onclick=showPlan;$('#taskBrief').onclick=()=>showTaskBrief(state.stage==='intro'?state.introIndex:state.stage==='explore'?state.designPlan.task:undefined);$('#back').onclick=navigateBack;$('#next').onclick=navigateNext;$('#homeView').onclick=()=>{if(state.stage==='tool'){focusEditor();render();}else focusHome();};$('#cityView').onclick=()=>{measuring=false;clearMeasurement();render();focusCity();};$('#topView').onclick=()=>{top=!top;if(inspection?.enabled)useInspection(cameraMode==='job'?[home.objects[task().id].position.toArray()]:robotCameraPoints(),{overhead:top});else reframeView();};$('#tcpGuide').onclick=()=>{tcpGuideEnabled=!tcpGuideEnabled;updateViewButtons();graphicsRevision++;};$('#robotView').onclick=focusRobot;$('#jobView').onclick=()=>focusJob();$('#saveFile').onclick=saveFile;$('#newProject').onclick=newProject;$('#openFile').onclick=()=>{if(run&&['running','paused'].includes(run.result.status)){toast('Stop the test before opening another project.');return;}$('#fileInput').click();};$('#fileInput').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{if(f.size>20000000)throw Error('Choose a project file smaller than 20 MB.');const loaded=normalizeProject(JSON.parse(await f.text()));openProject(loaded);}catch(error){toast(error instanceof SyntaxError?'This is not a valid project file. Your current work is unchanged.':`${error.message||'This file could not be opened.'} Your current work is unchanged.`);}};
 $$('.file-actions button').forEach(button=>button.disabled=false);window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});document.addEventListener('visibilitychange',()=>{if(document.hidden){save();if(run?.result.status==='running'){run.pause();render();}}});renderer.render(scene,camera);window.homeStartup?.ready();requestAnimationFrame(frame);
 }catch(error){window.homeStartup?.fail(error);console.error(error);}
}
function frame(time){if(teachingFall&&state.stage==='program'){if(time-teachingFall.started>=(teachingFall.frames.length-1)/120*1000){teachingFall=null;if($('#sceneMessage').textContent==='Released · falling and settling…')$('#sceneMessage').textContent='';render();}else refreshTeachingPreview();updateNavigation();}const elapsed=Math.max(0,(time-lastTime)/1000),dt=Math.min(.25,elapsed);lastTime=time;if(run&&run.result.status==='running'){run.step(dt);if(playbackOriginal&&run.segmentIndex!==replaySegment){replaySegment=run.segmentIndex;state.activeTask=taskIndex(run.taskId);state.design=clone(run.design);livePose=clone(run.pose);syncObjects();rebuild();focusRobot();render();}updateWater(run.result.water);livePose=run.pose;robot.update(livePose.angles,livePose.base);syncGripper();ensureRobotVisible();const object=home.objects[task().id];object.position.fromArray(run.objectPose.position);object.quaternion.fromArray(run.objectPose.quaternion);finishRun();if(time-lastUi>200||run.result.status!=='running'){lastUi=time;const key=run.result.status+(playbackOriginal?`-${run.segmentIndex}-${run.transitioning}`:'');if(key!==lastRunUiKey){lastRunUiKey=key;renderTest($('#panel'));updateNavigation();}else{const bar=$('.run-progress span');if(bar)bar.style.width=run.result.progress+'%';$('#runMessage').textContent=run.result.message;$('#moveProgress').textContent=run.result.settling?'Checking the placement':`Move ${Math.min(run.result.moveIndex+1,run.result.moveCount)} of ${run.result.moveCount}`;const contact=$('.check');if(contact){contact.textContent=`${run.result.engaged?'✓':'○'} Tool made contact`;contact.classList.toggle('done',!!run.result.engaged);}const release=$('#releaseCheck');if(release){const clear=run.result.released&&run.result.engaged;release.textContent=`${clear?'✓':'○'} Object released · tool clear`;release.classList.toggle('done',!!clear);}}}}if(tcpGuide){const visible=tcpGuideEnabled&&['program','test','complete'].includes(state.stage)&&robot?.group.visible&&isGripper(state.design);tcpGuide.group.visible=visible;$('#tcpReadout').hidden=!visible;if(visible){const p=tcpGuide.update(forwardKinematics(state.design,livePose.angles,livePose.base).handPose,run?.result.gripperCenter??teachingState?.gripperCenter??0);$('#tcpReadout').textContent=p.surface?`TCP projection · ${Math.round(p.height)} cm above ${p.surface}`:'TCP projection · outside the floor';}}explorationDoor?.step(elapsed);if(inspection?.enabled){const points=robotCameraPoints();inspection.follow(livePose.base,points);walk.refreshMap();home.updateCameraCutaway(true,camera,[orbit.target.toArray(),...points,forwardKinematics(state.design,livePose.angles,livePose.base).handPose.position]);}if(walk?.enabled)walk.step(elapsed);else orbit.update();if(graphicsFallback)renderer.setInteractive(performance.now()<interactionUntil);const drawKey=graphicsFallback?JSON.stringify([camera.position.toArray(),camera.quaternion.toArray(),renderer.interactive,graphicsRevision,livePose,run?.result.elapsed]):'';if(document.body.dataset.drawing!=='true'&&(!graphicsFallback||renderer.needsRedraw||(time-lastDraw>= (performance.now()<interactionUntil?16:100)&&drawKey!==lastDrawKey))){lastDraw=time;lastDrawKey=drawKey;updateMarkers();renderer.render(isDesignPlanning()?designScene:state.stage==='tool'&&!toolOnRobot?editorScene:scene,camera);}requestAnimationFrame(frame);}
init();
