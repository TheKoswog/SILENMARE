const artifact=require('./artifact.cjs')
const {chromium}=require('playwright'),assert=require('node:assert')
;(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:1536,height:832}})
await p.addInitScript(()=>{let seed=78293;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)})
let errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});p.on('console',m=>{if(m.type()==='error')console.log(m.text()),errors.push(m.text())})
const body=require('esbuild').buildSync({stdin:{contents:require('fs').readFileSync('src/main.js','utf8').replaceAll('requestAnimationFrame(frame)','')+`
window.shooting=()=>{
 let wait=0
 while(U.meteorAge.value>0&&wait<1000){wait+=.1;updateStars(.1,camera)}
 const {x:duration,y:power,z:trail,w:peak}=U.meteorProfile.value
 const dir=U.meteorStart.value.clone().lerp(U.meteorEnd.value,peak)
 az=angle=Math.atan2(-dir.x,-dir.z)
 updateStars(duration*peak,camera)
 frame(last+.001)
 return {wait,duration,power,trail}
}
window.advance=(steps,radiusNew,a,b)=>{
 auto=false;az=angle=a;el=tilt=b;radius=zoom=radiusNew
 for(let i=0;i<steps;i++){
  play(.05);t+=.05;U.t.value=t;advanceTime(.05,t,x,-d);updateFront(.05,t,zoom)
  if(i>steps-72){spectrum.update(t,U.storm.value);afloat(.05,yaw);U.ship.value.set(x,yaw,-d);U.vel.value=v/8.2;updateWake(x,-d,yaw,v,t);if(i>steps-18)updateSeaLight();emitSmoke(t,v,engine(t,v,acceleration,U.lightMix.value,null))}
 }
 frame(last+1)
 return [U.clearSky.value,U.bank.value,U.squall.value,U.rain.value,U.flash.value,Number(snow.visible)]
}
`,resolveDir:require('node:path').resolve('src')},write:false,bundle:true,loader:{'.hdr':'binary','.ogg':'binary'}}).outputFiles[0].text
await p.route('**/game.js',r=>r.fulfill({body,contentType:'text/javascript'}))
await p.goto(require('url').pathToFileURL(process.cwd()+'/index.html').href)
const prefix=process.argv[2]||'ocean'
async function shot(steps,dist,angle,tilt,name){
 const state=await p.evaluate(args=>window.advance(...args),[steps,dist,angle,tilt])
 console.log(name,state);assert.deepEqual(state,[1,0,0,0,0,0])
 await p.screenshot({path:artifact(prefix+'-'+name+'.jpg'),quality:95})
}
await p.keyboard.press('h')

await p.keyboard.press('h');await p.click('#clock');await p.click('[data-hour="0"]');await p.click('#clock');await p.keyboard.press('h')
await p.keyboard.down('w')

await shot(133,43,-2.54,.04,'moon')
await shot(112,28,.89,.094,'deck')
await shot(405,104,.01,.018,'north')
await shot(170,45,3.13,.041,'south')
for(const hour of [1380,179]){
 await p.keyboard.press('h');await p.click('#clock');await p.locator('#hour').fill(String(hour));await p.click('#clock');await p.keyboard.press('h')
 await shot(113,38,-2.6,.045,String(hour))
}
for(let i=0;i<3;i++){
 const event=await p.evaluate(()=>window.shooting())
 console.log(event)
 assert(event.wait<1000&&event.duration<.6)
 await p.screenshot({path:artifact(prefix+'-meteor-'+i+'.jpg'),quality:97})
}
assert.deepEqual(errors,[])
}finally{await b.close()}
})()
