import * as T from 'three'
import {decimal,t} from '../i18n/i18n.js'
import {escapeDial} from '../ui/escape-dial.js'
import {leviathan} from './leviathan.js'
import {sagroot,crossingEnd,impactAt} from './sagroot.js'
import {undertowField,breaches,vortexMotion,strikeGap,impactTime,tide,motion} from './vortex.js'
import {waterLoop} from '../audio/water-audio.js'
import animal from '../../assets/audio/vhf13-breach.ogg'
import surge from '../../assets/audio/vhf13-maelstrom.ogg'
import coil from '../../assets/audio/vhf13-coil.ogg'
import gripSound from '../../assets/audio/vhf13-wrap.ogg'
import releaseSound from '../../assets/audio/vhf13-peel.ogg'
import tension from '../../assets/audio/vhf13-tension.ogg'
import strain from '../../assets/audio/vhf13-strain.ogg'
import keel from '../../assets/audio/vhf13-keel.ogg'
import rivets from '../../assets/audio/vhf13-rivets.ogg'
import dive from '../../assets/audio/vhf13-swallow.ogg'
import pressure from '../../assets/audio/hold-dread.ogg'
import soundtrack from '../../assets/audio/vhf13-score.ogg'
import breakers from '../../assets/audio/bow-breakers.ogg'
import powerCall from '../../assets/audio/vhf13-crew-snare.ogg'
import sinkCall from '../../assets/audio/vhf13-crew-sink.ogg'
import captainPanic from '../../assets/audio/captain-panic.ogg'
import roar from '../../assets/audio/sagroot-roar.ogg'
import freeCall from '../../assets/audio/vhf13-crew-free.ogg'

const {cos,sin,exp}=Math
const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)
const mix=T.MathUtils.lerp
const edge=62
const breachAt=4.6,helmAt=8.6
const innerCheck=6.2,outerCheck=8.65,exitLimit=12.3
const catchTime=1.36,runOut=8.65
const wrap=a=>Math.atan2(sin(a),cos(a))

// Re-enter a sound at simulation time, including after pause or mute.
function score(){
 let ctx,output,crew,surface,air,music
 // The middle four bars repeat on the same downbeat until the outcome
 // is known. The last brass chord follows the action, not a fixed timer.
 const theme={data:soundtrack,level:1.52,rate:1,clock:'age',loop:true,music:true}
 const coda={data:soundtrack,level:1.64,rate:1,clock:'clear',at:2.62,start:16.38,music:true}
 const fall={data:soundtrack,level:1.55,rate:.78,clock:'grip',at:4.65,start:16.38,music:true}
 const wash={data:surge,level:.89,rate:.91,loop:true,clock:'age'}
 const voices=[
  {data:powerCall,at:catchTime,clock:'snare',pan:.21,line:'Full ahead! Now!',length:2.9,caption:2.05,level:1.06},
  {data:sinkCall,at:3.92,clock:'grip',pan:-.14,line:'Hold on!',length:2.22,caption:1.48,level:.96},
  {data:freeCall,at:2.8,clock:'clear',pan:.09,line:'We… we’re clear.',length:3.12,caption:2.56,level:1.14},
  {data:captainPanic,leap:true,at:impactAt-5.12,clock:'age',pan:-.08,caption:5.05,level:1.08,
   line:seconds=>seconds<.64?'':seconds<2.8?'Oh my God!':'No, no, NO!'}
 ].map(c=>({...c,voice:true,rate:1}))
 const regularVoices=voices.filter(v=>!v.leap),leapVoices=voices.filter(v=>v.leap)
 const clips=[...voices,wash,theme,coda,fall,
  {data:keel,level:.83,rate:1,clock:'age',at:.42},
  {data:breakers,level:.65,rate:.79,clock:'age',at:5.72,start:3.75,length:2.61,pan:.22},
  {data:rivets,level:.78,rate:.9,clock:'snare',at:catchTime-.07,pan:-.34},
  {data:rivets,level:.73,rate:1.09,at:1.47,pan:.48},
  {data:rivets,level:.68,rate:.79,at:2.10,pan:-.35},
  {data:pressure,level:.96,rate:.9,clock:'age',at:.14},
  {data:animal,level:1.19,rate:.96,clock:'age',at:breachAt+.44,pan:.09},
  {data:gripSound,level:1.08,rate:.96,clock:'snare',at:catchTime-.33,pan:-.39},
  {data:tension,level:1.21,rate:.98,clock:'snare',at:catchTime+.13,pan:-.12},
  {data:releaseSound,level:1.02,rate:1,clock:'clear',at:.04,pan:-.26},
  {data:breakers,level:1.63,rate:.93,clock:'clear',at:impactTime-.1,length:3.75,pan:-.68},
  {data:breakers,level:1.74,rate:.86,clock:'clear',at:impactTime+strikeGap-.12,start:3.75,length:3.75,pan:.68},
  {data:strain,level:.89,rate:.88,at:1.23},
  {data:gripSound,level:.91,rate:.92,at:1.14,pan:.46},
  {data:coil,level:.78,rate:1.04,at:1.91,pan:-.3},
  {data:gripSound,level:.59,rate:1.14,at:2.47,pan:.32,stern:true},
  {data:dive,level:1,rate:1,at:4.56},
 ]
 const leapClips=[
  {data:breakers,at:5.03,level:1.08,pan:.52,rate:.76,length:3.96},
  {data:roar,at:5.05,level:1.32,pan:.38,rate:1},
  {data:strain,at:8.98,level:.85,pan:-.31,rate:.88},
  {data:rivets,at:10.35,level:1.02,pan:-.16,rate:.71},
  {data:breakers,at:10.48,level:1.73,pan:-.24,rate:.89,start:3.75,length:3.75}
 ].map(c=>({...c,clock:'age',leap:true}))
 clips.push(...leapClips)
 function connect(ac,bus,voicesBus,surroundings,musicBus){
  ctx=ac;output=bus;crew=voicesBus;music=musicBus
  // Only sounds from above the waterline lose their top end on the dive.
  surface=ac.createGain();air=ac.createBiquadFilter()
  air.type='lowpass';air.Q.value=-4;air.frequency.value=20000
  surface.connect(air).connect(surroundings)
  const decoded=new Map()
  for(const clip of clips){
   if(!decoded.has(clip.data))decoded.set(clip.data,ac.decodeAudioData(clip.data.slice().buffer)
    .then(b=>clip===wash?waterLoop(ac,b,3.25):b))
   decoded.get(clip.data).then(b=>clip.buffer=b).catch(()=>{})
  }
  return surface
 }
 function tick(age,grip,quiet,clear,snare,orbit,effort,leap=false){
  const clock={age,grip,snare,clear}
  // Keep each caption on the same cue as its recording, even with sound off.
  const lines=leap?leapVoices:regularVoices
  const cue=lines.find(v=>clock[v.clock]>=v.at&&clock[v.clock]<v.at+v.caption)
  const caption=typeof cue?.line==='function'?cue.line(clock[cue.clock]-cue.at):cue?.line
  if(!ctx)return caption
  const now=ctx.currentTime
  // Ease the background down slightly before each call, letting it come
  // back over the breathing space, without chopping a wave in half.
  let dialogue=0
  if(crew.gain.value>.001)for(const line of lines){
   if(!line.buffer)continue
   const elapsed=clock[line.clock]-line.at,end=line.caption
   dialogue=Math.max(dialogue,smooth(-.38,.04,elapsed)*(1-smooth(end-.42,end+.45,elapsed)))
  }
  const submerged=smooth(5.17,6.91,grip)*(1-smooth(9.07,10.85,grip))
  const focus=smooth(.1,2.85,age)*(1-smooth(3.3,6.48,clear))*(1-smooth(9,10.7,grip))
  const cutoff=mix(20000,6300,focus)*Math.pow(.041,submerged)
  air.frequency.setTargetAtTime(cutoff,now,.12)
  surface.gain.setTargetAtTime((1-.39*focus-.15*dialogue)*(1-.89*submerged),now,.19)
  clips.forEach(clip=>{
   const skip=leap?!clip.leap&&!clip.music&&![keel,pressure,dive].includes(clip.data):clip.leap
   const time=clock[clip.clock||'grip']-(clip.at||0)
   let offset=time*clip.rate
   const fade=clip===theme?(1-smooth(2.43,2.96,clear))*(1-smooth(4.46,4.97,grip)):
    clip.clock==='clear'?1-smooth(6.81,8.25,clear):
    (1-smooth(3.4,6.48,clear))*(1-smooth(7.9,9.05,grip))
   const start=clip.start||0
   if(skip||quiet||!fade||!clip.buffer||offset<0||(clip.stern&&snare>=0)||(!clip.loop&&offset>=(clip.length||clip.buffer.duration-start))){
    if(clip.node){
     clip.volume.gain.setTargetAtTime(0,now,.012)
     clip.node.stop(now+.08);clip.node=null
    }
    return
   }
   if(!clip.node){
    const node=clip.node=ctx.createBufferSource()
    clip.volume=ctx.createGain();clip.volume.gain.value=0
    node.buffer=clip.buffer;node.playbackRate.value=clip.rate;node.loop=!!clip.loop
    const pan=clip.stereo=ctx.createStereoPanner()
    pan.pan.value=clip.pan||0
    node.connect(clip.volume).connect(pan).connect(clip.music?music:clip.voice?crew:output)
    if(clip===theme){
     node.loopStart=8.36;node.loopEnd=16.36
     if(offset>=node.loopEnd)offset=node.loopStart+(offset-node.loopStart)%8
    }
    if(clip.length)node.start(now,start+offset,clip.length-offset)
    else node.start(now,start+offset%clip.buffer.duration)
   }
   const swell=clip===wash?smooth(1.66,5.61,age)*(1-smooth(4.55,6.35,grip)):1
   if(clip.data===keel)clip.stereo.pan.setTargetAtTime(orbit*.54*cos(Math.PI*Math.min(1,time/3.1)),now,.14)
   if(clip.data===roar)clip.stereo.pan.setTargetAtTime(.38-.43*smooth(6.2,impactAt,age),now,.1)
   if(clip===wash)clip.stereo.pan.setTargetAtTime(orbit*.34*sin(age*.79),now,.22)
   const load=clip.data===tension?(.82+.45*effort)*(1-smooth(0,.42,clear)):1
   const duck=clip.voice?1:1-(leap?.39:clip.music?.29:.23)*dialogue
   const musicGain=clip.music?.8:1
   const energy=clip===theme?.86+.16*smooth(breachAt,helmAt,age)+.18*effort:1
   clip.volume.gain.setTargetAtTime(clip.level*musicGain*fade*swell*duck*load*energy,now,clip.voice?.018:.076)
  })
  return caption
 }
 return {connect,tick}
}

export function undertow(scene,U,overlay){
 const leap=sagroot()
 let ordered=false
 const f=undertowField.value,sound=score()
 const note=overlay.querySelector('small'),line=overlay.querySelector('span'),dial=escapeDial()
 const clock=overlay.querySelector('#helmCountdown')
 function showTime(elapsed,straighten){
  // Count down to the next suction check. Once clear, show the exit budget.
  const deadline=straighten?exitLimit:elapsed<innerCheck?innerCheck:elapsed<outerCheck?outerCheck:exitLimit
  const tenths=Math.ceil((deadline-elapsed)*10)
  const label=t('{0} s',decimal((tenths/10).toFixed(1)))
  if(clock.textContent!==label){
   clock.textContent=label
   clock.classList.toggle('urgent',tenths<=20)
  }
 }
 let snareAt,snare,exitOffset
 let creature,age,theta,radius,grab,grip,escapedAt,clear,shock,plunge,power,lastHit,orbit,entryRadius,entryAngle
 const state={active:false,opening:false,way:1,sink:0,list:0,trim:0,lift:0,connect:sound.connect,start,step,camera,draw,dial,
  startSagroot,
  refract(renderer,camera){if(state.active&&age<(ordered?crossingEnd:breachAt))creature.refract(renderer,camera)}}
 function startSagroot(x,d,yaw){
  if(state.active)return
  start({x,z:-d},x,d,yaw)
  ordered=true
  leap.start(x,d,yaw)
  overlay.classList.toggle('sagroot',true)
  overlay.classList.toggle('struggling',false)
 }
 function start(fix,x,d,yaw){
  if(state.active)return
  creature??=leviathan(scene,U)
  creature.hide()
  for(const hit of breaches.value)hit.set(0,0,0)
  const sx=x-6.9*sin(yaw)-fix.x,sz=-d-6.9*cos(yaw)-fix.z
  const distance=Math.hypot(sx,sz)
  theta=distance<.001?Math.PI/2-yaw:Math.atan2(sz,sx)
  // On late tuning, form the eye away from the keel. Keep the hull
  // at its exact world position, even directly over the radio fix.
  radius=entryRadius=Math.max(44,distance)
  f.set(x-6.9*sin(yaw)-radius*cos(theta),-d-6.9*cos(yaw)-radius*sin(theta),0,0)
  state.radius=radius;state.straighten=false
  orbit=cos(theta+yaw)<-.15?-1:1
  entryAngle=wrap(yaw+theta-(orbit<0?Math.PI:0))
  vortexMotion.value.set(orbit,0,0,0)
  tide(0)
  mist=0
  age=shock=plunge=power=lastHit=0
  escapedAt=grab=Infinity;grip=clear=-Infinity
  snareAt=Infinity;snare=-100;state.snared=false;state.struggling=false;exitOffset=null
  dial.reset()
  state.outcome=null
  state.active=state.opening=true
  clock.hidden=true
  overlay.hidden=false
  document.body.classList.add('inPull')
 }
 function finish(){
  ordered=false
  overlay.classList.toggle('sagroot',false)
  creature.hide();f.set(0,0,0,0)
  vortexMotion.value.set(1,0,0,0)
  state.active=state.opening=false;state.way=1;overlay.hidden=true
  state.sink=state.trim=state.list=state.lift=0
  document.body.classList.remove('inPull')
 }
 function swallowed(){
  state.outcome='lost'
  finish()
  return {lost:true}
 }
 function step(dt,ship){
  if(!state.active)return
  const {yaw,turn,v,quiet,running}=ship
  age+=dt
  if(ordered){
   f.w=age
   const bite=age-impactAt
   const caption=sound.tick(age,bite+4.8,quiet,-Infinity,-100,1,0,true)
   const black=smooth(.03,.72,bite)
   overlay.style.setProperty('--matte',smooth(0,1.1,age))
   overlay.style.setProperty('--black',black)
   note.textContent=''
   line.textContent=caption?t(caption):''
   if(bite<.86)return leap.move(state,age)
   if(bite>=2.15)return swallowed()
   return
  }
  const piloting=age-helmAt
  state.opening=piloting<0
  if(!state.outcome&&!state.snared&&!state.opening){
   if(radius>=46)state.straighten=true
   if(radius<41)state.straighten=false
   if(radius>=edge&&v>7&&Math.abs(turn)<.34){
    state.snared=true;snareAt=age
   }else if((piloting>=innerCheck&&radius<=26)||(piloting>=outerCheck&&radius<33)||piloting>=exitLimit){
    state.outcome='caught';grab=age
   }
  }
  const prev=snare
  snare=snareAt===Infinity?-100:age-snareAt
  if(state.snared&&snare>=catchTime&&dt>0){
   const result=dial.advance(snare-catchTime)
   if(result){
    state.snared=false
    state.outcome=result
    if(result==='escaped'){escapedAt=age;shock=1}
    else grab=age
   }
  }
  // Let the second coil wind tight before the keel comes out of the water.
  // Keep the rescue window and the final plunge at their original rates.
  const elapsed=age-grab
  grip=grab===Infinity?-100:elapsed-2.15*smooth(1.61,5.82,elapsed)
  clear=age-escapedAt
  const effort=dial.progress
  const caption=sound.tick(age,grip,quiet,clear,snare,orbit,effort)
  const matte=smooth(.05,1.25,age)*(1-smooth(5.2,7.9,clear))
  const black=smooth(7.7,8.4,grip)
  overlay.style.setProperty('--matte',matte)
  overlay.style.setProperty('--black',black)
  const pilot=!state.outcome&&!state.snared&&!state.opening
  clock.hidden=!pilot
  if(pilot)showTime(piloting,state.straighten)
  state.struggling=state.snared&&snare>=catchTime
  overlay.classList.toggle('struggling',state.struggling)
  const helmHint=pilot?(!running?'Start the engine':state.straighten?'Centre the rudder':
   orbit>0?'Turn to starboard':'Turn to port'):''
  const text=caption?t(caption):helmHint?t(helmHint):''
  const hint=pilot?(running?state.straighten?'W':'W + '+(orbit>0?'D':'A'):'E')+'   ·   '+Math.round(v*1.94384)+' kn   ·   '+Math.floor(radius)+' / '+edge+' m':''
  if(line.textContent!==text)line.textContent=text
  if(note.textContent!==hint)note.textContent=hint
  if(clear>=0){
   // The propeller has been turning against the arm. Build way as the
   // last suckers peel off, without dumping the shaft speed into the hull.
   state.way=.19+.81*smooth(.08,4.15,clear)
   power=1-smooth(3.34,6.45,clear);f.z=power;f.w=age
   vortexMotion.value.w=clear
   vortexMotion.value.z=smooth(2.54,3.69,clear)*(1-smooth(5.3,6.45,clear))
   const settle=1-exp(-dt*2.15)
   state.list+=(orbit*.085*sin(3.7*clear)*exp(-clear*1.16)-state.list)*settle
   state.trim+=(.093*exp(-clear*1.65)-state.trim)*settle
   state.sink*=exp(-dt*2.8);shock*=exp(-dt*3.3)
   if(clear>=runOut)finish()
   return
  }
  // Both a failed helm manoeuvre and the second missed pull end in this plunge.
  if(grip>=8.45)return swallowed()

  power=.14*smooth(0,2.88,age)+.86*smooth(2.24,6.25,age)
  if(age<8)tide(age)
  f.z=power;f.w=age
  const tether=smooth(.65,catchTime,snare)*(1-smooth(0,1.64,grip))
  state.way=1-.81*tether
  const strain=Math.sin(snare*4.1)*tether
  const hold=smooth(1.05,3.08,grip)+.13*tether
  // Two muscular pulls, with a moment of resistance from the stern.
  const haul=smooth(2.05,3.52,grip),throwIn=smooth(3.84,5.24,grip)
  const drag=.28*smooth(2.72,3.87,grip)+.72*throwIn
  // The first bite checks the descent for a beat. A deeper contraction
  // takes the stern once it has cleared the outer row of teeth.
  plunge=.31*smooth(5.02,5.85,grip)+.69*smooth(5.95,7.17,grip)
  const steering=smooth(0,.5,piloting)*(1-smooth(0,1.07,grip))
  // Work in the rotating frame of the current. Only the radial component
  // of speed gains sea room. Turning into the flow tightens the spiral.
  const tangent=-theta+(orbit<0?Math.PI:0)
  const deflection=wrap(yaw-tangent)
  // At the shear line the bow breaks free. Continued hard rudder then
  // describes a hook back into the vortex instead of a straight run out.
  const helm=turn*steering*smooth(0,6,Math.max(0,v))
  const course=snare>=0?orbit*(-1.13+.04*strain):state.straighten?-1.13*orbit-1.86*helm:-1.12*helm
  const target=mix(course,orbit*1.51,smooth(0,3.92,grip))
  const courseChange=wrap(target-deflection)*(1-exp(-dt*(1.22+.67*hold)))
  const limit=dt*(.57+.84*smooth(0,1.8,grip))
  const angle=state.opening?entryAngle*(1-smooth(1.52,helmAt-1,age)):deflection+T.MathUtils.clamp(courseChange,-limit,limit)
  const outward=-orbit*v*sin(angle)
  const spin=orbit*smooth(1.65,5.22,age)*mix(.143,.125+.083*power+.14*drag+
    .36*v*cos(angle)/Math.max(34,radius),smooth(0,1.1,piloting))*(1-.75*plunge)*(1-.87*tether)
  theta-=spin*dt
  const heading=yaw+wrap(angle-deflection+spin*dt)
  if(state.opening)radius=mix(entryRadius,42,smooth(1.36,helmAt,age))
  else if(state.snared){
   const anchor=62-12*tether+effort*6.68+.78*strain
   radius+=(anchor-radius)*(1-exp(-dt*1.04))
  }else if(grip<0){
   const suction=(3.45+1.48*(1-smooth(31,56,radius)))*mix(.64,1,smooth(0,4,piloting))
   radius=Math.max(26,radius+(outward*.95-suction)*dt)
  }else{
   // Brace the ship at the shoulder of the vortex, clear of the teeth,
   // while the arm passes beneath the keel.
   radius+=(37-radius)*(1-exp(-dt*(radius>37?1.16:1.7*smooth(.5,1.52,grip))))
  }
  const r=radius*(1-drag)
  const pivot=6.9*cos(state.trim)
  const x=f.x+r*cos(theta)+pivot*sin(heading),d=-f.y-r*sin(theta)-pivot*cos(heading)
  state.radius=r
  const snagHit=prev<catchTime&&snare>=catchTime
  const impact=grip>=1.48+lastHit*.63&&lastHit<(snare>=0?2:3)
  shock*=exp(-dt*3.6)
  if(impact){shock=1;lastHit++}
  if(snagHit)shock=1.3
  // Transition from buoyancy to support by the arms. The stern clears
  // the gum before the ship is driven nose first down the gullet.
  state.lift=smooth(1.65,3.84,grip)
  const lift=haul*(1-throwIn),tip=smooth(3.64,5.32,grip)
  state.sink=-.42*hold+5.1*lift+3.5*sin(Math.PI*throwIn)+.75*tip-31*plunge-.51*tether+.26*strain
  state.trim=-.055*hold+.115*lift-1.02*tip-.19*plunge+.059*tether
  state.list=.147*power+.09*hold*sin(5*grip)+orbit*(.054*strain-.093*tether+.25*lift-.19*tip)
  // A successful pull lifts the stern against the coil, then settles.
  const sinceHit=dial.elapsed-dial.lastHit
  if(state.snared&&sinceHit<.38){
   const tug=sin(Math.PI*sinceHit/.38)*exp(-sinceHit*5)*(1+.5*effort)
   state.sink+=.38*tug
   state.trim-=.028*tug
   state.list-=orbit*.042*tug
  }
  if(age<breachAt){
   const weight=1-smooth(2.8,breachAt,age)
   state.sink+=weight*motion(age,5)
   state.list+=weight*orbit*motion(age,6)
   state.trim+=weight*motion(age,7)
  }
  return {x,d,yaw:heading,hit:snagHit?orbit:impact?(lastHit===2?-1:1):0,hold}
 }
 const eye=new T.Vector3(),aim=new T.Vector3()
 function camera(cam,cx,cz,heave,yaw){
  if(!state.active)return
  if(ordered)return leap.camera(cam,age)
  // The first shot cranes up along the player's view. Never interpolate
  // through the ship to reach a camera on the other side of the vortex.
  const scale=Math.max(1,1.47/cam.aspect)
  const seaLevel=2.57+heave*.22
  if(age<breachAt){
   const rise=smooth(.02,1.18,age),follow=smooth(1.68,4.5,age)
   const dx=cam.position.x-cx,dz=cam.position.z-cz
   const distance=mix(Math.hypot(dx,dz),(14+13*follow)*scale,rise)
   const azimuth=Math.atan2(dx,dz)-.22*orbit*rise
   const throb=exp(-Math.abs(age-1.79)*5)+.48*exp(-Math.abs(age-2.05)*8)
   cam.position.set(cx+distance*sin(azimuth),mix(cam.position.y,(73+11*follow)*scale,rise)+.2*throb*sin(age*39),cz+distance*cos(azimuth))
   const aimAt=-.08*rise+.6*follow
   cam.lookAt(mix(cx,f.x,aimAt),mix(seaLevel,-2,rise),mix(cz,f.y,aimAt))
   cam.rotateZ(orbit*(.014*throb*sin(33*age)+.024*sin(age*1.35)*rise))
   return
  }
  // Return to the player’s orbit in polar
  // coordinates around the moving hull, leaving the normal camera intact.
  if(clear>=6.43){
   const ease=1-smooth(6.43,runOut-.15,clear)
   const dx=cam.position.x-cx,dz=cam.position.z-cz
   const azimuth=Math.atan2(dx,dz)
   // Choose the side once. Steering across the ±π seam must not flip the shot.
   exitOffset??=T.MathUtils.clamp(wrap(yaw+.55*orbit-azimuth),-.32,.32)
   const distance=mix(Math.hypot(dx,dz),47*scale,ease)
   const a=azimuth+ease*exitOffset
   cam.position.set(cx+distance*sin(a),mix(cam.position.y,9.4*scale+heave*.17,ease),cz+distance*cos(a))
   cam.lookAt(cx,seaLevel,cz)
   return
  }
  if(clear>=2.82){
   // Stay abeam of the retreating creature and keep both ends of the
   // wake in frame as the hole in the sea collapses.
   const pullback=smooth(2.82,6.43,clear)
   const mx=mix(f.x,cx,.45),mz=mix(f.y,cz,.45)
   const across=(55+13*pullback)*orbit*scale
   cam.position.set(mx-sin(theta)*across,(83+21*pullback)*scale,mz+cos(theta)*across)
   cam.lookAt(mx,-2,mz)
   return
  }
  if(clear>=.43){
   // Reverse tracking shot over the bow, with a small impulse on each miss.
   const arc=smooth(.43,2.82,clear)
   const kick=exp(-Math.abs(clear-impactTime)*9)+exp(-Math.abs(clear-impactTime-strikeGap)*9)
   const lead=(32+6*arc)*scale,side=(17-8*arc)*scale
   cam.position.set(cx-lead*sin(yaw)+side*cos(yaw), (23-6*arc)*scale+.26*kick*sin(57*age),
    cz-lead*cos(yaw)-side*sin(yaw))
   cam.lookAt(cx+2*sin(yaw),1.4,cz+2*cos(yaw))
   cam.rotateZ(.02*kick*cos(31*age))
   return
  }
  // Coordinates along the mouth-to-keel axis and across the current.
  const r=state.radius
  const fight=smooth(-.12,1.78,snare)
  const brace=smooth(.35,2.34,grip)
  const close=smooth(1.53,5.6,snare)
  const reveal=smooth(breachAt,helmAt,age)
  let focus=r-7-3*(1-reveal),altitude=3.1
  let length=40-6*reveal-18*fight+7*close
  let along=32+15*fight-10*close
  let height=25-8*reveal-3*fight+3*brace-2*close
  let bank=.023*sin(1.26*age)
  if(grip>=4.83){
   // Look past the stern into the throat as the bow tips below the lip.
   const fall=smooth(4.83,7.92,grip)
   focus=r*.54;altitude=-1-4*fall
   length=21-14*fall;along=17-11*fall;height=51-20*fall
   bank=-.07*fall
  }else if(grip>=2.11){
   // Reverse angle on the second tug, keeping the lip and the keel in frame.
   const haul=smooth(2.11,4.89,grip)
   focus=12+Math.min(7,r*.22)+10*(1-haul);altitude=2.35+2.3*haul
   length=15+8*haul;along=-45-4*haul;height=23+15*haul
   bank=.035*sin(haul*Math.PI)
  }
  const bite=exp(-Math.abs(grip-5.76)*7)+exp(-Math.abs(grip-6.62)*7)
  const shake=shock*.28+.09*plunge+.023*power+.27*bite
  const ux=cos(theta),uz=sin(theta)
  aim.set(f.x+ux*focus,altitude,f.y+uz*focus)
  if(clear>=0){
   aim.x+=cx-(f.x+ux*r)
   aim.z+=cz-(f.y+uz*r)
  }
  eye.set(aim.x+scale*(ux*length-uz*along*orbit)+shake*sin(39*age),
   height*scale+shake*sin(51*age),
   aim.z+scale*(uz*length+ux*along*orbit)+shake*cos(43*age))
  cam.position.copy(eye)
  cam.lookAt(aim)
  cam.rotateZ(orbit*bank+.014*shock*sin(37*age))
 }
 let mist=0
 function draw(boat,dt,splash){
  if(!state.active)return
  if(ordered)return creature.breach(leap,age,dt)
  if(age<breachAt){creature.crossing(age,theta,radius);return}
  if(clear>=6.45){creature.hide();return}
  creature.pose(boat,age-breachAt+2.25,grip,theta,plunge,dt,smooth(2.63,4.32,clear),snare,clear)
  mist+=dt
  if(mist>.08){
   mist%=.08
   for(let i=0;i<9;i++){
    const p=breaches.value[i]
    if(p.z>0&&(i>=6||Math.sin(age*9+5*i)>.13))splash(p.x,p.y,cos(theta+i),sin(theta+i),i>=6?1.25:.95)
   }
  }
 }
 return state
}
