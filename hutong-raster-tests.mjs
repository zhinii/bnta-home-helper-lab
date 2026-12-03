import assert from 'node:assert/strict';
import {rasterTriangle} from './dist/home/raster.js';
const w=40,h=40,buffer=()=>({p:new Uint8ClampedArray(w*h*4),d:new Float64Array(w*h).fill(Infinity)});
const tri=z=>[{x:2,y:2,z},{x:36,y:2,z},{x:2,y:36,z}],red=[255,0,0],blue=[0,0,255];
const draw=(b,t,c,alpha=1,write=true)=>rasterTriangle(b.p,b.d,w,h,...t,c,alpha,write);
const a=buffer(),b=buffer();draw(a,tri(.7),red);draw(a,tri(.1),blue);draw(b,tri(.1),blue);draw(b,tri(.7),red);assert.deepEqual(a.p,b.p);assert.equal(a.p[(8*w+8)*4+2],255);
// Intersecting sloped triangles require per-pixel depth, not average face sorting.
const c=buffer(),d=buffer(),s=tri(.2);s[1].z=.8;draw(c,s,red);draw(c,tri(.5),blue);draw(d,tri(.5),blue);draw(d,s,red);assert.deepEqual(c.p,d.p);assert.equal(c.p[(5*w+5)*4],255);assert.equal(c.p[(5*w+29)*4+2],255);
const e=buffer();draw(e,[...tri(.2)].reverse(),red);assert.equal(e.p[(8*w+8)*4],255);draw(e,tri(.1),blue,.5,false);assert.equal(e.d[8*w+8],.2);assert.ok(Math.abs(e.p[(8*w+8)*4]-128)<=1);
const f=buffer();draw(f,[{x:0,y:0,z:0},{x:0,y:0,z:0},{x:0,y:0,z:0}],red);assert.equal(f.p.reduce((a,b)=>a+b,0),0);
console.log('PASS depth order, intersecting faces, reversed winding, transparent guide depth and degenerate triangles.');
