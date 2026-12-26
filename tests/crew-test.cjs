const {chromium}=require('playwright')
const {buildSync}=require('esbuild')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const src=fs.readFileSync('src/main.js','utf8').replaceAll('requestAnimationFrame(frame)','')
const body=buildSync({stdin:{resolveDir:require('node:path').resolve('src'),contents:src+`
window.step=()=>play(.05)
window.journey=()=>({d,v,yaw})
window.preview=()=>{
 auto=false;angle=az=-1.09;tilt=el=.27;radius=zoom=41
 frame(last+33)
}
`},write:false,bundle:true,loader:{'.ogg':'binary','.hdr':'binary'}}).outputFiles[0].text
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const p=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  p.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  p.setDefaultTimeout(12500)
  await p.route('**/game.js',r=>r.fulfill({body,contentType:'text/javascript'}))
  await p.goto(pathToFileURL(process.cwd()+'/index.html').href)
  const key=k=>p.keyboard.press(k)
  await p.evaluate(()=>window.preview())
  assert.equal(await p.locator('#crewPanel,#crewToggle,#crewDock,.sailor,[aria-keyshortcuts="B"]').count(),0)
  assert.equal(await p.locator('#upgradeDock button').count(),1)
  assert(await p.isVisible('#skillsToggle'))
  const before=await p.evaluate(()=>journey())
  await p.keyboard.down('w')
  await key('b')
  await p.evaluate(()=>step())
  await p.keyboard.up('w')
  assert((await p.evaluate(()=>journey())).d>before.d)
  assert.equal(await p.getAttribute('#pause','aria-label'),'Pause')
  await key('g')
  await key('b')
  assert(await p.isVisible('#skillsPanel'))
  await key('g')
  assert(await p.isHidden('#skillsPanel'))
  assert.deepEqual(errors,[])
  console.log('B leaves navigation and the upgrade menu untouched')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
