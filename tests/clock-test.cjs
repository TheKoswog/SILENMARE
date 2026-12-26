const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  // Advance the browser's frame timestamps, keeping all time controls out of the game.
  await page.addInitScript(()=>{
   const raf=requestAnimationFrame.bind(window)
   window.requestAnimationFrame=fn=>raf(now=>fn(window.simulatedTime??now))
   window.stepClock=ms=>new Promise(resolve=>{
    window.simulatedTime=(window.simulatedTime??performance.now())+ms
    raf(()=>raf(()=>resolve(document.getElementById('digits').textContent)))
   })
  })
  await page.goto(pathToFileURL(process.cwd()+'/index.html').href)
  await require('./start-voyage.cjs')(page)
  assert.equal(await page.locator('#rate,#panel,#hour,[data-hour],button#clock').count(),0)
  await page.click('#clock')
  assert(await page.isVisible('#briefingInvite'))
  const step=ms=>page.evaluate(ms=>window.stepClock(ms),ms)
  const first=await step(0)
  const [hour,minute]=first.split(':').map(Number)
  const expected=minutes=>{
   const total=(hour*60+minute+minutes)%1440
   return [Math.floor(total/60),total%60].map(n=>String(n).padStart(2,'0')).join(':')
  }
  assert.equal(await step(60000),expected(60))
  assert.equal(await step(660000),expected(720))
  assert.equal(await step(720000),first)
  await page.keyboard.press('Space')
  assert.equal(await step(30000),first)
  await page.keyboard.press('Space')
  assert.equal(await step(1000),expected(1))
  // Pending signals must not suppress an unanswered dispatch.
  await page.evaluate(()=>{
   for(const id of ['radio','rxQueue','rxPlayback','crewLine'])document.getElementById(id).hidden=false
  })
  await page.waitForFunction(()=>document.getElementById('briefingInvite').getBoundingClientRect().top>=document.getElementById('radio').getBoundingClientRect().bottom)
  assert(await page.isVisible('#briefingInvite'))
  await page.click('#briefingDismiss')
  assert(await page.isHidden('#briefingInvite'))
  assert.deepEqual(errors,[])
  console.log('24-minute cycle, pause, read-only clock and persistent briefing OK')
 }finally{await browser.close()}
})()
