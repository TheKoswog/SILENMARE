import {t,onLanguageChange} from '../i18n/i18n.js'
import {lootTest,voyageSession} from './voyage.js'
import message from '../../assets/audio/oswo-briefing.ogg'
import assignment from '../../assets/audio/oswo-assignment.ogg'
import tenthCall from '../../assets/audio/oswo-ten.ogg'
import tenthReply from '../../assets/audio/captain-ten.ogg'

// Seconds in the edited take, before the relay and rate change in render-briefing.py.
const lines=[
 [0,'Captain…'],
 [1.38,'Six of our ships went silent in sector B-650.'],
 [5.65,'The Drowned Choir.'],
 [7.64,'That cargo is very precious to us, Captain.'],
 [11.12,'If a single crate goes missing,'],
 [13.2,'there will be consequences.'],
 [15.7,'']
]

const tenthLines=[
 [1.06,'Well done, Captain.'],
 [3.29,'Even a little man like you can accomplish something.'],
 [6.9,'']
]

export function presidentMessage(enableAudio,recovery){
 const $=id=>document.getElementById(id)
 const invite=$('briefingInvite'),toggle=$('briefingListen'),caption=$('briefingCaption')
 const subtitle=$('briefingLine'),signal=invite.querySelector('.vossMeter')
 const bar=invite.querySelector('.dispatchTrack i'),bars=invite.querySelectorAll('.vossMeter i')
 const player=document.createElement('audio'),reply=$('assignmentAudio')
 const task=$('oswoTask'),captain=$('captainLine')
 const response=captain.querySelector('span')
 const sources=new Map()
 function source(clip){
  if(!sources.has(clip))sources.set(clip,URL.createObjectURL(new Blob([clip],{type:'audio/ogg'})))
  return sources.get(clip)
 }
 player.preload='none'
 invite.append(player)
 const key='oswo.briefing.v3'
 let replayAssignment=false
 let seen=false,requested=false,answering=false,blocked=false,tenth=false,previous,duck,meter,levels
 try{seen=voyageSession().getItem(key)==='1'}catch{}
 invite.hidden=lootTest||seen||recovery.tenPending

 function connect(context,radio,background,crew){
  duck=background.gain
  meter=context.createAnalyser()
  meter.fftSize=512
  meter.minDecibels=-76
  meter.maxDecibels=-12
  meter.smoothingTimeConstant=.65
  levels=new Uint8Array(meter.frequencyBinCount)
  const level=context.createGain(),pan=context.createStereoPanner()
  pan.pan.value=-.14
  level.gain.value=1.65
  context.createMediaElementSource(player).connect(meter).connect(level).connect(pan).connect(radio)
  context.createMediaElementSource(reply).connect(crew)
 }
 function controls(){
  toggle.title=t(!player.src||player.ended?'Listen':requested?'Pause':'Resume')
  toggle.setAttribute('aria-label',toggle.title+' · Severin Voss')
  toggle.querySelector('path').setAttribute('d',requested?'M3 2h3v12H3zM10 2h3v12h-3z':'M4 2v12L14 8Z')
 }
 function draw(){
  const at=(player.currentTime-.56)*.945
  const line=(tenth?tenthLines:lines).findLast(([start])=>at>=start)?.[1]||''
  if(line!==previous){
   previous=line
   caption.textContent=t(line)
   subtitle.hidden=!line||blocked||invite.hidden
  }
  bar.style.transform='scaleX('+(player.duration?player.currentTime/player.duration:0)+')'
  meter.getByteFrequencyData(levels)
  bars.forEach((el,i)=>el.style.transform='scaleY('+(.12+.88*levels[1<<i]/255)+')')
 }
 // The paper and the captain share one clock, including across pauses
 // and interruptions by a higher priority transmission.
 function drawReply(){
  const at=reply.currentTime
  if(tenth){
   captain.hidden=blocked||at<1.32
   return
  }
  if(at<.94){
   const u=at/.94
   task.style.setProperty('--unroll',(100*(1-(1-u)**2))+'%')
  }
  task.classList.toggle('unfolding',at<.94)
  captain.hidden=blocked||at<.9
 }
 function endReply(){
  answering=false
  reply.pause()
  captain.hidden=true
  task.classList.remove('unfolding')
  task.style.removeProperty('--unroll')
  if(tenth){
   recovery.finishTen()
   tenth=false
   invite.classList.remove('checkIn')
  }
 }
 function sync(){
  const playing=(requested||answering)&&!blocked
  signal.hidden=!requested||blocked
  if(!requested||blocked)subtitle.hidden=true
  controls()
  duck?.setTargetAtTime(playing ? .42 : 1,meter.context.currentTime,playing ? .12 : .28)
  if(!playing){
   player.pause()
   reply.pause()
   captain.hidden=true
   return
  }
  if(answering){
   reply.play().catch(error=>{
    if(error.name==='AbortError'||!answering)return
    endReply()
    sync()
   })
   return
  }
  player.play().catch(error=>{
   if(error.name==='AbortError'||!requested||blocked)return
   requested=false
   sync()
   previous='Press play to listen.'
   subtitle.hidden=false
   caption.textContent=t(previous)
  })
 }
 function play(restart,automatic=false){
  if(!automatic)enableAudio()
  invite.hidden=false
  const url=source(tenth?tenthCall:message)
  if(player.src!==url)player.src=url
  if(restart)player.currentTime=0
  previous=null
  requested=true
  draw()
  sync()
 }
 function startCall(checkIn,{automatic=false,advance=false}={}){
  if(answering)endReply()
  if(checkIn&&!automatic)recovery.resetTen(advance)
  tenth=checkIn
  invite.classList.toggle('checkIn',tenth)
  play(true,automatic)
 }
 function dismiss(){
  requested=false
  sync()
  invite.hidden=true
  subtitle.hidden=true
  try{voyageSession().setItem(key,'1')}catch{}
 }
 function resetAssignment(){
  if(lootTest||task.hidden)return
  enableAudio({fromReset:true})
  replayAssignment=true
 }
 function update(busy){
  if(blocked!==busy){
   blocked=busy
   if(!blocked&&requested)previous=null
   if(requested||answering)sync()
  }
  // A reset during the tenth call must wait for both speakers to finish.
  if(replayAssignment&&!blocked&&!tenth&&invite.hidden)startReply()
  // Both the tenth winch cycle and a settings replay survive interruptions.
  if(recovery.tenPending&&!tenth&&!blocked&&!answering&&!requested&&invite.hidden&&meter?.context.state==='running'){
   startCall(true,{automatic:true})
  }
  if(requested&&!blocked)draw()
  if(answering&&!blocked)drawReply()
 }
 toggle.onclick=e=>{
  if(e.detail)toggle.blur()
  if(requested){requested=false;sync()}
  else play(false)
 }
 $('briefingCall').onclick=()=>startCall(false)
 $('resetTen').onclick=()=>startCall(true)
 $('adminTen').onclick=()=>startCall(true,{advance:true})
 $('briefingDismiss').onclick=()=>{
  if(!tenth)return dismiss()
  // Even when cut short by the player, let the radio close before
  // the captain speaks into the silence on the bridge.
  invite.hidden=true
  subtitle.hidden=true
  player.currentTime=Math.max(8,player.currentTime)
  requested=true
  sync()
 }
 function replyText(){
  response.textContent=t(tenth?'Son of a bitch.':"I'm sick of this company's threats.")
 }
 function startReply(){
  if(!tenth)replayAssignment=false
  answering=true
  const url=source(tenth?tenthReply:assignment)
  if(reply.src!==url)reply.src=url
  reply.currentTime=0
  replyText()
  drawReply()
  sync()
 }
 player.onended=()=>{
  dismiss()
  if(tenth||recovery.beginAssignment())startReply()
 }
 reply.onended=()=>{endReply();sync()}
 document.addEventListener('visibilitychange',()=>{if(document.hidden)update(true)})
 onLanguageChange(()=>{
  controls()
  if(answering)replyText()
  if(previous)caption.textContent=t(previous)
 })
 controls()
 return {connect,update,resetAssignment,get playing(){return (requested||answering)&&!blocked}}
}
