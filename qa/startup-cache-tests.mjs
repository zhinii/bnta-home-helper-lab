import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

// Model a returning browser that still has the pre-fix files cached under the
// old URLs. New HTML alone must be enough to load the corrected dependency chain.
const base='https://example.test/bnta-home-helper-lab/';
const stalePaths=new Set(['home/main.js','home/world.js','studio/batch-scene.js','vendor/OrbitControls.js','vendor/BufferGeometryUtils.js']);
const version='home-startup-2';
const placementVersion='home-placement-1';
const auditVersion='home-grip-audit-1';
const auditPaths=new Set(["home/arm-diagram.js", "home/design-plan.js", "home/design-workcell.js", "home/engine.js", "home/main.js", "home/project.js", "home/sequence-run.js", "home/task-sequence.js", "home/tcp-guide.js", "home/teaching-preview.js", "home/workflow.js", "studio/gripper.js", "studio/placement.js", "studio/robot.js", "studio/simulation.js"]);
for(const file of auditPaths)stalePaths.add(file);
const placementPaths=new Set(['home/main.js','home/world.js','home/engine.js','home/sequence-run.js','home/teaching-preview.js','home/task-drawings.js','home/placement-region.js','studio/simulation.js']);
for(const file of placementPaths)stalePaths.add(file);
async function link(entry){
 const modules=new Map(),requests=[];
 function get(url){
  if(modules.has(url))return modules.get(url);
  const parsed=new URL(url),relative=parsed.pathname.slice(new URL(base).pathname.length);
  let code=fs.readFileSync(path.join('dist',relative),'utf8');
  const stale=!parsed.search&&stalePaths.has(relative);
  if(stale){
   code=code.replaceAll('?v='+version,'').replaceAll('?v='+placementVersion,'').replaceAll('?v='+auditVersion,'');
   if(relative.startsWith('vendor/'))code=code.replace("from './three.module.js'","from 'three'");
  }
  requests.push({relative,stale,search:parsed.search});
  const module=new vm.SourceTextModule(code,{identifier:url});modules.set(url,module);return module;
 }
 await get(entry).link((specifier,referrer)=>{
  if(!specifier.startsWith('.'))throw new Error(`Failed to resolve module specifier "${specifier}"`);
  return get(new URL(specifier,referrer.identifier).href);
 });
 return requests;
}
await assert.rejects(link(new URL('home/main.js',base).href),/Failed to resolve module specifier "three"/);
const html=fs.readFileSync('dist/index.html','utf8');
const entry=html.match(/import\('([^']+)'\)/)[1];
const requests=await link(new URL(entry,base).href);
assert(requests.length>40);
for(const relative of stalePaths){
 const requested=requests.filter(r=>r.relative===relative);assert(requested.length,`${relative} is in the loaded application`);
 assert(requested.every(r=>!r.stale&&r.search==='?v='+(auditPaths.has(relative)?auditVersion:placementPaths.has(relative)?placementVersion:version)),`${relative} must bypass its old cached URL`);
}
console.log('PASS reproduced the reported three-specifier failure with old cached URLs; new HTML links all application modules without using any affected stale file.');
