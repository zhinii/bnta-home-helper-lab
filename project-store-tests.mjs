import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_DESIGN } from './dist/studio/robot.js';
import { SCENARIOS } from './dist/studio/environments.js';
import { makePart } from './dist/studio/hand-cad.js';
import { PROJECT_VERSION, MAX_PROJECT_BYTES, PROJECT_LIMITS, STORAGE_KEY, createProject, normalizeProject, parseProject, serializeProject, projectFingerprint, createAttempt, resultMatchesProject, ProjectStore, sceneRevision } from './dist/studio/project-store.js';

const copy = value => JSON.parse(JSON.stringify(value));
class MemoryStorage {
  constructor(entries = []) { this.values = new Map(entries); this.writes = []; this.failWrite = null; this.failRead = false; }
  getItem(key) { if (this.failRead) throw new Error('Storage permission denied'); return this.values.get(key) ?? null; }
  setItem(key, value) { if (this.failWrite?.(key, value)) throw new Error('Storage quota exceeded'); this.values.set(key, value); this.writes.push(key); }
}
function project(overrides = {}) { return { ...createProject(), ...overrides }; }
function draftProgram() {
  return [
    { id: 'wait-zero', type: 'wait', duration: 0 },
    { id: 'wait-negative', type: 'wait', duration: -1 },
    { id: 'wait-empty', type: 'wait', duration: null },
    { id: 'repeat-zero', type: 'repeat', count: 0, steps: [] },
    { id: 'repeat-excess', type: 'repeat', count: 21, steps: [{ id: 'jmove', type: 'joint', jointId: 'j2', angle: null, duration: 0 }] },
    { id: 'repeat-empty', type: 'repeat', count: null, steps: [] },
  ];
}

test('unfinished numeric programs round-trip as drafts through v2 import, download, storage and reload', () => {
  const raw = project({ version: 2, program: draftProgram() }); delete raw.sceneRevision;
  const loaded = normalizeProject(raw);
  assert.equal(loaded.version, PROJECT_VERSION);
  assert.equal(loaded.sceneRevision, 0);
  assert.equal(loaded.migrationNotice, 'scene-updated');
  assert.deepEqual(loaded.program, draftProgram());
  assert.deepEqual(parseProject(serializeProject(loaded)).program, loaded.program);
  const storage = new MemoryStorage(), store = new ProjectStore(storage);
  assert.equal(store.save(loaded).status, 'saved');
  const restored = new ProjectStore(storage).load();
  assert.equal(restored.status, 'saved');
  assert.deepEqual(restored.project.program, loaded.program);
});

test('supported base and taught-pose coordinates are never silently clamped', () => {
  const p = project({ base: { x: 260, y: 0, z: 220, yaw: -370, mobile: true, profile: 'standard', supportId: 'floor' }, program: [{ id: 'pose1', type: 'pose', label: 'Edge pose', duration: 2, angles: [0, 30, -30, 0], base: { x: -260, y: 0, z: -225, yaw: 370, mobile: true, profile: 'standard', supportId: 'floor' } }] });
  const restored = parseProject(serializeProject(p));
  assert.deepEqual(restored.base, p.base);
  assert.deepEqual(restored.program[0].base, p.program[0].base);
});

test('structurally invalid imports throw before mutating the current student work', () => {
  const current = project({ name: 'Keep my design' }), untouched = copy(current);
  const invalid = [];
  for (const axis of ['constructor', '__proto__', 'toString', 'xy', {}, null]) { const p = copy(current); p.joints[0].axis = axis; invalid.push(p); }
  invalid.push(project({ scenario: 'constructor' }), project({ version: 999 }), project({ program: [{ type: 'fetch', url: 'https://example.invalid' }] }), project({ base: { mobile: 'true' } }));
  invalid.push(JSON.parse('{"version":3,"__proto__":{"polluted":true}}'));
  const invalidPart = makePart(); invalidPart.type = 'constructor'; invalid.push(project({ parts: [invalidPart] }));
  const badSize = makePart(); badSize.size = [1, {}, 3]; invalid.push(project({ parts: [badSize] }));
  const duplicateJoint = copy(current); duplicateJoint.joints[1].id = duplicateJoint.joints[0].id; invalid.push(duplicateJoint);
  const badInstruction = project({ program: [{ id: 'w', type: 'wait', duration: { value: 1 } }] }); invalid.push(badInstruction);
  for (const item of invalid) assert.throws(() => normalizeProject(item));
  assert.deepEqual(current, untouched);
  assert.equal({}.polluted, undefined);
});

test('plain-object whitelists and resource limits reject hostile structures', () => {
  assert.throws(() => normalizeProject(new Date()));
  assert.throws(() => parseProject('{broken'));
  assert.throws(() => parseProject(' '.repeat(MAX_PROJECT_BYTES + 1)));
  assert.throws(() => normalizeProject(project({ program: Array.from({ length: PROJECT_LIMITS.blocks + 1 }, (_, i) => ({ id: String(i), type: 'wait', duration: 1 })) })));
  let nested = [{ id: 'leaf', type: 'wait', duration: 1 }];
  for (let i = 0; i < 10; i++) nested = [{ id: 'r' + i, type: 'repeat', count: 2, steps: nested }];
  assert.throws(() => normalizeProject(project({ program: nested })));
  const long = normalizeProject(project({ name: 'n'.repeat(10000), reflection: 'r'.repeat(10000) }));
  assert.equal(long.name.length, 60); assert.equal(long.reflection.length, 2000);
});

test('new projects take scene defaults and start with an empty student-designed hand', () => {
  for (const scenario of Object.keys(SCENARIOS)) {
    const p = createProject({ scenario, lang: 'zh' });
    assert.equal(p.sceneRevision, sceneRevision(scenario));
    assert.equal(p.base.x, SCENARIOS[scenario].baseStart[0]);
    assert.equal(p.base.z, SCENARIOS[scenario].baseStart[2]);
    assert.deepEqual(p.joints, DEFAULT_DESIGN.joints);
    assert.deepEqual(p.parts, []); assert.deepEqual(p.program, []); assert.deepEqual(p.poses, []); assert.deepEqual(p.attempts, []);
    assert.equal(p.lang, 'zh');
    if (SCENARIOS[scenario].floorBounds) assert.deepEqual(p.floorBounds, SCENARIOS[scenario].floorBounds);
    p.joints[0].length = 99;
    assert.notEqual(DEFAULT_DESIGN.joints[0].length, 99);
  }
});

test('corrupt autosave is kept intact, never replaced by an automatic default, and recoverable', () => {
  const good = project({ name: 'Last readable work', program: draftProgram() }), corrupt = '{"version":3,"name":"Unfinished write';
  const storage = new MemoryStorage([[STORAGE_KEY, corrupt], [`${STORAGE_KEY}.backup`, serializeProject(good)]]), store = new ProjectStore(storage);
  const load = store.load();
  assert.equal(load.project, null); assert.equal(load.status, 'recovery-needed'); assert.equal(load.hasBackup, true); assert.equal(load.notice, 'restore-failed');
  assert.equal(store.getRecoveryRaw(), corrupt);
  assert.equal(store.save(project()).status, 'recovery-needed');
  assert.equal(storage.getItem(STORAGE_KEY), corrupt); assert.deepEqual(storage.writes, []);
  const recovered = store.recover();
  assert.equal(recovered.status, 'recovered'); assert.equal(recovered.project.name, good.name);
  assert.deepEqual(recovered.project.program, good.program);
  assert.equal(storage.getItem(`${STORAGE_KEY}.recovery`), corrupt);
  assert.equal(store.getRecoveryRaw(), corrupt);
  assert.equal(parseProject(storage.getItem(STORAGE_KEY)).name, good.name);
});

test('a missing current file with readable backup requires explicit recovery', () => {
  const backup = project({ name: 'Backup only' });
  const store = new ProjectStore(new MemoryStorage([[`${STORAGE_KEY}.backup`, serializeProject(backup)]]));
  const loaded = store.load();
  assert.equal(loaded.project, null); assert.equal(loaded.notice, 'backup-available'); assert.equal(loaded.status, 'recovery-needed');
  assert.equal(store.recover().project.name, 'Backup only');
});

test('an unreadable backup is preserved when it is the only remaining student data', () => {
  const original = '{partial-backup', storage = new MemoryStorage([[`${STORAGE_KEY}.backup`, original]]), store = new ProjectStore(storage);
  const loaded = store.load();
  assert.equal(loaded.project, null); assert.equal(loaded.status, 'recovery-needed'); assert.equal(loaded.hasBackup, false);
  assert.equal(store.getRecoveryRaw(), original);
  assert.equal(store.save(project()).status, 'recovery-needed'); assert.equal(storage.getItem(STORAGE_KEY), null);
  store.discardRecovery(); store.save(project());
  assert.equal(store.getRecoveryRaw(), original);
  assert.equal(storage.getItem(`${STORAGE_KEY}.recovery`), original);
});

test('corrupt data with no backup remains available for download and explicit replacement', () => {
  const corrupt = 'this is not a project', storage = new MemoryStorage([[STORAGE_KEY, corrupt]]), store = new ProjectStore(storage);
  assert.equal(store.load().hasBackup, false);
  assert.equal(store.recover().project, null);
  assert.equal(store.getRecoveryRaw(), corrupt);
  assert.equal(store.discardRecovery().status, 'fresh');
  assert.equal(store.save(project({ name: 'Explicit new project' })).status, 'saved');
  assert.equal(storage.getItem(`${STORAGE_KEY}.recovery`), corrupt);
  assert.equal(store.getRecoveryRaw(), corrupt);
});

test('saving backs up the previous readable draft and explicit New/Open also preserves it', () => {
  const storage = new MemoryStorage(), store = new ProjectStore(storage);
  assert.equal(store.load().status, 'fresh');
  const first = project({ name: 'First', program: draftProgram() });
  assert.equal(store.save(first).status, 'saved');
  const firstRaw = storage.getItem(STORAGE_KEY);
  assert.equal(store.save(project({ name: 'Second' })).status, 'saved');
  assert.equal(storage.getItem(`${STORAGE_KEY}.backup`), firstRaw);
  const secondRaw = storage.getItem(STORAGE_KEY);
  store.discardRecovery();
  assert.equal(store.save(project({ name: 'New project' })).status, 'saved');
  assert.equal(storage.getItem(`${STORAGE_KEY}.backup`), secondRaw);
});

test('quota failure stays an explicit error and never reports Saved or destroys the last project', () => {
  const storage = new MemoryStorage(), store = new ProjectStore(storage);
  store.save(project({ name: 'Original' })); const original = storage.getItem(STORAGE_KEY);
  storage.failWrite = key => key === STORAGE_KEY;
  const result = store.save(project({ name: 'Cannot commit' }));
  assert.equal(result.status, 'storage-error'); assert.match(result.error, /quota/);
  assert.equal(store.status, 'storage-error');
  assert.equal(storage.getItem(STORAGE_KEY), original);
  assert.equal(storage.getItem(`${STORAGE_KEY}.backup`), original);
  storage.failWrite = null;
  assert.equal(store.save(project({ name: 'Retry' })).status, 'saved');
});

test('failed backup write prevents current project commit', () => {
  const storage = new MemoryStorage(), store = new ProjectStore(storage);
  store.save(project({ name: 'Original' })); const original = storage.getItem(STORAGE_KEY);
  storage.failWrite = key => key.endsWith('.backup');
  assert.equal(store.save(project({ name: 'Replacement' })).status, 'storage-error');
  assert.equal(storage.getItem(STORAGE_KEY), original);
});

test('invalid save and storage read errors never overwrite unknown or valid existing work', () => {
  const storage = new MemoryStorage(), store = new ProjectStore(storage);
  store.save(project()); const original = storage.getItem(STORAGE_KEY);
  assert.equal(store.save(project({ scenario: 'unknown' })).status, 'save-error');
  assert.equal(storage.getItem(STORAGE_KEY), original);
  storage.failRead = true;
  const unread = new ProjectStore(storage);
  assert.equal(unread.load().status, 'storage-error');
  assert.equal(unread.save(project({ name: 'Must not overwrite unread data' })).status, 'storage-error');
  storage.failRead = false; assert.equal(storage.getItem(STORAGE_KEY), original);
  const denied = new ProjectStore(() => { throw new Error('Permission denied'); });
  assert.equal(denied.load().status, 'storage-error'); assert.equal(denied.save(project()).status, 'storage-error');
});

test('failed recovery archive write leaves original data and pending recovery untouched', () => {
  const original = '{broken', storage = new MemoryStorage([[STORAGE_KEY, original], [`${STORAGE_KEY}.backup`, serializeProject(project())]]), store = new ProjectStore(storage);
  store.load(); storage.failWrite = key => key.endsWith('.recovery');
  assert.equal(store.recover().status, 'storage-error'); assert.equal(store.pendingRecovery, true);
  assert.equal(store.discardRecovery().status, 'storage-error'); assert.equal(store.pendingRecovery, true);
  assert.equal(storage.getItem(STORAGE_KEY), original);
});

test('fingerprints follow exact robot, hand, program and scene configuration', () => {
  const p = project({ parts: [makePart()], program: [{ id: 'wait', type: 'wait', duration: 1 }] }), signature = projectFingerprint(p);
  for (const change of [q => q.base.x++, q => q.base.z++, q => q.base.mobile = true, q => q.joints[0].angle++, q => q.joints[1].length++, q => q.parts[0].size[0]++, q => q.program[0].duration++, q => q.scenario = 'garden', q => q.sceneRevision++]) {
    const q = copy(p); change(q); assert.notEqual(projectFingerprint(q), signature);
  }
  const cosmetic = copy(p); cosmetic.name = 'Renamed'; cosmetic.lang = 'zh'; cosmetic.reflection = 'I noticed'; cosmetic.attempts = [{ success: true }];
  assert.equal(projectFingerprint(cosmetic), signature);
  assert.equal(projectFingerprint(parseProject(serializeProject(p))), signature);
  const reordered = Object.fromEntries(Object.entries(p).reverse()); assert.equal(projectFingerprint(reordered), signature);
  assert.equal(resultMatchesProject(p, { fingerprint: signature, success: true }), true);
  p.program[0].duration = 2; assert.equal(resultMatchesProject(p, { fingerprint: signature, success: true }), false);
  assert.equal(resultMatchesProject(p, { success: true }), false);
});

test('full attempt metrics, reflection and immutable design snapshot survive reload without recursion', () => {
  const p = project({ parts: [makePart()], program: [{ id: 'wait', type: 'wait', duration: 1 }], reflection: 'Keep the cup level.' });
  const metrics = { elapsed: 12.5, collisions: 3, drops: 1, success: true, distance: 2.7, peakTilt: 8.5, tilted: false, uprightViolation: false, pathValid: true, progress: 100, messageKey: 'success', messageParams: { seconds: 12.5 }, touchingHand: false, destinationSupported: true, transported: true, engaged: true };
  const attempt = createAttempt(p, metrics, { date: '2026-11-22T10:00:00.000Z' });
  p.attempts.push(attempt); p.joints[0].angle = 12;
  assert.equal(attempt.snapshot.joints[0].angle, 0);
  assert.deepEqual(attempt.snapshot.attempts, []);
  const restored = parseProject(serializeProject(p)).attempts[0];
  for (const [key, value] of Object.entries(metrics)) assert.deepEqual(restored[key], value);
  assert.equal(restored.reflection, 'Keep the cup level.');
  assert.equal(restored.fingerprint, attempt.fingerprint);
  assert.equal(restored.id, attempt.id);
  assert.equal(restored.snapshot.program[0].duration, 1);
  assert.deepEqual(restored.snapshot.attempts, []);
  assert.equal(resultMatchesProject(p, restored), false);
});

test('legacy history remains visible, bounded to thirty records, without implying a verified run', () => {
  const p = project({ version: 2, attempts: Array.from({ length: 35 }, (_, i) => ({ elapsed: i + 1, distance: i, success: true, reflection: `Trial ${i + 1}`, scenario: 'garden' })) });
  const restored = normalizeProject(p);
  assert.equal(restored.attempts.length, 30);
  assert.equal(restored.attempts[0].reflection, 'Trial 6');
  assert.equal(restored.attempts[29].distance, 34);
  assert.equal(restored.attempts[29].fingerprint, '');
  assert.equal(resultMatchesProject(restored, restored.attempts[29]), false);
});

test('sequential walkthrough position and visited choices survive device save and recovery', () => {
  const p = project();
  p.flow = { step: 'hand', furthest: 5, roomChosen: true, taskSeen: true, baseChosen: true, basePlaced: true };
  const storage = new MemoryStorage(), store = new ProjectStore(storage);
  assert.equal(store.save(p).status, 'saved');
  assert.deepEqual(new ProjectStore(storage).load().project.flow, p.flow);
  const later = copy(p); later.flow.step = 'program'; later.flow.furthest = 6;
  assert.equal(store.save(later).status, 'saved');
  storage.values.set(STORAGE_KEY, '{corrupt-current');
  const recovery = new ProjectStore(storage); assert.equal(recovery.load().status, 'recovery-needed');
  assert.deepEqual(recovery.recover().project.flow, p.flow);
});


test('table-mounted fixed bases and saved poses retain support height, profile and support identity', () => {
  const p = project();
  p.base = { x: 0, y: 75, z: 5, yaw: 0, mobile: false, profile: 'compact', supportId: 'dining-table' };
  p.program = [{ id: 'table-pose', type: 'pose', label: 'Lift', angles: p.joints.map(j => j.angle), jointIds: p.joints.map(j => j.id), duration: 2, base: copy(p.base) }];
  p.poses = copy(p.program);
  p.attempts = [createAttempt(p, { success: true, elapsed: 2 })];
  const stored = parseProject(serializeProject(p));
  for (const base of [stored.base, stored.program[0].base, stored.poses[0].base, stored.attempts[0].snapshot.base]) assert.deepEqual(base, p.base);
  assert.equal(projectFingerprint(stored), projectFingerprint(p));
  for (const change of [q => q.base.y++, q => q.base.profile = 'standard', q => q.base.supportId = 'other-table']) {
    const changed = copy(p); change(changed); assert.notEqual(projectFingerprint(changed), projectFingerprint(p));
  }
});

test('legacy floor defaults preserve fingerprints and invalid elevated mobile drafts are not clamped', () => {
  const legacy = project();
  delete legacy.base.y; delete legacy.base.profile; delete legacy.base.supportId;
  legacy.program = [{ id: 'old-pose', type: 'pose', label: 'Old position', angles: legacy.joints.map(j => j.angle), jointIds: legacy.joints.map(j => j.id), duration: 2, base: copy(legacy.base) }];
  const oldFingerprint = projectFingerprint(legacy), restored = parseProject(serializeProject(legacy));
  assert.equal(restored.base.y, 0); assert.equal(restored.base.profile, 'standard'); assert.equal(restored.base.supportId, 'floor');
  assert.equal(projectFingerprint(restored), oldFingerprint);
  const invalid = project({ base: { ...restored.base, mobile: true, y: 75, profile: 'compact', supportId: 'dining-table' } });
  assert.deepEqual(parseProject(serializeProject(invalid)).base, invalid.base);
  for (const base of [{ ...restored.base, y: Infinity }, { ...restored.base, profile: 'tiny' }, { ...restored.base, supportId: {} }]) assert.throws(() => normalizeProject(project({ base })));
});
