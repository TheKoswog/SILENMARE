// Scripted stills and mechanical checks in an isolated browser context.
const {chromium}=require('playwright')
const {buildSync}=require('esbuild')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const out=process.env.SEA_QA
const script=`
let view,precip
function weatherPreview(){
 if(!view)return
 U.storm.value=.74;U.rain.value=precip;U.snowfall.value=Math.max(0,1-U.clearSky.value-precip);U.squall.value=precip*.43
}
function look(){
 if(view==='drop'){
  camera.position.copy(boat.localToWorld(new V(-11.8,6.3,-7.52)))
  camera.lookAt(boat.localToWorld(new V(-3.02,2.23,-4.73)))
 }else if(view==='tiers'){
  camera.position.copy(boat.localToWorld(new V(3.95,6.25,-8.65)))
  camera.lookAt(boat.localToWorld(new V(0,2.98,-9.82)))
 }else if(view==='inside'||view==='night'){
  camera.position.copy(boat.localToWorld(new V(-3.82,7.20,-9.27)))
  camera.lookAt(boat.localToWorld(new V(0,2.93,-9.82)))
 }else if(view==='filled'||view==='steam'){
  camera.position.copy(boat.localToWorld(new V(-6.15,10.2,-7.6)))
  camera.lookAt(boat.localToWorld(new V(0,3.74,-8.26)))
 }else if(['hold','full','deck'].includes(view)){
  camera.position.copy(boat.localToWorld(new V(-7.8,8.9,-4.15)))
  camera.lookAt(boat.localToWorld(new V(0,3.6,-6.78)))
 }else if(view==='moon'||view==='sun'||view==='snow'){
  const dir=(view==='moon'?U.lunarDir:U.solarDir).value.clone()
  if(view==='snow')dir.applyAxisAngle(new V(0,1,0),.96)
  const eye=new V(0,4.9,-d-6).addScaledVector(dir,-41)
  eye.y=4.91;camera.position.copy(eye)
  const dest=new V(dir.x,.108,dir.z)
  if(view==='snow')dest.applyAxisAngle(new V(0,1,0),-.088)
  if(view==='sun')dest.applyAxisAngle(new V(0,1,0),.17)
  camera.lookAt(eye.clone().add(dest))
 }
}
window.verify=async()=>{
 await Promise.all([cargoReady,vessel.ready,stowage.ready])
 auto=false;document.body.classList.add('clean')
 const deck=boat.getObjectByName('Deck cargo')
 const bins=deck.children.filter(o=>o.userData.fraction)
 const names=['Halat','Bakır kablo','Pil','Tatlı su','Kahve','Yedek parça','Mazot','Motor yağı','İlk yardım seti','Takım çantası','Konserve']
 let active=false,fraction=0,capacity=60
 const inventory=new Map()
 Object.defineProperties(recovery,{hauling:{get:()=>active},fullness:{get:()=>fraction},
  capacity:{get:()=>capacity},supplies:{get:()=>inventory.keys()},
  amount:{value:name=>inventory.get(name)||0}})
 const angles=()=>Array.from(U.hatchAngles.value)
 const ensure=(ok,message)=>{if(!ok)throw Error(message)}
 function check(f,haul,steps=208){
  active=haul;fraction=f
  inventory.clear()
  for(let i=0;i<Math.round(capacity*f);i++){
   const name=names[i%names.length]
   inventory.set(name,(inventory.get(name)||0)+1)
  }
  for(let i=0;i<steps;i++){
   stowage.update(1/60,f,camera,audio)
   ensure(angles().filter(v=>v!==0).length<=2,'Two hatch pairs moving at once')
   for(const [k,b] of bins.entries())if(b.visible){
    ensure(!angles()[k>>1],'Load riding on an open hatch')
    const lid=b.getObjectByName('Lid'),load=b.getObjectByName('Crate interior')
    ensure(lid&&b.getObjectByName('Locker')&&load,'Missing locker')
    ensure(b.position.y===3.439,'Locker dropped from above')
    ensure(lid.rotation.x<=0&&lid.rotation.x>=-1.041,'Hinge travel')
    ensure(!load.visible||lid.rotation.x<0,'Cargo outside closed locker')
    if(!load.boundingBox)load.computeBoundingBox()
    const box=load.boundingBox
    ensure(box.min.y>.16&&box.max.y<.59&&box.min.x>-.6&&box.max.x<.6&&box.min.z>-.59&&box.max.z<.59,'Cargo protrudes')
   }
  }
  if(hold.visible){
   const boxes=parcels()
   for(const box of boxes){
    const {min,max}=box
    ensure(min.x>=-1.27&&max.x<=1.27&&min.z>=-1.11&&max.z<=1.11&&max.y<3.13,'Package hits ram or cover')
    ensure(Math.abs(min.y-2.474)<.001||boxes.some(b=>Math.abs(b.max.y-min.y)<.001&&
     Math.abs(b.min.x-min.x)<.001&&Math.abs(b.min.z-min.z)<.001),'Freight was airborne')
    ensure(!boxes.some(b=>b!==box&&b.intersectsBox(box.clone().expandByScalar(-.001))),'Overlapping packages')
   }
  }
  return angles()
 }
 const count=()=>bins.filter(b=>b.visible).length
 const hold=deck.getObjectByName('Hold interior')
 function parcels(){
  const boxes=[],m=new T.Matrix4()
  for(const o of hold.children)if(o.isInstancedMesh&&o.instanceColor&&o.visible){
   for(let i=0;i<o.count;i++){
    o.getMatrixAt(i,m)
    boxes.push(o.geometry.boundingBox.clone().applyMatrix4(m))
   }
  }
  return boxes
 }
 const steam=deck.getObjectByName('Seal steam')
 const events=[]
 const audio={vent:a=>events.push(a?'open':'close'),stowed:()=>events.push('settle')}
 ensure(!boat.getObjectByName('Traveller')&&!hold.getObjectByName('Sling ropes'),'Secondary winch active')
 const phases=[]
 for(let j=0;j<3;j++){
  const a=check(j/3,true,60)
  ensure(steam.visible&&hold.visible&&!parcels().length,'Pressure / empty hold')
  ensure(a[j*2]>.12&&a[j*2]<.65,'Opening too abrupt')
  const opened=check(j/3,true,125)
  ensure(opened.filter(v=>v!==0).length===2&&opened[j*2]>.9&&opened[j*2+1]<-1.2,'Wrong hatch pair')
  phases.push(opened.map(v=>+v.toFixed(2)))
  ensure(check(j/3,false,60)[j*2]>.38,'Closing too abrupt')
  ensure(check(j/3,false).every(a=>!a),'Canceled lift never seated')
 }
 ensure(vessel.hatches.every(h=>h.children.some(o=>o.isMesh&&o.name!=='Stiffener'&&o.name)), 'Missing steel panels')
 ensure(events.join()==='open,close,open,close,open,close','Seal audio '+events)
 check(0,true,37);stowage.receive(new Map([['Bakır kablo',1]]))
 check(.22,false,1)
 ensure(parcels().length===13&&hold.getObjectByName('Dunnage').visible,'Hold did not fill directly')
 check(.22,false,120)
 ensure(!count(),'Load installed before hatch closed')
 ensure(events.filter(e=>e==='settle').length===1,'Receipt sound must play once')
 check(.22,false,270)
 ensure(!count()&&!hold.visible,'Locker covers an unfinished bay')
 ensure(check(.22,true)[0]>.9,'Partial load must reopen first pair')
 stowage.receive();check(20/60,false,1)
 ensure(parcels().length===20&&!count(),'First bay must fill before transfer')
 check(20/60,false,399)
 ensure(angles()[2]>1&&count()===2&&!parcels().length,'No automatic change at the exact boundary')
 check(20/60,false,290)
 ensure(!hold.visible&&events.filter(e=>e==='settle').length===2,'Transfer did not finish cleanly')
 check(38/60,true)
 stowage.receive();check(44/60,false,1)
 ensure(angles()[2]>1&&parcels().length===20,'Second bay skipped')
 check(44/60,false,399)
 ensure(angles()[4]>1&&parcels().length===4,'Surplus not in next bay')
 check(44/60,false,290)
 check(.79,true)
 ensure(count()===6&&parcels().length>0&&angles()[4]>1,'No free pair for a full deck')
 ensure(bins.filter(b=>b.getObjectByName('Lid').rotation.x<-.1).length===1,'Expected one open locker')
 stowage.receive();check(.89,false,1)
 ensure(parcels().length===13,'Stowed volume')
 check(.89,false,382)
 ensure(count()===6&&angles().every(a=>!a),'No available deck')
 ensure(bins.every(b=>!b.getObjectByName('Lid').rotation.x),'Open lid after closure')
 check(1,false);ensure(count()===6,'Full deck')
 check(.2,false);ensure(!count()&&check(.2,true)[0]>.9,'Discard did not free the first bay')
 check(0,false)
 // A single wreck can fill every hold. Include an instantaneous pickup.
 stowage.receive()
 check(1,false)
 ensure(angles()[0]>.9&&parcels().length===20&&!count(),'Missing first wreck bay')
 check(1,false,400)
 ensure(angles()[2]>1&&parcels().length===20&&count()===4,'Middle bay blocked or skipped')
 check(1,false,400)
 ensure(angles()[4]>1&&parcels().length===20&&count()===6,'Missing final wreck bay')
 check(1,false,400)
 ensure(!hold.visible&&angles().every(a=>!a),'Full hold did not close')
 check(19/60,true)
 stowage.receive();check(21/60,false,30)
 check(18/60,false,400)
 ensure(!hold.visible&&!count(),'Discard failed to cancel pending transfer')
 for(capacity of [72,84,100]){
  for(let j=0;j<3;j++){
   const start=Math.ceil(j*capacity/3),end=Math.ceil((j+1)*capacity/3)
   ensure(check((end-1)/capacity,true)[2*j]>.9&&parcels().length===end-start-1,'Upgraded hold layout')
   check((end-1)/capacity,false)
  }
 }
 capacity=60
 check(0,false);ensure(count()===0,'Empty deck')
 // A different geometry for each discarded item. Observe the contact,
 // water sheet and final release of every temporary mesh.
 const thrown=()=>scene.children.filter(o=>o.name==='Jettisoned cargo')
 for(const name of names)stowage.throwLoad(name,1,0,0,-1)
 ensure(new Set(thrown().map(o=>o.geometry)).size===11,'Throw uses generic prop')
 check(0,false,94)
 ensure(scene.children.some(o=>o.name==='Splash'&&o.visible),'Splash absent')
 check(0,false,605)
 ensure(!thrown().length&&!scene.children.some(o=>o.name==='Splash'&&o.visible),'Expired effect')
 window.stage=check
 return {phases,lockers:bins.length,seatSounds:events.filter(e=>e==='settle').length}
}
window.show=([name,hour,f,rain])=>{
 view=name;precip=rain
 const ctrl=document.querySelector('#hour')
 ctrl.value=hour;ctrl.dispatchEvent(new Event('input'))
 stage(f,false,420)
 if(name==='filled'||name==='inside'||name==='night'||name==='tiers'){
  stage(f,true)
  stowage.receive(new Map([['Motor yağı',1]]))
  stage(f+.04,false,14)
 }else stage(f,name==='hold'||name==='steam',name==='steam'?57:208)
 az=angle=.62;el=tilt=.72;radius=zoom=71
 for(let i=0;i<170;i++){
  t+=.05;v=9;d=t*v;U.t.value=t;U.ship.value.set(0,0,-d)
  advanceTime(.05,t,0,-d);updateFront(.05,t,zoom);weatherPreview()
  U.drift.value.addScaledVector(U.windRate.value,.05)
  if(i>39){
   spectrum.update(t,.74);afloat(.05,0);U.vel.value=v/8.2;updateWake(0,-d,0,v,t)
   if(i>154)updateSeaLight()
  }
 }
 
 // The hook is separate from the inventory fixture in this mechanical test.
 frame(last+1)
 if(name==='drop'){
  for(const [i,name] of ['Motor yağı','Bakır kablo','Halat'].entries())
   stowage.throwLoad(name,1,0,0,-1,0,i*.392)
  // Age the particle spray as well as the floating bodies in this still.
  for(let j=0;j<160&&!U.splashOrigin.value.some(o=>o.w>0);j++){
   U.t.value=t-.167
   stage(f,false,1)
  }
  stage(f,false,10)
  U.t.value=t
  frame(last+1)
 }
 return [U.solarDir.value.y,U.lunarDir.value.y,U.clearSky.value,...U.hatchAngles.value]
}
`
;(async()=>{
 const code=fs.readFileSync('src/main.js','utf8').replaceAll('requestAnimationFrame(frame)','')
  .replace('updateFront(dt,t,zoom)','updateFront(dt,t,zoom);weatherPreview()')
  .replace('camera.updateMatrixWorld();updateStorm(t,camera)','camera.updateMatrixWorld();updateStorm(t,camera);U.flash.value=0;U.shock.value=0')
  .replace('dome.position.copy(camera.position)','look();dome.position.copy(camera.position)')
  .replace('updateLine(recovery.hauling,','updateLine(null,')+script
 const body=buildSync({stdin:{contents:code,resolveDir:require('node:path').resolve('src')},bundle:true,write:false,loader:{'.hdr':'binary','.ogg':'binary'}}).outputFiles[0].text
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const p=await b.newPage({viewport:{width:1440,height:810}}),errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-1500))})
  await p.addInitScript(()=>{let seed=78293;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)})
  await p.route('**/game.js',r=>r.fulfill({body,contentType:'text/javascript'}))
  await p.goto(pathToFileURL(path.resolve('index.html')).href+'?loot=1')
  const states=await p.evaluate(()=>window.verify())
  console.log(states)
  assert.equal(states.phases.length,3)
  for(const test of [['hold',720,.79,0],['full',720,1,.14],['stern',720,.79,.18],['snow',923,.9,0],['sun',1080,.8,0],['moon',0,.8,0],['steam',955,.8,0],['filled',720,.9,0],['inside',720,.96,0],['night',1280,.9,.34],['tiers',1025,.84,0],['drop',720,.79,0]]){
   if(process.argv.length>2&&!process.argv.includes(test[0]))continue
   console.log(test[0],await p.evaluate(args=>window.show(args),test))
   assert.deepEqual(errors,[])
   if(out)await p.screenshot({path:path.join(out,'oswo-'+test[0]+'.jpg'),quality:93})
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
