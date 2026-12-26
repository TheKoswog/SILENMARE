// The practice voyage starts fresh on reload. Never touch a real voyage's keys.
const webRelease=typeof __SILENMARE_WEB__!=='undefined'&&__SILENMARE_WEB__
const query=webRelease?null:new URLSearchParams(globalThis.location?.search)
export const lootTest=!webRelease&&query.get('loot')==='1'
export const deckTest=lootTest&&query.get('deck')==='1'
export const winchTest=lootTest&&query.get('winch')==='1'
const transient={getItem:()=>null,setItem(){},removeItem(){}}
let ended=false
export const voyageSession=()=>lootTest||ended?transient:sessionStorage
export const voyageLocal=()=>lootTest||ended?transient:localStorage

export function loseVoyage(){
 if(lootTest||ended)return
 // Ignore stale crew and engine writes on pagehide. Keep preferences and unrelated saves.
 ended=true
 for(const key of ['silenmare.hold.v1','silenmare.crew.v1','oswo.briefing.v3','silenmare.containerWatch.v1']){
  try{sessionStorage.removeItem(key)}catch{}
 }
 for(const key of ['silenmare.engine.failures','silenmare.engine.repairMinutes','silenmare.missions.v2']){
  try{localStorage.removeItem(key)}catch{}
 }
}

// Two rows alongside the hull and ahead. Leave a clear central sailing lane.
export function trainingCargo(add){
 for(const [kind,x,z,yaw] of [
  [4,-5.3,0,.4],[5,5.4,1,.8],[0,-6.1,-13,1.57],[1,7.5,-14,1.57],
  [6,-10,11,.2],[2,12,12,-.42],[3,-14,-31,.48],[7,9,-32,.12],
  [1,-8,-53,1.48],[9,6,-50,.57],[5,-6,-70,.21],[0,7,-72,1.53],
  [2,-9,-92,1.2],[8,6,-92,.5],[3,7,-115,1.63],[1,-8,-115,1.52]
 ])add(kind,x,z,yaw)
 if(winchTest)return
 // Two more lanes for collision tests and repeated holds. Keep the centre open.
 const mix=[0,5,4,2,1,6,3,0]
 for(let i=0;i<8;i++){
  add(mix[i],-23-4*(i%2),-10-i*16,.4+i*.63)
  add(mix[7-i],18+6*(i%2),-55-i*13,1.1+i*.74)
 }
 for(let i=0;i<4;i++)add(i,40,-44+i*16,1.42+i*.21)
}
