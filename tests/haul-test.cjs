const {chromium}=require('playwright'),{buildSync}=require('esbuild'),fs=require('fs'),assert=require('node:assert/strict')
const src=fs.readFileSync('src/main.js','utf8').replaceAll('requestAnimationFrame(frame)','')
.replace(/\}\)\s*const updateCargo=/, '},()=>t*1000,()=>.9)\nconst updateCargo=')
.replace("const force=event===","window.wet.push(event);const force=event===")
const body=buildSync({stdin:{resolveDir:require('node:path').resolve('src'),contents:src+`
window.wet=[]
let load,items
const clampMesh=scene.getObjectByName('Yük kilitleri')
// The moving jib can mask duplicate cables baked into the hull. Check the
// resting sheave area in boat space, excluding the turret's moving assembly.
window.clearHead=async()=>{
 await vessel.ready
 const {jib}=vessel.crane
 const head=boat.worldToLocal(jib.localToWorld(new T.Vector3(0,.97,-10.908)))
 const point=new T.Vector3()
 for(const part of [...boat.children,...boat.getObjectByName('OSWO Mariner · 34 m').children]){
  if(!part.isMesh||!part.visible)continue
  const pos=part.geometry.attributes.position
  part.updateMatrix()
  for(let i=0;i<pos.count;i++){
   point.fromBufferAttribute(pos,i).applyMatrix4(part.matrix)
   if(point.distanceToSquared(head)<.3*.3)return false
  }
 }
 return true
}
window.start=async()=>{
 await Promise.all([vessel.ready,cargoReady,stowage.ready])
 items=updateCargo(0,t,x,-d,yaw)
 load=items.find(q=>q.object.name==='container'&&q.a<5)
 for(const q of items)q.x=-89
 load.x=-6.1;load.z=-11;load.yaw=1.42
 auto=false
 frame(last+30)
 return [load.inRange,load.distance]
}
window.run=(count,dt=.025)=>{
 let lockError=0
 for(let i=0;i<count;i++){
  t+=dt
  const list=updateCargo(dt,t,x,-d,yaw)
  recovery.update(list,dt,false,true,8,0)
  const rig=updateLine(recovery.hauling,dt,recovery.progress,recovery.duration)
  if(rig.tension>.5){
   for(let k=0;k<2;k++){
    const m=new T.Matrix4();clampMesh.getMatrixAt(k,m)
    const at=load.object.worldToLocal(new T.Vector3().setFromMatrixPosition(m))
    lockError=Math.max(lockError,Math.abs(Math.abs(at.z)-1.13),Math.abs(at.y-load.object.geometry.boundingBox.max.y))
   }
  }
 }
 return {lockError,pull:load.pull,grip:clampMesh.visible,started:recovery.progress,
  exists:!!load.object.parent,events:window.wet,age:load.sink}
}
window.soundCheck=async()=>{
 const ac=new OfflineAudioContext(2,44100*6,44100)
 const mix=soundscape(ac,ac.createGain(),ac.createGain(),{deck:ac.destination})
 await mix.ready
 mix.submerge('container',-.8)
 const steps=[[.35,()=>mix.flood('container','entry',-.8)],[2,()=>mix.flood('container','air',.8)]]
 const pending=steps.map(([at,callback])=>ac.suspend(at).then(()=>{callback();return ac.resume()}))
 const samples=await ac.startRendering()
 await Promise.all(pending)
 return [0,1].map(ch=>{
  const data=samples.getChannelData(ch)
  const energy=(a,b)=>data.subarray(a*44100,b*44100).reduce((s,v)=>s+v*v,0)
  return [energy(0,1.5),energy(2.1,4),energy(5.5,6)]
 })
}
window.sinkingTest=(kind,inverted)=>{
 const events=[],timing=[]
 const field=floatingCargo(new T.Scene(),{ship:U.ship,lightMix:U.lightMix},{height:(x,z)=>.12*Math.sin(x*.35-z*.54)},recovery,distanceToHull,null,null,
  (type,event,x,z)=>{events.push(event);timing.push([load.sink,x,z])},beamAt)
 const items=field(0,0,0,0,0)
 const load=items.find(i=>i.object.name===kind&&(kind!=='container'||i.a>5))
 for(const item of items)item.x=-87
 load.x=-11;load.z=-8;load.roll=inverted?Math.PI:0
 field(0,0,0,0,0)
 load.sink=0
 for(let i=1;i<=150;i++)field(1/24,i/24,0,0,0)
 return {events,timing,removed:!load.object.parent}
}
window.ram=(speed,dt)=>{
 const water={height:()=>0}
 const impacts=[],events=[]
 const field=floatingCargo(new T.Scene(),{ship:U.ship,lightMix:U.lightMix},water,recovery,distanceToHull,null,
  (...args)=>impacts.push(args[3]),(kind,event)=>events.push(event),beamAt)
 const cargo=field(0,0,0,0,0)
 for(const q of cargo)q.x=-99
 const obj=cargo.find(q=>q.a>5&&q.a<10)
 obj.x=7;obj.z=-7;obj.yaw=1.57
 field(0,0,0,0,0)
 for(let k=1;k<=6/dt;k++)field(dt,k*dt,Math.min(5.3,k*dt*speed),0,0)
 obj.object.updateMatrix()
 return {impacts,events,angle:obj.roll,up:obj.object.matrix.elements[5]}
}
`},bundle:true,write:false,loader:{'.hdr':'binary','.ogg':'binary'}}).outputFiles[0].text
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage(),errors=[]
 await p.addInitScript(()=>{let seed=429;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)})
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await p.route('**/game.js',r=>r.fulfill({body,contentType:'text/javascript'}))
 const url=require('url').pathToFileURL(process.cwd()+'/index.html').href+'?loot=1'
 for(const fast of [false,true]){
  await p.goto(url+(fast?'':'&winch=1'))
  const state=await p.evaluate(()=>start())
  assert(state[0])
  if(!fast)assert(await p.evaluate(()=>clearHead()),'Fixed rigging at the resting crane head')
  const run=n=>p.evaluate(count=>run(count),n)
  await p.keyboard.down('f')
  const pulling=await run(fast?32:250)
  console.log({fast,pulling})
  assert(pulling.grip&&pulling.pull>.25&&pulling.lockError<.001)
  await p.keyboard.up('f')
  const stopped=await run(50)
  assert(!stopped.grip&&stopped.age===null&&stopped.pull<.002)
  await p.keyboard.down('f')
  const done=await run(fast?41:401)
  await p.keyboard.up('f')
  assert(done.age!==null&&!done.started)
  const after=await run(244)
  assert(!after.exists)
  assert.deepEqual(after.events,['entry','air'])
  if(!fast){
   for(const kind of ['container','crate','drum']){
    for(const flipped of kind==='container'?[false,true]:[false]){
     const {events,timing,removed}=await p.evaluate(args=>sinkingTest(...args),[kind,flipped])
     assert.deepEqual(events,['entry','air'])
     const [[start,x,z],[end,u,v]]=timing
     assert(start>0&&end>start&&end<6&&removed)
     assert(timing.flat().every(Number.isFinite))
     if(kind==='container')assert(Math.hypot(x-u,z-v)>5)
    }
   }
   const [left,right]=await p.evaluate(()=>soundCheck())
   assert(left[0]>right[0]*2&&right[1]>left[1]*2&&left[2]+right[2]<.001)
  }
  for(const speed of [1.7,10]){
   const result=await p.evaluate(a=>ram(...a),[speed,fast?.05:1/60])
   console.log({speed,...result})
   assert.equal(result.impacts.length,1)
   if(speed>5){
    assert(result.up<-.85);assert.deepEqual(result.events,['turn'])
   }else{assert(result.up>.85);assert.equal(result.events.length,0)}
  }
 }
 assert.deepEqual(errors,[])
 }finally{await b.close()}
})()
