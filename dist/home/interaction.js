import {FLOOR_REGIONS} from './world-data.js';

// All floor actions use the same mission paving. Background city streets are
// scenery, even when they visually continue the lane.
export function isMissionFloorPoint(point) {
  return Number.isFinite(point?.x) && Number.isFinite(point?.z) &&
    FLOOR_REGIONS.some(r => point.x >= r.minX && point.x <= r.maxX && point.z >= r.minZ && point.z <= r.maxZ);
}

export const BACKGROUND_MESSAGE = 'Choose the house floor or porch. The lawn and fence are scenery only.';
