const artifact=require('./artifact.cjs')
const {chromium}=require('playwright'),assert=require('node:assert')
;(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:1320,height:820}})
await p.addInitScript(()=>{let seed=78293;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)})
let errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});p.on('console',m=>{if(m.type()==='error')console.log(m.text()),errors.push(m.text())})
const body=require('esbuild').buildSync({stdin:{contents:require('fs').readFileSync('src/main.js','utf8').replaceAll('requestAnimationFrame(frame)','')+`
window.settleClock=()=>{for(let i=0;i<148;i++)advanceTime(.05,t,x,-d)}
window.advance=(steps,radiusNew)=>{
 auto=false;az=angle=window.view||0;el=tilt=.018;radius=zoom=radiusNew
 for(let i=0;i<steps;i++){
  play(.05);t+=.05;U.t.value=t;advanceTime(.05,t,x,-d);updateFront(.05,t,zoom)
  U.drift.value.addScaledVector(U.windRate.value,.05)
  if(i>steps-25){spectrum.update(t,U.storm.value);afloat(.05,yaw);updateWake(x,-d,yaw,v,t);emitSmoke(t,v)}
 }
 frame(last+1)
 return [t,U.bank.value,U.squall.value,U.rain.value]
}
// Read a strip above the horizon. Hold time, camera and light fixed to
// isolate advection. Clearing forces a full update between samples.
window.cloudProbe=()=>{
 const read=()=>{
  const target=U.cloudMap.value.renderTarget
  const w=target.width,h=Math.floor(target.height*.11)
  const rgba=new Uint8Array(w*h*4)
  renderer.readRenderTargetPixels(target,0,Math.floor(target.height*.05),w,h,rgba)
  return rgba.filter((_,i)=>i%4===3)
 }
 const before=read(),wind=U.drift.value.clone()
 const originError=U.cloudOrigin.value.distanceTo(camera.position)
 const sky=value=>{U.clearSky.value=value;updateClouds(renderer,camera)}
 sky(1)
 const open=read().every(a=>a===255)
 U.drift.value.x+=20
 sky(0)
 const after=read()
 U.drift.value.copy(wind)
 sky(1);sky(0)
 const fraction=predicate=>before.filter(predicate).length/before.length
 return {open,originError,thick:fraction(a=>a<48),gaps:fraction(a=>a>200),
         moved:fraction((a,i)=>Math.abs(after[i]-a)>24)}
}
`,resolveDir:require('node:path').resolve('src')},write:false,bundle:true,loader:{'.hdr':'binary','.ogg':'binary'}}).outputFiles[0].text
await p.route('**/game.js',r=>r.fulfill({body,contentType:'text/javascript'}))
await p.goto(require('url').pathToFileURL(process.cwd()+'/index.html').href)
await p.keyboard.press('m');await p.keyboard.down('w')
await p.click('#clock');await p.click('[data-hour="720"]');await p.click('#clock')
await p.evaluate(()=>settleClock())
await p.keyboard.press('h')
async function shot(steps,dist,name){
 const state=await p.evaluate(args=>window.advance(...args),[steps,dist])
 console.log(name,state)
 await p.screenshot({path:artifact(name+'.jpg'),quality:92})
 return state
}
await shot(51,69,'cloud-day')
const probe=await p.evaluate(()=>cloudProbe())
console.log('Cloud transmission',probe)
assert(probe.open&&probe.originError<1e-5)
assert(probe.thick>.05&&probe.gaps>.05&&probe.moved>.01)
await p.evaluate(()=>window.view=1.53)
await shot(1,58,'cloud-side')
// Pin 21:00. The night preset advances into clearing during the fog check.
await p.evaluate(()=>{
 const slider=document.querySelector('#hour')
 slider.value=1260
 slider.dispatchEvent(new Event('input'))
 settleClock()
})
await p.evaluate(()=>window.view=-.45)
await shot(260,53,'downpour')
await shot(330,53,'mist')
let fog=await shot(155,49,'fogbank')
assert(fog[1]>.65)
await shot(1,96,'fogfar')
const clear=await shot(660,99,'afterfog')
assert(clear[1]===0)
assert.deepEqual(errors,[])
}finally{await b.close()}
})()
