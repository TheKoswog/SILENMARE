const {chromium}=require('playwright')
const {buildSync}=require('esbuild')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')

// Complete actual winch cycles on a controlled clock. Filter the goods so the
// capacity limit doesn't interrupt the voyage while collecting the series.
const body=buildSync({stdin:{resolveDir:require('node:path').resolve('src'),contents:`
 import {initLanguage} from './i18n/i18n.js'
 import {salvage} from './cargo/salvage.js'
 initLanguage()
 let now=0
 const recovery=salvage(()=>{},()=>now,()=>.9)
 recovery.archive.connect(()=>{},()=>{})
 window.haul=(key,name='container',cancel=false)=>{
   const items=[{key,object:{name},a:4,distance:1,radius:8,inRange:true}]
   const step=()=>recovery.update(items,.02,false,true,4,0,1)
   step()
   recovery.start()
   if(cancel)recovery.release('f')
   now+=11000
   step()
   return recovery.archive.snapshot()
 }
`},bundle:true,write:false}).outputFiles[0].text

;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const p=await browser.newPage({viewport:{width:1280,height:720}})
  p.setDefaultTimeout(12000)
  p.setDefaultNavigationTimeout(60000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const save=()=>p.evaluate(()=>JSON.parse(sessionStorage.getItem('silenmare.hold.v1')))
  const haul=(...args)=>p.evaluate(args=>haul(...args),args)
  await p.route('**/game.js',r=>r.fulfill({body,contentType:'text/javascript'}))
  await p.goto(pathToFileURL(resolve('index.html')).href)
  await p.evaluate(()=>{
   localStorage.setItem('silenmare.language','tr')
   sessionStorage.setItem('oswo.briefing.v3','1')
   const blocked=Array.from(document.querySelectorAll('#blockItems button'),b=>b.dataset.item)
   sessionStorage.setItem('silenmare.hold.v1',JSON.stringify({upgrades:['filter'],blocked,goods:[['Pil',2]]}))
  })
  await p.reload()
  assert(await p.isHidden('#paperTab'))
  assert.equal(await haul('c','container',true),undefined)
  assert.equal(await haul('a','drum'),undefined)
  assert.equal(await haul('b','crate'),undefined)
  const first=await haul('c')
  assert.deepEqual(first.found,['sagroot'])
  assert(await p.isVisible('#paperNotice'))
  await p.locator('#paperNotice').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)))
  const hint=await p.locator('#paperNotice').boundingBox()
  assert(Math.abs(hint.x+hint.width-p.viewportSize().width)<.5)
  assert.deepEqual(await haul('c'),first)
  await p.reload()
  assert.deepEqual((await save()).papers,first)
  assert(await p.isVisible('#paperTab.unread'))
  const badge=await p.locator('#paperTab').boundingBox()
  assert(badge.x<=0&&badge.x+badge.width>155)
  assert(await p.isHidden('#paperNotice'))
  let count=1,serial=0
  for(let i=1;i<2;i++){
   let gap=0,state
   do{
    state=await haul('next'+serial++)
    gap++
    assert(gap<=5)
   }while(state.found.length===count)
   assert(gap>=3)
   assert.equal(new Set(state.found).size,++count)
  }
  assert.equal((await haul('extra')).found.length,2)
  assert.deepEqual((await save()).goods,[['Pil',2]])
  assert.equal((await save()).containers,null)
  // Read those same papers with the shipped game, including its pause controls.
  await p.unroute('**/game.js')
  await p.reload()
  await p.waitForFunction(()=>/\d/.test(document.querySelector('#frameMeter b').textContent),null,{timeout:45000})
  assert.equal(await p.locator('#adminTab,#adminPapers').count(),0)
  assert(await p.isVisible('#paperTab.unread'))
  await p.keyboard.press('n')
  await p.waitForSelector('#caseReader[open]')
  assert.equal(await p.getAttribute('#pause','aria-label'),'Devam et')
  assert.equal(await p.getAttribute('#caseSheet','data-id'),'kestrel')
  assert.equal(await p.locator('#fileIndex .unread').count(),1)
  await p.keyboard.press('ArrowLeft')
  assert.equal(await p.getAttribute('#caseSheet','data-id'),'sagroot')
  await p.keyboard.press('n')
  assert(await p.isHidden('#caseReader'))
  assert.equal(await p.getAttribute('#pause','aria-label'),'Duraklat')
  await p.keyboard.press('p')
  await p.click('#paperTab')
  assert.equal(await p.getAttribute('#caseSheet','data-id'),'sagroot')
  for(let i=0;i<2;i++){
   await p.locator('#fileIndex button').nth(i).click()
   assert.equal(await p.getAttribute('#caseSheet','data-type'),'news')
   assert.equal(await p.locator('.paperStory p').count(),3)
   await p.locator('#filePicture').evaluate(img=>img.decode())
   assert.match(await p.textContent('#fileHeading'),i?/Kestrel 09/:/Sagroot/)
   await p.mouse.move(0,0)
   await p.waitForTimeout(350)
   await p.screenshot({path:require('./artifact.cjs')('post-'+(i?'kestrel':'sagroot')+'.png')})
  }
  await p.setViewportSize({width:390,height:844})
  await p.waitForTimeout(260)
  const photo=await p.locator('#filePicture').boundingBox()
  assert(photo.width>photo.height*2.8)
  await p.screenshot({path:require('./artifact.cjs')('post-small.png')})
  await p.setViewportSize({width:1280,height:720})
  await p.keyboard.press('Escape')
  await p.waitForSelector('#caseReader',{state:'hidden'})
  assert.equal(await p.getAttribute('#pause','aria-label'),'Devam et')
  assert.equal((await save()).papers.read.length,2)
  await p.reload()
  assert(await p.isHidden('#paperTab.unread'))
  assert.equal(await p.textContent('#paperTab strong'),'2 / 2')
  assert(await p.locator('#paperTab').evaluate(tab=>Array.from(tab.children).every(child=>{
   const b=child.getBoundingClientRect(),r=tab.getBoundingClientRect()
   return b.top>=r.top&&b.bottom<=r.bottom&&child.scrollWidth<=child.clientWidth
  })))
  await p.evaluate(()=>{
   const state=JSON.parse(sessionStorage.getItem('silenmare.hold.v1'))
   state.papers={found:['call','register','conversion'],read:['call'],left:1}
   sessionStorage.setItem('silenmare.hold.v1',JSON.stringify(state))
  })
  await p.route('**/game.js',r=>r.fulfill({body,contentType:'text/javascript'}))
  await p.reload()
  const migrated=await haul('legacy')
  assert.deepEqual(migrated.found,['sagroot','kestrel'])
  assert.deepEqual(migrated.read,[])
  assert.deepEqual(errors,[])
  console.log('Case files, spacing, duplicate prevention, reading order, pause and reload OK')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
