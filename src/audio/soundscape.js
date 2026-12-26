import containerImpact from '../../assets/audio/impact-container.ogg'
import drumImpact from '../../assets/audio/impact-drum.ogg'
import crateImpact from '../../assets/audio/impact-crate.ogg'
import collisionSound from '../../assets/audio/hull-hit.ogg'
import {cruise} from '../ship/machinery.js'
import rolls from '../../assets/audio/darwin.ogg'
import claps from '../../assets/audio/storm-claps.ogg'
import surf from '../../assets/audio/surf.ogg'
import breakers from '../../assets/audio/bow-breakers.ogg'
import {waterLoop} from './water-audio.js'
import showers from '../../assets/audio/showers.ogg'
import seffle from '../../assets/audio/seffle.ogg'
import starting from '../../assets/audio/diesel-starting.ogg'
import cranking from '../../assets/audio/diesel-cranking.ogg'
import stopping from '../../assets/audio/diesel-stopping.ogg'
import windlass from '../../assets/audio/windlass.ogg'
import seabed from '../../assets/audio/seabed.ogg'
import surge from '../../assets/audio/diesel-rev.ogg'
import idle from '../../assets/audio/diesel-idle.ogg'
import {airPockets} from '../ui/immersion.js'
import reel from '../../assets/audio/deck-winch.ogg'
import recording from '../../assets/audio/thunder.ogg'
// Thunder Claps by Jonathan Hunt, CC BY-SA 4.0. See AUDIO-CREDITS.md.
export function thunderPlayer(ac,master){
 const buffers=[],recent=[]
 const ready=Promise.all([recording,claps,rolls].map((bytes,i)=>ac.decodeAudioData(bytes.slice().buffer).then(b=>buffers[i]=b)))
 // Offsets include only the short lead-in to the first report. The
 // distance delay has already elapsed in the simulation when play runs.
 const takes=[[0,3.71,12.9,.78],[1,.238,8.68,1.2],[1,9.067,8.84,1.27],
  [1,18.083,8.8,1.16],[1,27.132,8.77,1.85],[1,36.056,8.84,1.09],
  [1,45.16,8.74,1.28],[1,54.087,8.81,1.1],[2,.94,13.85,1.05],
  [0,11.485,8.9,1.48],[0,16.338,7.89,1.54]]
 const types={close:[2,5,7,0],fork:[0,2,5,7],single:[2,3,5,6,7],sheet:[3,4,8,9,10],horizon:[1,4,8,9,10]}
 function play(distance,pan,kind,rollTime=.36){
  const proximity=1/(1+distance/310),close=kind==='close'
  const available=(types[kind]||types.single).filter(i=>buffers[takes[i][0]])
  if(!available.length)return
  const choices=available.filter(i=>!recent.includes(i))
  const index=choices.length?choices[Math.floor(Math.random()*choices.length)]:available.find(i=>i!==recent.at(-1))??available[0]
  recent.push(index);if(recent.length>3)recent.shift()
  const [id,start,length,level]=takes[index],buffer=buffers[id]
  const source=ac.createBufferSource(),filter=ac.createBiquadFilter(),g=ac.createGain(),p=ac.createStereoPanner()
  const rate=.83+.12*proximity+Math.random()*.087
  const now=ac.currentTime,end=now+length/rate
  const cutoff=490+16800/(1+(distance/381)**2)
  const peak=level*1.44*proximity
  source.buffer=buffer
  source.playbackRate.value=rate
  filter.type='lowpass';filter.Q.value=-3
  filter.frequency.setValueAtTime(cutoff,now)
  filter.frequency.setTargetAtTime(340+cutoff*.21,now+.093+.18*(1-proximity),.78)
  p.pan.setValueAtTime(pan*(.49+.34*proximity),now)
  p.pan.setTargetAtTime(pan*.17,now+.19,.97)
  g.gain.setValueAtTime(0,now)
  g.gain.linearRampToValueAtTime(peak*(close?1.1:1),now+(close?.005:.018+.13*(1-proximity)**2))
  g.gain.setTargetAtTime(peak*.67,now+.17,.36)
  g.gain.setTargetAtTime(0,end-3.55,.72)
  source.connect(filter).connect(g).connect(p).connect(master)
  // The high channel and diffuse return have different path lengths.
  // Let the low end spread out after the short, directional attack.
  const flank=pan<0?-1:1
  function tail(delay,hz,gain,direction){
   const path=ac.createDelay(2),low=ac.createBiquadFilter(),vol=ac.createGain(),stereo=ac.createStereoPanner()
   path.delayTime.value=delay
   low.type='lowpass';low.frequency.value=hz;low.Q.value=-2
   vol.gain.value=gain
   stereo.pan.value=direction
   g.connect(path).connect(low).connect(vol).connect(stereo).connect(master)
  }
  tail(.028+rollTime*.38,184+243*proximity,.28,pan*.39-.21*flank)
  tail(.089+rollTime,125+86*proximity,.225,-.51*flank)
  tail(.32+rollTime*1.29,108,.143,.42*flank)
  source.start(now,start,length)
 }
 play.ready=ready
 return play
}
export function soundscape(ac,master,impactOutput=master,channels={}){
 const ambience=ac.createGain()
 ambience.connect(master)
 const {motor=ambience,deck=ambience,storm:weather=ambience}=channels
 const clips=new Map()
 function loadClip(bytes){
  if(!clips.has(bytes))clips.set(bytes,ac.decodeAudioData(bytes.slice().buffer))
  return clips.get(bytes)
 }
 // Keep the steady wash separate from the individual breaking waves.
 // Crossfade the end into the start to avoid a hard cut at the loop point.
 const shore=loadClip(surf)
 const calm=shore.then(b=>waterLoop(ac,b,1.18,10.47,18.14))
 const offshoreLoop=shore.then(b=>waterLoop(ac,b,1.8,0,37.25))
 function loop(clip,pan,destination=ambience){
  const src=ac.createBufferSource(),gain=ac.createGain(),filter=ac.createBiquadFilter(),pos=ac.createStereoPanner()
  gain.gain.value=0;filter.Q.value=-3
  src.connect(filter).connect(pos).connect(gain).connect(destination)
  clip.then(buf=>{
   src.buffer=buf;src.loop=true;src.start(0,Math.random()*buf.duration)
  })
  return (volume,rate,cutoff,direction=pan)=>{
   const now=ac.currentTime
   gain.gain.setTargetAtTime(volume,now,.19)
   src.playbackRate.setTargetAtTime(rate,now,.28)
   filter.frequency.setTargetAtTime(cutoff,now,.24)
   pos.pan.setTargetAtTime(direction,now,.15)
  }
 }
 const propeller=loop(loadClip(seffle),0,motor),wash=loop(calm,0),swell=loop(offshoreLoop,0)
 const rainL=loop(loadClip(showers),-.71,weather),rainR=loop(loadClip(showers),.71,weather)
 const scuppers=[loop(calm,-.65),loop(calm,.65)]
 let water,breaking,lastWave=-1
 shore.then(b=>water=b)
 loadClip(breakers).then(b=>breaking=b)
 // Onsets in surf.ogg, grouped by strength. Avoid replaying the last two.
 const impacts=[[2.61,2.14],[18.51,2.08],[24.61,1.86],[29.41,2.36],[33.48,2.35],[6.11,1.53],[21.05,1.59],[27.61,1.55],[4.95,1.08]]
 const recent=[]
 function splash(at,energy,pan,near,side,destination=ambience){
  if(!water)return
  const pool=impacts.filter((cut,i)=>(i<5)===(energy>.52)&&!recent.includes(cut))
  const cut=pool[Math.floor(rnd()*pool.length)]
  recent.push(cut);if(recent.length>2)recent.shift()
  const [start,len]=cut,src=ac.createBufferSource(),gain=ac.createGain(),pos=ac.createStereoPanner()
  const rate=(side?1.16:1.01)-energy*.24+rnd()*.14
  const end=at+len/rate
  src.buffer=water;src.playbackRate.value=rate
  const filter=band('lowpass',1600+near*7200,-3)
  filter.frequency.setValueAtTime(filter.frequency.value,at)
  filter.frequency.exponentialRampToValueAtTime(1100+near*1500,end)
  pos.pan.setValueAtTime(pan,at);pos.pan.linearRampToValueAtTime(pan*.43,end)
  const volume=(.28+energy*1.02)*near*(side?.72:1)
  gain.gain.setValueAtTime(0,at)
  gain.gain.linearRampToValueAtTime(volume,at+.06)
  gain.gain.linearRampToValueAtTime(volume*.82,at+.23)
  gain.gain.linearRampToValueAtTime(volume*.23,at+(end-at)*.68)
  gain.gain.linearRampToValueAtTime(0,end-.01)
  src.connect(filter).connect(pos).connect(gain).connect(destination)
  src.start(at,start,len)
 }
 // The bow pushes a sheet of water along the hull. Use one take per
 // entry, with the pressure front and its falling spray kept together.
 function bowWave(time,hit,pan,near){
  if(!breaking||hit<.48)return splash(time,hit,pan,near,false)
  const index=lastWave=(lastWave+1+Math.floor(rnd()*2))%3
  const rate=1.05-.26*hit+.11*rnd(),length=3.75
  const src=ac.createBufferSource(),pos=ac.createStereoPanner(),gain=ac.createGain()
  const filter=band('lowpass',1950+near*4700,-3)
  const end=time+length/rate,level=near*(.16+.68*hit)
  src.buffer=breaking;src.playbackRate.value=rate
  pos.pan.setValueAtTime(pan,time)
  pos.pan.linearRampToValueAtTime(-pan*.3,end)
  filter.frequency.setValueAtTime(filter.frequency.value,time)
  filter.frequency.exponentialRampToValueAtTime(1140+near*700,end)
  gain.gain.setValueAtTime(0,time)
  gain.gain.linearRampToValueAtTime(level,time+.14)
  gain.gain.linearRampToValueAtTime(level*.67,time+1.1)
  gain.gain.linearRampToValueAtTime(0,end-.01)
  src.connect(filter).connect(pos).connect(gain).connect(ambience)
  src.start(time,index*length,length)
 }
 const rnd=Math.random, sr=ac.sampleRate
 const noise=ac.createBuffer(1,sr*9,sr),data=noise.getChannelData(0)
 for(let i=0;i<data.length;i++)data[i]=rnd()*2-1
 function bus(pan,destination=ambience){
  const g=ac.createGain(),p=ac.createStereoPanner()
  p.pan.value=pan;g.gain.value=0;g.connect(p).connect(destination)
  return g
 }
 function band(type,f,q){
  const node=ac.createBiquadFilter()
  node.type=type;node.frequency.value=f;node.Q.value=q
  return node
 }
 function bed(f,q,pan,destination){
  const src=ac.createBufferSource(),filter=band('bandpass',f,q),g=bus(pan,destination)
  src.buffer=noise;src.loop=true
  src.connect(filter).connect(g);src.start(0,rnd()*8)
  return (hz,level,smoothing=.18)=>{
   filter.frequency.setTargetAtTime(hz,ac.currentTime,smoothing)
   g.gain.setTargetAtTime(level,ac.currentTime,smoothing)
  }
 }
 const sides=[-1,1].map(k=>({k,air:bed(370,.77,k*.72),sea:bed(800,.68,k*.64),rain:bed(4800,.52,k*.89,weather)}))
 const low=bed(99,1.8,0,motor),whistle=bed(700,9,-.28)
 const machinery=[1,2,3,5,7].map((h,i)=>{
  const osc=ac.createOscillator(),gain=bus(0,motor);osc.connect(gain);osc.start()
  return (freq,load)=>{
   osc.frequency.setTargetAtTime(freq*h,ac.currentTime,.145)
   gain.gain.setTargetAtTime(load*[.11,.057,.033,.011,.006][i],ac.currentTime,.11)
  }
 })
 function burst(at,hz,end,q,amount,duration,pan,attack=.007,destination){
  const s=ac.createBufferSource(),f=band('bandpass',hz,q),g=bus(pan,destination)
  s.buffer=noise;s.connect(f).connect(g)
  f.frequency.setValueAtTime(hz,at);f.frequency.exponentialRampToValueAtTime(end,at+duration)
  g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(amount,at+attack)
  g.gain.exponentialRampToValueAtTime(.00001,at+duration)
  s.start(at,rnd()*6,duration+.02)
 }
 // A flexing joint slips in a short series of irregular, resonant knocks.
 function groan(at,stress,pan){
  const f=130+rnd()*158
  burst(at,f*.57,f*.42,4,.87*stress,1.28,pan,.12,motor)
  for(let i=0;i<13;i++){
   const k=i/13,start=at+.024*i+.36*k*k+.012*rnd()
   const pitch=f*(1+.48*k+.08*rnd())
   const force=(.16+Math.sin(k*Math.PI))*(.45+rnd()*.55)*stress
   burst(start,pitch,pitch*.87,13,force*1.17,.155,pan,.007,motor)
   burst(start,pitch*3.24,pitch*2.59,8,force*.32,.092,pan,.002,motor)
  }
 }
 let creak=1.45,slam=.15,prev=0,pat=0,rise=0,drain=0,rev=31,sideDelay=.3,lean=0
 let bowClear=true
 const motorSounds={}
 const pockets=airPockets(ac)
 const payingOut=loadClip(windlass),bottom=loadClip(seabed)
 let chainLinks
 payingOut.then(buffer=>chainLinks=buffer)
 for(const [mode,clip] of Object.entries({starting,cranking,stopping,surge,idle,reel})){
  loadClip(clip).then(buffer=>motorSounds[mode]=buffer)
 }
 let hullHit
 loadClip(collisionSound).then(buffer=>hullHit=buffer)
 const cargoClips={}
 for(const [name,bytes] of Object.entries({container:containerImpact,drum:drumImpact,crate:crateImpact})){
  loadClip(bytes).then(buffer=>cargoClips[name]=buffer)
 }
 const ready=Promise.all([calm,offshoreLoop,...clips.values()])
 function mix({dt,t,v,acceleration,impact,roll,vr,vp,az,windAz=az,gustPower,storm,rain,zoom,shock,runoff,squall,bank,port=0,starboard=0,anchored=false,slaps,power=1}){
  if(!dt)return
  const time=ac.currentTime,near=Math.min(1,40/zoom),load=Math.abs(v)/cruise
  const stress=Math.min(1,Math.abs(vr)*4+Math.abs(vp)*5+Math.abs(roll)*1.8+impact*.24)
  const flex=.45+stress*.62
  ambience.gain.setTargetAtTime(1-.49*shock,time,shock>.5?.065:.35)
  const along=Math.sin(az),across=Math.cos(az)
  const force=Math.min(1,impact*.68)
  const target=anchored?0:power*Math.min(1.42,Math.max(0,load+.14*acceleration))
  rev+=(28+target*22-rev)*(1-Math.exp(-dt*2.7))
  const throttle=(rev-28)/22
  const proximity=Math.sqrt(near)
  const gust=gustPower??(.5+.26*Math.sin(t*.74+Math.sin(t*.36))+.19*Math.sin(t*.32+1.4)+.05*Math.sin(2.18*t))
  const crosswind=Math.cos(windAz-.32)
  const wind=storm*(.41+.71*gust)+.24*squall
  const side=starboard-port
  const pulse=Math.min(1,Math.abs(side-lean)*2.5)
  lean+=(side-lean)*(1-Math.exp(-dt*3))
  drain=Math.max(runoff,drain*Math.exp(-dt*1.35))
  propeller(power*(.33+.56*throttle)*near, .43+.26*power+.41*throttle+.005*Math.sin(t*2.47),710+near*(970+1850*throttle)-bank*320,-.56*along)
  wash((.36+.72*load+.24*force)*proximity,.87+.18*load,1950+near*3400,.52*along+.17*across*side)
  swell(.16+.15*storm+.065*gust,.78+.042*storm,1240+1080*gust,-.24*Math.cos(az+1.14))
  for(let i=0;i<2;i++){
   const sign=i*2-1
   scuppers[i]((.64*drain+.16*load+.27*(i?starboard:port))*near,1.08+.12*i,1800+near*3160,sign*.78*across)
  }
  const sheet=rain*(.26+.19*squall+.065*gust+.16*gust*squall)
  rainL(sheet*(1+.18*crosswind*squall),.963,9200-3100*bank)
  rainR(sheet*(1-.18*crosswind*squall),1.037,10500-4100*bank)
  for(const tone of machinery)tone(rev*(.55+.45*power)+.15*Math.sin(t*3.7),power*.194*near*(.48+.58*throttle+.044*Math.sin(t*6.31)))
  low(67+load*23,power*(.16+.20*load))
  whistle(430+wind*151+gust*41,.018*wind*wind)
  for(const {k,air,sea,rain:shower} of sides){
   const local=gust+.16*k*Math.cos(az+.47*t)
   air(173+wind*204+local*129,(.081+.17*wind)*(.91-.23*k*crosswind))
   sea(610+740*load,.016+load*.029+local*.018+.012*force,.23)
   shower(3870+local*1080,rain*(.012+.012*local))
  }
  pat+=dt*rain*(5+12*squall)
  while(pat>=1){
   pat--;const f=1250+rnd()*5300
   burst(time+rnd()*.026,f,f*.58,2+rnd()*4,(.02+.056*rnd())*near,.025+rnd()*.068,rnd()*2-1,.001,weather)
  }
  creak-=dt*(.32+stress)
  if(creak<=0&&stress>.29){
   groan(time,flex*near*.61,Math.cos(az)*.6*(vr>0?1:-1))
   creak=2.55+rnd()*4.78
  }
  // Respond to increasing immersion, never retrigger while buried.
  slam-=dt;sideDelay-=dt
  rise+=(Math.max(0,(impact-prev)/dt)-rise)*(1-Math.exp(-dt*12))
  const flank=slaps?Math.max(slaps.x,slaps.y,slaps.z):0
  if(impact<.075)bowClear=true
  if(bowClear&&slam<=0&&impact>.18&&rise>.42&&impact>prev){
   const pan=along*.68+across*side*.28
   const hit=Math.min(1,.13+rise*.22+force*.38+load*.13)
   bowWave(time,hit,pan,proximity)
   bowClear=false
   slam=1.06+hit*.75
   sideDelay=.83
  }else if(sideDelay<=0&&flank>.58&&slam<.42){
   const direction=flank===slaps.z?-.7*along:(slaps.y>slaps.x?.72:-.72)*across
   splash(time,.36+.47*flank,direction,near,true)
   slam=Math.max(slam,.32)
   sideDelay=1.1+rnd()*.97
  }else if(sideDelay<=0&&pulse>.52&&Math.abs(side)>.32&&slam<.42){
   splash(time,.18+.28*pulse,.77*across*Math.sign(side)+.32*along,near,true)
   slam=Math.max(slam,.25)
   sideDelay=1.12+rnd()*.93
  }
  prev=impact
 }
 mix.ready=ready
 const tails=[]
 function afterStart(buffer,delay,gain,revving){
  if(!buffer)return
  const src=ac.createBufferSource(),out=bus(-.08,motor),at=ac.currentTime+delay
  src.buffer=buffer
  src.connect(out)
  out.gain.setValueAtTime(0,at)
  out.gain.linearRampToValueAtTime(gain,at+.38)
  if(revving){
   src.playbackRate.setValueAtTime(.68,at)
   src.playbackRate.linearRampToValueAtTime(1.13,at+1.22)
   src.playbackRate.linearRampToValueAtTime(.84,at+3.86)
   out.gain.setValueAtTime(gain,at+1.38)
   out.gain.linearRampToValueAtTime(0,at+5.8)
  }
  src.start(at);tails.push({src,out})
 }
 let cable=null
 mix.winch=(elapsed,duration=10,motion={},az=0)=>{
  const pan=(motion.side||-1)*.48*Math.cos(az)+.22*Math.sin(az)
  const pull=motion.tension||0
  if(cable&&(elapsed===null||duration!==cable.duration||elapsed<cable.elapsed)){
   const {src,out,clutch}=cable,at=ac.currentTime
   out.gain.cancelAndHoldAtTime(at)
   out.gain.linearRampToValueAtTime(0,at+.09)
   src.stop(at+.1);clutch?.stop(at+.05);cable=null
  }
  if(motion.latch&&elapsed!==null){
   // Bite of the jaws, then a shorter click as the bridle takes up.
   burst(ac.currentTime,2800,490,1.45,.61,.088,pan,.002,deck)
   resonance(ac.currentTime,391,358,.058,.34,pan)
   burst(ac.currentTime+.084,1440,523,2.5,.49,.127,pan,.004,deck)
  }
  if(cable){
   cable.elapsed=elapsed
   const now=ac.currentTime
   cable.pan.pan.setTargetAtTime(pan,now,.08)
   cable.filter.frequency.setTargetAtTime(2950+1400*pull,now,.12)
   cable.out.gain.setTargetAtTime(.66+.49*pull,now,.1)
   cable.src.playbackRate.setTargetAtTime(1.04-.19*pull+.044*Math.sin(elapsed*4.1),now,.12)
   return
  }
  if(elapsed===null||!motorSounds.reel)return
  const at=ac.currentTime,src=ac.createBufferSource(),out=ac.createGain(),pos=ac.createStereoPanner()
  pos.pan.value=pan;out.connect(pos).connect(deck)
  const engagement=elapsed<.15
  const filter=band('lowpass',3600,-2)
  src.buffer=motorSounds.reel
  // Sustain the working part of the cable during longer automatic hauls.
  src.loop=duration>src.buffer.duration
  src.loopStart=1.6;src.loopEnd=Math.min(9.4,src.buffer.duration-.12)
  const offset=src.loop&&elapsed>=src.loopEnd?
   src.loopStart+(elapsed-src.loopStart)%(src.loopEnd-src.loopStart):elapsed
  src.playbackRate.setValueAtTime(1.04-.19*pull,at)
  out.gain.setValueAtTime(0,at)
  out.gain.linearRampToValueAtTime(.67,at+.045)
  src.connect(filter).connect(out);src.start(at,offset)
  cable={src,out,filter,pan:pos,duration,elapsed}
  const active=cable
  if(engagement)payingOut.then(buffer=>{
   if(active!==cable)return
   const clutch=active.clutch=ac.createBufferSource(),click=bus(pan,deck)
   clutch.buffer=buffer;clutch.playbackRate.value=.85
   click.gain.setValueAtTime(.33,ac.currentTime)
   click.gain.exponentialRampToValueAtTime(.001,ac.currentTime+.86)
   clutch.connect(click);clutch.start(ac.currentTime,.025,.79)
  })
 }
 // Draw bolts, the first short stroke of the ram, then the gasket seating.
 mix.hatch=open=>{
  const at=ac.currentTime
  burst(at,open?1510:382,493,1.35,.22,.136,0,.004,deck)
  resonance(at+.02,open?278:151,open?187:90,.087,.33,0,.004,deck)
  if(open)burst(at+.12,510,960,.65,.104,.79,0,.12,deck)
  else burst(at+.091,1180,460,1.88,.154,.143,.03,.003,deck)
 }
 // The gasket releases pressure just as the leaves part or meet. A
 // narrow high jet fades into the wider, lower sound of escaping air.
 mix.vent=opening=>{
  const at=ac.currentTime,level=opening?1:.68
  burst(at,5130,1970,.81,.112*level,.91,-.14,.048,deck)
  burst(at+.066,2820,870,.58,.094*level,1.31,.13,.144,deck)
  burst(at+.139,1370,531,.94,.051*level,.99,-.03,.186,deck)
 }
 mix.stowed=pan=>{
  const at=ac.currentTime
  resonance(at,126,65,.092,.28,pan,.008,deck)
  burst(at+.011,525,166,1.34,.18,.25,pan,.004,deck)
  burst(at+.092,1420,738,1.7,.065,.15,pan,.002,deck)
 }
 mix.unload=()=>{
  if(!motorSounds.reel)return
  const src=ac.createBufferSource(),out=bus(0,deck),at=ac.currentTime
  src.buffer=motorSounds.reel;src.playbackRate.value=.92+rnd()*.16
  out.gain.setValueAtTime(0,at)
  out.gain.linearRampToValueAtTime(.56,at+.035)
  out.gain.exponentialRampToValueAtTime(.001,at+.43)
  src.connect(out);src.start(at,.12,.54)
 }
 mix.overboard=(pan,scale=1)=>splash(ac.currentTime,.52*scale,pan,.58+.31*scale,true,deck)
 // A short latch and sliding lid, on the same side as the hold panel.
 // Retire the previous tail when the player reverses the motion quickly.
 let lid
 mix.hold=(open,volume)=>{
  const at=ac.currentTime,pan=.3
  lid?.gain.setTargetAtTime(0,at,.009)
  lid=ac.createGain()
  lid.gain.value=(open?.67:.36)*volume
  lid.connect(channels.menu||deck)
  const latch=open?at:at+.13
  burst(latch,1840,740,1.8,.53,.11,pan,.001,lid)
  burst(latch+.033,open?2950:1080,610,2,.37,.12,pan,.002,lid)
  resonance(latch,open?391:241,open?359:182,.079,.2,pan,.002,lid)
  if(open){
   detail(cargoClips.drum,at+.028,0,.21,1.65,.24,1970,pan,.003,.87,lid)
   detail(motorSounds.reel,at+.042,.115,.38,1.18,.78,3300,pan,.011,.72,lid)
   burst(at+.044,490,1190,1.1,.34,.4,pan,.062,lid)
  }else{
   burst(at,1140,435,.82,.28,.22,pan,.025,lid)
   detail(cargoClips.crate,at+.086,0,.3,.87,.37,2110,pan,.002,.85,lid)
   resonance(at+.091,133,70,.15,.36,pan,.005,lid)
  }
 }
 // A timber case settles, then its catch snaps shut. Keep the weight
 // low and short so the winch and radio still read over the receipt.
 mix.pickup=()=>{
  const at=ac.currentTime+.025,pan=.26,rate=.92+.12*rnd()
  detail(cargoClips.crate,at,0,.29,rate,.45,2660,pan,.002,.8)
  burst(at,288,91,1.3,.56,.28,pan,.004,deck)
  resonance(at,128*rate,73,.084,.32,pan,.006)
  const latch=at+.092+.019*rnd()
  detail(motorSounds.reel,latch,.12,.23,1.22*rate,.39,4030,pan,.002,.87)
  burst(latch,2030,810,1.7,.31,.11,pan,.001,deck)
  burst(latch+.033,852,330,2,.26,.13,pan,.002,deck)
 }
 // The restart ring winds up while the simulation and its mixer are paused.
 let winding
 mix.restartCue=(cue,duration,volume)=>{
  const at=ac.currentTime
  winding?.gain.setTargetAtTime(0,at,.007)
  winding=null
  if(cue==='cancel'||!volume)return
  const out=ac.createGain()
  out.gain.value=volume
  out.connect(channels.menu||deck)
  if(cue==='done'){
   // The latch drops, followed by a short two-note brass ping.
   detail(cargoClips.crate,at,0,.18,.86,.29,2400,0,.002,.85,out)
   resonance(at,154,51,.13,.29,0,.004,out)
   burst(at+.025,2200,600,1.6,.24,.106,0,.002,out)
   resonance(at+.027,446,440,.048,.34,-.08,.005,out)
   resonance(at+.102,663,660,.041,.35,.08,.006,out)
   return
  }
  winding=out
  detail(motorSounds.reel,at,.12,duration*.75,.75,.2,1250,0,.08,.22,out)
  burst(at,175,740,2,.21,duration,0,duration*.89,out)
  // Accelerating pawl clicks, with a slightly heavier fourth beat.
  for(let i=0;i<18;i++){
   const u=i/18,hit=at+duration*u*(1.55-.55*u)
   const weight=i%4===0?1:.67
   burst(hit,1520+u*1300,570,2,.26*weight,.068,0,.001,out)
   resonance(hit,310+u*270,182,.046*weight,.115,0,.002,out)
  }
 }
 mix.escapeCue=(cue,step=1)=>{
  const at=ac.currentTime
  if(cue==='danger'){
   // The pawl slips. A descending scrape leaves room for two heartbeats.
   detail(chainLinks,at,.18,.34,.78,.26,1850,-.12,.003,.83,impactOutput)
   burst(at,880,127,2.1,.39,.42,0,.005,impactOutput)
   detail(cargoClips.container,at,.08,.65,.76,step===2?.52:.32,630,0,.006,.8,impactOutput)
   for(const offset of [0,.19]){
    resonance(at+offset,offset?90:106,45,offset?.14:.22,.43,0,.014,impactOutput)
    burst(at+offset,170,54,1.2,.62,.45,0,.014,impactOutput)
   }
   return
  }
  // A solid downstroke, then the chain catches on the rebound. Each
  // pull tightens the links a little faster as the hull takes the load.
  const free=cue==='free',load=step/5,rate=.82+.36*load+.04*rnd()
  detail(cargoClips.crate,at,.008,.144,rate,.54,3200,0,.001,.81,impactOutput)
  resonance(at,166+24*load,48,.24+.07*load,.35,0,.003,impactOutput)
  burst(at+.004,361,83,1.1,.68,.28,0,.005,impactOutput)
  const catchAt=at+.078-.028*load
  detail(chainLinks,catchAt,.018,free?.5:.17,rate,.29,4400,.09,.002,.78,impactOutput)
  resonance(catchAt,685*rate,663*rate,.056,.21,.08,.002,impactOutput)
  if(free){
   detail(hullHit,at+.085,0,.57,.86,.34,1550,-.09,.006,.9,impactOutput)
   resonance(at+.096,99,39,.21,.78,0,.01,impactOutput)
   burst(at+.11,950,210,.74,.29,.72,.14,.042,impactOutput)
  }
 }
 // Short modes of a struck panel. Use a separate envelope per resonant band.
 function resonance(at,hz,end,level,duration,pan,attack=.004,destination=deck){
  const osc=ac.createOscillator(),out=bus(pan,destination)
  osc.frequency.setValueAtTime(hz,at)
  osc.frequency.exponentialRampToValueAtTime(end,at+duration)
  out.gain.setValueAtTime(0,at)
  out.gain.linearRampToValueAtTime(level,at+attack)
  out.gain.exponentialRampToValueAtTime(.0001,at+duration)
  osc.connect(out);osc.start(at);osc.stop(at+duration+.01)
 }
 // Short, windowed excerpts of the original recordings. The decay of each
 // material remains audible when a second, glancing contact follows it.
 function detail(buffer,at,offset,length,rate,volume,cutoff,pan,attack=.004,fade=0,destination=deck){
  if(!buffer||offset>=buffer.duration)return
  const src=ac.createBufferSource(),out=bus(pan,destination)
  src.buffer=buffer;src.playbackRate.value=rate
  length=Math.min(length,buffer.duration-offset)
  const end=at+length/rate
  out.gain.setValueAtTime(0,at)
  out.gain.linearRampToValueAtTime(volume,at+attack)
  if(fade){
   out.gain.setValueAtTime(volume,Math.max(at+attack,end-length*fade/rate))
   out.gain.linearRampToValueAtTime(0,end)
  }else{
   out.gain.setValueAtTime(volume,end-Math.min(.28,length*.29/rate))
   out.gain.exponentialRampToValueAtTime(.0001,end)
  }
  src.connect(band('lowpass',cutoff,-2)).connect(out)
  src.start(at,offset,length)
 }
 mix.cargoHit=(kind,power,pan)=>{
  const at=ac.currentTime,p=Math.max(.08,Math.min(1,power))
  const heavy=kind==='container',drum=kind==='drum'
  const tone=.88+.14*rnd()+.05*p
  const gain=(.18+.82*p)*(heavy?.57:drum?.81:.91)
  detail(cargoClips[kind],at,0,2.8,tone,gain,1230+7800*p,pan,.001)
  // Force through the hull, followed by flexing steel, a hollow shell or
  // two short knocks at the fasteners of a timber crate.
  burst(at,heavy?193:293,61,1.17,1.3*p,heavy?.54:.24,pan,.003,deck)
  if(heavy){
   resonance(at,76*tone,49,.154*p,.96,pan,.009)
   burst(at+.046,742,122,6,.74*p,.69,pan,.023,deck)
   detail(cargoClips.container,at+.15+.073*rnd(),.021,.62,.65+.12*rnd(),.19*p,1340,pan*.85)
   for(let j=0;j<4;j++)burst(at+.078+j*.048+rnd()*.021,2200+940*rnd(),694,4,.38*p,.13,pan,.003,deck)
  }else if(drum){
   resonance(at,166*tone,148*tone,.132*p,.76,pan)
   resonance(at+.031,398*tone,386*tone,.05*p,.37,pan)
   detail(cargoClips.drum,at+.17+.069*rnd(),0,.34,1.2,.23*p,3100,pan)
  }else{
   for(const delay of [.044,.118]){
    detail(cargoClips.crate,at+delay+rnd()*.027,0,.24,.76+.53*rnd(),.29*p,2900,pan)
    burst(at+delay,1680,322,3,.38*p,.12,pan,.002,deck)
   }
  }
  splash(at+.048,.28+.36*p,pan,.36+.42*p,true,deck)
 }
 // The existing field recording supplies the surface detail. Filter out
 // more of the splash as the source moves under the water.
 function washAt(at,pan,volume,rate,cutoff){
  const [offset,length]=impacts[Math.floor(rnd()*impacts.length)]
  detail(water,at,offset,length,rate*(.94+.12*rnd()),volume,cutoff,pan,.091,.81)
 }
 function vent(at,pan,size,last){
  const rate=(.91+.22*rnd())/size
  const level=Math.min(1,size)
  const pocket=last?pockets.release:pockets.inlet
  detail(pocket,at,0,1.97,rate,level*(last?.34:.156),last?2120:3150,pan,.024,.55)
  // The inward rush has a wide, rough attack. Only a muffled return
  // remains after the last pocket, with no pitched downward sweep.
  washAt(at+.04,pan,level*(last?.335:.30),rate*(last?.79:.97),last?2100:5300)
  if(last){
   burst(at,124,82,.78,.7*level,1.06,pan,.129,deck)
   burst(at+.13,360,205,.9,.39*level,.72,pan,.068,deck)
   detail(pockets.inlet,at+.24,.45,1.32,.74*rate,.105*level,990,pan*.87,.057,.82)
  }else{
   burst(at+.08,250,185,.66,.44*level,1.26,pan,.18,deck)
   detail(pockets.inlet,at+.46,.16,1.77,.76*rate,.099*level,1950,pan*.95,.28,.69)
   // A submerged steel box keeps leaking while the far end is still afloat.
   if(size>=1)detail(pockets.inlet,at+1.08,.09,1.8,.63*rate,.089,1230,pan*.7,.58,.47)
  }
 }
 mix.flood=(kind,event,pan=0)=>{
  const at=ac.currentTime
  const size=kind==='container'?1:kind==='drum'?.66:.54
  if(event==='turn'){
   washAt(at,pan,.76,.78,4120)
   burst(at,182,86,.81,1.26,.63,pan,.041,deck)
   burst(at+.014,1480,312,.82,.55,.76,pan,.028,deck)
   splash(at+.118,.62,pan,.71,true,deck)
  }else if(event==='entry'||event==='air'){
   vent(at,pan,size,event==='air')
  }
 }
 mix.submerge=(kind,pan=0)=>{
  const at=ac.currentTime
  if(kind==='wreck'){
   // Flooding advances across both halves. Water overtakes the groan of
   // stressed plating, with the broadest collapse at the bridge.
   for(const [delay,side] of [[0,-.36],[2.7,.31],[5.6,-.28],[7.6,.38],[9.65,.15]]){
    const start=at+delay
    const size=.97+delay*.036
    for(let j=0;j<5;j++){
     const when=start+rnd()*.37
     const mode=(148+159*rnd())/size
     burst(when,mode,mode*.84,6+6*rnd(),.84*size,.42+.83*rnd(),side,.041,deck)
    }
    burst(start,102,67,1.16,1.26*size,2.4,side,.16,deck)
    washAt(start+.13,side,.69,.84/size,3160)
    vent(start+.48,side,size,delay>5)
   }
   return
  }
  // A soft settling sound at release. The waterline decides when the
  // open end floods and when the trapped air escapes.
  const steel=kind==='container'
  washAt(at,pan,steel?.18:.1,steel?.98:1.21,3150)
  if(steel){
   burst(at+.04,167,144,2.7,.31,.62,pan,.048,deck)
   burst(at+.13,327,306,6,.27,.36,pan,.021,deck)
  }
 }
 mix.ignition=mode=>{
  const at=ac.currentTime
  for(const {src,out} of tails.splice(0)){
   out.gain.cancelAndHoldAtTime(at)
   out.gain.linearRampToValueAtTime(0,at+.18)
   src.stop(at+.19)
  }
  if(mode==='starting'){
   afterStart(motorSounds.surge,1.16,.31,true)
   afterStart(motorSounds.idle,3.56,.78,false)
  }
  burst(at,1400,480,6,.19,.095,-.13,.007,motor)
  if(mode!=='stopping')burst(at+.05,128,415,5,.29,.91,.08,.13,motor)
  if(mode==='starting')burst(at+.91,146,57,2,.81,.48,.1,.007,motor)
  else burst(at+1.13,224,76,3,.36,.23,.13,.007,motor)
  function startMotorClip(){
   if(!motorSounds[mode])return
   const src=ac.createBufferSource(),out=bus(-.1,motor)
   src.buffer=motorSounds[mode]
   src.playbackRate.value=mode==='cranking'?.99+.06*rnd():1
   out.gain.value=mode==='stopping'?.68:1.06
   src.connect(out);src.start(Math.max(at,ac.currentTime))
  }
  if(motorSounds[mode])startMotorClip()
  else ready.then(startMotorClip)
 }
 mix.cough=(side,delay)=>{
  const at=ac.currentTime
  burst(at,112,67,2,.64,.24,side*.2,.007,motor)
  burst(at+delay,134,53,1.4,1.21,.64,side*.21,.022,motor)
  burst(at+delay+.05,481,231,.68,.23,.58,side*.25,.025,motor)
 }
 mix.hullStrike=pan=>{
  const at=ac.currentTime
  if(hullHit){
   const src=ac.createBufferSource(),out=bus(pan*.38,impactOutput)
   src.buffer=hullHit;out.gain.value=.78
   src.connect(out);src.start(at)
  }
  burst(at,140,38,1.8,2.2,1.1,pan,.005,impactOutput)
  burst(at+.03,670,120,4,.55,.48,pan,.007,impactOutput)
  groan(at+.06,.9,pan)
  splash(at+.06,1,pan,1,true)
 }
 let chainSource,chainToken=0
 mix.chain=(mode,offset=0,pull=0)=>{
  const token=++chainToken
  if(chainSource){chainSource.stop();chainSource=null}
  if(mode==='stop')return
  const at=ac.currentTime
  const hit=mode==='bottom',lift=mode==='lift'
  ;(hit?bottom:payingOut).then(buffer=>{
   if(token!==chainToken||offset>=buffer.duration)return
   const src=ac.createBufferSource(),out=bus(-.32,deck)
   src.buffer=buffer
   out.gain.value=hit?1.14+.43*pull:lift?.48:.69
   src.playbackRate.value=hit?1.02-.09*pull:lift?.83:1
   src.connect(out);src.start(ac.currentTime,lift?.57:offset,lift?1.22:buffer.duration-offset)
   chainSource=src
  })
  if(hit){
   burst(at,116,47,1.8,.74+.85*pull,.68,-.27,.006,deck)
   burst(at+.024,430,136,3,.41+.36*pull,.36,-.31,.007,deck)
   if(pull>.35)burst(at+.095,74,39,2.3,.58*pull,.49,-.14,.016,deck)
  }else if(!offset&&!lift){
   burst(at+.32,1730,450,.8,.5,1.32,-.44,.05,deck)
  }
  for(let i=0;i<(hit?5:8);i++){
   const when=at+i*(lift?.074:.051)
   const pitch=760+rnd()*500
   burst(when,pitch,pitch*.82,15,.28,.114,-.35,.001,deck)
  }
 }
 return mix
}
