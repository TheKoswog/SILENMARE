const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
const browser=await chromium.launch({channel:'chrome'})
try{
 for(const active of [true,false]){
  const p=await browser.newPage({viewport:{width:1024,height:576},deviceScaleFactor:1.25})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  if(!active)await p.addInitScript(()=>Object.defineProperty(navigator,'gpu',{value:undefined}))
  await p.goto(require('url').pathToFileURL(process.cwd()+'/index.html').href)
  const mode=active?'WebGL2 + WebGPU':'WebGL2'
  await p.waitForFunction(mode=>document.querySelector('canvas').dataset.graphics===mode,mode,{timeout:10000})
  // The cargo marker is projected in viewport CSS pixels, even on a scaled display.
  const scene=p.locator('body > canvas').nth(active?1:0)
  const checkViewport=async()=>assert.deepEqual(await scene.boundingBox(),{x:0,y:0,...p.viewportSize()},mode)
  await checkViewport()
  await p.keyboard.down('w')
  await p.setViewportSize({width:1152,height:648})
  await p.waitForTimeout(900)
  await p.keyboard.up('w')
  await checkViewport()
  assert.equal(await p.locator('canvas').first().getAttribute('data-graphics'),mode)
  console.log(mode,await p.locator('#speed').innerText())
  assert.deepEqual(errors,[])
  await p.close()
 }
}finally{await browser.close()}
})()
