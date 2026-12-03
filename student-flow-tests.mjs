import assert from 'node:assert/strict';
import test from 'node:test';
import { FLOW_STEPS, stepIndex, normalizeFlow, stepGate, hasMovement } from './dist/studio/student-flow.js';
import { createProject, normalizeProject, parseProject, serializeProject, projectFingerprint, createAttempt, resultMatchesProject } from './dist/studio/project-store.js';
import { makePart } from './dist/studio/hand-cad.js';

const clone = value => JSON.parse(JSON.stringify(value));
function chosenProject() {
  const project = createProject();
  project.flow = { step: 'arm', furthest: 3, roomChosen: true, taskSeen: true, baseChosen: true, basePlaced: true };
  return project;
}
function readyProject() {
  const project = chosenProject();
  project.parts = [makePart('box', 'student-shape')];
  project.program = [{ id: 'move-1', type: 'joint', jointId: project.joints[0].id, angle: 30, duration: 2 }];
  project.flow = { ...project.flow, step: 'test', furthest: 6 };
  return project;
}

test('a fresh project reveals only the room decision, including after save/reload', () => {
  const project = createProject();
  assert.deepEqual(project.flow, { step: 'room', furthest: 0, roomChosen: false, taskSeen: false, baseChosen: false, basePlaced: false });
  assert.deepEqual(parseProject(serializeProject(project)).flow, project.flow);
  assert(stepGate('room', project).allowed);
  for (const step of FLOW_STEPS.slice(1)) assert.deepEqual(stepGate(step, project), { allowed: false, reasonKey: 'chooseRoom' });
});

test('room, task and base choices unlock exactly the next relevant decision', () => {
  const project = createProject();
  project.flow = { ...project.flow, roomChosen: true, step: 'task', furthest: 1 };
  assert(stepGate('task', project).allowed);
  assert.equal(stepGate('base', project).reasonKey, 'seeTask');
  assert.equal(stepGate('arm', project).reasonKey, 'seeTask');
  project.flow.taskSeen = true;
  assert(stepGate('base', project).allowed);
  assert.equal(stepGate('arm', project).reasonKey, 'chooseBase');
  project.flow.baseChosen = true;
  assert.equal(stepGate('arm', project).reasonKey, 'placeBase');
  project.flow.basePlaced = true;
  assert(stepGate('arm', project).allowed);
  assert(stepGate('hand', project).allowed);
});

test('the tool and test steps explain missing requirements without silently skipping them', () => {
  const project = chosenProject();
  project.joints = [];
  assert.equal(stepGate('hand', project).reasonKey, 'addJoint');
  project.joints = createProject().joints;
  assert.equal(stepGate('program', project).reasonKey, 'designTool');
  project.parts = [makePart('box', 'loose-shape')];
  assert.equal(stepGate('program', project, { handPending: true }).reasonKey, 'geometryUpdating');
  assert.equal(stepGate('program', project).reasonKey, 'connectTool');
  assert(stepGate('program', project, { handValid: true }).allowed);
  assert.equal(stepGate('test', project, { handValid: true, programValid: true }).reasonKey, 'addMovement');
  project.program = [{ id: 'bad-move', type: 'joint', jointId: 'j1', angle: 40, duration: 0 }];
  assert.equal(stepGate('test', project, { handValid: true, programValid: false }).reasonKey, 'fixProgram');
  project.program[0].duration = 2;
  assert(stepGate('test', project, { handValid: true, programValid: true }).allowed);
});

test('waiting and empty repeat groups do not stand in for a movement sequence', () => {
  const project = readyProject();
  project.program = [{ id: 'loop', type: 'repeat', count: 2, steps: [{ id: 'pause', type: 'wait', duration: 1 }] }];
  assert.equal(hasMovement(project.program), false);
  assert.equal(stepGate('test', project, { handValid: true, programValid: true }).reasonKey, 'addMovement');
  project.program[0].steps.push({ id: 'drive', type: 'drive', distance: 20, duration: 2 });
  assert(hasMovement(project.program));
  assert(stepGate('test', project, { handValid: true, programValid: true }).allowed);
});

test('legacy empty autosaves restart the walkthrough while preserving customized arm data', () => {
  const legacy = createProject();
  delete legacy.flow;
  legacy.joints[0].length = 95;
  legacy.base.x = 50;
  const restored = normalizeProject(legacy);
  assert.equal(restored.flow.step, 'room');
  assert.equal(restored.flow.furthest, 0);
  assert.equal(restored.joints[0].length, 95);
  assert.equal(restored.base.x, 50);
  assert.equal(projectFingerprint(restored), projectFingerprint(legacy));
});

test('legacy work resumes near its last useful editing step without losing any design', () => {
  const oldTool = chosenProject();
  delete oldTool.flow;
  oldTool.parts = [makePart('box', 'legacy-tool')];
  const tool = normalizeProject(oldTool);
  assert.deepEqual(tool.flow, { step: 'hand', furthest: 4, roomChosen: true, taskSeen: true, baseChosen: true, basePlaced: true });
  const oldProgram = readyProject();
  delete oldProgram.flow;
  const program = normalizeProject(oldProgram);
  assert.deepEqual(program.flow, { step: 'program', furthest: 6, roomChosen: true, taskSeen: true, baseChosen: true, basePlaced: true });
  assert.deepEqual(program.parts, oldProgram.parts);
  assert.deepEqual(program.program, oldProgram.program);
  assert.equal(projectFingerprint(program), projectFingerprint(oldProgram));
});

test('visited earlier steps survive reload without resetting later design work', () => {
  const project = readyProject();
  project.flow.step = 'base';
  const restored = parseProject(serializeProject(project));
  assert.equal(restored.flow.step, 'base');
  assert.equal(restored.flow.furthest, 6);
  assert.deepEqual(restored.program, project.program);
  assert.deepEqual(restored.parts, project.parts);
});

test('malformed or contradictory flow metadata cannot strand the student in a future step', () => {
  const project = readyProject();
  const broken = { step: 'test', furthest: 999, roomChosen: false, taskSeen: true, baseChosen: true, basePlaced: true };
  assert.deepEqual(normalizeFlow(broken, project), { step: 'room', furthest: 0, roomChosen: false, taskSeen: false, baseChosen: false, basePlaced: false });
  const missingBase = normalizeFlow({ ...broken, roomChosen: true, taskSeen: true, baseChosen: false, basePlaced: false }, project);
  assert.equal(missingBase.step, 'base');
  assert.equal(missingBase.furthest, 2);
  assert.equal(stepIndex('constructor'), -1);
  assert.equal(stepGate('constructor', project).reasonKey, 'unknownStep');
  const inherited = Object.create({ step: 'test', roomChosen: true });
  assert.deepEqual(normalizeFlow(inherited, createProject()), createProject().flow);
});

test('changing walkthrough progress preserves the exact tested-design fingerprint and snapshot', () => {
  const project = readyProject(), before = projectFingerprint(project);
  const attempt = createAttempt(project, { success: true, elapsed: 8, collisions: 0, drops: 0 });
  project.flow = { ...project.flow, step: 'room', furthest: 6 };
  assert.equal(projectFingerprint(project), before);
  assert(resultMatchesProject(project, attempt));
  assert.equal(projectFingerprint(attempt.snapshot), before);
  assert.equal(attempt.snapshot.flow.step, 'test');
  const restored = normalizeProject({ ...project, attempts: [attempt] });
  assert.equal(restored.flow.step, 'room');
  assert.equal(restored.attempts[0].snapshot.flow.step, 'test');
  assert(resultMatchesProject(restored, restored.attempts[0]));
});

test('choosing a different room can reset decisions without erasing the student tool or program', () => {
  const project = readyProject(), design = clone({ parts: project.parts, program: project.program, joints: project.joints });
  project.scenario = 'garden';
  project.flow = { step: 'task', furthest: 1, roomChosen: true, taskSeen: false, baseChosen: false, basePlaced: false };
  const restored = normalizeProject(project);
  assert.deepEqual({ parts: restored.parts, program: restored.program, joints: restored.joints }, design);
  assert.equal(restored.flow.step, 'task');
  assert.equal(stepGate('program', restored, { handValid: true }).reasonKey, 'seeTask');
});


test('explicit placement is required and survives reload, while old chosen bases stay placed', () => {
  const project = chosenProject();
  project.flow = { ...project.flow, basePlaced: false, step: 'test', furthest: 6 };
  const unplaced = normalizeProject(project);
  assert.equal(unplaced.flow.step, 'base');
  assert.equal(unplaced.flow.furthest, 2);
  assert.equal(stepGate('arm', unplaced).reasonKey, 'placeBase');
  unplaced.flow.basePlaced = true;
  unplaced.flow.step = 'arm';
  assert.equal(parseProject(serializeProject(unplaced)).flow.basePlaced, true);
  delete project.flow.basePlaced;
  const legacy = normalizeProject(project);
  assert.equal(legacy.flow.basePlaced, true);
  assert.equal(legacy.flow.step, 'test');
});
