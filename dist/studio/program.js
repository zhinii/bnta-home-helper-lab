import { normalizeDesign, baseFitsBounds, getBaseFootprint, DEFAULT_FLOOR_BOUNDS } from './robot.js';

const TYPES = new Set(['pose', 'joint', 'drive', 'turn', 'wait', 'repeat']);
const finite = v => typeof v === 'number' && Number.isFinite(v);
const copy = value => value === undefined ? undefined : JSON.parse(JSON.stringify(value));
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
// An omitted duration has a default; an explicitly blank draft must be corrected.
const duration = block => Object.hasOwn(block, 'duration') ? block.duration : (block.type === 'wait' ? 1 : 2);
const ease = t => t * t * (3 - 2 * t);

const ERROR_TEXT = {
  list: ['Program must be a list of instructions.', '程序必须是指令列表。'],
  depth: ['Use eight or fewer nested repeat groups.', '重复组的嵌套层数不能超过八层。'],
  block: ['Each instruction must be a block.', '每条指令必须是有效的指令块。'],
  count: ['Repeat count must be a whole number from 1 to 20.', '重复次数必须是 1 到 20 之间的整数。'],
  emptyRepeat: ['A repeat group needs at least one instruction.', '重复组中至少需要一条指令。'],
  budget: [p => `The expanded program exceeds ${p.budget} instructions. Reduce the repeats.`, p => `展开后的程序超过 ${p.budget} 条指令，请减少重复次数。`],
  empty: ['Add a movement or wait instruction before running.', '运行前请添加移动或等待指令。'],
  duplicateJoint: [p => `Joint ID ${p.id} is duplicated.`, p => `关节标识 ${p.id} 重复。`],
  angle: ['Enter a finite angle.', '请输入有效的角度。'],
  angleRange: [p => `Angle must be between ${p.min}° and ${p.max}°.`, p => `角度必须在 ${p.min}° 到 ${p.max}° 之间。`],
  type: ['Unsupported instruction type.', '不支持此指令类型。'],
  duration: ['Duration must be between 0.017 and 600 seconds.', '时长必须在 0.017 到 600 秒之间。'],
  poseJoints: ['This pose was saved for a different number of joints. Save the pose again.', '此姿态的关节数量与当前机械臂不同，请重新记录姿态。'],
  basePose: ['Base pose must contain coordinates.', '底座姿态必须包含坐标。'],
  baseNumber: [p => `Base ${p.axis} must be a finite number.`, p => `底座的 ${p.axis} 必须是有效数字。`],
  mobileFloor: ['Omni wheels must start on the floor with the standard base.', '全向轮必须使用标准底座并放在地面上。'],
  supportHeight: ['Keep the base on its chosen support. Reposition it before teaching new moves.', '底座必须留在选定的支撑面上。请先重新放置，再记录动作。'],
  baseProfile: ['The base type changed. Update the saved positions in your moves.', '底座类型已改变，请更新动作中保存的姿态。'],
  baseSupport: ['The support surface changed. Update the saved positions in your moves.', '支撑面已改变，请更新动作中保存的姿态。'],
  fixedBase: ['A fixed base cannot move. Enable a mobile base or save a new pose.', '固定底座不能移动，请启用移动底座或重新记录姿态。'],
  missingJoint: [p => `Joint ${p.id || '(missing)'} no longer exists.`, p => `关节 ${p.id || '（未指定）'} 已不存在。`],
  mobile: [p => `${p.action === 'drive' ? 'Driving' : 'Turning the base'} requires a mobile base.`, p => `${p.action === 'drive' ? '行驶' : '底座转向'}需要移动底座。`],
  distance: ['Enter a finite distance.', '请输入有效的距离。'],
  startBounds: ['The starting base extends outside the floor. Move the whole base inside the room.', '起始底座超出地面边界，请将整个底座移入房间。'],
  bounds: ['The base would leave the floor during this movement. Shorten the move or change its pose.', '底座在此动作中会超出地面边界，请缩短移动距离或调整姿态。'],
};

/** Stable keys and parameters let the interface change language without re-running validation. */
export function formatProgramError(detail, lang = 'en') {
  if (typeof detail === 'string') return detail;
  const key = String(detail?.key || '').replace(/^program\./, ''), p = detail?.params || {}, zh = lang === 'zh';
  const template = ERROR_TEXT[key]?.[zh ? 1 : 0];
  let message = typeof template === 'function' ? template(p) : template || detail?.message || (zh ? '请检查程序指令。' : 'Check the program instruction.');
  if (p.instruction !== undefined) message = `${zh ? `指令 ${p.instruction}` : `Instruction ${p.instruction}`}${p.joint ? `, ${p.joint}` : ''}: ${message}`;
  return message;
}
const makeError = (key, params = {}) => { const detail = { key: `program.${key}`, params }; detail.message = formatProgramError(detail); return detail; };
const fail = (key, params) => { const detail = makeError(key, params), error = new Error(detail.message); error.detail = detail; throw error; };

/** Repeats are expanded for deterministic execution. A bounded instruction budget prevents accidental runaway programs. */
export function flattenProgram(program, budget = 1000) {
  if (!Array.isArray(program)) fail('list');
  const result = [];
  const walk = (blocks, top, path, iterations, depth) => {
    if (depth > 8) fail('depth');
    for (let i = 0; i < blocks.length; i++) {
      const block = blocks[i];
      if (!block || typeof block !== 'object' || Array.isArray(block)) fail('block');
      const topIndex = top ?? i;
      if (block.type === 'repeat') {
        const params = { instruction: topIndex + 1 };
        if (!Number.isInteger(block.count) || block.count < 1 || block.count > 20) fail('count', params);
        if (!Array.isArray(block.steps) || !block.steps.length) fail('emptyRepeat', params);
        for (let n = 0; n < block.count; n++) walk(block.steps, topIndex, [...path, i, n], [...iterations, { id: block.id ?? null, iteration: n + 1, count: block.count }], depth + 1);
      } else {
        if (result.length >= budget) fail('budget', { budget });
        result.push({ ...copy(block), _topIndex: topIndex, _path: [...path, i], _iterations: iterations.map(entry => ({ ...entry })) });
      }
    }
  };
  walk(program, null, [], [], 0);
  return result;
}

/** Test the continuous swept rectangular footprint, including turning corners between valid endpoints. */
export function baseMotionFitsBounds(start, end, bounds = DEFAULT_FLOOR_BOUNDS) {
  if (!baseFitsBounds(start, bounds) || !baseFitsBounds(end, bounds)) return false;
  if ((start.y ?? 0) !== (end.y ?? 0) || (start.profile ?? 'standard') !== (end.profile ?? 'standard') || (start.supportId ?? 'floor') !== (end.supportId ?? 'floor')) return false;
  const delta = (end.yaw - start.yaw) * Math.PI / 180;
  if (Math.abs(delta) < 1e-10) return true; // a fixed-orientation rectangle moving along a line is convex
  const startAngle = ((start.yaw % 360) * Math.PI / 180), endAngle = startAngle + delta;
  const low = Math.min(startAngle, endAngle), high = Math.max(startAngle, endAngle), tau = Math.PI * 2;
  const unrotated = getBaseFootprint({ ...start, yaw: 0 });
  const times = new Set([0, 1]);
  const addPhase = phase => {
    const first = Math.ceil((low - phase) / tau), last = Math.floor((high - phase) / tau);
    if (first > last) return;
    // A repeated orientation has the same extent and a linearly changing centre.
    // Only its earliest and latest occurrence can be an extremum, even over many turns.
    for (const k of [first, last]) { const t = (phase + k * tau - startAngle) / delta; if (t > 0 && t < 1) times.add(t); }
  };
  for (let quadrant = 0; quadrant < 4; quadrant++) addPhase(quadrant * Math.PI / 2);
  for (const axis of ['x', 'z']) {
    const a0 = axis === 'x' ? unrotated.halfX : unrotated.halfZ, b0 = axis === 'x' ? unrotated.halfZ : unrotated.halfX;
    const movement = end[axis] - start[axis];
    for (const cosSign of [-1, 1]) for (const sinSign of [-1, 1]) for (const side of [-1, 1]) {
      const a = a0 * cosSign, b = b0 * sinSign, radius = Math.hypot(a, b), rhs = -movement / (side * delta * radius);
      if (Math.abs(rhs) > 1) continue;
      const phi = Math.atan2(b, a), solution = Math.asin(clamp(rhs, -1, 1));
      addPhase(phi - solution); addPhase(phi - Math.PI + solution);
    }
  }
  for (const t of times) {
    const base = { ...start, x: start.x + (end.x - start.x) * t, z: start.z + (end.z - start.z) * t, yaw: start.yaw + (end.yaw - start.yaw) * t };
    if (!baseFitsBounds(base, bounds)) return false;
  }
  return true;
}

export function validateProgram(program, inputDesign, floorBounds = inputDesign?.floorBounds ?? DEFAULT_FLOOR_BOUNDS) {
  const design = normalizeDesign(inputDesign), errorDetails = [];
  const add = (key, params) => errorDetails.push(makeError(key, params));
  let blocks = [];
  try { blocks = flattenProgram(program); } catch (error) { errorDetails.push(error.detail || { key: 'program.invalid', params: {}, message: error.message }); }
  if (!Array.isArray(program) || !program.length) add('empty');
  const seenIds = new Set();
  for (const j of design.joints) { if (seenIds.has(j.id)) add('duplicateJoint', { id: j.id }); seenIds.add(j.id); }
  if (!baseFitsBounds(design.base, floorBounds)) add('startBounds');
  const rawBase = inputDesign?.base || {}, supportHeight = rawBase.y ?? 0;
  if (!finite(supportHeight) || supportHeight < 0) add('baseNumber', { axis: 'Y' });
  if (rawBase.profile !== undefined && !['standard', 'compact'].includes(rawBase.profile)) add('baseProfile');
  if (rawBase.supportId !== undefined && (typeof rawBase.supportId !== 'string' || !rawBase.supportId)) add('baseSupport');
  if (design.base.mobile && (supportHeight !== 0 || (rawBase.profile ?? 'standard') !== 'standard' || (rawBase.supportId ?? 'floor') !== 'floor')) add('mobileFloor');
  const checkAngle = (value, j, params) => {
    if (!finite(value)) add('angle', params);
    else if (value < j.min || value > j.max) add('angleRange', { ...params, min: j.min, max: j.max });
  };
  let currentBase = { ...design.base };
  blocks.forEach(b => {
    const params = { instruction: b._topIndex + 1 }, nextBase = { ...currentBase };
    if (!TYPES.has(b.type)) add('type', params);
    const seconds = duration(b);
    if (!finite(seconds) || seconds < 1 / 60 || seconds > 600) add('duration', params);
    if (b.type === 'pose') {
      if (!Array.isArray(b.angles) || b.angles.length !== design.joints.length) add('poseJoints', params);
      else b.angles.forEach((v, j) => checkAngle(v, design.joints[j], { ...params, joint: design.joints[j].name }));
      if (b.base !== undefined) {
        if (!b.base || typeof b.base !== 'object' || Array.isArray(b.base)) add('basePose', params);
        else {
          for (const key of ['x', 'y', 'z', 'yaw']) {
            if (b.base[key] !== undefined && !finite(b.base[key])) add('baseNumber', { ...params, axis: key });
            else if (b.base[key] !== undefined) {
              if (key === 'y' && Math.abs(b.base[key] - (design.base.y ?? 0)) > 1e-6) add('supportHeight', params);
              else if (!design.base.mobile && Math.abs(b.base[key] - (design.base[key] ?? 0)) > 1e-6) add('fixedBase', params);
              nextBase[key] = b.base[key];
            }
          }
          if (b.base.profile !== undefined && b.base.profile !== (design.base.profile ?? 'standard')) add('baseProfile', params);
          if (b.base.mobile !== undefined && b.base.mobile !== design.base.mobile) add('baseProfile', params);
          if (b.base.supportId !== undefined && b.base.supportId !== (design.base.supportId ?? 'floor')) add('baseSupport', params);
        }
      }
    } else if (b.type === 'joint') {
      const j = design.joints.find(joint => joint.id === b.jointId);
      if (!j) add('missingJoint', { ...params, id: b.jointId });
      else checkAngle(b.angle, j, params);
    } else if (b.type === 'drive' || b.type === 'turn') {
      if (!design.base.mobile) add('mobile', { ...params, action: b.type });
      const value = b.type === 'drive' ? b.distance : b.angle;
      if (!finite(value)) add(b.type === 'drive' ? 'distance' : 'angle', params);
      else if (b.type === 'drive') { const yaw = currentBase.yaw * Math.PI / 180; nextBase.x -= Math.sin(yaw) * value; nextBase.z -= Math.cos(yaw) * value; }
      else nextBase.yaw += value;
    }
    if (['x', 'z', 'yaw'].some(key => nextBase[key] !== currentBase[key]) && !baseMotionFitsBounds(currentBase, nextBase, floorBounds)) add('bounds', params);
    currentBase = nextBase;
  });
  const unique = [...new Map(errorDetails.map(detail => [JSON.stringify([detail.key, detail.params]), detail])).values()];
  return { valid: unique.length === 0, errors: unique.map(detail => detail.message), errorDetails: unique, blocks, totalDuration: blocks.reduce((s, b) => s + (finite(duration(b)) && duration(b) >= 1 / 60 && duration(b) <= 600 ? duration(b) : 0), 0) };
}

export class ProgramRunner {
  constructor({ design, program = [], floorBounds = design?.floorBounds ?? DEFAULT_FLOOR_BOUNDS, onPose = () => {}, onEvent = () => {} }) {
    this.design = normalizeDesign(copy(design));
    this.program = copy(program);
    this.onPose = onPose; this.onEvent = onEvent;
    this.validation = validateProgram(this.program, design, floorBounds);
    this.blocks = this.validation.blocks;
    this._pose = { angles: this.design.joints.map(j => j.angle), base: { ...this.design.base } };
    this.initialPose = copy(this._pose);
    this._status = 'idle'; this._index = 0; this._elapsed = 0; this._blockElapsed = 0; this._current = null; this._stepMode = false;
  }
  get pose() { return copy(this._pose); }
  get state() {
    const b = this.blocks[this._index];
    return { status: this._status, index: b?._topIndex ?? -1, flatIndex: this._index, blockId: b?.id ?? null, path: [...(b?._path || [])], iterations: copy(b?._iterations || []), elapsed: this._elapsed, progress: this.validation.totalDuration ? clamp(this._elapsed / this.validation.totalDuration, 0, 1) : 0, commandProgress: this._current ? clamp(this._blockElapsed / duration(this._current.block), 0, 1) : 0, totalDuration: this.validation.totalDuration, errors: [...this.validation.errors], errorDetails: copy(this.validation.errorDetails) };
  }
  play() {
    if (!this.validation.valid) { this._status = 'error'; this.onEvent({ type: 'error', errors: this.validation.errors, errorDetails: copy(this.validation.errorDetails), message: this.validation.errors.join(' ') }); return false; }
    if (this._status === 'complete') this.reset();
    this._stepMode = false; this._status = 'running'; this.onEvent({ type: 'play', ...this.state }); return true;
  }
  pause() { if (this._status === 'running') { this._status = 'paused'; this.onEvent({ type: 'pause', ...this.state }); } }
  reset() {
    this._pose = copy(this.initialPose); this._status = 'idle'; this._index = 0; this._elapsed = 0; this._blockElapsed = 0; this._current = null; this._stepMode = false;
    this.onPose(this.pose); this.onEvent({ type: 'reset', ...this.state });
  }
  step() { if (!this.play()) return false; this._stepMode = true; return true; }
  _begin() {
    if (this._index >= this.blocks.length) { this._status = 'complete'; this.onEvent({ type: 'complete', ...this.state }); return false; }
    const block = this.blocks[this._index], start = copy(this._pose), end = copy(start);
    if (block.type === 'pose') {
      end.angles = [...block.angles]; end.base = { ...end.base, ...(block.base || {}), mobile: this.design.base.mobile, y: this.design.base.y ?? 0, profile: this.design.base.profile ?? 'standard', supportId: this.design.base.supportId ?? 'floor' };
    } else if (block.type === 'joint') {
      const index = this.design.joints.findIndex(j => j.id === block.jointId); end.angles[index] = block.angle;
    } else if (block.type === 'drive') {
      const yaw = start.base.yaw * Math.PI / 180;
      end.base.x -= Math.sin(yaw) * block.distance; end.base.z -= Math.cos(yaw) * block.distance;
    } else if (block.type === 'turn') end.base.yaw += block.angle;
    this._current = { block, start, end }; this._blockElapsed = 0;
    this.onEvent({ type: 'block', block: copy(block), ...this.state });
    return true;
  }
  update(dt) {
    if (this._status !== 'running' || !finite(dt) || dt <= 0) return this.pose;
    let remaining = dt;
    while (remaining > 1e-10 && this._status === 'running') {
      if (!this._current && !this._begin()) break;
      const { block, start, end } = this._current;
      const seconds = duration(block), slice = Math.min(remaining, seconds - this._blockElapsed);
      this._blockElapsed += slice; this._elapsed += slice; remaining -= slice;
      const t = ease(clamp(this._blockElapsed / seconds, 0, 1));
      this._pose.angles = start.angles.map((v, i) => v + (end.angles[i] - v) * t);
      for (const key of ['x', 'z', 'yaw']) this._pose.base[key] = start.base[key] + (end.base[key] - start.base[key]) * t;
      this.onPose(this.pose);
      if (this._blockElapsed >= seconds - 1e-9) {
        this._pose = copy(end); this._current = null; this._blockElapsed = 0; this._index++;
        if (this._index >= this.blocks.length) { this._status = 'complete'; this.onEvent({ type: 'complete', ...this.state }); }
        else if (this._stepMode) { this._status = 'paused'; this._stepMode = false; this.onEvent({ type: 'pause', ...this.state }); }
      }
    }
    return this.pose;
  }
}
