import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {TASKS,SPEEDS,sampleClip,createPlaybackClock} from '../dist/present/playback.js';
const root=fileURLToPath(new URL('../',import.meta.url));
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const manifest=read('presentation-recordings/manifest.json');
test('all seven students have all three complete recordings, without design truncation',()=>{
 assert.equal(manifest.students.length,7);
 assert.deepEqual(read('dist/present/data/manifest.json'),manifest);
 for(const entry of manifest.students){
  const source=read(`presentation-recordings/${entry.file}`),data=read(`dist/present/data/${entry.file}`);
  assert.equal(data.name,entry.name);
  for(const id of TASKS){
   const clip=data.tasks[id],original=source.tasks[id];
   assert.deepEqual(clip.design,original.design);assert.deepEqual(clip.savedResult,original.savedResult);
   assert.equal(clip.moves.length,original.moves.length);
   assert.deepEqual(clip.moves.map(m=>m.angles),original.moves.map(m=>m.angles));
   assert.deepEqual(clip.moves.map(m=>m.grip),original.moves.map(m=>m.grip));
   assert.equal(clip.timeline.filter(s=>!s.hold).length,original.moves.length);
   assert(clip.frames.length>100);assert.equal(clip.frames[0][0],0);assert(Math.abs(clip.frames.at(-1)[0]-clip.duration)<.00001);
   for(let i=0;i<clip.frames.length;i++){assert(clip.frames[i].every(Number.isFinite));if(i)assert(clip.frames[i][0]>clip.frames[i-1][0]);}
   const start=sampleClip(clip,0),end=sampleClip(clip,clip.duration);
   assert.deepEqual(start.pose,clip.startPose);assert.deepEqual(end.pose,clip.moves.at(-1));assert.equal(end.moveIndex,clip.moves.length-1);
   for(let t=0;t<clip.duration;t+=.37){const s=sampleClip(clip,t);assert(s.pose.angles.every(Number.isFinite));assert(s.objectPose.position.every(Number.isFinite));assert(Math.abs(Math.hypot(...s.objectPose.quaternion)-1)<.0001);}
  }
 }
 assert.equal(read('dist/present/data/jefferson.json').tasks.parcel.design.joints.length,13);
 assert.equal(read('dist/present/data/mia.json').tasks.bin.moves.length,1321);
 // This recording has no Close command. Do not invent one to make it pass.
 assert(read('dist/present/data/angela.json').tasks.plant.moves.every(m=>m.grip==='open'));
});
test('speed, pause, restart and seeking are deterministic and leave recordings unchanged',()=>{
 const clip=read('dist/present/data/mia.json').tasks.bin,before=JSON.stringify(clip);
 for(const speed of SPEEDS){
  const clock=createPlaybackClock(clip.duration);clock.setSpeed(speed);clock.play();clock.step(2);assert.equal(clock.time,2*speed);
  clock.pause();clock.step(10);assert.equal(clock.time,2*speed);clock.seek(clip.duration*.7);
  assert.equal(clock.playing,false);assert.deepEqual(sampleClip(clip,clock.time),sampleClip(clip,clip.duration*.7));
  clock.play();clock.step(10000);assert(clock.ended);assert.equal(clock.playing,false);assert.equal(clock.time,clip.duration);
  assert.deepEqual(sampleClip(clip,clock.time).pose,clip.moves.at(-1));clock.play();assert.equal(clock.time,0);assert(clock.playing);
 }
 assert.equal(JSON.stringify(clip),before);
 const c=createPlaybackClock(10);assert.throws(()=>c.setSpeed(0));c.seek(-1);assert.equal(c.time,0);c.seek(999);assert(c.ended);
 const fractional=createPlaybackClock(43.3833333333333);fractional.seek(43.383333333333);assert(fractional.ended);fractional.play();assert.equal(fractional.time,0);
});
test('presentation module graph is local, cache-consistent and does not load a physics engine',async()=>{
 const modules=new Map(),files=new Set();
 function module(url){if(modules.has(url.href))return modules.get(url.href);const filename=fileURLToPath(url);files.add(filename);const source=fs.readFileSync(filename,'utf8');const m=new vm.SourceTextModule(source,{identifier:url.href});modules.set(url.href,m);return m;}
 const main=module(new URL('../dist/present/main.js',import.meta.url));
 await main.link((name,referrer)=>{assert(name.startsWith('.'),`bare import ${name}`);return module(new URL(name,referrer.identifier));});
 assert(files.size>10);assert(![...files].some(f=>/rapier|hand-cad|simulation\.js/.test(f)));
 const html=fs.readFileSync(path.join(root,'dist/present/index.html'),'utf8');assert.match(html,/step="any"/);assert(!/data-grip|teachAngle|Save project/.test(html));
});
