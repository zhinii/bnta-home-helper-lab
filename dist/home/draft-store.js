// Detect stale tabs before they can overwrite a newer device draft.
// The project itself remains plain JSON and export works without storage.
export function createDraftStore(storage,key) {
 let baseline=storage.getItem(key);
 return {
  read:()=>baseline,
  latest:()=>storage.getItem(key),
  matches:raw=>raw===baseline,
  acceptLatest(){baseline=storage.getItem(key);return baseline;},
  write(project){
   if(storage.getItem(key)!==baseline)return {ok:false,conflict:true};
   const raw=JSON.stringify(project);storage.setItem(key,raw);baseline=raw;
   return {ok:true};
  }
 };
}
