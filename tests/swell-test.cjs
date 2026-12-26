const artifact=require('./artifact.cjs')
const {chromium}=require('playwright'),assert=require('node:assert')
;(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:1200,height:920}})
let errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const body=require('esbuild').buildSync({stdin:{contents:require('fs').readFileSync('src/main.js','utf8').replaceAll('requestAnimationFrame(frame)','')+`
window.advance=(steps,radiusNew)=>{
 auto=false;az=angle=.01;el=tilt=.34;radius=zoom=radiusNew
 for(let i=0;i<steps;i++){
  play(.05);t+=.05;U.t.value=t;advanceTime(.05,t,x,-d);updateFront(.05,t,zoom)
  if(i>steps-25){spectrum.update(t,U.storm.value);afloat(.05,yaw);updateWake(x,-d,yaw,v,t);emitSmoke(t,v)}
 }
 frame(last+1)
 return [t,U.bank.value,U.squall.value,U.rain.value]
}
// The initial course is -Z. In a fixed world frame the incoming swell
// must correlate better with water previously ahead than water astern.
window.swellTravel=()=>{
 const sites=[]
 spectrum.update(t+1,1)
 for(let z=-160;z<=160;z+=8)for(let x=-160;x<=160;x+=8){
  sites.push([x,z,spectrum.height(x,z-5),spectrum.height(x,z+5)])
 }
 spectrum.update(t+1.6,1)
 let ahead=0,astern=0
 for(const [x,z,before,behind] of sites){
  const h=spectrum.height(x,z)
  ahead+=(h-before)**2
  astern+=(h-behind)**2
 }
 return ahead/astern
}
`,resolveDir:require('node:path').resolve('src')},write:false,bundle:true,loader:{'.hdr':'binary','.ogg':'binary'}}).outputFiles[0].text
await p.route('**/game.js',r=>r.fulfill({body,contentType:'text/javascript'}))
await p.goto(require('url').pathToFileURL(process.cwd()+'/index.html').href)
await p.keyboard.press('m');await p.keyboard.down('w')
await p.click('#clock');await p.click('[data-hour="1114"]');await p.click('#clock')
await p.keyboard.press('h')
async function shot(steps,dist,name){
 const state=await p.evaluate(args=>window.advance(...args),[steps,dist])
 console.log(name,state)
 await p.screenshot({path:artifact(name+'.jpg'),quality:92})
 return state
}
await shot(110,77,'sea-revised')
await shot(18,77,'sea-next')
await shot(48,77,'sea-set')
const travel=await p.evaluate(()=>window.swellTravel())
assert(travel<.8,'Expected an incoming swell, relative error '+travel)
assert.deepEqual(errors,[])
}finally{await b.close()}
})()
