const artifact=require('./artifact.cjs')
const {chromium}=require('playwright'),assert=require('node:assert')
;(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:1440,height:900}})
let errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const body=require('esbuild').buildSync({stdin:{contents:require('fs').readFileSync('src/main.js','utf8').replaceAll('requestAnimationFrame(frame)','').replace('const motor=starter()', 'const motor=starter(()=>.04)')+`
window.shipVoltageBetweenEndpoints=()=>shipPower.value>0&&shipPower.value<1
window.checkDrop=knots=>{
 if(dropped)anchor.click()
 v=knots/1.94384;driftSpeed=.7
 anchor.click()
 for(let i=0;i<210;i++){
  play(.01)
  if(anchorAge>=descent)break
 }
 const landed={age:anchorAge,v,driftSpeed,swing}
 const px=x,pd=d
 for(let i=0;i<250;i++)play(.01)
 return {...landed,drift:Math.hypot(x-px,d-pd),settled:swing}
}
window.electrics=()=>[shipPower.value,cabin.emissiveIntensity,...U.deckLights.value.map(l=>l.w),...U.floodOrigin.value.map(l=>l.w),...U.runningLights.value.map(l=>l.w),
 ...bulbs.flatMap(({bulb,halo})=>[bulb.material.emissiveIntensity,halo.material.opacity])]
window.checkLighting=()=>{
 const lamps=boat.children.filter(o=>o.isSpotLight)
 return lamps.length===4&&lamps.every((l,i)=>{
  const origin=new T.Vector3().setFromMatrixPosition(l.matrixWorld)
  const dir=new T.Vector3().setFromMatrixPosition(l.target.matrixWorld).sub(origin).normalize()
  const axis=U.floodAxis.value[i],p=U.floodOrigin.value[i]
  return origin.distanceTo(p)<1e-5&&dir.distanceTo(axis)<1e-5&&p.w===l.intensity
 })
}
window.checkWipers=()=>{
 const wipers=boat.getObjectByName('Mariner / Blade')
 const read=()=>wipers.instanceMatrix.array[12]
 const rain=U.rain.value
 U.rain.value=1
 const before=read()
 for(let i=0;i<8;i++)wipeGlass(.05)
 const moving=before!==read()
 U.rain.value=0
 for(let i=0;i<70;i++)wipeGlass(.05)
 const parked=Math.abs(read()+1.3+.233)<1e-5
 U.rain.value=rain
 return {moving,parked}
}
window.advance=(steps,angle,tilt)=>{
 radius=zoom=23;auto=false;az=angle-yaw;el=tilt
 for(let i=0;i<steps;i++){
 play(.05);t+=.05;U.t.value=t;U.rain.value=T.MathUtils.smoothstep(.5+.38*sin(t*.172-1.06)+.23*sin(.094*t),.15,.91);deckState.update(.05,roll,pitch,acceleration);spectrum.update(t);afloat(.05,yaw);U.drift.value.x+=.044;U.drift.value.y-=.015;emitSmoke(t,v);updateWake(x,-d,yaw,v,t)
 }
 az=angle-yaw;frame(last+1);return [t,v,yaw,dropped,U.rain.value,...[0,1,2].map(ch=>deckState.map.image.data.reduce((s,v,i)=>s+(i%4===ch?v:0),0)/13056)]
}
`,resolveDir:require('node:path').resolve('src')},write:false,bundle:true,loader:{'.hdr':'binary','.ogg':'binary'}}).outputFiles[0].text
await p.route('**/game.js',r=>r.fulfill({body,contentType:'text/javascript'}))
await p.goto(require('url').pathToFileURL(process.cwd()+'/index.html').href)
for(const knots of [-6,0,3,12,22,26,33]){
 const contact=await p.evaluate(n=>window.checkDrop(n),knots)
 assert(contact.age>=1&&contact.age<=(knots<=22?1.01:1.76))
 assert.equal(contact.v,0)
 assert.equal(contact.driftSpeed,0)
 assert.equal(contact.drift,0)
 if(knots>=22)assert(Math.abs(contact.swing)>.9)
 assert(Math.abs(contact.settled)<.04)
}
console.log('Anchor contact and recoil OK')
await p.reload()
await p.keyboard.press('m');async function go(n,name,az=-1.46,el=.78){
const state=await p.evaluate(args=>window.advance(...args),[n,az,el])
console.log(name,state)
await p.screenshot({path:artifact(name+'.jpg'),quality:95})
return state
}
await p.locator('#throttle').fill('12')
let start=await go(165,'puddles',-1.1,.63)
assert(await p.evaluate(()=>checkLighting()))
assert.deepEqual(await p.evaluate(()=>checkWipers()),{moving:true,parked:true})
assert(Math.abs(start[1]*1.94384-12)<.1)
await p.click('#anchor')
assert(await p.locator('#throttle').isDisabled())
await go(9,'snub',-2.3,.41)
await p.keyboard.down('w')
const dragged=await go(5,'dragging',-2.26,.51)
assert.equal(dragged[1],start[1])
const stop=await go(67,'anchored',-2.26,.51)
assert(stop[3]&&stop[1]===0&&Math.abs(stop[2]-start[2])>.04)
await p.keyboard.up('w')
await p.keyboard.press('x')
await p.locator('#throttle').fill('7')
await p.mouse.click(1100,611)
const moving=await go(83,'wetdeck',-2.39,.65)
assert(!moving[3]&&Math.abs(moving[1]*1.94384-7)<.1)
await p.click('#clock');await p.click('[data-hour="0"]');await p.click('#clock')
await go(26,'nightpool',-2.08,.55)
let frost=await go(230,'iced',-1.1,.78)
assert(frost[6]>moving[6]&&frost[7]>moving[7])
await p.keyboard.press('e')
await p.keyboard.down('w')
const glide=await go(12,'motor-off',-2.08,.36)
assert(glide[1]>0&&glide[1]<frost[1]&&!glide[3])
assert(await p.isDisabled('#throttle'))
assert(await p.evaluate(()=>shipVoltageBetweenEndpoints()))
assert(await p.isDisabled('#ignition'))
const idle=await go(340,'motor-drift',-2.08,.36)
assert.equal(idle[1],0)
assert(await p.evaluate(()=>checkLighting()))
assert.equal(await p.evaluate(()=>checkWipers().moving),false)
assert(await p.evaluate(()=>window.electrics().every(n=>n===0)))
await p.keyboard.up('w')
await p.keyboard.press('x')
await p.keyboard.press('x')
assert(await p.isDisabled('#throttle'))
for(let i=0;i<3;i++){
 await p.click('#ignition')
 await go(29,'motor-try-'+i,-2.08,.36)
 if(await p.isDisabled('#ignition')){
  assert(await p.evaluate(()=>shipVoltageBetweenEndpoints()))
  await go(10,'motor-fired',-2.08,.36)
  break
 }
 assert.equal(await p.getAttribute('#ignition','data-state'),'failed')
 assert(await p.evaluate(()=>window.electrics().every(n=>n===0)))
}
await p.locator('#throttle').fill('8')
const resumed=await go(74,'motor-on',-2.08,.36)
assert(resumed[1]>0)
assert(await p.evaluate(()=>checkLighting()))
assert.deepEqual(await p.evaluate(()=>checkWipers()),{moving:true,parked:true})
assert(await p.evaluate(()=>window.electrics().every(n=>n>0)))
console.log(errors);assert.deepEqual(errors,[])
}finally{await b.close()}
})()
