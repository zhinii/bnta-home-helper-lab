import assert from 'node:assert/strict';
import {initHandCAD,buildHand,makePart,normalizeParts,buildLinkSTL,binarySTL} from './dist/studio/hand-cad.js';
await initHandCAD();
let checked=0;
function checkMesh(mesh,name,{components=1}={}){
 const {positions:p,indices:ix}=mesh;assert.ok(p.length&&ix.length,name+' nonempty');assert.equal(mesh.components,components,name+' components');
 assert.ok(mesh.volume>0,name+' volume');assert.ok([...p].every(Number.isFinite),name+' finite');
 assert.ok(Math.abs(mesh.bounds.min[2])<1e-6,name+' flat print bed');
 const weld=new Map(),ids=[];for(let i=0;i<p.length;i+=3){const key=[p[i],p[i+1],p[i+2]].join(',');if(!weld.has(key))weld.set(key,weld.size);ids.push(weld.get(key))}
 const edges=new Map();let volume=0;
 for(let i=0;i<ix.length;i+=3){const a=ix[i],b=ix[i+1],c=ix[i+2];assert.ok(a<p.length/3&&b<p.length/3&&c<p.length/3,name+' indices');
 const [ax,ay,az]=p.subarray(a*3,a*3+3),[bx,by,bz]=p.subarray(b*3,b*3+3),[cx,cy,cz]=p.subarray(c*3,c*3+3);
 const ux=bx-ax,uy=by-ay,uz=bz-az,vx=cx-ax,vy=cy-ay,vz=cz-az;assert.ok(Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)>1e-8,name+' nondegenerate');
 volume+=(ax*(by*cz-bz*cy)+ay*(bz*cx-bx*cz)+az*(bx*cy-by*cx))/6;
 for(const [s0,e0]of[[a,b],[b,c],[c,a]]){const s=ids[s0],e=ids[e0],key=s<e?`${s},${e}`:`${e},${s}`;const edge=edges.get(key)||{count:0,dir:0};edge.count++;edge.dir+=s<e?1:-1;edges.set(key,edge)}
 }
 for(const e of edges.values()){assert.equal(e.count,2,name+' watertight edge');assert.equal(e.dir,0,name+' winding')}
 assert.ok(Math.abs(volume-mesh.volume)<Math.max(.05,mesh.volume*2e-6),name+' volume agreement');
 const stl=binarySTL(mesh);assert.equal(stl.byteLength,84+50*ix.length/3,name+' STL bytes');assert.equal(new DataView(stl).getUint32(80,true),ix.length/3,name+' STL header');checked++;
}
function checkMount(mesh,name){
 const p=mesh.positions;
 for(const x of[-10,10]){let low=0,high=0;for(let i=0;i<p.length;i+=3){if(Math.abs(Math.hypot(p[i]-x,p[i+1])-2.25)<2e-5){if(Math.abs(p[i+2])<1e-6)low++;if(Math.abs(p[i+2]-5)<1e-6)high++}}assert.ok(low>=60&&high>=60,name+' complete protected hole');}
 for(let i=0;i<p.length;i+=3){if(p[i+1]<9.9)assert.ok(p[i+2]<=5+1e-6,name+' mount zone height')}
}
const blank=buildHand([]);checkMesh(blank,'blank mount');checkMount(blank,'blank mount');assert.equal(blank.valid,false);assert.throws(()=>buildHand([],{strict:true}),/Add/);
for(const type of ['box','cylinder','wedge','ring']){
 const m=buildHand([makePart(type,type)]);checkMesh(m,type);checkMount(m,type);assert.equal(m.valid,true);
 for(const angle of[-35,0,35]){
  const neck={...makePart('box','neck'),size:[20,40,6],position:[0,30,3]};
  const head={...makePart(type,'head'),size:[38,36,9],position:[0,50,4.5],rotation:[0,0,angle]};
  const m=buildHand([neck,head]);checkMesh(m,`${type} rotated ${angle}`);checkMount(m,`${type} rotated ${angle}`);assert.equal(m.valid,true);
 }
}
const neck={...makePart('box','neck'),size:[26,25,6],position:[0,22.5,3]};
const fingers=[-1,1].map((side,i)=>({...makePart('box',`finger-${i}`),size:[6,55,6],position:[side*10,55,3]}));
const fork=buildHand([neck,...fingers]);checkMesh(fork,'mirrored fingers');assert.equal(fork.valid,true);
const body={...makePart('box','floor'),size:[48,65,6],position:[0,42.5,3]};
const slot={...makePart('box','slot'),operation:'cut',size:[20,42,15],position:[0,58,4]};
const cutFork=buildHand([body,slot]);checkMesh(cutFork,'subtractive slot');assert.ok(cutFork.volume<buildHand([body]).volume);checkMount(cutFork,'subtractive slot');
const mountCut={...makePart('cylinder','protected cut'),operation:'cut',position:[0,0,2],size:[100,100,20]};
const cutNearMount=buildHand([body,mountCut]);checkMesh(cutNearMount,'protected mount cut',{components:2});checkMount(cutNearMount,'protected mount cut');assert.equal(cutNearMount.valid,false);
const loose={...makePart('box','loose'),position:[80,80,3]};const disconnected=buildHand([neck,loose]);checkMesh(disconnected,'disconnected preview',{components:2});assert.equal(disconnected.valid,false);assert.throws(()=>buildHand([neck,loose],{strict:true}),/separate/);
const below={...makePart('box','belowbed'),position:[0,30,-15]};const invisible=buildHand([below]);checkMesh(invisible,'clipped below bed');assert.equal(invisible.valid,false);
for(const length of[20,100,220])for(const width of[14,22,40]){const mesh=buildLinkSTL({length,width,thickness:8});checkMesh(mesh,`link ${length} ${width}`);assert.ok(Math.abs(mesh.bounds.max[1]-mesh.bounds.min[1]-(length+width))<1e-5);}
assert.throws(()=>normalizeParts([{type:'moving-gripper'}]),/unknown/);
const normalized=normalizeParts([{type:'box',position:[NaN,Infinity,-900],size:[0,900,NaN],rotation:[900,-900,NaN]}])[0];assert.deepEqual(normalized.size,[1,220,6]);assert.deepEqual(normalized.rotation,[180,-180,0]);assert.equal(normalized.position[2],-100);
console.log(`PASS: ${checked} hand/link meshes; additive/subtractive geometry, protected interface, rotations, disconnected rejection, finite imports, watertight STL and binary export.`);
