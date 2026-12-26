// Local mix only. Run with node studio/render-radio.cjs [path to ffmpeg].
const {execFileSync}=require('node:child_process')
const track=require('../assets/data/radio-signal.json')
const rate=44100,ffmpeg=process.argv[2]||'ffmpeg'
const pcm=['-f','f32le','-ar',String(rate),'-ac','1']
function run(args,input){
 args=args.map(arg=>typeof arg==='string'&&arg.endsWith('.ogg')?'assets/audio/'+arg:arg)
 return execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-y',...args],{input,maxBuffer:8e6,windowsHide:true})
}
function read(file,filter){
 const bytes=run(['-i','studio/recordings/'+file,'-af',filter,...pcm,'pipe:1'])
 const data=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.length/4)
 return time=>data[Math.round(time*rate)]||0
}
const voice=read('1797369093595-speech-aa0701d9.mp3',
 'highpass=f=300,lowpass=f=3050,equalizer=f=1700:t=q:w=1.4:g=4,acompressor=threshold=0.039:ratio=4:attack=3:release=86:makeup=2.3')
const hiss=read('1797369095956-effect-43ee2691.mp3','highpass=f=370,lowpass=f=3700')
const door=read('1797369097519-effect-d1f7fe18.mp3','highpass=f=85,lowpass=f=2650')
const out=new Float32Array(rate*15)
let segment=0
const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
for(let i=0;i<out.length;i++){
 const t=i/rate
 while(segment<track.length-2&&t>=track[segment+1][0])segment++
 const [start,a]=track[segment],[end,b]=track[segment+1]
 const signal=a+(b-a)*smooth((t-start)/(end-start))
 const gate=smooth((signal-.12)/.34)
 // The first clatter comes through the bulkhead. The next hit lands
 // in the silence between the whisper and the warning.
 const strike=door((t-7.13)*.91)+door((t-7.21)*.69)*.68
 const echo=door((t-9.34)*.82)*smooth((t-9.34)/.05)*(1-smooth((t-11.9)/.32))
 const boost=1+.42*smooth((t-8.3)/.8)*(1-smooth((t-10.61)/.49))
 const mic=voice(t-.72)*boost+strike*.84+echo*1.14
 const call=.429*Math.tanh(mic*3.98)*gate
 // Crossfade to the receiver's original closing burst at the cut.
 const cross=smooth((t-7.8)/.36)
 const noise=(hiss(t)*(1-cross)+hiss(t-2.75)*cross)*(.28+1.95*(1-signal)**2)
 const squelch=smooth(t/.027)*(1-smooth((t-14.37)/.034))
 out[i]=squelch*(call+.51*Math.tanh(2*noise))
}
run([...pcm,'-i','pipe:0','-af','highpass=f=237,lowpass=f=3430,lowpass=f=3850,equalizer=f=860:t=q:w=1.6:g=2,volume=.94','-c:a','libvorbis','-q:a','6','karayel.ogg'],Buffer.from(out.buffer))
run(['-i','karayel.ogg','-c:a','libmp3lame','-b:a','128k','studio/recordings/karayel-en.mp3'])

// A second, independent distress beacon. Key two SOS groups over the
// original receiver noise without making another synthesis request.
const beacon=new Float32Array(rate*8)
for(let i=0;i<beacon.length;i++){
 const t=i/rate
 const noise=hiss(t+3.55)*(.8+.65*Math.cos(t*3.4)**4)
 beacon[i]=noise*smooth(t/.05)*(1-smooth((t-7.88)/.05))
}
for(const start of [.6,4.18]){
 let at=start
 for(const mark of '...---...'){
  const length=mark==='-'?.375:.125
  for(let i=0;i<length*rate;i++){
   const t=i/rate
   const key=smooth(t/.009)*smooth((length-t)/.014)
   beacon[Math.round(at*rate)+i]+=key*.194*Math.sin(2*Math.PI*742*t)
  }
  at+=length+.125
 }
}
run([...pcm,'-i','pipe:0','-c:a','libvorbis','-q:a','5','beacon.ogg'],Buffer.from(beacon.buffer))

// A submerged return. Broken pings, a mis-tracking tape and a second,
// much slower copy of the words emerge from the receiver noise.
function render(name,duration,sample,filter){
 const samples=new Float32Array(duration*rate)
 for(let i=0;i<samples.length;i++){
  const t=i/rate
  samples[i]=.72*Math.tanh(sample(t))*smooth(t/.03)*smooth((duration-t)/.06)
 }
 run([...pcm,'-i','pipe:0','-af',filter,'-c:a','libvorbis','-q:a','6',name+'.ogg'],Buffer.from(samples.buffer))
}
const tau=2*Math.PI
function ping(t,hz){
 if(t<0)return 0
 const phase=tau*(hz*t+2.8*Math.sin(3*t))
 return smooth(t/.012)*Math.exp(-3.8*t)*(Math.sin(phase)+.23*Math.sin(phase*1.98))
}
function deep(t){
 const phase=tau*(53*t+9*Math.sin(1.24*t)+1.2*Math.sin(3*t))
 return Math.sin(phase)+.48*Math.sin(phase*2.02)+.22*Math.sin(3*phase+.2)+.32*Math.sin(phase*.84)
}
const warning=read('1797372569730-speech-afae3eb4.mp3',
 'highpass=f=260,lowpass=f=3100,equalizer=f=1600:t=q:w=1.4:g=3,acompressor=threshold=.045:ratio=4:attack=3:release=68:makeup=2.3')
render('abyss',3.69,t=>{
 const u=t-.32+.001*Math.sin(31*t)
 const dip=Math.exp(-((t-1.54)**2)/.009)
 const squelch=.29+2.1*dip+1.7*smooth((.38-t)/.22)+1.88*smooth((t-3.19)/.09)
 const tail=smooth((t-3.04)/.05)
 const noise=hiss(t)*(1-tail)+hiss(t+8.22)*tail
 const weak=warning(u)+.18*warning(u-.048)+.08*warning(u-.126)
 return (squelch*noise+1.25*weak*(1-.8*dip)+.07*ping(t-.15,786)+.037*deep(t))*smooth((3.62-t)/.04)
},'highpass=f=155,lowpass=f=3360,acompressor=threshold=.14:ratio=3:makeup=1.3')
run(['-i','abyss.ogg','-c:a','libmp3lame','-b:a','128k','studio/recordings/depth.mp3'])
const call=read('1797373119639-effect-73c9a22c.mp3','highpass=f=34,lowpass=f=1800')
render('underpass',15,t=>{
 const env=smooth(t/3.2)*smooth((14.9-t)/6)
 const pass=t-3.53
 // Carry a higher, slightly detuned resonance through the hull for small speakers.
 const cry=call(pass)*1.12+.64*call(pass*1.73-1.94)+.30*call(pass*.73-.52)
 const resonance=Math.tanh(3.1*cry)*.32+.45*call(pass*1.19-4.63)
 const echo=.44*call(pass*2.52-3.74)+.23*call(pass*1.54-6.36)
 const swell=.061*deep(.85*t)+.033*deep(t+.32)+.14*hiss(.35+t*.68)
 return env*(cry*.83+resonance+echo+swell+door((t-2.6)*.42)*.28)
},'highpass=f=31,lowpass=f=1580,acompressor=threshold=.24:ratio=2:makeup=1.18')
for(const [name,input] of [['watch','1797373121235-speech-036a4969'],['deck','1797373122786-speech-9994d38f']]){
 // Keep both takes in one buffer. Short early reflections put the voices on deck.
 run(['-i','studio/recordings/'+input+'.mp3','-af','highpass=f=105,lowpass=f=8700,aecho=0.94:0.94:38|79|144:0.14|0.08|0.045,acompressor=threshold=.15:ratio=2:makeup=1.25','-ar',String(rate),'-ac','1','-c:a','libvorbis','-q:a','6','crew-'+name+'.ogg'])
}
for(const [name,input,gain] of [['breath','1797373725737-speech-03816a84',2.65],['huge','1797373727706-speech-1d9c30e2',1.4]]){
 run(['-i','studio/recordings/'+input+'.mp3','-af','highpass=f=96,lowpass=f=9200,aecho=.96:.94:38|79|144:.13|.08|.04,acompressor=threshold=.11:ratio=3:attack=4:release=130:makeup='+gain+',alimiter=limit=.88:level=0','-ac','1','-c:a','libvorbis','-q:a','6','crew-'+name+'.ogg'])
}
const diesel=read('1797373723757-effect-8f7fa7c5.mp3','highpass=f=40,lowpass=f=5500')
// Uneven compression strokes slow down when the solenoid releases.
for(const mode of ['starting','cranking','stopping']){
 let phase=.04
 const stop=mode==='stopping',fail=mode==='cranking'
 const duration=stop?1.45:fail?1.38:2.55
 render('diesel-'+mode,duration,t=>{
  const u=t/duration,catching=stop||fail?0:smooth((t-.8)/.18)
  const rpm=stop?1-.86*smooth(u):(.42+.13*smooth(t/.55)+.47*catching)*(fail?1-.75*smooth((u-.68)/.32):1)
  phase+=rpm*(1+.09*Math.sin(phase*59)*(1-catching))/rate
  const chug=.38+.62*Math.pow(.5+.5*Math.cos(phase*59),2)
  const fade=stop?1-smooth((u-.55)/.45):fail?1-smooth((u-.77)/.23):1-smooth((t-1.44)/1.1)
  const stroke=stop?chug:(1-catching)*chug*.69+catching
  return fade*(1.27*diesel(phase)*stroke+.82*diesel(t-.9)*catching)
 },'highpass=f=28,lowpass=f=4200')
}
