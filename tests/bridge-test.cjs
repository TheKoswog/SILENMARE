const {chromium}=require('playwright')
const {buildSync}=require('esbuild')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const out=process.env.SEA_QA
const script=`
window.helmCheck=async(action)=>{
 await Promise.all([vessel.ready,cargoReady,stowage.ready])
 if(action==='start'){
  document.body.classList.add('clean')
  for(let i=0;i<9;i++)zoomBy(.7)
  const clock=document.querySelector('#hour')
  clock.value=785;clock.dispatchEvent(new Event('input'))
  for(let i=0;i<150;i++){
   t+=.05;U.t.value=t;advanceTime(.05,t,x,-d);updateFront(.05,t,zoom)
   if(i>130){spectrum.update(t,.6);afloat(.05,yaw);updateWake(x,-d,yaw,v,t)}
  }
 }
 if(action==='turn'){
  keys.w=keys.d=1
  for(let i=0;i<86;i++){play(.04);t+=.04;U.t.value=t}
  keys.w=keys.d=0
 }
 if(action==='exit')zoomBy(1.11)
 if(action==='crossing'){
  bridgeMode(true)
  capture(.01,{x:x+52,z:-d-6.9})
 }
 const seconds={crossing:1.73,eddy:3.56,eye:4.37,surface:6.15,breach:8.16,grip:16.83,wrap:18.8}[action]
 if(seconds){
  while(U.undertowField.value.w<seconds-.05){
   t+=.05;U.t.value=t;capture(.05)
   updateFront(.05,t,zoom)
   if(U.undertowField.value.w>seconds-.8){
    spectrum.update(t,U.storm.value);afloat(.05,yaw)
    boat.updateMatrixWorld(true);pull.draw(boat,.05,breachSpray)
   }
  }
 }
 frame(last+36)
 return {aboard,visible:boat.getObjectByName('Köprüüstü').visible,near:camera.near,
  wheel:boat.getObjectByName('Dümen simidi')?.rotation.z,helm,yaw,v,
  shadow:U.diveLight.value,pass:!!U.diveMap.value,depth:U.spiral.value[0].x,
  outcome:pull.outcome,contact:U.undertowField.value.w}
}`
;(async()=>{
 const code=fs.readFileSync('src/main.js','utf8').replaceAll('requestAnimationFrame(frame)','')+script
 const body=buildSync({stdin:{resolveDir:require('node:path').resolve('src'),contents:code},write:false,bundle:true,loader:{'.hdr':'binary','.ogg':'binary'}}).outputFiles[0].text
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const p=await b.newPage({viewport:{width:1440,height:810}}),errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-1100))})
  await p.route('**/game.js',r=>r.fulfill({body,contentType:'text/javascript'}))
  await p.goto(pathToFileURL(path.resolve('index.html')).href)
  assert.deepEqual(errors,[])
  const run=async action=>{
   const state=await p.evaluate(action=>window.helmCheck(action),action)
   console.log(action,state)
   if(out&&state.aboard)await p.screenshot({path:path.join(out,'oswo-bridge-'+action+'.jpg'),quality:95})
   assert.deepEqual(errors,[])
   return state
  }
  const start=await run('start')
  assert(start.aboard&&start.visible&&start.near<.2)
  const turn=await run('turn')
  assert(turn.wheel<-.5&&turn.v>start.v&&turn.yaw<start.yaw)
  const end=await run('exit')
  assert(!end.visible&&!end.aboard&&end.near===.65)
  const crossing=await run('crossing')
  assert(crossing.pass&&crossing.shadow>.9&&crossing.depth>-.6)
  const eddy=await run('eddy')
  const eye=await run('eye')
  const surface=await run('surface')
  assert(eddy.depth<crossing.depth&&eye.depth<eddy.depth&&surface.depth<eye.depth)
  assert(eddy.shadow>.7&&eye.shadow<.1&&!surface.shadow)
  const breach=await run('breach')
  assert(breach.aboard&&!breach.visible&&breach.near===.65)
  assert.equal((await run('grip')).outcome,'caught')
  assert.equal((await run('wrap')).outcome,'caught')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
