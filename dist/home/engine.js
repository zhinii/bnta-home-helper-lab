import {gripState} from '../studio/gripper.js?v=home-grip-audit-1';
import {placementRegion} from './placement-region.js?v=home-placement-1';
import RAPIER from '../vendor/rapier.mjs';
import {TaskSimulation, initPhysics} from '../studio/simulation.js?v=home-grip-audit-1';
import {forwardKinematics, getBaseProfile} from '../studio/robot.js?v=home-grip-audit-1';
import {HOME_TASKS, FLOOR_REGIONS, HOME_COLLIDERS} from './world-data.js';
import {createWaterState, advanceWaterState} from './water.js';

export const initHomePhysics = initPhysics;
// Opening a loaded gripper includes time for gravity and landing in both teach and replay.
export const RELEASE_SETTLE_SECONDS=2;
const DT = 1 / 120;
const clone = value => JSON.parse(JSON.stringify(value));
const finite = value => typeof value === 'number' && Number.isFinite(value);
const radians = degrees => degrees * Math.PI / 180;
const lerp = (a, b, t) => a + (b - a) * t;
const normalizeAngle = value => ((value + 180) % 360 + 360) % 360 - 180;
const quaternion = value => {
  const q = Array.isArray(value) && value.length === 4 && value.every(finite) ? value : [0, 0, 0, 1];
  const n = Math.hypot(...q);
  return n ? q.map(v => v / n) : [0, 0, 0, 1];
};
function rotate(q, v) {
  const [x, y, z, w] = quaternion(q), [vx, vy, vz] = v;
  const tx = 2 * (y * vz - z * vy), ty = 2 * (z * vx - x * vz), tz = 2 * (x * vy - y * vx);
  return [vx + w * tx + y * tz - z * ty, vy + w * ty + z * tx - x * tz, vz + w * tz + x * ty - y * tx];
}
function objectBox(task, pose) {
  const scenario = task.scenario || task, size = scenario.objectDimensions || [30, 30, 30];
  // Static obstacles include the asymmetric mug handle as well as its body.
  const handle = scenario.bodyGeometry?.handle;
  const min = size.map(v => -v / 2), max = size.map(v => v / 2);
  if (handle) { min[0] = Math.min(min[0], handle.center[0] - handle.radius - handle.tube); max[0] = Math.max(max[0], handle.center[0] + handle.radius + handle.tube); }
  const localCenter = max.map((v, i) => (v + min[i]) / 2);
  const offset = rotate(pose.quaternion, localCenter);
  return {name: `Placed ${scenario.objectLabel || task.id}`, center: pose.position.map((v, i) => v + offset[i]), size: max.map((v, i) => v - min[i]), quaternion: quaternion(pose.quaternion)};
}

/** Small footprint grid tiles make coverage over adjacent floor rectangles exact.
 * AABB coverage is deliberately conservative during a base turn near an edge. */
function floorCovers(minX, maxX, minZ, maxZ, regions) {
  const xs = [...new Set([minX, maxX, ...regions.flatMap(r => [r.minX, r.maxX]).filter(x => x > minX && x < maxX)])].sort((a, b) => a - b);
  const zs = [...new Set([minZ, maxZ, ...regions.flatMap(r => [r.minZ, r.maxZ]).filter(z => z > minZ && z < maxZ)])].sort((a, b) => a - b);
  for (let i = 1; i < xs.length; i++) for (let j = 1; j < zs.length; j++) {
    const x = (xs[i - 1] + xs[i]) / 2, z = (zs[j - 1] + zs[j]) / 2;
    if (!regions.some(r => x >= r.minX - .001 && x <= r.maxX + .001 && z >= r.minZ - .001 && z <= r.maxZ + .001)) return false;
  }
  return true;
}
function colliderBounds(c) {
  if (!c.quaternion) return {center: c.center, size: c.size};
  const extents = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    const v = [0, 0, 0]; v[i] = c.size[i] / 2;
    const axis = rotate(c.quaternion, v);
    for (let j = 0; j < 3; j++) extents[j] += Math.abs(axis[j]);
  }
  return {center: c.center, size: extents.map(v => v * 2)};
}
function footprintIntersects(base, obstacle, profile) {
  const q = radians(base.yaw), c = Math.cos(q), s = Math.sin(q);
  const dx = obstacle.center[0] - base.x, dz = obstacle.center[2] - base.z;
  const ax = obstacle.size[0] / 2, az = obstacle.size[2] / 2;
  const bx = profile.halfX, bz = profile.halfZ;
  const ac = Math.abs(c), as = Math.abs(s), margin = .1;
  return Math.abs(dx) < ax + ac * bx + as * bz - margin &&
    Math.abs(dz) < az + as * bx + ac * bz - margin &&
    Math.abs(dx * c - dz * s) < bx + ac * ax + as * az - margin &&
    Math.abs(dx * s + dz * c) < bz + as * ax + ac * az - margin;
}

/** Checks data and base clearance; shared physics checks arm, tool and object contact. */
export function validateHomePose(design, pose, {colliders = HOME_COLLIDERS, floorRegions = FLOOR_REGIONS} = {}) {
  const bad = message => ({valid: false, message});
  if (!design || !Array.isArray(design.joints) || !design.joints.length) return bad('Add at least one arm link before recording moves.');
  if (!pose?.base || !['x', 'z', 'yaw'].every(k => finite(pose.base[k])) || (pose.base.y !== undefined && !finite(pose.base.y))) return bad('Use valid numbers for the robot position.');
  if (!Array.isArray(pose.angles) || pose.angles.length !== design.joints.length) return bad('The arm changed. Record this move again with the new links.');
  for (let i = 0; i < design.joints.length; i++) {
    const joint = design.joints[i];
    if (!finite(joint.length) || joint.length < 0 || joint.length > 220 || !['x', 'y', 'z'].includes(joint.axis)) return bad(`Check the size and movement of link ${i + 1}.`);
    if (!finite(pose.angles[i]) || pose.angles[i] < (joint.min ?? -180) || pose.angles[i] > (joint.max ?? 180)) return bad(`Keep link ${i + 1} within its movement range.`);
  }
  if (Math.abs(pose.base.y || 0) > .01) return bad('Keep the robot base on the floor.');
  const base = {...design.base, ...pose.base}, profile = getBaseProfile(base);
  const c = Math.abs(Math.cos(radians(base.yaw))), s = Math.abs(Math.sin(radians(base.yaw)));
  const hx = c * profile.halfX + s * profile.halfZ, hz = s * profile.halfX + c * profile.halfZ;
  if (!floorCovers(base.x - hx, base.x + hx, base.z - hz, base.z + hz, floorRegions)) return bad('Keep the whole robot base on the house floor or porch. The lawn is scenery only.');
  for (const collider of colliders) {
    const box = colliderBounds(collider), bottom = box.center[1] - box.size[1] / 2, top = box.center[1] + box.size[1] / 2;
    if (top <= 2 || bottom >= 36 || collider.navigation === false) continue;
    if (footprintIntersects(base, box, profile)) return {valid: false, obstacle: collider.name, message: `The base would hit ${collider.name || 'an obstacle'}. Add a waypoint around it.`};
  }
  return {valid: true, message: 'Clear base position.'};
}

export function interpolateHomePose(from, to, fraction) {
  const t = Math.max(0, Math.min(1, fraction));
  return {
    base: {...from.base, ...to.base, x: lerp(from.base.x, to.base.x, t), y: lerp(from.base.y || 0, to.base.y || 0, t), z: lerp(from.base.z, to.base.z, t), yaw: from.base.yaw + normalizeAngle(to.base.yaw - from.base.yaw) * t},
    angles: from.angles.map((v, i) => lerp(v, to.angles[i], t)),
    ...(from.grip!==undefined||to.grip!==undefined?{grip:t>=1?gripState(to):gripState(from)}:{}),
  };
}

/** Swept path sampling is bounded to 3 model mm and 3° per sample. */
export function validateHomeMotion(design, from, to, options = {}) {
  for (const pose of [from, to]) { const check = validateHomePose(design, pose, options); if (!check.valid) return check; }
  const distance = Math.hypot(to.base.x - from.base.x, to.base.z - from.base.z);
  const turn = Math.abs(normalizeAngle(to.base.yaw - from.base.yaw));
  if (!design.base.mobile && (distance > .01 || turn > .01)) return {valid: false, message: 'This robot has a fixed base. Add wheels to travel between task areas.'};
  // The selected robot determines its drive constraints. A recorded pose must
  // not be able to grant regular wheels omni motion by overriding driveType.
  if (design.base.mobile && design.base.driveType === 'wheels' && distance > .01) {
    if (turn > .01) return {valid: false, message: 'Record a turn as its own move before driving. Regular wheels need separate turn and travel moves.'};
    const heading = radians(from.base.yaw);
    const sideways = (to.base.x - from.base.x) * Math.cos(heading) - (to.base.z - from.base.z) * Math.sin(heading);
    if (Math.abs(sideways) > .01) return {valid: false, message: 'Regular wheels cannot slide sideways. Turn first, record the turn, then drive forward or backward.'};
  }
  const count = Math.max(1, Math.ceil(distance / 3), Math.ceil(turn / 3));
  for (let i = 1; i < count; i++) { const check = validateHomePose(design, interpolateHomePose(from, to, i / count), options); if (!check.valid) return {...check, fraction: i / count}; }
  return {valid: true, message: 'Clear base route.'};
}

class BasketSimulation extends TaskSimulation {
  _evaluate(dt) {
    const pose = this.objectPose, position = pose.position, sc = this.scenario;
    const up = rotate(pose.quaternion, [0, 1, 0]);
    const tilt = Math.acos(Math.max(-1, Math.min(1, up[1]))) * 180 / Math.PI;
    const support = this._supportState(), released = !this.graspJoint && !this.handObjectContacts.size && !this.robotObjectContacts.size;
    const target = sc.target || sc.source, size = sc.targetSize || [100, 100, 100];
    const bounds = this._bounds(pose.quaternion);
    const inside = position[0] + bounds.min[0] >= target[0] - size[0] / 2 && position[0] + bounds.max[0] <= target[0] + size[0] / 2 && position[2] + bounds.min[2] >= target[2] - size[2] / 2 && position[2] + bounds.max[2] <= target[2] + size[2] / 2;
    const linear = this.objectBody.linvel(), angular = this.objectBody.angvel();
    const resting = Math.hypot(linear.x, linear.y, linear.z) < .055 && Math.hypot(angular.x, angular.y, angular.z) < .25;
    this._insideTarget=inside;this._resting=resting;
    this._tilted = tilt > (sc.maxTiltDegrees ?? 12); this._peakTilt = Math.max(this._peakTilt, tilt);
    this._destinationSupported = support.destination; this._pathValid = this._collisions === 0;
    this.hasMoved ||= tilt < 70;
    this._distance = Math.hypot(position[0] - target[0], position[2] - target[2]);
    if (!this._tilted && inside && support.destination && resting && released && this.hasEngaged && this._pathValid) this.settleTime += dt; else this.settleTime = 0;
    const complete = this.settleTime >= .75;
    if (complete && !this._success) this._event('success', 'placed');
    this._success = complete;
    this._progress = complete ? 100 : !this._tilted && this.hasEngaged ? (released ? 90 : 80) : this.hasEngaged ? Math.max(20, Math.round((90 - Math.min(90, tilt)) / 90 * 75)) : 0;
    this._lastStatus = complete ? 'succeeded' : this._collisions ? 'invalid' : 'running';
    this._message(complete ? 'complete' : this._collisions ? 'collisionViolation' : !this._tilted && this.hasEngaged ? (released ? 'settle' : 'withdraw') : 'upright');
  }
}

/** Resolve one physical object across sequential jobs (both plants share a can). */
export function taskObjectState(task, completedObjects = {}) {
  const key = task.objectKey || task.id;
  const related = HOME_TASKS.filter(t => (t.objectKey || t.id) === key);
  let stored = completedObjects[key];
  for (const t of related) if (completedObjects[t.id]) stored = completedObjects[t.id];
  const candidate = stored?.pose || stored;
  const pose = candidate?.position && candidate?.quaternion ? candidate : {position: task.source || task.scenario.source, quaternion: task.scenario.sourceQuaternion || [0,0,0,1]};
  return {pose: clone(pose), water: stored?.water ? clone(stored.water) : undefined, completed: !!stored};
}

/** Physical cup motion with bounded, measured filling and pouring. */
class WaterSimulation extends TaskSimulation {
  constructor(options) {
    super(options);
    this.water = createWaterState(this.scenario, this.scenario.initialWater);
  }
  reset() { super.reset(); this.water = createWaterState(this.scenario, this.scenario.initialWater); }
  _evaluate(dt) {
    const pose=this.objectPose, sc=this.scenario, position=pose.position;
    const bounds=this._bounds(pose.quaternion), bottom=position[1]+bounds.min[1];
    const source=sc.source, target=sc.target, size=sc.targetSize || [70,80,60];
    const support=this._supportState(), released=!this.handObjectContacts.size&&!this.robotObjectContacts.size;
    const up=rotate(pose.quaternion,[0,1,0]),tilt=Math.acos(Math.max(-1,Math.min(1,up[1])))*180/Math.PI;
    this._peakTilt=Math.max(this._peakTilt,tilt);this._tilted=tilt>15;
    this.hasMoved ||= Math.hypot(position[0]-source[0],position[2]-source[2])>25;
    this.hasLifted ||= bottom>(sc.sourceSurfaceY ?? source[1]-this.dimensions[1]/2)+3;
    this.water=advanceWaterState(this.water,{scenario:sc,pose,dt,engaged:this.hasEngaged,transported:this.hasMoved,touchingHand:this.handObjectContacts.size>0});
    const supported=!released||support.source||support.destination||support.other;
    if (!supported) this._unsupportedStartBottom=Math.max(this._unsupportedStartBottom ?? bottom,bottom);
    if (this.hasEngaged && released && this._unsupportedStartBottom!==null && this._unsupportedStartBottom-bottom>5 && !this._drops) {this._drops++;this._event('drop','drop');}
    if (supported) this._unsupportedStartBottom=null;
    const inside=position[0]+bounds.min[0]>=target[0]-size[0]/2-.3&&position[0]+bounds.max[0]<=target[0]+size[0]/2+.3&&position[2]+bounds.min[2]>=target[2]-size[2]/2-.3&&position[2]+bounds.max[2]<=target[2]+size[2]/2+.3;
    const linear=this.objectBody.linvel(),angular=this.objectBody.angvel();
    const resting=Math.hypot(linear.x,linear.y,linear.z)<.055&&Math.hypot(angular.x,angular.y,angular.z)<.25;
    const enough=this.water.delivered+1e-6>=this.water.required;
    const spillOkay=this.water.spilled<=(sc.maxWaterSpill ?? .15)+1e-6;
    this._destinationSupported=support.destination;this._pathValid=this._collisions===0&&this._drops===0;
    if (enough&&spillOkay&&inside&&support.destination&&resting&&!this._tilted&&released&&this.hasEngaged&&this.hasMoved&&this._pathValid) this.settleTime+=dt;else this.settleTime=0;
    const complete=this.settleTime>=.75;
    if (complete&&!this._success) this._event('success','placed');
    this._success=complete;this._distance=Math.hypot(position[0]-sc.waterTarget.position[0],position[2]-sc.waterTarget.position[2]);
    this._progress=complete?100:enough?85:Math.round(20+60*this.water.delivered/this.water.required);
    if (!this.hasEngaged) this._progress=0;
    this._lastStatus=complete?'succeeded':this._collisions||this._drops?'invalid':'running';
    this._messageKey='';this._messageParams={};
    this._lastMessage=complete?'The plant has its water and the can is safely back on its stand.':this._collisions?'The robot touched an obstacle.':this._drops?'The watering can fell.':!spillOkay?'Too much water spilled. Keep the can upright while travelling.':enough?'Return the can upright to the water stand and move the tool clear.':this.water.filling?'Filling the can at the garden tap.':this.water.aimed?'Water is reaching the planter.':this.water.pouring?'Water is spilling. Aim the spout over the planter.':this.water.volume<.001?'Hold the upright can beneath the garden tap to fill it.':'Carry the can upright, then tilt its spout over the planter.';
  }
  get metrics() {return {...super.metrics,water:this.water?clone(this.water):createWaterState(this.scenario)};}
}

/** A real revolute hinge: the fixed tool must push the unlocked door leaf. */
export class DoorSimulation extends TaskSimulation {
 _createObject(){
  super._createObject();
  const d=this.scenario.door,scale=.01;
  this.objectBody.setAngularDamping(4);
  const fixed=this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(...d.hinge.map(v=>v*scale)));
  const joint=RAPIER.JointData.revolute({x:0,y:0,z:0},{x:-d.width*scale/2,y:0,z:0},{x:0,y:1,z:0});
  this.hinge=this.world.createImpulseJoint(joint,fixed,this.objectBody,true);
  this.hinge.setLimits(d.openAngle*Math.PI/180,0);this.hinge.setContactsEnabled(false);
 }
 _collision(a,b,start){
  const roles=[this.tags.get(a)?.role,this.tags.get(b)?.role];
  if(start&&roles.includes('object')&&roles.includes('robot')){this._collisions++;this._event('collision','collision',{part:'robot body',obstacle:'front door — push with your tool'});}
  super._collision(a,b,start);
 }
 _evaluate(dt){
  const q=this.objectPose.quaternion,angle=-Math.atan2(2*(q[3]*q[1]+q[0]*q[2]),1-2*(q[1]*q[1]+q[2]*q[2]))*180/Math.PI;
  const released=!this.handObjectContacts.size&&!this.robotObjectContacts.size;
  this.hasMoved ||= angle>10;this._destinationSupported=angle>=80;this._pathValid=this._collisions===0;
  const v=this.objectBody.angvel(),resting=Math.hypot(v.x,v.y,v.z)<.15;
  if(angle>=80&&released&&resting&&this.hasEngaged&&this._pathValid)this.settleTime+=dt;else this.settleTime=0;
  this._success=this.settleTime>=.75;this._lastStatus=this._success?'succeeded':'running';this._progress=Math.min(100,Math.max(0,angle/80*90));this._doorAngle=angle;
  this._lastMessage=this._success?'Door open. You can now bring the package inside.':!this.hasEngaged?'Use the closed gripper to push the door near its free edge.':angle<80?'Keep pushing along the swing arc until the doorway is clear.':released?'Let the door stop moving.':'Move the tool clear of the open door.';
 }
 get metrics(){return {...super.metrics,doorAngle:this._doorAngle||0};}
}

/** Other task objects are real obstacles at their current saved positions. */
export function taskColliders(task,completedObjects={},colliders=HOME_COLLIDERS){
 const current=typeof task==='string'?HOME_TASKS.find(t=>t.id===task):task;
 const all=[...colliders],seen=new Set([current?.objectKey||current?.id]);
 for(const other of HOME_TASKS){const key=other.objectKey||other.id;if(seen.has(key))continue;seen.add(key);
  const state=taskObjectState(other,completedObjects),box=objectBox(other,state.pose);
  if(!state.completed)box.name=other.scenario.objectLabel;all.push(box);
 }return all;
}

export function failureMessage(metrics, task, event) {
  if (metrics.collisions) return event?.message || 'The robot touched an obstacle. Change the highlighted move.';
  if (metrics.uprightViolation) return 'The object tipped too far. Keep it upright while carrying it.';
  if (metrics.drops) return 'The object fell out of the workspace. Reposition it over a surface before releasing.';
  if (task.scenario?.objective === 'door') return metrics.message || 'Push the door open, then move your tool clear.';
  if (!metrics.engaged) return 'The tool did not touch the object. Move closer and adjust its approach.';
  if (task.scenario?.objective === 'water') return metrics.message || 'Fill the can, water the planter, then return the can to its stand.';
  if (metrics.grasped) return 'Open the gripper to release the object, then move the tool clear.';
  if (metrics.touchingHand || metrics.touchingRobot) return 'Move the tool away after placing the object.';
  if (!metrics.destinationSupported) return 'The object did not land on its destination. Move it above the marked surface and release again.';
  if (metrics.tilted) return task.id==='bin'?'Stand the bin upright before finishing.':'Set the pot upright on the shelf before finishing.';
  if (metrics.insideTarget===false) return task.id==='bin'?'The bin is outside its marked floor area. Move it inside the outline.':task.id==='plant'?'The pot is on the shelf, but its base is outside the marked clear area. Move the base inside the outline.':'The package is on the shelf, but part of it extends beyond the marked area. Move it farther onto the shelf.';
  if (metrics.resting===false) return 'The object is still moving. Let it settle on the destination.';
  return 'Let the object settle upright before finishing.';
}

export function homeMoveDuration(from,to,duration=1){
 const distance=Math.hypot(to.base.x-from.base.x,to.base.z-from.base.z),turn=Math.abs(normalizeAngle(to.base.yaw-from.base.yaw));
 const jointTurn=Math.max(0,...to.angles.map((v,j)=>Math.abs(v-from.angles[j])));
 return Math.max(.1,duration,distance/70,turn/60,jointTurn/45);
}
export function createHomeSimulation({design,handMesh,task,startPose,completedObjects={},colliders=HOME_COLLIDERS,onEvent=()=>{}}){
 const initialObject=taskObjectState(task,completedObjects);
 const region=placementRegion(task,colliders);
 const scenario={...task.scenario,allowGravityRelease:true,contactTolerance:.2,source:initialObject.pose.position,sourceQuaternion:initialObject.pose.quaternion,initialWater:initialObject.water,target:task.scenario.objective==='water'?task.scenario.target:region.center,targetSize:region.size,...(task.id==='plant'?{placementFootprint:'base'}:{})};
 const Simulation=scenario.objective==='door'?DoorSimulation:scenario.objective==='water'?WaterSimulation:scenario.objective==='upright'||task.id==='basket'?BasketSimulation:TaskSimulation;
 const simulation=new Simulation({scenario,colliders:taskColliders(task,completedObjects,colliders),handMesh,onEvent});
 const fk=forwardKinematics(design,startPose.angles,startPose.base);
 simulation.setHandPose(fk.handPose,true);simulation.setRobotBodies(fk.bodies,true);
 if(handMesh.gripper&&gripState(startPose)==='closed')simulation.setGripperState('closed',{empty:true});
 return simulation;
}
export function advanceHomeSimulation(simulation,design,pose,dt){
 const fk=forwardKinematics(design,pose.angles,pose.base);
 simulation.setHandPose(fk.handPose);simulation.setRobotBodies(fk.bodies);
 const grip=simulation.setGripperState(gripState(pose));
 if(grip.valid)simulation.step(dt);
 return grip;
}

/** Runs one student-authored program against a single dynamic task object.
 * Previous jobs stay placed and the robot starts exactly where its last program
 * ended. The caller only records a job as complete when result.status=success. */
export function createHomeRun({design, handMesh, task, startPose, moves = [], colliders = HOME_COLLIDERS, floorRegions = FLOOR_REGIONS, completedObjects = {}, onEvent = () => {}}) {
  const taskData = typeof task === 'string' ? HOME_TASKS.find(t => t.id === task) : task;
  if (!taskData?.scenario) throw new Error('Choose a house task before running its program.');
  const model = clone(design), start = clone(startPose || {base: model.base, angles: model.joints.map(j => j.angle)});
  let pose = clone(start), status = 'running', message = 'Running your moves.', index = 0, eventIndex = 0, elapsed = 0, segmentTime = 0, settle = 0, lastCollision = null, simulation = null;
  const initialObject = taskObjectState(taskData, completedObjects);
  let retainedObjectPose = clone(initialObject.pose);
  let retainedMetrics = {engaged: false, transported: false, success: false, progress: 0, collisions: 0, drops: 0};
  const events = [];
  const allColliders = taskColliders(taskData,completedObjects,colliders);
  const report = event => { const e = {...event, moveIndex: eventIndex, moveNumber: eventIndex + 1}; events.push(e); if (e.type === 'collision') lastCollision = e; onEvent(e); };
  const fail = reason => { status = 'failed'; message = reason; };
  const options = {colliders: allColliders, floorRegions};
  let previous = start;
  const program = [];
  if (!Array.isArray(moves) || !moves.length) fail('Record a move before running this task.');
  if (!handMesh?.positions?.length || !handMesh?.indices?.length || handMesh.valid === false) fail('Design one connected fixed tool before running the task.');
  const initialCheck = validateHomePose(model, start, options);
  if (!initialCheck.valid) fail(`Starting position: ${initialCheck.message}`);
  for (let i = 0; status === 'running' && i < moves.length; i++) {
    const move = moves[i], next = {base: {...model.base, ...move.base}, angles: move.angles,...(move.grip!==undefined?{grip:move.grip}:{})};
    const check = validateHomeMotion(model, previous, next, options);
    if (!check.valid) { index = i; fail(`Move ${i + 1}: ${check.message}`); break; }
    if (move.duration !== undefined && (!finite(move.duration) || move.duration <= 0 || move.duration > 600)) { index = i; fail(`Move ${i + 1}: use a duration from 0.1 to 600 seconds.`); break; }
    const duration = homeMoveDuration(previous,next,move.duration??1);
    program.push({id: move.id, name: move.name || `Move ${i + 1}`, from: clone(previous), to: clone(next), duration});
    previous = next;
  }
  if(status==='running')simulation=createHomeSimulation({design:model,handMesh,task:taskData,startPose:start,completedObjects,colliders,onEvent:report});
  const totalDuration = program.reduce((sum, move) => sum + move.duration+(gripState(move.from)==='closed'&&gripState(move.to)==='open'?RELEASE_SETTLE_SECONDS:0), 0) + 2;
  const currentMetrics = () => simulation?.metrics || retainedMetrics;
  const result = () => {
    const metrics = currentMetrics();
    return {...metrics, status, message:status==='running'&&releaseRemaining>0?'Released · letting gravity settle the object.':status==='running'&&metrics.water?metrics.message:message, moveIndex: Math.min(index, Math.max(0, moves.length - 1)), moveCount: moves.length, moveName: program[index]?.name || (index >= program.length ? 'Check placement' : `Move ${index + 1}`), elapsed, progress: Math.min(100, Math.round(elapsed / Math.max(.1, totalDuration) * 100)), objectProgress: metrics.progress, taskSuccess: status === 'success', settling:(index>=program.length||releaseRemaining>0)&&status==='running', events: [...events]};
  };
  let pendingTime=0,releaseRemaining=0;
  const step = (dt = DT) => {
    if (status !== 'running' || !finite(dt) || dt <= 0 || !simulation) return result();
    pendingTime += Math.min(dt, .25);
    while (pendingTime >= DT-1e-9 && status === 'running') {
      const increment = DT; pendingTime = Math.max(0,pendingTime-DT); elapsed += increment;
      eventIndex = Math.min(releaseRemaining>0?Math.max(0,index-1):index, Math.max(0, moves.length - 1));
      if(releaseRemaining>1e-8){releaseRemaining=Math.max(0,releaseRemaining-increment);}
      else if (index < program.length) {
        const move = program[index]; segmentTime += increment;
        pose = interpolateHomePose(move.from, move.to, Math.min(1, segmentTime / move.duration));
        if (segmentTime >= move.duration - 1e-8) { pose = clone(move.to); segmentTime = 0; index++; if(simulation.metrics.grasped&&gripState(pose)==='open')releaseRemaining=RELEASE_SETTLE_SECONDS; }
      } else settle += increment;
      const grip=advanceHomeSimulation(simulation,model,pose,increment);if(!grip.valid){index=eventIndex;fail(`Point ${eventIndex+1}: ${grip.message}`);break;}
      const metrics = simulation.metrics;
      if (metrics.collisions || metrics.drops || metrics.uprightViolation) { index = eventIndex; fail(`Move ${eventIndex + 1}: ${failureMessage(metrics, taskData, lastCollision)}`); }
      else if (index >= program.length && settle >= 2 - 1e-8) {
        if (metrics.success) { status = 'success'; message = taskData.scenario.objective === 'door' ? 'Door open. Bring the package inside next.' : taskData.scenario.objective === 'water' ? 'The plant has its water and the can is safely back on its stand.' : taskData.scenario.objective === 'upright' || taskData.id === 'basket' ? 'The bin is upright and standing on its own.' : 'The object is in the right place and your tool is clear.'; }
        else fail(failureMessage(metrics, taskData, lastCollision));
      }
    }
    return result();
  };
  return {
    step,
    pause() { if (status === 'running') { status = 'paused'; message = 'Paused. Inspect the scene, then continue or reset.'; } return result(); },
    resume() { if (status === 'paused') { status = 'running'; message = 'Running your moves.'; } return result(); },
    dispose() { if (simulation) { retainedObjectPose = simulation.objectPose; retainedMetrics = simulation.metrics; simulation.dispose(); } simulation = null; if (status === 'running' || status === 'paused') { status = 'failed'; message = 'Test reset.'; } },
    get pose() { return clone(pose); },
    get objectPose() { return simulation ? simulation.objectPose : clone(retainedObjectPose); },
    get objectState() { const water=currentMetrics().water;return {pose:simulation?simulation.objectPose:clone(retainedObjectPose),...(water?{water:clone(water)}:{})}; },
    get result() { return result(); },
  };
}

export {BasketSimulation, WaterSimulation, TaskSimulation};

/** Brief, isolated physical check of the starting pose, not a reachability claim.
 * It never changes the live scene, project results, or saved object poses. */
export function checkInitialRobotPose(options) {
  const pose=options.startPose || {base:options.design.base,angles:options.design.joints.map(j=>j.angle)};
  const probe=createHomeRun({...options,moves:[{...clone(pose),duration:1,name:'Check start'}]});
  try {
    probe.step(.1);
    const result=probe.result;
    return result.status==='failed'
      ? {valid:false,message:result.message.replace(/^Move 1: /,'')}
      : {valid:true,message:'Starting pose is clear. Test your program to check the whole route.'};
  } finally {probe.dispose();}
}
