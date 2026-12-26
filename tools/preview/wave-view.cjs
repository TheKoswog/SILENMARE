const artifact=require('../../tests/artifact.cjs')
const {chromium}=require('playwright'),assert=require('node:assert')
;(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:1536,height:832}})
await p.addInitScript(()=>{let seed=78293;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)})
let errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});p.on('console',m=>{if(m.type()==='error')console.log(m.text()),errors.push(m.text())})
const body=require('esbuild').buildSync({stdin:{contents:require('fs').readFileSync('src/main.js','utf8').replaceAll('requestAnimationFrame(frame)','')+`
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
const prefix=process.argv[2]||'ocean'
async function shot(steps,dist,angle,tilt,name){
 const state=await p.evaluate(args=>window.advance(...args),[steps,dist,angle,tilt])
 console.log(name,state)
 await p.screenshot({path:artifact(prefix+'-'+name+'.jpg'),quality:95})
}
await p.keyboard.press('h')
await shot(202,93,1.28,.258,'wide')
await shot(17,93,1.28,.258,'next')
await p.keyboard.press('h');await p.click('#clock');await p.click('[data-hour="720"]');await p.click('#clock');await p.keyboard.press('h')
await p.keyboard.down('w')
await shot(97,57,.31,.122,'day')
await shot(8,35,-1.76,.092,'low')
await p.keyboard.press('h');await p.click('#clock');await p.click('[data-hour="0"]');await p.click('#clock');await p.keyboard.press('h')
await shot(18,53,-.45,.22,'night')
assert.deepEqual(errors,[])
}finally{await b.close()}
})()
