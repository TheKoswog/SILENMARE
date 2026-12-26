import {decimal,t} from '../i18n/i18n.js'

export function showLoss(dialog,sound=()=>{}){
 const button=dialog.querySelector('#restartVoyage'),time=button.querySelector('b')
 const duration=3000
 let owner=null,started,frame,done=false
 function draw(fraction){
  button.style.setProperty('--fill',fraction)
  const seconds=decimal((Math.ceil((1-fraction)*30)/10).toFixed(1))
  time.textContent=t('{0} s',fraction?seconds:3)
 }
 function cancel(){
  if(owner===null||done)return
  cancelAnimationFrame(frame)
  sound('cancel')
  owner=null
  button.classList.remove('holding')
  draw(0)
 }
 function tick(){
  if(document.hidden)return cancel()
  const fraction=Math.min(1,(performance.now()-started)/duration)
  draw(fraction)
  if(fraction<1)frame=requestAnimationFrame(tick)
  else{
   done=true
   button.classList.replace('holding','reconnecting')
   button.setAttribute('aria-disabled','true')
   time.textContent=''
   button.querySelector('#restartLabel').textContent=t('Reconnecting…')
   // Keep the radio transition visible even with audio muted.
   setTimeout(()=>location.reload(),Math.max(1200,sound('done')||0))
  }
 }
 function hold(id){
  if(owner!==null||done)return
  owner=id
  started=performance.now()
  sound('hold',duration/1000)
  button.classList.add('holding')
  tick()
 }
 button.onpointerdown=e=>{
  if(e.button!==0||owner!==null)return
  button.focus()
  button.setPointerCapture(e.pointerId)
  hold(e.pointerId)
 }
 button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>{
  if(owner===e.pointerId)cancel()
 }
 button.oncontextmenu=e=>e.preventDefault()
 button.onblur=cancel
 window.addEventListener('blur',cancel)
 document.addEventListener('visibilitychange',cancel)
 window.addEventListener('keydown',e=>{
  e.stopImmediatePropagation()
  if(!['Space','Enter','NumpadEnter'].includes(e.code)||e.altKey||e.ctrlKey||e.metaKey)return
  e.preventDefault()
  if(!e.repeat&&document.activeElement===button)hold(e.code)
 },true)
 window.addEventListener('keyup',e=>{
  e.stopImmediatePropagation()
  if(owner===e.code)cancel()
 },true)
 dialog.oncancel=e=>{e.preventDefault();cancel()}
 draw(0)
 dialog.showModal()
}
