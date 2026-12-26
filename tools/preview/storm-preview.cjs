const artifact=require('../../tests/artifact.cjs')
const {chromium}=require('playwright'),assert=require('node:assert')
;(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:1280,height:720}})
await p.addInitScript(()=>{let seed=78293;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)})
let errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});p.on('console',m=>{if(m.type()==='error')console.log(m.text()),errors.push(m.text())})
const body=require('esbuild').buildSync({stdin:{contents:require('fs').readFileSync('src/main.js','utf8').replaceAll('requestAnimationFrame(frame)','').replace('const exhaust=engine(', 'const exhaust=window.plumes=engine(')+`
 window.renderAudio=async()=>{
  const rate=44100,len=13,ctx=new OfflineAudioContext(2,len*rate,rate)
  const master=ctx.createGain(),limiter=ctx.createDynamicsCompressor()
  limiter.threshold.value=-13;limiter.ratio.value=5;limiter.attack.value=.004
  master.connect(limiter).connect(ctx.destination)
  master.gain.value=.42
  master.gain.setValueAtTime(.42,len-.65)
  master.gain.linearRampToValueAtTime(0,len-.03)
  let hits=0
  const mix=soundscape(ctx,master)
  await mix.ready
  const old=ctx.createBufferSource.bind(ctx)
  ctx.createBufferSource=()=>{const src=old();const start=src.start.bind(src)
   src.start=(...args)=>{if(src.buffer.duration>37)hits++;start(...args)}
   return src
  }
  const playMix=f=>{mix(f);if(f.cough)mix.cough(...f.cough)}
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
window.startMix=()=>{
 muted=false
 mixSound=f=>track.push(f)
 mixSound.cough=(...args)=>track.at(-1).cough=args
}
window.stats={hits:[0,0,0],range:[3,0],jumps:0,}
window.tick=(a,b,r)=>{
 az=angle=a;tilt=el=b;zoom=radius=r
 frame(last+1000/24)
 const peaks=collisions.peaks.toArray()
 peaks.forEach((h,i)=>{if(h>.44)window.stats.hits[i]++})
 window.stats.range[0]=Math.min(window.stats.range[0],U.rainSpeed.value)
 window.stats.range[1]=Math.max(window.stats.range[1],U.rainSpeed.value)
 if(window.lastIntensity!==undefined)window.stats.jumps=Math.max(window.stats.jumps,Math.abs(window.lastIntensity-scene.environmentIntensity))
 window.lastIntensity=scene.environmentIntensity
 return peaks
}
window.advance=(steps,radiusNew,a,b)=>{
 auto=false;az=angle=a;el=tilt=b;radius=zoom=radiusNew
 for(let i=0;i<steps;i++){
  play(.05);t+=.05;U.t.value=t;advanceTime(.05,t,x,-d);updateFront(.05,t,zoom)
  if(i>steps-72){spectrum.update(t,U.storm.value);afloat(.05,yaw);U.ship.value.set(x,yaw,-d);U.vel.value=v/8.2;updateWake(x,-d,yaw,v,t);if(i>steps-18)updateSeaLight();emitSmoke(t,v,engine(t,v,acceleration,U.lightMix.value,null))}
 }
 frame(last+1)
 return [t,U.bank.value,U.squall.value,U.rain.value]
}
`,resolveDir:require('node:path').resolve('src')},write:false,bundle:true,loader:{'.hdr':'binary','.ogg':'binary'}}).outputFiles[0].text
await p.route('**/game.js',r=>r.fulfill({body,contentType:'text/javascript'}))
await p.goto(require('url').pathToFileURL(process.cwd()+'/index.html').href)

await p.keyboard.press('h')
await p.keyboard.press('h');await p.click('#clock');await p.click('[data-hour="720"]');await p.click('#clock');await p.keyboard.press('h')
await p.keyboard.down('w')
await p.evaluate(()=>window.advance(44,34,.95,.24))
await p.evaluate(()=>window.startMix())
const cp=require('child_process'),path=require('path')
const dir=path.join(process.env.TEMP,'silenmare-preview'),encoder=path.join(dir,'node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe')
const video=path.join(dir,'preview.mp4')
const child=cp.spawn(encoder,['-hide_banner','-loglevel','error','-y','-f','image2pipe','-r','24','-vcodec','mjpeg','-i','-','-an','-vcodec','libx264','-preset','veryfast','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',video],{windowsHide:true,stdio:['pipe','ignore','inherit']})
const finished=new Promise(resolve=>child.on('exit',resolve))
for(let i=0;i<312;i++){

 if(i===174||i===226){
 await p.keyboard.press('h');await p.click('#clock');await p.click(i===174?'[data-hour="1114"]':'[data-hour="0"]');await p.click('#clock');await p.keyboard.press('h')
 }
 const u=i/312
 const waves=await p.evaluate(([a,b,r])=>window.tick(a,b,r),[.98+.51*Math.sin(u*5.),.201+.087*Math.cos(u*8.),32+4*Math.sin(u*7.)])
 const jpeg=await p.screenshot({type:'jpeg',quality:95})
 if(i<164&&i%12===0)require('fs').writeFileSync(artifact('spray-'+i+'.jpg'),jpeg)
 if([48,144,171,205,262,303].includes(i))require('fs').writeFileSync(artifact('weather-'+i+'.jpg'),jpeg)
 if(!child.stdin.write(jpeg))await new Promise(resolve=>child.stdin.once('drain',resolve))
 if(i%48===0)console.log('frame',i)
}
child.stdin.end()
assert.equal(await finished,0)
const stats=await p.evaluate(()=>window.stats)
console.log(stats)
assert(stats.jumps<.085&&stats.hits.every(n=>n>0)&&stats.range[1]>stats.range[0]*1.5)
const {data,...levels}=await p.evaluate(()=>window.renderAudio())
console.log(levels)
assert(levels.peak<1&&levels.rms>-40)
cp.execFileSync(encoder,['-hide_banner','-loglevel','error','-y','-i',video,'-f','s16le','-ar','44100','-ac','2','-i','pipe:0','-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart',artifact('silenmare-firtina.mp4')],{input:Buffer.from(data,'base64'),windowsHide:true})
assert.deepEqual(errors,[])
}finally{await b.close()}
})()
