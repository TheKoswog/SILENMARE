const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const artifact=require('./artifact.cjs')
const profile=process.argv.includes('--profile')
const english=process.argv.includes('--en')
const night=process.argv.includes('--night')
const contents=require('node:fs').readFileSync('src/main.js','utf8').replaceAll('requestAnimationFrame(frame)','')
 .replace('rival.connect(ac,','window.ambientLevels=()=>[environment.gain.value,hullHits.gain.value];rival.connect(ac,')+`
 window.measure=()=>{
  const gl=renderer.getContext(),pixel=new Uint8Array(4)
  function draw(){
   frame(last+40)
   gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
  }
  draw()
  const frames=[]
  for(let i=0;i<805&&!loss.open;i++){
   if(i===4)d+=56
   const start=performance.now(),programs=renderer.info.programs.length
   draw()
   frames.push({age:+rival.age.toFixed(2),ms:Math.round(performance.now()-start),compiled:renderer.info.programs.length-programs})
  }
  return {lock:frames[4],overhead:frames.find(f=>f.age>=17.97),returnView:frames.find(f=>f.age>=19.57),lost:loss.open,
   track:pilot.radar.history.length,
   compiled:frames.filter(f=>f.compiled),slowest:frames.sort((a,b)=>b.ms-a.ms).slice(0,5),median:frames[frames.length>>1].ms}
 }
 window.seaState=()=>[...U.patrol.value.toArray(),U.blast.value.z]
 window.fadeAt=metres=>{
  const [sx,sz]=window.patrolPose()
  rival.update(.001,sx-metres,sz,yaw,miles,false,true)
  return U.patrolFade.value
 }
 window.patrolPose=()=>{
  const ship=scene.getObjectByName('VANTA / KESTREL 09')
  return [ship.position.x,ship.position.z,ship.rotation.y]
 }
 window.atRange=metres=>{
  const [sx,sz]=window.patrolPose(),range=Math.hypot(x-sx,-d-sz)
  x=sx+(x-sx)*metres/range
  d=-sz+(d+sz)*metres/range
  frame(last+1)
  return [rival.age,$("vanta").querySelector("b").textContent]
 }
 window.hatchDepth=()=>{
  const hull=scene.getObjectByName(T.PropertyBinding.sanitizeNodeName('Kestrel 09'))
  const point=hull.localToWorld(new T.Vector3(.89,5.8,-17.16))
  const down=new T.Vector3(0,-1,0).transformDirection(hull.matrixWorld)
  return new T.Raycaster(point,down).intersectObject(hull,true)[0]?.distance
 }
 window.hail=seconds=>{
  for(let i=0;i<seconds*20;i++)rival.update(.05,x,-d,yaw,miles,false,muted)
  frame(last+20)
  return [radio.tuning.channel,radio.tuning.receiving,radio.tuning.line]
 }
 window.lightPositions=()=>U.patrolLights.value.map(v=>v.toArray())
 window.meetPatrol=()=>{
  miles+=.43
  frame(last+35)
  window.atRange(305)
 }
 window.warTest=async night=>{
  await Promise.all([vessel.ready,cargoReady,stowage.ready,rival.ready])
  if(night){
   document.querySelector('[data-hour="0"]').click()
   for(let i=0;i<160;i++)advanceTime(.05,t,x,-d)
  }
  frame(last)
  miles=.181
  frame(last+35)
  const enemy=scene.getObjectByName("VANTA / KESTREL 09")
  const range=()=>Math.hypot(enemy.position.x-x,enemy.position.z+d)
  const first=range()
  d+=330
  frame(last+35)
  const pass=[enemy.visible,first,range(),rival.active,rivalBlocked()]
  for(let i=0;i<500;i++){
   rival.update(.05,x,-d,yaw,miles,false,true)
   if(rival.active||range()<=230)throw Error('The normal patrol crossed the safe lane')
  }
  return pass
 }
 window.moveBy=metres=>{
  d+=metres
  frame(last+35)
  return [rival.age,$("vanta").querySelector("b").textContent]
 }
 // Step the encounter clock between sampled renders, using the production
 // frame for launches, the impact and the transition to the loss dialog.
 window.shotAt=seconds=>{
  while(rival.age+.06<seconds)rival.update(.06,x,-d,yaw,miles,false,muted)
  frame(last+Math.max(0,(seconds-rival.age)*1000))
  const rocket=scene.getObjectByName('Flight')
  const fire=scene.getObjectByName('KestrelDeckFire')
  return [rival.age,boat.position.y,loss.open,rocket.visible,rocket.position.y,scene.getObjectByName('CellHatch').rotation.x,
   rocket.getObjectByName('KestrelExhaust').visible,fire.visible&&fire.parent.visible,scene.getObjectByName('KestrelPressure').visible]
 }`
const body=Buffer.from(require('esbuild').buildSync({stdin:{resolveDir:path.resolve('src'),contents},bundle:true,write:false,minify:true,
 loader:{'.hdr':'binary','.ogg':'binary'}}).outputFiles[0].contents)
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:profile?['--use-angle=d3d11','--enable-gpu']:['--enable-unsafe-swiftshader']})
 try{
  const p=await b.newPage({viewport:profile?{width:1280,height:720}:{width:1152,height:648}}),errors=[]
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,260))})
  p.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,320));console.error(errors.at(-1))}})
  await p.addInitScript(english=>{
   localStorage.setItem('silenmare.language',english?'en':'tr')
   sessionStorage.setItem('oswo.briefing.v3','1')
   window.sfx=[]
   const start=AudioBufferSourceNode.prototype.start
   AudioBufferSourceNode.prototype.start=function(...args){
    if(this.buffer)window.sfx.push(this.buffer.duration)
    return start.apply(this,args)
   }
   let seed=55;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  },english)
  await p.route('**/game.js',r=>r.fulfill({body,contentType:'text/javascript'}))
  await p.goto(pathToFileURL(path.resolve('index.html')).href)
  assert.deepEqual(await p.evaluate(()=>window.seaState()),[0,0,0,0,-1])
  const info=await p.evaluate(night=>window.warTest(night),night);console.log('patrol',info)
  assert(info[0]&&info[1]>425&&info[2]>270&&!info[3]&&!info[4])
  const fog=await p.evaluate(()=>[460,550,635,550,660].map(window.fadeAt))
  assert.equal(fog[0],1)
  assert(fog[1]>.5&&fog[1]<.6&&fog[2]>0&&fog[2]<.03)
  assert(Math.abs(fog[1]-fog[3])<.001)
  assert.equal(fog[4],0)
  await p.mouse.move(577,306);await p.keyboard.press('m')
  assert.deepEqual(await p.evaluate(()=>window.ambientLevels()),[1,1])
  // The fade test sailed out of range. Meet the next scheduled patrol.
  await p.evaluate(()=>window.meetPatrol())
  if(profile){
   const stats=await p.evaluate(()=>window.measure())
   console.log(stats)
   assert.deepEqual(errors,[])
   assert(stats.lock.age===0&&stats.returnView&&stats.lost)
   assert(stats.track>=2,'Bridge radar lost exterior position samples')
   assert(stats.compiled.every(f=>f.compiled<10),'Unexpected shader rebuild during strike')
   return
  }
  const move=n=>p.evaluate(n=>window.moveBy(n),n)
  assert.equal((await move(0))[0],-1)
  const pose=()=>p.evaluate(()=>window.patrolPose())
  const start=await pose()
  const lights=()=>p.evaluate(()=>window.lightPositions())
  const before=await lights()
  assert.equal(before.length,12)
  assert(before.every(([x,y,z,w])=>Number.isFinite(x+z)&&y>0&&w>0))
  assert.match(await p.textContent('#vantaCall'),english?/A warship/:/savaş gemisi/)
  const hail=await p.evaluate(t=>window.hail(t),english?4.4:3.6)
  assert.deepEqual(hail,['16',true,english?'What are you doing out here, you rat?':'Burada ne işin var, seni fare?'])
  await p.waitForFunction(()=>window.ambientLevels().every(v=>v>.45&&v<.50),null,{timeout:3000})
  assert(await p.isVisible('#vanta'))
  await p.screenshot({path:artifact('kestrel-warning.png')})
  const bounds=await p.locator('#vanta').boundingBox()
  console.log('HUD',bounds)
  assert(bounds.width<=250&&bounds.height<=32)
  assert.match(await p.textContent('#vanta'),/230 m/)
  await p.evaluate(()=>window.hail(3))
  const current=await pose(),travel=Math.hypot(current[0]-start[0],current[1]-start[1])
  assert((await lights()).every(([x,,z],i)=>Math.hypot(x-before[i][0],z-before[i][2])>30),
   'Reflections must follow the moving ship')
  assert(travel>35&&travel<46&&current[2]>start[2]+.1,'Patrol should advance and turn during VHF')
  assert.deepEqual((await p.evaluate(()=>window.seaState())).slice(0,2),current.slice(0,2))
  const setRange=metres=>p.evaluate(n=>window.atRange(n),metres)
  assert.deepEqual(await setRange(230.5),[-1,'231 m'])
  assert.deepEqual(await setRange(229.9),[0,'230 m'])
  assert(await p.isVisible('#vanta'))
  assert.equal(await p.getAttribute('#sound','aria-pressed'),'true')
  await p.keyboard.press('Space')
  const frozen=await pose()
  assert.equal((await move(0))[0],0)
  assert.deepEqual(await pose(),frozen)
  await p.keyboard.press('Space')
  for(const [phase,time] of Object.entries({reveal:.52,lock:3.75,closed:5.52,opening:7.12,open:8.16,launch:9.09,rise:10.53,track:12.51,flight:13.68,pressure:14.78,flash:14.86,impact:15.06,spray:15.45,burn:15.95,smoke:16.75,list:17.55,sink:21.51,loss:24.02})){
   const state=await p.evaluate(t=>window.shotAt(t),time)
   console.log(phase,state)
   assert.equal(state[7],time>14.65&&time<22.05,'Fire volume visibility at '+phase)
   assert.equal(state[8],time>=14.65&&time<15.14,'Shock front at '+phase)
   if(phase==='reveal'){
    await p.waitForFunction(()=>window.ambientLevels().every(v=>v>.15&&v<.18),null,{timeout:3000})
    assert(await p.isHidden('#vantaCall'))
    assert(!state[3])
   }
   if(phase==='lock'){
    assert.match(await p.textContent('#vantaCall'),english?/Light them up/:/Şunu aydınlatın/)
    assert(!state[3])
   }
   if(phase==='closed')assert(!state[3]&&state[5]===0)
   if(phase==='opening')assert(state[3]&&!state[6]&&state[5]>.5&&state[5]<1.45)
   if(phase==='open'){
    assert(state[3]&&!state[6]&&state[5]>Math.PI/2)
    assert(await p.evaluate(()=>window.hatchDepth())>1.5,'Launch well blocked by deck geometry')
   }
   if(phase==='launch'){
    assert(state[3]&&state[6]&&state[5]>Math.PI/2)
    const pos=await pose()
    assert(Math.hypot(pos[0]-frozen[0],pos[1]-frozen[1])>48,'Ship stopped during the cinematic')
   }
   if(phase==='rise'){
    await p.waitForFunction(()=>window.ambientLevels().every(v=>v>.26&&v<.30),null,{timeout:3000})
    const count=()=>p.evaluate(()=>window.sfx.filter(v=>Math.abs(v-5.7)<.003).length)
    assert.equal(await count(),1)
    await p.keyboard.press('Space')
    assert.equal((await move(0))[0],state[0])
    await p.keyboard.press('Space')
    await move(0)
    assert.equal(await count(),2,'Motor must resume during flight')
   }
   if(phase==='track')assert(state[4]>75)
   if(phase==='sink')assert(state[1]<-21)
   if(phase==='loss')await p.waitForTimeout(2300)
   await p.screenshot({path:artifact('kestrel-'+phase+'.png')})
   assert.deepEqual(errors,[])
  }
  assert(await p.isVisible('#voyageLoss'))
  assert.match(await p.textContent('#lossDetail'),/Kestrel 09/)
  assert.equal(await p.evaluate(()=>sessionStorage.getItem('oswo.briefing.v3')),null)
  const audio=await p.evaluate(()=>window.sfx)
  const voices=english?[3.68,2.943,1.599]:[2.8,2.859,1.683]
  for(const length of [...voices,5.32,.64,19.25,3.2,2.36,5.7,2.05,4.6,7.6])assert(audio.some(n=>Math.abs(n-length)<.003),'Missing sound '+length)
  assert.deepEqual(await p.evaluate(()=>window.seaState()),[0,0,0,0,-1])
  const reload=p.waitForEvent('load',{timeout:30000})
  await p.keyboard.down('Enter')
  await reload
  await p.keyboard.up('Enter')
  assert(await p.isHidden('#voyageLoss'))
  assert.deepEqual(await p.evaluate(()=>window.seaState()),[0,0,0,0,-1])
  console.log('Warship encounter and restart OK')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
