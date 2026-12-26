const artifact=require('../../tests/artifact.cjs')
const {chromium}=require('playwright'),assert=require('node:assert')
;(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:1280,height:720}})
await p.addInitScript(()=>{let seed=78293;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)})
let errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});p.on('console',m=>{if(m.type()==='error')console.log(m.text()),errors.push(m.text())})
const body=require('esbuild').buildSync({stdin:{contents:require('fs').readFileSync('src/main.js','utf8').replaceAll('requestAnimationFrame(frame)','')+`
window.tick=(a,b,r)=>{
 az=angle=a;tilt=el=b;zoom=radius=r
 frame(last+1000/24)
}
window.advance=(steps,radiusNew,a,b)=>{
 auto=false;az=angle=a;el=tilt=b;radius=zoom=radiusNew
 for(let i=0;i<steps;i++){
  play(.05);t+=.05;U.t.value=t;advanceTime(.05,t,x,-d);updateFront(.05,t,zoom)
  if(i>steps-72){spectrum.update(t,U.storm.value);afloat(.05,yaw);U.ship.value.set(x,yaw,-d);U.vel.value=v/8.2;updateWake(x,-d,yaw,v,t);if(i>steps-18)updateSeaLight();emitSmoke(t,v)}
 }
 frame(last+1)
 return [t,U.bank.value,U.squall.value,U.rain.value]
}
`,resolveDir:require('node:path').resolve('src')},write:false,bundle:true,loader:{'.hdr':'binary','.ogg':'binary'}}).outputFiles[0].text
await p.route('**/game.js',r=>r.fulfill({body,contentType:'text/javascript'}))
await p.goto(require('url').pathToFileURL(process.cwd()+'/index.html').href)

await p.keyboard.press('h')
await p.evaluate(()=>window.advance(162,93,1.28,.258))
const cp=require('child_process'),path=require('path')
const child=cp.spawn(path.join(process.env.TEMP,'silenmare-preview/node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe'),['-hide_banner','-loglevel','error','-y','-f','image2pipe','-r','24','-vcodec','mjpeg','-i','-','-an','-vcodec','libx264','-preset','veryfast','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',artifact('silenmare-dalga.mp4')],{windowsHide:true,stdio:['pipe','ignore','inherit']})
const finished=new Promise(resolve=>child.on('exit',resolve))
for(let i=0;i<192;i++){
 if(i===36)await p.keyboard.down('w')
 if(i===96){
 await p.keyboard.press('h');await p.click('#clock');await p.click('[data-hour="720"]');await p.click('#clock');await p.keyboard.press('h')
 }
 const u=(i%96)/96
 await p.evaluate(([a,b,r])=>window.tick(a,b,r),i<96?[1.28-.135*u,.258-.04*u,93-13*u]:[.49+.23*u,.156-.06*u,62-8*u])
 const jpeg=await p.screenshot({type:'jpeg',quality:95})
 if(!child.stdin.write(jpeg))await new Promise(resolve=>child.stdin.once('drain',resolve))
 if(i%48===0)console.log('frame',i)
}
child.stdin.end()
assert.equal(await finished,0)
assert.deepEqual(errors,[])
}finally{await b.close()}
})()
