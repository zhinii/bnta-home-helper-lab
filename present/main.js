import * as THREE from '../vendor/three.module.js';
import {OrbitControls} from '../vendor/OrbitControls.js?v=home-startup-2';
import {createHome} from '../home/world.js?v=home-placement-1';
import {HOME_TASKS,DOOR} from '../home/world-data.js';
import {createHomeRenderer,framePoints,syncTaskObjects} from '../home/renderer.js';
import {createInspectionCamera} from '../home/inspection-camera.js';
import {createRobot} from '../studio/robot.js?v=home-grip-audit-1';
import {gripperMesh} from '../studio/gripper.js?v=home-grip-audit-1';
import {TASKS,LABELS,sampleClip,createPlaybackClock} from './playback.js?v=1';
import {createDesignThumbnails} from './dashboard.js?v=2';

const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const INFO={
 parcel:{title:'Bring the package inside',brief:'From the doorstep to the indoor shelf.',explain:['Why did you choose these joints and link lengths?','How does your arm reach, grip and place the package?'],discuss:['Where was your movement most precise?','What would you change in the approach or release?']},
 plant:{title:'Move the flower pot',brief:'From the table to the sunny window shelf.',explain:['What did you keep or change from your package arm?','How will you reach the shelf and keep the pot upright?'],discuss:['Did the pot stay upright and land where you intended?','Which design change made the biggest difference?']},
 bin:{title:'Stand the bin upright',brief:'Lift, rotate and release the tipped bin.',explain:['How can this arm rotate the bin?','Explain how its joints differ from your first design.'],discuss:['What helped the bin stand on its own?','What have you learned across all three designs?']}
};
let screen='dashboard';
let manifest,student,clip,clock,robot,taskId='parcel',phase='explain',viewMode='arm',follow=true,savedFinish=false;
let loadingToken=0,dirty=true,lastTime=0,lastDraw=0,lastUi=0,dragging=false,toastTimer;
const cache=new Map(),presented=new Map(),thumbnails=new Map();
const scene=new THREE.Scene();scene.background=new THREE.Color('#e9f0f3');
scene.add(new THREE.HemisphereLight(0xffffff,0x8994a0,1.25));
const sun=new THREE.DirectionalLight(0xfff3dd,2.2);sun.position.set(-450,900,350);sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-1000,right:1000,top:1000,bottom:-1000,near:1,far:2800});sun.shadow.bias=-.00015;sun.shadow.normalBias=.5;scene.add(sun);
const camera=new THREE.PerspectiveCamera(43,1,.1,6000),graphics=createHomeRenderer(),renderer=graphics.renderer;
$('#view').prepend(renderer.domElement);renderer.domElement.setAttribute('role','img');renderer.domElement.setAttribute('aria-label','Student robot in 3D. Drag to orbit; scroll or pinch to zoom.');
const orbit=new OrbitControls(camera,renderer.domElement);orbit.enableDamping=false;orbit.minDistance=50;orbit.maxDistance=3500;orbit.maxPolarAngle=Math.PI*.48;
const inspection=createInspectionCamera(camera,orbit);
orbit.addEventListener('change',()=>{dirty=true;});orbit.addEventListener('start',()=>{dragging=true;dirty=true;});orbit.addEventListener('end',()=>{dragging=false;dirty=true;});
const home=createHome();scene.add(home.group,...new Set(Object.values(home.objects)));home.setDiscovery(false);
const studio=new THREE.Group();scene.add(studio);
const floor=new THREE.Mesh(new THREE.CircleGeometry(350,80),new THREE.MeshStandardMaterial({color:'#dce8e9',roughness:1}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;studio.add(floor);
const grid=new THREE.GridHelper(700,28,'#b2cdcc','#c9dada');grid.position.y=.1;studio.add(grid);
const formatTime=value=>`${Math.floor(value/60)}:${String(Math.floor(value%60)).padStart(2,'0')}`;
const notify=message=>{clearTimeout(toastTimer);$('#toast').textContent=message;$('#toast').classList.add('visible');toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),3500);};
function renderDashboard(){
 $('#dashboardTitle').textContent=`${student.name}’s robot designs`;
 const count=presented.get(student.id)?.size||0;
 $('#dashboardProgress').textContent=`${count} of 3 playbacks shown`;
 $('#designCards').replaceChildren(...TASKS.map(id=>{
  const task=student.tasks[id],shown=presented.get(student.id)?.has(id),card=document.createElement('button');
  card.className='design-card';card.dataset.design=id;card.setAttribute('aria-label',`View ${LABELS[id].toLowerCase()} design`);
  const preview=document.createElement('span');preview.className='card-preview';
  const image=document.createElement('img');image.src=thumbnails.get(student.id)[id];image.alt=`${student.name}’s ${LABELS[id].toLowerCase()} arm design`;image.width=640;image.height=440;preview.append(image);
  const body=document.createElement('span');body.className='card-body';
  const title=document.createElement('span');title.className='card-title';title.textContent=LABELS[id];
  const brief=document.createElement('span');brief.className='card-brief';brief.textContent=INFO[id].brief;
  const facts=document.createElement('span');facts.className='card-facts';facts.textContent=`${task.design.joints.length} arm joints · ${Math.round(task.design.joints.reduce((sum,j)=>sum+j.length,0)*10)/10} cm of links`;
  const footer=document.createElement('span');footer.className='card-footer';
  const status=document.createElement('span');status.className=shown?'card-status shown':'card-status';status.textContent=shown?'Playback shown':'Ready to present';
  const duration=document.createElement('span');duration.textContent=`${formatTime(task.duration)} at 1×`;
  footer.append(status,duration);const action=document.createElement('span');action.className='card-action';action.textContent='View design';
  body.append(title,brief,facts,footer,action);card.append(preview,body);card.onclick=()=>selectTask(id);return card;
 }));
}
function showDashboard(focus=true){
 clock?.pause();$('#playbackComplete').close();screen='dashboard';inspection.disable();
 $('#presentationScreen').hidden=true;$('#dashboard').hidden=false;$('#allDesigns').hidden=true;
 renderDashboard();history.replaceState(null,'',`#${student.id}`);
 if(focus)$('#dashboardTitle').focus({preventScroll:true});
 $('#dashboard').scrollTop=0;window.scrollTo(0,0);
}
function finishPlayback(){
 phase='discuss';if(!presented.has(student.id))presented.set(student.id,new Set());presented.get(student.id).add(taskId);renderPhase();
 $('#completeTitle').textContent=`${LABELS[taskId]} playback finished`;
 $('#completeBody').textContent=presented.get(student.id).size===3?'You have shown all three playbacks. Discuss this result, then return to the start screen to revisit a design or choose another student.':'Discuss what you noticed, then return to the start screen to choose your next design.';
 if(!$('#playbackComplete').open)$('#playbackComplete').showModal();
}
function corners(box){return [box.min.x,box.max.x].flatMap(x=>[box.min.y,box.max.y].flatMap(y=>[box.min.z,box.max.z].map(z=>[x,y,z])));}
function cameraPoints(){
 const box=new THREE.Box3().setFromObject(robot.group),hand=robot.getHandPose();
 if(viewMode==='home'&&home.objects[taskId].position.distanceTo(new THREE.Vector3(...hand.position))<100)box.union(new THREE.Box3().setFromObject(home.objects[taskId]));
 return corners(box);
}
function displayedPose(){return viewMode==='arm'?clip.startPose:sampleClip(clip,clock.time).pose;}
function fitRobot(){
 if(!robot)return;
 const points=cameraPoints();
 if(viewMode==='home'){follow=true;inspection.focus(points,displayedPose().base);}
 else{inspection.disable();framePoints(camera,orbit,points,{elevation:.72,padding:1.45,minDistance:240,maxDistance:2500});}
 updateViews();dirty=true;
}
function updateViews(){
 $('#savedFinish').textContent=savedFinish?'Return to playback finish':'Show saved finish';
 home.group.visible=viewMode==='home';studio.visible=viewMode==='arm';
 for(const obj of new Set(Object.values(home.objects)))obj.visible=viewMode==='home';
 $('#armView').setAttribute('aria-pressed',String(viewMode==='arm'));$('#homeView').setAttribute('aria-pressed',String(viewMode==='home'));
 $('#focusObject').disabled=viewMode!=='home';$('#followRobot').hidden=viewMode!=='home';$('#followRobot').setAttribute('aria-pressed',String(follow));
 $('#viewTag').textContent=viewMode==='arm'?'EXPLAIN THE DESIGN':phase==='discuss'?'DISCUSS THE RESULT':'RECORDED TASK';
 $('#sceneTitle').textContent=`${student.name}’s ${LABELS[taskId].toLowerCase()} arm`;
 $('#sceneSubtitle').textContent='Drag to orbit · scroll or pinch to zoom';
}
function setView(mode){viewMode=mode;drawPose();updateViews();fitRobot();}
function drawPose(){
 if(!clip||!robot)return;
 const frame=sampleClip(clip,clock.time),p=viewMode==='arm'?clip.startPose:frame.pose;
 robot.update(p.angles,p.base);robot.setGripper(viewMode==='arm'?'open':p.grip,viewMode==='arm'?44:frame.gap,viewMode==='arm'?0:frame.centre);
 const obj=home.objects[taskId],objectPose=savedFinish&&clip.savedResult?.objectPose?clip.savedResult.objectPose:frame.objectPose;obj.position.fromArray(objectPose.position);obj.quaternion.fromArray(objectPose.quaternion);
 if(viewMode==='arm'){studio.position.set(p.base.x,0,p.base.z);$('#sceneBadge').textContent='Saved arm design · orbit to inspect';}
 else{$('#sceneBadge').textContent=savedFinish?'Saved finish from the student’s file':clock.ended?'Recording finished · take time to discuss':frame.holding?'Gripper holding the object':p.grip==='closed'?'Gripper closed':'Gripper open';}
 if(viewMode==='home'&&follow)inspection.follow(p.base,cameraPoints());
 dirty=true;
}
function setParagraphs(element,items){element.replaceChildren(...items.map(text=>{const p=document.createElement('p');p.textContent=text;return p;}));}
function renderPhase(){
 const info=INFO[taskId];
 $$('[data-phase]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.phase===phase)));
 $('#promptKicker').textContent=phase==='explain'?'YOUR DESIGN CHOICES':phase==='play'?'WATCH THE MOVEMENT':'CLASS DISCUSSION';
 $('#promptTitle').textContent=phase==='explain'?'Explain the arm':phase==='play'?'Play the task':'What did you notice?';
 setParagraphs($('#promptBody'),phase==='explain'?info.explain:phase==='discuss'?info.discuss:['Watch the approach, grip and release.','Pause or slow the playback to examine a moment.']);
 $('#savedFeedback').open=phase==='discuss';
 const count=presented.get(student.id)?.size||0;$('#presentationProgress').textContent=`${count} of 3 playbacks shown · return to all designs when you are ready.`;
 $('#nextTask').textContent='Back to all designs';
 updateViews();updateTransport();
}
function updateTransport(){
 if(!clip)return;
 $('#elapsed').textContent=formatTime(clock.time);$('#duration').textContent=formatTime(clip.duration);$('#timeline').value=clock.time;
 $('#timeline').setAttribute('aria-valuetext',`${formatTime(clock.time)} of ${formatTime(clip.duration)}`);
 $('#playPause').textContent=clock.playing?'Pause':clock.ended?'Play again':clock.time>0?'Resume':`Play ${LABELS[taskId].toLowerCase()}`;
 const sample=sampleClip(clip,clock.time);$('#moveStatus').textContent=clock.ended?'Recording complete':clock.time===0?'Ready when you are':`Movement ${sample.moveIndex+1} of ${clip.moves.length}`;
}
function setPhase(value){
 clock.pause();savedFinish=false;phase=value;
 if(value==='explain'){clock.seek(0);setView('arm');}
 else if(value==='play'){setView('home');clock.play();}
 else{setView('home');}
 renderPhase();
}
function playPause(){
 if(!clock)return;
 if(clock.playing){clock.pause();updateTransport();return;}
 savedFinish=false;$('#savedFinish').textContent='Show saved finish';phase='play';if(viewMode!=='home')setView('home');clock.play();renderPhase();
}
function resetScene(){
 const previous={};for(const id of TASKS.slice(0,TASKS.indexOf(taskId))){const r=student.tasks[id].savedResult;if(r?.objectPose)previous[id]={objectPose:r.objectPose};}
 syncTaskObjects(home.objects,HOME_TASKS,previous,{complete:true});
 const a=DOOR.openAngle*Math.PI/180;home.objects.door.position.set(DOOR.hinge[0]+DOOR.width/2*Math.cos(a),DOOR.hinge[1],DOOR.hinge[2]-DOOR.width/2*Math.sin(a));home.objects.door.quaternion.set(0,Math.sin(a/2),0,Math.cos(a/2));
 home.guides.children.forEach(o=>o.visible=o.userData.taskId===taskId);
}
function selectTask(id){
 if(!student?.tasks[id])return;$('#playbackComplete').close();screen='presentation';$('#dashboard').hidden=true;$('#presentationScreen').hidden=false;$('#allDesigns').hidden=false;clock?.pause();taskId=id;clip=student.tasks[id];clock=createPlaybackClock(clip.duration);clock.setSpeed(Number($('#speed').value));phase='explain';viewMode='arm';follow=true;savedFinish=false;
 robot?.dispose();robot=createRobot(clip.design,gripperMesh());scene.add(robot.group);resetScene();
 $('#taskNumber').textContent=`TASK ${TASKS.indexOf(id)+1} OF 3 · ${LABELS[id].toUpperCase()}`;$('#taskTitle').textContent=INFO[id].title;$('#taskBrief').textContent=INFO[id].brief;
 $('#jointCount').textContent=clip.design.joints.length;$('#linkLength').textContent=Math.round(clip.design.joints.reduce((sum,j)=>sum+j.length,0)*10)/10;
 $('#baseType').textContent=clip.design.base.mobile?clip.design.base.driveType==='wheels'?'Wheeled mobile base · universal gripper':'Omnidirectional base · universal gripper':'Fixed base · universal gripper';
 $('#jointList').replaceChildren(...clip.design.joints.map((joint,i)=>{const b=document.createElement('button');b.className='joint-row';const label=document.createElement('span'),value=document.createElement('b');label.textContent=`${i+1}. ${joint.name||'Joint'}`;value.textContent=`${joint.length} cm · ${joint.axis.toUpperCase()}`;b.append(label,value);b.title=`Inspect joint ${i+1}: rotates around the ${joint.axis.toUpperCase()} axis`;b.onclick=()=>{robot.selectJoint(joint.id);dirty=true;};return b;}));
 $('#linkDetails').open=clip.design.joints.length<=4;
 $('#savedMessage').textContent=clip.savedResult?.message||'No feedback was saved with this task.';
 $('#savedFinish').textContent='Show saved finish';$('#savedFinish').hidden=!clip.savedResult?.objectPose;$('#timeline').max=clip.duration;$('#timeline').value=0;
 $$('main button, #timeline').forEach(el=>el.disabled=false);
 drawPose();resize();fitRobot();renderPhase();
 $('.guide-body').scrollTop=0;$('#taskTitle').setAttribute('tabindex','-1');$('#taskTitle').focus({preventScroll:true});
 window.scrollTo(0,0);
}
async function selectStudent(id){
 const entry=manifest.students.find(s=>s.id===id);if(!entry)return;
 const token=++loadingToken;clock?.pause();$('#playbackComplete').close();screen='dashboard';$('#presentationScreen').hidden=true;$('#dashboard').hidden=false;$('#allDesigns').hidden=true;$('#loading').hidden=false;$('#loading').replaceChildren();const text=document.createElement('strong');text.textContent=`Loading ${entry.name}’s recordings…`;$('#loading').append(text);
 $$('main button, #timeline').forEach(el=>el.disabled=true);$('#student').value=id;
 try{
  if(!cache.has(id))cache.set(id,fetch(new URL(`./data/${entry.file}`,import.meta.url)).then(r=>{if(!r.ok)throw Error('The recording file could not be downloaded.');return r.json();}));
  const data=await cache.get(id);if(token!==loadingToken)return;
  if(!TASKS.every(k=>data.tasks?.[k]?.frames?.length&&data.tasks[k].moves?.length))throw Error('This presentation file is incomplete.');
  student={...data,id};if(!thumbnails.has(id))thumbnails.set(id,createDesignThumbnails(renderer,student));showDashboard(false);$('#loading').hidden=true;
 }catch(error){if(token!==loadingToken)return;cache.delete(id);window.presentationFail(error);}
}
function frame(now){
 const dt=Math.min(.25,Math.max(0,(now-lastTime)/1000));lastTime=now;
 if(screen!=='presentation'){requestAnimationFrame(frame);return;}
 if(clock?.playing){clock.step(dt);drawPose();if(clock.ended)finishPlayback();}
 if(clock&&now-lastUi>120){updateTransport();lastUi=now;}
 if(graphics.fallback){const active=dragging||!!clock?.playing;if(renderer.interactive!==active){renderer.setInteractive(active);dirty=true;lastDraw=0;}}
 const interval=graphics.fallback?(clock?.playing||dragging?40:100):16;
 if((dirty||renderer.needsRedraw)&&now-lastDraw>=interval){
  if(robot&&viewMode==='home')home.updateCameraCutaway(true,camera,[orbit.target.toArray(),...cameraPoints(),home.objects[taskId].position.toArray()]);
  renderer.render(scene,camera);lastDraw=now;dirty=false;
 }
 requestAnimationFrame(frame);
}
const resize=()=>{const el=$('#view');if(!el.clientWidth||!el.clientHeight)return;renderer.setSize(el.clientWidth,el.clientHeight);camera.aspect=el.clientWidth/el.clientHeight;camera.updateProjectionMatrix();if(robot)fitRobot();dirty=true;};
new ResizeObserver(resize).observe($('#view'));resize();
$('#student').onchange=e=>selectStudent(e.target.value);
$('#allDesigns').onclick=()=>showDashboard();
$('#returnToDashboard').onclick=()=>showDashboard();
$('#stayAndDiscuss').onclick=()=>{$('#playbackComplete').close();$('#playPause').focus();};
$('#playbackComplete').addEventListener('close',()=>{if(screen==='presentation')$('#playPause').focus();});
$$('[data-phase]').forEach(b=>b.onclick=()=>setPhase(b.dataset.phase));
$('#playPause').onclick=playPause;$('#restart').onclick=()=>{savedFinish=false;$('#savedFinish').textContent='Show saved finish';clock.seek(0);phase='play';setView('home');renderPhase();};
$('#timeline').oninput=e=>{savedFinish=false;$('#savedFinish').textContent='Show saved finish';clock.seek(Number(e.target.value));phase=clock.ended?'discuss':'play';if(viewMode!=='home')setView('home');else drawPose();renderPhase();};
$('#savedFinish').onclick=()=>{savedFinish=!savedFinish;clock.seek(clip.duration);phase='discuss';setView('home');$('#savedFinish').textContent=savedFinish?'Return to playback finish':'Show saved finish';renderPhase();};
$('#speed').onchange=e=>{clock?.setSpeed(Number(e.target.value));};
$('#armView').onclick=()=>{clock.pause();setView('arm');updateTransport();};$('#homeView').onclick=()=>setView('home');$('#focusRobot').onclick=fitRobot;
$('#focusObject').onclick=()=>{follow=false;inspection.disable();framePoints(camera,orbit,corners(new THREE.Box3().setFromObject(home.objects[taskId])),{minDistance:180,elevation:.7,padding:1.5});updateViews();dirty=true;};
$('#followRobot').onclick=()=>{follow=!follow;if(follow)inspection.focus(cameraPoints(),displayedPose().base);else inspection.disable();updateViews();dirty=true;};
$('#nextTask').onclick=()=>showDashboard();
$('#fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{notify('Use your browser’s full-screen command to enlarge the presentation.');}};
document.addEventListener('fullscreenchange',()=>{$('#fullscreen').textContent=document.fullscreenElement?'Exit full screen':'Full screen';});
document.addEventListener('keydown',e=>{if(e.code==='Space'&&!/^(INPUT|SELECT|TEXTAREA|BUTTON|SUMMARY|A)$/.test(e.target.tagName)&&clock&&screen==='presentation'&&!$('#playbackComplete').open&&$('#loading').hidden){e.preventDefault();playPause();}});
document.addEventListener('visibilitychange',()=>{if(document.hidden){clock?.pause();updateTransport();}});
window.addEventListener('hashchange',()=>{const [id]=location.hash.slice(1).split('/');if(manifest?.students.some(s=>s.id===id))selectStudent(id);});
requestAnimationFrame(frame);
try{
 const response=await fetch(new URL('./data/manifest.json',import.meta.url));if(!response.ok)throw Error('The student list could not be downloaded.');manifest=await response.json();
 $('#student').replaceChildren(...manifest.students.map(s=>{const o=document.createElement('option');o.value=s.id;o.textContent=s.name;return o;}));$('#student').disabled=false;
 $('#collection').textContent=`${manifest.students.length} students · ${manifest.students.length*3} recordings`;
 const [id]=location.hash.slice(1).split('/');await selectStudent(manifest.students.some(s=>s.id===id)?id:manifest.students[0].id);
}catch(error){window.presentationFail(error);}
