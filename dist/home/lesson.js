// Discovery records observations, not an automatically graded explanation.
export const DISCOVERABLE=['bin','plant','parcel'];
export function selectedTaskIndices(project){
 if(project.version===2)return [3,1,0];
 const found=project.discovery?.found;
 if(!found)return [0,1,2,3]; // Saved projects from before the observation activity.
 return [found.includes('bin')?0:null,found.includes('plant')?1:null,...(found.includes('parcel')?[2,3]:[])].filter(i=>i!==null);
}
export function normalizeDiscovery(raw){
 if(raw==null)return {found:[...DISCOVERABLE],notes:{},reviewed:true};
 if(!Array.isArray(raw.found)||raw.found.some(id=>!DISCOVERABLE.includes(id)))throw Error('The saved observations are invalid.');
 const found=[...new Set(raw.found)],notes={};for(const id of found)notes[id]=String(raw.notes?.[id]||'').slice(0,300);
 return {found,notes,reviewed:raw.reviewed===true};
}
export function previousTaskIndex(project){const list=selectedTaskIndices(project),i=list.indexOf(project.activeTask);return i>0?list[i-1]:null;}
export function nextTaskIndex(project){const list=selectedTaskIndices(project),i=list.indexOf(project.activeTask);return i>=0&&i+1<list.length?list[i+1]:null;}

// Names are entered by the student: no answer list is shown during discovery.
export function matchObservedObject(value=''){
 const text=String(value).normalize('NFKC').toLowerCase().replace(/[-_]/g,' ').trim();
 const matches=[
  ['bin',/\b(bins?|trash\s*cans?|trashcans?|garbage\s*cans?|dust\s*bins?|trash|garbage|waste\s*baskets?|wastebins?|rubbish|recycling\s*bins?)\b|垃圾桶|垃圾箱|回收桶/],
  ['plant',/\b(plants?|flowers?|flower\s*pots?|flowerpots?|potted\s*plants?|pots?)\b|花盆|盆栽|植物|鲜花|鮮花/],
  ['parcel',/\b(packages?|parcels?|boxes|box|deliver(?:y|ies)|cardboard\s*box)\b|包裹|快递|快遞|纸箱|紙箱/]
 ].filter(([,pattern])=>pattern.test(text));
 return matches.length===1?matches[0][0]:null;
}
export function observationAction(found,editing){
 return editing?{label:'Add & review',action:'save'}:found.length?{label:`Review ${found.length} object${found.length===1?'':'s'}`,action:'continue'}:{label:'Name an object',action:'identify'};
}
