/** Student navigation state is separate from the robot/program being tested. */
export const FLOW_STEPS = Object.freeze(['room', 'task', 'base', 'arm', 'hand', 'program', 'test']);

export function stepIndex(step) { return FLOW_STEPS.indexOf(step); }
const freshFlow = () => ({ step: 'room', furthest: 0, roomChosen: false, taskSeen: false, baseChosen: false, basePlaced: false });
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value) && [Object.prototype, null].includes(Object.getPrototypeOf(value));

function inferredFlow(project) {
  // An empty autosave from the previous UI should still begin with a room choice.
  const hasWork = ['parts', 'program', 'poses', 'attempts'].some(key => Array.isArray(project?.[key]) && project[key].length > 0);
  if (!hasWork) return freshFlow();
  const step = project.program?.length ? 'program' : project.parts?.length ? 'hand' : 'arm';
  return { step, furthest: step === 'program' ? 6 : stepIndex(step), roomChosen: true, taskSeen: true, baseChosen: true, basePlaced: true };
}

/** Preserve progress across device saves and imports without changing the design. */
export function normalizeFlow(raw, project = {}, { fresh = false } = {}) {
  if (fresh) return freshFlow();
  const inferred = inferredFlow(project);
  if (!isRecord(raw)) return inferred;
  const own = key => Object.prototype.hasOwnProperty.call(raw, key);
  let step = own('step') && FLOW_STEPS.includes(raw.step) ? raw.step : inferred.step;
  const roomChosen = own('roomChosen') ? raw.roomChosen === true : inferred.roomChosen;
  const taskSeen = roomChosen && (own('taskSeen') ? raw.taskSeen === true : inferred.taskSeen);
  const baseChosen = taskSeen && (own('baseChosen') ? raw.baseChosen === true : inferred.baseChosen);
  const basePlaced = baseChosen && (own('basePlaced') ? raw.basePlaced === true : baseChosen);
  // Broken/incomplete navigation metadata cannot strand a student on a future page.
  if (!roomChosen && stepIndex(step) > 0) step = 'room';
  else if (!taskSeen && stepIndex(step) > 1) step = 'task';
  else if ((!baseChosen || !basePlaced) && stepIndex(step) > 2) step = 'base';
  else if (!project.joints?.length && stepIndex(step) > 3) step = 'arm';
  const savedFurthest = own('furthest') && Number.isInteger(raw.furthest) ? Math.min(6, Math.max(0, raw.furthest)) : inferred.furthest;
  const prerequisiteMaximum = !roomChosen ? 0 : !taskSeen ? 1 : (!baseChosen || !basePlaced) ? 2 : 6;
  const furthest = Math.max(stepIndex(step), Math.min(prerequisiteMaximum, savedFurthest));
  return { step, furthest, roomChosen, taskSeen, baseChosen, basePlaced };
}

export function hasMovement(blocks, depth = 0) {
  if (!Array.isArray(blocks) || depth > 8) return false;
  return blocks.some(block => block && (
    ['pose', 'joint', 'drive', 'turn'].includes(block.type) ||
    (block.type === 'repeat' && hasMovement(block.steps, depth + 1))
  ));
}

/** Requirements for entering a step; the caller controls visited-step navigation. */
export function stepGate(step, project = {}, { handValid = false, handPending = false, programValid = false } = {}) {
  const index = stepIndex(step), flow = normalizeFlow(project.flow, project);
  const deny = reasonKey => ({ allowed: false, reasonKey });
  if (index < 0) return deny('unknownStep');
  if (index === 0) return { allowed: true, reasonKey: '' };
  if (!flow.roomChosen) return deny('chooseRoom');
  if (index >= 2 && !flow.taskSeen) return deny('seeTask');
  if (index >= 3 && !flow.baseChosen) return deny('chooseBase');
  if (index >= 3 && !flow.basePlaced) return deny('placeBase');
  if (index >= 4 && !project.joints?.length) return deny('addJoint');
  if (index >= 5) {
    if (handPending) return deny('geometryUpdating');
    if (!project.parts?.length) return deny('designTool');
    if (!handValid) return deny('connectTool');
  }
  if (index >= 6) {
    if (!hasMovement(project.program)) return deny('addMovement');
    if (!programValid) return deny('fixProgram');
  }
  return { allowed: true, reasonKey: '' };
}
