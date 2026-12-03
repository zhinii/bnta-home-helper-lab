/** Illustrated movie made from the app's scene and the exact student physics engine.
 * Every execution and AFTER pose must first pass a real sequential task run.
 */
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import sharp from 'sharp';
import * as THREE from '../dist/vendor/three.module.js';
import {createHome} from '../dist/home/world.js';
import {createRobot,forwardKinematics} from '../dist/studio/robot.js';
import {HomeSoftwareRenderer} from '../dist/home/software-renderer.js';
import {initHomePhysics,createHomeRun,interpolateHomePose} from '../dist/home/engine.js';
import {HOME_TASKS} from '../dist/home/world-data.js';
import {gripperMesh} from '../dist/studio/gripper.js';
import {gripperExample} from './gripper-programs.mjs';
const OUT=path.resolve('dist/media'),SCRATCH=path.resolve('/workspace/scratch/1159260e31b5/tutorial-v34');fs.mkdirSync(SCRATCH,{recursive:true});fs.mkdirSync(OUT,{recursive:true});
const FPS=20,W=1280,H=720,VW=888,VH=480,DURATION=118;
const clone=x=>structuredClone(x),ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);},mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
await initHomePhysics();
const recipe=gripperExample(),source=recipe.robot,hand=gripperMesh();
source.design.base=clone(recipe.start.base);source.design.joints.forEach((j,i)=>{j.angle=recipe.start.angles[i];j.width=[20,16,12,10,10][i]||10;});
const tracks={},completed={},proof={tool:'universal-gripper',physicsHz:120,videoDuration:DURATION,resultHoldSeconds:4,links:source.design.joints.map(({axis,length,width})=>({axis,length,width})),tasks:[]};let current=recipe.start;
for(const task of HOME_TASKS){
 const run=createHomeRun({design:source.design,handMesh:hand,task,startPose:current,moves:recipe.programs[task.id],completedObjects:completed});
 const frames=[];let tick=0;const snap=()=>({time:run.result.elapsed,pose:run.pose,object:run.objectPose,move:run.result.moveIndex,gap:run.result.gripperGap,touching:run.result.touchingHand,engaged:run.result.engaged,status:run.result.status});frames.push(snap());
 while(run.result.status==='running'&&tick<100000){run.step(1/120);if(++tick%6===0)frames.push(snap());}
 frames.push(snap());if(run.result.status!=='success')throw Error(`${task.id}: ${run.result.message}`);
 tracks[task.id]={frames,duration:run.result.elapsed,before:clone(completed),final:run.objectState};completed[task.id]=run.objectState;current=run.pose;
 proof.tasks.push({id:task.id,status:run.result.status,duration:run.result.elapsed,collisions:run.result.collisions,drops:run.result.drops,engaged:run.result.engaged,grasped:run.result.grasped,pose:run.objectPose});run.dispose();console.log('Verified tutorial motion',task.id,frames.length);
}
fs.writeFileSync(path.join(OUT,'tutorial-home-helper-proof.json'),JSON.stringify(proof,null,2));
// Raw image surface for the software renderer; no browser automation is used.
globalThis.document={createElement(){return {style:{},setAttribute(){},remove(){},getContext(){return {createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4),width:w,height:h}},putImageData(){}}}}}};
const render=new HomeSoftwareRenderer();render.setSize(VW,VH);
const world=new THREE.Scene();world.background=new THREE.Color('#dce9ed');const home=createHome();world.add(home.group,...Object.values(home.objects));home.guides.visible=false;home.context.group.visible=false;
const light=new THREE.DirectionalLight('#fff6e7',.7);light.position.set(1,4,2);world.add(light);
const camera=new THREE.PerspectiveCamera(58,VW/VH,2,6000);
const robot=createRobot(source.design,hand);world.add(robot.group);robot.group.visible=false;
const studio=new THREE.Scene();studio.background=new THREE.Color('#e8f0f2');studio.add(light.clone());
const variants=[{a:80,b:70},{a:110,b:90},{a:110,b:90}].map(({a,b})=>{const d=clone(source.design);d.base={...d.base,x:0,z:0,yaw:0};d.joints[0].length=a;d.joints[1].length=b;const r=createRobot(d,hand);studio.add(r.group);return {design:d,robot:r};});
const buildVariants=[0,1,2,3,4,5].map(count=>{const d=clone(variants[0].design);d.joints=d.joints.slice(0,count);const r=createRobot(d,count?hand:null);studio.add(r.group);return {design:d,robot:r};});
const floor=new THREE.Mesh(new THREE.PlaneGeometry(1000,1000),new THREE.MeshStandardMaterial({color:'#d5e2e5'}));floor.rotation.x=-Math.PI/2;floor.position.y=-.1;studio.add(floor);
const studioCamera=new THREE.PerspectiveCamera(47,(VW/2)/VH,2,2000);
const sourceObjectPoses=Object.fromEntries(HOME_TASKS.map(t=>[t.id,{position:t.source,quaternion:t.scenario.sourceQuaternion||[0,0,0,1]}]));
const setObject=(id,p)=>{home.objects[id].position.fromArray(p.position);home.objects[id].quaternion.fromArray(p.quaternion)};
const resetObjects=()=>{for(const[id,p]of Object.entries(sourceObjectPoses))setObject(id,p)};
const cameraAt=(from,to,cam=camera,fov)=>{if(fov){cam.fov=fov;cam.updateProjectionMatrix();}cam.position.fromArray(from);cam.lookAt(new THREE.Vector3(...to));cam.updateMatrixWorld();};
const shot={
 bin:{before:[[-22,84,210],[-110,22,300]],after:[[-22,84,210],[-110,22,300]]},
 plant:{before:[[-220,135,-30],[-345,87,-130]],after:[[-330,145,-225],[-474,110,-300]]},
 parcel:{before:[[320,95,555],[235,18,445]],after:[[310,130,295],[360,80,180]]},
 door:{after:[[235,165,220],[95,100,420]]}
};
const ids=['bin','plant','parcel'],titles={bin:'Stand up the bin',plant:'Move the flower pot',door:'Open the front door',parcel:'Bring the package inside'};
const destinations={bin:'Standing on the floor',plant:'On the window shelf',door:'Doorway is clear',parcel:'On the indoor shelf'};
const stages=[{id:'intro',start:0,end:3},{id:'explore',start:3,end:21},{id:'design',start:21,end:39},{id:'record',start:39,end:49},{id:'bin',start:49,end:63},{id:'plant',start:63,end:79},{id:'door',start:79,end:91},{id:'parcel',start:91,end:109},{id:'done',start:109,end:118}];
const subtitles=[
 [0,3,'Watch one working robot. Then design your own arm.'],
 [3,6,'BEFORE: the empty bin is lying on its side.'],[6,9,'AFTER: the bin stands upright on the floor, with the gripper clear.'],
 [9,12,'BEFORE: the flower pot is on the low table.'],[12,15,'AFTER: the pot stands upright on the sunny window shelf.'],
 [15,18,'BEFORE: the package is outside the closed front door.'],[18,21,'AFTER: the door is open and the package rests on the indoor shelf.'],
 [21,23,'Begin with only the standard base. Your arm is blank.'],
 [23,27,'Add your own links and joints. The diagram and 3D arm grow together.'],
 [27,33,'Keep the same arm. Check the pot task and adjust its reach if needed.'],
 [33,39,'Check the package task too. The diagram and 3D robot change together.'],
 [39,43,'Move the robot, then press Record this position.'],[43,46,'Record Close to hold. Record Open to release.'],[46,49,'Test your program. If it fails, edit a point or improve your arm.'],
 [49,53,'Approach with open jaws. Close around the bin, then lift.'],[53,59,'Turn the bin upright. Lower it to the floor, open and move clear.'],[59,63,'FINISHED: the bin is upright and standing without the robot.'],
 [63,68,'Grip the pot between the jaws. Lift while keeping it upright.'],[68,75,'Carry it to the window shelf. Lower it, open and move clear.'],[75,79,'FINISHED: the pot is supported by the window shelf.'],
 [79,84,'Use the closed gripper to push the unlatched door outward.'],[84,87,'Follow the door’s swing, then move clear.'],[87,91,'FINISHED: the door is open, ready for the delivery route.'],
 [91,97,'Open, approach the package, then close and lift.'],[97,105,'Carry it inside. Lower it onto the parcel shelf, open and move clear.'],[105,109,'FINISHED: the package is resting on the indoor shelf.'],
 [109,112,'One robot has stood the bin upright.'],[112,115,'The same arm has placed the pot on the window shelf.'],[115,118,'And delivered the package. Now design, test and improve your own robot.']
];
const xml=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const text=(x,y,s,size=24,fill='#17313c',weight=400)=>`<text x="${x}" y="${y}" font-family="DejaVu Sans,sans-serif" font-size="${size}" font-weight="${weight}" fill="${fill}">${xml(s)}</text>`;
const lines=(x,y,arr,size=22,fill='#536b75',weight=400,step=31)=>arr.map((s,i)=>text(x,y+i*step,s,size,fill,weight)).join('');
const pill=(x,y,w,s,active=false)=>`<rect x="${x}" y="${y}" width="${w}" height="44" rx="12" fill="${active?'#147d78':'#eef3f4'}"/>${text(x+14,y+29,s,18,active?'#fff':'#526b73',700)}`;
function wrap(s,max=63){const out=[];let line='';for(const w of s.split(' ')){if((line+' '+w).trim().length>max){out.push(line);line=w}else line+=(line?' ':'')+w}if(line)out.push(line);return out;}
function panel(st,t,m){let p='';const x=958;
 if(st.id==='intro'){p+=text(x,159,'Example robot',29,'#17313c',700);p+=lines(x,212,['One arm.','Three household tasks.','One universal gripper.'],22);p+=pill(x,350,270,'Watch it work',true);p+=lines(x,445,['Different designs can work.','This is one possible solution.'],18);}
 if(st.id==='explore'){
  const b=[{title:titles.bin,size:'30 × 28 × 40 cm',start:'Lying on the floor',goal:'Standing upright'}, {title:titles.plant,size:'26 cm across · 22 cm tall',start:'Low table: 50 cm',goal:'Window shelf: 85 cm'}, {title:'Deliver the package',size:'32 × 30 × 24 cm',start:'Front doorstep',goal:'Indoor shelf: 70 cm'}][m.task];
  p+=text(x,153,`TASK ${m.task+1} OF 3`,17,'#147d78',700)+text(x,190,b.title,24,'#17313c',700);
  p+=pill(x,230,270,m.after?'AFTER · the goal':'BEFORE · the task',m.after);p+=text(x,315,b.size,20);
  p+=text(x,375,'START',15,'#147d78',700)+text(x,407,b.start,21)+text(x,462,'GOAL',15,'#147d78',700)+text(x,494,b.goal,21);
 }
 if(st.id==='design'){
  p+=text(x,151,`DESIGN FOR ${['THE BIN','THE POT','THE PACKAGE'][m.task]}`,18,'#147d78',700)+text(x,192,m.buildCount===0?'Only the base to start':m.task===0?'Add links one at a time':'Keep the same arm',24,'#17313c',700);
  p+=lines(x,250,['Standard base provided.','You design links and joints.'],20);if(m.task===0)p+=text(x,307,`${m.buildCount} link${m.buildCount===1?'':'s'} added`,19,'#147d78',700);
  p+=lines(x,344,['Adjust the diagram.','Watch it change in 3D.','Check top and side views.'],21,'#17313c',600,43);
  p+=pill(x,515,270,m.task<2?'Check the next task':'Ready to program',true);
 }
 if(st.id==='record'){
  p+=text(x,157,'Teach your robot',25,'#17313c',700)+text(x,205,'Move, then record.',20);const n=Math.min(3,Math.floor((t-st.start+1)/3));
  for(let i=0;i<3;i++){p+=`<rect x="${x}" y="${250+i*57}" width="270" height="46" rx="10" fill="${i<n?'#e3f4ed':'#f2f5f6'}"/>`+text(x+14,281+i*57,`${i+1}   ${['Approach','Close gripper','Lift'][i]}${i<n?'   ✓':''}`,20,i<n?'#147d78':'#7d9097',600);}
  p+=pill(x,465,270,'Record this position',true)+text(x,553,'Points save joints and gripper.',17);
 }
 if(['bin','plant','door','parcel'].includes(st.id)){
  p+=lines(x,157,wrap(titles[st.id],21),25,'#17313c',700,32);
  if(m.success){p+=pill(x,236,270,'Task complete',true)+lines(x,332,wrap(destinations[st.id],22),23,'#147d78',700,35)+lines(x,438,st.id==='door'?['Door stays open.','Robot is clear.']:['Object is released.','Gripper is clear.'],21);}
  else{p+=text(x,245,'Running the example',20,'#147d78',700)+text(x,288,`Point ${Math.min(m.move+1,m.count)} of ${m.count}`,20);p+=`<rect x="${x}" y="312" width="270" height="10" rx="5" fill="#dce8e8"/><rect x="${x}" y="312" width="${Math.max(4,270*m.progress)}" height="10" rx="5" fill="#147d78"/>`+lines(x,387,['Close to hold.','Open to release.','Move clear to finish.'],21,'#536b75',400,40);}
 }
 if(st.id==='done'){p+=text(x,158,'Your turn',30,'#147d78',700)+lines(x,220,['✓ Bin upright','✓ Pot on the shelf','✓ Package delivered'],21,'#17313c',700,52)+lines(x,437,['Different designs can work.','Test. Adjust. Try again.'],20)+text(x,560,'Save your project before leaving.',17);}
 return p;
}
const labels={intro:'WORKING EXAMPLE',explore:'1  SEE THE TASKS',design:'2  DESIGN ONE ARM',record:'3  RECORD POINTS',bin:'4  RUN & TEST',plant:'4  RUN & TEST',door:'4  RUN & TEST',parcel:'4  RUN & TEST',done:'READY TO BEGIN'};
function overlay(st,t,m){const caption=subtitles.find(s=>t>=s[0]&&t<s[1])?.[2]||subtitles.at(-1)[2],cap=wrap(caption,69);let badge='';
 if(st.id==='explore')badge=m.after?'AFTER · this is the goal':'BEFORE · starting position';
 if(['bin','plant','door','parcel'].includes(st.id))badge=m.success?(st.id==='door'?'FINISHED · door open':'FINISHED · object in place'):'Playback sped up';
 if(st.id==='done')badge='FINISHED · '+destinations[ids[m.task]];
 return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="1280" height="100" fill="#fff"/><rect x="24" y="24" width="48" height="48" rx="12" fill="#147d78"/>${text(34,59,'R',32,'#fff',700)}${text(88,48,'Home Helper Lab',28,'#17313c',700)}${text(88,77,'Working example · one robot, one universal gripper',18,'#607980')}${text(950,47,labels[st.id],19,'#147d78',700)}${text(950,76,`${Math.floor(t/60)}:${String(Math.floor(t%60)).padStart(2,'0')} / 1:58`,17,'#607980')}<rect x="936" y="112" width="320" height="480" rx="18" fill="#fff"/>${panel(st,t,m)}<rect x="24" y="612" width="1232" height="84" rx="18" fill="#143a43"/>${lines(48,cap.length>1?647:665,cap,27,'#fff',500,33)}<rect x="24" y="705" width="1232" height="4" rx="2" fill="#d7e2e6"/><rect x="24" y="705" width="${1232*t/DURATION}" height="4" fill="#147d78"/>${badge?`<rect x="40" y="128" width="${Math.min(560,badge.length*11+28)}" height="36" rx="8" fill="${m.after||m.success||st.id==='done'?'#147d78':'#17313c'}"/>`+text(53,153,badge,18,'#fff',600):''}${st.id==='record'?'<rect x="40" y="128" width="207" height="34" rx="8" fill="#17313c"/>'+text(53,151,'Position preview',17,'#fff',600):''}</svg>`);
}
function sample(track,time){if(time>=track.duration)return track.frames.at(-1);const ix=Math.min(track.frames.length-1,Math.floor(time/.05)),a=track.frames[ix],b=track.frames[Math.min(ix+1,track.frames.length-1)],f=b.time>a.time?Math.min(1,Math.max(0,(time-a.time)/(b.time-a.time))):0;return {...a,pose:interpolateHomePose(a.pose,b.pose,f),object:{position:mix(a.object.position,b.object.position,f),quaternion:new THREE.Quaternion(...a.object.quaternion).slerp(new THREE.Quaternion(...b.object.quaternion),f).toArray()}}}
function goalShot(id){const [from,to]=shot[id].after;cameraAt(from,to,camera,id==='door'?58:48);}
function armDiagram(design,angles,view){
 const fk=forwardKinematics(design,angles,design.base);
 // Project the same joint frames and hand endpoint used by the 3D robot.
 const project=p=>view==='top'?[220+p[0]*1.2,370+p[2]*1.2]:[90-p[2]*1.2,408-p[1]*1.2];
 let svg=`<svg xmlns="http://www.w3.org/2000/svg" width="444" height="480"><rect width="444" height="480" fill="#f8fcfa"/>${text(20,38,view==='top'?'Top view · arm diagram':'Side view · arm diagram',20,'#147d78',700)}`;
 if(view==='side'){svg+='<path d="M20 408H424" stroke="#9fb9b0" stroke-width="2"/><rect x="54" y="376" width="72" height="32" rx="8" fill="#86b2ba"/><circle cx="66" cy="408" r="10" fill="#355761"/><circle cx="114" cy="408" r="10" fill="#355761"/>';}
 else svg+='<rect x="178" y="329" width="84" height="82" rx="10" fill="#86b2ba"/>';
 for(let i=0;i<fk.joints.length;i++){const j=fk.joints[i],a=project(j.position),next=fk.joints[i+1]?.position||fk.handPose.position,b=project(next);svg+=`<path d="M${a[0]} ${a[1]}L${b[0]} ${b[1]}" stroke="${i===1?'#df9e43':'#4d9b91'}" stroke-width="${Math.max(8,14-i)}" stroke-linecap="round"/><circle cx="${a[0]}" cy="${a[1]}" r="10" fill="white" stroke="#245e61" stroke-width="3"/>`;if(i<2&&view==='side')svg+=text((a[0]+b[0])/2-22,(a[1]+b[1])/2-16,`${design.joints[i].length} cm`,17,'#245e61',700);}
 const end=project(fk.handPose.position);if(design.joints.length)svg+=`<circle cx="${end[0]}" cy="${end[1]}" r="8" fill="#df9e43"/>`;else svg+=text(80,235,'Add your first link',23,'#147d78',700);svg+=text(20,460,design.joints.length?'Same links and joints in both views':'Standard base · no links yet',17,'#536b75');return Buffer.from(svg+'</svg>');
}
function stageFrame(t){const st=stages.find(s=>t>=s.start&&t<s.end)||stages.at(-1),local=t-st.start,meta={};let scene=world,cam=camera,width=VW,diagram=null;resetObjects();robot.group.visible=false;home.setDiscovery(false);home.guides.visible=false;camera.fov=58;camera.updateProjectionMatrix();
 if(st.id==='intro'){robot.group.visible=true;robot.update(recipe.start.angles,recipe.start.base);robot.setGripper('open');cameraAt([280,180,155],[55,85,300]);}
 else if(st.id==='explore'){const slot=Math.min(2,Math.floor(local/6)),id=ids[slot],after=local%6>=3;Object.assign(meta,{task:slot,after});if(after){setObject(id,completed[id].pose);if(id==='parcel')setObject('door',completed.door.pose);goalShot(id);}else{const [from,to]=shot[id].before;cameraAt(from,to,camera,48);}}
 else if(st.id==='design'){
  const slot=Math.min(2,Math.floor(local/6)),phase=local%6,buildCount=slot===0?Math.min(5,Math.max(0,Math.floor((phase-1)*1.25))):5,variant=slot===0?buildVariants[buildCount]:variants[slot];Object.assign(meta,{task:slot,buildCount});scene=studio;cam=studioCamera;width=VW/2;variants.forEach(v=>v.robot.group.visible=v===variant);buildVariants.forEach(v=>v.robot.group.visible=v===variant);
  const bend=slot===0?0:15*Math.sin(phase/6*Math.PI*2),angles=[62+bend,-83,21-bend,0,0].slice(0,variant.design.joints.length);variant.robot.update(angles,variant.design.base);variant.robot.setGripper(phase>4.5?'closed':'open');cameraAt([270,200,220],[0,85,-65],cam);diagram=armDiagram(variant.design,angles,slot===2&&phase<3?'top':'side');
 }
 else if(st.id==='record'){robot.group.visible=true;const seq=[recipe.start,recipe.programs.bin[0],recipe.programs.bin[1],recipe.programs.bin[2]],index=Math.min(2,Math.floor(local/(10/3))),f=ease((local%(10/3))/2.4),p=interpolateHomePose(seq[index],seq[index+1],f);robot.update(p.angles,p.base);robot.setGripper(p.grip);cameraAt([90,160,150],[-60,55,300]);}
 else if(['bin','plant','door','parcel'].includes(st.id)){
  const track=tracks[st.id],progress=Math.min(1,local/(st.end-st.start-4)),s=sample(track,progress*track.duration);for(const[id,o]of Object.entries(track.before))setObject(id,o.pose);setObject(st.id,s.object);robot.group.visible=progress<1;robot.update(s.pose.angles,s.pose.base);robot.setGripper(s.pose.grip,s.gap);Object.assign(meta,{move:s.move,count:recipe.programs[st.id].length,progress,success:progress>=1});
  if(progress>=1){setObject(st.id,track.final.pose);goalShot(st.id);}
  else if(st.id==='bin')cameraAt([55,150,145],[-60,65,300]);
  else if(st.id==='plant'){if(s.move<4)cameraAt([140,180,50],[-100,85,40]);else if(s.move<9)cameraAt([-90,175,-290],[-315,85,-145]);else cameraAt([-205,165,-170],[-405,100,-300]);}
  else if(st.id==='door')cameraAt([225,190,230],[105,110,405]);
  else if(st.id==='parcel'){if(s.move<=11)cameraAt([400,190,650],[220,90,500]);else if(s.move<13)cameraAt([400,185,650],[235,75,465]);else if(s.move<15)cameraAt([210,190,215],[120,90,415]);else cameraAt([225,160,305],[345,85,185]);}
 }else {for(const[id,o]of Object.entries(completed))setObject(id,o.pose);const slot=Math.min(2,Math.floor(local/3));meta.task=slot;goalShot(ids[slot]);}
 if(render.displayWidth!==width)render.setSize(width,VH);render.render(scene,cam);return {st,meta,width,diagram,raw:Buffer.from(render.buffer.data)};
}
const frame=async t=>{const {st,meta,width,diagram,raw}=stageFrame(t),images=[{input:raw,raw:{width,height:VH,channels:4},left:diagram?468:24,top:112}];if(diagram)images.push({input:diagram,left:24,top:112});images.push({input:overlay(st,t,meta),left:0,top:0});return sharp({create:{width:W,height:H,channels:4,background:'#edf3f5'}}).composite(images).raw().toBuffer()};
for(const [id,start,goal]of [['bin',4,7],['plant',10,13],['parcel',16,19]])for(const [label,time]of [['start',start],['goal',goal]]){const {raw,width}=stageFrame(time);await sharp(raw,{raw:{width,height:VH,channels:4}}).jpeg({quality:91}).toFile(path.join(OUT,`task-${id}-${label}.jpg`));}
const testTimes=[1,4,7,10,13,16,19,21.5,23,24,25,26.5,29,35,37,42,52,57,61,66,73,77,83,89,96,103,107,110,113,116];
if(process.argv.includes('--frames')){for(const t of testTimes)await sharp(await frame(t),{raw:{width:W,height:H,channels:4}}).png().toFile(path.join(SCRATCH,`frame-${String(t).padStart(3,'0')}.png`));console.log('Review frames:',SCRATCH);process.exit(0);}
const video=path.join(SCRATCH,`tutorial-render-${process.pid}-${Date.now()}.mp4`),ff=spawn('ffmpeg',['-y','-hide_banner','-loglevel','error','-f','rawvideo','-pixel_format','rgba','-video_size',`${W}x${H}`,'-framerate',String(FPS),'-i','pipe:0','-an','-c:v','libx264','-preset','fast','-crf','23','-pix_fmt','yuv420p','-movflags','+faststart',video],{stdio:['pipe','inherit','inherit']});
const done=new Promise((resolve,reject)=>{ff.on('error',reject);ff.on('close',code=>code===0?resolve():reject(Error(`ffmpeg exited ${code}`)))});
for(let n=0;n<DURATION*FPS;n++){const buffer=await frame(n/FPS);if(!ff.stdin.write(buffer))await once(ff.stdin,'drain');if(n%200===0)console.log(`Rendered ${n/FPS}s / ${DURATION}s`);}ff.stdin.end();await done;
await new Promise((resolve,reject)=>{const p=spawn('ffmpeg',['-hide_banner','-v','error','-xerror','-i',video,'-f','null','-'],{stdio:'inherit'});p.on('error',reject);p.on('close',code=>code===0?resolve():reject(Error('Full-video decode verification failed')))});
fs.renameSync(video,path.join(OUT,'tutorial-home-helper.mp4'));
await sharp(await frame(1),{raw:{width:W,height:H,channels:4}}).jpeg({quality:90}).toFile(path.join(OUT,'tutorial-home-helper-poster.jpg'));
const stamp=t=>`00:${String(Math.floor(t/60)).padStart(2,'0')}:${String(t%60).padStart(2,'0')}.000`;
fs.writeFileSync(path.join(OUT,'tutorial-home-helper.vtt'),'WEBVTT\n\n'+subtitles.map(([a,b,s],i)=>`${i+1}\n${stamp(a)} --> ${stamp(b)}\n${s}\n`).join('\n'));
fs.writeFileSync(path.join(OUT,'tutorial-home-helper-chapters.json'),JSON.stringify({duration:DURATION,captioned:true,audio:false,chapters:[{time:0,title:'Tasks'},{time:21,title:'Design'},{time:39,title:'Record points'},{time:49,title:'Run tasks'}]},null,2));
console.log('Tutorial written and fully decode-checked:',path.join(OUT,'tutorial-home-helper.mp4'));
