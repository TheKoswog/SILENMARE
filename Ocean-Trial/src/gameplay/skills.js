import {onLanguageChange,t,decimal} from '../i18n/i18n.js'
import {itemName} from '../cargo/cargo-labels.js'
import {skillView} from '../ui/skill-view.js'
import {technicalPlate,emblems} from '../ui/skill-art.js'
// Cumulative bonuses are relative to each load’s original radius.
export const reachLevels=[
 {id:'reach1',rank:'I',bonus:30,resource:'Halat',cost:3,x:75,row:0},
 {id:'reach2',rank:'II',bonus:70,resource:'Bakır kablo',cost:5,x:88,row:1},
 {id:'reach3',rank:'III',bonus:110,resource:'Yedek parça',cost:6,x:88,row:2}
]
export const radarLevels=[
 {id:'radar1',range:75,name:'Radar training',resource:'Bakır kablo',cost:1},
 {id:'radar2',range:150,name:'Radar range I',resource:'Pil',cost:3},
 {id:'radar3',range:300,name:'Radar range II',resource:'Yedek parça',cost:5}
]
const installSeconds=installed=>installed.has('study')?.7:2
const stations=['Deck','Anchor','Engine','Radar','Maneuvering']
const stationRows=[5,4,4,3,5]
const stationOrder=[0,4,1,2,3]
const controlTracks=[
 ['ahead','Quick start {0}','W accelerates the ship forward {0}% faster. Top speed stays the same.',['Motor yağı','Takım çantası','Yedek parça']],
 ['slow','Rapid deceleration {0}','Use the opposite key to slow down {0}% faster before changing direction.',['Bakır kablo','Yedek parça','Takım çantası']],
 ['reverse','Reverse thrust {0}','Once stopped, S builds reverse speed {0}% faster. The reverse limit stays the same.',['Takım çantası','Motor yağı','Bakır kablo']],
 ['turn','Agile rudder {0}','Turn {0}% faster with A and D, both ahead and astern. Works with Quick helm.',['Halat','Bakır kablo','Motor yağı']]
]
const controlRanks=[50,75,100]
// Start at the four points of the compass. Each branch curls out to its own tip.
const bearings={
 ahead:[[50,1],[31,0],[12,1]],
 slow:[[69,2],[88,1],[69,0]],
 reverse:[[31,2],[12,3],[31,4]],
 turn:[[50,3],[69,4],[88,3]]
}
// Ranks replace one another. Read them once per installation, outside the physics loop.
export function controlRates(has){
 return Object.fromEntries(controlTracks.map(([key])=>{
  const bonus=controlRanks.findLast((_,i)=>has(key+(i+1)))??0
  return [key,1+bonus/100]
 }))
}
const plans=[
 // id, station, x %, row index, name, prerequisite ids, material, cost, effect, description, optional effect value and rank
 ['hold',0,25,0,'Expanded hold',[],'Bakır kablo',10,'60 → 72 units','Reorganize the hold to carry 20% more cargo.'],
 ['winch',0,50,0,'Fast winch',[],'Takım çantası',7,'15 → 12 s','Upgrade the gears to cut automatic salvage time by 20%.'],
 ['shelves',0,12,1,'Double stacking',['hold'],'Yedek parça',6,'72 → 84 units','Add a second tier of shelving for 12 more units of cargo.'],
 ['pulley',0,50,1,'Steel pulley',['winch'],'Halat',4,'10 → 8 s','Reduce the time you need to hold F for manual salvage.'],
 ['bulk',0,12,2,'Deep hold',['shelves'],'Yedek parça',20,'84 → 100 units','Reinforce the compartments below deck to carry 100 units of cargo.'],
 ['hydraulic',0,37,2,'Hydraulic winch',['shelves','pulley'],'Motor yağı',5,'12 → 9 s','Fit a stronger pump for faster automatic salvage.'],
 ...reachLevels.map(({id,rank,bonus,resource,cost,x,row},i)=>[
  id,0,x,row,'Reach {0}',i?[reachLevels[i-1].id]:[],resource,cost,'+{0}% radius',
  'Increase the base salvage radius for containers, crates and barrels by {0}%.',bonus,rank
 ]),
 ['haul',0,63,2,'Rapid haul',['pulley'],'Takım çantası',4,'F · 8 → 5 s','Change the gear ratio to reel in the line faster.'],
 ['grip',0,50,3,'Quick grip',['haul'],'Halat',6,'F · 5 → 2 s','Secure the load in one pass. Hold F for 2 seconds to bring it aboard.'],
 ['filter',0,62,4,'Blocklist',[],'Bakır kablo',2,'Auto sorting','Mark items under Cargo → Blocklist to toss them overboard during salvage.'],
 ['study',0,75,3,'Fast learning',[],'Bakır kablo',1,'2 → 0.7 s','Install all future upgrades in 0.7 seconds.'],
 ['relay',0,25,3,'Winch relay',['hydraulic'],'Bakır kablo',5,'Auto · 9 → 6 s','Start the winch as soon as it detects a load.'],
 ['servo',0,38,4,'Servo winch',['relay'],'Motor yağı',6,'Auto · 6 → 3.5 s','With Caps Lock on, bring each load aboard in 3.5 seconds.'],
 ['chain',1,50,0,'Long chain',[],'Halat',3,'+0.75 s drop time','Hold V or the anchor control to let out more chain. Tap to drop normally.'],
 ['damper',1,20,1,'Spring shackle',['chain'],'Yedek parça',4,'40% less recoil','Absorb the shock when the anchor hits the seabed.'],
 ['brake',1,80,1,'Gradual braking',['chain'],'Takım çantası',3,'0.8 s braking','Slow to a stop over a short distance after the anchor hits bottom.'],
 ['rapid',1,50,2,'Quick drop',['damper','brake'],'Bakır kablo',5,'0.7 s drop · 0.2 s braking','Tap V to stop in 0.9 s at any speed. Hold for the longer chain.'],
 ['crashStop',1,80,3,'Emergency stop',['rapid'],'Yedek parça',8,'0.35 s drop · 0.15 s braking','Tap V to stop in 0.5 s. Above 22 kn, holding V also triggers an emergency stop.'],
 ...radarLevels.map(({id,range,name,resource,cost},i)=>[
  id,3,i===1?69:31,i,name,i?[radarLevels[i-1].id]:[],resource,cost,'{0} m range',
  i?'Detect cargo up to {0} meters away. Click the radar to switch range.':
    'Track nearby cargo and radio signals on the radar in the lower left.',range
 ]),
 ['freeHaul',1,20,3,'Running salvage',['rapid'],'Takım çantası',12,'No anchor needed','Salvage manually or automatically while moving. Stay inside the circle until the load is aboard.'],
 ['astern',2,19,3,'Full astern',['pump'],'Yedek parça',6,'6 → 15 kn','Use S or the throttle to reverse at up to 15 knots.'],
 ['helm',2,50,3,'Quick helm',['astern'],'Halat',5,'35% faster turns','Improve rudder response for tighter turns ahead and astern.'],
 ['boost',2,50,0,'High revs',[],'Motor yağı',3,'15 → 20 s','Run in the red zone for 5 more seconds before the engine overheats.'],
 ['cooler',2,19,1,'Radiator',['boost'],'Bakır kablo',5,'10 → 6 s','Add a second radiator to cool the engine faster after overheating.'],
 ['bypass',2,50,1,'Bypass',['boost'],'Pil',4,'90% heat limit','Cut boost before the engine overheats. Release Shift and press again to boost.'],
 ['drive',2,81,1,'High speed',['boost'],'Takım çantası',6,'30 kn · Shift 39 kn','Cruise at 30 knots and boost to 39. Heat builds above 34 knots.'],
 ['fullPower',2,66,2,'Full power',['drive','pump'],'Motor yağı',6,'45 kn sustained','Reach 45 knots with W or the throttle. The power bar stays white and the engine runs cool.'],
 ['pump',2,34,2,'Twin pumps',['cooler','bypass'],'Yedek parça',5,'6 → 4 s','Cool the engine faster when the bypass kicks in or you release the throttle.'],
 ...controlTracks.flatMap(([key,name,description,materials])=>controlRanks.map((bonus,i)=>[
  key+(i+1),4,...bearings[key][i],name,i?[key+i]:[],materials[i],[2,4,6][i],'+{0}% response',description,bonus,['I','II','III'][i]
 ]))
].map(([id,station,x,row,name,parents,resource,cost,effect,description,value,rank])=>{
 const y=(row+.5)*100/stationRows[station]
 return {id,station,x,y,parents,resource,cost,rank,bonus:value,
  get name(){return t(name,rank)},
  get effect(){return t(effect,value)},
  get description(){return t(description,value)}
 }
})
export const upgradeIds=plans.map(plan=>plan.id)
export function trainingSupplies(winchTest){
 const stock=new Map()
 for(const p of plans)if(winchTest?!['study','filter','bulk'].includes(p.id)&&p.station===0&&!p.id.startsWith('reach'):p.station===2||p.id.startsWith('reach'))
  stock.set(p.resource,(stock.get(p.resource)||0)+p.cost)
 return stock
}
// The two paths in each glyph are the light engraving and its brass inlay.
const drawings={
 turn:['M5 23a15 15 0 1 1 30 0M2 18l3 6 6-4m18 0 6 4 3-6M20 11l6 22-6-4-6 4z','M20 19v5'],
 crashStop:['M8 7h24l5 6v14l-5 6H8l-5-6V13zM16 12v16m8-16v16','M10 13v14M30 13v14'],
 ahead:['M7 31V9l14 11ZM21 9l14 11-14 11','M6 5h14M6 35h14'],
 slow:['M12 9v22m6-22v22M4 13v14m22-16 9 9-9 9','M24 20h10'],
 reverse:['M33 31V9L19 20ZM19 9 5 20l14 11','M20 5h14M20 35h14'],
 bulk:['M3 22h34l-6 11H9zM6 22V11h9v11m0-11h10v11m0-11h9v11M11 11V5h18v6','M11 27h18'],
 filter:['M4 7h32L24 21v9l-8 5V21ZM11 15h18','M29 28h9'],
 study:['M20 12Q13 6 4 9v22q8-3 16 2 8-5 16-2V9q-9-3-16 3v21M8 15l7 2m-7 4 7 2','M31 13l-6 8h6l-6 7'],
 ...Object.fromEntries(radarLevels.map(({id},i)=>[id,[
  'M20 4a16 16 0 1 0 16 16M20 20 32 8M18 20a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  ['M13 20a7 7 0 0 0 7 7','M9 20a11 11 0 0 0 11 11','M20 9a11 11 0 1 0 11 11M20 14a6 6 0 1 0 6 6'][i]
 ]])),
 ...Object.fromEntries(reachLevels.map(({id},i)=>[id,[
  'M5 11h30v18H5zM10 11v18m20-18v18M4 6h32M4 34h32',
  ['M20 16v8','M17 16v8m6-8v8','M14 16v8m6-8v8m6-8v8'][i]
 ]])),
 hold:['M4 13h32v18H4zM4 13l5-6h22l5 6M5 21h12m6 0h12M17 19h6v5h-6z','M11 31V13l4-6m14 24V13l-4-6'],
 winch:['M4 32h32M7 31l3-8m11 8-3-8M23 17a9 9 0 1 1-18 0 9 9 0 1 1 18 0M14 8h13a9 9 0 0 1 0 18H14M30 26l2 5','M17 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0M24 13h6m-5 4h6m-7 4h6'],
 shelves:['M4 6v28M36 6v28M4 19h32M4 31h32M8 19V9h10v10m4 0V9h10v10M10 31v-9h20v9','M13 10v3m14-3v3m-7 10v3'],
 pulley:['M20 3v5m-9 9a9 9 0 1 1 18 0c0 5-6 7-6 11h-6c0-4-6-6-6-11ZM15 17a5 5 0 1 0 10 0 5 5 0 1 0-10 0M20 28v3a4 4 0 1 0 4 4','M7 32V14c0-11 26-11 26 0v11'],
 haul:['M12 6l11 14-11 14M23 6l11 14-11 14','M4 12h6M2 20h13M4 28h6'],
 grip:['M15 8a5 5 0 1 0 10 0 5 5 0 1 0-10 0M20 13v9a7 7 0 1 1-7 7','M5 15l5 5-5 5M35 15l-5 5 5 5'],
 relay:['M7 8h26v24H7zM16 3v5M24 3v5M16 32v5M24 32v5','M12 23h4l4-8h8M12 15h2M25 23h3'],
 servo:['M16 5a15 15 0 1 0 13 27M16 5v15l8 5','M24 7h12m-3-3 3 3-3 3M26 15h10M30 23h6'],
 hydraulic:['M6 7h13v17H6zM4 7h17M4 24h17M10 24v9h5v-9M8 33h9M19 12h8q6 0 6 6v10','M25 31h11M25 26l5-4 5 4M25 20l5-4'],
 chain:['M17 12l5-5a8 8 0 0 1 11 11l-6 6a8 8 0 0 1-11 0M23 28l-5 5A8 8 0 0 1 7 22l6-6a8 8 0 0 1 11 0','M15 25l10-10'],
 damper:['M11 7h18M11 33h18M20 3v4m0 26v4','M14 7v4l12 3-12 4 12 4-12 4 12 3v4M9 13v14m22-14v14'],
 brake:['M33 20a13 13 0 1 1-26 0 13 13 0 1 1 26 0M25 20a5 5 0 1 1-10 0 5 5 0 1 1 10 0','M7 9q-9 11 0 22M33 9q9 11 0 22M20 11v1m0 16v1m-9-9h1m16 0h1'],
 rapid:['M23 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0M20 10v24M13 14h14M5 23q3 9 15 11 12-2 15-11M5 29v-6l6 2m18 0 6-2v6','M5 6v10m-3-3 3 3 3-3m27-7v10m-3-3 3 3 3-3'],
 freeHaul:['M3 28q4-4 8 0t8 0 8 0 9 0M4 34q4-4 8 0t8 0 8 0 8 0','M7 23V6h22v6M7 19 20 6M29 12v5a4 4 0 1 1-4 4M3 23h11'],
 astern:['M19 7 6 20l13 13V22h13v-4H19Z','M30 7 19 18m0 4 11 11'],
 helm:['M20 3v13m0 8v13M3 20h13m8 0h13M8 8l9 9m6 6 9 9M8 32l9-9m6-6 9-9M32 20a12 12 0 1 1-24 0 12 12 0 1 1 24 0','M24 20a4 4 0 1 1-8 0 4 4 0 1 1 8 0'],
 boost:['M6 30a17 17 0 1 1 28 0ZM20 8v4M9 14l3 2m19-2-3 2M7 23h3m20 0h3M15 34h10','M23 23a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 21l5-8'],
 cooler:['M6 10h28v20H6zM10 14v12m4-12v12m4-12v12m4-12v12m4-12v12m4-12v12','M9 10V6h7m10 24v4h5M3 16h3m28 9h3'],
 bypass:['M20 4q6 5 14 5v8q0 12-14 19Q6 29 6 17V9q8 0 14-5Z','M22 10l-9 12h6l-1 7 9-13h-6z'],
 drive:['M21 17Q13 4 23 3q9 0 0 15M23 21q15-2 10 8-5 7-12-5M17 22Q10 36 5 27q-4-8 12-8','M24 20a4 4 0 1 1-8 0 4 4 0 1 1 8 0'],
 fullPower:['M6 30V19a14 14 0 0 1 28 0v11M6 30h28M20 5v4M9 10l3 3M31 10l-3 3','M20 16l-5 7h5l-1 5 7-9h-6l2-3'],
 pump:['M20 5a15 15 0 1 1-15 15V5z','M23 20a3 3 0 1 1-6 0 3 3 0 1 1 6 0M20 17q-8-5-1-9 6 1 3 9M23 21q8-3 7 5-4 5-9-3M18 22q-2 9-8 4-2-6 7-6']
}
const byId=new Map(plans.map(p=>[p.id,p]))
// Each path is both the edge of the seal and the progress track during installation.
const seals=[
 'M32 5A27 27 0 0 1 58.33 26Q51 32 58.33 38A27 27 0 0 1 5.67 38Q13 32 5.67 26A27 27 0 0 1 32 5Z',
 'M32 8H49A7 7 0 0 0 56 15V49A7 7 0 0 0 49 56H15A7 7 0 0 0 8 49V15A7 7 0 0 0 15 8Z',
 'M32 6L36 4 62 32 32 62 2 32 28 4Z',
 'M32 7H43L46 13 52 16 57 22V42L42 57H22L7 42V22L12 16 18 13 21 7Z',
 'M32 3Q35 3 37 7L48 26 47 30 52 33 61 50Q64 56 56 56H8Q0 56 3 50L12 33 17 30 16 26 27 7Q29 3 32 3Z'
]
function seal(i){
 return `<svg class="seal" viewBox="0 0 64 64" aria-hidden="true">
  <path class="face" pathLength="100" d="${seals[i]||seals[1]}"/>
  <path class="bearing" d="M-13 32-6 27 2 32-6 37ZM77 32 70 27 62 32 70 37Z"/>
 </svg>`
}
const states={installed:'Installed',ready:'Available',open:'Missing materials',locked:'Locked'}
const marks={
 locked:'M5 8h10v9H5zM7 8V6a3 3 0 0 1 6 0v2m-3 4v1',
 ready:'M5 10h10M10 5v10',installed:'m4 10 4 4 8-8'
}
const badge=state=>state==='open'?'':'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="'+marks[state]+'"/></svg>'
// Centre the drawn shape, independently of its stroke, caption and status badge.
const centres={hold:[20,19],winch:[20,20],shelves:[20,20],pulley:[20,21],hydraulic:[20,20],chain:[20,20],
 damper:[20,20],brake:[20,20],rapid:[20,19],boost:[20,18.7],cooler:[20,20],bypass:[20,20],pump:[20,20]}
function icon(id){
 const [x,y]=centres[id]||[20,20]
 const [outline,inlay]=drawings[id]||drawings[id.slice(0,-1)]
 return `<svg class="engraving" viewBox="${x-20} ${y-20} 40 40" aria-hidden="true">
  <path d="${outline}"/><path class="inlay" d="${inlay}"/>
 </svg>`
}
export function skillTree(installed,amount,buy,materialIcons,playSound){
 const $=id=>document.getElementById(id)
 const board=$('skillBoard'),install=$('skillBuy'),tabBar=$('skillTabs')
 const needs=p=>p.parents.filter(id=>!installed.has(id))
 const status=p=>installed.has(p.id)?'installed':needs(p).length?'locked':amount(p.resource)>=p.cost?'ready':'open'
 const groups=stations.map((_,i)=>plans.filter(p=>p.station===i))
 const choices=groups.map(g=>g.find(p=>status(p)==='ready')||g.find(p=>status(p)==='open')||g[0])
 let paused=false,selected=choices[0],lastArt=''
 const nodes=new Map(),links=[],tabs=[]
 const dialog=$('skillsPanel'),timer=dialog.querySelector('.holdTime')
 let held=null
 function cancelHold(){
  if(!held)return
  const {button,ptr,frame,node}=held
  held=null
  playSound('stop')
  cancelAnimationFrame(frame)
  if(ptr!=null&&button.hasPointerCapture(ptr))button.releasePointerCapture(ptr)
  node.classList.remove('charging')
  install.classList.remove('charging')
  node.style.removeProperty('--traced')
  install.style.removeProperty('--progress')
  timer.textContent=''
 }
 function advanceHold(now){
  const session=held
  if(!session)return
  const {plan,start,node,holdMs}=session
  if(!dialog.open||document.hidden||paused||plan!==selected||status(plan)!=='ready'){
   cancelHold()
   return
  }
  const elapsed=Math.max(0,now-start)
  if(elapsed>=holdMs){
   cancelHold()
   buy(plan)
   if(installed.has(plan.id)){
    playSound('done')
    node.classList.add('unlocked')
    setTimeout(()=>node.classList.remove('unlocked'),950)
    node.focus({preventScroll:true})
   }
   return
  }
  const fraction=elapsed/holdMs
  node.style.setProperty('--traced',fraction*100)
  install.style.setProperty('--progress',fraction*100+'%')
  const seconds=t('{0} s',decimal((Math.ceil((holdMs-elapsed)/100)/10).toFixed(1)))
  const remaining=t('Installing')+' · '+seconds
  if(timer.textContent!==remaining)timer.textContent=remaining
  session.frame=requestAnimationFrame(advanceHold)
 }
 function bindHold(button,plan){
  function start(ptr,key){
   if(held||!dialog.open||paused)return
   if(plan&&plan!==selected)select(plan)
   if(status(selected)!=='ready')return
   const node=nodes.get(selected.id)
   if(ptr!=null)button.setPointerCapture(ptr)
   held={button,node,plan:selected,ptr,key,start:performance.now(),holdMs:installSeconds(installed)*1000}
   playSound('hold',held.holdMs/1000)
   node.classList.add('charging')
   install.classList.add('charging')
   advanceHold(held.start)
  }
  button.onpointerdown=e=>{
   if(e.isPrimary&&e.button===0)start(e.pointerId,null)
  }
  button.onpointermove=e=>{
   if(held?.ptr!==e.pointerId||button!==held.button)return
   if(button.contains(document.elementFromPoint(e.clientX,e.clientY)))return
   const r=button.getBoundingClientRect()
   if(e.clientX<r.left-6||e.clientX>r.right+6||e.clientY<r.top-6||e.clientY>r.bottom+6)cancelHold()
  }
  button.onlostpointercapture=button.onpointerup=button.onpointercancel=e=>{
   if(held?.ptr===e.pointerId&&held.button===button)cancelHold()
  }
  button.onkeydown=e=>{
   if(e.key!=='Enter'&&e.key!==' ')return
   e.preventDefault()
   if(!e.repeat)start(null,e.key)
  }
  button.onkeyup=e=>{if(held?.key===e.key&&held.button===button)cancelHold()}
  button.onblur=()=>{if(held?.button===button)cancelHold()}
  return start
 }
 dialog.addEventListener('close',cancelHold)
 window.addEventListener('blur',cancelHold)
 document.addEventListener('visibilitychange',cancelHold)
 const startInstall=bindHold(install,null)
 document.addEventListener('keydown',e=>{
  if(!dialog.open||e.key.toLowerCase()!=='t'||e.altKey||e.metaKey||e.ctrlKey)return
  e.preventDefault()
  if(e.repeat||held||paused)return
  const plan=byId.get(lastArt)||selected
  if(status(plan)!=='ready')return
  if(plan!==selected)select(plan)
  startInstall(null,'shortcut')
 })
 const view=skillView(dialog,board,tabBar,cancelHold)
 const pages=[
  {id:'deck',stations:[0,4,1,2],first:0},
  {id:'radar',stations:[1,2,3],first:3}
 ]
 const pageButtons=Array.from($('treeSwitch').querySelectorAll('button'))
 let currentPage
 // Join independent research lines visually without changing their prerequisites.
 const ties={winch:'hold',reach1:'winch',study:'reach3',filter:'study',
  ahead1:'reverse1',slow1:'ahead1',turn1:'slow1',reverse1:'turn1'}
 function showPage(active){
  if(currentPage?.stations.includes(active))return
  currentPage=pages.find(p=>p.stations.includes(active))
  dialog.dataset.page=currentPage.id
  tabs.forEach((tab,i)=>{tab.hidden=board.children[i].hidden=!currentPage.stations.includes(i)})
  pageButtons.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(pages[i]===currentPage)))
  board.parentElement.scrollTo(0,0)
 }
 const symbols=[
  'M2 14h20l-4 5H6zM12 14V2l5 1-5 2M9 5 3 12h6ZM15 7l5 5h-5ZM2 22l5-1 5 1 5-1 5 1',
  'M12 7a2.5 2.5 0 1 1 0-5 2.5 2.5 0 1 1 0 5v15m-5-12h10M3 14q2 6 9 8 7-2 9-8M2 18l1-5 4 2m15 3-1-5-4 2',
  'M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0M14.5 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M12 1.5v8m0 5v8M1.5 12h8m5 0h8M4.5 4.5l5.7 5.7m3.6 3.6 5.7 5.7M4.5 19.5l5.7-5.7m3.6-3.6 5.7-5.7',
  'M22 12a10 10 0 1 1-10-10M18 12a6 6 0 1 1-6-6M12 12l9-9M7 14h.5M14 16h.5M12 2v2m10 8h-2',
  'M12 2 22 21 12 16 2 21ZM12 7v9M2 12h3m14 0h3'
 ]
 function page(at){
  select(choices[at])
  view.reveal(nodes.get(selected.id))
 }
 function select(p){
  if(selected!==p)cancelHold()
  choices[p.station]=p
  selected=p
  render()
 }
 // The opaque seals cover the line ends, including inside their curved notches.
 // Only the midpoint diamonds need compensating for the stretched SVG grid.
 const fitLinks=new ResizeObserver(()=>{
  const sizes=Array.from(board.children,el=>[el.clientWidth,el.clientHeight])
  for(const {id,child,jewel} of links){
   const a=byId.get(id),b=byId.get(child),[w,h]=sizes[a.station]
   if(!w||!h)continue
   const x=(a.x+b.x)/2,y=(a.y+b.y)/2
   jewel.setAttribute('transform','translate('+x+' '+y+') scale('+100/w+' '+100/h+')')
  }
 })
 for(const [i,title] of stations.entries()){
  const tab=document.createElement('button')
  tab.id='station-'+i
  tab.setAttribute('aria-controls','routes-'+i)
  tab.innerHTML='<span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+symbols[i]+'"/></svg>'+t(title)+'</span>'
  tab.onclick=()=>page(i)
  tabBar.append(tab);tabs.push(tab)
  const routes=document.createElement('div')
  routes.className='routes'
  routes.style.order=tab.style.order=stationOrder.indexOf(i)
  routes.id='routes-'+i
  routes.style.setProperty('--rows',stationRows[i])
  routes.setAttribute('role','group')
  routes.setAttribute('aria-labelledby',tab.id)
  routes.innerHTML='<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"></svg>'
  const lines=routes.firstElementChild
  routes.insertAdjacentHTML('beforeend','<svg class="emblem" viewBox="0 0 120 120" aria-hidden="true">'+emblems[i]+'</svg>')
  for(const p of groups[i]){
   const {x,y}=p
   const button=document.createElement('button')
   button.id='branch-'+p.id
   button.style.left=x+'%';button.style.top=y+'%'
   button.className='skillNode'
   if(i===4)button.dataset.rank=p.rank
   button.innerHTML='<span class="medallion">'+seal(i)+icon(p.id)+'<i></i></span>'
   bindHold(button,p)
   button.onclick=()=>{if(selected!==p)select(p)}
   button.onpointerenter=e=>{
    if(!held&&e.pointerType==='mouse'&&p!==selected)details(p)
    for(const link of links)if(!link.tie)link.path.classList.toggle('near',link.child===p.id||link.id===p.id)
   }
   button.onpointerleave=()=>{
    if(!held&&lastArt===p.id&&p!==selected)details(selected)
    for(const link of links)link.path.classList.remove('near')
   }
   nodes.set(p.id,button);routes.append(button)
   const tie=ties[p.id]
   for(const id of tie?[tie]:p.parents){
    const parent=byId.get(id)
    const path=document.createElementNS(lines.namespaceURI,'path')
    const jewel=document.createElementNS(lines.namespaceURI,'path')
    path.setAttribute('d',`M${parent.x} ${parent.y}L${x} ${y}`)
    if(tie)path.classList.add('tie')
    jewel.classList.add('joint')
    jewel.setAttribute('d',tie?'M0 -3 3 0 0 3 -3 0Z':'M0 -2.3 2.3 0 0 2.3 -2.3 0Z')
    lines.append(path,jewel)
    links.push({id,child:p.id,path,jewel,tie})
   }
  }
  board.append(routes)
  fitLinks.observe(routes)
 }
 pageButtons.forEach((btn,i)=>{btn.onclick=()=>{if(currentPage!==pages[i])page(pages[i].first)}})
 $('treeSwitch').onkeydown=e=>{
  const at=pages.indexOf(currentPage),n=pages.length
  const target=pageButtons[{ArrowLeft:(at+n-1)%n,ArrowRight:(at+1)%n,Home:0,End:n-1}[e.key]]
  if(!target)return
  e.preventDefault()
  target.click()
  target.focus()
 }
 tabBar.onkeydown=e=>{
  const n=stationOrder.length,at=stationOrder.indexOf(selected.station)
  const index={ArrowRight:(at+1)%n,ArrowLeft:(at+n-1)%n,Home:0,End:n-1}[e.key]
  if(index===undefined)return
  e.preventDefault();page(stationOrder[index]);tabs[stationOrder[index]].focus()
 }
 function render(){
  if(held&&(paused||status(held.plan)!=='ready'))cancelHold()
  const available=[]
  const active=selected.station
  showPage(active)
  tabs.forEach((tab,i)=>{
   tab.tabIndex=active===i?0:-1
   tab.setAttribute('aria-pressed',String(active===i))
   board.children[i].classList.toggle('active',active===i)
   const count=groups[i].filter(p=>installed.has(p.id)).length
   tab.title=t(stations[i])+' · '+count+' / '+groups[i].length+' '+t('installed')
  })
  pageButtons.forEach((btn,i)=>{btn.title=pages[i].stations.map(j=>t(stations[j])).join(' · ')})
  for(const p of plans){
   const node=nodes.get(p.id),state=status(p)
   if(state==='ready')available.push(p.name)
   if(node.dataset.state!==state){
    node.dataset.state=state
    node.querySelector('i').innerHTML=state==='installed'||state==='ready'?badge(state):''
    node.setAttribute('aria-label',p.name+' · '+t(states[state]))
   }
   node.setAttribute('aria-pressed',String(p===selected))
  }
  for(const {path,id,child,tie,jewel} of links){
   if(tie)continue
   jewel.classList.toggle('lit',installed.has(id))
   path.classList.toggle('lit',installed.has(id))
   path.classList.toggle('traced',selected.id===child)
  }
  const toggle=$('skillsToggle')
  toggle.classList.toggle('available',available.length>0)
  toggle.title=available.length?t('Available (G)')+' · '+available.join(', '):t('Ship upgrades (G)')
  const total=plans.filter(p=>installed.has(p.id)).length
  $('skillCount').textContent=total+' / '+plans.length

  details(selected)
 }
 function details(p){
  const state=status(p),owned=amount(p.resource)
  install.closest('.skillDetail').dataset.state=state
  if(lastArt!==p.id){
   lastArt=p.id
   $('skillArt').innerHTML=technicalPlate(p.id)
   $('skillName').textContent=p.name
   $('skillEffect').textContent=p.effect
   $('skillInfo').textContent=p.description
   $('skillMaterial').innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+materialIcons[p.resource]+'"/></svg>'+itemName(p.resource)

  }
  $('skillStock').textContent=state==='installed'?p.cost+' '+t('used'):owned+' / '+p.cost
  $('skillCost').style.setProperty('--paid',state==='installed'?'100%':Math.min(1,owned/p.cost)*100+'%')
  const need=$('skillNeed')
  need.replaceChildren()
  if(state==='locked'){
   need.append(t('Requires')+' ')
   for(const [i,id] of needs(p).entries()){
    if(i)need.append(t('and'))
    const link=document.createElement('button')
    link.textContent=byId.get(id).name
    link.onclick=()=>{select(byId.get(id));nodes.get(id).focus({preventScroll:true});view.reveal(nodes.get(id))}
    need.append(link)
   }
  }
  install.disabled=paused||state!=='ready'
  const seconds=decimal(installSeconds(installed))
  const action=state==='ready'&&!paused?t('Hold · {0}',t('{0} s',seconds))+'  /  T':
   t(paused&&state!=='installed'&&state!=='locked'?'Game paused':states[state])
  install.setAttribute('aria-label',install.disabled?action:t('Hold for {0} seconds or press T to upgrade',seconds))
  install.innerHTML=badge(state)+'<span>'+action+'</span>'
 }
 onLanguageChange(()=>{
  tabs.forEach((tab,i)=>{tab.firstElementChild.lastChild.data=t(stations[i])})
  for(const node of nodes.values())delete node.dataset.state
  lastArt=''
  render()
 })
 return stopped=>{paused=stopped;render()}
}
