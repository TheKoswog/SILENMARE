import * as T from 'three'
import {decimal,isTurkish} from '../i18n/i18n.js'

const smooth=T.MathUtils.smoothstep,lerp=T.MathUtils.lerp
const wakeHoldMs=1200


// Use the same rudder and damping as the player. Include the yaw still in
// the steering gear to avoid hunting, and reverse correction when backing.
export function headingHold(course,yaw,rate,coast){
 if(Math.abs(rate)<.003)return 0
 const delta=yaw-course-coast
 const error=Math.atan2(Math.sin(delta),Math.cos(delta))
 return T.MathUtils.clamp(error*.93/rate,-1,1)
}

export function watchRest(room,cue,reduced){
 const veil=document.createElement('div')
 veil.id='watchRest'
 veil.hidden=true
 const lids=document.createElement('canvas'),p=lids.getContext('2d')
 lids.width=640;lids.height=360;lids.hidden=true
 lids.setAttribute('aria-hidden','true')
 const info=document.createElement('div')
 info.className='restInfo'
 info.innerHTML=`
  <strong role="timer"></strong>
  <div class="restCourse"><b></b><em></em><em></em></div>
  <div class="restPrompt">
   <div class="wakeHold" aria-hidden="true">
    <svg viewBox="0 0 48 48" fill="none" stroke-width="2">
     <circle cx="24" cy="24" r="22" stroke="#38454b"/>
     <circle class="wakeArc" cx="24" cy="24" r="22" stroke="currentColor" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/>
    </svg>
    <kbd>F</kbd>
   </div>
   <span></span>
  </div>`
 const time=info.querySelector('strong'),status=info.querySelector('.restCourse'),key=info.querySelector('span')
 const [mode,bearing,knots]=status.children
 const hold=info.querySelector('.wakeHold'),arc=info.querySelector('.wakeArc')
 veil.append(lids,info)
 document.body.append(veil)
 const offset=new T.Vector3(),seated=new T.Vector3()
 const view=new T.Euler(0,0,0,'YXZ'),pose=new T.Quaternion(),from=new T.Quaternion()
 let age=0,phase='',course=0,speed=0,closed=0,exitTime=0,heldAt=null
 room.sleep=0
 room.restSound=null
 function sound(id,duration,elapsed=0){
  room.restSound=elapsed<duration?{id,duration,elapsed}:null
 }
 function holdWake(down){
  if(down){
   if(phase==='sit'||phase==='asleep')heldAt??=performance.now()
  }else if(heldAt!==null&&performance.now()-heldAt>=wakeHoldMs)wake()
  else cancelHold()
 }
 function cancelHold(){
  if(heldAt===null)return
  heldAt=null
  info.classList.remove('waking')
  arc.style.strokeDashoffset='1'
 }
 function reset(finishLine=false){
  cancelHold()
  info.classList.remove('visible')
  if(!finishLine)room.restSound=null
  phase='';age=0;eyelids(0)
  veil.hidden=true
  document.body.classList.remove('resting')
 }
 function start(autopilot){
  if(phase)return
  course=autopilot?.course??null
  speed=autopilot?.speed??0
  offset.set(0,0,0);from.identity();pose.identity()
  room.restSound=null
  phase='sit';age=0;veil.hidden=false
  document.body.classList.add('resting')
  cue('engage')
 }
 function wake(urgent=false){
  if(!phase)return
  cancelHold()
  info.classList.remove('visible')
  const dozed=phase==='asleep'||phase==='sit'&&age>=3.65
  if(urgent){
   reset()
   if(dozed)sound('startle',1)
   return
  }
  if(phase==='return')return
  room.restSound=null
  if(dozed)sound('rise',2.72)
  phase='return';age=0;exitTime=closed
  seated.copy(offset);from.copy(actual)
  cue('rise')
 }
 function eyelids(amount){
  closed=T.MathUtils.clamp(amount,0,1)
  room.sleep=smooth(closed,.25,1)
  // One feathered aperture. A complete closure is a flat opaque layer,
  // so no overlap seam, blur, or deck lighting can show through the lids.
  const moving=!reduced.matches&&closed>0&&closed<1
  lids.hidden=!moving
  veil.style.background=closed?'rgba(0,0,0,'+(moving?.41*closed*closed:closed)+')':''
  // On waking the eyes take a moment longer to focus than to open.
  const focus=phase==='return'&&!reduced.matches?exitTime*(1-smooth(age,.28,1.16)):0
  const blur=Math.max(moving?closed*closed*6:0,focus*4.6)
  veil.style.backdropFilter=blur?'blur('+blur.toFixed(2)+'px) brightness('+(1+.11*focus).toFixed(3)+')':''
  if(!moving)return
  const gap=1-closed,span=492-176*closed
  const mid=212+10*closed
  p.globalCompositeOperation='source-over'
  p.fillStyle='#000';p.fillRect(0,0,640,360)
  p.globalCompositeOperation='destination-out'
  p.beginPath()
  p.moveTo(320-span,mid+6)
  p.quadraticCurveTo(285,mid-714*gap,320+span,mid-6)
  p.quadraticCurveTo(353,mid+395*gap,320-span,mid+6)
  p.fill()
 }
 function advance(dt,clock,paused,elapsed=dt){
  // The wake line continues after the controls have returned to the player.
  const clip=room.restSound
  if(clip&&!paused){
   clip.elapsed+=clip.id==='sleep'?elapsed:dt
   if(clip.elapsed>=clip.duration)room.restSound=null
  }
  if(!phase)return
  if(paused)cancelHold()
  if(heldAt!==null){
   const progress=Math.min(1,(performance.now()-heldAt)/wakeHoldMs)
   info.classList.add('waking')
   arc.style.strokeDashoffset=String(1-progress)
   if(progress>=1){wake();return}
  }
  const prev=age;age+=phase==='asleep'?elapsed:dt
  const tr=isTurkish()
  if(phase==='sit'){
   if(prev<.22&&age>=.22)sound('drowse',2.4,age-.22)
   if(prev<.29&&age>=.29)cue('step')
   if(prev<.83&&age>=.83)cue('step')
   if(prev<1.48&&age>=1.48)cue('sit')
   // Step across the wheelhouse, turn, then settle against the backrest.
   const walk=smooth(age,.05,1.81),sit=smooth(age,1.29,2.24),turn=smooth(age,.55,2.06)
   const bob=reduced.matches?0:Math.sin(walk*Math.PI*4)*.016*Math.sin(walk*Math.PI)
   offset.set(1.73*walk-.12*Math.sin(Math.PI*walk),bob-.214*sit,
    .545*walk+.16*Math.sin(Math.PI*walk))
   pose.setFromEuler(view.set(lerp(-.42,-.097,turn)-.078*smooth(age,2.41,3.98),lerp(-1.86,.8,turn),-.046*sit))
   const blink=.87*smooth(age,2.16,2.42)-.69*smooth(age,2.44,2.84)
   const drift=.18+.82*smooth(age,2.86,4.02)
   eyelids(age<2.86?blink:drift)
   if(age>=4.03){phase='asleep';age=0;sound('sleep',Infinity)}
  }else if(phase==='return'){
   const move=smooth(age,.23,1.59)
   offset.copy(seated).multiplyScalar(1-move)
   pose.copy(from)
   const flutter=reduced.matches?0:.38*(smooth(age,.46,.56)-smooth(age,.58,.84))
   eyelids(exitTime*(1-smooth(age,.045,.54)+flutter))
   if(age>=1.6){reset(true);return}
  }
  const heading=String((Math.round(-course*180/Math.PI)%360+360)%360).padStart(3,'0')
  const nav=tr?'Otomatik pilot':'Autopilot'
  const line=paused?(tr?'Duraklatıldı':'Paused'):nav
  const prompt=paused?(tr?'Devam etmek için Boşluk tuşuna bas':'Press Space to resume'):tr?'Uyanmak için F tuşunu basılı tut':'Hold F to wake up'
  if(time.textContent!==clock)time.textContent=clock
  if(mode.textContent!==line)mode.textContent=line
  const sailing=course!==null&&!paused
  if(bearing.textContent!==heading+'°')bearing.textContent=heading+'°'
  const velocity=decimal((speed*1.94384).toFixed(1))+' kn'
  if(knots.textContent!==velocity)knots.textContent=velocity
  status.classList.toggle('sailing',sailing)
  status.hidden=!sailing&&!paused
  if(key.textContent!==prompt)key.textContent=prompt
  hold.hidden=!!paused
  info.classList.toggle('visible',phase==='asleep'||!!paused)
 }
 const home=new T.Quaternion(),actual=new T.Quaternion()
 function camera(position,look){
  if(!phase||reduced.matches)return
  if(phase==='return'){
   look.copy(pose).slerp(home.setFromEuler(view.set(-.222,0,0)),smooth(age,.16,1.49))
  }else look.slerp(pose,phase==='asleep'?1:smooth(age,0,.57))
  actual.copy(look)
  position.add(offset)
 }
 return {start,wake,holdWake,cancelHold,advance,camera,reset,get active(){return !!phase},
  get phase(){return phase},get course(){return course}}
}
