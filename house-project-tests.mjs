import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createProject,normalizeProject,makeMove,validateMoves} from './dist/home/project.js';
import {HOME_TASKS,HOME_COLLIDERS} from './dist/home/world-data.js';
import {createHome} from './dist/home/world.js';
const legacy=JSON.parse(fs.readFileSync('qa/hutong-balanced.robot.json','utf8'));
const migrated=normalizeProject(legacy);
assert.equal(migrated.stage,'intro');assert.equal(migrated.basePlaced,false);assert.deepEqual(migrated.results,{});assert.equal(migrated.design.parts.length,legacy.design.parts.length);assert(Object.values(migrated.programs).every(p=>p.length===0));
const project=createProject();project.design=migrated.design;project.baseChosen=true;project.basePlaced=true;project.stage='program';
project.programs.bin=[makeMove({base:project.design.base,angles:project.design.joints.map(j=>j.angle)},'First point')];
assert.equal(validateMoves(project.design,project.programs.bin).valid,true);assert.equal(normalizeProject(project).programs.bin[0].name,'First point');
for(const invalid of [NaN,Infinity,undefined]){const raw=structuredClone(project);raw.programs.bin[0].base.x=invalid;assert.throws(()=>normalizeProject(raw));}
const home=createHome();assert.deepEqual(Object.keys(home.objects).sort(),HOME_TASKS.map(t=>t.id).sort());
for(const t of HOME_TASKS){assert.deepEqual(home.objects[t.id].position.toArray(),t.source);assert(t.instruction&&t.cue);}
for(const c of HOME_COLLIDERS){assert(c.size.every(v=>v>0));assert(c.center.every(Number.isFinite));}
assert.equal(HOME_TASKS.filter(t=>t.mission==='deliver').length,2);
assert(HOME_TASKS.findIndex(t=>t.id==='door')<HOME_TASKS.findIndex(t=>t.id==='parcel'));
home.dispose();console.log('PASS house project roundtrip, safe legacy design import, invalid points, scene objects and task order.');

const beforeRoundArm=JSON.parse(fs.readFileSync('qa/house-reference.robot.json','utf8'));
beforeRoundArm.sceneFingerprint='old-flat-arm-version';
const retest=normalizeProject(beforeRoundArm);
assert.deepEqual(retest.design,beforeRoundArm.design,'Geometry revision preserves the student robot');
assert.deepEqual(retest.programs,beforeRoundArm.programs,'Geometry revision preserves recorded movement points');
assert.deepEqual(retest.results,{},'Updated collision geometry invalidates old success proofs');
assert.match(retest.notice,/Test the package, pot and bin/);
console.log('PASS round-arm migration preserves design and programs and requests a physical retest.');
