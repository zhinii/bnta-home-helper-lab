import * as THREE from '../vendor/three.module.js';
import {OrbitControls} from '../vendor/OrbitControls.js';
import {TransformControls} from '../vendor/TransformControls.js';
import {SCENARIOS,createEnvironment,createObjectVisual} from './environments.js';
import {initHandCAD,buildHand,makePart,normalizeParts,binarySTL,buildLinkSTL} from './hand-cad.js';
import {DEFAULT_DESIGN,normalizeDesign,createRobot,forwardKinematics,getBaseFootprint} from './robot.js';
import {ProgramRunner,validateProgram,formatProgramError,baseMotionFitsBounds} from './program.js';
import {initPhysics,TaskSimulation,translatePhysicsMessage} from './simulation.js';
import {EN,ZH} from './i18n.js';
import {FLOW_STEPS,stepIndex,stepGate,normalizeFlow} from './student-flow.js';
import {renderArmPanel,renderHandPanel,updateToolStatus} from './student-design.js';
import {renderProgramPanel,renderProgramDock,renderTestPanel,updateStudentProgramUI} from './student-program.js';
import {compactStarter,mobileStarter,isUntouchedStarter,refreshStarter} from './starter-design.js';
import {evaluatePlacement,getPlacementSurfaces} from './placement.js';
import {batchStaticScene} from './batch-scene.js';
import {createProject,normalizeProject,projectFingerprint,createAttempt,ProjectStore,sceneRevision} from './project-store.js';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)], copy=o=>JSON.parse(JSON.stringify(o));
const uid=()=>crypto.randomUUID(), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let state=createProject();
let store,saveState='fresh',recoveryBlocked=false,recoveryNotice='',runFingerprint=null,resultStale=false,handPending=false,handKey='',requestedHandKey='',cadWorker,cadTimer,cadSequence=0,practiceStep=-1,attemptRecorded=false;
let stage='room',selectedJoint='j2',selectedPart=null,history=[],future=[],ready=false,placeMode=false,ghostVisible=true;
let scene,camera,renderer,orbit,gizmo,env,robot,object,simulation,runner,handData,handGroup,handSolid,ghost,proxy,editorGrid,livePose,speed=1,simActive=false,settleTime=0,lastTime=0,accumulator=0,events=[],lastMetrics=null,historyTimer,lastUi=0,dragBaseline;
const mat=new THREE.MeshStandardMaterial({color:0xf4ae4d,roughness:.43,metalness:.06,flatShading:true});
const T=k=>(state.lang==='zh'?ZH[k]:EN[k])||EN[k]||k;
try {
 store=new ProjectStore(()=>localStorage,{key:'bnta-robot-studio-v2'});
 const loaded=store.load();
 if(loaded.project)state=loaded.project;
 saveState=loaded.status; recoveryBlocked=loaded.status==='recovery-needed'; recoveryNotice=loaded.notice||'';
} catch {saveState='storage-error'}
state.flow=normalizeFlow(state.flow,state);refreshStarter(state);stage=state.flow.step;
selectedPart=state.parts[0]?.id||null;
let previewScenario=state.scenario,previewChosen=state.flow.roomChosen,previewEnv=null,placementGuides=null,placementMessage='',cameraMode='3d';
function renderSaveStatus(){
 $('#saveStatus').textContent=T(recoveryBlocked?'recoveryNeeded':['storage-error','save-error'].includes(saveState)?'saveFailed':saveState==='fresh'?'newDraft':'saved');
 const banner=$('#saveBanner');if(!banner)return;
 const needs=recoveryBlocked||['storage-error','save-error'].includes(saveState)||recoveryNotice;
 banner.hidden=!needs;banner.classList.toggle('hidden',!needs);
 banner.textContent=recoveryBlocked?T('recoveryBanner'):['storage-error','save-error'].includes(saveState)?T('saveFailureBanner'):recoveryNotice?T('migrationNotice'):'';
}
function invalidateResult(){
 if(runFingerprint&&projectFingerprint(state)!==runFingerprint){
 resultStale=true;simActive=false;runner=null;simulation?.dispose();simulation=null;lastMetrics=null;events=[];runFingerprint=null;
 }
}
function persist(){invalidateResult();if(!recoveryBlocked){const saved=store?.save(state);saveState=saved?.status||'storage-error'}renderSaveStatus();if(ready)updateHUD()}
function cleanProject(raw){return normalizeProject(raw)}
function snapshot(){history.push(JSON.stringify(state));if(history.length>60)history.shift();future=[];updateHistoryButtons()}
function updateHistoryButtons(){$('#undo').disabled=!history.length;$('#redo').disabled=!future.length}
function isTestLocked(){return simActive||runner?.state.status==='paused'||!!(simulation&&runner?.state.status==='complete'&&settleTime>0)}
function canEdit(){if(!ready)return false;if(isTestLocked()){toast(T('editDuringRun'));return false}return true}
function change(fn,{structural=false,geometry=false,environment=false,render=true}={}){if(!canEdit()){renderAll();return}snapshot();fn();persist();if(environment)loadEnvironment();else if(structural||geometry)rebuildRobot();else if(ready){robot.update(livePose.angles,livePose.base)}if(render)renderAll();if(structural&&(state.poses.length||state.program.length))toast(T('jointChanged'))}
function toast(message){$('#toast').textContent=message;$('#toast').classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').classList.remove('show'),4200)}
function download(data,name,type='application/octet-stream'){const u=URL.createObjectURL(new Blob([data],{type}));const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),30000)}
function filename(){return(state.name||'robot-design').replace(/[^a-zA-Z0-9\u4e00-\u9fff_-]+/g,'-').slice(0,60)}
function save(){download(JSON.stringify({...state,savedAt:new Date().toISOString()},null,2),filename()+'.robot.json','application/json');toast(T('downloaded'))}
function meshGeometry(data){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(data.positions,3));g.setIndex(new THREE.BufferAttribute(data.indices,1));g.computeVertexNormals();return g}
function disposeTree(root){const geos=new Set(),mats=new Set();root.traverse(o=>{if(o.geometry)geos.add(o.geometry);if(o.material)for(const m of (Array.isArray(o.material)?o.material:[o.material]))if(m!==mat)mats.add(m)});geos.forEach(g=>g.dispose());mats.forEach(m=>{m.map?.dispose();m.dispose()})}
function clearGroup(group){for(const child of [...group.children]){disposeTree(child);group.remove(child)}}
function translateStatic(){$('#scaleLabel').textContent=T('scaleNote');$('#detailsToggle').textContent=state.lang==='zh'?'任务详情':'Task details';$$('[data-t]').forEach(e=>e.textContent=T(e.dataset.t));$('#language').textContent=state.lang==='en'?'中文':'EN';document.documentElement.lang=state.lang==='zh'?'zh-CN':'en';$('#projectName').value=state.name;$('#projectName').setAttribute('aria-label',T('projectLabel'));$('.dialog-close').setAttribute('aria-label',T('close'));renderSaveStatus();renderReferences()}
const sceneArt={kitchen:'<rect x="10" y="30" width="65" height="23" rx="3" fill="#d6a078"/><rect x="7" y="26" width="72" height="7" rx="2" fill="#f6e9d7"/><rect x="51" y="7" width="24" height="44" rx="3" fill="#d9dfdd"/><path d="M51 24h24" stroke="#a7b8ba"/><rect x="19" y="34" width="19" height="14" rx="2" fill="#5e6c7f"/><path d="M25 27v-7q0-8 7-8" stroke="#95a2ad" stroke-width="3" fill="none"/><circle cx="46" cy="19" r="8" fill="#87b9a2"/>',bedroom:'<path d="M14 25h59v27H14z" fill="#d3b18e"/><rect x="10" y="15" width="10" height="39" rx="3" fill="#c2a9bc"/><rect x="20" y="25" width="53" height="22" rx="4" fill="#bba7d2"/><rect x="20" y="20" width="19" height="12" rx="4" fill="#f8f5ed"/><path d="M44 27v19M49 27v19" stroke="#d1c4e3" stroke-width="2"/><rect x="75" y="30" width="14" height="22" rx="2" fill="#dab994"/><path d="M81 29v-9" stroke="#9a8794"/><path d="M73 20h16l-4-9h-8z" fill="#e9d897"/>',classroom:'<rect x="9" y="7" width="56" height="26" rx="2" fill="#65969b"/><path d="M18 15h28m-28 7h38" stroke="#d0e6dc" stroke-width="2"/><rect x="22" y="34" width="48" height="7" rx="2" fill="#d8bd8e"/><path d="M28 41v15m36-15v15" stroke="#9daeb5" stroke-width="3"/><rect x="35" y="29" width="14" height="5" fill="#e8a76b"/><rect x="75" y="36" width="15" height="18" rx="3" fill="#8ab8a8"/>',garden:'<rect x="8" y="36" width="77" height="18" rx="3" fill="#b9926f"/><path d="M10 42h72m-72 6h72" stroke="#977957"/><path d="M25 35V14m25 22V18m22 18V10" stroke="#558e68" stroke-width="3"/><ellipse cx="18" cy="18" rx="9" ry="5" fill="#89b487" transform="rotate(30 18 18)"/><ellipse cx="31" cy="12" rx="9" ry="5" fill="#619a71" transform="rotate(-35 31 12)"/><ellipse cx="43" cy="25" rx="9" ry="5" fill="#6fa279"/><ellipse cx="57" cy="19" rx="9" ry="5" fill="#8cb777"/><ellipse cx="76" cy="11" rx="9" ry="5" fill="#4f8969"/>'};
const shapeSVG={box:'<path d="m4 8 9-5 10 5v12l-10 5-9-5z"/><path d="m4 8 9 5 10-5m-10 5v12" fill="none"/>',cylinder:'<path d="M5 7v14c0 5 18 5 18 0V7"/><ellipse cx="14" cy="7" rx="9" ry="4"/>',wedge:'<path d="m3 22 22-13v13z"/><path d="m3 22 5-5L25 5v4"/>',ring:'<ellipse cx="14" cy="15" rx="11" ry="8"/><ellipse cx="14" cy="14" rx="6" ry="4" fill="white"/>'};
function button(key,id,cls='button secondary full'){return `<button id="${id}" class="${cls}">${T(key)}</button>`}
function slider(id,label,value,min,max,unit='mm'){return `<div class="slider"><div class="slider-head"><label for="${id}Range">${T(label)}</label><span><input id="${id}Number" type="number" aria-label="${esc(T(label))}" min="${min}" max="${max}" step="1" value="${Number(value).toFixed(Number.isInteger(value)?0:1)}"> ${unit}</span></div><input id="${id}Range" type="range" aria-label="${esc(T(label))} slider" min="${min}" max="${max}" step="1" value="${value}"></div>`}
function bindSlider(id,cb,{live=false}={}){const r=$('#'+id+'Range'),n=$('#'+id+'Number');if(!r)return;let saved=false;const apply=(el,commit)=>{const v=Number(el.value);if(!Number.isFinite(v)||v<Number(r.min)||v>Number(r.max))return;if(!live&&!canEdit())return;if(!saved&&!live){snapshot();saved=true}r.value=n.value=v;cb(v);invalidateResult();if(ready)updateHUD();if(commit){saved=false;persist()}};r.oninput=()=>apply(r,false);r.onchange=()=>apply(r,true);n.oninput=()=>apply(n,false);n.onchange=()=>apply(n,true)}
function sceneTitle(){const s=SCENARIOS[state.scenario];return state.lang==='zh'?s.zh:s.title}
function stepTitle(id){return T('step_'+id)}
function heading(id,description){return `<div class="step-intro"><h2 id="wizardTitle" tabindex="-1">${stepTitle(id)}</h2><p>${description}</p></div>`}
function localField(s,key,fallback=''){return (state.lang==='zh'?s[key+'Zh']:s[key])||s[key]||fallback}
function currentScene(){return SCENARIOS[stage==='room'?previewScenario:state.scenario]}
function roomRoute(s){return `<div class="task-route"><button class="route-stop pickup" id="showPickup"><span class="route-number">1</span><span><small>${T('pickup')}</small><strong>${localField(s,'pickupLabel')}</strong></span></button><button class="route-stop dropoff" id="showDropoff"><span class="route-number">2</span><span><small>${T('dropoff')}</small><strong>${localField(s,'dropoffLabel')}</strong></span></button></div>`}
function bindRoomRoute(s){$('#showPickup').onclick=()=>focusPoint(s.source);$('#showDropoff').onclick=()=>focusPoint(s.target)}
function clearRoomPreview(){if(previewEnv){scene.remove(previewEnv.group,previewEnv.objectVisual);disposeTree(previewEnv.group);disposeTree(previewEnv.objectVisual);previewEnv=null}}
function showRoomPreview(){
 if(!ready)return;if(previewEnv?.id===previewScenario)return;clearRoomPreview();
 previewEnv=createEnvironment(previewScenario);batchStaticScene(previewEnv.group);previewEnv.objectVisual.position.fromArray(previewEnv.source);scene.add(previewEnv.group,previewEnv.objectVisual);
}
function renderRoom(){
 const s=SCENARIOS[previewScenario];
 $('#sidebar').innerHTML=heading('room',T('browseRooms'))+`<div class="scene-cards room-choices">${Object.values(SCENARIOS).map(s=>`<button class="scene-card choice-card ${previewChosen&&previewScenario===s.id?'active':''}" data-room="${s.id}" aria-pressed="${previewChosen&&previewScenario===s.id}"><div class="scene-art"><svg viewBox="0 0 96 62" aria-hidden="true">${sceneArt[s.id]}</svg></div><strong>${state.lang==='zh'?s.zh:s.title}</strong></button>`).join('')}</div><p class="room-mission">${localField(s,'missionBrief')}</p>${roomRoute(s)}`;
 $$('[data-room]').forEach(button=>button.onclick=()=>{if(!canEdit())return;previewScenario=button.dataset.room;previewChosen=true;showRoomPreview();renderAll();cameraHome()});
 bindRoomRoute(s);
}
function confirmRoom(){
 if(!previewChosen)return;
 if(previewScenario!==state.scenario){change(()=>{state.scenario=previewScenario;state.sceneRevision=sceneRevision(state.scenario);delete state.migrationNotice;recoveryNotice='';const start=SCENARIOS[state.scenario].baseStart;state.base={...state.base,x:start[0],y:0,z:start[2],yaw:0,supportId:'floor'};state.flow={step:'room',furthest:1,roomChosen:true,taskSeen:false,baseChosen:false,basePlaced:false}},{environment:true,render:false})}
 else state.flow.roomChosen=true;
 setStage('task');
}
function renderTask(){
 const s=SCENARIOS[state.scenario];$('#sidebar').innerHTML=heading('task',localField(s,'missionBrief'))+roomRoute(s)+`<div class="tip">${T('taskStaticHint')}</div>`;bindRoomRoute(s);
}
function compactJoints(){return compactStarter()}
function untouchedStarter(){return isUntouchedStarter(state)}
function selectRobot(mobile){
 if(!canEdit())return;if(state.flow.baseChosen&&state.base.mobile===mobile)return;
 change(()=>{const pristine=untouchedStarter();const start=SCENARIOS[state.scenario].baseStart;state.base={x:mobile?start[0]:state.scenario==='kitchen'?0:start[0],y:!mobile&&state.scenario==='kitchen'?75:0,z:mobile?start[2]:state.scenario==='kitchen'?10:start[2],yaw:0,mobile,profile:mobile?'standard':'compact',supportId:!mobile&&state.scenario==='kitchen'?'dining-table':'floor'};if(pristine)state.joints=copy(mobile?mobileStarter():compactJoints());state.flow.baseChosen=true;state.flow.basePlaced=false;placementMessage='';},{structural:true,render:false});
 placeMode=true;renderAll();cameraHome();
}
function placementLabel(){const surface=getPlacementSurfaces(SCENARIOS[state.scenario],state.base).find(s=>s.id===state.base.supportId);return surface?localField(surface,'label'):T('floorPlace')}
function renderBase(){
 const s=SCENARIOS[state.scenario],chosen=state.flow.baseChosen;
 const art=wheel=>`<svg class="base-choice-art" viewBox="0 0 160 80" aria-hidden="true"><rect x="${wheel?40:55}" y="28" width="${wheel?80:50}" height="26" rx="8" fill="#e8e1fb" stroke="#6a50c7" stroke-width="3"/><path d="M80 30V10" stroke="#6a50c7" stroke-width="9" stroke-linecap="round"/>${wheel?'<circle cx="46" cy="57" r="11" fill="#47566c"/><circle cx="114" cy="57" r="11" fill="#47566c"/><path d="M39 52l13 10m55-10 13 10" stroke="white" stroke-width="3"/>':'<path d="M48 58h64" stroke="#47566c" stroke-width="6" stroke-linecap="round"/>'}</svg>`;
 $('#sidebar').innerHTML=heading('base',T(chosen?'placeRobotQuestion':'baseQuestion'))+`<div class="base-choices ${chosen?'has-choice':''}">${[false,true].map(wheel=>`<button class="choice-card base-choice ${chosen&&state.base.mobile===wheel?'selected':''}" data-base-choice="${wheel?'mobile':'fixed'}" aria-pressed="${chosen&&state.base.mobile===wheel}">${art(wheel)}<strong>${T(wheel?'omniChoice':'compactChoice')}</strong>${chosen?'':`<span>${T(wheel?'omniDescription':'compactDescription')}</span>`}</button>`).join('')}</div>${chosen?`<div class="placement-instructions"><strong>${T(state.base.mobile?'clickFloor':s.id==='kitchen'?'clickTableOrFloor':'clickFloor')}</strong><p id="placementStatus" role="status" class="${placementMessage?'stage-error':state.flow.basePlaced?'placed-status':''}">${placementMessage||(state.flow.basePlaced?T('placedOn').replace('{surface}',placementLabel()):T('placementRequired'))}</p></div><div class="placement-actions"><button id="placeTopView" class="button secondary">${T('placeTopView')}</button><button id="precisePlacement" class="button secondary">${T('precisePlacement')}</button></div>`:`<p class="mobility-hint">${localField(s,'mobilityHint')}</p>`}`;
 $$('[data-base-choice]').forEach(e=>e.onclick=()=>selectRobot(e.dataset.baseChoice==='mobile'));
 if(chosen){$('#placeTopView').onclick=()=>cameraHome('top');$('#precisePlacement').onclick=openPlacementOptions}
}
function openPlacementOptions(){
 const surfaces=getPlacementSurfaces(SCENARIOS[state.scenario],state.base);
 openDialog(`<h2>${T('precisePlacement')}</h2><label class="field">${T('surfacePlace')}<select id="placeSurface">${surfaces.map(s=>`<option value="${s.id}" ${s.id===state.base.supportId?'selected':''}>${localField(s,'label')}</option>`).join('')}</select></label><div class="axis-grid"><label>X<input id="baseX" type="number" value="${state.base.x}"></label><label>Z<input id="baseZ" type="number" value="${state.base.z}"></label></div><p id="placementOptionMessage" class="stage-error" role="status"></p><button id="applyPlacement" class="button primary">${T('applyPlacement')}</button>`);
 $('#applyPlacement').onclick=()=>{const x=$('#baseX').value.trim(),z=$('#baseZ').value.trim();if(!x||!z||!Number.isFinite(Number(x))||!Number.isFinite(Number(z))){$('#placementOptionMessage').textContent=T('placementCoordinates');return}if(tryPlacement($('#placeSurface').value,Number(x),Number(z)))$('#dialog').close();else $('#placementOptionMessage').textContent=placementMessage};
}
function showPlacementError(key){placementMessage=T(key);const status=$('#placementStatus');if(status){status.textContent=placementMessage;status.className='stage-error'}}
function tryPlacement(surfaceId,x,z){
 if(!canEdit()||!Number.isFinite(x)||!Number.isFinite(z))return;
 const result=evaluatePlacement({base:state.base,design:state,scenario:SCENARIOS[state.scenario],colliders:env.colliders,surfaceId,x,z});
 if(!result.valid){showPlacementError(result.reasonKey);return false}
 change(()=>{state.base=result.base;state.flow.basePlaced=true;placementMessage='';},{structural:true,render:false});placeMode=true;renderAll();return true;
}
function updatePlacementGuides(){
 if(!ready)return;if(placementGuides){scene.remove(placementGuides);disposeTree(placementGuides);placementGuides=null}
 $('#canvasHost').classList.toggle('placing-robot',stage==='base'&&state.flow.baseChosen);
 if(stage!=='base'||!state.flow.baseChosen)return;
 placementGuides=new THREE.Group();
 for(const s of getPlacementSurfaces(SCENARIOS[state.scenario],state.base)){const b=s.bounds,points=[[b.minX,s.y+.6,b.minZ],[b.maxX,s.y+.6,b.minZ],[b.maxX,s.y+.6,b.maxZ],[b.minX,s.y+.6,b.maxZ]].map(p=>new THREE.Vector3(...p));const line=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:0x7763ca,transparent:true,opacity:.8}));placementGuides.add(line)}scene.add(placementGuides);
}
function bindPlacementPointer(){
 let down=null;renderer.domElement.addEventListener('pointerdown',e=>{down={x:e.clientX,y:e.clientY}});
 renderer.domElement.addEventListener('pointerup',e=>{
  if(!down||Math.hypot(e.clientX-down.x,e.clientY-down.y)>6)return;down=null;
  if(stage!=='base'||!state.flow.baseChosen||!canEdit())return;
  const rect=renderer.domElement.getBoundingClientRect(),ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1),camera);
  // Intersect visible support planes, highest/nearest first. A blocked tabletop
  // click is rejected rather than falling through to a hidden floor point.
  const hits=[];for(const s of SCENARIOS[state.scenario].placementSurfaces){const p=new THREE.Vector3();if(ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),-s.y),p)&&p.x>=s.bounds.minX&&p.x<=s.bounds.maxX&&p.z>=s.bounds.minZ&&p.z<=s.bounds.maxZ)hits.push({surface:s,point:p,distance:ray.ray.origin.distanceTo(p)})}
  hits.sort((a,b)=>a.distance-b.distance);const hit=hits[0];if(!hit){showPlacementError('placementSurface');return}
  tryPlacement(hit.surface.id,Math.round(hit.point.x),Math.round(hit.point.z));
 });
}
function renderArm(){renderArmPanel(uiContext);const edit=document.createElement('button');edit.className='button secondary';edit.id='changeRobotPosition';edit.textContent=T('changeRobotPosition');edit.onclick=()=>setStage('base');($('#sidebar .design-actions')||$('#sidebar')).append(edit)}
function renderHand(){renderHandPanel(uiContext)}
function programValidation(){return validateProgram(state.program,{...state,floorBounds:SCENARIOS[state.scenario].floorBounds})}
function validationMessage(v){return v.errorDetails?.length?formatProgramError(v.errorDetails[0],state.lang):v.errors?.[0]||T('programInvalid')}
function renderProgram(){renderProgramPanel(uiContext)}
function renderDock(){if(stage==='program')renderProgramDock(uiContext);else $('#programDock').innerHTML=''}
function renderInspector(){
 $('#inspector').hidden=true;$('#inspector').classList.add('hidden');
 if(stage==='hand')updateToolStatus(uiContext);
 updateNavigation();
}
function stalePositions(blocks,depth=0){
 const layout=state.joints.map(j=>j.id);
 return depth>8||(Array.isArray(blocks)&&blocks.some(b=>b&&((b.type==='pose'&&(!Array.isArray(b.jointIds)||b.jointIds.length!==layout.length||b.jointIds.some((id,i)=>id!==layout[i])))||(b.type==='repeat'&&stalePositions(b.steps,depth+1)))));
}
function gateFor(next){
 const gate=stepGate(next,state,{handValid:handKey===JSON.stringify(state.parts)&&!!handData?.valid,handPending,programValid:programValidation().valid});
 return gate.allowed&&next==='test'&&stalePositions(state.program)?{allowed:false,reasonKey:'recapturePositions'}:gate;
}
function updateNavigation(){
 if(!$('#stepCounter'))return;
 const i=stepIndex(stage),locked=isTestLocked();
 $('#stepCounter').textContent=T('stepCount').replace('{n}',i+1).replace('{total}',FLOW_STEPS.length);
 $('#workflowLabel').textContent=stepTitle(stage);
 $('#stepProgress').setAttribute('aria-valuenow',String(i+1));$('#stepProgress').setAttribute('aria-valuemax',String(FLOW_STEPS.length));$('#stepProgress').setAttribute('aria-valuetext',stepTitle(stage));$('#stepProgressFill').style.width=((i+1)/FLOW_STEPS.length*100)+'%';
 $('#stepBack').hidden=i===0;$('#stepBack').disabled=locked;$('#stepBack').textContent=T('back');
 const next=FLOW_STEPS[i+1],showNext=stage!=='test';
 $('#stepNext').hidden=!showNext;$('#stepNavigation').hidden=false;
 const gate=stage==='room'?{allowed:previewChosen,reasonKey:'chooseRoom'}:stage==='task'&&state.flow.roomChosen?{allowed:true,reasonKey:''}:next?gateFor(next):{allowed:false,reasonKey:''};
 $('#stepNext').textContent=T(({room:'useRoom',base:'nextArm',task:'nextBase',arm:'nextTool',hand:'nextMoves',program:'nextTest'})[stage]||'continue');
 $('#stepNext').disabled=!ready||locked||!gate.allowed;
 $('#stepReason').textContent=showNext&&!gate.allowed?T('gate_'+gate.reasonKey):'';
 $('#visitedSteps').hidden=state.flow.furthest<1;
 // Rebuild the small review list only when stage, language or allowed range changes.
 const key=[stage,state.flow.furthest,state.lang].join('|');
 if($('#visitedStepList').dataset.key!==key){$('#visitedStepList').dataset.key=key;$('#visitedStepList').innerHTML=FLOW_STEPS.slice(0,state.flow.furthest+1).map((s,n)=>`<button data-review-step="${s}" ${s===stage?'aria-current="step"':''}>${n+1}. ${stepTitle(s)}</button>`).join('');$$('[data-review-step]').forEach(e=>e.onclick=()=>{setStage(e.dataset.reviewStep);$('#visitedSteps').removeAttribute('open')})}
}
function renderAll(){
 translateStatic();document.body.dataset.stage=stage;
 ({room:renderRoom,task:renderTask,base:renderBase,arm:renderArm,hand:renderHand,program:renderProgram,test:()=>renderTestPanel(uiContext)})[stage]();
 renderDock();$('#programDock').classList.toggle('hidden',stage!=='program');
 $('#transformTools').classList.toggle('hidden',stage!=='hand'||!selectedPart);
 $('#toggleGhost').classList.toggle('hidden',stage!=='hand');
 $('#sceneTitle').textContent=stage==='room'?(state.lang==='zh'?currentScene().zh:currentScene().title):stage==='hand'?T('hand'):sceneTitle();
 $('#sceneEyebrow').textContent=stage==='hand'?T('fixedToolLabel'):T('workspaceLabel');
 $('#viewHint').textContent=stage==='hand'?T('shapeHint'):stage==='base'&&state.flow.baseChosen?T('placementCanvasHint'):T('sceneHint');
 $('#footerTip').textContent=stage==='hand'?T('mountNote'):T('scaleNote');
 renderInspector();updateMetrics();updateHistoryButtons();updateHUD();updateSceneVisibility();updatePlacementGuides();if(ready){updateSceneMarkers();renderer.render(scene,camera)}
}
function updateSceneVisibility(){
 if(!ready||!env)return;
 env.group.visible=!['room','hand'].includes(stage);object.visible=!['room','hand'].includes(stage);robot.group.visible=state.flow.baseChosen&&!['room','task','hand'].includes(stage);
 if(stage==='room')showRoomPreview();else clearRoomPreview();
 handGroup.visible=stage==='hand';editorGrid.visible=stage==='hand';if(ghost)ghost.visible=stage==='hand'&&ghostVisible;
 if(stage!=='hand')gizmo.detach();
 $('#sceneMarkers').hidden=stage==='hand';
}
function setStage(next,{force=false}={}){
 if(!ready)return;if(next==='mission')next='room';if(!FLOW_STEPS.includes(next))return;
 if(isTestLocked()&&next!==stage){toast(T('editDuringRun'));return}
 if(!force){const gate=gateFor(next);if(!gate.allowed){toast(T('gate_'+gate.reasonKey));return}}
 const previous=stage;if(next==='room'&&previous!=='room'){previewScenario=state.scenario;previewChosen=state.flow.roomChosen}stage=next;state.flow.step=next;state.flow.furthest=Math.max(state.flow.furthest,stepIndex(next));placeMode=false;
 if(stage==='test'&&runner&&simulation){livePose=runner.pose;robot.update(livePose.angles,livePose.base)}
 if(['base','arm'].includes(stage)&&robot){livePose={angles:state.joints.map(j=>j.angle),base:{...state.base}};robot.update(livePose.angles,livePose.base)}
 if(stage==='hand')rebuildHandEditor();robot?.selectJoint(stage==='arm'?selectedJoint:null);
 persist();renderAll();cameraHome();
 if(previous!==next){$('#sidebar').scrollTop=0;$('.main-view').scrollTop=0;$('#wizardTitle')?.focus({preventScroll:true});if(matchMedia('(max-width:760px)').matches)$('#sidebar').scrollIntoView({block:'start',behavior:'instant'})}
}
function advanceStep(){
 if(!canEdit())return;
 if(stage==='room'){confirmRoom();return}
 if(stage==='task'){state.flow.taskSeen=true;persist()}
 const next=FLOW_STEPS[stepIndex(stage)+1];if(next)setStage(next);
}
function focusPoint(position){if(!ready)return;const target=new THREE.Vector3(...position);orbit.target.copy(target);camera.position.copy(target).add(new THREE.Vector3(160,150,190));orbit.update()}
function updateSceneMarkers(){
 const el=$('#sceneMarkers');if(!el||el.hidden||!ready)return;
 const sc=currentScene(),w=$('#canvasHost').clientWidth,h=$('#canvasHost').clientHeight;
 if(!el.children.length)el.innerHTML=`<div class="mission-marker pickup-marker"><b>1</b><span></span></div><div class="mission-marker dropoff-marker"><b>2</b><span></span></div>`;
 [sc.source,sc.target].forEach((pos,i)=>{const point=new THREE.Vector3(pos[0],pos[1]+15,pos[2]).project(camera),label=el.children[i];label.querySelector('span').textContent=T(i?'dropoff':'pickup');label.style.left=Math.max(55,Math.min(w-55,(point.x*.5+.5)*w))+'px';label.style.top=Math.max(36,Math.min(h-55,(-point.y*.5+.5)*h))+'px';label.hidden=point.z>1||point.z< -1});
}

function updateMetrics(){$('#jointCount').textContent=state.joints.length;$('#reachValue').textContent=Math.round(state.joints.reduce((sum,j)=>sum+j.length,0));$('#partCount').textContent=state.parts.length}
function rebuildHandEditor(){if(!ready)return;gizmo.detach();clearGroup(handGroup);const mesh=new THREE.Mesh(meshGeometry(handData),mat);mesh.castShadow=mesh.receiveShadow=true;handGroup.add(mesh);handSolid=mesh;const p=state.parts.find(x=>x.id===selectedPart);if(p){proxy=new THREE.Mesh(new THREE.BoxGeometry(...p.size),new THREE.MeshBasicMaterial({color:p.operation==='cut'?0xd96e7c:0x735bd7,wireframe:true,transparent:true,opacity:.55,depthTest:false}));proxy.position.fromArray(p.position);proxy.rotation.order='ZYX';proxy.rotation.set(...p.rotation.map(v=>v*Math.PI/180));handGroup.add(proxy);if(stage==='hand'){gizmo.attach(proxy);gizmo.setSpace('local')}}else proxy=null;
if(ghost){scene.remove(ghost);disposeTree(ghost)}ghost=createObjectVisual(state.scenario);ghost.position.set(0,SCENARIOS[state.scenario].objectDimensions[1]/2+7,-55);ghost.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.transparent=true;o.material.opacity=.23;o.material.depthWrite=false;o.castShadow=false}});scene.add(ghost);ghost.visible=stage==='hand'&&ghostVisible}
function scheduleHandBuild(){
 const key=JSON.stringify(state.parts);if(key===handKey){if(requestedHandKey){++cadSequence;clearTimeout(cadTimer);requestedHandKey=''}handPending=false;return}if(key===requestedHandKey){handPending=true;return}
 requestedHandKey=key;handPending=true;const id=++cadSequence;clearTimeout(cadTimer);
 cadTimer=setTimeout(()=>{try{cadWorker.postMessage({id,key,parts:copy(state.parts)})}catch{handPending=true;toast(T('geometryFail'))}},140);
}
function initCadWorker(){
 cadWorker=new Worker(new URL('./cad-worker.js',import.meta.url),{type:'module'});
 cadWorker.onmessage=({data})=>{
 if(data.id!==cadSequence||data.key!==JSON.stringify(state.parts))return;
 if(data.error){requestedHandKey='';handPending=true;toast(T('geometryFail'));updateHUD();return}
 handData=data.mesh;handKey=data.key;requestedHandKey='';handPending=false;rebuildRobot();updateHUD();
 };
 cadWorker.onerror=()=>{requestedHandKey='';handPending=true;toast(T('geometryFail'));updateHUD()};
}
function rebuildRobot(){if(!ready)return;try{
 scheduleHandBuild();
 if(robot){scene.remove(robot.group);robot.dispose()}
 robot=createRobot(state,handData);scene.add(robot.group);
 livePose={angles:state.joints.map(j=>j.angle),base:{...state.base}};robot.update(livePose.angles,livePose.base);robot.group.visible=stage!=='hand';
 if(stage==='arm')robot.selectJoint(selectedJoint);if(stage==='hand')rebuildHandEditor();
 runner=null;simulation?.dispose();simulation=null;lastMetrics=null;
 if(object&&env){object.position.fromArray(env.source);object.quaternion.identity()}
 updateMetrics();renderInspector();renderReferences();updateSceneVisibility();
 }catch(e){console.error(e);toast(T('geometryFail'))}}
function loadEnvironment(){if(!ready)return;clearRoomPreview();if(stage==='room'){previewScenario=state.scenario;previewChosen=state.flow.roomChosen}simActive=false;runner=null;simulation?.dispose();simulation=null;lastMetrics=null;events=[];if(env){scene.remove(env.group);disposeTree(env.group)}if(object){scene.remove(object);disposeTree(object)}env=createEnvironment(state.scenario);batchStaticScene(env.group);scene.add(env.group);object=env.objectVisual;object.position.fromArray(env.source);scene.add(object);rebuildRobot();env.group.visible=stage!=='hand';object.visible=stage!=='hand';if(stage==='hand')rebuildHandEditor();else if(ghost)ghost.visible=false;updateSceneVisibility();cameraHome()}
function cameraHome(mode='3d'){
 if(!camera)return;cameraMode=mode;const editing=stage==='hand',bounds=currentScene().floorBounds;
 const span=Math.max(bounds.maxX-bounds.minX,bounds.maxZ-bounds.minZ),factor=Math.max(.9,span/480)*Math.max(1,1.15/camera.aspect);
 const focus=['program','test'].includes(stage),sc=currentScene(),tx=focus?(sc.source[0]+sc.target[0]+state.base.x)/3:0,tz=focus?(sc.source[2]+sc.target[2]+state.base.z)/3:0;orbit.target.set(tx,editing?12:focus?Math.max(35,(sc.sourceSurfaceY+sc.targetSurfaceY)/2):65,editing?-40:tz);camera.up.set(0,1,0);
 if(mode==='top')camera.position.set(0,editing?240:850*factor,editing?-39:1);
 else if(mode==='side')camera.position.set(editing?230:850*factor,editing?55:155,editing?-40:0);
 else if(focus){const separation=Math.hypot(sc.source[0]-sc.target[0],sc.source[2]-sc.target[2]);const f=Math.max(1,separation/270,.95/camera.aspect);camera.position.copy(orbit.target).add(new THREE.Vector3(330,280,380).multiplyScalar(f))}else camera.position.set(editing?150:620*factor,editing?155:65+455*factor,editing?190:690*factor);
 orbit.minDistance=editing?40:100;orbit.maxDistance=editing?500:1800;orbit.update();if(ready){updateSceneMarkers();renderer.render(scene,camera)}
}
function resetTask(silent=false){simActive=false;settleTime=0;runner=null;simulation?.dispose();simulation=null;lastMetrics=null;events=[];runFingerprint=null;resultStale=false;livePose={angles:state.joints.map(j=>j.angle),base:{...state.base}};robot?.update(livePose.angles,livePose.base);if(object){object.position.fromArray(env.source);object.quaternion.identity()}if(stage==='program')renderDock();if(stage==='test')renderTestPanel(uiContext);updateHUD();if(!silent)toast(T('resetDone'))}
function initTask(){
accumulator=0;settleTime=0;events=[];lastMetrics=null;resultStale=false;attemptRecorded=false;runFingerprint=projectFingerprint(state);
simulation?.dispose();simulation=new TaskSimulation({scenario:SCENARIOS[state.scenario],colliders:env.colliders,handMesh:handData,onEvent:e=>{events.push(e);events=events.slice(-12);if(e.type==='success')toast(T('success'));updateHUD()}});
livePose={angles:state.joints.map(j=>j.angle),base:{...state.base}};robot.update(livePose.angles,livePose.base);
simulation.setHandPose(robot.getHandPose(),true);simulation.setRobotBodies(robot.getBodies(),true);
runner=new ProgramRunner({design:state,floorBounds:SCENARIOS[state.scenario].floorBounds,program:state.program,onPose:p=>{livePose=p;robot.update(p.angles,p.base)},onEvent:e=>{if(e.type==='error'){toast(e.errorDetails?.length?formatProgramError(e.errorDetails[0],state.lang):e.message);simActive=false}if(e.type==='complete')settleTime=2;if(e.type==='pause')simActive=false;updateHUD()}})
}
function startProgram(single=false){
if(!ready)return;
const gate=gateFor('test');if(!gate.allowed){toast(gate.reasonKey==='fixProgram'?validationMessage(programValidation()):T('gate_'+gate.reasonKey));updateHUD();return}
// A pause during the settling phase resumes the physical test, rather than restarting it.
if(runner?.state.status==='complete'&&simulation&&settleTime>0){simActive=true;updateHUD();return}
try{if(!runner||runner.state.status==='complete'||runner.state.status==='error'){resetTask(true);initTask()}
accumulator=0;simActive=single?runner.step():runner.play();updateHUD()
}catch(error){simActive=false;runner=null;simulation?.dispose();simulation=null;toast(error.message||T('programInvalid'));updateHUD();console.error(error)}
}
function updateHUD(){
 const current=runFingerprint===projectFingerprint(state),metrics=current?(lastMetrics||simulation?.metrics):null;
 const running=simActive,paused=runner?.state.status==='paused';
 $('#viewMode').textContent=stage==='test'?(running?T('running'):T('step_test')):stage==='hand'?T('fixedToolLabel'):T('workspaceLabel');
 // One short scene status; task instructions live in the current step panel.
 $('#missionHud').hidden=true;
 if(stage==='test')$('#missionHud').innerHTML=`<strong>${resultStale?T('resultStale'):running?T('running'):paused?T('paused'):metrics?.success?T('success'):T('step_test')}</strong>`;
 renderReferences();updateNavigation();
 if(stage==='hand')updateToolStatus(uiContext);
 if(['program','test'].includes(stage))updateStudentProgramUI(uiContext);
}
function openDialog(html){$('#dialogContent').innerHTML=html;$('#dialog').showModal()}
function openHelp(){openDialog(`<div class="section-label">ROBOT STUDIO</div><h2>${T('learn')}</h2><ol>${FLOW_STEPS.map(id=>`<li>${T('step_'+id)}</li>`).join('')}</ol><div class="tip warning">${T('previewNote')}</div><a href="guide.html" class="button primary">${T('guide')}</a><a href="arm-guide.html" class="button secondary">${T('oldKit')}</a>`)}
function openExport(){openDialog(`<div class="section-label">MAKE YOUR DESIGN</div><h2>${T('exportTitle')}</h2><p>${T('exportHelp')}</p><div class="export-list"><button id="downloadHand" ${handData?.valid&&!handPending?'':'disabled'}><b>${T('exportTool')}</b><small>${handData?.valid?`${(handData.volume*.00124).toFixed(1)}g solid`:T('blank')}</small></button><button id="exportJSON"><b>${T('exportProject')}</b><small>JSON</small></button></div><div class="small-label">${T('exportLinks')}</div><div class="export-list">${state.joints.map((j,i)=>`<button data-export-link="${i}"><b>J${i+1} · ${esc(j.name)}</b><small>${j.length} mm · STL</small></button>`).join('')}</div><div class="tip warning">${T('exportCaution')}</div><a href="arm-guide.html">${T('oldKit')}</a>`);$('#downloadHand').onclick=()=>{if(handData.valid&&!handPending)download(binarySTL(handData),filename()+'-static-tool-mm.stl','model/stl')};$('#exportJSON').onclick=save;$$('[data-export-link]').forEach(b=>b.onclick=()=>{const j=state.joints[Number(b.dataset.exportLink)];try{download(binarySTL(buildLinkSTL({length:j.length,width:j.width,thickness:8})),`link-${Number(b.dataset.exportLink)+1}-${j.length}mm.stl`,'model/stl')}catch(e){toast(e.message)}})}
async function init(){try{await Promise.all([initHandCAD(),initPhysics()]);scene=new THREE.Scene();scene.background=new THREE.Color(0xeaf0f6);camera=new THREE.PerspectiveCamera(36,1,.1,4000);renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.8));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;$('#canvasHost').append(renderer.domElement);orbit=new OrbitControls(camera,renderer.domElement);orbit.enableDamping=true;orbit.maxPolarAngle=Math.PI*.49;scene.add(new THREE.HemisphereLight(0xffffff,0x9aa4b4,2.4));const key=new THREE.DirectionalLight(0xfff4e1,3.2);key.position.set(180,650,350);key.castShadow=true;key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-450,right:450,top:450,bottom:-450,near:1,far:1500});key.shadow.normalBias=.6;scene.add(key);const fill=new THREE.DirectionalLight(0xdbe6ff,1.4);fill.position.set(-350,400,-150);scene.add(fill);const ground=new THREE.Mesh(new THREE.PlaneGeometry(4000,4000),new THREE.ShadowMaterial({opacity:.13}));ground.rotation.x=-Math.PI/2;ground.position.y=-11;ground.receiveShadow=true;scene.add(ground);handGroup=new THREE.Group();handGroup.rotation.x=-Math.PI/2;scene.add(handGroup);editorGrid=new THREE.GridHelper(400,40,0xc4cdd9,0xdce2eb);editorGrid.position.y=-.1;scene.add(editorGrid);gizmo=new TransformControls(camera,renderer.domElement);gizmo.setSize(.8);scene.add(gizmo.getHelper());gizmo.addEventListener('dragging-changed',e=>{orbit.enabled=!e.value;if(e.value){dragBaseline=copy(state.parts);snapshot()}});gizmo.addEventListener('mouseUp',()=>{if(!canEdit())return;if(!proxy||!selectedPart)return;const p=state.parts.find(x=>x.id===selectedPart);if(!p)return;p.position=proxy.position.toArray();p.rotation=proxy.rotation.toArray().slice(0,3).map(v=>v*180/Math.PI);p.size=p.size.map((v,i)=>v*proxy.scale.toArray()[i]);state.parts=normalizeParts(state.parts);persist();rebuildRobot();renderAll()});handData=buildHand([]);handKey='[]';initCadWorker();ready=true;loadEnvironment();handGroup.visible=stage==='hand';editorGrid.visible=stage==='hand';renderAll();$('#loading').remove();const resize=()=>{const el=$('#canvasHost');camera.aspect=el.clientWidth/el.clientHeight;camera.updateProjectionMatrix();renderer.setSize(el.clientWidth,el.clientHeight);cameraHome(cameraMode)};new ResizeObserver(resize).observe($('#canvasHost'));resize();bindPlacementPointer();renderer.setAnimationLoop(time=>{const delta=Math.min(.25,(time-lastTime)/1000||0);lastTime=time;orbit.update();if(simActive&&runner&&simulation){accumulator+=delta*speed;while(accumulator>=1/120){runner.update(1/120);simulation.setHandPose(robot.getHandPose());simulation.setRobotBodies(robot.getBodies());simulation.step(1/120);const p=simulation.objectPose;object.position.fromArray(p.position);object.quaternion.fromArray(p.quaternion);lastMetrics=simulation.metrics;accumulator-=1/120;if(runner.state.status==='paused'){simActive=false;updateHUD();break}if(runner.state.status==='complete'){settleTime-=1/120;if(settleTime<=0){simActive=false;updateHUD();break}}}if(time-lastUi>120){updateHUD();lastUi=time}}updateSceneMarkers();renderer.render(scene,camera)})}catch(e){console.error(e);$('#loading').innerHTML=`<h2>${T('startupFailed')}</h2><p>${T('startupHelp')}</p>`}}
function baseBounds(){
 const b=SCENARIOS[state.scenario].floorBounds||{minX:-300,maxX:300,minZ:-260,maxZ:260},f=getBaseFootprint(state.base);
 return {minX:Math.ceil(b.minX+f.halfX),maxX:Math.floor(b.maxX-f.halfX),minZ:Math.ceil(b.minZ+f.halfZ),maxZ:Math.floor(b.maxZ-f.halfZ)};
}
function physicsMessage(value){return value?.messageKey?translatePhysicsMessage(value.messageKey,value.messageParams||{},state.lang):value?.message||''}
function renderReferences(){
 if($('#axisLegend'))$('#axisLegend').textContent=T(stage==='hand'?'cadAxes':'worldAxes');
 if($('#tipCoordinates')&&robot&&ready){const p=robot.getHandPose().position;$('#tipCoordinates').textContent=`${T('toolMount')}: X ${Math.round(p[0])}, Y ${Math.round(p[1])}, Z ${Math.round(p[2])} mm`}
}
function openRecovery(){
 openDialog(`<h2>${T('recoverProject')}</h2><p>${T('recoveryHelp')}</p><div class="export-list"><button id="downloadRecovery">${T('downloadOriginal')}</button><button id="restoreBackup">${T('restoreBackup')}</button></div>`);
 $('#downloadRecovery').onclick=()=>{const raw=store?.getRecoveryRaw();if(raw)download(raw,'robot-studio-recovery.txt','text/plain');else toast(T('noRecovery'))};
 $('#restoreBackup').onclick=()=>{if(!canEdit())return;const restored=store?.recover();if(!restored?.project){toast(T('noBackup'));return}snapshot();state=restored.project;stage=state.flow.step;recoveryBlocked=false;recoveryNotice=state.migrationNotice||'';saveState=restored.status;selectedPart=state.parts[0]?.id;resetTask(true);loadEnvironment();renderAll();$('#dialog').close();toast(T('recovered'))};
}
function chooseNewProject(){
 if(!canEdit())return;
 openDialog(`<h2>${T('newProject')}</h2><p>${T('newProjectHelp')}</p><div class="export-list"><button id="saveBeforeNew">${T('saveCurrent')}</button><button id="startNew">${T('startNew')}</button></div>`);
 $('#saveBeforeNew').onclick=save;
 $('#startNew').onclick=()=>{const cleared=store?.discardRecovery();if(cleared?.status==='storage-error'&&recoveryBlocked){toast(T('saveFailureBanner'));return}const lang=state.lang;resetTask(true);state=createProject({lang,scenario:state.scenario});stage='room';history=[];future=[];recoveryBlocked=false;recoveryNotice='';selectedPart=null;selectedJoint=state.joints[0]?.id;persist();loadEnvironment();setStage('room',{force:true});$('#dialog').close()};
}
function restoreAttempt(index){
 if(!canEdit())return;const attempt=state.attempts[index];if(!attempt?.snapshot)return;
 snapshot();const attempts=state.attempts,lang=state.lang;resetTask(true);
 state={...normalizeProject(attempt.snapshot),attempts,lang};state.flow=normalizeFlow(undefined,state);state.flow.step='program';state.flow.furthest=6;stage='program';
 recoveryNotice=state.migrationNotice||'';selectedPart=state.parts[0]?.id||null;persist();loadEnvironment();renderAll();toast(T('attemptRestored'));
}
const uiContext={
 get state(){return state},get selectedJoint(){return selectedJoint},set selectedJoint(v){selectedJoint=v},get selectedPart(){return selectedPart},set selectedPart(v){selectedPart=v},
 get handData(){return handData},get handPending(){return handPending},get robot(){return robot},get livePose(){return livePose},set livePose(v){livePose=v},
 get runner(){return runner},get lastMetrics(){return lastMetrics},get simulation(){return simulation},get simActive(){return simActive},set simActive(v){simActive=v},
 get settleTime(){return settleTime},get runFingerprint(){return runFingerprint},get resultStale(){return resultStale},get attemptRecorded(){return attemptRecorded},set attemptRecorded(v){attemptRecorded=v},get events(){return events},
 T,esc,uid,copy,change,snapshot,persist,canEdit,openDialog,rebuildRobot,rebuildHandEditor,renderAll,renderArm,renderHand,slider,bindSlider,updateMetrics,renderDock,renderProgram,updateHUD,resetTask,startProgram,renderInspector,toast,projectFingerprint,createAttempt,programValidation,validationMessage,baseMotionFitsBounds,SCENARIOS,physicsMessage,restoreAttempt,getStage:()=>stage,setStage,testGate:()=>gateFor('test')
};
function bindAdditionalActions(){
 $('#newProject').onclick=chooseNewProject;$('#recoverProject').onclick=openRecovery;
 $('#stepBack').onclick=()=>setStage(FLOW_STEPS[stepIndex(stage)-1]);$('#stepNext').onclick=advanceStep;
 $$('.more-actions button').forEach(e=>e.addEventListener('click',()=>$('.more-actions').removeAttribute('open')));
}
$('#projectName').onchange=e=>{snapshot();state.name=e.target.value||'My robot';persist()};$('#language').onclick=()=>{state.lang=state.lang==='en'?'zh':'en';persist();renderAll()};$('#saveFile').onclick=save;$('#openFile').onclick=()=>$('#fileInput').click();$('#fileInput').onchange=async e=>{const file=e.target.files[0];if(!file)return;if(!canEdit()){e.target.value='';return}try{if(file.size>8e6)throw Error('Too big');const parsed=cleanProject(JSON.parse(await file.text()));const clear=store?.discardRecovery();if(clear?.status==='storage-error'&&recoveryBlocked)throw Error('Recovery data could not be preserved');resetTask(true);snapshot();state=parsed;stage=state.flow.step;recoveryBlocked=false;recoveryNotice=parsed.migrationNotice||'';saveState='fresh';selectedPart=state.parts[0]?.id;persist();loadEnvironment();renderAll();toast(T('opened'))}catch(err){toast(T('loadError'));console.error(err)}e.target.value=''};$('#undo').onclick=()=>{if(!canEdit()||!history.length)return;future.push(JSON.stringify(state));state=JSON.parse(history.pop());state.flow=normalizeFlow(state.flow,state);stage=state.flow.step;recoveryNotice=state.migrationNotice||'';persist();loadEnvironment();renderAll()};$('#redo').onclick=()=>{if(!canEdit()||!future.length)return;history.push(JSON.stringify(state));state=JSON.parse(future.pop());state.flow=normalizeFlow(state.flow,state);stage=state.flow.step;recoveryNotice=state.migrationNotice||'';persist();loadEnvironment();renderAll()};$('#help').onclick=openHelp;$('#export').onclick=openExport;$('.dialog-close').onclick=()=>$('#dialog').close();$('#dialog').onclick=e=>{if(e.target===$('#dialog'))$('#dialog').close()};$('#viewHome').onclick=()=>cameraHome();$('#viewTop').onclick=()=>cameraHome('top');$('#viewSide').onclick=()=>cameraHome('side');$('#toggleGhost').onclick=()=>{ghostVisible=!ghostVisible;if(ghost)ghost.visible=ghostVisible&&stage==='hand'};$$('[data-transform]').forEach(b=>b.onclick=()=>{gizmo?.setMode(b.dataset.transform);$$('[data-transform]').forEach(x=>x.classList.toggle('active',x===b))});bindAdditionalActions();translateStatic();renderAll();init();
