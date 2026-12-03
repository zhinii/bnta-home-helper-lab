import { DEFAULT_DESIGN } from './robot.js';
import { SCENARIOS } from './environments.js';
import { normalizeParts, PART_TYPES } from './hand-cad.js';
import { normalizeFlow } from './student-flow.js';

export const PROJECT_VERSION = 3;
export const STORAGE_KEY = 'bnta-robot-studio-v2'; // Keep existing student work discoverable.
export const MAX_PROJECT_BYTES = 8 * 1024 * 1024;
export const PROJECT_LIMITS = Object.freeze({ joints: 500, parts: 1000, blocks: 1000, poses: 200, attempts: 30, depth: 8 });
const TYPES = new Set(['pose', 'joint', 'drive', 'turn', 'wait', 'repeat']);
const OWN = (o, key) => Object.prototype.hasOwnProperty.call(o, key);
const clone = value => JSON.parse(JSON.stringify(value));
const id = () => globalThis.crypto?.randomUUID?.() || `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
const text = (value, fallback = '', limit = 100) => typeof value === 'string' ? value.slice(0, limit) : fallback;
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value) && [Object.prototype, null].includes(Object.getPrototypeOf(value));
function record(value, label) {
  if (!isRecord(value) || ['__proto__', 'prototype', 'constructor'].some(key => OWN(value, key))) throw new Error(`Invalid ${label}.`);
  return value;
}
function number(value, fallback, label, max = 1e6) {
  if (value === undefined) return fallback;
  if (typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value) > max) throw new Error(`Invalid ${label}.`);
  return value;
}
// Incomplete/invalid numeric instructions are editable drafts, not corrupt projects.
function draftNumber(value, fallback, label) {
  if (value === undefined) return fallback;
  if (value === null || value === '') return null;
  return number(value, fallback, label);
}
function list(value, limit, label, fallback) {
  if (value === undefined && fallback) return fallback;
  if (!Array.isArray(value) || value.length > limit) throw new Error(`Invalid ${label}.`);
  return value;
}
export function sceneRevision(scenario) { return SCENARIOS[scenario]?.revision ?? 3; }
function scenarioId(value) {
  if (typeof value !== 'string' || !OWN(SCENARIOS, value)) throw new Error('Choose a supported mission.');
  return value;
}
function baseData(value, defaults = DEFAULT_DESIGN.base) {
  const b = record(value ?? {}, 'base');
  if (b.mobile !== undefined && typeof b.mobile !== 'boolean') throw new Error('Invalid mobile base setting.');
  if (b.profile !== undefined && !['compact', 'standard'].includes(b.profile)) throw new Error('Invalid base profile.');
  if (b.supportId !== undefined && (typeof b.supportId !== 'string' || !b.supportId || b.supportId.length > 100)) throw new Error('Invalid base support.');
  return { x: number(b.x, defaults.x, 'base X'), y: number(b.y, defaults.y ?? 0, 'base support height'), z: number(b.z, defaults.z, 'base Z'), yaw: number(b.yaw, defaults.yaw, 'base heading'), mobile: b.mobile === undefined ? !!defaults.mobile : b.mobile === true, profile: b.profile ?? defaults.profile ?? 'standard', supportId: b.supportId ?? defaults.supportId ?? 'floor' };
}
function jointData(value, index, ids) {
  const j = record(value, `joint ${index + 1}`);
  if (!['x', 'y', 'z'].includes(j.axis)) throw new Error(`Joint ${index + 1}: axis must be x, y or z.`);
  const jointId = text(j.id, `j${index + 1}`, 100);
  if (!jointId || ids.has(jointId)) throw new Error('Joint identifiers must be unique.');
  ids.add(jointId);
  const min = number(j.min, -180, 'minimum angle', 360), max = number(j.max, 180, 'maximum angle', 360);
  const length = number(j.length, 70, 'link length'), width = number(j.width, 22, 'link width');
  const angle = number(j.angle, 0, 'joint angle', 360);
  if (min > max || angle < min || angle > max || length < 20 || length > 220 || width < 8 || width > 40) throw new Error(`Joint ${index + 1} has unsupported dimensions or limits.`);
  return { id: jointId, name: text(j.name, `Joint ${index + 1}`, 60), axis: j.axis, length, width, angle, min, max };
}
function partsData(value) {
  const parts = list(value, PROJECT_LIMITS.parts, 'tool shapes');
  const ids = new Set();
  for (const [i, item] of parts.entries()) {
    const p = record(item, `shape ${i + 1}`);
    if (!PART_TYPES.includes(p.type) || !['add', 'cut'].includes(p.operation ?? 'add')) throw new Error(`Shape ${i + 1} has an unsupported type or operation.`);
    for (const key of ['size', 'position', 'rotation']) {
      const values = list(p[key], 3, `shape ${key}`);
      if (values.length !== 3) throw new Error(`Shape ${i + 1} needs three ${key} values.`);
      values.forEach(v => number(v, 0, `shape ${key}`));
    }
    const partId = text(p.id, `part-${i + 1}`, 100);
    if (!partId || ids.has(partId)) throw new Error('Shape identifiers must be unique.');
    ids.add(partId);
  }
  return normalizeParts(parts);
}
export function normalizeBlocks(value, { limit = PROJECT_LIMITS.blocks } = {}) {
  let count = 0;
  const ids = new Set();
  function blocks(items, depth) {
    if (depth > PROJECT_LIMITS.depth) throw new Error('Repeat nesting is too deep.');
    return list(items, limit, 'program instructions').map(input => {
      if (++count > limit) throw new Error('The program has too many instructions.');
      const p = record(input, 'instruction');
      if (!TYPES.has(p.type)) throw new Error('Unknown program instruction.');
      let blockId = text(p.id, '', 100) || id();
      if (ids.has(blockId)) blockId = id();
      ids.add(blockId);
      const b = { id: blockId, type: p.type };
      if (p.type === 'repeat') {
        b.count = draftNumber(p.count, 2, 'repeat count');
        b.steps = blocks(p.steps ?? [], depth + 1);
        return b;
      }
      b.duration = draftNumber(p.duration, 2, 'duration');
      if (p.type === 'pose') {
        b.label = text(p.label, 'Pose', 60);
        b.angles = list(p.angles, PROJECT_LIMITS.joints, 'pose angles', []).map(v => draftNumber(v, 0, 'pose angle'));
        if (p.jointIds !== undefined) b.jointIds = list(p.jointIds, PROJECT_LIMITS.joints, 'pose joint mapping').map(v => text(v, '', 100));
        if (p.base !== undefined) b.base = baseData(p.base);
      }
      if (p.type === 'joint') { b.jointId = text(p.jointId, '', 100); b.angle = draftNumber(p.angle, 0, 'joint move'); }
      if (p.type === 'drive') b.distance = draftNumber(p.distance, 0, 'drive distance');
      if (p.type === 'turn') b.angle = draftNumber(p.angle, 0, 'turn angle');
      return b;
    });
  }
  return blocks(value, 0);
}
function safeMetric(value, depth = 0) {
  if (value === null || typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string') return value.slice(0, 1000);
  if (depth >= 3) return undefined;
  if (Array.isArray(value)) return value.slice(0, 60).map(item => safeMetric(item, depth + 1)).filter(v => v !== undefined);
  if (isRecord(value)) {
    const out = {};
    for (const [key, item] of Object.entries(value).slice(0, 80)) {
      if (['__proto__', 'constructor', 'prototype'].includes(key)) continue;
      const v = safeMetric(item, depth + 1);
      if (v !== undefined) out[key.slice(0, 80)] = v;
    }
    return out;
  }
}
function normalizeAttempt(input) {
  const a = record(input, 'attempt');
  const out = {};
  for (const [key, value] of Object.entries(a).slice(0, 80)) {
    if (['snapshot', 'attempts'].includes(key)) continue;
    const v = safeMetric(value);
    if (v !== undefined) out[key.slice(0, 80)] = v;
  }
  out.id = text(a.id, '', 100) || id();
  out.name = text(a.name, '', 80);
  out.scenario = typeof a.scenario === 'string' && OWN(SCENARIOS, a.scenario) ? a.scenario : 'kitchen';
  out.date = text(a.date, '', 50);
  out.reflection = text(a.reflection, '', 2000);
  out.fingerprint = text(a.fingerprint, '', 100);
  for (const key of ['elapsed', 'collisions', 'drops']) out[key] = Math.max(0, typeof a[key] === 'number' && Number.isFinite(a[key]) ? a[key] : 0);
  out.success = a.success === true;
  if (a.snapshot !== undefined) {
    try { out.snapshot = normalizeProject(a.snapshot, { includeAttempts: false }); }
    catch { out.snapshotUnavailable = true; }
  }
  return out;
}
export function createProject({ scenario = 'kitchen', lang = 'en', name } = {}) {
  scenario = scenarioId(scenario);
  const s = SCENARIOS[scenario], design = clone(DEFAULT_DESIGN), start = s.baseStart || [0, 0, 140];
  design.base = baseData({ ...design.base, x: start[0], y: start[1], z: start[2] });
  return {
    version: PROJECT_VERSION, sceneRevision: sceneRevision(scenario), name: text(name, lang === 'zh' ? '我的机器人' : 'My helpful robot', 60),
    scenario, ...design, parts: [], program: [], poses: [], attempts: [], reflection: '', lang: lang === 'zh' ? 'zh' : 'en',
    flow: normalizeFlow(null, {}, { fresh: true }),
    ...(s.floorBounds ? { floorBounds: { ...s.floorBounds } } : {}),
  };
}
export function normalizeProject(input, { includeAttempts = true } = {}) {
  const raw = record(input, 'project');
  if (![2, PROJECT_VERSION].includes(raw.version)) throw new Error('This project version is not supported.');
  const scenario = scenarioId(raw.scenario), ids = new Set();
  const storedRevision = number(raw.sceneRevision, raw.version === 2 ? 0 : sceneRevision(scenario), 'scene revision', 10000);
  const state = {
    version: PROJECT_VERSION, sceneRevision: storedRevision,
    name: text(raw.name, 'My helpful robot', 60), scenario,
    base: baseData(raw.base),
    joints: list(raw.joints, PROJECT_LIMITS.joints, 'joints').map((j, i) => jointData(j, i, ids)),
    parts: partsData(raw.parts), program: normalizeBlocks(raw.program),
    poses: normalizeBlocks(raw.poses ?? [], { limit: PROJECT_LIMITS.poses }).filter(b => b.type === 'pose'),
    attempts: includeAttempts ? list(raw.attempts ?? [], PROJECT_LIMITS.attempts * 4, 'attempt records').slice(-PROJECT_LIMITS.attempts).map(normalizeAttempt) : [],
    reflection: text(raw.reflection, '', 2000), lang: raw.lang === 'zh' ? 'zh' : 'en',
    ...(SCENARIOS[scenario].floorBounds ? { floorBounds: { ...SCENARIOS[scenario].floorBounds } } : {}),
  };
  state.flow = normalizeFlow(raw.flow, state);
  if (storedRevision !== sceneRevision(scenario)) state.migrationNotice = 'scene-updated';
  return state;
}
export function parseProject(raw) {
  if (typeof raw !== 'string' || raw.length > MAX_PROJECT_BYTES) throw new Error('This project file is too large or unreadable.');
  return normalizeProject(JSON.parse(raw));
}
export function serializeProject(project) { return JSON.stringify(normalizeProject(project), null, 2); }
function stable(value) {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  if (isRecord(value)) return `{${Object.keys(value).sort().map(k => `${JSON.stringify(k)}:${stable(value[k])}`).join(',')}}`;
  return JSON.stringify(value ?? null);
}
// Omitted legacy floor defaults and explicit v5 defaults are the same tested design.
// Keep old attempt fingerprints useful when merely opening and resaving a project.
function fingerprintBase(base) {
  if (!isRecord(base)) return base;
  const value = { ...base };
  if ((value.y ?? 0) === 0) delete value.y;
  if ((value.profile ?? 'standard') === 'standard') delete value.profile;
  if ((value.supportId ?? 'floor') === 'floor') delete value.supportId;
  return value;
}
function fingerprintBlocks(blocks) {
  if (!Array.isArray(blocks)) return blocks;
  return blocks.map(block => ({ ...block, ...(block.base ? { base: fingerprintBase(block.base) } : {}), ...(block.type === 'repeat' ? { steps: fingerprintBlocks(block.steps) } : {}) }));
}
export function projectFingerprint(project) {
  const source = stable({ scenario: project.scenario, sceneRevision: project.sceneRevision ?? 0, base: fingerprintBase(project.base), joints: project.joints, parts: project.parts, program: fingerprintBlocks(project.program) });
  let a = 2166136261, b = 2246822519;
  for (let i = 0; i < source.length; i++) { const c = source.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b ^ c, 3266489917); }
  return `rs3-${(a >>> 0).toString(16).padStart(8, '0')}-${(b >>> 0).toString(16).padStart(8, '0')}`;
}
export function projectSnapshot(project) {
  return normalizeProject({ ...project, attempts: [], reflection: '' }, { includeAttempts: false });
}
export function createAttempt(project, metrics, { reflection = project.reflection, date = new Date().toISOString(), name = '', fingerprint = projectFingerprint(project) } = {}) {
  return normalizeAttempt({ ...safeMetric(metrics), id: id(), schemaVersion: 1, name, scenario: project.scenario, date, reflection, fingerprint,
    sceneRevision: project.sceneRevision ?? 0, joints: project.joints.length, parts: project.parts.length, snapshot: projectSnapshot(project) });
}
export function resultMatchesProject(project, result) { return !!result?.fingerprint && result.fingerprint === projectFingerprint(project); }

/** Storage failures and recovery remain explicit; rendering must never invent a saved status. */
export class ProjectStore {
  constructor(storage, { key = STORAGE_KEY } = {}) {
    this.storage = storage; this.key = key; this.backupKey = `${key}.backup`; this.recoveryKey = `${key}.recovery`;
    this.status = 'fresh'; this.pendingRecovery = false; this.loaded = false; this.readSucceeded = false; this.currentRaw = null; this.backupRaw = null; this.recoveryRaw = null; this.error = null;
  }
  _storage() {
    const storage = typeof this.storage === 'function' ? this.storage() : this.storage;
    if (!storage?.getItem || !storage?.setItem) throw new Error('Device storage is unavailable.');
    return storage;
  }
  _result(project = null, extra = {}) { return { project, status: this.status, error: this.error, recovery: this.pendingRecovery, hasBackup: !!this._validBackup(), ...extra }; }
  _validBackup() { try { return this.backupRaw ? parseProject(this.backupRaw) : null; } catch { return null; } }
  load() {
    this.loaded = true; this.readSucceeded = false; this.error = null;
    try {
      const storage = this._storage();
      this.currentRaw = storage.getItem(this.key); this.backupRaw = storage.getItem(this.backupKey); this.recoveryRaw = storage.getItem(this.recoveryKey);
      this.readSucceeded = true;
    } catch (error) { this.status = 'storage-error'; this.error = error.message; return this._result(); }
    if (this.currentRaw === null) {
      const backup = this._validBackup();
      // Even an unreadable backup may be the student's only remaining copy.
      this.pendingRecovery = this.backupRaw !== null; this.status = this.pendingRecovery ? 'recovery-needed' : 'fresh';
      if (this.pendingRecovery && !backup) this.error = 'The remaining backup could not be read. Download the original data before starting a new project.';
      return this._result(null, { notice: backup ? 'backup-available' : this.pendingRecovery ? 'restore-failed' : null });
    }
    try {
      const project = parseProject(this.currentRaw); this.status = 'saved'; this.pendingRecovery = false;
      return this._result(project, { notice: project.migrationNotice || null });
    } catch (error) {
      this.pendingRecovery = true; this.status = 'recovery-needed'; this.error = error.message;
      return this._result(null, { notice: 'restore-failed' });
    }
  }
  save(project) {
    if (!this.loaded || !this.readSucceeded) this.load();
    if (!this.readSucceeded) return this._result();
    if (this.pendingRecovery) { this.status = 'recovery-needed'; return this._result(); }
    let raw;
    try { raw = serializeProject(project); if (raw.length > MAX_PROJECT_BYTES) throw new Error('The project is too large for device saving. Download a copy.'); }
    catch (error) { this.status = 'save-error'; this.error = error.message; return this._result(); }
    try {
      const storage = this._storage();
      // Keep the last readable state before committing the new one. A failed write leaves it intact.
      if (this.currentRaw !== null && this.currentRaw !== raw) {
        parseProject(this.currentRaw);
        storage.setItem(this.backupKey, this.currentRaw); this.backupRaw = this.currentRaw;
      }
      storage.setItem(this.key, raw);
      this.currentRaw = raw; this.status = 'saved'; this.error = null;
      return this._result(project);
    } catch (error) { this.status = 'storage-error'; this.error = error.message; return this._result(); }
  }
  getRecoveryRaw() { return this.pendingRecovery ? this.currentRaw ?? this.backupRaw : this.recoveryRaw; }
  recover() {
    const project = this._validBackup();
    if (!project) { this.status = 'recovery-needed'; this.error = 'No readable backup is available. Download the original data before starting a new project.'; return this._result(); }
    try {
      const storage = this._storage();
      if (this.currentRaw !== null) { storage.setItem(this.recoveryKey, this.currentRaw); this.recoveryRaw = this.currentRaw; }
      const raw = serializeProject(project); storage.setItem(this.key, raw); this.currentRaw = raw;
      this.pendingRecovery = false; this.status = 'recovered'; this.error = null;
      return this._result(project, { notice: 'backup-restored' });
    } catch (error) { this.status = 'storage-error'; this.error = error.message; return this._result(); }
  }
  // Call only after the user chooses a new/imported project; original recovery bytes are archived.
  discardRecovery() {
    try {
      const original = this.currentRaw ?? this.backupRaw;
      if (this.pendingRecovery && original !== null) {
        this._storage().setItem(this.recoveryKey, original); this.recoveryRaw = original;
      }
      // Keep a readable current project so saving the replacement backs it up.
      if (this.pendingRecovery) this.currentRaw = null;
      this.pendingRecovery = false; this.status = 'fresh'; this.error = null;
      return this._result();
    } catch (error) { this.status = 'storage-error'; this.error = error.message; return this._result(); }
  }
}
