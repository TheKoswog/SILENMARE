const {chromium}=require('playwright')
const {buildSync}=require('esbuild')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')
const assert=require('node:assert/strict')

// Run the ship on a fixed clock. Only the normal research UI changes its rates.
const source=require('node:fs').readFileSync('src/main.js','utf8').replaceAll('requestAnimationFrame(frame)','')+`
 window.readRates=()=>recovery.controlRates
 window.emergency=(kn,held)=>{
  v=kn/1.94384
  keys={v:held}
  anchor.click()
  for(let i=0;i<34;i++)play(.01)
  const before=v*1.94384
  for(let i=0;i<9;i++)play(.01)
  const braking=v*1.94384
  for(let i=0;i<8;i++)play(.01)
  const result={before,braking,after:v,descent}
  keys={}
  anchor.click()
  return result
 }
 window.measureControls=()=>{
  function run(from,key,target,slider=null){
   v=from/1.94384
   acceleration=0
   lockSpeed=null
   keys={}
   if(key)keys[key]=1
   if(slider!==null){throttle.value=slider;throttle.oninput()}
   const sign=Math.sign(target-from)
   let i=0
   while(i<1600&&(target-v*1.94384)*sign>1e-6){play(.01);i++}
   keys={}
   return {time:i/100,speed:v*1.94384}
  }
  return {
   ahead:run(0,'w',15).time,slow:run(15,'s',0).time,reverse:run(0,'s',-5).time,
   slider:run(0,null,15,20).time,stop:run(15,null,0,0).speed,
   slowAstern:run(-5,'w',0).time,cutPower:run(30,null,23,0).time,
   max:run(0,'w',23).speed,min:run(0,'s',-7).speed,
   yawRate:fullRudderRate(6),sternRate:fullRudderRate(-6),rates:recovery.controlRates
  }
 }
`
const body=buildSync({stdin:{resolveDir:require('node:path').resolve('src'),contents:source},write:false,bundle:true,loader:{'.hdr':'binary','.ogg':'binary'}}).outputFiles[0].text
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const p=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.route('**/game.js',r=>r.fulfill({body,contentType:'text/javascript'}))
  await p.addInitScript(()=>{
   if(!sessionStorage.getItem('silenmare.hold.v1'))sessionStorage.setItem('silenmare.hold.v1',JSON.stringify({
    upgrades:['study'],goods:[['Motor yağı',12],['Halat',2],['Yedek parça',10],['Bakır kablo',12],['Takım çantası',12]]
   }))
  })
  await p.goto(pathToFileURL(resolve('index.html')).href)
  const measure=()=>p.evaluate(()=>measureControls())
  const base=await measure()
  console.log('Base',base)
  await p.keyboard.press('g')
  assert.equal(await p.locator('#treeSwitch button').count(),2)
  assert.equal(await p.locator('#routes-4 .skillNode[data-rank]:visible').count(),12)
  const tracks=['ahead','slow','reverse','turn']
  const rates={ahead:1,slow:1,reverse:1,turn:1}
  for(const track of tracks)assert.equal(await p.getAttribute('#branch-'+track+'2','data-state'),'locked')
  for(const [i,rate] of [1.5,1.75,2].entries()){
   for(const track of tracks){
    const node=p.locator('#branch-'+track+(i+1))
    await node.click()
    assert.equal(await node.getAttribute('data-state'),'ready')
    await p.locator('#skillBuy').press('Enter',{delay:900})
    assert.equal(await node.getAttribute('data-state'),'installed')
    rates[track]=rate
    assert.deepEqual(await p.evaluate(()=>readRates()),rates)
   }
   const result=await measure()
   console.log(rate,result)
   for(const key of ['ahead','slow','reverse','slider','slowAstern','cutPower'])assert(Math.abs(base[key]/result[key]-rate)<.04,key)
   assert(Math.abs(result.max-22)<1e-6&&Math.abs(result.min+6)<1e-6)
   assert.equal(result.stop,0)
   assert(Math.abs(result.yawRate/base.yawRate-rate)<1e-6)
   assert(Math.abs(result.sternRate/base.sternRate-rate)<1e-6)
  }
  await p.reload()
  assert.deepEqual(await p.evaluate(()=>readRates()),rates)
  await p.evaluate(()=>{
   const key='silenmare.hold.v1',state=JSON.parse(sessionStorage.getItem(key))
   state.upgrades.push('crashStop')
   sessionStorage.setItem(key,JSON.stringify(state))
  })
  await p.reload()
  for(const [kn,held] of [[45,true],[33,false],[22,false],[-15,false]]){
   const state=await p.evaluate(args=>emergency(...args),[kn,held])
   assert.equal(state.descent,.35)
   assert(Math.abs(state.before-kn)<.001&&state.braking/kn>0&&state.braking/kn<1)
   assert.equal(state.after,0)
  }
  assert.deepEqual(errors,[])
  console.log('Independent control tiers, telegraph, unchanged speed limits and reload OK')
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
