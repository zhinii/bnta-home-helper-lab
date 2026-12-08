import assert from 'node:assert/strict';
import {drawingFacts,taskDrawing,DRAWING_TASKS} from './dist/home/task-drawings.js';
import {placementRegion} from './dist/home/placement-region.js';
import {HOME_TASKS,HOME_COLLIDERS} from './dist/home/world-data.js';
for(const id of DRAWING_TASKS){const f=drawingFacts(id),t=HOME_TASKS.find(t=>t.id===id);assert.deepEqual([f.width,f.height,f.depth],t.scenario.objectDimensions);assert.equal(f.sourceHeight,t.scenario.sourceSurfaceY);assert.equal(f.targetHeight,t.scenario.targetSurfaceY);for(const view of ['top','side']){const s=taskDrawing(id,view);assert(s.includes('aria-label='));assert(!/undefined|NaN/.test(s));}if(id!=='bin'){const shelf=HOME_COLLIDERS.find(c=>c.name===(id==='plant'?'flower shelf top':'parcel shelf top'));assert.deepEqual(f.shelf,{width:shelf.size[0],depth:shelf.size[2]});assert.deepEqual(f.clear,[placementRegion(t).size[0],placementRegion(t).size[2]]);assert(taskDrawing(id).includes(`${f.targetHeight} cm`));}}
assert(taskDrawing('plant').includes('50 cm'));assert(taskDrawing('plant').includes('85 cm'));assert(taskDrawing('parcel','top').includes('110 cm'));assert(taskDrawing('bin').includes('40 cm'));
console.log('PASS six task drawings: scene dimensions, source/destination heights, shelf footprints and accessible descriptions.');
