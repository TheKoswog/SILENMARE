import {t} from '../i18n/i18n.js'

// Each pull gets its own approach and reaction time. Start the reaction clock
// on the first displayed white frame, including on a slow device.
const approach=[1.46,1.27,1.12,.93,.65]
const windowLength=[.50,.47,.44,.41,.38]
const feedback=.38

export function escapeDial(){
 const dial={reset,advance,press,get progress(){return dial.hits/approach.length}}
 let start,opened,retry
 function prepare(delay,repeat=false){
  start=dial.elapsed+delay
  opened=null
  retry=repeat
  dial.ready=false
  dial.fill=0
  dial.remaining=1
  dial.locked=true
 }
 function reset(){
  Object.assign(dial,{active:false,elapsed:0,hits:0,errors:0,result:null,lastHit:-Infinity})
  prepare(.55)
 }
 function resolve(result){
  dial.result=result
  dial.active=dial.ready=false
  dial.locked=true
 }
 function fail(){
  if(++dial.errors===2)return resolve('caught')
  // The late input that followed a timeout belongs to the failed pull.
  // Re-arm only after the player has seen the next white cue.
  prepare(.65,true)
 }
 function press(){
  if(!dial.active||dial.locked)return
  if(!dial.ready)return fail()
  dial.lastHit=dial.elapsed
  if(++dial.hits===approach.length)return resolve('escaped')
  prepare(.2)
 }
 function advance(seconds){
  if(dial.result)return seconds-dial.elapsed>=feedback?dial.result:null
  dial.active=true
  dial.elapsed=seconds
  if(seconds<start)return null
  dial.fill=Math.min(1,(seconds-start)/(retry?.85:approach[dial.hits]))
  dial.ready=dial.fill===1
  dial.locked=retry&&!dial.ready
  if(dial.ready){
   opened??=seconds
   dial.remaining=Math.max(0,1-(seconds-opened)/(retry?.54:windowLength[dial.hits]))
   if(!dial.remaining)fail()
  }
  return null
 }
 reset()
 return dial
}

export function displayDial(overlay,dial,playCue){
 const face=overlay.querySelector('#breakDial'),arc=face.querySelector('.dialArc'),cap=face.querySelector('kbd')
 const count=overlay.querySelector('#dialCount'),hint=overlay.querySelector('#dialHint')
 const danger=overlay.querySelector('.dialDanger'),pulse=face.querySelector('.dialPulse')
 const guide=face.querySelector('.dialGuide'),timer=guide.querySelector('circle')
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 // Split a semicircle into equal lengths, one per successful pull. The
 // unfinished stroke previews the next timing window on the simulation clock.
 const step=180/approach.length
 const end=(step-2.2)*Math.PI/180
 const path='M60 6 A54 54 0 0 1 '+(60+54*Math.sin(end))+' '+(60-54*Math.cos(end))
 arc.innerHTML=approach.map((_,i)=>
  '<g transform="rotate('+(i*step+1.1)+' 60 60)">'+
  '<path class="dialTrack" d="'+path+'"/>'+
  '<path class="dialFill" pathLength="1" d="'+path+'"/></g>').join('')
 const slots=Array.from(arc.querySelectorAll('.dialFill'))
 let hits=0,errors=0,previous='',impact='',until=0,edgeFlash
 // Keep the button's hit area fixed. Only the keycap and metal arc recoil.
 function strike(missed,last){
  for(const el of [cap,arc,pulse])for(const a of el.getAnimations())a.cancel()
  if(reduced.matches)return
  const duration=missed?310:185
  const offsets=missed?[-8,10,-9,7,-5,3,-2,1,0]:[0,-5,6,-4,2,-1,0]
  cap.animate(offsets.map((x,n)=>({
   transform:`translate(${x}px,${n===0?3:-Math.abs(x)*.35}px) rotate(${x*.8}deg) scale(${[.78,.96,1.13,1.04][n]??1})`
  })),{duration})
  arc.animate(offsets.map(x=>({transform:`translateX(${-x*.4}px) rotate(${-x*.65}deg)`})),{duration})
  pulse.animate({opacity:[1,.85,0],transform:['scale(.8)',last?'scale(2.1)':'scale(1.68)']},
   {duration:last?350:duration+55,easing:'ease-out'})
 }
 return ()=>{
  const {hits:i,ready,fill,remaining,locked}=dial
  if(i<slots.length)slots[i].style.strokeDashoffset=String(1-fill)
  // The sight closes onto E, then drains over the available reaction time.
  guide.style.transform=reduced.matches?'none':'scale('+(1+.85*(1-fill))+')'
  guide.style.opacity=dial.result||!fill?0:ready?1:.22+.55*fill
  timer.style.strokeDashoffset=String(1-remaining)
  const reset=i<hits||dial.errors<errors
  const missed=dial.errors>errors,hit=i>hits
  if(reset||ready||dial.elapsed>=until)impact=''
  if(missed||hit){
   impact=missed?'miss':'hit'
   until=dial.elapsed+(missed?feedback:.14)
  }
  const prompt=t(dial.result==='caught'?'Caught!':dial.result==='escaped'?'Free!':dial.errors?'Last chance':'Press when the circle lights up')
  const key=[ready,locked,i,dial.errors,prompt,impact].join('/')
  if(key===previous)return
  previous=key
  if(reset){
   for(const a of face.getAnimations({subtree:true}))a.cancel()
   edgeFlash?.cancel()
  }
  if(hit||missed)strike(missed,!!dial.result)
  if(hit){
   const last=dial.result==='escaped'
   if(last)arc.animate({opacity:[1,1,0]},{duration:340,fill:'forwards'})
   playCue(last?'free':'hit',i)
  }
  if(missed){
   edgeFlash?.cancel()
   const lost=dial.result==='caught'
   edgeFlash=danger.animate({opacity:reduced.matches?[.42,0]:[0,lost?1:.85,.42,.58,0]},
    {duration:lost?1600:960,easing:'ease-out'})
   playCue('danger',dial.errors)
  }
  hits=dial.hits
  errors=dial.errors
  for(const [index,segment] of slots.entries()){
   if(index!==i)segment.style.removeProperty('stroke-dashoffset')
   segment.classList.toggle('done',index<i)
   segment.classList.toggle('next',index===i)
  }
  face.dataset.ready=ready
  face.dataset.started=i>0
  face.dataset.locked=locked
  face.dataset.hits=i
  face.dataset.errors=dial.errors
  face.dataset.impact=impact
  face.dataset.result=dial.result||''
  count.textContent=dial.hits+' / '+approach.length
  hint.textContent=prompt
 }
}
