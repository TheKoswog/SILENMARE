const artifact=require('./artifact.cjs')
const {chromium}=require('playwright'),assert=require('node:assert')
;(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:1280,height:720}})
await p.addInitScript(()=>{let seed=78293;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)})
let errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const body=require('esbuild').buildSync({stdin:{contents:require('fs').readFileSync('src/main.js','utf8').replaceAll('requestAnimationFrame(frame)','').replace('lightning(scene,U,Math.random,boom)','lightning(scene,U,()=>.31,boom)').replace('updateStorm(t,camera)','if(t>18){U.storm.value=.9;updateStorm(t+120,camera)}')+`
let peakFlow=0
window.advance=(steps,angle,tilt)=>{
 radius=zoom=31;auto=false;az=angle-yaw;el=tilt
 for(let i=0;i<steps;i++){
 play(.05);t+=.05;U.t.value=t;U.storm.value=Math.min(1,.714+.204*sin(t*.133)+.125*sin(t*.067+.6)+.066*sin(t*.43))
 spectrum.update(t,U.storm.value);U.impact.value=afloat(.05,yaw);boat.updateMatrixWorld(true)
 U.ship.value.set(x,yaw,-d);U.vel.value=Math.max(0,v)/cruise
 deckState.update(.05,roll,pitch,acceleration)
 drainLevel=drain(.05);peakFlow=Math.max(peakFlow,drainLevel)
 U.drift.value.x+=.044;U.drift.value.y-=.015;emitSmoke(t,v);updateWake(x,-d,yaw,v,t)
 }
 az=angle-yaw;frame(last+1);return [t,v,yaw,U.flash.value,drainLevel,U.shock.value,peakFlow,deckState.washFlow.balance]
}
`,resolveDir:require('node:path').resolve('src')},write:false,bundle:true,loader:{'.hdr':'binary','.ogg':'binary'}}).outputFiles[0].text
await p.route('**/game.js',r=>r.fulfill({body,contentType:'text/javascript'}))
await p.goto(require('url').pathToFileURL(process.cwd()+'/index.html').href)
await p.keyboard.press('m');await p.keyboard.down('w')
async function shot(n,az,el,name){
 const [t,v,heading,flash,flow,shock,peakFlow,balance]=await p.evaluate(args=>window.advance(...args),[n,az,el])
 console.log({t,flow,shock,peakFlow,balance})
 assert(Math.abs(balance.input-balance.stored-balance.output)<.0001)
 if(name==='winter'){assert(peakFlow>.1);assert(balance.output>0)}
 if(name==='closebolt')assert(shock>.5)
 if(name==='flash')assert(flash>.5)
 if(name==='full')assert(v>8)
 if(name==='trail')assert(heading<-.5)
 if(name==='stop')assert(v===0)
 await p.screenshot({path:artifact(name+'.jpg'),quality:92})
}
await shot(120,-1.2,.19,'surge')
await shot(19,-1.3,.19,'spill')
await shot(15,-1.28,.23,'drains')
await shot(20,-1.28,.19,'sides')
await p.click('#clock');await p.click('[data-hour="0"]');await p.click('#clock')
await shot(205,-.62,.28,'closebolt')
await shot(22,-.78,.23,'winter')
console.log(errors);assert.deepEqual(errors,[])
}finally{await b.close()}
})()
