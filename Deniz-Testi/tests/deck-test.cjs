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
 U.storm.value=.74;U.rain.value=precip;U.squall.value=precip*.43
}
function look(){
 if(view==='drop'){
  camera.position.copy(boat.localToWorld(new V(-11.8,6.3,-7.52)))
  camera.lookAt(boat.localToWorld(new V(-3.02,2.23,-4.73)))
 }else if(view==='landing'||view==='steam'){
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
 const deck=boat.getObjectByName('Güverte yükü')
 const bins=deck.children.filter(o=>o.userData.fraction)
 let active=false,fraction=0
 Object.defineProperties(recovery,{hauling:{get:()=>active},fullness:{get:()=>fraction}})
 const angles=()=>Array.from(U.hatchAngles.value)
 const ensure=(ok,message)=>{if(!ok)throw Error(message)}
 function check(f,haul,steps=208){
  active=haul;fraction=f
  for(let i=0;i<steps;i++){
   stowage.update(1/60,f,camera,audio)
   for(const [k,b] of bins.entries())if(b.visible){
    ensure(!angles()[k>>1],'Load riding on an open hatch')
    ensure(!b.getObjectByName('Lid')&&!b.getObjectByName('Locker'),'Base case under load')
    const stack=b.getObjectByName('Bağlı yük').children.find(o=>o.isInstancedMesh)
    ensure(stack&&stack.position.y===.05,'Stack is not directly on its bearers')
    ensure(b.getObjectByName('Çapraz halat').isSkinnedMesh,'Missing rope')
   }
  }
  return angles()
 }
 const count=()=>bins.filter(b=>b.visible).length
 const hold=deck.getObjectByName('Ambar içi')
 const parcels=()=>hold.children.filter(o=>o.name==='Ambardaki malzeme'&&o.visible)
 const steam=deck.getObjectByName('Conta buharı')
 const events=[]
 const audio={vent:a=>events.push(a?'open':'close'),stowed:()=>events.push('settle')}
 const phases=[]
 for(let j=0;j<3;j++){
  const a=check(0,true,60)
  ensure(steam.visible&&hold.visible&&!parcels().length,'Pressure / empty hold')
  ensure(a[j*2]>.12&&a[j*2]<.65,'Opening too abrupt')
  const opened=check(0,true,125)
  ensure(opened.filter(v=>v!==0).length===2&&opened[j*2]>.9&&opened[j*2+1]<-1.2,'Wrong hatch pair')
  phases.push(opened.map(v=>+v.toFixed(2)))
  ensure(check(0,false,60)[j*2]>.38,'Closing too abrupt')
  ensure(check(0,false).every(a=>!a),'Canceled lift never seated')
 }
 ensure(vessel.hatches.every(h=>h.children.some(o=>o.isMesh&&o.name!=='Stiffener'&&o.name)), 'Missing steel panels')
 ensure(events.join()==='open,close,open,close,open,close','Seal audio '+events)
 check(0,true,37);stowage.receive(new Map([['Bakır kablo',1]]))
 check(.22,false,120)
 ensure(!count(),'Load installed before hatch closed')
 check(.22,false,94)
 ensure(hold.getObjectByName('Askı halatları').count>0&&parcels().some(p=>p.userData.type==='cable'&&p.position.y>3.4),'No moving cargo')
 check(.22,false,98)
 ensure(parcels().length===3&&parcels().every(p=>p.position.y<2.83),'No settled cargo')
 ensure(events.includes('settle'),'Missing landing sound')
 check(.22,false,248)
 ensure(count()===1&&!hold.visible,'Expected external load on the first bin')
 check(.79,true)
 ensure(count()===6&&parcels().length>0&&angles()[4]>1,'No free pair for a full deck')
 stowage.receive();check(.89,false,382)
 ensure(count()===6&&angles().every(a=>!a),'No available deck')
 check(.95,false);ensure(count()===6,'Unexpected base case')
 check(1,false);ensure(count()===6,'Full deck')
 const rope=bins[0].getObjectByName('Çapraz halat'),g=rope.geometry
 const p=g.getAttribute('position'),q=new V(),r=new V()
 const change=i=>{
  q.fromBufferAttribute(p,i)
  return rope.applyBoneTransform(i,r.copy(q)).distanceTo(q)
 }
 boat.rotation.z=.18;boat.rotation.x=.09;U.vel.value=1
 check(1,false,50);boat.updateMatrixWorld(true)
 let peak=0,slip=0
 for(let i=0;i<p.count;i++){
  if(p.getY(i)<.12)slip=Math.max(slip,change(i))
  if(p.getY(i)>.85)peak=Math.max(peak,change(i))
 }
 ensure(slip<.0001&&peak>.008&&peak<.095,'Tie-down limits '+slip+' / '+peak)
 boat.rotation.z=boat.rotation.x=0;U.vel.value=0
 check(.2,false);ensure(count()===1,'Discard did not unload')
 check(0,false);ensure(count()===0,'Empty deck')
 // A different geometry for each discarded item. Observe the contact,
 // water sheet and final release of every temporary mesh.
 const names=['Halat','Bakır kablo','Pil','Tatlı su','Kahve','Yedek parça','Mazot','Motor yağı','İlk yardım seti','Takım çantası','Konserve']
 const thrown=()=>scene.children.filter(o=>o.name==='Denize atılan yük')
 for(const name of names)stowage.throwLoad(name,1,0,0,-1)
 ensure(new Set(thrown().map(o=>o.geometry)).size===11,'Throw uses generic prop')
 check(0,false,94)
 ensure(scene.children.some(o=>o.name==='Sıçrama'&&o.visible),'Splash absent')
 check(0,false,605)
 ensure(!thrown().length&&!scene.children.some(o=>o.name==='Sıçrama'&&o.visible),'Expired effect')
 window.stage=check
 return {phases,peak,slip}
}
window.show=([name,hour,f,rain])=>{
 view=name;precip=rain
 const ctrl=document.querySelector('#hour')
 ctrl.value=hour;ctrl.dispatchEvent(new Event('input'))
 stage(f,false,420)
 if(name==='landing'){
  stage(f,true)
  stowage.receive(new Map([['Motor yağı',1]]))
  stage(f+.04,false,88)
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
  for(const test of [['hold',720,.79,0],['full',720,1,.14],['stern',720,.79,.18],['snow',923,.9,0],['sun',1080,.8,0],['moon',0,.8,0],['steam',955,.8,0],['landing',720,.8,0],['drop',720,.79,0]]){
   if(process.argv.length>2&&!process.argv.includes(test[0]))continue
   console.log(test[0],await p.evaluate(args=>window.show(args),test))
   assert.deepEqual(errors,[])
   if(out)await p.screenshot({path:path.join(out,'oswo-'+test[0]+'.jpg'),quality:93})
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
