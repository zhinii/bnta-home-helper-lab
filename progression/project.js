import {STANDARD_BASE, PROGRESSION_JOINTS} from '../home/progression.js';

export const PROJECT_TYPE = 'bnta-arm-progression-v1';
export const PROJECT_VERSION = 1;
export const TASK_IDS = Object.freeze(['parcel', 'plant', 'bin']);
export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const PROJECT_SCENE_REVISION = 'shared-house-v1';
const LEGACY_SCENE_REVISION = 'isolated-workcells-v1';
const MODES = ['intro', 'plan', 'program', 'complete'];
const clone = value => JSON.parse(JSON.stringify(value));
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const fail = message => { throw new Error(message); };
const label = (value, fallback, limit = 80) => typeof value === 'string' ? value.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, limit) || fallback : fallback;
function number(value, name, min, max) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) fail(`${name} must be a number from ${min} to ${max}.`);
  return value;
}
function integer(value, name, min, max) {
  const result = number(value, name, min, max);
  if (!Number.isInteger(result)) fail(`${name} must be a whole number.`);
  return result;
}
function uniqueIds(items, name) {
  if (new Set(items.map(item => item.id)).size !== items.length) fail(`${name} contain duplicate identifiers.`);
}
function base(value, name = 'Base position') {
  if (!object(value)) fail(`${name} is missing.`);
  if (value.mobile !== undefined && value.mobile !== false) fail('The standard base must stay parked during a challenge.');
  return {...STANDARD_BASE,
    x:number(value.x ?? 0, `${name}: left/right`, -240, 240),
    y:number(value.y ?? 0, `${name}: height`, 0, 0),
    z:number(value.z ?? 0, `${name}: forward/back`, -240, 240),
    yaw:number(value.yaw ?? 0, `${name}: heading`, -180, 180)};
}
export function normalizeDesign(value) {
  if (!object(value)) fail('This file is missing its robot design.');
  if (!Array.isArray(value.joints) || value.joints.length > 5) fail('This lesson supports up to five arm joints.');
  if (value.tool != null && value.tool !== 'universal-gripper') fail('Choose the supplied universal gripper.');
  const joints = value.joints.map((joint, index) => {
    const spec = PROGRESSION_JOINTS[index], name = `Joint ${index + 1}`;
    if (!object(joint) || !['x', 'y', 'z'].includes(joint.axis)) fail(`${name} needs an X, Y or Z movement axis.`);
    const min = number(joint.min ?? spec.min, `${name}: minimum angle`, -180, 180);
    const max = number(joint.max ?? spec.max, `${name}: maximum angle`, min, 180);
    return {id:label(joint.id, `joint-${index + 1}`, 100), name:label(joint.name, spec.name), axis:joint.axis,
      length:number(joint.length, `${name}: length`, 10, 120), width:number(joint.width ?? spec.width, `${name}: width`, 8, 24),
      angle:number(joint.angle ?? 0, `${name}: angle`, min, max), min, max, minLength:spec.minLength, maxLength:spec.maxLength};
  });
  uniqueIds(joints, 'Joints');
  return {base:base(value.base), joints, tool:value.tool ?? null, parts:[]};
}
export function emptyPrograms() { return Object.fromEntries(TASK_IDS.map(id => [id, []])); }
export function createProject() {
  return {type:PROJECT_TYPE, version:PROJECT_VERSION, name:'My robot arm', mode:'intro', stage:0, selectedTask:0, review:false,
    design:{base:{...STANDARD_BASE}, joints:[], tool:null, parts:[]}, sceneRevision:PROJECT_SCENE_REVISION, checkpoints:{}, milestones:{}, programs:emptyPrograms(), programDesigns:{}, programScenes:{}, programHistory:{}, draftPose:null, draftDesign:null, draftTask:0, startPose:null, startDesign:null, worldState:{}, results:{}, sequenceResult:null};
}

// Preview angles are deliberately omitted: articulating a design is not a
// geometry change. This fingerprint detects stale work; it is not proof.
export function designSignature(value) {
  const design = normalizeDesign(value);
  const content = JSON.stringify({...design, joints:design.joints.map(({angle, ...joint}) => joint)});
  let hash = 2166136261;
  for (let i = 0; i < content.length; i++) hash = Math.imul(hash ^ content.charCodeAt(i), 16777619);
  return `arm1-${(hash >>> 0).toString(16)}-${content.length}`;
}
function pose(value, design, name) {
  if (!object(value) || !Array.isArray(value.angles) || value.angles.length !== design.joints.length) fail(`${name} uses a different number of joints. Record it again.`);
  if (!['open', 'closed'].includes(value.grip ?? 'open')) fail(`${name} needs an open or closed gripper.`);
  return {base:base(value.base ?? design.base, name), grip:value.grip ?? 'open',
    angles:value.angles.map((angle, index) => number(angle, `${name}: joint ${index + 1}`, design.joints[index].min, design.joints[index].max))};
}
function actionFields(value, name) {
  const result = {};
  if (value.actionId !== undefined) {
    if (typeof value.actionId !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,99}$/.test(value.actionId)) fail(`${name} has an invalid action group identifier.`);
    result.actionId = value.actionId;
  }
  if (value.action !== undefined) {
    if (!['approach', 'grasp', 'lift', 'turn', 'carry', 'lower', 'release', 'withdraw', 'move', 'hold', 'manual'].includes(value.action)) fail(`${name} has an unknown action type.`);
    result.action = value.action;
  }
  return result;
}
function move(value, design, index) {
  if (!object(value)) fail(`Move ${index + 1} is missing.`);
  return {id:label(value.id, `move-${index + 1}`, 100), name:label(value.name, `Move ${index + 1}`),
    ...pose(value, design, `Move ${index + 1}`), ...actionFields(value, `Move ${index + 1}`), duration:number(value.duration ?? 2, `Move ${index + 1}: duration`, .05, 60)};
}
let nextId = 0;
function id(prefix) { return `${prefix}-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${++nextId}`}`; }
export function makeMove(value, name = 'Move', design) {
  if (!design) {
    if (!object(value) || !Array.isArray(value.angles) || !value.angles.every(v => typeof v === 'number' && Number.isFinite(v))) fail('Move the robot to a valid position before recording.');
    return {id:id('move'), name:label(name, 'Move'), base:base(value.base), angles:[...value.angles], grip:value.grip === 'closed' ? 'closed' : 'open', ...actionFields(value, 'Move'), duration:2};
  }
  return move({...value, id:id('move'), name}, normalizeDesign(design), 0);
}
function safeData(value, depth = 0) {
  if (depth > 12) fail('The saved check is too deeply nested.');
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return value;
  if (typeof value === 'number') { if (!Number.isFinite(value)) fail('The saved check contains an invalid number.'); return value; }
  if (Array.isArray(value)) {
    if (value.length > 2000) fail('The saved check contains too many entries.');
    return value.map(item => safeData(item, depth + 1));
  }
  if (object(value)) return Object.fromEntries(Object.entries(value).filter(([key, item]) => !['__proto__', 'constructor', 'prototype'].includes(key) && item !== undefined).map(([key, item]) => [key, safeData(item, depth + 1)]));
  fail('The saved check contains unsupported data.');
}
export function captureCheckpoint(project, taskId, check) {
  const index = TASK_IDS.indexOf(taskId);
  if (index < 0) fail('Choose a valid planning challenge.');
  const snapshot = normalizeDesign(project.design);
  if (snapshot.tool !== 'universal-gripper') fail('Attach the gripper before saving this planning checkpoint.');
  if (!object(check) || !(check.passed === true || check.success === true || check.valid === true)) fail('Pass the motion check before saving this planning checkpoint.');
  const checkpoint = {taskId, design:snapshot, signature:designSignature(snapshot), check:safeData(check), verified:true};
  project.checkpoints[taskId] = checkpoint;
  return checkpoint;
}
/** Recorded programs always keep the geometry they were authored for. */
function ensureProgramSnapshots(project) {
  project.programDesigns ??= {};project.programScenes ??= {};project.programHistory ??= {};
  for (const taskId of TASK_IDS) if (project.programs?.[taskId]?.length && !project.programDesigns[taskId]) {
    project.programDesigns[taskId] = normalizeDesign(project.design);
    project.programScenes[taskId] = project.sceneRevision || PROJECT_SCENE_REVISION;
  }
}
export function invalidateProgramResults(project, taskId) {
  const index=TASK_IDS.indexOf(taskId);if(index<0)fail('Choose a valid task.');
  for(let i=index;i<TASK_IDS.length;i++)delete project.results[TASK_IDS[i]];
  project.sequenceResult=null;
  if(project.mode==='complete')project.mode='program';
}
export function programSignature(project,taskId){
  const content=JSON.stringify(project.programs?.[taskId]||[]);let hash=2166136261;for(let i=0;i<content.length;i++)hash=Math.imul(hash^content.charCodeAt(i),16777619);return `program1-${(hash>>>0).toString(16)}-${content.length}`;
}
export function programCompatible(project, taskId) {
  const list=project.programs?.[taskId];
  if(!Array.isArray(list))return false;
  if(!list.length)return true;
  const original=project.programDesigns?.[taskId] || project.design;
  try {
    return designSignature(original)===designSignature(project.design) &&
      (project.programScenes?.[taskId] || project.sceneRevision || PROJECT_SCENE_REVISION)===PROJECT_SCENE_REVISION &&
      list.every(step=>Array.isArray(step.angles)&&step.angles.length===project.design.joints.length);
  } catch {return false;}
}
/** Call before appending new points. Existing incompatible points need the
 * explicit Adapt action; they are never silently overwritten or padded. */
export function noteProgramEdit(project, taskId) {
  if(!TASK_IDS.includes(taskId))fail('Choose a valid task.');
  ensureProgramSnapshots(project);
  if(project.programs[taskId].length&&!programCompatible(project,taskId))fail('Adapt this saved program to the current arm before adding new movements.');
  project.programDesigns[taskId]=normalizeDesign(project.design);
  project.programScenes[taskId]=PROJECT_SCENE_REVISION;
  invalidateProgramResults(project,taskId);
  return project;
}
function mapPose(value, oldDesign, nextDesign) {
  const byId=new Map(oldDesign.joints.map((joint,i)=>[joint.id,value.angles?.[i]]));
  return {base:clone(nextDesign.base),grip:value.grip==='closed'?'closed':'open',angles:nextDesign.joints.map(joint=>{
    const previous=byId.get(joint.id),angle=Number.isFinite(previous)?previous:Math.max(joint.min,Math.min(joint.max,0));
    return Math.max(joint.min,Math.min(joint.max,angle));
  })};
}
export function setDraftPose(project, value, taskIndex=project.selectedTask) {
  project.draftTask=integer(taskIndex,'Draft task',0,2);
  project.draftDesign=normalizeDesign(project.design);
  project.draftPose=pose(value,project.draftDesign,'Unrecorded preview');
  return project.draftPose;
}
export function setProgramStart(project,value){project.startDesign=normalizeDesign(project.design);project.startPose=pose(value,project.startDesign,'Program starting position');return project.startPose;}
export function taskStartPose(project,index,{fallback}={}) {
  integer(index,'Task',0,2);
  if(index>0){const previous=TASK_IDS[index-1],points=project.programs[previous];
    if(points?.length){const previousDesign=project.programDesigns?.[previous]||project.design;return pose(mapPose(points.at(-1),previousDesign,project.design),project.design,'Previous task endpoint');}
  }
  const defaultPose={base:clone(project.design.base),angles:project.design.joints.map(j=>j.angle),grip:'open'};
  if(index===0&&project.startPose)return pose(mapPose(project.startPose,project.startDesign||project.design,project.design),project.design,'Program start');
  return pose(fallback||defaultPose,project.design,'Task start');
}
export function invalidateAfterDesignEdit(project, stage = project.stage) {
  integer(stage, 'Planning challenge', 0, 2);
  project.checkpoints={};project.results={};project.sequenceResult=null;
  if(project.draftPose){const previous=project.draftDesign||project.design;project.draftPose=mapPose(project.draftPose,previous,project.design);project.draftDesign=normalizeDesign(project.design);}
  if(project.startPose){project.startPose=mapPose(project.startPose,project.startDesign||project.design,project.design);project.startDesign=normalizeDesign(project.design);}
  if (project.mode === 'complete') project.mode = 'program';
  return project;
}
/** Explicitly retain the original, then adapt the selected task to the new arm.
 * Guided groups are recalculated when supplied. Manual points keep angles by
 * joint identity; added joints begin at neutral and every result needs retest. */
export function adaptTaskProgram(project,taskId,{guideMoves=[]}={}) {
  if(!TASK_IDS.includes(taskId))fail('Choose a valid task.');
  ensureProgramSnapshots(project);
  const oldDesign=normalizeDesign(project.programDesigns[taskId]||project.design),nextDesign=normalizeDesign(project.design);
  const original=project.programs[taskId]||[],groups=[];
  for(const point of original){const key=point.actionId||point.id;let group=groups.at(-1);if(!group||group.key!==key){group={key,points:[]};groups.push(group);}group.points.push(point);}
  let manualCount=0,guidedCount=0;
  const adapted=groups.flatMap(group=>{
    const first=group.points[0],type=first.action;
    const matching=type&&!['manual','move','hold'].includes(type)?guideMoves.filter(point=>point.action===type):[];
    if(matching.length){guidedCount++;return matching.map((point,i)=>move({...point,id:group.points[i]?.id||id('move'),actionId:first.actionId||group.key,action:type,name:first.name},nextDesign,i));}
    manualCount+=group.points.length;
    return group.points.map((point,i)=>move({...point,...mapPose(point,oldDesign,nextDesign)},nextDesign,i));
  });
  if(adapted.length>500)fail('The adapted program exceeds 500 positions. Remove unused actions first.');
  uniqueIds(adapted,'Adapted program moves');
  if(original.length){
    const history=project.programHistory[taskId]??=[];
    if(history.length>=20)fail('This task already has 20 archived versions. Save a copy before creating another project.');
    history.push({design:oldDesign,program:clone(original),sceneRevision:project.programScenes[taskId]||project.sceneRevision||LEGACY_SCENE_REVISION,reason:'Before explicit adaptation'});
  }
  project.programs[taskId]=adapted;project.programDesigns[taskId]=nextDesign;project.programScenes[taskId]=PROJECT_SCENE_REVISION;
  invalidateProgramResults(project,taskId);
  return {program:adapted,guidedCount,manualCount,message:manualCount?'Program adapted. New joints start at neutral in manual moves. Check each movement and run it again.':'Guided actions recalculated for this arm. Run the program again to verify it.'};
}

/** Save a successful task together with the exact robot and program that ran it.
 * These stage records are history, independent of the current robot's results. */
export function recordMilestone(project, taskId, result = project.results?.[taskId]) {
  const index = TASK_IDS.indexOf(taskId);
  if (index < 0) fail('Choose a valid task to preserve.');
  const design = normalizeDesign(project.design), signature = designSignature(design);
  if (design.tool !== 'universal-gripper') fail('Attach the gripper before preserving a successful task.');
  if(!programCompatible(project,taskId))fail('Adapt and test this program with the current arm before preserving it.');
  if (!object(result) || result.success !== true || result.verified !== true || result.signature !== signature || (result.programSignature && result.programSignature !== programSignature(project,taskId))) fail('Pass this task with the current arm and program before preserving it.');
  const source = project.programs?.[taskId];
  if (!Array.isArray(source) || !source.length || source.length > 500) fail('Record and test a program before preserving this task.');
  const program = source.map((value, i) => move(value, design, i));
  uniqueIds(program, 'Program moves');
  const milestone = {taskId, design, program, result:safeData(result), signature, verified:true};
  project.milestones ??= {};
  project.milestones[taskId] = milestone;
  return milestone;
}
export function addJoint(project, options = {}) {
  ensureProgramSnapshots(project);
  const index = project.design.joints.length;
  if (index >= 5) fail('Five arm joints are the limit for this lesson.');
  const spec = PROGRESSION_JOINTS[index];
  const joint = {id:id('joint'), name:spec.name, axis:options.axis ?? spec.axis, length:options.length ?? spec.length,
    width:spec.width, min:spec.min, max:spec.max, angle:spec.angle};
  const design = normalizeDesign({...project.design, joints:[...project.design.joints, joint]});
  project.design = design;
  invalidateAfterDesignEdit(project);
  return design.joints[index];
}

function normalizeProject(raw, imported) {
  if (!object(raw)) fail('Choose a robot project JSON file.');
  if (raw.type === 'bnta-home-helper-v2') {
    const project = createProject();
    project.name = label(raw.name, project.name);
    project.design = normalizeDesign({...raw.design, base:{...STANDARD_BASE}, tool:raw.design?.tool === 'universal-gripper' ? 'universal-gripper' : null});
    project.mode = 'plan';
    project.stage = Math.max(0, project.design.joints.length - 3);
    project.notice = 'Your arm design was imported. Check the new challenges and record new programs.';
    return project;
  }
  if (raw.type !== PROJECT_TYPE || raw.version !== PROJECT_VERSION) fail('Choose a supported Home Helper arm project JSON file.');
  if (!MODES.includes(raw.mode)) fail('The saved project has an unknown lesson step.');
  const result = createProject();
  result.name = label(raw.name, result.name);
  result.design = normalizeDesign(raw.design);
  result.stage = integer(raw.stage, 'Planning challenge', 0, 2);
  result.selectedTask = integer(raw.selectedTask ?? 0, 'Selected task', 0, 2);
  result.mode = imported && raw.mode === 'complete' ? 'program' : raw.mode;
  if (raw.review !== undefined && typeof raw.review !== 'boolean') fail('The final review setting must be true or false.');
  // Earlier files programmed only after every design. Preserve their final-arm
  // programs as review work instead of pretending they passed the new sequence.
  result.review = raw.mode === 'complete' || (raw.review ?? false);
  result.sceneRevision=PROJECT_SCENE_REVISION;
  for(const key of ['programDesigns','programScenes','programHistory'])if(raw[key]!==undefined&&!object(raw[key]))fail('The saved program versions are invalid.');
  if (raw.milestones !== undefined && !object(raw.milestones)) fail('The saved task history is invalid.');
  if (!object(raw.programs) || !object(raw.checkpoints) || !object(raw.results)) fail('The saved project is missing its programs or checkpoints.');
  for (const taskId of TASK_IDS) {
    const moves = raw.programs[taskId] ?? [];
    if (!Array.isArray(moves) || moves.length > 500) fail(`The ${taskId} program supports at most 500 moves.`);
    const recordedDesign=normalizeDesign(raw.programDesigns?.[taskId]||result.design);
    result.programs[taskId] = moves.map((step, index) => move(step, recordedDesign, index));
    uniqueIds(result.programs[taskId], 'Program moves');
    if(moves.length||raw.programDesigns?.[taskId])result.programDesigns[taskId]=recordedDesign;
    result.programScenes[taskId]=label(raw.programScenes?.[taskId],raw.sceneRevision||LEGACY_SCENE_REVISION,100);
    const history=raw.programHistory?.[taskId]||[];
    if(!Array.isArray(history)||history.length>20)fail('A task supports at most 20 archived versions.');
    result.programHistory[taskId]=history.map(record=>{
      if(!object(record)||!Array.isArray(record.program)||record.program.length>500)fail('A saved program revision is invalid.');
      const design=normalizeDesign(record.design),program=record.program.map((point,i)=>move(point,design,i));uniqueIds(program,'Archived program moves');
      return {design,program,sceneRevision:label(record.sceneRevision,LEGACY_SCENE_REVISION,100),reason:label(record.reason,'Earlier program',150)};
    });
    const checkpoint = raw.checkpoints[taskId];
    if (checkpoint !== undefined) {
      if (!object(checkpoint) || !object(checkpoint.check)) fail('A saved planning checkpoint is invalid.');
      const snapshot = normalizeDesign(checkpoint.design), index = TASK_IDS.indexOf(taskId);
      if (snapshot.tool !== 'universal-gripper') fail('A planning checkpoint needs its gripper.');
      result.checkpoints[taskId] = {taskId, design:snapshot, signature:designSignature(snapshot), check:safeData(checkpoint.check), verified:imported ? false : checkpoint.verified === true};
    }
    const savedResult = raw.results[taskId];
    if (savedResult !== undefined) {
      if (!object(savedResult)) fail('A saved task result is invalid.');
      result.results[taskId] = imported ? {...safeData(savedResult), previousSuccess:savedResult.success === true, success:false, verified:false, status:'unverified', message:'Run this program again to verify the imported result.'} : safeData(savedResult);
    }
    const milestone = raw.milestones?.[taskId];
    if (milestone !== undefined) {
      if (!object(milestone) || !object(milestone.result)) fail('A saved working version is invalid.');
      const snapshot = normalizeDesign(milestone.design), index = TASK_IDS.indexOf(taskId), signature = designSignature(snapshot);
      if (snapshot.tool !== 'universal-gripper') fail('A saved working version needs its gripper.');
      if (!Array.isArray(milestone.program) || !milestone.program.length || milestone.program.length > 500) fail('A saved working version needs its recorded program.');
      const program = milestone.program.map((value, i) => move(value, snapshot, i));
      uniqueIds(program, 'Saved working-version moves');
      if (milestone.signature !== signature || milestone.result.signature !== signature || milestone.result.success !== true) fail('A saved working version does not match its successful result.');
      result.milestones[taskId] = {taskId, design:snapshot, program, result:safeData(milestone.result), signature,
        verified:imported ? false : milestone.verified === true};
    }
  }
  if(raw.draftPose!=null){
    result.draftDesign=normalizeDesign(raw.draftDesign||result.design);result.draftPose=pose(raw.draftPose,result.draftDesign,'Unrecorded preview');result.draftTask=integer(raw.draftTask??result.selectedTask,'Draft task',0,2);
    if(designSignature(result.draftDesign)!==designSignature(result.design)){result.draftPose=mapPose(result.draftPose,result.draftDesign,result.design);result.draftDesign=normalizeDesign(result.design);}
  }
  if(raw.startPose!=null){result.startDesign=normalizeDesign(raw.startDesign||result.design);result.startPose=pose(raw.startPose,result.startDesign,'Program start');if(designSignature(result.startDesign)!==designSignature(result.design)){result.startPose=mapPose(result.startPose,result.startDesign,result.design);result.startDesign=normalizeDesign(result.design);}}
  if(raw.worldState!==undefined&&!object(raw.worldState))fail('The saved house state is invalid.');
  for(const taskId of TASK_IDS){const state=raw.worldState?.[taskId];if(state===undefined)continue;if(!object(state)||!object(state.pose))fail('A saved object position is invalid.');const p=state.pose;if(!Array.isArray(p.position)||p.position.length!==3||!Array.isArray(p.quaternion)||p.quaternion.length!==4)fail('A saved object position needs a position and rotation.');const position=p.position.map(v=>number(v,'Object position',-2000,2000)),quaternion=p.quaternion.map(v=>number(v,'Object rotation',-1,1));if(Math.abs(Math.hypot(...quaternion)-1)>.001)fail('A saved object rotation is invalid.');result.worldState[taskId]={...safeData(state),pose:{position,quaternion}};}
  if(raw.sequenceResult!=null){if(!object(raw.sequenceResult))fail('The saved sequence result is invalid.');result.sequenceResult=imported?{...safeData(raw.sequenceResult),success:false,verified:false,status:'unverified'}:safeData(raw.sequenceResult);}
  if (imported) result.notice = 'Project opened. Your arm, recordings and preview are restored. Run the full program to verify it.';
  return result;
}
export function serializeProject(project) {
  const text = JSON.stringify(normalizeProject(project, false), null, 2);
  if (new TextEncoder().encode(text).length > MAX_FILE_BYTES) fail('This project is too large to save. Keep it under 5 MB.');
  return text;
}
export function parseProject(input) {
  if (typeof input !== 'string') fail('Read the project file as JSON text.');
  if (new TextEncoder().encode(input).length > MAX_FILE_BYTES) fail('Choose a robot project smaller than 5 MB.');
  let raw;
  try { raw = JSON.parse(input); } catch { fail('This file is not valid JSON. Choose a saved robot project.'); }
  return normalizeProject(raw, true);
}
