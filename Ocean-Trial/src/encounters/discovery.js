import {t} from '../i18n/i18n.js'
import * as T from 'three'
import watch from '../../assets/audio/watch-find.ogg'
import deck from '../../assets/audio/deck-find.ogg'
import medic from '../../assets/audio/hold-voice.ogg'
import dread from '../../assets/audio/hold-dread.ogg'

import {castaway} from './castaway.js'

export function discoveryScene(scene,spectrum,caption,U){
 // Vector4 defaults to w=1, which would shade a disc at the world origin
 // before the first discovery. An idle source must have zero opacity.
 const clouds=Array.from({length:3},()=>new T.Vector4(0,0,0,0))
 U.bloodDrift={value:clouds}
 U.castawayAxis={value:clouds.map(()=>new T.Vector2())}
 const actors=[{audio:watch,at:0,pan:-.26},{audio:deck,at:6.23,pan:.22},
  {audio:medic,at:9.95,pan:-.08,gain:1.5},{audio:dread,at:0,pan:0,gain:.68}]
 const lines=[
  [0,1.65,'LOOKOUT','Captain…'],
  [1.65,3.77,'LOOKOUT','There are three bodies.'],
  [3.77,6.1,'LOOKOUT','They were stowaways.'],
  [6.23,7.69,'DECKHAND','Damn it.'],
  [7.69,9.7,'DECKHAND','They never stood a chance.'],
  [9.95,12.23,'MEDIC','Look at those bite marks.'],
  [12.23,14.12,'MEDIC','They were starving…'],
  [14.12,16.6,'MEDIC','They started eating each other.']
 ]
 const duration=lines.at(-1)[1]
 let ctx,duck,figures,site,age=0,voiceAge=0,hushed=false
 function connect(ac,output,background){
  ctx=ac;duck=background
  for(const a of actors){
   const pan=ac.createStereoPanner();pan.pan.value=a.pan
   const level=ac.createGain();level.gain.value=a.gain??1
   pan.connect(level);level.connect(output);a.out=pan
   ac.decodeAudioData(a.audio.slice().buffer).then(b=>{a.buffer=b}).catch(()=>console.warn('Deck audio unavailable.'))
  }
 }
 function begin(item){
  if(!figures)figures=clouds.map((_,i)=>castaway(i,U.tex))
  for(const a of actors){a.source?.stop();a.source=null}
  const p=item.object.position,angle=item.object.rotation.y
  site={x:p.x,z:p.z,angle}
  for(const figure of figures){figure.visible=false;scene.add(figure)}
  for(const cloud of clouds)cloud.w=0
  age=voiceAge=0
 }
 function update(dt,quiet,busy){
  if(!site)return
  age+=dt
  figures.forEach((body,i)=>{
   // Surface in sequence where the sealed container disappeared.
   const sign=i===0?-1:1,lane=i===2?0:sign
   const spread=T.MathUtils.smoothstep(age,0,4)
   const side=spread*(i===2?-1.62:1.1)
   const forward=lane*(1.51+spread*(.54+age*.04))
   const heading=site.angle
   const x=site.x+.094*age+Math.cos(heading)*forward+Math.sin(heading)*side
   const z=site.z-.042*age-Math.sin(heading)*forward+Math.cos(heading)*side
   const yaw=heading+(i===2?Math.PI:0)+lane*.13+spread*(lane*.7-.21)
   const initial=!body.visible
   const c=Math.cos(yaw),s=Math.sin(yaw)
   const water=(a,b)=>spectrum.height(x+a*c+b*s,z-a*s+b*c)
   const head=water(0,-.59),feet=water(0,.69),left=water(-.32,-.16),right=water(.32,-.16)
   const lift=T.MathUtils.smoothstep(age,.16+i*.2,1.1+i*.25)
   const depth=1.7*T.MathUtils.smoothstep(age,24,32)
   const h=.19*(head+feet)+.21*(left+right)+.2*water(0,0)
   const mix=initial?1:1-Math.exp(-8*dt)
   body.visible=lift>0&&age<32
   body.position.set(x,h-.018-(1-lift)*.65-depth,z)
   const pitch=Math.atan2(head-feet,1.28),roll=Math.atan2(right-left,.64)+sign*.065
   body.rotation.set(T.MathUtils.lerp(body.rotation.x,pitch,mix),yaw,T.MathUtils.lerp(body.rotation.z,roll,mix),'YXZ')
   // Floating cloth follows local wave height. Extremities trail their
   // adjoining joints. No independent swimming or looping motion.
   const lag=initial?1:1-Math.exp(-4.7*dt)
   const flex=(limb,axis,target,blend,limit)=>{
    limb.rotation[axis]=T.MathUtils.lerp(limb.rotation[axis],T.MathUtils.clamp(target,-limit,limit),blend)
   }
   const residual=([x,,z])=>water(x,z)-h+z*body.rotation.x-x*body.rotation.z
   for(const joint of body.userData.joints){
    const {s,sleeve,leg,forearm,shin,elbow,wrist,knee,ankle}=joint
    const bend=residual(knee)
    flex(leg,'x',.037-bend/.39,mix,.21)
    flex(shin,'x',.035+(bend-residual(ankle))/.4-leg.rotation.x,lag,.26)
    flex(leg,'y',-s*.036+s*bend*.36,lag,.12)
    if(forearm){
     const arm=residual(elbow),hand=residual(wrist)
     flex(sleeve,'z',s*(arm-.022)*3.2,mix,.33)
     flex(sleeve,'y',s*(arm-hand)*1.24,lag,.2)
     const dx=wrist[0]-elbow[0],dz=wrist[2]-elbow[2]
     const drop=hand-arm-.037-sleeve.rotation.z*dx
     flex(forearm,'x',-dz*drop/.073,lag,.44)
     flex(forearm,'z',dx*drop/.073,lag,.44)
    }
   }
   U.castawayAxis.value[i].set(c,s)
   const sourceX=x-.35*s+sign*.11*c,sourceZ=z-.35*c-sign*.11*s
   clouds[i].set(sourceX,sourceZ,age,
    T.MathUtils.smoothstep(lift,.68,1)*(1-T.MathUtils.smoothstep(age,14,30)))
  })
  const speaking=!busy&&age>2&&voiceAge<duration
  if(speaking)voiceAge+=dt
  const line=speaking&&lines.find(([a,b])=>voiceAge>=a&&voiceAge<b)
  caption.hidden=!line
  if(line&&caption.lastElementChild.textContent!==t(line[3])){
   caption.firstElementChild.textContent=t(line[2]);caption.lastElementChild.textContent=t(line[3])
  }
  if(duck&&hushed!==speaking){
   hushed=speaking
   duck.gain.setTargetAtTime(speaking?.26:1,ctx.currentTime,speaking?.1:.55)
  }
  for(const a of actors){
   if(!a.buffer)continue
   if(a.source&&(quiet||!speaking)){a.source.stop();a.source=null}
   const offset=voiceAge-a.at
   if(speaking&&!quiet&&!a.source&&offset>=0&&offset<a.buffer.duration){
    a.source=ctx.createBufferSource();a.source.buffer=a.buffer
    a.source.connect(a.out);a.source.start(ctx.currentTime,offset)
   }
  }
  if(age>32&&!speaking&&voiceAge>=duration){
   for(const figure of figures)scene.remove(figure)
   for(const cloud of clouds)cloud.set(0,0,0,0)
   site=null
  }
 }
 return {begin,connect,update}
}
