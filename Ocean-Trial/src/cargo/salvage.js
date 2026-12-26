import {onLanguageChange,t,decimal} from '../i18n/i18n.js'
import {itemName} from './cargo-labels.js'
import {lootTest,winchTest,voyageSession} from '../gameplay/voyage.js'
import {skillTree,reachLevels,radarLevels,trainingSupplies,upgradeIds,controlRates} from '../gameplay/skills.js'
import {caseFiles,paperEdge} from '../ui/casefiles.js'
const stock={
 container:['Yedek parça','Bakır kablo','Konserve','İlk yardım seti','Takım çantası','Pil','Kahve'],
 drum:['Motor yağı','Mazot','Tatlı su'],
 crate:['Konserve','Halat','Pil','İlk yardım seti','Kahve']
}
const wreckStock=100
const containerGoal=50
const supplyKit=['Bakır kablo','Pil','Yedek parça','Halat','Motor yağı','Takım çantası']
const labels={wreck:'Freighter',container:'Container',crate:'Wooden crate',drum:'Barrel'}
const icons={
 'Kahve':'M3 7h14v7a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5ZM17 9h2a3 3 0 0 1 0 6h-2M7 4V2m5 2V2M2 22h18',
 'Bakır kablo':'M4 4h16M4 20h16M6 4v16M18 4v16M6 10l12-4M6 14l12-4M6 18l12-4M18 17q4 0 4 5',
 'Takım çantası':'M3 7h18v13H3ZM8 7V4h8v3M3 13h18M8 11v4m8-4v4',
 'İlk yardım seti':'M3 6h18v15H3ZM9 6V3h6v3M12 10v7m-3.5-3.5h7',
 'Konserve':'M4 5a8 3 0 1 1 16 0a8 3 0 1 1-16 0v14c0 4 16 4 16 0V5M4 15c0 4 16 4 16 0M11 5h3',
 'Yedek parça':'M3 12l4-8h10l4 8-4 8H7ZM8 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0',
 'Halat':'M8 20a8 8 0 1 1 8 0M8 15a5 5 0 1 1 8 0M9 16l6 5m-6 0 6-5',
 'Pil':'M7 5h10v16H7ZM10 2h4m-2 6v5m-2.5-2.5h5M10 17h4',
 'Motor yağı':'M3 11h4l3-4h5l2 4 5-2-4 7H9l-6-5ZM9 4h6m-3 0v3m8 11q3 4 0 4t0-4',
 'Mazot':'M5 6h14v15H5ZM7 6V3h6v3m2 0 3-4 3 2-2 3M9 11l6 6m0-6-6 6',
 'Tatlı su':'M12 2C10 6 5 10 5 15a7 7 0 0 0 14 0C19 10 14 6 12 2ZM9 15q0 3 3 3'
}
// Cells in cargo-manifest.svg, left to right on each row.
const art=['Kahve','Bakır kablo','Takım çantası','İlk yardım seti',
 'Konserve','Yedek parça','Halat','Pil','Motor yağı','Mazot','Tatlı su']

function cargoIcon(name){
 const icon=document.createElement('i'),cell=art.indexOf(name)
 icon.setAttribute('aria-hidden','true')
 icon.style.backgroundPosition=(cell%4*100/3)+'% '+Math.floor(cell/4)*50+'%'
 return icon
}

function pickupFeed(panel){
 const rows=new Map()
 function label(row,entry){
  if(entry.rejected){
   row.textContent=t('Jettisoned')+' · '+entry.rejected.map(([name,n])=>itemName(name)+' ×'+n).join(', ')
  }else row.querySelector('span').textContent=itemName(entry.name)
 }
 onLanguageChange(()=>rows.forEach((entry,row)=>label(row,entry)))
 function add(entry,delay){
  const row=document.createElement(entry.rejected?'span':'div')
  if(entry.rejected)row.className='rejected'
  else{
   const icon=cargoIcon(entry.name),amount=document.createElement('strong')
   amount.textContent='×'+entry.count
   row.dataset.item=entry.name
   row.append(icon,document.createElement('span'),amount)
  }
  label(row,entry)
  row.style.setProperty('--delay',delay+'s')
  entry.life=5.2+delay
  rows.set(row,entry)
  panel.prepend(row)
 }
 return {
  push(haul,rejected){
   if(rejected.size)add({rejected:[...rejected]},0)
   let delay=0
   for(const [name,count] of haul){
    add({name,count},delay)
    delay+=.16
   }
  },
  update(dt,paused,covered){
   panel.hidden=covered||!rows.size
   if(!rows.size)return
   panel.classList.toggle('paused',paused)
   if(paused||!dt)return
   for(const [row,entry] of rows){
    entry.life-=dt
    if(entry.life<=0){
     row.remove()
     rows.delete(row)
    }else if(entry.life<2.6){
     const f=entry.life/2.6
     row.style.opacity=f*f*(3-2*f)
    }
   }
   if(!rows.size)panel.hidden=true
  }
 }
}
const key='silenmare.hold.v1'
const types=Object.keys(icons)
const duration=n=>t('{0} s',decimal(n))
const seconds=n=>duration(n.toFixed(1))
export function salvage(onSink,now=()=>performance.now(),roll=Math.random){
 const $=id=>document.getElementById(id)
 const button=$('collect'),message=$('collectHint'),title=$('collectTitle')

 const manifest=$('cargoList'),toggle=$('cargoToggle'),feed=pickupFeed($('cargoReceipt'))
 manifest.style.setProperty('--cut',paperEdge(59,'ledger'))
 const blocked=new Set(),filters=$('blockList'),filterTab=$('showBlocked')
 const filterNote=filterTab.querySelector('small')
 const filterAlert=$('filterAlert')
 let alertTimer
 const dial=$('collectDial'),chain=$('chainState')
 const remaining=new Map(),cleared=new Set(),goods=lootTest?trainingSupplies(winchTest):new Map(),upgrades=new Set()

 const has=id=>upgrades.has(id)
 let capacity,autoSeconds,manualSeconds,reachScale,radarRanges,rates,containers=null,tenPending=false,savedFiles
 try{
  const state=JSON.parse(voyageSession().getItem(key))
  savedFiles=state?.papers
  if(Number.isInteger(state?.containers)&&state.containers>=0)containers=Math.min(containerGoal,state.containers)
  tenPending=containers>=10&&state?.tenPending===true
  for(const id of state?.ids||[])cleared.add(id)
  for(const [id,n] of state?.wrecks||[])if(Number.isInteger(n)&&n>0&&n<wreckStock&&!cleared.has(id))remaining.set(id,n)
  for(const [name,n] of state?.goods||[])goods.set(name,n)
  for(const id of state?.upgrades||[])upgrades.add(id)
  if(has('filter')&&Array.isArray(state?.blocked))
   for(const name of state.blocked)if(types.includes(name))blocked.add(name)
 }catch{}
 const archive=caseFiles(savedFiles,save)
 let held=null,target=null,hint='',notice=0,ready=false,paused=false,red=0
 let used=0,automatic=false
 const pending=new Map(),picker=$('discard'),throwButton=$('throwCargo')
 let discardHandler,skillSound,operate,pickupSound,holdSound
 const items=$('cargoItems'),quantity=$('cargoQuantity'),focus=$('cargoFocus')
 const less=quantity.querySelector('.less'),more=quantity.querySelector('.more'),all=quantity.querySelector('.all')
 let current=null
 // Selection is a draft. Only committing a batch changes the hold.
 function updateSelection(){
  let total=0
  for(const slot of items.querySelectorAll('[data-item]')){
   const name=slot.dataset.item,count=pending.get(name)||0
   total+=count
   slot.classList.toggle('picked',count>0)
   slot.classList.toggle('current',current===name)
   slot.setAttribute('aria-pressed',String(count>0))
   slot.querySelector('.take').textContent=count?'−'+count:''
  }
  focus.textContent=current?itemName(current):t(used?'Click an item to jettison':'Hold empty')
  quantity.hidden=!current
  if(current){
   const count=pending.get(current)||0,full=count===goods.get(current)
   quantity.querySelector('.amount').textContent=count
   less.disabled=!count
   more.disabled=full
   all.setAttribute('aria-pressed',String(full))
  }
  picker.hidden=!total
  $('discardTotal').textContent=total
  throwButton.disabled=paused||!total
 }
 function choose(name,count){
  current=name
  if(count>0)pending.set(name,Math.min(count,goods.get(name)))
  else pending.delete(name)
  updateSelection()
 }
 less.onclick=()=>choose(current,(pending.get(current)||0)-1)
 more.onclick=()=>choose(current,(pending.get(current)||0)+1)
 all.onclick=()=>choose(current,pending.get(current)===goods.get(current)?0:goods.get(current))
 function clearSelection(){
  current=null
  pending.clear()
  updateSelection()
 }
 $('discardCancel').onclick=clearSelection
 throwButton.onclick=()=>{
  if(paused||!pending.size||!discardHandler)return
  for(const [name,count] of pending)if(count>(goods.get(name)||0))return
  discardHandler(pending)
  for(const [name,count] of pending)deduct(name,count)
  save();list()
 }
 function deduct(name,count){
  const left=goods.get(name)-count
  if(left)goods.set(name,left)
  else goods.delete(name)
 }
 function consume(name,count=1){
  if(!Number.isInteger(count)||count<1||count>(goods.get(name)||0))return false
  deduct(name,count)
  save();list()
  return true
 }
 const autoButton=$('autoCargo'),badge=$('autoBadge')
 function toggleAuto(){
  cancel()
  automatic=!automatic
  if(automatic)operate?.()
  autoButton.setAttribute('aria-pressed',String(automatic))
  autoButton.querySelector('b').textContent=t(automatic?'On':'Off')
  badge.hidden=!automatic
  button.classList.toggle('automatic',automatic)
  red=0
 }
 autoButton.onclick=badge.onclick=toggleAuto
 function save(){
  try{voyageSession().setItem(key,JSON.stringify({ids:[...cleared],wrecks:[...remaining],goods:[...goods],upgrades:[...upgrades],blocked:[...blocked],containers,tenPending,papers:archive.snapshot()}))}catch{}
 }
 function showAssignment(){
  const shortcut=$('adminTen')
  shortcut.querySelector('strong').textContent=t(containers>=10?'Replay the 10th call':'Skip to container 10')
  shortcut.querySelector('b').textContent=(containers??0)+' / '+containerGoal
  if(containers===null)return
  const reset=$('resetTen')
  reset.disabled=containers<10
  reset.querySelector('small').textContent=reset.disabled?containers+' / 10':t('Reset & replay')
  const task=$('oswoTask'),complete=containers===containerGoal
  task.hidden=false
  task.classList.toggle('complete',complete)
  $('taskStatus').textContent=t(complete?'Mission complete':'Mission')
  $('taskCount').textContent=containers+' / '+containerGoal
  $('taskObjective').textContent=t(complete?'{0} containers collected':'Collect {0} containers',containerGoal)
  task.style.setProperty('--progress',containers/containerGoal)
 }
 function beginAssignment(){
  if(lootTest)return false
  // Replaying the briefing repeats the presentation, never the bookkeeping.
  if(containers===null){
   containers=0
   save()
  }
  showAssignment()
  return true
 }
 showAssignment()
 onLanguageChange(showAssignment)
 function refreshFilters(){
  filterNote.textContent=blocked.size||''
  if(has('filter'))filterAlert.hidden=true
  $('allowAll').hidden=!blocked.size
  for(const el of $('blockItems').children)el.setAttribute('aria-pressed',String(blocked.has(el.dataset.item)))
 }
 function showFilters(active){
  clearSelection()
  filters.hidden=!active
  $('cargoItems').hidden=active
  $('showGoods').setAttribute('aria-pressed',String(!active))
  filterTab.setAttribute('aria-pressed',String(active))
  $('holdPaper').scrollTop=0
 }
 for(const name of types){
  const row=document.createElement('button'),label=document.createElement('span')
  label.textContent=itemName(name)
  row.append(cargoIcon(name),label)
  row.dataset.item=name
  row.onclick=()=>{
   if(!has('filter'))return
   if(!blocked.delete(name))blocked.add(name)
   refreshFilters();save()
  }
  $('blockItems').append(row)
 }
 $('showGoods').onclick=()=>showFilters(false)
 filterTab.onclick=()=>{
  if(has('filter'))return showFilters(true)
  filterAlert.hidden=false
  for(const motion of filterAlert.getAnimations())motion.currentTime=0
  clearTimeout(alertTimer)
  alertTimer=setTimeout(()=>{filterAlert.hidden=true},2700)
 }
 $('allowAll').onclick=()=>{blocked.clear();refreshFilters();save()}
 const drawSkills=skillTree(upgrades,name=>goods.get(name)||0,plan=>{
  if(paused||has(plan.id)||(goods.get(plan.resource)||0)<plan.cost)return
  // Store the cost and the unlock in the same session sapshot.
  upgrades.add(plan.id)
  consume(plan.resource,plan.cost)
 },icons,(event,duration)=>skillSound?.(event,duration))
 function updateUpgrades(){
  rates=controlRates(has)
  radarRanges=radarLevels.filter(plan=>has(plan.id)).map(plan=>plan.range)
  capacity=has('bulk')?100:has('shelves')?84:has('hold')?72:60
  const level=reachLevels.findLast(plan=>has(plan.id))
  reachScale=1+(level?.bonus??0)/100
  autoSeconds=has('servo')?3.5:has('relay')?6:has('hydraulic')?9:has('winch')?12:15
  manualSeconds=has('grip')?2:has('haul')?5:has('pulley')?8:10
  if(lootTest&&!winchTest){autoSeconds/=10;manualSeconds/=10}
  showDuration()
  drawSkills(paused)
 }
 function showDuration(){
  autoButton.querySelector('small').textContent=duration(autoSeconds)+' · Caps Lock'
 }
 // Admin actions use the voyage's existing inventory, capacity and save path.
 const unlock=$('adminUnlock'),supplies=$('adminSupplies'),adminNotice=$('adminNotice')
 const kitSize=()=>Math.max(0,Math.min(capacity-used,supplyKit.length*2))
 let noticeTimer
 function report(text){
  clearTimeout(noticeTimer)
  adminNotice.textContent=text||t('Only affects this voyage.')
  adminNotice.classList.toggle('success',!!text)
  if(text)noticeTimer=setTimeout(()=>report(),3200)
 }
 function showAdmin(){
  const installed=upgradeIds.filter(has).length
  unlock.disabled=installed===upgradeIds.length
  unlock.querySelector('b').textContent=installed+' / '+upgradeIds.length
  unlock.querySelector('small').textContent=t(unlock.disabled?'All upgrades installed.':'No materials required.')
  supplies.disabled=kitSize()===0
  supplies.querySelector('small').textContent=t('Hold · {0} / {1}',used,capacity)
  supplies.querySelector('b').textContent=supplies.disabled?t('Hold full'):'+'+kitSize()
 }
 unlock.onclick=()=>{
  for(const id of upgradeIds)upgrades.add(id)
  save()
  list()
  skillSound?.('done')
  report(t('All upgrades installed.'))
 }
 supplies.onclick=()=>{
  const n=kitSize()
  if(!n)return
  const haul=new Map()
  for(let i=0;i<n;i++){
   const name=supplyKit[i%supplyKit.length]
   haul.set(name,(haul.get(name)||0)+1)
   goods.set(name,(goods.get(name)||0)+1)
  }
  save()
  list()
  feed.push(haul,new Map())
  pickupSound?.(haul)
  report(t('Added {0} units to the hold.',n))
 }
 report()
 function list(){
  updateUpgrades()
  pending.clear()
  current=null
  drawGoods()
 }
 function drawGoods(){
  refreshFilters()
  items.replaceChildren()
  used=Array.from(goods.values()).reduce((sum,n)=>n+sum,0)
  showAdmin()
  for(const [name,n] of goods){
   const slot=document.createElement('button'),title=itemName(name)
   slot.className='goodsName'
   slot.dataset.item=name
   slot.title=title+' ×'+n+' · '+t('Right-click to undo')+' · '+t('Shift + click for all')
   slot.setAttribute('aria-label',title+', '+n+' '+t('units')+' · '+t('Select quantity to jettison'))
   const label=document.createElement('span'),count=document.createElement('b'),take=document.createElement('em')
   label.textContent=title
   count.textContent=n
   take.className='take'
   slot.append(cargoIcon(name),label,count,take)
   slot.onclick=e=>{
    const selected=pending.get(name)||0
    choose(name,e.shiftKey?(selected===n?0:n):selected+1)
   }
   slot.oncontextmenu=e=>{
    e.preventDefault()
    const count=pending.get(name)
    if(!count)return
    if(count===1){
     pending.delete(name)
     if(current===name)current=Array.from(pending.keys()).at(-1)??null
    }else pending.set(name,count-1)
    updateSelection()
   }
   slot.onpointerenter=slot.onfocus=()=>{if(!current)focus.textContent=title+' ×'+n}
   slot.onpointerleave=slot.onblur=()=>{if(!current)focus.textContent=t('Click an item to jettison')}
   items.append(slot)
  }
  // Slots show stacks by type. The meter counts individual units.
  while(items.childElementCount<12){
   const empty=document.createElement('i')
   empty.setAttribute('aria-hidden','true')
   items.append(empty)
  }
  updateSelection()
  $('cargoTotal').textContent=used
  toggle.style.setProperty('--fill',Math.min(100,used/capacity*100)+'%')
  $('cargoLimit').textContent='/ '+capacity
  $('holdCount').textContent=used+' / '+capacity
  $('holdMeter').max=capacity
  $('holdMeter').value=used
  manifest.classList.toggle('full',used>=capacity)
  toggle.classList.toggle('full',used>=capacity)
 }
 function localize(){
  report()
  autoButton.querySelector('b').textContent=t(automatic?'On':'Off')
  for(const row of $('blockItems').children)row.querySelector('span').textContent=itemName(row.dataset.item)
  showDuration()
  drawGoods()
 }
 list()
 autoButton.querySelector('b').textContent=t(automatic?'On':'Off')
 onLanguageChange(localize)
 function open(show){
  if(show!==manifest.hidden)return
  if(!show&&(current||!filters.hidden))showFilters(false)
  manifest.hidden=!show;toggle.setAttribute('aria-expanded',String(show))
  if(show)$('holdPaper').scrollTop=0
  feed.update(0,paused,show)
  holdSound?.(show)
 }
 toggle.onclick=()=>open(manifest.hidden)
 $('closeHold').onclick=()=>{open(false);toggle.focus()}
 document.addEventListener('pointerdown',e=>{if(!e.target.closest('#cargo'))open(false)})
 document.addEventListener('keydown',e=>{if(e.key==='Escape')open(false)})
 function award(item){
  if(cleared.has(item.key)||used>=capacity)return
  const kind=item.object.name,container=kind==='container'
  const incident=container&&roll()<.15
  const haul=new Map(),rejected=new Map()
  let free=capacity-used
  function sort(name,count){
   if(blocked.has(name)){
    rejected.set(name,(rejected.get(name)||0)+count)
    return
   }
   const take=Math.min(count,free)
   if(!take)return
   free-=take
   haul.set(name,(haul.get(name)||0)+take)
  }
  if(kind==='wreck'){
   const left=remaining.get(item.key)??wreckStock
   // Rejected units leave the wreck too, without occupying a slot in the hold.
   let cursor=wreckStock-left
   while(free>0&&cursor<wreckStock)sort(types[cursor++%types.length],1)
   if(cursor<wreckStock)remaining.set(item.key,wreckStock-cursor)
   else remaining.delete(item.key)
  }else if(!incident){
   const pool=stock[kind].slice()
   const count=container?(item.a>5?3:2)+Math.floor(Math.random()*2):1
   for(let i=0;i<count;i++){
    const [name]=pool.splice(Math.floor(Math.random()*pool.length),1)
    sort(name,container?2+Math.floor(Math.random()*3):1+Math.floor(Math.random()*4))
   }
  }
  if(!remaining.has(item.key)){
   cleared.add(item.key)
   if(container&&!incident)archive.recover()
   // Credit a finished winch cycle once, independently of the contents of the hold.
   if(container&&containers!==null&&containers<containerGoal){
    containers++
    if(containers===10)tenPending=true
    showAssignment()
   }
   item.sink=0
   onSink(kind,incident?item:null)
  }
  for(const [name,qty] of haul)goods.set(name,(goods.get(name)||0)+qty)
  save()
  list()
  if(rejected.size)discardHandler?.(rejected)
  feed.push(haul,rejected)
  if(haul.size)pickupSound?.(haul)
  if(filters.hidden)open(false)
  button.hidden=true;target=null;cancel()
 }
 function cancel(){
  held=null;notice=0;dial.style.strokeDashoffset='100'
 }
 function release(id){
  if(!held||held.id!==id)return
  cancel();red=.85;button.classList.add('cancelled')
  message.textContent=t('Salvage canceled')
 }
 function start(id='f'){
  if(!target||button.hidden||paused||document.body.classList.contains('clean'))return false
  if(held||automatic)return false
  if(!ready){
   notice=2.6
   message.textContent=hint
   return true
  }
  red=0;button.classList.remove('cancelled')
  operate?.()
  held={at:now(),item:target,id,duration:manualSeconds}
  return true
 }
 button.onpointerdown=e=>{
  if(e.button===0&&start(e.pointerId))button.setPointerCapture(e.pointerId)
 }
 button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>release(e.pointerId)
 button.onkeydown=e=>{
  if(e.key===' '||e.key==='Enter'){
   e.stopPropagation();e.preventDefault()
   if(!e.repeat)start(e.key)
  }
 }
 button.onkeyup=e=>release(e.key)
 button.onblur=()=>{release(' ');release('Enter')}
 button.oncontextmenu=e=>e.preventDefault()
 document.addEventListener('visibilitychange',cancel)
 function update(items,dt,stopped,dropped,age,speed,descent=1){
  if(paused!==stopped){paused=stopped;updateUpgrades()}
  if(pending.size)throwButton.disabled=paused
  red=Math.max(0,red-dt)
  button.classList.toggle('cancelled',red>0)
  notice=Math.max(0,notice-dt)
  feed.update(dt,paused,!manifest.hidden)
  if(!paused&&manifest.hidden)archive.tick(dt)
  const left=Math.max(0,descent-age)
  chain.hidden=!dropped||age>descent+1.8
  if(!chain.hidden)chain.textContent=left?t('Lowering anchor')+' · '+seconds(left):t('Anchor set')
  const candidate=held?.item||items[0]
  target=candidate&&items.includes(candidate)&&candidate.distance<=Math.max(25,candidate.radius+10)?candidate:null
  if(!target||paused||document.hidden||document.body.classList.contains('clean')){
   button.hidden=true;cancel();return
  }
  const far=!target.inRange
  const underway=has('freeHaul')
  ready=used<capacity&&!far&&(underway||(dropped&&!left&&Math.abs(speed)<.05))
  if(held&&!ready)cancel()
  if(ready&&automatic&&!held)held={at:now(),item:target,id:'auto',duration:autoSeconds}

  button.hidden=false
  button.classList.toggle('ready',ready)
  button.classList.toggle('hauling',!!held)
  button.classList.toggle('approach',far)
  button.classList.toggle('mooring',!far&&!ready&&used<capacity)
  const name=t(labels[target.object.name])
  const caption=target.object.name==='wreck'?name+' · '+(remaining.get(target.key)??wreckStock)+'/'+wreckStock:name
  if(title.textContent!==caption)title.textContent=caption
  hint=used>=capacity?t('Hold full · Make room'):far?t('Enter the circle')+' · '+Math.ceil(target.distance-target.radius)+' m':!dropped?t('Press V to drop anchor'):left?t('Dropping anchor')+' · '+seconds(left):t('Wait for the ship to stop')
  const elapsed=held?(now()-held.at)*.001:0
  if(held&&elapsed>=held.duration-1e-8){award(target);return}
  dial.style.strokeDashoffset=String(held?100*(1-elapsed/held.duration):100)
  if(dropped&&left&&!far&&!underway)chain.hidden=true
  const instruction=held?(automatic?t('Auto')+' · '+seconds(held.duration-elapsed):t('Hold · {0}',seconds(held.duration-elapsed))):
   ready?(red?t('Salvage canceled'):t('Hold F')+' · '+duration(manualSeconds)):
   notice||far||dropped||used>=capacity?hint:t('V · Drop anchor')

  if(message.textContent!==instruction)message.textContent=instruction
  const mode=$('collectMode'),text=automatic?t('Caps Lock · Disable auto salvage'):t('Caps Lock · Auto')+' · '+duration(autoSeconds)
  if(mode.textContent!==text)mode.textContent=text
 }
 return {update,start,release,toggleAuto,cancel,cleared,beginAssignment,archive,get close(){return !!target?.inRange&&!automatic},
  amount:name=>goods.get(name)||0,consume,has,
  get reachScale(){return reachScale},
  get controlRates(){return rates},
  get radarRanges(){return radarRanges},
  get fullness(){return Math.min(1,used/capacity)},
  get supplies(){return goods.keys()},
  onOperate(fn){operate=fn},
  onHold(fn){holdSound=fn},
  get tenPending(){return tenPending},
  resetTen(advance){
   if(advance&&containers<10){containers=10;showAssignment()}
   if(containers>=10&&!tenPending){tenPending=true;save()}
  },
  finishTen(){tenPending=false;save()},
  onPickup(fn){pickupSound=fn},
  onDiscard(fn){discardHandler=fn},
  onSkillSound(fn){skillSound=fn},
  get progress(){return held?(now()-held.at)*.001:null},
  get duration(){return held?.duration},
  get marker(){return button.hidden?null:target?.object},
  get hauling(){return held?.item.object||null}}
}
