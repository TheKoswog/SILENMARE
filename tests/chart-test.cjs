const artifact=require('./artifact.cjs')
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const src=require('node:fs').readFileSync('src/main.js','utf8').replaceAll('requestAnimationFrame(frame)','')
const body=require('esbuild').buildSync({stdin:{resolveDir:require('node:path').resolve('src'),contents:src+`
window.voyage=()=>{
 auto=false;angle=az=-1.09;tilt=el=.27;radius=zoom=41
 frame(last+40)
}
window.sonarCheck=()=>{
 const heard=[]
 const start=AudioBufferSourceNode.prototype.start
 AudioBufferSourceNode.prototype.start=function(...args){
  heard.push(this.buffer.duration)
  return start.apply(this,args)
 }
 try{
  const results=[sonar(10,32,.6,false),sonar(11,32,.6,false),sonar(30,140,0,false),sonar(55,250,-.4,false)]
  return {heard,results}
 }finally{AudioBufferSourceNode.prototype.start=start}
}
window.navCheck=(a,travel,minute)=>{
 yaw=a;x=0;d=travel
 radio.update(.04,minute,true,false,x,d,yaw)
 contacts.length=0
 updateCargo(0,t,x,-d,yaw,contacts)
 plotChart(last+=50,x,d,yaw,contacts,radio)
}
window.markCheck=name=>{
 plotChart(last+=50,0,0,0,[{chartX:45,chartD:0,sink:null,object:{name}}],{fixes:[]})
 const el=document.querySelector('.cargoMarks > g')
 return [el.dataset.kind,el.innerHTML]
}
window.crowded=angle=>{
 const marks=[[-23,6],[-23,7],[62,-44]].map(([chartX,chartD])=>({chartX,chartD,object:{name:'container'},sink:null}))
 plotChart(last+=50,0,0,angle,marks,{fixes:[]})
 return Array.from(document.querySelectorAll('.cargoMarks>g'),el=>el.classList.contains('compact'))
}
window.rangeCheck=range=>{
 let pinged=false
 const marks=[range,range+.1].map(chartX=>({chartX,chartD:0,sink:null}))
 plotChart(last+=50,0,0,0,marks,{fixes:[]},10,()=>{pinged=true})
 return [document.querySelector('.cargoMarks').childElementCount,pinged]
}
`},bundle:true,write:false,loader:{'.hdr':'binary','.ogg':'binary'}}).outputFiles[0].text
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900}})
  const issues=[]
  page.on('pageerror',e=>issues.push(e.message))
  await page.route('**/game.js',r=>r.fulfill({body,contentType:'text/javascript'}))
  await page.goto(pathToFileURL(process.cwd()+'/index.html').href)
  const set=(angle,travel=0,minute=1100)=>page.evaluate(args=>window.navCheck(...args),[angle,travel,minute])
  const position=selector=>page.locator(selector+' > g').first().evaluate(el=>{
   const {e,f}=el.transform.baseVal.getItem(0).matrix
   return [e,f]
  })
  const map=page.locator('#seaChart')
  assert(await map.isHidden())
  assert.deepEqual(await page.evaluate(()=>rangeCheck(75)),[0,false])
  await page.evaluate(()=>sessionStorage.setItem('silenmare.hold.v1',JSON.stringify({
   ids:[],upgrades:[],goods:[['Bakır kablo',1],['Pil',3],['Yedek parça',5]]
  })))
  await page.reload()
  await page.keyboard.press('g')
  assert(await page.isVisible('#station-0'))
  await page.click('#treePage2')
  assert(await page.isVisible('#station-3'))
  assert.equal(await page.getAttribute('#branch-radar2','data-state'),'locked')
  assert.equal(await page.getAttribute('#branch-radar3','data-state'),'locked')
  for(const [i,range,left] of [[1,75,8],[2,150,5],[3,300,0]]){
   const node=page.locator('#branch-radar'+i)
   assert.equal(await node.getAttribute('data-state'),'ready')
   await node.click()
   await page.locator('#skillBuy').press('Enter',{delay:2200})
   await set(0)
   assert.equal(await node.getAttribute('data-state'),'installed')
   assert.equal(await page.textContent('#cargoTotal'),String(left))
   assert.equal(await page.textContent('#skillCount'),i+' / 44')
   assert(await map.isVisible())
   assert.equal(await map.locator('.chartRange').textContent(),range+' m')
   assert.deepEqual(await page.evaluate(r=>rangeCheck(r),range),[1,true])
   if(i===1)assert(await map.evaluate(el=>el.classList.contains('scanning')))
   await map.click()
   assert.equal(await map.locator('.chartRange').textContent(),'75 m')
   if(i===2){
    await map.click()
    assert.equal(await map.locator('.chartRange').textContent(),'150 m')
   }
  }
  await page.reload()
  assert.equal(await map.locator('.chartRange').textContent(),'300 m')
  await map.click({button:'right'})
  await set(.32)
  assert.equal(await map.locator('.chartRange').textContent(),'1 km')
  assert.equal(await map.locator('.cargoMarks').evaluate(el=>el.style.display),'none')
  // The weather overlay never extends the detection radius of the sonar.
  assert.deepEqual(await page.evaluate(()=>rangeCheck(300)),[1,true])
  const ink=await map.locator('.weatherEcho').evaluate(el=>{
   const ctx=el.shadowRoot.querySelector('canvas').getContext('2d')
   return ctx.getImageData(0,0,316,316).data.some((v,i)=>i%4===3&&v>0)
  })
  assert(ink)
  if(process.env.SEA_QA)await map.screenshot({path:process.env.SEA_QA+'/oswo-wx.png'})
  await map.click({button:'right'})
  assert.equal(await map.locator('.chartRange').textContent(),'300 m')
  assert.equal(await map.locator('.cargoMarks').evaluate(el=>el.style.display),'')
  await set(0)
  assert.equal(await page.textContent('#skillCount'),'3 / 44')
  assert.equal(await page.textContent('#cargoTotal'),'0')
  // Reusing a marker after one load leaves range must also replace its silhouette.
  const icons=new Set()
  for(const name of ['drum','crate','container','wreck']){
   const [kind,icon]=await page.evaluate(n=>markCheck(n),name)
   assert.equal(kind,name)
   icons.add(icon)
  }
  assert.equal(icons.size,4)
  assert.equal(await map.locator('.chartBeam').count(),0)
  assert.equal(await map.locator('.ownShip').count(),1)
  for(const angle of [0,.42,Math.PI]){
   assert.deepEqual(await page.evaluate(a=>crowded(a),angle),[true,true,false])
  }
  // Use the short range so the orientation check tracks only the nearby container.
  await map.click()
  await page.evaluate(()=>voyage())
  await page.screenshot({path:artifact('silenmare-harita.jpg'),quality:96})
  const [east,south]=await position('.cargoMarks')
  assert.ok(east<0&&south<0)
  await set(-Math.PI/2)
  const [right,aft]=await position('.cargoMarks')
  assert.ok(Math.abs(right-south)<.1&&Math.abs(aft+east)<.1)
  for(const scale of [150,300,75]){
   await map.click()
   await set(0)
   assert.equal(await map.locator('.chartRange').textContent(),scale+' m')
   if(scale===300)assert.ok(await map.locator('.cargoMarks > g').count()>=2)
   else assert.equal(await map.locator('.cargoMarks > g').count(),1)
  }
  await map.click()
  await set(0,0,1290)
  const [sx,sy]=await position('.signalMarks')
  assert.ok(sx>0&&sy<0)
  await set(-22*Math.PI/180,0,1290)
  const [ahead]=await position('.signalMarks')
  assert.ok(Math.abs(ahead)<.1)
  await page.evaluate(()=>{
   for(let i=1;i<=24;i++)navCheck(-i*.025,i*4,1290)
  })
  assert.ok((await page.getAttribute('.track','d')).length>100)
  await page.screenshot({path:artifact('silenmare-harita-detay.png'),clip:{x:18,y:670,width:440,height:218}})
  await set(0,96,1350)
  assert.equal(await page.locator('.signalMarks > g').count(),2)
  await page.keyboard.press('m')
  await page.waitForTimeout(550)
  const check=await page.evaluate(()=>sonarCheck())
  assert.deepEqual(check.results,[true,false,true,true])
  assert.equal(new Set(check.heard).size,3)
  assert.equal(await page.locator('#vol-sonar').inputValue(),'45')
  await page.keyboard.press('m')
  await page.keyboard.press('h')
  assert.ok(await map.isHidden())
  await page.keyboard.press('h')
  await page.keyboard.press('b')
  await page.waitForTimeout(370)
  for(const width of [1024,1152,1280,1366,1440,1920]){
   await page.setViewportSize({width,height:Math.round(width*9/16)})
   const helm=await page.locator('#helm').boundingBox(),dock=await page.locator('#upgradeDock').boundingBox()
   assert.ok(helm.x+helm.width<=dock.x||helm.y>=dock.y+dock.height,'Upgrade dock overlap at '+width)
  }
  assert.deepEqual(issues,[])
  console.log('Radar unlock, costs, saved ranges, boundaries, orientation, radio, sonar and layout OK')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
