const artifact=require('./artifact.cjs')
const {chromium}=require('playwright'),assert=require('node:assert')
;(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:1280,height:720}})
await p.addInitScript(()=>{let seed=78293;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)})
let errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const body=require('esbuild').buildSync({stdin:{contents:require('fs').readFileSync('src/main.js','utf8').replaceAll('requestAnimationFrame(frame)','')+`
window.advance=(steps,angle,tilt)=>{
 auto=false;az=angle-yaw;el=tilt
 let bowPressure=0
 for(let i=0;i<steps;i++){
  play(.05);t+=.05;U.t.value=t;advanceTime(.05,t,x,-d);updateFront(.05,t,zoom)
  spectrum.update(t,U.storm.value);afloat(.05,yaw)
  U.ship.value.set(x,yaw,-d);U.vel.value=Math.max(0,v)/cruise
  // Only the first metres of the stem, ahead of the older side stations.
  const pressure=U.slapMap.value.image.data
  for(let j=10;j<32;j++)bowPressure=Math.max(bowPressure,pressure[4*j],pressure[4*j+1])
  U.drift.value.x+=.044;U.drift.value.y-=.015;emitSmoke(t,v);updateWake(x,-d,yaw,v,t)
  if(i>steps-26)updateSeaLight()
 }
 az=angle-yaw;frame(last+1);return [t,v,yaw,U.flash.value,bowPressure]
}
`,resolveDir:require('node:path').resolve('src')},write:false,bundle:true,loader:{'.hdr':'binary','.ogg':'binary'}}).outputFiles[0].text
await p.route('**/game.js',r=>r.fulfill({body,contentType:'text/javascript'}))
await p.goto(require('url').pathToFileURL(process.cwd()+'/index.html').href)
await p.keyboard.press('m');await p.keyboard.down('w')
async function shot(n,az,el,name){
 const [t,v,heading,flash,bowPressure]=await p.evaluate(args=>window.advance(...args),[n,az,el])
 console.log({t,v,heading,flash,bowPressure})
 if(name==='quiet')assert(flash<.01)
 if(name==='full'){assert(v>8);assert(bowPressure>45)}
 if(name==='trail')assert(heading<-.5)
 if(name==='stop')assert(v===0)
 if(name==='astern')assert(v<0)
 await p.screenshot({path:artifact(name+'.jpg'),quality:92})
}
await shot(114,-2.28,.12,'full')
await p.click('#clock');await p.click('[data-hour="0"]');await p.click('#clock')
await shot(7,-2.28,.12,'quiet')
await p.click('#clock');await p.click('[data-hour="720"]');await p.click('#clock')
await p.keyboard.down('d')
await shot(159,-.66,.42,'trail')
await p.keyboard.up('d');await p.keyboard.up('w');await p.keyboard.down('s')
await shot(160,-1.5,.1,'astern')
await p.keyboard.up('s')
await p.locator('#throttle').fill('0')
await shot(96,-1.5,.1,'stop')
console.log(errors);assert.deepEqual(errors,[])
}finally{await b.close()}
})()
