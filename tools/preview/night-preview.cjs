const artifact=require('../../tests/artifact.cjs')
const {chromium}=require('playwright'),assert=require('node:assert')
const abyssDemo=process.argv.includes('--abyss')
const radioDemo=abyssDemo||process.argv.includes('--radio')
const cycleDemo=process.argv.includes('--cycle'),lengthSec=cycleDemo?23:abyssDemo?66:radioDemo?42:13
const midnight=radioDemo||process.argv.includes('--midnight')
;(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:1280,height:720}})
await p.addInitScript(()=>{let seed=78293;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)})
let errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});p.on('console',m=>{if(m.type()==='error')console.log(m.text()),errors.push(m.text())})
const body=require('esbuild').buildSync({stdin:{contents:require('fs').readFileSync('src/main.js','utf8').replaceAll('requestAnimationFrame(frame)','').replace('const motor=starter()', 'const motor=starter(()=>.2)').replace('const radio=receiver(', 'const radio=(enable=>receiver(enable,()=>track.length*1000/24))(').replace('const exhaust=engine(', 'const exhaust=window.plumes=engine(')+`
 window.renderAudio=async()=>{
  const rate=44100,len=${lengthSec},ctx=radioBus?.ctx||new OfflineAudioContext(2,len*rate,rate)
  const master=radioBus?.master||ctx.createGain(),limiter=ctx.createDynamicsCompressor()
  limiter.threshold.value=-13;limiter.ratio.value=5;limiter.attack.value=.004
  master.connect(limiter).connect(ctx.destination)
  master.gain.value=.42
  master.gain.setValueAtTime(.42,len-.65)
  master.gain.linearRampToValueAtTime(0,len-.03)
  let hits=0
  const mix=soundscape(ctx,radioBus?.bed||master,master)
  await mix.ready
  const old=ctx.createBufferSource.bind(ctx)
  ctx.createBufferSource=()=>{const src=old();const start=src.start.bind(src)
   src.start=(...args)=>{if(src.buffer.duration>37)hits++;start(...args)}
   return src
  }
  const playMix=f=>{mix(f);if(f.cough)mix.cough(...f.cough);if(f.ignition!==undefined)mix.ignition(f.ignition);if(f.strikePan!==undefined)mix.hullStrike(f.strikePan)}
  playMix(track[0])
  const pauses=track.slice(1).map((f,i)=>ctx.suspend((i+1)/24).then(()=>{playMix(f);return ctx.resume()}))
  const out=await ctx.startRendering()
  await Promise.all(pauses)
  const bytes=new Uint8Array(out.length*4),view=new DataView(bytes.buffer)
  let peak=0,energy=0,stereo=0
  const l=out.getChannelData(0),r=out.getChannelData(1)
  for(let i=0;i<l.length;i++){
   peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]))
   energy+=l[i]*l[i]+r[i]*r[i]
   stereo+=(l[i]-r[i])**2
   view.setInt16(4*i,32767*l[i],true);view.setInt16(4*i+2,32767*r[i],true)
  }
  let raw=''
  for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192))
  return {data:btoa(raw),peak,hits,rms:10*Math.log10(energy/(2*l.length)),stereo:stereo/energy}
 } 
const track=[]
let radioBus
window.startMix=async()=>{
 if(${radioDemo}){
  const ctx=new OfflineAudioContext(2,${lengthSec}*44100,44100)
  const master=ctx.createGain()
  const ready=[]
  const clock={
   get currentTime(){return track.length/24},state:'running',
   createGain:()=>ctx.createGain(),createStereoPanner:()=>ctx.createStereoPanner(),
   createBufferSource:()=>ctx.createBufferSource(),
   decodeAudioData:bytes=>{const result=ctx.decodeAudioData(bytes);ready.push(result);return result}
  }
  ac=clock
  radioBus={ctx,master,bed:serpent.connect(clock,master,radio.connect(clock,master))}
  await Promise.all(ready)
  // Start just before the scheduled call.
  $('rate').value='1'
  $('rate').dispatchEvent(new Event('change'))
  document.body.classList.remove('clean')
  document.body.classList.add('hide')
  $('waves').setAttribute('d','M16 9q3 3 0 6m3-9q6 6 0 12')
 }
 muted=false
 mixSound=f=>track.push(f)
 mixSound.hullStrike=pan=>track.at(-1).strikePan=pan
 mixSound.cough=(...args)=>track.at(-1).cough=args
 mixSound.ignition=on=>track.at(-1).ignition=on
}
window.stats={hits:[0,0,0],range:[3,0],jumps:0,spin:0,weatherStep:0,}
window.tick=(a,b,r)=>{
 az=angle=a;tilt=el=b;zoom=radius=r
 frame(last+1000/24)
 if(strikeAge===0){window.stats.frame=track.length;window.stats.strikes=(window.stats.strikes||0)+1;window.stats.contact=passage.value.w}
 if(passage.value.w>=0)window.stats.maxRoll=Math.max(window.stats.maxRoll||0,Math.abs(roll)*180/Math.PI)
 const peaks=collisions.peaks.toArray()
 if(window.lastSky){
  window.stats.spin=Math.max(window.stats.spin,Math.abs(window.lastSky[0]-U.sidereal.value))
  window.stats.weatherStep=Math.max(window.stats.weatherStep,Math.abs(window.lastSky[1]-U.clearSky.value))
 }
 window.lastSky=[U.sidereal.value,U.clearSky.value]
 peaks.forEach((h,i)=>{if(h>.44)window.stats.hits[i]++})
 window.stats.range[0]=Math.min(window.stats.range[0],U.rainSpeed.value)
 window.stats.range[1]=Math.max(window.stats.range[1],U.rainSpeed.value)
 if(window.lastIntensity!==undefined)window.stats.jumps=Math.max(window.stats.jumps,Math.abs(window.lastIntensity-scene.environmentIntensity))
 window.lastIntensity=scene.environmentIntensity
 return U.meteorAge.value
}
window.advance=(steps,radiusNew,a,b)=>{
 if(${radioDemo}){
  $('hour').value=${abyssDemo?0:1290}
  $('hour').dispatchEvent(new Event('input'))
 }
 auto=false;for(let i=0;i<145;i++)advanceTime(.05,t,x,-d);az=angle=a;el=tilt=b;radius=zoom=radiusNew
 for(let i=0;i<steps;i++){
  play(.05);t+=.05;U.t.value=t;advanceTime(.05,t,x,-d);updateFront(.05,t,zoom)
  if(i>steps-72){spectrum.update(t,U.storm.value);afloat(.05,yaw);U.ship.value.set(x,yaw,-d);U.vel.value=v/cruise;updateWake(x,-d,yaw,v,t);if(i>steps-18)updateSeaLight();emitSmoke(t,v,engine(t,v,acceleration,U.lightMix.value,null))}
 }
 frame(last+1)
 return [t,U.bank.value,U.squall.value,U.rain.value]
}
`,resolveDir:require('node:path').resolve('src')},write:false,bundle:true,loader:{'.hdr':'binary','.ogg':'binary'}}).outputFiles[0].text
await p.route('**/game.js',r=>r.fulfill({body,contentType:'text/javascript'}))
await p.goto(require('url').pathToFileURL(process.cwd()+'/index.html').href)

await p.keyboard.press('h')
await p.keyboard.press('h');await p.click('#clock');await p.click(cycleDemo?'[data-hour="720"]':radioDemo&&!abyssDemo?'[data-hour="1260"]':'[data-hour="0"]');await p.click('#clock');await p.keyboard.press('h')
await p.keyboard.down('w')
await p.evaluate(()=>window.advance(38,46,-2.46,.04))
await p.evaluate(()=>window.startMix())
const cp=require('child_process'),path=require('path')
const dir=path.join(process.env.TEMP,'silenmare-preview'),encoder=path.join(dir,'node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe')
const video=path.join(dir,'preview.mp4')
const child=cp.spawn(encoder,['-hide_banner','-loglevel','error','-y','-f','image2pipe','-r','24','-vcodec','mjpeg','-i','-','-an','-vcodec','libx264','-preset','veryfast','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',video],{windowsHide:true,stdio:['pipe','ignore','inherit']})
const finished=new Promise(resolve=>child.on('exit',resolve))
for(let i=0;i<lengthSec*24;i++){
 if(abyssDemo){
  if(i===70)await p.keyboard.down('r')
  if(i===110)await p.keyboard.up('r')
  if(i===302)await p.click('#rxClose')
  if(i===356)await p.click('#cutEngine')
  if(i===869||i===924)await p.keyboard.press('e')
  if(i===1040)await p.keyboard.down('Shift')
  if(i===1500)await p.keyboard.up('Shift')
 }else if(radioDemo){
  if(i===48)await p.locator('#hour').evaluate(el=>{el.value='1350';el.dispatchEvent(new Event('input'))})
  if(i===66)await p.click('#rxNext')
  if(i===182||i===278)await p.click('#rxHistory .rxBearing')
  if(i===421||i===640)await p.click('#rxClose')
  if(i===480||i===756)await p.click('#rxRestore')
  if(i===110)await p.keyboard.press('ArrowLeft')
  if(i===132||i===580)await p.keyboard.down('r')
  if(i===171||i===620)await p.keyboard.up('r')
  if(i===80)await p.keyboard.down('d')
  if(i===171)await p.keyboard.up('d')
 }
 if(cycleDemo){
  const hr=({34:1260,193:0,371:720})[i]
  if(hr!==undefined)await p.evaluate(n=>{
   const slider=document.querySelector('#hour')
   slider.value=n;slider.dispatchEvent(new Event('input'))
  },hr)
 }else if(!midnight&&(i===126||i===235)){
 await p.keyboard.press('h');await p.click('#clock');await p.click(i===235?'[data-hour="1114"]':'[data-hour="720"]');await p.click('#clock');await p.keyboard.press('h')
 }
 const u=i/312
 const view=radioDemo?[-2.19-.49*Math.sin(u*1.65)+1.6*(1-Math.cos(Math.max(0,u-1.05)*1.4))/2,.068+.052*Math.cos(u*3.4),49+7*Math.cos(u*2.83)]:cycleDemo?[-1.89-1.13*Math.sin(i/552*3.14159),.031+.009*Math.cos(i/44),54+6*Math.cos(i/68)]:midnight?(i<110?[.83+.86*u,.118-.108*u,29+9*u]:
 [-2.37-.52*u,.042+.014*Math.sin(7*u),42+7*u]):
 i<126?[-2.48-.38*u,.049+.026*u,45+6*u]:
 i<235?[.97+.29*(u-.4),.148+.08*(u-.4),19+10*(u-.4)]:
 [-1.88-.7*(u-.75),.058,40+32*(u-.75)]
 if(abyssDemo){
  const follow=Math.max(0,(i-1000)/584)
  view.splice(0,3,-1.3+1.19*Math.sin(Math.min(1,i/445)*1.57)-1.27*follow,.15+.095*Math.min(u,3.2)-.26*follow,53+5*Math.sin(u*2))
 }
 const waves=await p.evaluate(([a,b,r])=>window.tick(a,b,r),view)
 const jpeg=await p.screenshot({type:'jpeg',quality:95})

 if(abyssDemo){
  if(i===35)assert(await p.isHidden('#rxQueue'))
  if(i===56)assert(await p.isVisible('#rxQueue'))
  if(i===510)assert(await p.isDisabled('#throttle'))
  if(i===909)assert.equal(await p.getAttribute('#ignition','data-state'),'failed')
  if(i===1000)assert(await p.isEnabled('#throttle'))
  if(i===1260)assert.equal(await p.getAttribute('#helm','data-zone'),'red')
  if(i===1498)assert(await p.isVisible('#repair'))
  if([95,151,340,355,402,441,466,472,476,492,550,619,510,560,594,605,645,685,741,792,835,909,958,1000].includes(i))require('fs').writeFileSync(artifact('derinlik-'+i+'.jpg'),jpeg)
  if(i===151)assert.equal(await p.textContent('#rxChannel'),'VHF · 00')
  if(i===315)assert(await p.isVisible('#rxRestore'))
  if(i===151){
   assert(!await p.isVisible('#cutEngine'))
   assert.match(await p.innerText('#rxText'),/u.ultu/)
  }
  if(i===355)assert(await p.isVisible('#cutEngine'))
  if(i===476)assert(!await p.isVisible('#rxRestore')&&await p.isVisible('#crewLine'))
  if(i===550)assert.match(await p.innerText('#crewLine'),/right under us/)
  if(i===619)assert.match(await p.innerText('#crewLine'),/what was that/)
  if(i===681)assert.match(await p.innerText('#crewLine'),/huge/)
 }else if(radioDemo){
  if(i===318)require('fs').writeFileSync(artifact('karayel.jpg'),jpeg)
  if([35,60,92,156,208,450,530,680,830,883].includes(i))require('fs').writeFileSync(artifact('sinyal-'+i+'.jpg'),jpeg)
  if(i===208)assert(await p.isVisible('#rxHistory .rxDetails'))
  if(i===680)assert(await p.isVisible('#rxRestore')&&await p.textContent('#rxSavedCount')==='2')
  if(i===35)assert(await p.isVisible('#rxQueue')&&!await p.isVisible('#rxPlayback'))
  if(i===92){
   assert.equal(await p.textContent('#rxCount'),'2 / 2')
   const [first,second]=await p.$$eval('#rxPending .rxBearing',els=>els.map(el=>el.getBoundingClientRect().left))
   assert(Math.abs(first-second)<1)
  }
  if(i===156)assert(await p.$eval('#rxPending .rxProgress',el=>Math.abs(parseFloat(el.style.strokeDashoffset)-33.33)<1))
  if(i===180)assert(await p.isVisible('#rxPlayback'))
  if(i===530)assert(await p.isVisible('#rxQueue')&&await p.isVisible('#rxNav'))
  if(i===830)assert.equal(await p.locator('#rxHistory .rxSaved:not(.rxDone)').count(),1)
  if(i===883)assert(await p.isVisible('#rxArrival.visible'))
 }else if(cycleDemo){
  if([3,66,93,113,129,150,184,211,228,261,289,337,410,449,503,551].includes(i))require('fs').writeFileSync(artifact('gecis-'+i+'.jpg'),jpeg)
 }else if(midnight){
  if(i===45||i===139||i===295||Math.abs(waves-.36)<.021)require('fs').writeFileSync(artifact('gece-'+i+'.jpg'),jpeg)
 }else if([2,72,125,168,189,227,271,310].includes(i))require('fs').writeFileSync(artifact('lunar-'+i+'.jpg'),jpeg)
 if(!child.stdin.write(jpeg))await new Promise(resolve=>child.stdin.once('drain',resolve))
 if(i%48===0)console.log('frame',i)
}
child.stdin.end()
assert.equal(await finished,0)
const stats=await p.evaluate(()=>window.stats)
console.log(stats)
if(abyssDemo){assert.equal(stats.strikes,1);assert(stats.maxRoll>15&&stats.maxRoll<42)}
if(cycleDemo)assert(stats.spin<.00001&&stats.weatherStep<.12)
assert(stats.jumps<.085&&stats.hits.every(n=>n>0)&&stats.range[1]>stats.range[0]*(midnight?1.15:1.5))
const {data,...levels}=await p.evaluate(()=>window.renderAudio())
console.log(levels)
assert(levels.peak<1&&levels.rms>-40)
cp.execFileSync(encoder,['-hide_banner','-loglevel','error','-y','-i',video,'-f','s16le','-ar','44100','-ac','2','-i','pipe:0','-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart',abyssDemo?artifact('silenmare-derinlik.mp4'):radioDemo?artifact('silenmare-karayel.mp4'):cycleDemo?artifact('silenmare-ufuk.mp4'):midnight?artifact('silenmare-gece-yarisi.mp4'):artifact('silenmare-ayisigi.mp4')],{input:Buffer.from(data,'base64'),windowsHide:true})
assert.deepEqual(errors,[])
}finally{await b.close()}
})()
