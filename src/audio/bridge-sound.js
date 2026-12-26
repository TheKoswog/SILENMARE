import sip2 from '../../assets/audio/coffee-sip-2.ogg'
import sip3 from '../../assets/audio/coffee-sip-3.ogg'
import sip4 from '../../assets/audio/coffee-sip-4.ogg'
import sip from '../../assets/audio/coffee-sip.ogg'
import drowse from '../../assets/audio/captain-rest.ogg'
import rise from '../../assets/audio/captain-wake.ogg'
import sleep from '../../assets/audio/sleep-breath.ogg'
import startle from '../../assets/audio/wake-breath.ogg'
import hot from '../../assets/audio/captain-hot.ogg'
import cold from '../../assets/audio/captain-cold.ogg'

// Exterior sources pass through the cabin walls. Radio, sonar and the crew
// stay dry. Each local sound still passes through its own volume slider.
export function cabinAudio(ac,buses,drive){
 const {sea,motor,storm,deck}=buses
 const noise=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate)
 const samples=noise.getChannelData(0)
 for(let i=0;i<samples.length;i++)samples[i]=2*Math.random()-1
 function filtered(bus,type,frequency,q=0){
  const f=ac.createBiquadFilter()
  f.type=type;f.frequency.value=frequency;f.Q.value=q;f.connect(bus)
  return f
 }
 function soften(node,value,fade=.082){node.setTargetAtTime(value,ac.currentTime,fade)}
 function level(bus,initial=0){
  const g=ac.createGain();g.gain.value=initial;g.connect(bus);return g
 }
 const exterior={},paths=[]
 for(const [id,closed,cutoff,leak] of [
  ['sea',.33,810,1],['storm',.29,1240,1],['thunder',.59,940,.92],
  ['deck',.63,1680,.65],['motor',.68,570,.52]
 ]){
  const gain=level(buses[id],1)
  const low=filtered(gain,'lowpass',Math.min(21000,ac.sampleRate*.48),-3)
  const input=level(low,1)
  // A short reflection off the rear bulkhead, without a feedback loop.
  const tap=ac.createDelay(.08);tap.delayTime.value=id==='motor'?.019:.027
  const reflected=level(buses[id])
  low.connect(tap).connect(reflected)
  exterior[id]=input
  paths.push({gain,low,closed,cutoff,leak,reflected})
 }
 function pan(bus,amount){
  const p=ac.createStereoPanner();p.pan.value=amount;p.connect(bus);return p
 }
 function sustained(bus,hz,q,side,tone=false){
  const vol=level(pan(bus,side))
  const src=tone?ac.createOscillator():ac.createBufferSource()
  const filter=tone?null:filtered(vol,'bandpass',hz,q)
  if(tone){src.frequency.value=hz;src.connect(vol)}
  else{src.loop=true;src.buffer=noise;src.connect(filter)}
  if(tone)src.start();else src.start(0,Math.random()*1.95)
  return (value,f=hz)=>{
   soften(vol.gain,value,.05)
   soften(tone?src.frequency:filter.frequency,f,.064)
  }
 }
 // Broad, damped vent turbulence. No motor tone in the wheelhouse.
 const hush=filtered(deck,'lowpass',950,-4)
 const outlets=[sustained(hush,620,.68,.32),sustained(hush,250,1.1,-.25)]
 const breath=sustained(buses.crew||deck,990,.64,0)
 let voice=null
 const clips={}
 if(buses.crew)for(const [id,bytes] of [['hot',hot],['cold',cold],['sip',sip],['sip2',sip2],['sip3',sip3],['sip4',sip4],
  ['drowse',drowse],['rise',rise],['sleep',sleep],['startle',startle]]){
  ac.decodeAudioData(bytes.slice().buffer).then(audio=>{clips[id]=audio}).catch(()=>console.warn('Missing cabin audio',id))
 }
 function climate(room,cabin,free,remark){
  const fan=room.blower
  const air=cabin*fan*(.97+.025*Math.sin(room.time*1.81)+.015*Math.sin(room.time*3.47))
  outlets[0](air*.037,355+320*fan)
  outlets[1](air*.042,130+102*fan)
  const pulse=Math.max(0,Math.sin(room.time*1.46))**3
  const doze=room.sleep||0
  breath(room.restSound?0:cabin*(room.hot+room.cold)*pulse*.025*(1-doze),room.cold?1360:720)
  if(voice&&(!free||!cabin||remark)){
   const prev=voice;voice=null
   soften(prev.vol.gain,0,.025)
   prev.src.stop(ac.currentTime+.11)
  }
  if(remark&&clips[remark]&&free&&cabin){
   const src=ac.createBufferSource(),vol=level(buses.crew,.82)
   src.buffer=clips[remark];src.connect(vol)
   voice={src,vol}
   src.onended=()=>{vol.disconnect();if(voice?.src===src)voice=null}
   src.start()
  }
 }
 const draft=[-.74,.74].map(k=>sustained(sea,780,.56,k))
 const roof=sustained(storm,1860,1.7,.06)
 const hull=sustained(motor,86,4,-.14),diesel=sustained(motor,58,0,-.12,true)
 const blade=sustained(motor,620,2,.04),slider=sustained(deck,370,2.4,0)
 const regulator=sustained(deck,267,0,-.06,true)
 // Damped metal, glass or switch transients. Each has an initial contact and a
 // short resonant tail, with independent direction and decay.
 function knock(bus,hz,gain,duration,side=0,delay=0,tone=false){
  const at=ac.currentTime+delay
  const vol=level(pan(bus,side))
  const src=tone?ac.createOscillator():ac.createBufferSource()
  if(tone){
   src.frequency.setValueAtTime(hz,at)
   src.frequency.exponentialRampToValueAtTime(hz*.81,at+duration)
   src.connect(vol)
  }else{
   src.buffer=noise;src.connect(filtered(vol,'bandpass',hz,1.6))
  }
  vol.gain.setValueAtTime(0,at);vol.gain.linearRampToValueAtTime(gain,at+.003)
  vol.gain.exponentialRampToValueAtTime(.00001,at+duration)
  if(tone)src.start(at);else src.start(at,Math.random())
  src.stop(at+duration+.01)
 }
 const takes=['sip','sip2','sip3','sip4']
 // Each rest phase owns one decoded take on the crew bus. Elapsed time
 // survives pause. Only the quiet four-breath recording repeats.
 let watch=null
 function watchAudio(clip){
  if(watch?.clip===clip)return
  if(watch){
   const {src,vol}=watch
   watch=null
   vol.gain.cancelScheduledValues(ac.currentTime)
   soften(vol.gain,0,.018)
   src.stop(ac.currentTime+.09)
  }
  if(!clip)return
  const buffer=clips[clip.id]
  const loop=clip.id==='sleep'
  if(!buffer||!loop&&clip.elapsed>=buffer.duration)return
  const src=ac.createBufferSource(),vol=level(buses.crew)
  src.buffer=buffer
  src.loop=loop
  src.connect(vol)
  const gain=clip.id==='sleep'?.94:clip.id==='startle'?.85:.82
  soften(vol.gain,gain,clip.id==='sleep'?.065:.008)
  watch={clip,src,vol}
  src.onended=()=>vol.disconnect()
  src.start(ac.currentTime,loop?clip.elapsed%buffer.duration:clip.elapsed)
 }
 let drinking,lastTake
 const bag=[]
 function chooseSip(){
  if(!bag.length){
   bag.push(...takes.filter(id=>clips[id]))
   for(let i=bag.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1))
    ;[bag[i],bag[j]]=[bag[j],bag[i]]
   }
   if(bag.length>1&&bag.at(-1)===lastTake)bag.unshift(bag.pop())
  }
  lastTake=bag.pop()
  return clips[lastTake]
 }
 function cup(id){
  if(id==='engage'){
   knock(deck,925,.014,.13,.15,0,true)
   knock(deck,1234,.012,.14,.15,.078,true)
  }else if(id==='step'){
   knock(deck,98,.044,.24,.44,0,true)
   knock(deck,325,.14,.2,.42)
  }else if(id==='sit'||id==='rise'){
   knock(deck,199,.098,.44,.27)
   knock(deck,728,.067,.51,.29,.043)
   knock(deck,128,.019,.32,.27,.03,true)
  }else if(id==='stop'){
   if(drinking){soften(drinking.vol.gain,0,.017);drinking.src.stop(ac.currentTime+.08);drinking=null}
  }else if(id==='sip'&&buses.crew){
   const take=chooseSip()
   if(!take)return
   const src=ac.createBufferSource(),vol=level(buses.crew,1.32)
   src.buffer=take;src.playbackRate.value=.98+.04*Math.random()
   src.connect(vol);drinking={vol,src}
   src.onended=()=>{vol.disconnect();if(drinking?.src===src)drinking=null}
   src.start()
  }else if(id==='breath'){
   // A quiet exhale between the swallow and the cup touching down.
   knock(buses.crew||deck,730+Math.random()*120,.043,.48,-.07)
   knock(buses.crew||deck,1220,.019,.29,-.12,.073)
  }else if(id==='lift'||id==='set'){
   const weight=(id==='set'?1:.44)*(.85+Math.random()*.22)
   knock(deck,415+Math.random()*120,.048,.31,-.51,.01)
   knock(deck,650,.185*weight,.104,-.52)
   knock(deck,2130,.023*weight,.139,-.52,.009,true)
   knock(deck,237,.033*weight,.137,-.52,.004,true)
  }
 }
 function click(id){
  if(id==='coffee')return
  const shift=['lever','shaft','detent'].includes(id),detent=id==='detent'
  const side=shift||['warmer','cooler','hvac','dialWarm','dialCool','fan','lamps','in','out','north','range','autopilot','focus'].includes(id)?.56:-.6
  const f=(shift?690:1760)*(.94+Math.random()*.12)
  knock(deck,f,detent?.18:.39,.059,side)
  knock(deck,shift?174:396,detent?.042:.066,.101,side,.008,true)
  if(!detent)knock(deck,f*1.8,.14,.039,side,.032)
 }
 let lastFlip=drive.reversal,lastLimit=drive.limit,drop=0,previous=0
 function update(inside,dt,U,rpm,v,audible,room,free,remark){
  watchAudio(inside&&audible&&dt>0?room?.restSound:null)
  if(room)climate(room,inside&&audible?1:0,free,remark)
  const {x:left,y:right}=drive.opened.value
  const open=Math.min(1,(left+right)*.62),cabin=inside?1:0
  for(const {gain,low,closed,cutoff,leak,reflected} of paths){
   const wall=cabin*(1-open*.88*leak)
   const rest=cabin*(room?.sleep||0)
   soften(gain.gain,(1-wall*(1-closed))*(1-.39*rest))
   soften(low.frequency,Math.min(ac.sampleRate*.48,(cutoff+(21000-cutoff)*(1-wall)**2)*(1-.58*rest)))
   soften(reflected.gain,wall*.083)
  }
  const rain=U.rain.value,force=.48+.52*U.gustPower.value+Math.abs(v)*.031
  draft[0](cabin*left*force*.086,610+480*force)
  draft[1](cabin*right*force*.086,780+430*force)
  const change=left+right
  const motion=drive.slide.some(u=>u>0&&u<1)
  if(motion&&change!==previous)regulator(cabin*.014,change>previous?212:186)
  else if(!motion)regulator(0)
  previous=change
  slider(motion?.093*cabin:0)
  roof(.068*cabin*rain*(1-.44*open),1540+470*U.squall.value)
  const pitch=48+1.76*Math.abs(v)
  hull(.074*cabin*rpm,pitch*1.82)
  diesel(.022*cabin*rpm,pitch)
  blade(.056*drive.speed*(cabin+.038)*(1-.36*rain),425+330*drive.speed)
  if(cabin&&audible&&dt>0){
   if(lastFlip!==drive.reversal){
    knock(motor,341,.095,.118,.12)
    knock(motor,812,.048,.075,-.16,.034)
   }
   if(lastLimit!==drive.limit){
    knock(deck,460,.26,.13)
    knock(deck,152,.067,.19,0,.008,true)
   }
   drop-=dt*rain
   if(drop<=0&&rain>.02){
    const side=Math.random()*1.7-.85
    if(Math.random()>(side<0?left:right)*.78)
     knock(storm,1240+Math.random()*2810,.018+Math.random()*.038,.082,side)
    drop=.026+Math.random()*.127
   }
  }
  lastFlip=drive.reversal;lastLimit=drive.limit
 }
 return {exterior,update,click,cup}
}

