// Fixed still comparisons only. No recording, no changes to either voyage.
const {chromium}=require('playwright')
const {buildSync}=require('esbuild')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const shots=[['storm',720,13.5,52,.24,.25,1,.57],['side',720,17.6,39,-1.1,.31,.9,.09],
 ['wake',720,21,74,.38,.68,.74,.1],['dusk',1110,30,53,.84,.27,.8,.1],['night',0,39,42,-.48,.32,1,.51]]
const targets=process.argv.slice(2)
const player=`
let seaTrial
function applyTrialWeather(){
 if(!seaTrial)return
 U.storm.value=seaTrial.storm;U.rain.value=seaTrial.rain;U.squall.value=seaTrial.rain*.88
 U.clearSky.value=0
}
window.prepareOcean=async()=>{
 await Promise.all([vessel.ready,cargoReady])
 document.body.classList.add('clean')
 auto=false
}
window.trialShot=([name,hour,end,far,heading,incline,storm,rain])=>{
 seaTrial={storm,rain}
 const input=document.querySelector('#hour')
 input.value=hour;input.dispatchEvent(new Event('input'))
 az=angle=heading;el=tilt=incline;radius=zoom=far
 const start=t
 const total=Math.round((end-start)*20)
 for(let i=1;i<=total;i++){
  t=start+i*.05;v=8.25;d=t*v;U.t.value=t;U.ship.value.set(0,0,-d)
  advanceTime(.05,t,0,-d);updateFront(.05,t,zoom);applyTrialWeather()
  if(i>total-115){
   spectrum.update(t,storm);afloat(.05,0);U.vel.value=v/8.2;updateWake(0,-d,0,v,t)
   if(i>total-28)updateSeaLight()
   emitSmoke(t,v,engine(t,v,acceleration,U.lightMix.value,null))
  }
 }
 frame(last+1)
 return [gameMinute(),t,heave,pitch,roll].map(n=>+n.toFixed(3))
}
`
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  for(const variant of (targets.length?targets:['original','atlantic'])){
   const dir=variant==='original'?path.resolve('..'):process.cwd()
   const source=fs.readFileSync(path.join(dir,'src/main.js'),'utf8')
    .replaceAll('requestAnimationFrame(frame)','')
    .replace('updateFront(dt,t,zoom)','updateFront(dt,t,zoom);applyTrialWeather()')+player
   const body=buildSync({stdin:{contents:source,resolveDir:path.join(dir,'src')},bundle:true,write:false,loader:{'.hdr':'binary','.ogg':'binary'}}).outputFiles[0].text
   const page=await b.newPage({viewport:{width:1440,height:810}})
   const errors=[]
   page.on('pageerror',err=>errors.push(err.message))
   page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,640))})
   await page.addInitScript(()=>{let seed=78293;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)})
   await page.route('**/game.js',r=>r.fulfill({body,contentType:'text/javascript'}))
   await page.goto(pathToFileURL(path.join(dir,'index.html')).href)
   await page.evaluate(()=>window.prepareOcean())
   for(const shot of shots){
    const info=await page.evaluate(args=>window.trialShot(args),shot)
    console.log(variant,shot[0],info)
    await page.screenshot({path:path.join('media/screenshots/Ocean',variant+'-'+shot[0]+'.jpg'),quality:93})
    assert.deepEqual(errors,[])
   }
   await page.close()
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
