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
window.advance=(steps,radiusNew,a,b)=>{
 auto=false;for(let i=0;i<147;i++)advanceTime(.05,t,x,-d);az=angle=a;el=tilt=b;radius=zoom=radiusNew
 for(let i=0;i<steps;i++){
  play(.05);t+=.05;U.t.value=t;advanceTime(.05,t,x,-d);updateFront(.05,t,zoom)
  if(i>steps-72){spectrum.update(t,U.storm.value);afloat(.05,yaw);U.ship.value.set(x,yaw,-d);U.vel.value=v/8.2;updateWake(x,-d,yaw,v,t);if(i>steps-18)updateSeaLight();emitSmoke(t,v,engine(t,v,acceleration,U.lightMix.value,null))}
 }
 az=angle=-Math.PI/2-U.skyTurn.value;frame(last+1)
 return [t,U.rain.value,U.lightMix.value.z]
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
for(const [hr,tag] of [[720,'sun'],[1114,'sunset'],[0,'moon']]){
 await p.keyboard.press('h');await p.click('#clock');await p.click('[data-hour="'+hr+'"]');await p.click('#clock');await p.keyboard.press('h')
 await shot(41,53,1,.048,tag)
}
assert.deepEqual(errors,[])
}finally{await b.close()}
})()
