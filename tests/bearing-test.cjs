const artifact=require('./artifact.cjs')
const {chromium}=require('playwright')
const {buildSync}=require('esbuild')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const src=require('node:fs').readFileSync('src/main.js','utf8')
// Exercise the real key bindings, rudder inertia and HUD without rendering each frame.
const body=buildSync({stdin:{resolveDir:require('node:path').resolve('src'),contents:src
 .replaceAll('requestAnimationFrame(frame)','')
 .replace('const radio=receiver(', 'const radio=(()=>receiver(()=>true,()=>t*1000))(')+`
const row=sel=>document.querySelector('#rxHistory '+sel)
window.setup=(side,speed)=>{
 updateRadio(.01,1350)
 radio.start('r'); t+=1.6; updateRadio(.01,1350); radio.release('r')
 // Move to 186 m from the fixed SOS, with the target on the aft quarter.
 const rad=Math.PI/180
 yaw=-.7
 x=.26*1852*sin(-35*rad)-186*sin(side*114*rad-yaw)
 d=.26*1852*cos(-35*rad)-186*cos(side*114*rad-yaw)
 v=lockSpeed=speed/1.94384
 updateRadio(.01,2);updateRadio(.01,1290)
 return [row('.rxCourse').textContent,row('.rxRange').textContent,row('.rxTrend').textContent]
}
window.advance=(n,follow=false)=>{
 let closest=Infinity,release=false
 for(let i=0;i<n;i++){
  if(follow){
   const k=row('.rxHelm').textContent
   keys.d=+(k==='D');keys.a=+(k==='A')
   keys.s=+(row('.rxTrend').textContent==='Slow down')
   if(row('.rxCourse').textContent==='Ease rudder')release=true
  }
  play(.05);t+=.05;updateRadio(.05,1290)
  closest=Math.min(closest,parseInt(row('.rxRange').textContent))
  if(row('.rxDone'))break
 }
 return {closest,release,done:!!row('.rxDone'),guide:row('.rxCourse').textContent,yaw}
}
`},write:false,bundle:true,loader:{'.hdr':'binary','.ogg':'binary'}}).outputFiles[0].text
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await b.newPage({viewport:{width:390,height:844}})
  await page.addInitScript(()=>localStorage.removeItem('silenmare.missions.v2'))
  await page.route('**/game.js',r=>r.fulfill({body,contentType:'text/javascript'}))
  for(const [side,speed] of [[1,22],[-1,22],[1,12]]){
   await page.goto(pathToFileURL(process.cwd()+'/index.html').href)
   const initial=await page.evaluate(args=>setup(...args),[side,speed])
   assert.deepEqual(initial,[side>0?'Right 114°':'Left 114°','186 m','Moving away'])
   assert.equal(await page.textContent('#rxCount'),'1 / 2')
   const nav=page.locator('#rxNav')
   if(process.argv.includes('--preview'))await nav.screenshot({path:artifact('telsiz-yon.png')})
   assert((await nav.boundingBox()).height<85)
   const arrow=side>0?'ArrowRight':'ArrowLeft'
   await page.keyboard.down(arrow)
   const turn=await page.evaluate(()=>advance(60))
   await page.keyboard.up(arrow)
   assert((turn.yaw+.7)*side<-.1)
   assert.equal(await page.textContent('#rxCount'),'1 / 2')
   await page.keyboard.press('q')
   assert.equal(await page.textContent('#rxCount'),'2 / 2')
   const end=await page.evaluate(()=>advance(2000,true))
   console.log(initial,turn.guide,end)
   assert(end.done&&end.release)
  }
 }finally{await b.close()}
})()
