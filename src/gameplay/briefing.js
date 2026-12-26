import {t,onLanguageChange} from '../i18n/i18n.js'
import {lootTest,voyageSession} from './voyage.js'
import message from '../../assets/audio/oswo-briefing.ogg'
import assignment from '../../assets/audio/oswo-assignment.ogg'
import tenthCall from '../../assets/audio/oswo-ten.ogg'
import tenthReply from '../../assets/audio/captain-ten.ogg'
import dismissalCall from '../../assets/audio/oswo-sagroot.ogg'
import retort from '../../assets/audio/captain-retort.ogg'

const retortLines=[
 [.16,'Sagroot?'],
 [1.7,'What the hell is Sagroot?'],
 [3.75,''],
 [4.62,'You know what?'],
 [5.6,"I'm glad they fired me from that damn company."],
 [8.37,'']
]

const dismissalLines=[
 [.16,'Captain…'],
 [1.2,'Ten minutes. Not a single container.'],
 [4.42,"You're fired."],
 [5.62,"This company has no use for you anymore."],
 [7.98,''],
 [8.8,"Quick! Send Sagroot to the ship's signal!"],
 [11.34,'Now!'],
 [12.1,'']
]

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
 const incoming=document.createElement('small')
 incoming.className='vossIncoming'
 incoming.hidden=true
 toggle.querySelector('.speaker').append(incoming)
 let dispatch=false,answered=false,ordered=false,ringIn=0,radioBus
 const callAfter=10*60,watchKey='silenmare.containerWatch.v1'
 const watch=$('containerWatch'),digits=$('watchTime')
 let remaining=callAfter,shownSeconds,renewal
 let attackIn=null
 const task=$('oswoTask'),captain=$('captainLine')
 if(!lootTest&&!task.hidden){
  try{
   const saved=Number(voyageSession().getItem(watchKey)??callAfter)
   if(saved>=0&&saved<=callAfter)remaining=saved
  }catch{}
 }
 function saveWatch(){
  if(!watch.hidden)try{voyageSession().setItem(watchKey,String(remaining))}catch{}
 }
 window.addEventListener('pagehide',saveWatch)
 function drawWatch(){
  const seconds=Math.ceil(remaining)
  if(seconds===shownSeconds)return
  shownSeconds=seconds
  digits.textContent=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0')
  watch.style.setProperty('--time-left',seconds/callAfter)
  watch.classList.toggle('urgent',seconds<=60)
 }
 function renewWatch(){
  if(lootTest||task.hidden||dispatch||ordered)return
  remaining=callAfter
  drawWatch()
  saveWatch()
  clearTimeout(renewal)
  watch.classList.remove('renewed')
  void watch.offsetWidth
  watch.classList.add('renewed')
  renewal=setTimeout(()=>watch.classList.remove('renewed'),1850)
 }
 const response=captain.querySelector('span')
 const sources=new Map()
 function source(clip){
  if(!sources.has(clip))sources.set(clip,URL.createObjectURL(new Blob([clip],{type:'audio/ogg'})))
  return sources.get(clip)
 }
 player.preload='none'
 invite.append(player)
 const key='oswo.briefing.v3'
 let seen=false,requested=false,answering=false,blocked=false,tenth=false,previous,duck,meter,levels
 try{seen=voyageSession().getItem(key)==='1'}catch{}
 invite.hidden=lootTest||seen||recovery.tenPending

 function connect(context,radio,background,crew){
  radioBus=radio
  duck=background.gain
  meter=context.createAnalyser()
  meter.fftSize=512
  meter.minDecibels=-76
  meter.maxDecibels=-12
  meter.smoothingTimeConstant=.65
  levels=new Uint8Array(meter.frequencyBinCount)
  const level=context.createGain(),pan=context.createStereoPanner()
  pan.pan.value=-.14
  level.gain.value=1.4
  context.createMediaElementSource(player).connect(meter).connect(level).connect(pan).connect(radio)
  context.createMediaElementSource(reply).connect(crew)
 }
 function controls(){
  toggle.title=t(dispatch&&!answered?'Answer call':!player.src||player.ended?'Listen':requested?'Pause':'Resume')
  incoming.textContent=t(answered?'Direct line · OSWO':'Incoming call · Answer')
  toggle.setAttribute('aria-label',toggle.title+' · Severin Voss')
  toggle.querySelector('path').setAttribute('d',requested?'M3 2h3v12H3zM10 2h3v12h-3z':'M4 2v12L14 8Z')
 }
 function draw(){
  const at=(player.currentTime-.56)*.945
  const line=(dispatch?dismissalLines:tenth?tenthLines:lines).findLast(([start])=>at>=start)?.[1]||''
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
  if(ordered){
   const line=retortLines.findLast(([start])=>at>=start)?.[1]||''
   if(response.textContent!==t(line))response.textContent=t(line)
   captain.hidden=blocked||!line
   return
  }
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
  const url=source(dispatch?dismissalCall:tenth?tenthCall:message)
  if(player.src!==url)player.src=url
  if(restart)player.currentTime=0
  previous=null
  requested=true
  draw()
  sync()
 }
 function dismiss(){
  requested=false
  sync()
  invite.hidden=true
  subtitle.hidden=true
  try{voyageSession().setItem(key,'1')}catch{}
 }
 function ring(){
  const ctx=radioBus?.context
  if(ctx?.state!=='running')return
  for(const [delay,hz] of [[0,780],[.18,1040],[.46,780],[.64,1040]]){
   const tone=ctx.createOscillator(),amp=ctx.createGain(),at=ctx.currentTime+delay
   tone.frequency.value=hz
   amp.gain.setValueAtTime(0,at)
   amp.gain.linearRampToValueAtTime(.07,at+.012)
   amp.gain.exponentialRampToValueAtTime(.0001,at+.17)
   tone.connect(amp).connect(radioBus)
   tone.start(at);tone.stop(at+.18)
  }
 }
 function update(busy,elapsed=0){
  // The assignment opens only after the briefing, or when restoring an active voyage.
  const counting=!lootTest&&!task.hidden&&!dispatch&&!ordered
  if(watch.hidden===counting)watch.hidden=!counting
  if(counting){
   remaining=Math.max(0,remaining-elapsed)
   drawWatch()
  }
  if(blocked!==busy){
   blocked=busy
   if(!blocked&&requested)previous=null
   if(requested||answering)sync()
  }
  if(counting&&remaining===0&&!blocked&&!tenth&&!answering&&!requested){
   saveWatch()
   watch.hidden=true
   dispatch=true
   invite.hidden=incoming.hidden=false
   invite.classList.add('checkIn','incoming')
   bar.style.transform='scaleX(0)'
   ringIn=0
   controls()
  }
  if(dispatch&&!answered&&!blocked){
   ringIn-=elapsed
   if(ringIn<=0){ring();ringIn=7}
  }
  if(recovery.tenPending&&!tenth&&!blocked&&!answering&&!requested&&invite.hidden&&meter?.context.state==='running'){
   tenth=true
   invite.classList.add('checkIn')
   play(true,true)
  }
  if(requested&&!blocked)draw()
  if(answering&&!blocked)drawReply()
 }
 toggle.onclick=e=>{
  if(e.detail)toggle.blur()
  if(dispatch&&!answered){
   if(blocked)return
   answered=true
   invite.classList.remove('incoming')
   return play(true)
  }
  if(requested){requested=false;sync()}
  else play(false)
 }
 $('briefingDismiss').onclick=()=>{
  if(dispatch)return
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
  if(ordered)return drawReply()
  response.textContent=t(tenth?'Son of a bitch.':"I'm sick of this company's threats.")
 }
 function startReply(){
  answering=true
  const url=source(ordered?retort:tenth?tenthReply:assignment)
  if(reply.src!==url)reply.src=url
  reply.currentTime=0
  replyText()
  drawReply()
  sync()
 }
 player.onended=()=>{
  if(dispatch){
   requested=dispatch=answered=false
   ordered=true
   attackIn=null
   incoming.hidden=invite.hidden=true
   invite.classList.remove('checkIn')
   startReply()
   return
  }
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
 return {connect,update,get playing(){return (requested||answering)&&!blocked},
  container:renewWatch,
  get incoming(){return dispatch},
  get ordered(){return ordered},
  attackDue(elapsed){
   if(!ordered)return false
   // The first frame straddles the end of the call. Count only full gameplay intervals.
   attackIn=attackIn===null?10:attackIn-elapsed
   return attackIn<=0
  },
  beginAttack(){
   if(answering){endReply();sync()}
   ordered=false
  }
 }
}
