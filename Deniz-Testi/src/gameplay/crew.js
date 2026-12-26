import {onLanguageChange,t} from '../i18n/i18n.js'
import {voyageSession} from './voyage.js'
const saveKey='silenmare.crew.v1'
const members=[
 // Name, duty, health, hunger, hourly hunger, energy, trust
 ['Cem Aras','Captain',100,34,5.8,84,94],
 ['Deniz Aksoy','Engineer',92,62,6.7,53,76],
 ['Efe Kılıç','Deckhand',86,47,7.2,68,83],
 ['Selin Yalçın','Cook',98,12,5.5,91,89]
]
const symbols={
 health:'M12 21 3 12a5.6 5.6 0 0 1 8-8l1 1 1-1a5.6 5.6 0 0 1 8 8Z',
 food:'M2 11h20q-1 8-10 8T2 11Zm6 10h8M7 8c2-2-2-3 0-5m5 5c2-2-2-4 0-6m5 6c2-2-2-3 0-5',
 energy:'M14 2 4 14h7l-1 8L20 10h-7Z',
 trust:'M12 2 3 6v5q1 7 9 11 8-4 9-11V6ZM8 12l3 3 5-6',
 rest:'M21 15A9.5 9.5 0 0 1 9 3a9.5 9.5 0 1 0 12 12Z',
 wake:'M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
 can:'M4 5a8 3 0 1 1 16 0a8 3 0 1 1-16 0v14c0 4 16 4 16 0V5M4 15c0 4 16 4 16 0M11 5h3'
}
const icon=key=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${symbols[key]}"/></svg>`
const hungry=p=>p.hunger>=20
const labels={trust:'Trust',health:'Health',food:'Satiety',energy:'Energy'}
const pct=n=>Math.round(n)
const row=({name,duty},i)=>`
 <button class="sailor" style="--x:${i%2*100}%;--y:${i>1?100:0}%" aria-pressed="false">
  <span class="crewPhoto">
   <span class="portrait"></span>
   <span class="asleep">${icon('rest')}</span>
   <span class="need" hidden></span>
  </span>
  <strong>${name}</strong>
  <span class="vitals"><small>${t(duty)}</small>${Object.keys(labels).map(k=>`<span class="${k}">${icon(k)}<b></b></span>`).join('')}</span>
 </button>`

export function crewRoster(hold,onToggle){
 const $=id=>document.getElementById(id)
 const panel=$('crewPanel'),feedOne=$('crewFeed'),rest=$('crewRest'),serveAll=$('crewMeal'),openCan=$('crewCan')
 const people=members.map(([name,duty,health,hunger,rate,energy,trust])=>({name,duty,health,hunger,rate,energy,trust,resting:false}))
 let portions=8,elapsed=0,selected=0,refresh=0,lastCans=0,noticeUntil=0
 try{
  const saved=JSON.parse(voyageSession().getItem(saveKey))
  if(Number.isSafeInteger(saved?.portions)&&saved.portions>=0&&saved.people?.length===people.length){
   portions=saved.portions
   people.forEach((p,i)=>{
    p.resting=saved.people[i]?.resting===true
    for(const stat of ['health','hunger','energy','trust']){
     const n=saved.people[i]?.[stat]
     if(Number.isFinite(n)&&n>=0&&n<=100)p[stat]=n
    }
   })
  }
 }catch{}
 function save(){
  elapsed=0
  try{voyageSession().setItem(saveKey,JSON.stringify({portions,people:people.map(({health,hunger,energy,trust,resting})=>({health,hunger,energy,trust,resting}))}))}catch{}
 }
 addEventListener('pagehide',save)
 $('crewRows').innerHTML=people.map(row).join('')
 const rows=Array.from($('crewRows').children)
 $('crewRows').append($('crewPersonal'))
 function command(button,symbol,label,hint){
  if(button.dataset.action!==label){
   button.dataset.action=label
   button.innerHTML=icon(symbol)+'<span class="crewHint">'+label+'</span>'
  }
  button.setAttribute('aria-label',hint)
 }
 function render(message=''){
  const cans=hold.amount('Konserve')
  lastCans=cans
  refresh=0
  $('crewPersonal').style.gridColumn=selected+(selected<2?1:2)
  people.forEach((p,i)=>{
   const el=rows[i]
   el.setAttribute('aria-pressed',String(selected===i))
   el.classList.toggle('resting',p.resting)
   el.querySelector('small').textContent=t(p.resting?'Resting':p.duty)
   const info=[p.name,t(p.duty)]
   let need=''
   for(const key in labels){
    const cell=el.querySelector('.'+key)
    const value=pct(key==='food'?100-p.hunger:p[key])
    const number=cell.querySelector('b')
    const next=value+(key==='trust'?'%':'')
    if(number.textContent!==next)number.textContent=next
    cell.title=t(labels[key])+' '+value+'%'
    const critical=value<=(key==='trust'||key==='health'?40:25)
    cell.classList.toggle('critical',critical)
    if(critical&&(!need||need==='trust'||key==='health'))need=key
    info.push(cell.title)
   }
   const alert=el.querySelector('.need')
   alert.hidden=!need
   if(need){
    if(alert.dataset.stat!==need)alert.innerHTML=icon(need)
    alert.dataset.stat=need
    alert.title=el.querySelector('.'+need).title
   }
   el.setAttribute('aria-label',info.join(', ')+(p.resting?', '+t('Resting'):''))
  })
  const p=people[selected]
  feedOne.disabled=!hungry(p)||!portions
  const meal=t(hungry(p)?'Feed':'Full')
  command(feedOne,'food',meal,p.name+', '+meal)
  rest.disabled=!p.resting&&p.energy>=100
  const action=t(p.resting?'Wake up':p.energy>=100?'Rested':'Rest')
  command(rest,p.resting?'wake':'rest',action,p.name+', '+action)
  const unit=' '+t(portions===1?'meal':'meals'),stock=portions+unit
  if($('crewCount').textContent!==stock)$('crewCount').innerHTML=portions+'<span class="crewHint">'+unit+'</span>'
  serveAll.setAttribute('aria-label',t('Serve meals')+', '+stock)
  serveAll.dataset.tip=!portions?t('No meals left'):serveAll.disabled?t('Everyone is full'):t('Serve meals')+' · '+stock
  openCan.hidden=!cans
  if(cans){
   if(openCan.textContent!==String(cans))openCan.innerHTML=icon('can')+cans
   openCan.setAttribute('aria-label',t('Open can, {0} cans',cans))
   openCan.dataset.tip=t('Open can · 4 meals')
  }
  serveAll.disabled=!people.some(hungry)||!portions
  if(message)noticeUntil=performance.now()+2600
  if(message||performance.now()>=noticeUntil)$('crewNote').textContent=message||(!portions?(cans?t('One can provides 4 meals.'):t('Find canned food in crates and containers.')):'')
 }
 onLanguageChange(()=>{noticeUntil=0;render()})
 function feed(targets){
  const recipients=targets.filter(hungry).sort((a,b)=>b.hunger-a.hunger).slice(0,portions)
  if(!recipients.length)return
  for(const p of recipients){
   p.hunger=Math.max(0,p.hunger-55)
   p.energy=Math.min(100,p.energy+6)
   if(p.energy===100)p.resting=false
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    rows[people.indexOf(p)].querySelector('.food').animate([
     {transform:'translateY(0)'},{transform:'translateY(-3px)',color:'#fff'},{transform:'translateY(0)'}
    ],{duration:510,easing:'ease-out'})
   }
  }
  portions-=recipients.length
  save()
  render(recipients.length===1?t('{0} received a meal.',recipients[0].name):t('{0} crew fed.',recipients.length))
 }
 rows.forEach((el,i)=>el.onclick=()=>{selected=i;render()})
 feedOne.onclick=()=>feed([people[selected]])
 rest.onclick=()=>{
  const p=people[selected]
  p.resting=!p.resting
  save();render(t(p.resting?'{0} is resting.':'{0} is back on duty.',p.name))
 }
 serveAll.onclick=()=>feed(people)
 openCan.onclick=()=>{
  if(!hold.consume('Konserve'))return
  portions+=4
  save();render(t('Prepared 4 meals from one can.'))
 }
 function toggle(){
  const open=panel.hidden
  panel.hidden=!open
  $('crewToggle').setAttribute('aria-expanded',String(open))
  if(open){
   noticeUntil=0
   render()
   rows[selected].focus({preventScroll:true})
  }else if(panel.contains(document.activeElement))document.activeElement.blur()
  onToggle(open)
 }
 $('crewToggle').onclick=toggle
 document.addEventListener('pointerdown',e=>{
  if(!panel.hidden&&e.target.closest('#clock,#cargoToggle,#settings'))toggle()
 })
 panel.onkeydown=e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   e.preventDefault()
   selected=(selected+(e.key==='ArrowRight'?1:-1)+rows.length)%rows.length
   rows[selected].focus();render()
  }
 }
 function update(minutes){
  if(!panel.hidden){
   refresh+=minutes
   if(refresh>=1||hold.amount('Konserve')!==lastCans||(noticeUntil&&performance.now()>=noticeUntil)){
    if(performance.now()>=noticeUntil)noticeUntil=0
    render()
   }
  }
  if(minutes<=0)return
  elapsed+=minutes
  const hours=minutes/60
  for(const p of people){
   const before=p.hunger
   p.hunger=Math.min(100,before+hours*p.rate)
   const sleep=p.resting?Math.min(hours,(100-p.energy)/16):0
   p.energy=Math.max(0,Math.min(100,p.energy+sleep*16-(hours-sleep)*p.rate*.6))
   if(sleep<hours||p.energy>=100)p.resting=false
   const rested=Math.max(0,Math.min(hours,(30-before)/p.rate))
   const starving=Math.max(0,hours-Math.max(0,80-before)/p.rate)
   p.health=Math.min(100,Math.max(1,p.health+rested*2-starving*3))
   // Trust follows sustained care, never a button press or an instant time preset.
   const morale=(p.energy>=45?.55:p.energy<20?-1:0)+(p.hunger<40?.45:p.hunger>=75?-1.6:0)
   p.trust=Math.max(0,Math.min(100,p.trust+hours*morale))
  }
  if(elapsed>=10)save()
 }
 return {update,toggle,get open(){return !panel.hidden}}
}
