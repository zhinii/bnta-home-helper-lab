import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

// Active package → pot → bin app. Historical studio/Hutong suites have separate
// scene assumptions and are not a substitute for these checks.
const cwd=fileURLToPath(new URL('../',import.meta.url));
const suites=[
 'home-builder-tests.mjs','home-workflow-tests.mjs','home-design-plan-tests.mjs',
 'home-arm-diagram-tests.mjs','home-design-workcell-tests.mjs','home-gripper-tests.mjs',
 'home-gripper-failure-tests.mjs','home-task-drawings-tests.mjs',
 'qa/attempt-progression-tests.mjs','qa/task-sequence-tests.mjs','qa/startup-tests.mjs',
 'qa/startup-cache-tests.mjs','qa/gravity-camera-tests.mjs','qa/chase-camera-tests.mjs',
 'qa/placement-success-tests.mjs','qa/gripper-audit-tests.mjs',
 'qa/teaching-preview-tests.mjs','qa/task-sequence-physics.mjs'
];
let failed=0;
for(const suite of suites){
 const flags=suite.includes('startup-cache')?['--experimental-vm-modules']:[];
 const result=spawnSync(process.execPath,[...flags,suite],{cwd,encoding:'utf8'});
 const pass=result.status===0;console.log(`${pass?'PASS':'FAIL'} ${suite}`);
 if(!pass){failed++;console.error(result.error||result.stdout+result.stderr);}
}
console.log(`${suites.length-failed}/${suites.length} current Home Helper suites passed.`);
process.exitCode=failed?1:0;
