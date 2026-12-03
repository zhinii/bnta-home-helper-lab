// Keep the original garden integration entry point on the current, scale-correct scene fixture.
// The complete kitchen, bedroom, classroom and garden suite is mission-integration-tests.mjs.
import fs from 'node:fs';
import { fixtures, runMission, assertCompleted, assertMobileChallenge } from './mission-integration-tests.mjs';

const design = fixtures.garden;
const result = await runMission(design, { trace: process.argv.includes('--trace') });
assertCompleted(result);
assertMobileChallenge(design,result);
console.log('PASS: printable CSG fork + articulated robot + timed program + furnished, scale-correct garden; omni-wheel base carries the pot sideways across the garden, then releases it upright with no drops or unwanted collisions.');
console.log(JSON.stringify({ elapsed: result.physics.elapsed, finalPosition: result.object.position, joints: design.joints.length, handShapes: design.parts.length, handTriangles: result.handTriangles, baseTravel: result.baseTravel, maxBaseDisplacement: result.maxBaseDisplacement, carriedBaseStrafe: result.carriedBaseStrafe }));

if (process.argv.includes('--write-fixture')) {
  const target = '/workspace/shared/robot-studio-qa.robot.json';
  fs.writeFileSync(target, JSON.stringify(design, null, 2));
  console.log(`Wrote QA fixture ${target}`);
}
