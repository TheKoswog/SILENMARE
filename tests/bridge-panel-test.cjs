const {chromium}=require('playwright')
const {buildSync}=require('esbuild')
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs')
const {pathToFileURL}=require('node:url')
const probe=`
import {watchMotion} from "./ship/bridge-climate.js"
window.findPapers=()=>{for(let i=0;i<6;i++)recovery.archive.recover()}
window.paperSoundReady=()=>!!paperSound?.buffer?.duration
window.pageFoley=()=>({level:paperGain.gain.value,rate:paperSound.playbackRate.value})
window.cockpit=async(cmd,value=1)=>{
 await Promise.all([vessel.ready,cargoReady,stowage.ready])
 const drive=vessel.drive
 function hour(n){
  const h=$('hour');h.value=n;h.dispatchEvent(new Event('input'))
 }
 function tick(n){
  for(let i=0;i<n;i++){
   const dt=.05
   play(dt);t+=dt;U.t.value=t
   advanceTime(dt,t,x,-d);updateFront(dt,t,zoom);wipeGlass(dt)
   if(i===n-1){spectrum.update(t,U.storm.value);afloat(dt,yaw);updateWake(x,-d,yaw,v,t)}
  }
 }
 if(cmd==='exterior'){
  document.body.classList.add('clean')
  bridgeMode(false)
  window.inspectBridge=value
 }
 if(cmd==='enter'){
  document.body.classList.add('clean')
  bridgeMode(true);hour(785);tick(189)
 }
 if(cmd==='captain'){
  pilot.room.action('warmer')
  pilot.room.temperature=30
  const room=pilot.room
  // Defer speech until the rendered frame can dispatch it to both displays.
  for(let i=0;i<28;i++)room.step(.05,true,drive,U,v,false)
 }
 if(cmd==='tuning'){
  const {channel,name,receiving,level,line,paused,queued,pending}=radio.tuning
  return {channel,name,receiving,level,line,paused,queued,pending}
 }
 if(cmd==='cadence'){
  const panel=boat.getObjectByName('Panel')
  const texture=w=>panel.children.find(o=>o.material?.map?.image.width===w).material.map
  const a=texture(538),b=texture(854),first=a.version,second=b.version
  let maxGap=0,last=0,different=0
  for(let i=1;i<=60;i++){
   const prev=b.version
   pilot.point(camera,true,{...window.lastInstruments,dt:1/60,t:t+i/60,rudder:i*.008,yaw:i*.002})
   if(prev!==b.version){maxGap=Math.max(maxGap,i-last);last=i}
   if(a.version-first!==b.version-second)different++
  }
  return {scope:a.version-first,data:b.version-second,different,maxGap}
 }
 if(cmd==='restState'){
  return {phase:pilot.rest.phase,clip:pilot.room.restSound?.id,elapsed:pilot.room.restSound?.elapsed,caption:$('cabinRemark').hidden?'':$('cabinRemark').textContent,course:pilot.rest.course,autopilot,yaw,v,x,d,closed:pilot.room.sleep,dropped,paused,
   minute:gameMinute(),clock:$('digits').textContent,rate:gameRate(),hold:1-Number(document.querySelector('.wakeArc').style.strokeDashoffset||1)}
 }
 if(cmd==='advanceRest')pilot.rest.advance(value,$('digits').textContent)
 if(cmd==='deflect')yaw+=value
 if(cmd==='alarm')warningTime=value
 if(cmd==='anchored'){dropped=true;anchorAge=60;v=0;lockSpeed=0}
 if(cmd==='climateMotion'){
  const out=new T.Vector2()
  let peak=0,baseline=0,still=0,hotDelta=0,previous=0
  for(let i=0;i<1200;i++){
   const time=i/60
   const m=watchMotion({time,cold:1,hot:0},1/60,0,false,out)
   peak=Math.max(peak,m.length())
   if(m.y===0)baseline++
   still=Math.max(still,watchMotion({time,cold:1,hot:0},1/60,0,true,out).length())
   const hot=watchMotion({time,cold:0,hot:1},1/60,0,false,out)
   if(i)hotDelta=Math.max(hotDelta,Math.abs(previous-hot.x))
   previous=hot.x
  }
  return {peak,baseline,still,hotDelta}
 }
 if(cmd==='beams')return boat.children.filter(o=>o.material?.uniforms?.flux&&o.material.uniforms.reach)
  .map(o=>({visible:o.visible,flux:o.material.uniforms.flux.value}))
 if(cmd==='cupClearance'){
  const mug=pilot.controls.find(o=>o.userData.action==='coffee').parent
  const hand=mug.parent.parent.getObjectByName('Watch / hands')
  let count=0,closest=Infinity,thumb=Infinity,armLength=0,angle=0
  const v=new V()
  hand.traverseVisible(o=>{
   if(o.name==='Forearm'){
    armLength=o.children[0].getWorldPosition(v).distanceTo(o.getWorldPosition(new V()))
    angle=o.quaternion.angleTo(new T.Quaternion())
   }
   if(!o.isSkinnedMesh||o.name==='Jacket')return
   for(let i=0;i<o.geometry.attributes.position.count;i++){
    mug.worldToLocal(o.localToWorld(o.getVertexPosition(i,v)))
    if(o.skeleton.bones[o.geometry.attributes.skinIndex.getX(i)].name.startsWith('thumb')){
     for(let j=0;j<=9;j++){
      const a=j*Math.PI/9
      thumb=Math.min(thumb,Math.hypot(v.x+.036+.035*Math.sin(a),v.y-.064-.03*Math.cos(a),v.z-.01-.011*Math.sin(a)))
     }
    }
    if(v.y>.011&&v.y<.116){count++;closest=Math.min(closest,Math.hypot(v.x,v.z))}
   }
  })
  return {count,closest,thumb,armLength,angle}
 }
 if(cmd==='time')hour(value)
 if(cmd==='pan')pilot.drag(...value)
 if(cmd==='boost'){
  keys.shift=1;tick(157)
 }
 if(cmd==='climate'){
  // Let the cabin settle while the radio is busy. At the next real frame
  // the captain can react if the air is still too hot or cold.
  for(let i=0;i<value;i++)pilot.room.step(.05,true,drive,U,v,false)
 }
 if(cmd==='supply'){pilot.room.supply=value;return}
 if(cmd==='gesture')pilot.hands.update(value)
 if(cmd==='tick')tick(value)
 if(cmd==='close'){bridgeMode(false)}
 if(cmd==='hud')document.body.classList.toggle('clean')
 if(cmd==='focus')for(let i=0;i<23;i++)pilot.fov(camera.aspect,.04)
 if(cmd==='momentum')for(let i=0;i<value;i++)play(.05)
 if(!['get','momentum','tick'].includes(cmd))frame(last+(cmd==='wall'?value*1000:40))
 if(cmd==='exterior'){
  window.inspectBridge=0
  const fitted=boat.getObjectByName('Mariner / bridge')
  const visible=[]
  fitted.traverseVisible(o=>visible.push(o.name))
  return {glazed:vessel.glazing.visible,visible,inner:boat.getObjectByName('Köprüüstü').visible}
 }
 if(cmd==='boost')keys.shift=0
 const bounds=Object.fromEntries(pilot.controls.map(m=>{
  const p=m.getWorldPosition(new V()).project(camera)
  return [m.userData.action,[(p.x+1)*innerWidth/2,(1-p.y)*innerHeight/2].map(Math.round)]
 }))
 const room=pilot.room
 return {bounds,gesture:pilot.hands?.active,age:Math.min(...drive.film.value.image.data),
  light:room.light.r,temperature:room.temperature,target:room.target,blower:room.blower,fan:room.fan,
  lamps:room.lights,enabled:room.enabled,hot:room.hot,cold:room.cold,pressed:grip?.action,anchor:dropped,running,lock:lockSpeed===null?null:lockSpeed*1.94384,v,helm,
  rain:U.rain.value,squall:U.squall.value,range:pilot.radar?.range,north:pilot.radar?.north,
  open:drive.opened.value.toArray(),mode:drive.mode,speed:drive.speed,phase:drive.phase,
  fov:camera.fov,inside:aboard,muted,ready:ac?.state,wind:meteo.sample().wind}
}
`
;(async()=>{
 const contents=fs.readFileSync('src/main.js','utf8').replaceAll('requestAnimationFrame(frame)','')
  .replace('pilot.point(camera,inside,{','pilot.point(camera,inside,window.lastInstruments={')
  .replace('pull.camera(camera,',`
   if(window.inspectBridge){
    const aft=window.inspectBridge==='aft'
    camera.position.copy(boat.localToWorld(aft?new V(-6.25,6.81,6.18):new V(8*window.inspectBridge,6.6,1.3)))
    camera.up.set(0,1,0).applyQuaternion(boat.quaternion)
    camera.lookAt(boat.localToWorld(aft?new V(-.36,6.31,2.25):new V(0,6.23,3.32)))
    camera.up.set(0,1,0)
    camera.fov=26;camera.updateProjectionMatrix()
   }
   pull.camera(camera,`)+probe
 const body=buildSync({stdin:{resolveDir:path.resolve('src'),contents},write:false,bundle:true,loader:{'.hdr':'binary','.ogg':'binary'}}).outputFiles[0].text
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const p=await b.newPage({viewport:{width:1600,height:900}}),errors=[]
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  p.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(-1300));console.error(errors.at(-1))}})
  await p.addInitScript(()=>localStorage.setItem('silenmare.language','tr'))
  await p.route('**/game.js',r=>r.fulfill({body,contentType:'text/javascript'}))
  await p.goto(pathToFileURL(path.resolve('index.html')).href)
  const run=(cmd,value)=>p.evaluate(([c,v])=>window.cockpit(c,v),[cmd,value])
  const snap=async name=>{
   if(process.env.SEA_QA)await p.screenshot({path:path.join(process.env.SEA_QA,name+'.jpg'),quality:96})
   assert.deepEqual(errors,[])
  }
  let state=await run('enter')
  assert(state.inside&&state.rain>.9&&state.wind>0)
  const down=async id=>{
   const [x,y]=(await run('get')).bounds[id]
   await p.mouse.move(x,y);await p.mouse.down()
   assert.equal((await run('get')).pressed,id,'hit '+id+' @ '+x+','+y)
   return [x,y]
  }
  const click=async id=>{await down(id);await p.mouse.up()}
  if(process.argv.includes('--rest')){
   const motion=await run('climateMotion')
   console.log(motion)
   assert(motion.still===0&&motion.peak<.00056&&motion.peak>.00025&&motion.hotDelta<.000016&&motion.baseline>960)
   const chair=async()=>{
    await run('pan',[485,80])
    const [x,y]=(await run('get')).bounds.rest
    assert(x>0&&x<1600&&y>0&&y<900)
    await p.mouse.move(x,y);await p.mouse.click(x,y)
    assert.equal((await run('restState')).phase,'sit')
   }
   await run('pan',[485,80]);await snap('watch-seat')
   await run('pan',[-485,-80])
   const ap=p.locator('#autopilot')
   assert.equal(await ap.getAttribute('aria-pressed'),'false')
   await click('autopilot')
   assert.equal((await run('get')).gesture,'autopilot')
   await run('gesture',.8);await run('hud')
   assert.equal(await ap.getAttribute('aria-pressed'),'true')
   await snap('ap-helm')
   await ap.click()
   assert.equal((await run('restState')).autopilot,null)
   await p.keyboard.down('o');await p.keyboard.down('o');await p.keyboard.up('o')
   assert.equal(await ap.getAttribute('aria-pressed'),'true')
   await run('deflect',-.135);await run('momentum',210)
   const steered=await run('restState')
   assert(Math.abs(steered.autopilot.course-steered.yaw)<.009)
   await p.keyboard.press('a')
   assert.equal(await ap.getAttribute('aria-pressed'),'false')
   await ap.click();await p.locator('#throttle').fill('3')
   assert.equal((await run('restState')).autopilot,null)
   await run('hud')
   await click('focus');await run('focus')
   await click('autopilot');await run('gesture',.82)
   const selected=(await run('restState')).autopilot
   assert(Math.abs(selected.speed*1.94384-3)<.01)
   await p.mouse.move(75,110);await snap('ap-detail')
   await click('focus');await run('focus')
   await run('deflect',.075)
   await chair()
   assert.equal((await run('restState')).course,selected.course)
   await run('advanceRest',1.17);await snap('watch-walk')
   const sleepy=await run('restState')
   assert.equal(sleepy.clip,'drowse')
   assert.equal(sleepy.caption,'Biraz uyumam lazım.')
   await run('hud');await snap('watch-sleep-line');await run('hud')
   await run('advanceRest',.91);await snap('watch-seated')
   await run('advanceRest',1.21);await snap('watch-drowsy')
   await run('advanceRest',.94);await p.waitForTimeout(510);await snap('watch-asleep')
   const start=await run('restState')
   assert(start.phase==='asleep'&&start.closed===1&&start.v>0)
   assert.deepEqual(start.autopilot,selected)
   assert.equal(start.clip,'sleep')
   assert.equal(start.caption,'')
   assert(await p.locator('#watchRest canvas').isHidden())
   assert.equal(await p.locator('#watchRest').evaluate(v=>getComputedStyle(v).backgroundColor),'rgb(0, 0, 0)')
   assert.equal(await p.locator('#watchRest strong').innerText(),start.clock)
   assert.equal(await p.locator('.restInfo').evaluate(v=>getComputedStyle(v).backgroundImage),'none')
   assert.equal(await p.locator('.restCourse.sailing b').textContent(),'Otomatik pilot')
   assert.equal(await p.locator('.restCourse em').last().textContent(),'3,0 kn')
   assert.equal(await p.locator('#watchRest span').innerText(),'Uyanmak için F tuşunu basılı tut')
   assert.deepEqual(await p.locator('.wakeHold svg').boundingBox(),await p.locator('.wakeHold').boundingBox())
   await run('advanceRest',3.1)
   const dot=()=>p.locator('.restCourse b').evaluate(el=>{
    const s=getComputedStyle(el,'::before')
    return {color:s.backgroundColor,animation:s.animationName,opacity:Number(s.opacity)}
   })
   const pulse=await dot()
   assert.equal(pulse.color,'rgb(255, 255, 255)')
   assert.equal(pulse.animation,'autopilotPulse')
   await p.waitForTimeout(550)
   assert(await p.isVisible('.restPrompt'))
   await p.waitForFunction(()=>Number(getComputedStyle(document.querySelector('.restCourse b'),'::before').opacity)>.9)
   await p.waitForFunction(()=>Number(getComputedStyle(document.querySelector('.restCourse b'),'::before').opacity)<.25)
   await p.waitForFunction(()=>Number(getComputedStyle(document.querySelector('.restCourse b'),'::before').opacity)>.9)
   await snap('watch-black')
   await p.keyboard.down('f')
   const beforePause=await run('restState')
   await p.keyboard.press('p')
   await run('wall',60)
   assert((await run('restState')).paused)
   assert.equal((await dot()).animation,'none')
   assert.equal((await run('restState')).elapsed,beforePause.elapsed)
   assert.equal((await run('restState')).minute,beforePause.minute)
   await p.keyboard.press('Space')
   assert(!(await run('restState')).paused)
   await p.keyboard.up('f')
   await run('deflect',.135)
   await run('momentum',210)
   const end=await run('restState')
   console.log({start,end})
   assert(Math.abs(end.course-end.yaw)<.009&&end.d>start.d+8&&Math.abs(end.v-start.v)<.06)
   await p.keyboard.press('Space')
   await p.mouse.click(770,421);await p.mouse.wheel(0,400);await p.keyboard.press('a')
   await p.keyboard.down('f');await p.waitForTimeout(460);await run('frame')
   const partial=await run('restState')
   assert(partial.phase==='asleep'&&partial.hold>.3&&partial.hold<1)
   assert(await p.isVisible('.restPrompt'))
   await snap('watch-hold')
   await p.keyboard.up('f');await run('frame')
   assert.equal((await run('restState')).hold,0)
   const wake=async()=>{
    await p.keyboard.down('f');await p.waitForTimeout(1240)
    await run('frame');await p.keyboard.up('f')
    assert.equal((await run('restState')).phase,'return')
   }
   await wake()
   assert.equal((await run('restState')).autopilot,null)
   await p.waitForTimeout(200)
   await run('advanceRest',.23);await snap('watch-waking')
   assert.match(await p.locator('#watchRest').evaluate(v=>v.style.backdropFilter),/blur/)
   await run('advanceRest',.56)
   const awake=await run('restState')
   assert.equal(awake.clip,'rise')
   assert.equal(awake.caption,'Pekâlâ, dümene dönelim.')
   await run('hud');await snap('watch-wake-line');await run('hud')
   await run('advanceRest',.93)
   assert.equal((await run('restState')).clip,'rise')
   await run('advanceRest',1.3)
   assert.equal((await run('restState')).caption,'')
   assert.equal((await run('restState')).phase,'')
   assert(await p.locator('#watchRest').isHidden())
   await chair();await run('advanceRest',4.5)
   assert((await run('restState')).autopilot)
   await run('alarm')
   assert.equal((await run('restState')).autopilot,null)
   assert.equal((await run('restState')).phase,'')
   assert.equal((await run('restState')).clip,'startle')
   assert.equal((await run('restState')).caption,'')
   await run('alarm',0)
   await run('anchored');await run('time',1365)
   await p.keyboard.press('o')
   assert.equal((await run('restState')).autopilot,null)
   assert.equal(await ap.getAttribute('aria-disabled'),'true')
   await chair();await run('advanceRest',4.1)
   await run('momentum',40)
   const moored=await run('restState')
   assert(moored.dropped&&moored.v===0)
   await run('wall',60)
   const later=await run('restState')
   assert.equal(later.phase,'asleep')
   assert.equal(later.clip,'sleep')
   assert.equal(later.clock,'01:45')
   assert.equal(await p.locator('#watchRest strong').innerText(),later.clock)
   assert(await p.isHidden('.restCourse'))
   assert(await p.isVisible('.restPrompt'))
   assert.equal(await p.locator('#watchRest').evaluate(v=>getComputedStyle(v).backgroundColor),'rgb(0, 0, 0)')
   assert(await p.isHidden('.restCourse em:first-of-type'))
   assert(Math.abs(later.minute+1440-moored.minute-180)<1e-7)
   assert.equal(later.rate,0)
   await p.waitForTimeout(500);await snap('watch-midnight')
   await wake()
   assert.equal((await run('restState')).clip,'rise')
   const stopTime=(await run('restState')).minute
   await run('advanceRest',1.67)
   assert.equal((await run('restState')).phase,'')
   assert.equal((await run('restState')).minute,stopTime)
   await run('time',1297);await run('tick',198);await run('frame')
   const beams=await run('beams')
   assert.equal(beams.length,4)
   assert(!beams[0].visible&&!beams[2].visible&&beams.every(b=>b.flux<.22))
   await snap('watch-horizon')
   await run('pan',[485,80]);await snap('watch-night')
   await run('pan',[-485,-80])
   await chair();await run('advanceRest',4.5);await run('close')
   for(const side of [1,-1,'aft']){
    const ext=await run('exterior',side)
    assert(ext.glazed&&!ext.inner&&['WatchSeat','Panel','SashR','Dümen simidi'].every(n=>ext.visible.includes(n)))
    await snap(side===1?'watch-exterior':side===-1?'watch-port':'watch-aft')
   }
   assert.equal((await run('restState')).phase,'')
   assert(await p.locator('#watchRest').isHidden())
   console.log('Rest, autopilot, alarm, anchor and return passed.')
   assert.deepEqual(errors,[])
   return
  }
  await snap('helm')
  await run('hud');await snap('pilot-hud');await run('hud')
  if(process.argv.includes('--vhf')){
   const cadence=await run('cadence')
   console.log(cadence)
   assert(cadence.data>=29&&cadence.data<=31&&cadence.different===0&&cadence.maxGap<=3)
   await run('frame')
   await run('pan',[-218,12]);await snap('vhf-station')
   await run('time',1290)
   console.log(await run('tuning'))
   await click('vhfFocus');await run('focus');await snap('vhf-console')
   assert((await run('tuning')).pending)
   await click('vhfHandset');await run('gesture',.235);await snap('vhf-pickup')
   for(let i=0;i<30&&!(await run('tuning')).receiving;i++){await p.waitForTimeout(65);await run('frame')}
   await p.waitForTimeout(880);await run('gesture',.9)
   const rx=await run('tuning')
   console.log(rx)
   assert(rx.receiving&&rx.channel==='16'&&rx.level>0&&rx.line.length>1&&rx.queued===0)
   await snap('vhf-live')
   await click('vhfPlay');await run('gesture',.9)
   assert((await run('tuning')).paused)
   await click('vhfLog');await run('gesture',.9);await snap('vhf-log')
   await run('time',1350)
   assert.equal((await run('tuning')).channel,'SOS')
   await click('vhfPrev');await run('gesture',.9)
   assert.equal((await run('tuning')).channel,'16')
   await click('vhfNext');await run('gesture',.9)
   assert.equal((await run('tuning')).channel,'SOS')
   await run('captain');await run('frame')
   assert.match(await p.locator('#cabinRemark').innerText(),/sıcak/)
   await snap('vhf-captain')
   await click('vhfFocus')
   state=await run('focus')
   assert(state.fov>60)
   console.log('VHF reception, pause, log, channel selection and focus passed.')
   assert.deepEqual(errors,[])
   return
  }
  await p.evaluate(()=>window.findPapers())
  await p.keyboard.press('n')
  await p.waitForSelector('#caseReader[open]')
  await p.waitForFunction(()=>paperSoundReady())
  const archiveLevel=()=>p.evaluate(()=>window.pageFoley())
  assert(Math.abs((await archiveLevel()).level-.7)<.001)
  await p.keyboard.press('ArrowLeft')
  await p.waitForFunction(()=>window.pageFoley().rate>1)
  await p.waitForTimeout(48)
  const turn=await archiveLevel()
  assert(turn.level<=.49)
  await p.keyboard.press('ArrowRight')
  await p.keyboard.press('Escape')
  assert(Math.abs((await archiveLevel()).level-.7)<.001)
  await run('pan',[148,102])
  await click('fan');await run('gesture',.23);await snap('bare-right')
  for(let i=0;i<3;i++)await click('fan')
  await run('gesture',.83);await snap('new-lever')
  await run('pan',[-296,0]);await click('radio');await run('gesture',.23);await snap('bare-left')
  await run('pan',[148,-102])
  await click('coffee')
  state=await run('gesture',.84);assert.equal(state.gesture,'coffee');await snap('coffee')
  await run('gesture',.225);await snap('lift')
  state=await run('gesture',.465);assert.equal(state.gesture,'coffee');await snap('drink')
  const fit=await run('cupClearance')
  assert(Math.abs(fit.armLength-.264)<.0001&&fit.angle<=.3201&&fit.thumb<.008,JSON.stringify(fit))
  assert(fit.count>300&&fit.closest>.043&&fit.closest<.056,JSON.stringify(fit))
  state=await run('gesture',1.98);assert(!state.gesture);await snap('rest')
  if(process.env.SEA_QA){
   await click('coffee')
   await run('pan',[0,134])
   for(let frame=0;frame<35;frame++)await run('frame')
   await snap('cup-close')
   await run('gesture',2.2)
   await run('pan',[0,-134])
  }
  await click('lamps')
  state=await run('gesture',.21);assert.equal(state.gesture,'lamps');await snap('hand')
  await run('gesture',.52)
  state=await run('climate',20)
  assert.equal(state.lamps,2);await snap('red-watch')
  await click('lamps');state=await run('climate',20);assert.equal(state.lamps,0)
  await snap('unlit')
  await click('lamps');await click('fan')
  state=await run('climate',60)
  assert(state.fan===1&&state.blower>.29&&state.blower<.35)
  await click('hvac')
  state=await run('climate',48);assert(!state.enabled&&state.blower<.02)
  await click('hvac')
  for(let i=0;i<3;i++)await click('fan')
  await click('dialCool')
  assert.equal((await run('get')).target,20)
  await click('dialWarm')
  const [u,v]=(await run('get')).bounds.dialWarm
  await p.mouse.move(u,v);await p.mouse.wheel(0,-120)
  await p.waitForFunction(async()=> (await window.cockpit('get')).target===22,null,{timeout:3000})
  for(let i=0;i<12;i++)await click('warmer')
  state=await run('climate',222)
  assert(state.enabled&&state.fan===0&&state.target===32&&state.hot>.79)
  const remark=p.locator('#cabinRemark')
  assert.match(await remark.innerText(),/sıcak/)
  await snap('hot');await run('hud');await snap('hot-spoken');await run('hud')
  for(let i=0;i<21;i++)await click('cooler')
  state=await run('climate',356)
  assert(state.target===12&&state.cold>.83&&state.hot===0)
  assert.match(await remark.innerText(),/buz/)
  await snap('cold');await run('hud');await snap('cold-spoken');await run('hud')
  for(let i=0;i<9;i++)await click('warmer')
  state=await run('climate',448)
  assert(state.target===21&&state.temperature>20&&!state.hot&&!state.cold)
  await run('pan',[215,60]);await snap('reading')
  await click('reading');state=await run('climate',22);assert.equal(state.lamps,2)
  await click('reading');await click('reading');await run('climate',22)
  await run('pan',[-215,-60])
  await click('port');await click('starboard')
  await run('tick',93)
  state=await run('frame')
  assert.deepEqual(state.open,[1,1])
  await snap('windows')
  state=await run('climate',148)
  assert(state.temperature<16.5,'Open windows should admit cold air')
  await click('wipe');await click('wipe')
  state=await run('tick',76)
  assert.equal(state.mode,2);assert.equal(state.phase,0)
  await click('port');await click('starboard')
  await run('gesture',.8);await run('tick',168);state=await run('frame')
  assert(state.age>240);await snap('rain-parked')
  await run('pan',[-265,-60]);await snap('rain-port')
  await run('pan',[530,0]);await snap('rain-starboard')
  await run('pan',[-265,60]);await click('wipe')
  await run('tick',38)
  state=await run('frame')
  assert.deepEqual(state.open,[0,0]);assert(state.age<12);await snap('swept')
  await run('climate',298)
  await click('focus')
  state=await run('focus')
  assert(state.fov<45)
  await snap('wx')
  await click('out');await run('frame');await snap('wx-2km');await click('in')
  await click('in');await click('north')
  state=await run('frame')
  assert(state.north&&state.range===500)
  await click('out');await click('focus')
  state=await run('focus')
  assert(state.fov>55&&state.range===1000)
  await click('d');await run('gesture',.215);await snap('turn-hand')
  assert((await run('momentum',3)).helm>.2)
  await click('s')
  assert((await run('get')).lock<3)
  await down('w')
  state=await run('momentum',42);await p.mouse.up()
  assert(state.v>3.5)
  await down('s')
  assert((await run('momentum',30)).v<state.v);await p.mouse.up()
  for(const id of ['a','d']){
   await down(id)
   state=await run('momentum',21)
   assert(id==='a'?state.helm<-.6:state.helm>.6)
   await p.mouse.up()
  }
  const [a,leverY]=(await down('lever'))
  await p.mouse.move(a,leverY-250)
  assert.equal((await run('get')).lock,22)
  await run('gesture',.22);await snap('lever-hand');await run('frame');await snap('full-ahead')
  await run('pan',[159,65]);await snap('ahead-detail');await run('pan',[-159,-65])
  await p.mouse.move(a,leverY+260);await p.mouse.up()
  assert.equal((await run('get')).lock,-6)
  await click('neutral')
  assert.equal((await run('get')).lock,0)
  await click('anchor');await click('w')
  state=await run('momentum',40)
  assert(state.anchor&&state.v===0)
  await click('anchor')
  state=await run('boost')
  assert(Math.abs(state.v*1.94384-33)<.2)
  await snap('boost')
  await click('engine')
  state=await run('momentum',42)
  assert(!state.running&&!state.anchor)
  await run('pan',[0,135]);await run('time',80);await run('tick',172);await run('frame')
  const [wx,wy]=await down('wheel')
  await p.mouse.move(wx-200,wy)
  assert((await run('momentum',21)).helm<-.8)
  await run('gesture',.215);await snap('wheel-held')
  await p.mouse.up();await run('momentum',36);await run('frame')
  await run('gesture',.8);await snap('night')
  await run('supply',0);state=await run('climate',22)
  assert(state.light<.001&&state.lamps===1)
  await run('supply',1);state=await run('climate',22)
  assert(state.light>.98)
  await p.keyboard.press('l');state=await run('climate',18)
  assert(state.lamps===0&&state.light<.001)
  await p.keyboard.press('l');state=await run('climate',18)
  assert(state.lamps===1&&state.light>.98)
  await click('lamps');await run('climate',22);await snap('night-red')
  await click('lamps');await run('gesture',.83);await run('climate',22);await snap('night-off')
  await click('lamps');await run('climate',22)
  await run('time',785);await run('tick',168);await run('pan',[0,-48])
  await snap('instruments')
  await click('coffee')
  await run('gesture',1.21)
  state=await run('close')
  assert(!state.gesture)
  assert(await p.locator('#bridgeWeather').isHidden())
  assert(await remark.isHidden())
  console.log('Hands, mug clearance, light interruption, controls, both sashes, heating, cooling, fan, lighting, subtitles, wipers, radar, anchor and engine passed.')
  assert.deepEqual(errors,[])
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
