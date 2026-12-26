const fs=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const {chromium}=require('playwright')
const dir=path.resolve(__dirname,'../sites/silenmare/dist/client')
const origin='https://silenmare.harmoniousapex8.chatgpt.site'
async function checkProfiles(page,parent){
 const links=page.locator(parent+' #socialLinks a')
 assert.equal(await links.count(),2)
 for(const [i,url] of ['https://www.reddit.com/user/koswog/','https://x.com/koswog'].entries()){
  const a=links.nth(i)
  assert.equal(await a.getAttribute('href'),url)
  assert.equal(await a.getAttribute('target'),'_blank')
  assert.match(await a.getAttribute('rel'),/noopener/)
  assert(await a.evaluate(link=>{
   const b=link.getBoundingClientRect()
   return b.top>=0&&b.bottom<=innerHeight&&b.right<=innerWidth
  }))
  if(page.viewportSize().width===375){
   // Intercept the first request of each new tab, keeping the test offline.
   await page.context().route(url,r=>r.fulfill({body:'Profile',contentType:'text/html'}),{times:1})
   const [tab]=await Promise.all([page.waitForEvent('popup',{timeout:5000}),a.click({timeout:5000})])
   await tab.waitForURL(url)
   assert.equal(await tab.evaluate(()=>window.opener),null)
   await tab.close()
  }else await a.click({trial:true,timeout:5000})
 }
}
const files=fs.readdirSync(dir,{recursive:true,withFileTypes:true}).filter(e=>!e.isDirectory())
const site=new Map()
for(const file of files){
 const full=path.join(file.parentPath,file.name)
 const name=path.relative(dir,full).split(path.sep).join('/')
 assert.match(name,/^(?:index\.html|credits\.txt|[\da-f]{20}\.(?:bin|css|js)|assets\/(?:fonts|ui|brand|images|flags)\/[\w.-]+\.(?:png|webp|svg|woff2|jpg)|assets\/brand\/(?:(?:mariner-loop|silenmare-intro)\.mp4|title-surf\.m4a))$/)
 assert(!file.isSymbolicLink()&&fs.statSync(full).size<25*1024*1024)
 site.set('/'+name,full)
}
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const p=await browser.newPage({viewport:{width:1100,height:670}})
  const errors=[]
  p.on('response',r=>{if(r.status()>=400)console.warn('HTTP',r.status(),new URL(r.url()).pathname)})
  let packs=0
  p.on('pageerror',e=>errors.push(e.message.slice(0,180)))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,220))})
  const live=process.argv.includes('--live')
  let releasePack
  const heldPack=new Promise(resolve=>{releasePack=resolve})
  if(!live){
   // Exercise both origins locally, without contacting either site.
   await p.route('**/*',async route=>{
    const {pathname}=new URL(route.request().url())
    if(pathname.endsWith('.bin')&&++packs===1)await heldPack
    if(pathname==='/api/captains')return route.fulfill({json:route.request().method()==='GET'?[]:{receipt:'preview'}})
    const file=site.get(pathname==='/'?'/index.html':pathname)
    return file?route.fulfill({path:file}):route.fulfill({status:404,body:'missing'})
   })
   await p.goto('https://copy.invalid/')
   assert.match(await p.textContent('#launch output'),/^Play at /)
   assert.equal(packs,0)
   const broken=await browser.newPage({reducedMotion:'reduce'})
   await broken.addInitScript(()=>localStorage.setItem('silenmare.language','tr'))
   await broken.route('**/*',route=>{
    const {pathname}=new URL(route.request().url())
    const file=site.get(pathname==='/'?'/index.html':pathname)
    return file&&!pathname.endsWith('.bin')?route.fulfill({path:file}):route.abort()
   })
   await broken.goto(origin)
   await broken.getByRole('link',{name:'Tekrar dene'}).waitFor()
   assert.equal(await broken.textContent('#launch output'),'Oyun yüklenemedi.')
   assert.equal(await broken.locator('.launchLayout').evaluate(el=>getComputedStyle(el,'::before').animationName),'none')
   assert.equal(await broken.locator('#marinerLoop').getAttribute('src'),null)
   await broken.close()
  }
  const response=await p.goto(origin+(live?'/':'/?loot=1&deck=1'),{waitUntil:'domcontentloaded',timeout:60000})
  assert.equal(response.status(),200)
  try{
   if(!live){
    await p.waitForFunction(()=>parseInt(document.querySelector('#launch output')?.textContent)>0)
    await p.waitForFunction(()=>document.querySelector('.launchTrack i').getBoundingClientRect().width>80)
    await p.waitForSelector('#launch.menu')
    await p.waitForTimeout(1650)
    assert(await p.isVisible('.launchTitle'))
    await checkProfiles(p,'.launchLayout')
    assert.equal(await p.locator('#titleScore').count(),0)
    await p.click('.launchLang [lang="tr"]')
    await p.waitForFunction(()=>document.querySelector('#marinerLoop').currentTime>.05&&!document.querySelector('#titleSurf').paused)
    await p.waitForTimeout(400)
    const typed=await p.textContent('#missionText')
    assert(typed.startsWith('OSWO')&&typed.length<70)
    await p.waitForFunction(()=>!document.querySelector('#missionText').classList.contains('typing'))
    assert(parseInt(await p.textContent('#launch output'))<70)
    await p.screenshot({path:require('./artifact.cjs')('silenmare-loading.png')})
    await p.setViewportSize({width:375,height:740})
    assert(await p.isVisible('#captainName'))
    await p.screenshot({path:require('./artifact.cjs')('silenmare-loading-mobile.png')})
    await checkProfiles(p,'.launchLayout')
    await p.setViewportSize({width:1100,height:670})
    releasePack()
   }
   if(live){
    assert(Array.isArray(await p.evaluate(async()=>await (await fetch('/api/captains')).json())))
    // Do not write a test profile into production.
    await p.route('**/api/captains',r=>r.request().method()==='POST'?r.fulfill({json:{receipt:'test'}}):r.continue())
   }
   await require('./start-voyage.cjs')(p)
   assert.equal(await p.getAttribute('#sound','aria-pressed'),'true')
   assert(await p.isVisible('body > .ranking'))
   await p.waitForFunction(()=>!document.querySelector('#launch')&&/\d/.test(document.querySelector('#frameMeter b')?.textContent),null,{timeout:60000})
   assert(await p.isVisible('#briefingInvite'))
   assert.equal(await p.locator('a[href*="loot="],#crewToggle,#adminTab').count(),0)
   await p.screenshot({path:require('./artifact.cjs')('silenmare-web.png')})
   await checkProfiles(p,'footer')
   if(!live){
    await p.setViewportSize({width:375,height:740})
    await checkProfiles(p,'footer')
    await p.screenshot({path:require('./artifact.cjs')('silenmare-social-mobile.png')})
    await p.setViewportSize({width:1100,height:670})
   }
   await p.click('#briefingListen')
   await p.waitForFunction(()=>document.querySelector('#briefingInvite audio').currentTime>.1)
   await p.keyboard.press('g')
   assert(await p.isVisible('#skillsPanel'))
   await p.keyboard.press('g')
   if(live){
    // Match only the per-request hash of Cloudflare's injected detection tag.
    // Keep this warning visible and fail on every other console error.
    const inline=await p.evaluate(()=>Array.from(document.scripts,s=>s.textContent).filter(Boolean))
    for(const source of inline){
     assert(source.includes('/cdn-cgi/challenge-platform/')&&source.includes('__CF$cv$params'))
     const hash='sha256-'+createHash('sha256').update(source).digest('base64')
     const i=errors.findIndex(e=>e.startsWith('Executing inline script violates')&&e.includes(hash))
     if(i>=0){
      console.warn('Hosting warning: CSP blocked the injected Cloudflare detection script')
      errors.splice(i,1)
     }
    }
   }
   assert.deepEqual(errors,[])
  }catch(e){
   console.error(errors.slice(0,4),await p.locator('#launch output').allTextContents())
   throw e
  }
  console.log('Web launch, production settings, scene, audio and upgrade UI OK')
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message.slice(0,380));process.exitCode=1})
