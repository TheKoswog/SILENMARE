const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')

;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const p=await browser.newPage({viewport:{width:1280,height:720}}),errors=[]
  p.on('pageerror',error=>errors.push(error.message))
  p.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
  p.setDefaultTimeout(12000)
  p.setDefaultNavigationTimeout(60000)
  const menu=async()=>{
   // Let the first scene render finish before starting the click timeout.
   await p.waitForFunction(()=>/\d/.test(document.querySelector('#frameMeter b').textContent),null,{timeout:45000})
   await p.mouse.move(620,331)
   await p.click('#settings')
   await p.waitForSelector('#generalOptions')
   await p.locator('#options').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)))
  }
  await p.goto(pathToFileURL(resolve('index.html')).href)
  await menu()
  await p.click('#language [lang=tr]')
  await p.focus('#generalTab')
  assert.equal(await p.locator('#optionTabs button').count(),2)
  assert.equal(await p.locator('[id^=admin],#briefingCall,#dangerCall,#resetTen,#missionCount,#crewToggle,#crewPanel').count(),0)
  await p.mouse.move(0,0)
  await p.screenshot({path:require('./artifact.cjs')('settings-general.png')})
  await p.keyboard.press('ArrowRight')
  assert(await p.isVisible('#soundOptions'))
  assert.equal(await p.locator('#volumes output').first().textContent(),'%80')
  await p.keyboard.press('ArrowRight')
  assert(await p.isVisible('#generalOptions'))
  await p.keyboard.press('End')
  assert(await p.isVisible('#soundOptions'))
  await p.keyboard.press('Home')
  for(const id of ['#toggleFPS','#autoCargo']){
   const before=await p.getAttribute(id,'aria-pressed')
   await p.click(id)
   assert.notEqual(await p.getAttribute(id,'aria-pressed'),before)
   await p.click(id)
  }
  await p.click('#optionsClose')
  await p.keyboard.press('b')
  assert(await p.isHidden('#skillsPanel'))
  await p.keyboard.press('g')
  assert(await p.isVisible('#skillsPanel'))
  await p.keyboard.press('g')
  await p.setViewportSize({width:800,height:450})
  await menu()
  for(const tab of ['#generalTab','#soundTab']){
   await p.click(tab)
   const box=await p.locator('#options').boundingBox()
   assert(box.y>=0&&box.height+box.y<=450)
  }
  await p.keyboard.press('Escape')
  assert(await p.isHidden('#options'))
  assert.deepEqual(errors,[])
  console.log('General and sound settings, navigation, small layout and upgrade shortcut OK')
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
