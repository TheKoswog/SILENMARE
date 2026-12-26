const artifact=require('./artifact.cjs')
const {chromium}=require('playwright'),assert=require('node:assert')
;(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:1320,height:820}})
let errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const body=require('esbuild').buildSync({stdin:{contents:require('fs').readFileSync('src/main.js','utf8').replaceAll('requestAnimationFrame(frame)','')+`
window.settleClock=()=>{for(let i=0;i<148;i++)advanceTime(.05,t,x,-d)}
window.advance=(steps,radiusNew)=>{
 auto=false;az=angle=-.34;el=tilt=.244;radius=zoom=radiusNew
 for(let i=0;i<steps;i++){
  play(.05);t+=.05;U.t.value=t;advanceTime(.05,t,x,-d);updateFront(.05,t,zoom)
  if(i>steps-25){spectrum.update(t,U.storm.value);afloat(.05,yaw);updateWake(x,-d,yaw,v,t);emitSmoke(t,v)}
 }
 frame(last+1)
 return [t,U.bank.value,U.squall.value,U.rain.value]
}
`,resolveDir:require('node:path').resolve('src')},write:false,bundle:true,loader:{'.hdr':'binary','.ogg':'binary'}}).outputFiles[0].text
await p.route('**/game.js',r=>r.fulfill({body,contentType:'text/javascript'}))
await p.goto(require('url').pathToFileURL(process.cwd()+'/index.html').href)
await p.keyboard.press('m');await p.keyboard.down('w')
// Hold 21:00 while the weather simulation runs. The night preset advances
// the clock into the nightly clearing and masks the peak of the fog bank.
await p.evaluate(()=>{
 const slider=document.querySelector('#hour')
 slider.value=1260
 slider.dispatchEvent(new Event('input'))
 window.settleClock()
})
await p.keyboard.press('h')
async function shot(steps,dist,name){
 const state=await p.evaluate(args=>window.advance(...args),[steps,dist])
 console.log(name,state)
 await p.screenshot({path:artifact(name+'.jpg'),quality:92})
 return state
}
await shot(51,105,'longsea')
await shot(231,53,'downpour')
await shot(330,53,'mist')
let fog=await shot(140,49,'fogbank')
assert(fog[1]>.65)
await shot(1,96,'fogfar')
const clear=await shot(660,99,'afterfog')
assert(clear[1]===0)
assert.deepEqual(errors,[])
}finally{await b.close()}
})()
