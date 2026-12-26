import {onLanguageChange,t,decimal} from '../i18n/i18n.js'
import {voyageLocal} from './voyage.js'
import beacon from '../../assets/audio/beacon.ogg'
import abyss from '../../assets/audio/abyss-call.ogg'
import shutdown from '../../assets/audio/abyss.ogg'
import recording from '../../assets/audio/karayel.ogg'
import staticAudio from '../../assets/audio/vhf-static.ogg'
import distress from '../../assets/audio/vhf13-radio.ogg'
import strength from '../../assets/data/radio-signal.json'

// The silences and partial words match the recorded transmission.
const phrases=[
 [0,.74,'Static…'],[.74,2.23,'Mayday! Mayday!'],
 [2.36,4.1,'This is the trawler Karayel.'],[4.35,5.8,'Something hit us from below!'],
 [5.8,7.61,'It pulled Tom over the rail!'],[8,9.24,'Oh my God…'],
 [9.73,10.94,'It’s on the deck.'],[10.94,11.55,'[Metal clang]'],
 [11.55,12.79,'Don’t open that door!'],[12.79,13.68,'Don’t open the…'],
 [13.68,15.1,'Signal lost']
]
const danger={id:'undertow',from:19*60,until:19*60+1,channel:'VHF 13 · DANGER',name:'Danger signal',
 audio:distress,range:.144,angle:0,duration:8,
 phrases:[[0,.64,'[Static]'],[.64,3.56,'[Low rumble]'],[3.56,4.05,'[Static]'],[4.05,7.4,'[Low rumble]'],[7.4,8,'Signal lost']],
 signal:[[0,.1],[.5,.8],[1.3,.21],[2.76,.92],[3.58,.23],[4,.84],[5.1,.35],[6.84,1],[7.7,.01]]}
const stations=[
 danger,
 {id:'karayel',from:21*60+30,until:21*60+31,channel:'VHF · CHANNEL 16',name:'Karayel',audio:recording,range:.16,angle:22,
  phrases,signal:strength,duration:15},
 {id:'sos',from:22*60+30,until:22*60+31,channel:'MORSE · SOS',name:'Morse SOS',audio:beacon,range:.26,angle:-35,duration:8,
  phrases:[[0,.6,'Static…'],[.6,3.9,'· · ·  — — —  · · ·'],[4.18,7.55,'SOS · Distress call'],[7.55,8,'Signal lost']],
  signal:[[0,0],[.5,.67],[1,.8],[2,.4],[2.4,.9],[3.5,.6],[4,.12],[4.2,.6],[6,.91],[7.36,.61],[7.95,0]]},
 {id:'abyss',from:2,until:60,channel:'VHF · 00',name:'The Deep',audio:abyss,range:.098,angle:0,
  phrases:[[0,.34,'[Static]'],[.34,5.54,'[Low rumble]'],[5.54,6.25,'Signal lost']],
  signal:[[0,.1],[.42,.38],[1.3,1],[1.7,.07],[2.36,.86],[3.21,.52],[4.22,.93],[5.12,.15],[6.25,0]]}
]
const emergency={id:'shutdown',channel:'VHF · 00',audio:shutdown,
  phrases:[[0,.32,'[Static]'],[.32,1.43,'Shut the engine off!'],[1.43,1.7,'[Static]'],[1.7,3.2,'Shut the engine off!'],[3.2,3.69,'Signal lost']],
  signal:[[0,0],[.32,.31],[.45,.97],[.92,.63],[1.3,.72],[1.54,.04],[1.71,.88],[2.24,.65],[2.51,.97],[3.11,.5],[3.35,.09],[3.66,0]]}
const midnightStation=stations.find(station=>station.id==='abyss')
// Open the squelch in speech gaps. Leave the Morse marks and warnings clear.
const breaks={
 undertow:[[0,.59],[1.98,.12],[3.57,.45],[6.69,.17],[7.43,.51]],
 karayel:[[0,.61],[2.21,.15],[4.09,.22],[7.69,.26],[9.29,.34],[13.85,.53]],
 sos:[[0,.45],[3.93,.22],[7.56,.36]],
 abyss:[[0,.31],[1.53,.22],[5.61,.51]],
 shutdown:[[0,.24],[1.46,.17],[3.26,.29]]
}
const rad=Math.PI/180
function fix(station,x,d,yaw){
 const angle=station.angle*rad-yaw,range=station.range*1852
 return {station,x:x+range*Math.sin(angle),d:d+range*Math.cos(angle),read:false,arrived:false}
}
function bearing(call,x,d,yaw){
 const east=call.x-x,north=call.d-d,angle=Math.atan2(east,north)
 const relative=Math.atan2(Math.sin(angle+yaw),Math.cos(angle+yaw))
 return {distance:Math.hypot(east,north),course:(Math.round(angle/rad)+360)%360,turn:Math.round(relative/rad)}
}
const nm=m=>decimal((m/1852).toFixed(2))
const metric=m=>m<1000?Math.round(m)+' m':decimal((m/1000).toFixed(1))+' km'
function direction(turn){
 const angle=Math.abs(turn)
 if(angle<=5)return t('Dead ahead')
 if(angle>=170)return t('Dead astern')
 if(angle<76)return turn>0?t('Starboard bow'):t('Port bow')
 if(angle<=104)return turn>0?t('Starboard'):t('Port')
 return turn>0?t('Starboard quarter'):t('Port quarter')
}
export function receiver(enableAudio,now=()=>performance.now()){
 const $=id=>document.getElementById(id)
 const panel=$('radio'),caption=$('rxText'),arrival=$('rxArrival')
 const bars=document.querySelectorAll('#rxBars path'),wave=document.querySelector('#rxWave path')
 const queue=$('rxQueue'),pending=$('rxPending'),history=$('rxHistory')
 const issued=new Set()
 const logKey='silenmare.missions.v2'
 let journal={},restored=false
 try{
  const saved=JSON.parse(voyageLocal().getItem(logKey))
  if(saved&&typeof saved==='object'&&!Array.isArray(saved))journal=saved
 }catch{}
 function saveLog(){
  try{voyageLocal().setItem(logKey,JSON.stringify(journal))}catch{}
 }
 let lastMinute=null
 let manual=null,focus=null,minimized=false,windowStation=null
 const restore=$('rxRestore'),close=$('rxClose')
 function displayHistory(){
  const count=calls.filter(c=>c.read&&!c.arrived).length
  $('rxNav').hidden=!history.childElementCount||minimized
  restore.hidden=!count||!minimized
  text($('rxSavedCount'),String(count))
 }
 close.onclick=()=>{
  minimized=true
  displayHistory()
  restore.focus({preventScroll:true})
 }
 restore.onclick=()=>{
  minimized=false
  displayHistory()
  close.focus({preventScroll:true})
 }
 const unread=()=>calls.filter(c=>!c.read)
 function refresh(){
  const list=unread()
  if(!list.includes(focus))focus=list[0]||null
  panel.hidden=!calls.length
  queue.hidden=!list.length
  displayHistory()
  $('rxPager').hidden=list.length<2
  text($('rxHeading'),t(list.length>1?'NEW SIGNALS':'NEW SIGNAL'))
  queue.classList.toggle('danger',focus?.station===danger)
  text($('rxCount'),list.length?(list.indexOf(focus)+1)+' / '+list.length:'')
  for(const call of list){
   call.ui.row.hidden=call!==focus
   call.ui.choose.setAttribute('aria-pressed',String(call===focus))
  }
 }
 function move(step,repeat=false){
  const list=unread()
  if(list.length<2||document.body.classList.contains('clean'))return false
  if(repeat)return true
  cancel()
  manual=focus=list[(list.indexOf(focus)+step+list.length)%list.length]
  refresh()
  return true
 }
 $('rxPrev').onclick=()=>move(-1)
 $('rxNext').onclick=()=>move(1)
 function receive(station,x,d,yaw,restoreRead=false){
  if(issued.has(station.id)||journal[station.id]==='done')return
  issued.add(station.id)
  if(!restoreRead)manual=null
  const call=fix(station,x,d,yaw)
  const row=$('rxTemplate').content.firstElementChild.cloneNode(true)
  const find=selector=>row.querySelector(selector)
  const choose=find('.rxChoose'),replay=find('.rxReplay')
  call.ui={row,choose,replay,progress:find('.rxProgress'),
   playIcon:find('.rxAction path'),playText:find('.rxAction span'),
   pointer:find('.rxBearing svg'),course:find('.rxCourse'),range:find('.rxRange'),
   key:find('.rxHelm'),trend:find('.rxTrend'),
   bearing:find('.rxBearing'),details:find('.rxDetails')}
  const {bearing,details}=call.ui
  details.id='rxDetails-'+station.id
  bearing.setAttribute('aria-controls',details.id)
  bearing.onclick=()=>{
   const open=details.hidden
   for(const c of calls){
    const show=open&&call===c
    c.ui.details.hidden=!show
    c.ui.bearing.setAttribute('aria-expanded',String(show))
   }
  }
  const priority=station===midnightStation||station===danger
  row.classList.toggle('danger',station===danger)
  const bearingHint=bearing.title,detailsHint=details.lastElementChild.title
  call.ui.localize=()=>{
   choose.title=t('Hold to listen')
   choose.querySelector('.rxInstruction').textContent=t('Hold to play')
   bearing.title=t(bearingHint)
   details.lastElementChild.title=t(detailsHint)
   choose.querySelector('.rxTitle').textContent=t(station===midnightStation?'VHF 00 · THE DEEP':station.channel)
   replay.querySelector('.rxTitle').textContent=t(station.name)
   if(call.arrived)text(call.ui.playText,t('Complete'))
  }
  call.ui.localize()
  choose.onpointerdown=e=>{
   if(e.button!==0||!e.isPrimary||hold)return
   manual=focus=call;refresh()
   choose.setPointerCapture(e.pointerId)
   start(e.pointerId)
  }
  choose.onpointerup=e=>release(e.pointerId)
  choose.onlostpointercapture=choose.onpointercancel=e=>{if(hold?.id===e.pointerId)cancel()}
  choose.oncontextmenu=e=>e.preventDefault()
  choose.onclick=()=>{if(!call.read&&!hold){manual=focus=call;refresh()}}
  replay.onclick=()=>{
   if(call===selected&&source){stop(true);playing=false}
   else tune(call)
  }
  if(priority){
   calls.unshift(call)
   pending.prepend(row)
   if(!hold)focus=call
  }else{
   calls.push(call)
   pending.append(row)
  }
  if(restoreRead)logCall(call)
  else refresh()
  return true
 }
 let staticBuffer,bursts=[],lastBurst=-1
 // Rotate through distinct parts of a realisation, with small pitch and timing changes.
 function crackle(delay,duration,level){
  if(!staticBuffer)return
  const starts=[.72,1.76,2.31,3.15,3.62,4.34,5.04,5.78]
  lastBurst=(lastBurst+1+Math.floor(Math.random()*(starts.length-1)))%starts.length
  const clip=ac.createBufferSource(),gain=ac.createGain(),at=ac.currentTime+delay
  clip.buffer=staticBuffer
  clip.playbackRate.value=.88+Math.random()*.24
  const end=at+duration*(.8+.19*Math.random())
  gain.gain.setValueAtTime(0,at)
  gain.gain.linearRampToValueAtTime(level,at+.006)
  gain.gain.setValueAtTime(level,end-.026)
  gain.gain.linearRampToValueAtTime(0,end)
  clip.connect(gain).connect(output)
  clip.start(at,starts[lastBurst]+Math.random()*.04)
  clip.stop(end)
  bursts.push(clip)
  clip.onended=()=>{bursts=bursts.filter(b=>b!==clip)}
 }
 function silenceStatic(){
  for(const clip of bursts)clip.stop(ac.currentTime)
  bursts=[]
 }
 function chime(station){
  if(!ac||ac.state!=='running'||!ac.createOscillator||source)return
  crackle(0,.27,.8)
  const notes=station===danger?[677,430,310]:station.id==='sos'?[840,630]:[620,825]
  notes.forEach((hz,i)=>{
   const tone=ac.createOscillator(),gain=ac.createGain(),at=ac.currentTime+.124*i
   tone.frequency.value=hz
   gain.gain.setValueAtTime(0,at)
   gain.gain.linearRampToValueAtTime(.09,at+.008)
   gain.gain.exponentialRampToValueAtTime(.0001,at+.123)
   tone.connect(gain).connect(output)
   tone.start(at);tone.stop(at+.13)
  })
 }
 function complete(call){
  call.arrived=true
  journal[call.station.id]='done';saveLog()
  call.dismiss=2.4

  // Reaching the fix while tuning in must not cut off the warning.
  if(selected===call&&!(call.station===midnightStation&&playing&&ac&&!call.station.failed)){
   stop(false);selected=null;playing=false
   panel.classList.remove('receiving')
   $('rxPlayback').hidden=true
  }
  const ui=call.ui
  ui.details.hidden=true
  ui.bearing.hidden=true
  ui.replay.disabled=true
  ui.playIcon.setAttribute('d','M1 9l2-2 4 4 8-9 2 2-10 11Z')
  text(ui.playText,t('Complete'))
  ui.row.classList.add('rxDone')
  displayHistory()
  if(call.station===midnightStation||call.station===danger){
   arrivalTime=0;arrival.classList.remove('visible')
   return call.station===danger?{x:call.x,z:-call.d}:true
  }
  arrivalTime=7
  arrival.innerHTML='<small></small><span></span>'
  arrivalLabels()
  arrival.classList.add('visible')
  return false
 }
 let ac,bed,output,source,pan,balance=-.21,begin=0,offset=0
 let calls=[],selected=null,playing=false,arrivalTime=0
 function arrivalLabels(){
  arrival.firstElementChild.textContent=t('LOOKOUT')
  arrival.lastElementChild.textContent=t('There’s nothing here, Captain.')
 }
 onLanguageChange(()=>{
  for(const call of calls)call.ui.localize()
  if(arrival.firstElementChild)arrivalLabels()
  refresh()
 })
 function connect(context,master,radioOutput=master){
  ac=context
  bed=ac.createGain();bed.connect(master)
  output=ac.createGain();output.gain.value=1.26
  pan=ac.createStereoPanner();pan.pan.value=balance
  output.connect(pan).connect(radioOutput)
  ac.decodeAudioData(staticAudio.slice().buffer).then(b=>{staticBuffer=b})
   .catch(()=>console.warn('Radio static unavailable.'))
  for(const station of [...stations,emergency])ac.decodeAudioData(station.audio.slice().buffer).then(b=>{
   const data=b.getChannelData(0),stride=Math.round(b.sampleRate/60)
   const levels=new Float32Array(Math.ceil(data.length/stride))
   for(let i=0;i<data.length;i++)levels[Math.floor(i/stride)]+=data[i]*data[i]/stride
   for(let i=0;i<levels.length;i++)levels[i]=Math.min(1,Math.sqrt(levels[i])*4.2)
   station.levels=levels
   station.buffer=b
  }).catch(()=>{station.failed=true;console.warn('Radio recording unavailable.')})
  return bed
 }
 let strengthNow=0,sampleIndex=0
 function signal(value){
  strengthNow=value
  bars.forEach((bar,i)=>bar.style.opacity=value>i*.236+.055?'1':'.24')
 }
 function show(time,station){
  const {levels,signal:track,phrases}=station
  sampleIndex=Math.floor(time*60)
  const index=track.findIndex(k=>k[0]>time)
  if(index>0){
   const [t0,v0]=track[index-1],[t1,v1]=track[index]
   signal(v0+(v1-v0)*(time-t0)/(t1-t0))
  }
  else signal(track[index===0?0:track.length-1][1])
  const line=t(phrases.find(([a,b])=>time>=a&&time<b)?.[2]||'…')
  if(caption.textContent!==line)caption.textContent=line
  let path=''
  for(let i=0;i<52;i++){
   const level=levels[sampleIndex-51+i]||0
   const h=(.8+11*level).toFixed(1)
   path+='M'+(2+i*4)+' '+(13-h)+'v'+(2*h)
  }
  wave.setAttribute('d',path)
 }
 function stop(hold){
  silenceStatic()
  if(source){
   offset=hold?ac.currentTime-begin:0
   source.stop(ac.currentTime);source=null
   bed.gain.setTargetAtTime(1,ac.currentTime,.27)
  }
  if(!hold)offset=0
 }
 // A proximity warning takes over the same VHF channel without a second hold.
 function logCall(call){
  if(call.read)return
  call.read=true
  if(!call.arrived&&journal[call.station.id]!=='done'){journal[call.station.id]='read';saveLog()}
  const {row,choose,replay}=call.ui
  row.hidden=false
  choose.hidden=true;replay.hidden=false
  row.classList.add('rxSaved')
  history.append(row)
  refresh()
 }
 let alertTime=0
 function warn(call){
  cancel()
  logCall(call)
  call.warned=true
  call.approach=0
  alertTime=3.7
  stop(false)
  selected={station:emergency}
  playing=true
 }
 function tune(call){
  if(alertTime>0||!call||!enableAudio())return
  cancel()
  manual=call
  if(selected!==call){
   stop(false);selected=call
   logCall(call)
   wave.setAttribute('d','');caption.textContent='…'
  }
  playing=true
 }
 // Use elapsed time, independent of the rendering rate and game clock.
 const holdMs=1500
 let hold=null
 function cancel(){
  if(hold)hold.call.ui.progress.style.strokeDashoffset='100'
  hold=null
 }
 function start(id){
  if(alertTime>0||hold||queue.hidden||panel.hidden||document.body.classList.contains('clean'))return
  const call=focus
  if(!call||!enableAudio(true))return
  hold={call,id,start:now()}
 }
 function advanceHold(){
  if(!hold)return
  if(document.hidden||document.body.classList.contains('clean')||!calls.includes(hold.call)){
   cancel();return
  }
  const fraction=Math.min(1,(now()-hold.start)/holdMs)
  hold.call.ui.progress.style.strokeDashoffset=String(100*(1-fraction))
  if(fraction>=1){
   const call=hold.call
   cancel();tune(call)
  }
 }
 function release(id){
  if(hold?.id!==id)return
  advanceHold();cancel()
 }
 window.addEventListener('blur',cancel)
 document.addEventListener('visibilitychange',cancel)
 function transport(muted,paused){
  const s=selected.station
  if(playing&&!paused&&!muted&&s.buffer&&ac.state==='running'){
   if(!source){
    source=ac.createBufferSource()
    source.buffer=s.buffer;source.connect(output)
    begin=ac.currentTime-offset
    source.start(ac.currentTime,offset)
    for(const [at,length] of breaks[s.id]){
     if(at<offset||(at>0&&length<.35&&Math.random()<.26))continue
     crackle(at-offset,length,at===0?1.03:.74)
    }
    bed.gain.setTargetAtTime(.46,ac.currentTime,.105)
   }
   const time=ac.currentTime-begin
   if(time>=s.buffer.duration){stop(false);playing=false}
   else show(time,s)
  }else if(source)stop(true)
  panel.classList.toggle('receiving',!!source)
  if(s.failed)caption.textContent=t('Recording unavailable')
 }
 function text(el,value){
  if(el.textContent!==value)el.textContent=value
 }
 function updateRow(call,x,d,yaw,dt,paused,motion){
  const {distance,course,turn}=bearing(call,x,d,yaw)
  if(call.station===danger){
   if(call.read&&!paused&&!motion.busy&&!alertTime&&distance<=70)return complete(call)
  }else if(call.station===midnightStation&&!paused){
   if(motion.busy)return
   if(!call.warned&&distance<=50)warn(call)
   // Let a captain who stopped immediately still encounter the animal.
   if(call.warned){
    if(distance<=50)call.approach+=dt
    if(distance<=34||call.approach>=4.2)return complete(call)
   }
  }else if(!paused&&call.read&&distance<=34)return complete(call)
  const ui=call.ui
  ui.pointer.style.transform='rotate('+turn+'deg)'
  const nearby=distance<=34
  text(ui.range,metric(distance))
  const helm=turn>0?t('Right'):t('Left')
  if(call.read&&!nearby){
   const {v=0,driftSpeed=0,yawRate=0,coast=0,dropped=false,running=true}=motion
   // Bow-relative compass. Project actual ground velocity onto the line to the fix.
   const closing=v*Math.cos(turn*rad)+driftSpeed*Math.sin(turn*rad)
   // The pointer remains bow-relative. When backing, steer the stern to the fix.
   const reverse=v<-.25
   const correction=reverse?turn+(turn>0?-180:180):turn
   const right=reverse?correction<0:correction>0
   const remaining=Math.abs(correction)
   const release=Math.abs(coast)>.65*rad&&correction*coast>=0&&remaining<=Math.abs(coast)/rad+3
   const straight=remaining<=4
   const radius=yawRate>0?v/yawRate:0
   // A fix inside the turning circle can't be lined up at the current speed.
   const slow=remaining>15&&radius>20&&
    Math.hypot(distance*Math.sin(remaining*rad)-radius,distance*Math.cos(remaining*rad))<radius-8
   const blocked=dropped||Math.abs(v)<.25
   const guide=blocked?(dropped?t('Weigh anchor'):running?t('Go ahead'):t('Start engine')):
    release?t('Ease rudder'):straight?(reverse?t('Go astern'):t('Steady ahead')):(right?t('Right'):t('Left'))+' '+remaining+'°'
   text(ui.course,guide)
   text(ui.key,blocked?(dropped?'V':running?'W':'E'):release||straight?'':right?'D':'A')
   text(ui.trend,blocked?'':slow?t('Slow down'):closing>.2?t('Closing'):closing<-.2?t('Moving away'):'')
  }else{
   text(ui.course,nearby?t('Here'):direction(turn))
   text(ui.trend,'');text(ui.key,'')
  }
  text(ui.details.firstElementChild,nearby?t('Signal reached'):Math.abs(turn)<=5?t('Dead ahead'):helm+' '+Math.abs(turn)+'°')
  text(ui.details.lastElementChild,String(course).padStart(3,'0')+'° · '+nm(distance)+' NM')
  if(!call.read)return
  const active=call===selected&&source
  const label=t(active?'Pause':call===selected&&(playing||offset)?'Resume':'Replay')
  if(ui.playText.textContent!==label){
   text(ui.playText,label)
   ui.playIcon.setAttribute('d',active?'M4 3h3v12H4zM11 3h3v12h-3z':'M4 3l10 6-10 6Z')
  }
 }
 function update(dt,minute,muted,paused,x,d,yaw,motion={}){
  if((muted||paused||reserved)&&bursts.length)silenceStatic()
  if(arrivalTime>0){
   arrivalTime=Math.max(0,arrivalTime-dt)
   if(!arrivalTime)arrival.classList.remove('visible')
  }
  // Use the same time as the HUD, including frozen presets and fast-forward.
  const scheduled=stations.find(s=>minute>=s.from&&(minute<s.until||
   (lastMinute!==null&&lastMinute<s.from&&minute-lastMinute<=1.5)))
  if(!paused){
   // A reload begins a new voyage at the origin. Restore unfinished calls
   // as bearings from that spawn, without playing the new-signal alert.
   if(!restored){
    restored=true
    for(const station of stations)if(journal[station.id]==='read')receive(station,x,d,yaw,true)
   }
   lastMinute=minute
   if(scheduled!==windowStation){
    if(scheduled&&receive(scheduled,x,d,yaw)&&!muted&&!reserved&&scheduled!==midnightStation)chime(scheduled)
    windowStation=scheduled
   }
  }
  if(!paused&&alertTime>0){
   alertTime=Math.max(0,alertTime-dt)
   if(!alertTime&&selected?.station===emergency){
    stop(false);selected=null;playing=false;panel.classList.remove('receiving')
   }
  }
  if(paused||!calls.length)cancel()
  else advanceHold()
  if(selected){
   transport(muted,paused||reserved)
   text($('rxChannel'),t(selected.station.channel))
   if(selected.arrived&&(!playing||selected.station.failed))selected=null
  }
  $('rxPlayback').hidden=!source
  let crossing=false
  for(const call of calls){
   if(call.arrived){
    if(selected===call&&playing)continue
    call.dismiss-=dt
    if(call.dismiss<=0){
     call.ui.row.remove()
     calls=calls.filter(c=>c!==call)
     if(!history.childElementCount)minimized=false
     refresh()
    }
   }else{
    const event=updateRow(call,x,d,yaw,dt,paused,crossing?{...motion,busy:true}:motion)
    if(event)crossing=event
   }
  }
  return crossing
 }
 // The physical receiver and HUD share the same transport, mission journal,
 // recorded amplitude samples and interpolated signal track.
 function tuned(){
  if(playing&&selected)return selected
  if(manual&&!manual.arrived&&calls.includes(manual))return manual
  return focus||calls.find(c=>!c.arrived)
 }
 function dial(step){
  if(alertTime>0)return
  const list=calls.filter(c=>!c.arrived)
  if(list.length<2)return
  const index=list.indexOf(tuned())
  cancel();stop(false);playing=false;selected=null
  panel.classList.remove('receiving')
  manual=list[(index+step+list.length)%list.length]
  if(!manual.read){focus=manual;refresh()}
 }
 function listen(){
  const call=tuned()
  if(!call||alertTime>0)return
  if(selected===call&&playing){stop(true);playing=false;manual=call}
  else tune(call)
 }
 let intercepted=null,reserved=false
 return {connect,update,start,release,cancel,move,dial,listen,
  intercept(signal,occupied){
   if(occupied&&source){stop(true);$('rxPlayback').hidden=true;panel.classList.remove('receiving')}
   intercepted=signal
   reserved=occupied
  },
  position(value){
   if(Math.abs(value-balance)<.012)return
   balance=value
   if(pan)pan.pan.setTargetAtTime(value,ac.currentTime,.067)
  },
  get tuning(){
   if(intercepted)return {...intercepted,queued:unread().length}
   const call=tuned(),s=call?.station,id=s?.id
   const receiving=!!source&&call===selected
   return {channel:({abyss:'00',undertow:'13',karayel:'16',sos:'SOS',shutdown:'00'})[id]||'16',
    name:s?t(s.name||s.channel):'',receiving,queued:unread().length,
    pending:!!call&&!call.read&&!receiving,paused:call===selected&&offset>0&&!playing,
    line:receiving||s?.failed?caption.textContent:'',level:receiving?strengthNow:0,
    levels:receiving?s.levels:null,sampleIndex}
  },
  get fixes(){return calls.filter(call=>!call.arrived).map(({x,d,read})=>({x,d,read}))},
  get warning(){return alertTime>0}}
}
