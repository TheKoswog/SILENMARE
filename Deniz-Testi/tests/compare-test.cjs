const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
  const p=await b.newPage(),errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(pathToFileURL(path.resolve('Karsilastirma.html')).href)
  for(const link of await p.locator('a').all())assert(fs.existsSync(await link.getAttribute('href')))
  for(const [width,height] of [[1440,900],[1280,720],[390,820]]){
   await p.setViewportSize({width,height})
   const rect=await p.locator('figure').boundingBox()
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   for(const scene of ['night','side','dusk','wake','storm']){
    await p.locator('[data-shot='+scene+']').click()
    const images=await p.evaluate(()=>Promise.all([...document.images].map(async img=>{
     await img.decode()
     return [img.getAttribute('src'),img.naturalWidth,img.naturalHeight]
    })))
    assert.deepEqual(images,['atlantic','original'].map(name=>['media/screenshots/Ocean/'+name+'-'+scene+'.jpg',1440,810]))
   }
   const input=p.locator('input')
   if(process.env.SEA_QA&&width===1440)await p.screenshot({path:path.join(process.env.SEA_QA,'slider.jpg')})
   const drag=v=>p.mouse.move(rect.x+v*rect.width,rect.y+rect.height/2)
   await drag(.5);await p.mouse.down();await drag(.04)
   assert(+await input.inputValue()<6)
   assert(!await p.locator('.old').isVisible())
   await drag(.96);await p.mouse.up()
   assert(+await input.inputValue()>94)
   assert(!await p.locator('.new').isVisible())
   await input.press('Home');await input.press('ArrowRight')
   assert.equal(await input.inputValue(),'1')
   console.log(width,height,await p.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight]))
  }
  assert.deepEqual(errors,[])
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
