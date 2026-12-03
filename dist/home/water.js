// A measured-volume teaching model. Vessel motion and support are supplied by
// rigid-body physics; this module only models filling and a short pouring stream.
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const finite = (v, fallback) => Number.isFinite(v) ? v : fallback;
export function rotateVector(q, v) {
  const n = Math.hypot(...q) || 1, [x,y,z,w] = q.map(a => a / n), [vx,vy,vz] = v;
  const tx=2*(y*vz-z*vy), ty=2*(z*vx-x*vz), tz=2*(x*vy-y*vx);
  return [vx+w*tx+y*tz-z*ty,vy+w*ty+z*tx-x*tz,vz+w*tz+x*ty-y*tx];
}
const point = (pose, local) => rotateVector(pose.quaternion, local).map((v,i) => v + pose.position[i]);
export function createWaterState(scenario, previous = {}) {
  const capacity = Math.max(.05, finite(scenario.waterStation?.capacity, 1));
  return {volume:clamp(finite(previous.volume, 0),0,capacity),capacity,required:Math.max(.01,finite(scenario.waterTarget?.requiredVolume,.3)),delivered:0,spilled:0,filled:0,pouring:false,filling:false,aimed:false,stream:null};
}
export function advanceWaterState(previous, {scenario, pose, dt, engaged=false, transported=false, touchingHand=false}) {
  const state={...previous,filling:false,pouring:false,aimed:false,stream:null};
  if (!Number.isFinite(dt) || dt <= 0) return state;
  const up=rotateVector(pose.quaternion,[0,1,0]),tilt=Math.acos(clamp(up[1],-1,1))*180/Math.PI;
  const height=scenario.bodyGeometry?.height ?? scenario.objectDimensions?.[1] ?? 20;
  const opening=point(pose,[0,height/2,0]),station=scenario.waterStation;
  // The automatic garden tap feeds a vessel directly beneath it. No fill is
  // possible from merely passing the station with the vessel tipped or too low.
  if (station && tilt <= 15 && Math.hypot(opening[0]-station.position[0],opening[2]-station.position[2]) <= (station.radius ?? 6) && station.position[1]-opening[1] >= 1 && station.position[1]-opening[1] <= 18) {
    const added=Math.min(state.capacity-state.volume,Math.max(0,station.fillRate ?? .3)*dt);
    state.volume+=added;state.filled+=added;state.filling=added>0;
  }
  const spout=scenario.waterSpout || {position:[0,height*.3,-(scenario.bodyGeometry?.radius ?? 10)],direction:[0,0,-1]};
  const outlet=point(pose,spout.position),direction=rotateVector(pose.quaternion,spout.direction || [0,0,-1]);
  // A forward-pointing spout must slope down. Sideways/upward tipping spills
  // through the open top once steep enough, but cannot count as watering.
  const canPour=tilt >= (scenario.waterPourTiltDegrees ?? 35) && direction[1] < -.25;
  const overflow=tilt > 65;
  if (state.volume>1e-9 && (canPour || overflow)) {
    const poured=Math.min(state.volume,Math.max(.02,scenario.waterPourRate ?? .06)*dt);
    state.volume-=poured;state.pouring=true;
    const target=scenario.waterTarget;
    const endpoint=target ? [outlet[0]+direction[0]*5,target.position[1],outlet[2]+direction[2]*5] : [outlet[0],0,outlet[2]];
    const heightAbove=target ? outlet[1]-target.position[1] : -1;
    const aimed=canPour && target && heightAbove>=3 && heightAbove<=80 && Math.hypot(endpoint[0]-target.position[0],endpoint[2]-target.position[2]) <= (target.radius ?? 16);
    // Credit requires physical tool contact and actual transport. An empty
    // vessel at the plant or a can knocked off a shelf never earns a dose.
    state.aimed=!!(aimed && engaged && transported && touchingHand);
    if (state.aimed) {
      const accepted=Math.min(poured,Math.max(0,state.required-state.delivered));
      state.delivered+=accepted;state.spilled+=poured-accepted;
    } else state.spilled+=poured;
    state.stream={from:outlet,to:endpoint,aimed:state.aimed};
  }
  state.volume=clamp(state.volume,0,state.capacity);
  return state;
}
