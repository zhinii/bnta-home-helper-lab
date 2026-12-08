import {GRIPPER_TYPE,gripState,isGripper} from '../studio/gripper.js?v=home-grip-audit-1';
import {normalizeDesignPlan} from './design-plan.js?v=home-grip-audit-1';
import {createPlan,normalizePlan} from './planning.js';
import {matchingToolChoice} from './tool-choices.js';
import {normalizeDiscovery,selectedTaskIndices} from './lesson.js';
import {HOME_START, HOME_TASKS, HOME_COLLIDERS, FLOOR_REGIONS} from './world-data.js';

const TASK_IDS = HOME_TASKS.map(task => task.id);
export const PROJECT_TYPE = 'bnta-home-helper-v2';
export function emptyPrograms() { return Object.fromEntries(TASK_IDS.map(id => [id, []])); }
const STAGES = ['intro', 'explore', 'base', 'arm', 'tool', 'program', 'test', 'complete'];
const copy = value => JSON.parse(JSON.stringify(value));
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const label = (value, fallback, limit = 60) => typeof value === 'string' ? value.trim().slice(0, limit) || fallback : fallback;

function fail(message) { throw new Error(message); }
function number(value, name, min = -2000, max = 2000) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    fail(`${name} must be a number from ${min} to ${max}.`);
  }
  return value;
}
function vector(value, name, bounds = [[-2000,2000],[-2000,2000],[-2000,2000]]) {
  if (!Array.isArray(value) || value.length !== bounds.length) fail(`${name} needs ${bounds.length} numbers.`);
  return value.map((v, i) => number(v, `${name} ${i + 1}`, ...bounds[i]));
}
function base(value, name = 'Robot position') {
  if (!object(value)) fail(`${name} is missing.`);
  if (value.mobile !== undefined && value.mobile !== true) fail('The home robot needs a mobile base.');
  if (value.driveType !== undefined && !['wheels','omni'].includes(value.driveType)) fail('Choose wheels or omni wheels.');
  return {
    x:number(value.x, `${name}: left/right`),
    y:number(value.y ?? 0, `${name}: height`, 0, 0),
    z:number(value.z, `${name}: forward/back`),
    yaw:number(value.yaw, `${name}: heading`, -36000, 36000),
    mobile:true, profile:'standard', driveType:value.driveType || 'omni',
    supportId:label(value.supportId, 'floor', 80),
  };
}
function uniqueIds(items, name) {
  if (new Set(items.map(item => item.id)).size !== items.length) fail(`${name} have duplicate identifiers. Save each item separately.`);
}
function design(value) {
  if (!object(value)) fail('This file is missing its robot design.');
  if (!Array.isArray(value.joints) || value.joints.length > 500) fail('The robot needs a list of at most 500 links.');
  if (!Array.isArray(value.parts) || value.parts.length > 500) fail('The tool needs a list of at most 500 shapes.');
  const joints = value.joints.map((j, i) => {
    const name = `Link ${i + 1}`;
    if (!object(j) || !['x','y','z'].includes(j.axis)) fail(`${name} needs a valid movement direction.`);
    const min = number(j.min ?? -180, `${name}: minimum angle`, -360, 360);
    const max = number(j.max ?? 180, `${name}: maximum angle`, min, 360);
    return {id:label(j.id, `joint-${i + 1}`, 100), name:label(j.name, name), axis:j.axis,
      length:number(j.length, `${name}: length`, 0, 220), width:number(j.width, `${name}: width`, 8, 80),
      min, max, angle:number(j.angle, `${name}: angle`, min, max)};
  });
  const parts = value.parts.map((p, i) => {
    const name = `Shape ${i + 1}`;
    if (!object(p) || !['box','wedge','cylinder','ring'].includes(p.type)) fail(`${name} has an unknown shape type.`);
    if (!['add','cut'].includes(p.operation)) fail(`${name} must add material or cut an opening.`);
    const size = vector(p.size, `${name}: size`, [[1,220],[1,220],[1,220]]);
    if (p.type === 'ring' && (size[0] < 10 || size[1] < 10)) fail(`${name}: a ring must be at least 10 mm wide and long.`);
    return {id:label(p.id, `part-${i + 1}`, 100), type:p.type, operation:p.operation,
      position:vector(p.position, `${name}: position`, [[-150,150],[-100,220],[-100,150]]), size,
      rotation:vector(p.rotation, `${name}: rotation`, [[-180,180],[-180,180],[-180,180]])};
  });
  uniqueIds(joints, 'Links'); uniqueIds(parts, 'Shapes');
  if(value.tool!==undefined&&value.tool!==GRIPPER_TYPE)fail('Unknown robot gripper.');
  return {base:base(value.base), joints, parts,...(value.tool?{tool:value.tool}:{})};
}
function pose(value, robot, name = 'Recorded position') {
  if (!object(value)) fail(`${name} is missing.`);
  if (!Array.isArray(value.angles) || value.angles.length !== robot.joints.length) fail(`${name} uses a different number of joints. Record it again.`);
  if(value.grip!==undefined&&!['open','closed'].includes(value.grip))fail(`${name}: choose Open or Close for the gripper.`);
  return {...(value.grip!==undefined||isGripper(robot)?{grip:gripState(value)}:{}),base:base(value.base, name), angles:value.angles.map((a, i) => number(a, `${name}: joint ${i + 1}`, robot.joints[i].min, robot.joints[i].max))};
}
function move(value, robot, i) {
  if (!object(value)) fail(`Move ${i + 1} is missing.`);
  return {id:label(value.id, `move-${i + 1}`, 100), name:label(value.name, `Move ${i + 1}`),
    ...pose(value, robot, `Move ${i + 1}`), duration:number(value.duration ?? 2, `Move ${i + 1}: duration`, .017, 600)};
}
function moveList(value, robot, name) {
  if (!Array.isArray(value) || value.length > 2000) fail(`${name} needs a list of at most 2000 moves.`);
  const moves = value.map((m, i) => move(m, robot, i)); uniqueIds(moves, `${name} moves`); return moves;
}

// These fingerprints detect stale project work. They are not security signatures
// or evidence that imported files have been physically re-tested.
function fingerprint(value) {
  const source = JSON.stringify(value); let a = 2166136261, b = 5381;
  for (let i = 0; i < source.length; i++) { const c = source.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b, 33) ^ c; }
  return `home2-${(a >>> 0).toString(16).padStart(8, '0')}${(b >>> 0).toString(16).padStart(8, '0')}-${source.length}`;
}
export function designFingerprint(value) { return fingerprint(design(value)); }
export function programFingerprint(moves) {
  // Fixed property order makes JSON save/open stable even if callers built an
  // equivalent base object in a different property order.
  return fingerprint(moves.map(m => ({id:m.id, name:m.name, base:base(m.base), angles:[...m.angles], duration:m.duration ?? 2,...(m.grip!==undefined?{grip:gripState(m)}:{})})));
}

function sceneFingerprint() {
  return fingerprint({armGeometry:'round-tapered-v1',tasks:HOME_TASKS.map(t => ({id:t.id, objectKey:t.objectKey || t.id, source:t.source, target:t.target, scenario:t.scenario})), colliders:HOME_COLLIDERS, floorRegions:FLOOR_REGIONS});
}

function createLegacyProject() {
  return {type:PROJECT_TYPE, version:1, sceneFingerprint:sceneFingerprint(), name:'My home helper', stage:'intro', introIndex:0, activeTask:0, baseChosen:false, basePlaced:false,
    design:{tool:GRIPPER_TYPE,base:{...HOME_START, y:0, mobile:true, profile:'standard', driveType:'omni'}, joints:[], parts:[]},
    designPlan:normalizeDesignPlan(),planning:createPlan(),discovery:{found:['bin','plant','parcel'],notes:{},reviewed:true},toolChoice:null,programs:emptyPrograms(), results:{}, draft:null, notice:''};
}

export function validateMoves(robotInput, moves) {
  const errors = []; let robot;
  try { robot = design(robotInput); } catch (error) { return {valid:false, errors:[error.message]}; }
  if (!robot.joints.length) errors.push('Add at least one arm link before recording moves.');
  if (!Array.isArray(moves) || !moves.length) errors.push('Record at least one move before testing.');
  else if (moves.length > 2000) errors.push('This program has too many moves to open safely.');
  else {
    moves.forEach((m, i) => { try { move(m, robot, i); } catch (error) { errors.push(error.message); } });
    if (new Set(moves.map(m => m?.id)).size !== moves.length) errors.push('Two moves have the same identifier. Record them separately.');
  }
  return {valid:errors.length === 0, errors};
}

let nextId = 0;
export function makeMove(value, name = 'Move') {
  if (!object(value) || !Array.isArray(value.angles) || !value.angles.every(a => typeof a === 'number' && Number.isFinite(a))) fail('Move the robot to a valid position before recording.');
  return {id:globalThis.crypto?.randomUUID?.() || `move-${Date.now()}-${++nextId}`, name:label(name, 'Move'),
    base:base(value.base), angles:[...value.angles], duration:2,...(value.grip!==undefined?{grip:gripState(value)}:{})};
}

function samePose(a, b) {
  return gripState(a)===gripState(b)&&a.angles.length === b.angles.length && a.angles.every((v, i) => Math.abs(v - b.angles[i]) < 1e-5)
    && ['x','y','z','yaw'].every(k => Math.abs((a.base[k] ?? 0) - (b.base[k] ?? 0)) < 1e-5);
}
function objectPose(value) {
  if (!object(value)) fail('The saved object position is missing.');
  const position = vector(value.position, 'Saved object position');
  const quaternion = vector(value.quaternion, 'Saved object rotation', [[-1,1],[-1,1],[-1,1],[-1,1]]);
  if (Math.abs(Math.hypot(...quaternion) - 1) > .001) fail('The saved object rotation is invalid.');
  return {position, quaternion};
}

function savedObjectState(record, task) {
  const savedPose = objectPose(record.objectPose || record.objectState?.pose);
  if (record.objectState?.pose && JSON.stringify(objectPose(record.objectState.pose)) !== JSON.stringify(savedPose)) fail('The saved object positions disagree.');
  const state = {pose:savedPose};
  if (task.scenario.objective === 'water') {
    const water = record.objectState?.water;
    if (!object(water)) fail('The saved watering result is missing its water volume.');
    const capacity = task.scenario.waterStation.capacity, required = task.scenario.waterTarget.requiredVolume;
    if (water.capacity !== capacity || water.required !== required) fail('The saved water amounts belong to a different task.');
    state.water = {
      volume:number(water.volume, 'Water remaining', 0, capacity),
      delivered:number(water.delivered, 'Water delivered', required - 1e-6, required + 1e-6),
      spilled:number(water.spilled, 'Water spilled', 0, 10000),
      filled:number(water.filled, 'Water collected', 0, 10000), capacity, required,
    };
    state.water.delivered = required;
  }
  return state;
}

/** Validate into a new value before the caller replaces any existing work. */
function normalizeLegacyProject(raw) {
  if (raw?.type === 'bnta-hutong-helper' || raw?.type === 'bnta-home-robot') {
    const migrated=createLegacyProject();migrated.design=design(raw.design);migrated.design.base={...migrated.design.base,...HOME_START};migrated.baseChosen=!!raw.baseChosen;migrated.stage='intro';migrated.notice='Your robot design was imported. Choose a new starting point and record new points for this house.';return migrated;
  }
  if (!object(raw) || raw.type !== PROJECT_TYPE) fail('Choose a Home Helper robot project JSON file.');
  if (raw.version !== 1) fail('This project version is not supported by this Home Helper studio.');
  if (!STAGES.includes(raw.stage)) fail('The saved project has an unknown step.');
  if (typeof raw.baseChosen !== 'boolean' || typeof raw.basePlaced !== 'boolean') fail('The saved project is missing its base choice or starting position.');
  const result = createLegacyProject();
  result.name = label(raw.name, result.name);
  result.planning = normalizePlan(raw.planning);
  result.designPlan = normalizeDesignPlan(raw.designPlan);
  result.discovery={...normalizeDiscovery(raw.discovery),found:['bin','plant','parcel'],reviewed:true};
  result.design = design(raw.design);
  // Keep saved geometry and programs exactly as imported; only current,
  // unedited presets receive the new preset's name and fit instructions.
  result.toolChoice=matchingToolChoice(raw.toolChoice,result.design.parts);
  result.baseChosen = raw.baseChosen;
  result.basePlaced = raw.basePlaced && raw.baseChosen;
  result.introIndex = number(raw.introIndex ?? 0, 'Introduction step', 0, 2);
  result.activeTask = number(raw.activeTask ?? 0, 'Current task', 0, TASK_IDS.length - 1);
  if (!Number.isInteger(result.introIndex) || !Number.isInteger(result.activeTask)) fail('Saved step numbers must be whole numbers.');
  if (!object(raw.programs)) fail('This project is missing its task programs.');
  for (const id of TASK_IDS) result.programs[id] = moveList(raw.programs[id], result.design, id);
  result.stage = raw.stage;
  const sceneChanged = raw.sceneFingerprint !== result.sceneFingerprint;
  const saved = !sceneChanged && object(raw.results) ? raw.results : {}, expectedFingerprint = designFingerprint(result.design);
  let expectedStart = {base:copy(result.design.base), angles:result.design.joints.map(j => j.angle),...(isGripper(result.design)?{grip:'open'}:{})}, completed = 0, discarded = sceneChanged && Object.keys(raw.results || {}).length > 0;
  const plan=selectedTaskIndices(result),plannedIds=plan.map(i=>TASK_IDS[i]);
  for (const id of plannedIds) {
    const record = saved[id];
    if (!record) break;
    try {
      if (!object(record) || record.success !== true || !result.programs[id].length || record.fingerprint !== expectedFingerprint
        || record.movesFingerprint !== programFingerprint(result.programs[id])) throw new Error('stale');
      const startPose = pose(record.startPose, result.design), endPose = pose(record.endPose, result.design), finalMove = result.programs[id].at(-1);
      if (!samePose(startPose, expectedStart) || !samePose(endPose, finalMove)) throw new Error('stale');
      const objectState = savedObjectState(record, HOME_TASKS.find(t => t.id === id));
      result.results[id] = {success:true, fingerprint:expectedFingerprint, movesFingerprint:record.movesFingerprint,
        startPose, endPose, objectPose:objectState.pose, objectState};
      expectedStart = endPose; completed++;
    } catch { discarded = true; break; }
  }
  if (Object.keys(saved).some(id => TASK_IDS.includes(id) && !result.results[id])) discarded = true;
  if (discarded) result.notice = 'Your design and moves were kept. Run the tasks again because the saved results no longer match them.';
  result.activeTask = plan.includes(result.activeTask)?plan[Math.min(plan.indexOf(result.activeTask),completed,plan.length-1)]:plan[Math.min(completed,plan.length-1)]??0;
  if (result.stage === 'complete' && completed < plan.length) result.stage = 'program';
  // Running is transient. Resume an unfinished test in its editable program,
  // but do not make students repeat a validated saved success simply because
  // they saved before choosing Next. A full chain resumes at completion.
  if (result.stage === 'test') {
    const currentSavedSuccess = !!result.results[TASK_IDS[result.activeTask]];
    if (currentSavedSuccess) {
      result.activeTask = plan[Math.min(completed,plan.length-1)]??0;
      result.stage = completed === plan.length ? 'complete' : 'program';
      if (!result.notice) result.notice = completed === plan.length
        ? 'Your saved task results were restored.'
        : 'Your completed test was restored. Continue with the next job using the same robot.';
    } else result.stage = 'program';
  }
  if ((!result.baseChosen || !result.basePlaced) && STAGES.indexOf(result.stage) > STAGES.indexOf('base')) result.stage = 'base';
  else if (!result.design.joints.length && STAGES.indexOf(result.stage) > STAGES.indexOf('arm')) result.stage = 'arm';
  else if (!isGripper(result.design)&&!result.design.parts.some(p => p.operation === 'add') && STAGES.indexOf(result.stage) > STAGES.indexOf('tool')) result.stage = 'tool';
  // All three household jobs are assigned; old discovery progress never gates design.
  if(raw.draft) {
    try { result.draft=normalizeDraft(raw.draft,result); }
    catch { result.notice='Your robot and recorded points were kept. An incompatible unfinished draft was discarded.'; }
  }
  return result;
}

// Drafts are recoverable editor state, never executable program points.
export function normalizeDraft(raw,project) {
  if(!object(raw))fail('Invalid draft');
  if(raw.kind==='observation') {
    if(project.stage!=='intro'||raw.objectId!==null&&!['bin','plant','parcel'].includes(raw.objectId))fail('Invalid observation draft');
    return {kind:'observation',objectId:raw.objectId,name:String(raw.name||'').slice(0,80),note:String(raw.note||'').slice(0,300)};
  }
  if(raw.kind!=='program'||project.stage!=='program'||raw.taskId!==TASK_IDS[project.activeTask]||raw.designFingerprint!==designFingerprint(project.design)||raw.programFingerprint!==programFingerprint(project.programs[raw.taskId]))fail('Incompatible movement draft');
  const editingId=raw.editingId===null?null:raw.editingId;
  if(editingId!==null&&!project.programs[raw.taskId].some(m=>m.id===editingId))fail('Missing edited point');
  const insertAfterId=raw.insertAfterId??null;
  if(insertAfterId!==null&&(editingId!==null||!project.programs[raw.taskId].some(m=>m.id===insertAfterId)))fail('Missing insertion point');
  const selectedJoint=number(raw.selectedJoint??0,'Selected joint',0,project.design.joints.length-1);
  if(!Number.isInteger(selectedJoint))fail('Invalid joint');
  return {kind:'program',taskId:raw.taskId,designFingerprint:raw.designFingerprint,programFingerprint:raw.programFingerprint,pose:pose(raw.pose,project.design),origin:pose(raw.origin,project.design),editingId,insertAfterId,selectedJoint,mode:raw.mode==='drive'?'drive':'arm'};
}


/** Each task owns its geometry and recording; changing a later arm cannot rewrite an earlier one. */
export function createProject() {
  return {...createLegacyProject(), version:2, activeTask:3, taskDesigns:{}, taskStarts:{}, archives:{}, playbackVerified:false};
}

export function normalizeProject(raw) {
  if (raw?.version !== 2) {
    const old=normalizeLegacyProject(raw), migrated={...old,version:2,activeTask:3,stage:old.stage==='intro'?'intro':'explore',results:{},taskDesigns:{},taskStarts:{},archives:{},playbackVerified:false};
    for(const id of TASK_IDS) if(old.programs[id]?.length) {
      migrated.taskDesigns[id]=copy(old.design);
      migrated.taskStarts[id]=copy(old.results[id]?.startPose||{base:old.design.base,angles:old.design.joints.map(j=>j.angle),grip:'open'});
    }
    migrated.designPlan={...normalizeDesignPlan(old.designPlan),task:0};
    migrated.notice='Your earlier arm and recordings were kept. Test the package, pot and bin in the new order.';
    return migrated;
  }
  if(!object(raw)||raw.type!==PROJECT_TYPE||!STAGES.includes(raw.stage))fail('Choose a valid Home Helper project.');
  const result=createProject();
  result.name=label(raw.name,result.name);result.design=design(raw.design);
  result.baseChosen=raw.baseChosen===true;result.basePlaced=raw.basePlaced===true&&result.baseChosen;
  result.discovery={found:['parcel','plant','bin'],notes:{},reviewed:true};
  result.planning=normalizePlan(raw.planning);result.designPlan=normalizeDesignPlan(raw.designPlan);
  result.introIndex=number(raw.introIndex??0,'Introduction step',0,2);
  if(!Number.isInteger(result.introIndex))fail('Introduction step must be a whole number.');
  const order=[3,1,0];
  result.activeTask=order.includes(raw.activeTask)?raw.activeTask:3;
  result.stage=raw.stage==='test'?'program':raw.stage;
  if(!object(raw.programs))fail('This project is missing its task recordings.');
  for(const id of TASK_IDS) {
    const savedDesign=raw.taskDesigns?.[id];
    if(savedDesign)result.taskDesigns[id]=design(savedDesign);
    const arm=result.taskDesigns[id]||result.design;
    result.programs[id]=moveList(raw.programs[id]||[],arm,id);
    if(raw.taskStarts?.[id])result.taskStarts[id]=pose(raw.taskStarts[id],arm,`${id} starting position`);
    const attempts=raw.archives?.[id]||[];
    if(!Array.isArray(attempts)||attempts.length>50)fail('A task can keep at most 50 previous attempts.');
    result.archives[id]=attempts.map(a=>{
      const robot=design(a.design);
      return {design:robot,startPose:pose(a.startPose,robot),moves:moveList(a.moves,robot,'Previous attempt')};
    });
  }
  const activeId=TASK_IDS[result.activeTask];
  // Current editor geometry is the authoritative draft for the active task.
  if(result.taskDesigns[activeId]&&designFingerprint(result.design)!==designFingerprint(result.taskDesigns[activeId]))fail('The current arm and its saved task design disagree.');
  result.taskDesigns[activeId]=copy(result.design);
  if(result.programs[activeId].length)validateOrFail(result.design,result.programs[activeId]);
  for(const index of order) {
    const id=TASK_IDS[index],arm=result.taskDesigns[id],record=raw.results?.[id];
    if(raw.sceneFingerprint!==result.sceneFingerprint||!arm||!(record?.success||record?.attempted)||!result.programs[id].length)continue;
    try {
      if(record.fingerprint!==designFingerprint(arm)||record.movesFingerprint!==programFingerprint(result.programs[id]))continue;
      const initial=pose(record.startPose,arm),end=pose(record.endPose,arm);
      if(!samePose(initial,result.taskStarts[id]||{base:arm.base,angles:arm.joints.map(j=>j.angle),grip:'open'})||(record.success&&!samePose(end,result.programs[id].at(-1))))continue;
      const objectState=savedObjectState(record,HOME_TASKS[index]);
      result.results[id]={attempted:true,success:record.success===true,message:label(record.message,record.success?'Task passed.':'Attempt saved. You can continue or improve it later.',500),moveIndex:number(record.moveIndex??result.programs[id].length-1,'Test move',0,result.programs[id].length-1),fingerprint:record.fingerprint,movesFingerprint:record.movesFingerprint,startPose:initial,endPose:end,objectPose:objectState.pose,objectState};
    } catch { /* Keep the design and recording, discard stale success evidence. */ }
  }
  // Attempted tasks unlock the next task even when the physical test did not pass.
  let gap=false;for(const index of order){const id=TASK_IDS[index];if(!result.results[id])gap=true;else if(gap)delete result.results[id];}
  const unfinished=order.findIndex(i=>!result.results[TASK_IDS[i]]);
  if(unfinished>=0&&order.indexOf(result.activeTask)>unfinished){
    result.activeTask=order[unfinished];
    result.design=copy(result.taskDesigns[TASK_IDS[result.activeTask]]||result.design);
    result.taskDesigns[TASK_IDS[result.activeTask]]=copy(result.design);
    result.stage='explore';result.notice='Earlier task changes need a new test. Your later designs and recordings were kept.';
  }
  if(result.stage==='complete'&&order.some(i=>!result.results[TASK_IDS[i]]))result.stage='program';
  if(!result.basePlaced||!result.design.joints.length)result.stage=['intro','explore'].includes(result.stage)?result.stage:'explore';
  result.designPlan.task=order.indexOf(result.activeTask);
  result.playbackVerified=false;
  if(raw.draft)try{result.draft=normalizeDraft(raw.draft,result);}catch{result.notice='Your recordings were kept. An incompatible point edit was discarded.';}
  return result;
}
function validateOrFail(robot,moves){const check=validateMoves(robot,moves);if(!check.valid)fail(check.errors[0]);}
