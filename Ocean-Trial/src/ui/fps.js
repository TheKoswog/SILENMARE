import {onLanguageChange,t,decimal} from '../i18n/i18n.js'
// Use the actual interval between animation callbacks, before simulation time
// is capped or paused. Do not count time spent in a background tab.
export function frameMeter(display,toggle){
 const rate=display.querySelector('b'),timing=display.querySelector('span')
 const trace=display.querySelector('path'),history=[]
 let start,last,frames,peak
 function reset(){
  start=last=null;frames=peak=0;history.length=0
  rate.textContent='–';timing.textContent='';trace.setAttribute('d','')
  display.classList.remove('slow')
 }
 const label=()=>{toggle.querySelector('b').textContent=t(display.hidden?'Off':'On')}
 onLanguageChange(label)
 function show(on){
  display.hidden=!on
  toggle.setAttribute('aria-pressed',String(on))
  label()
  reset()
 }
 let enabled=true
 try{enabled=localStorage.getItem('atlantic.silenmare.fps')!=='off'}catch{}
 show(enabled)
 toggle.onclick=()=>{
  show(display.hidden)
  try{localStorage.setItem('atlantic.silenmare.fps',display.hidden?'off':'on')}catch{}
 }
 document.addEventListener('visibilitychange',reset)
 return now=>{
  if(display.hidden||document.hidden)return
  if(last===null){start=last=now;return}
  if(now<=last)return
  peak=Math.max(peak,now-last)
  last=now;frames++
  if(now-start<500)return
  const average=(now-start)/frames
  rate.textContent=Math.round(1000/average)
  timing.textContent=decimal(average.toFixed(1))+' ms'
  display.classList.toggle('slow',peak>Math.max(25,average*2)||average>33.4)
  history.push(Math.max(1,13-Math.min(12,peak*.3)))
  if(history.length>24)history.shift()
  trace.setAttribute('d','M'+history.map((v,i)=>((24-history.length+i)*2)+' '+v.toFixed(1)).join('L'))
  start=now;frames=peak=0
 }
}
