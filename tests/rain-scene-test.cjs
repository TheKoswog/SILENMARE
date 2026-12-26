const {chromium}=require('playwright')
const {buildSync}=require('esbuild')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const artifact=require('./artifact.cjs')

// Move to the initial cell's centre using its current wind drift. Keep the
// real front, glass, contact particles and camera active for every capture.
const contents=fs.readFileSync('src/main.js','utf8').replaceAll('requestAnimationFrame(frame)','')+`
window.rainView=async(mode)=>{
 if(mode==='deck'){
  document.body.classList.add('clean')
  await Promise.all([vessel.ready,cargoReady,stowage.ready,rival.ready])
  frame(last+16)
  t=14
  auto=false;az=angle=-.46;el=tilt=.218;radius=zoom=38
 }
 if(mode==='deck'||mode==='night'){
  const slider=document.querySelector('#hour')
  slider.value=mode==='deck'?780:1250
  slider.dispatchEvent(new Event('input'))
  for(let i=0;i<140;i++)advanceTime(.05,t,x,-d)
 }
 if(mode==='glass'){bridgeMode(true);vessel.drive.mode=2}
 if(mode==='wipe')vessel.drive.mode=0
 for(let i=0;i<(mode==='glass'?55:8);i++){
  x=(mode==='dry'?0:188)+3.6*U.drift.value.x
  d=(mode==='dry'?0:276)-3.6*U.drift.value.y
  frame(last+49)
 }
 return {rain:U.rain.value,particles:snow.geometry.drawRange.count,aboard,wiper:vessel.drive.phase}
}`
const body=buildSync({stdin:{contents,resolveDir:path.resolve('src')},bundle:true,minify:true,write:false,loader:{'.hdr':'binary','.ogg':'binary'}}).outputFiles[0].contents
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=d3d11']})
 try{
  const p=await b.newPage({viewport:{width:1440,height:810}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-1100))})
  await p.addInitScript(()=>{sessionStorage.setItem('oswo.briefing.v3','1');let seed=55;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)})
  await p.route('**/game.js',r=>r.fulfill({body:Buffer.from(body),contentType:'text/javascript'}))
  await p.goto(pathToFileURL(path.resolve('index.html')).href)
  for(const mode of ['deck','glass','night','wipe','dry']){
   const state=await p.evaluate(m=>rainView(m),mode)
   console.log(mode,state)
   assert.deepEqual(errors,[])
   assert.equal(state.aboard,mode!=='deck')
   if(mode==='dry')assert.equal(state.particles,0)
   else assert(state.rain>.9&&state.particles>0)
   if(mode==='wipe')assert(state.wiper>0)
   await p.screenshot({path:artifact('rain-scene-'+mode+'.jpg'),quality:95})
  }
  assert.deepEqual(errors,[])
 }finally{await b.close()}
})()
