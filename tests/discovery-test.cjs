const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const src=require('node:fs').readFileSync('src/main.js','utf8').replaceAll('requestAnimationFrame(frame)','').replace('camera.rotateZ(strikeSide',`
 if(window.closeView){
  const p=U.bloodDrift.value
  const mx=(p[0].x+p[1].x)*.5,mz=(p[0].y+p[1].y)*.5
  camera.position.set(mx-6.7,4.95,mz+1.2)
  camera.lookAt(mx,0,mz)
 }
 camera.rotateZ(strikeSide`)
const body=require('esbuild').buildSync({stdin:{resolveDir:require('node:path').resolve('src'),contents:src+`
window.showScene=(time,close)=>{
 if(!window.initialized){
  window.initialized=true
  document.querySelector('[data-hour="${process.argv.includes('--night')?0:720}"]').click()
  auto=false;angle=az=-1.34;tilt=el=.39;radius=zoom=23
  for(let i=0;i<500;i++){t+=.05;advanceTime(.05,t,x,-d)}
  discovery.begin({object:{position:{x:-8.1,z:0},rotation:{y:.32}}})
 }
 window.closeView=close
 for(let i=0;i<time*20;i++){t+=.05;spectrum.update(t);discovery.update(.05,false,false)}
 frame(last+33)
 const found=scene.children.filter(c=>c.name==='Denizde bulunan kişi')
 return {bodies:found.length,opacity:U.bloodDrift.value.map(v=>v.w),line:$('foundCrew').innerText}
}
`},bundle:true,write:false,loader:{'.hdr':'binary','.ogg':'binary'}}).outputFiles[0].text
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(-640))}})
  await page.route('**/game.js',r=>r.fulfill({body,contentType:'text/javascript'}))
  await page.goto(pathToFileURL(process.cwd()+'/index.html').href)
  const show=async(time,close,name)=>{
   const result=await page.evaluate(a=>showScene(...a),[time,close])
   if(name){
    await page.keyboard.press('h')
    await page.screenshot({path:'silenmare-'+(process.argv.includes('--night')?'gece-':'')+name+'.jpg',quality:96})
    await page.keyboard.press('h')
   }
   console.log(result)
   return result
  }
  const near=await show(5,true,'buluntu-detay')
  assert.equal(near.bodies,3)
  assert.ok(near.opacity.every(a=>a>.95))
  await show(3,false,'buluntu')
  const late=await show(14,true)
  assert.ok(late.opacity.every(a=>a<.6))
  const end=await show(12,false)
  assert.equal(end.bodies,0)
  assert.ok(end.opacity.every(a=>a===0))
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
