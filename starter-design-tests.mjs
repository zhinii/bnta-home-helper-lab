import assert from 'node:assert/strict';
import test from 'node:test';
import {DEFAULT_DESIGN} from './dist/studio/robot.js';
import {compactStarter,mobileStarter,isUntouchedStarter,refreshStarter} from './dist/studio/starter-design.js';
import {createProject,normalizeProject,parseProject,serializeProject,ProjectStore,createAttempt,projectFingerprint} from './dist/studio/project-store.js';
import {initHandCAD,buildLinkSTL,binarySTL,makePart} from './dist/studio/hand-cad.js';
const copy=value=>JSON.parse(JSON.stringify(value));
class MemoryStorage{
 constructor(){this.values=new Map()}
 getItem(key){return this.values.get(key)??null}
 setItem(key,value){this.values.set(key,value)}
}
function chosenProject(mobile=false){
 const p=createProject();p.flow={step:'base',furthest:2,roomChosen:true,taskSeen:true,baseChosen:true,basePlaced:false};
 p.base={...p.base,mobile,x:17,z:-8,y:mobile?0:75,yaw:22,supportId:mobile?'floor':'dining-table'};
 return p;
}

test('slim fixed and mobile starters keep their exact dimensions through download, import and device save',()=>{
 for(const mobile of[false,true]){
  const p=chosenProject(mobile);p.joints=mobile?mobileStarter():compactStarter();p.base.profile=mobile?'standard':'compact';
  const dimensions=p.joints.map(({id,length,width,angle,axis})=>({id,length,width,angle,axis}));
  assert.ok(dimensions.every(j=>j.width===(mobile?10:8)));
  const exported=parseProject(serializeProject(p));
  assert.deepEqual(exported.joints.map(({id,length,width,angle,axis})=>({id,length,width,angle,axis})),dimensions);
  assert.deepEqual(exported.base,p.base);
  const storage=new MemoryStorage(),store=new ProjectStore(storage);assert.equal(store.save(exported).status,'saved');
  const restored=new ProjectStore(storage).load();assert.equal(restored.status,'saved');
  assert.deepEqual(restored.project.joints,p.joints);assert.deepEqual(restored.project.base,p.base);
  assert.equal(projectFingerprint(restored.project),projectFingerprint(p));
  const tooNarrow=copy(p);tooNarrow.joints[0].width=7.9;
  assert.throws(()=>normalizeProject(tooNarrow),/unsupported dimensions/,'the lower width bound remains enforced');
 }
});

test('only untouched, already-chosen starter drafts migrate; placement and all unrelated project fields survive',()=>{
 for(const mobile of[false,true])for(const oldJoints of[copy(DEFAULT_DESIGN.joints),compactStarter().map(j=>({...j,width:14})),compactStarter(),mobileStarter()]){
  const p=chosenProject(mobile);p.joints=oldJoints;p.name='Keep my title';p.reflection='Thinking about reach';
  // Different key insertion order after an import must not disguise an untouched starter.
  p.joints=p.joints.map(j=>Object.fromEntries(Object.entries(j).reverse()));
  const before=copy(p);assert.equal(isUntouchedStarter(p),true);assert.equal(refreshStarter(p),true);
  assert.deepEqual(p.joints,mobile?mobileStarter():compactStarter());
  const expected={...before,joints:copy(p.joints),base:{...before.base,...(!mobile?{profile:'compact'}:{})}};
  assert.deepEqual(p,expected,'migration may only replace an untouched starter and choose its compact mount');
 }
 const unchosen=chosenProject();unchosen.flow.baseChosen=false;const before=copy(unchosen);
 assert.equal(refreshStarter(unchosen),false);assert.deepEqual(unchosen,before,'no robot should be selected by migration');
});

test('each student joint edit and any recorded work blocks starter migration without losing design data',()=>{
 const alterations=[
  p=>p.joints[0].length+=1,p=>p.joints[0].width+=1,p=>p.joints[0].angle+=1,
  p=>p.joints[0].axis='z',p=>p.joints[0].id='student-joint',p=>p.joints[0].name='My base',
  p=>p.joints[0].min+=1,p=>p.joints[0].max-=1,p=>p.joints.push({...p.joints[0],id:'extra'}),
  p=>p.joints.pop(),p=>p.parts.push(makePart('box','student-tool')),
  p=>p.poses.push({id:'saved',type:'pose',duration:2,angles:p.joints.map(j=>j.angle)}),
  p=>p.program.push({id:'wait',type:'wait',duration:2}),
  p=>p.attempts.push(createAttempt(p,{success:false,collisions:1,drops:0,elapsed:2})),
 ];
 for(const mutate of alterations){
  const p=chosenProject();p.joints=compactStarter().map(j=>({...j,width:14}));mutate(p);const before=copy(p);
  assert.equal(isUntouchedStarter(p),false);assert.equal(refreshStarter(p),false);assert.deepEqual(p,before);
 }
});

test('starter factories never share mutable joints with another project or the original defaults',()=>{
 const original=copy(DEFAULT_DESIGN),a=compactStarter(),b=compactStarter(),c=mobileStarter(),d=mobileStarter();
 a[1].length=111;c[2].width=37;
 assert.equal(b[1].length,35);assert.equal(d[2].width,10);assert.deepEqual(DEFAULT_DESIGN,original);
});

await initHandCAD();
test('8 and 10 mm printable links export at true selected width with intact through-holes and closed geometry',()=>{
 for(const width of[8,10])for(const length of[20,35,220]){
  const mesh=buildLinkSTL({length,width,thickness:8});
  assert.equal(mesh.parameters.width,width);assert.equal(mesh.components,1);assert.ok(mesh.volume>0);
  assert.ok(Math.abs(mesh.bounds.max[0]-mesh.bounds.min[0]-width)<1e-5);
  assert.ok(Math.abs(mesh.bounds.max[1]-mesh.bounds.min[1]-(length+width))<1e-5);
  assert.equal(mesh.bounds.min[2],0);
  for(const y of[0,length]){
   let bottom=0,top=0;
   for(let i=0;i<mesh.positions.length;i+=3){
    const [x,py,z]=mesh.positions.subarray(i,i+3);
    if(Math.abs(Math.hypot(x,py-y)-2.75)<2e-5){if(Math.abs(z)<1e-6)bottom++;if(Math.abs(z-8)<1e-6)top++}
   }
   assert.ok(bottom>=48&&top>=48,'both Ø5.5 mm bores remain open through the full link');
  }
  // Inspect the actual binary export, so a correct parameter label cannot mask a width clamp.
  const buffer=binarySTL(mesh),view=new DataView(buffer),triangles=view.getUint32(80,true),edges=new Map();let minX=Infinity,maxX=-Infinity;
  assert.equal(buffer.byteLength,84+triangles*50);
  for(let t=0;t<triangles;t++){
   const points=[];
   for(let v=0;v<3;v++){
    const offset=84+t*50+12+v*12,point=[0,1,2].map(k=>view.getFloat32(offset+k*4,true));
    assert.ok(point.every(Number.isFinite));minX=Math.min(minX,point[0]);maxX=Math.max(maxX,point[0]);points.push(point.join(','));
   }
   for(let v=0;v<3;v++){const pair=[points[v],points[(v+1)%3]].sort(),key=pair.join('|');edges.set(key,(edges.get(key)||0)+1)}
  }
  assert.ok(Math.abs(maxX-minX-width)<1e-5,'binary STL width must equal the selected narrow width');
  for(const count of edges.values())assert.equal(count,2,'narrow-link STL remains watertight');
 }
});
