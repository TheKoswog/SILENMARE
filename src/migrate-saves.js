// Copy only the previous game's exact keys. Leave existing saves and originals intact.
export function migrateSaves(prefix=''){
 const webRelease=typeof __SILENMARE_WEB__!=='undefined'&&__SILENMARE_WEB__
 if(typeof window==='undefined'||(!webRelease&&new URLSearchParams(window.location.search).get('loot')==='1'))return
 const old=prefix+'kuzey.', current=prefix+'silenmare.'
 function copy(storage,fields){
  try{
   const store=window[storage],done=current+'migrated.v1'
   if(store.getItem(done)==='1')return
   let found=false
   for(const field of fields){
    const data=store.getItem(old+field)
    if(data===null)continue
    found=true
    if(store.getItem(current+field)===null)store.setItem(current+field,data)
   }
   if(found)store.setItem(done,'1')
  }catch{
   // A blocked or full store must not prevent starting the voyage.
  }
 }
 copy('localStorage',['language','fps','volume','engine.repairMinutes','engine.failures','missions.v2'])
 copy('sessionStorage',['hold.v1','crew.v1'])
}
