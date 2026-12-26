import {t} from '../i18n/i18n.js'

const cells=20,white=[3,7,12,18,19]
const leadIn=.55,sweep=6.45,feedback=.38
const speedPenalty=1.25
const positionAt=u=>cells*u*(.52+.48*u)
const timeAt=p=>(Math.sqrt(.52**2+1.92*p/cells)-.52)/.96

// Judge the last displayed cell, not the next simulation frame. A press
// cannot carry into a second cell, including the two adjacent final targets.
export function escapeDial(){
 const dial={reset,advance,press,get progress(){return dial.hits/white.length}}
 let origin
 function reset(){
  origin=leadIn
  Object.assign(dial,{active:false,elapsed:0,position:0,cell:0,hits:0,errors:0,result:null})
 }
 function resolve(result){
  dial.result=result
  dial.active=false
 }
 function fail(skipped){
  if(++dial.errors===2)return resolve('caught')
  // Keep every hit. A red press accelerates in place. If a white window
  // has already closed, back up just enough to take that target again.
  if(skipped){
   dial.position=white[dial.hits]-2.5
   dial.cell=Math.floor(dial.position)
  }
  origin=dial.elapsed-timeAt(dial.position)*sweep/speedPenalty
 }
 function press(){
  if(!dial.active||dial.elapsed<leadIn)return
  if(dial.cell===white[dial.hits-1])return
  if(dial.cell!==white[dial.hits])return fail(false)
  if(++dial.hits===white.length)resolve('escaped')
 }
 function advance(seconds){
  if(dial.result)return seconds-dial.elapsed>=feedback?dial.result:null
  dial.active=true
  dial.elapsed=seconds
  const u=Math.min(1,Math.max(0,(seconds-origin)*(dial.errors?speedPenalty:1)/sweep))
  dial.position=positionAt(u)
  dial.cell=Math.min(cells-1,Math.floor(dial.position))
  if(dial.position>=white[dial.hits]+1)fail(true)
  return null
 }
 reset()
 return dial
}

export function displayDial(overlay,dial,playCue){
 const face=overlay.querySelector('#breakDial'),track=overlay.querySelector('.dialCells')
 const count=overlay.querySelector('#dialCount'),hint=overlay.querySelector('#dialHint')
 const danger=overlay.querySelector('.dialDanger'),pulse=face.querySelector('.dialPulse')
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const segments=Array.from({length:cells},(_,i)=>{
  const target=white.includes(i)
  return '<i class="'+(target?'white':'red')+'" style="--angle:'+((i+.5)*360/cells)+'deg"></i>'
 })
 track.innerHTML=segments.join('')
 const slots=Array.from(track.children)
 let hits=0,errors=0,previous='',ringFlash,edgeFlash
 return ()=>{
  face.style.setProperty('--angle',dial.position*360/cells+'deg')
  const key=[dial.cell,dial.hits,dial.errors,t('Press on white')].join('/')
  if(key===previous)return
  previous=key
  if(dial.hits>hits){
   const last=dial.result==='escaped'
   ringFlash?.cancel()
   ringFlash=pulse.animate({opacity:[1,0],transform:reduced.matches?'none':['scale(.86)','scale(1.16)']},
    {duration:last?480:290,easing:'ease-out'})
   playCue(last?'free':'hit')
  }
  if(dial.errors>errors){
   edgeFlash?.cancel()
   const lost=dial.result==='caught'
   edgeFlash=danger.animate({opacity:reduced.matches?[.42,0]:[0,lost?1:.85,.42,.58,0]},
    {duration:lost?1600:960,easing:'ease-out'})
   playCue('danger')
  }
  hits=dial.hits
  errors=dial.errors
  for(const [i,cell] of slots.entries()){
   const index=white.indexOf(i)
   cell.classList.toggle('hit',index>=0&&index<dial.hits)
   cell.classList.toggle('current',i===dial.cell)
  }
  face.dataset.cell=dial.cell
  face.dataset.errors=dial.errors
  face.dataset.result=dial.result||''
  count.textContent=dial.hits+' / '+white.length
  hint.textContent=t(dial.result==='caught'?'Missed':dial.result==='escaped'?'Free!':'Press on white')
 }
}
