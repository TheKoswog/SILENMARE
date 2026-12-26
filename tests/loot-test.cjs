const {chromium}=require('playwright')
const {buildSync}=require('esbuild')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
// Keep the sea and vessel still while the real UI purchases each upgrade.
const source=require('node:fs').readFileSync('src/main.js','utf8').replaceAll('requestAnimationFrame(frame)','')+`
window.inspectCargo=()=>{
 const visible=[]
 const targets=updateCargo(0,0,0,0,0,visible)
 recovery.update(targets,0,false,dropped,anchorAge,v,descent)
 const rings=targets.filter(item=>item.distance<15).map(item=>{
  const {uuid,name,position:{x,z}}=item.object
  const i=U.cargoShape.value.findIndex(p=>p.x===x&&p.y===z)
  return {uuid,name,a:item.a,r:item.radius,drawn:U.cargoRing.value[i].x,inRange:item.inRange,d:item.distance}
 })
 return {rings,count:visible.filter(item=>item.key.startsWith('0,0:')).length}
}
window.ramCargo=async()=>{
 const hits=[],impulses=[]
 const ac=new OfflineAudioContext(2,44100*4,44100)
 const mix=soundscape(ac,ac.createGain(),ac.createGain(),{deck:ac.destination})
 await mix.ready
 const field=floatingCargo(new T.Scene(),{ship:U.ship,lightMix:U.lightMix},spectrum,recovery,distanceToHull,
  (...args)=>impulses.push(args[3]),(kind,side,aft,strength)=>{
   hits.push({kind,side,strength})
   mix.cargoHit(kind,strength,side*.5)
  })
 const loads=field(0,0,0,0,0,[])
 // Move one object at a time against the hull at a known relative speed.
 for(const item of loads)if(item.object.name!=='wreck')item.x=-98
 for(const [index,kind] of ['crate','container','drum'].entries()){
  const item=loads.find(i=>i.object.name===kind)
  const direction=index===1?-1:1
  item.x=direction*11;item.z=-4;item.yaw=0
  field(0,index*3,0,0,0,[])
  for(let i=1;i<=80;i++)field(.02,index*3+i*.02,direction*i*.105,0,0,[])
  item.x=-98
 }
 const samples=(await ac.startRendering()).getChannelData(0)
 return {hits,impulses,audible:samples.some(value=>Math.abs(value)>.01)}
}
`
const body=buildSync({stdin:{resolveDir:require('node:path').resolve('src'),contents:source},write:false,bundle:true,loader:{'.hdr':'binary','.ogg':'binary'}}).outputFiles[0].text
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const page=await browser.newPage({viewport:{width:1366,height:768}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/game.js',route=>route.fulfill({body,contentType:'text/javascript'}))
  await page.addInitScript(()=>{
   sessionStorage.setItem('silenmare.hold.v1',JSON.stringify({upgrades:['reach3'],goods:[]}))
   localStorage.setItem('silenmare.engine.repairMinutes','44')
  })
  await page.goto(pathToFileURL(process.cwd()+'/tests/pages/Cargo-Test.html').href)
  await page.waitForSelector('#branch-reach1',{state:'attached'})
  assert.equal(await page.textContent('#cargoTotal'),'54')
  await page.keyboard.press('g')
  assert(await page.isVisible('#treePage2'))
  let ids
  for(const [level,scale] of [1,1.3,1.7,2.1].entries()){
   if(level){
    await page.click('#branch-reach'+level)
    await page.keyboard.press('t')
    await page.waitForSelector('#branch-reach'+level+'[data-state="installed"]',{timeout:4000})
    assert.equal(await page.getAttribute('#branch-reach'+level,'data-state'),'installed')
   }
   const {rings,count}=await page.evaluate(()=>inspectCargo())
   assert.equal(count,37)
   const current=rings.map(item=>item.uuid).sort()
   if(!level)ids=current
   assert.deepEqual(current,ids)
   assert.deepEqual(new Set(rings.map(item=>item.name==='container'?item.a:item.name)),new Set(['crate','drum',3.03,6.08]))
   for(const item of rings){
    const expected=(item.name==='container'?(item.a+2.65)*.75:3.5)*scale
    assert(Math.abs(item.r-expected)<1e-6)
    assert.equal(item.drawn,item.r)
    assert.equal(item.inRange,item.d<=expected)
   }
  }
  assert.equal(await page.textContent('#cargoTotal'),'40')
  assert.deepEqual(await page.evaluate(()=>JSON.parse(sessionStorage.getItem('silenmare.hold.v1'))),{upgrades:['reach3'],goods:[]})
  assert.equal(await page.evaluate(()=>localStorage.getItem('silenmare.engine.repairMinutes')),'44')
  await page.reload()
  assert.equal(await page.textContent('#cargoTotal'),'54')
  assert.equal(await page.textContent('#skillCount'),'0 / 44')
  await page.keyboard.press('g')
  assert.equal(await page.innerText('#treePage2'),'PAGE 2')
  await page.click('#treePage2')
  assert.match(await page.innerText('#station-3'),/RADAR/i)
  assert(await page.isHidden('#branch-hold'))
  assert.equal(await page.getAttribute('#station-3','aria-pressed'),'true')
  assert(await page.isVisible('#branch-radar1'))
  await page.click('#treePage1')
  await page.click('#branch-study')
  await page.keyboard.press('t')
  await page.waitForSelector('#branch-study[data-state=installed]')
  assert.equal(await page.textContent('#cargoTotal'),'53')
  await page.click('#branch-reach1')
  assert.match(await page.textContent('#skillBuy'),/0\.7 s/)
  await page.keyboard.press('t')
  await page.waitForSelector('#branch-reach1[data-state=installed]',{timeout:1550})
  await page.goto(pathToFileURL(process.cwd()+'/tests/pages/Winch-Test.html').href)
  await page.waitForSelector('#branch-grip',{state:'attached'})
  assert.equal(await page.textContent('#cargoTotal'),'53')
  await page.keyboard.press('g')
  const view=page.locator('#skillViewport')
  const drag=async (where,offset,dy)=>{
   const r=await page.locator(where).boundingBox()
   await page.mouse.move(r.x+offset,r.y+r.height*.7)
   await page.mouse.down()
   await page.mouse.move(r.x+offset,r.y+r.height*.7+dy,{steps:8})
   await page.mouse.up()
  }
  await page.locator('.treeWindow').evaluate(el=>Promise.all(el.getAnimations({subtree:true}).map(a=>a.finished)))
  assert.equal(await page.textContent('#treeHome'),'85%')
  await page.click('#treeIn')
  assert.equal(await page.textContent('#treeHome'),'100%')
  await drag('#skillViewport',6,-170)
  assert(await view.evaluate(el=>el.scrollTop>50))
  const height=(await view.boundingBox()).height
  await drag('#treeResize',20,48)
  assert((await view.boundingBox()).height>height+40)
  await page.click('#treeIn')
  assert(await view.evaluate(el=>el.scrollWidth>el.clientWidth))
  await page.click('#treeHome')
  assert.equal(await page.textContent('#treeHome'),'85%')
  assert(await view.evaluate(el=>el.scrollTop===0&&el.scrollLeft===0))
  for(const id of ['hold','winch','shelves','pulley','hydraulic','haul','grip','relay','servo']){
   const node=page.locator('#branch-'+id)
   await node.click()
   assert.equal(await node.getAttribute('data-state'),'ready',id)
   await page.locator('#skillBuy').press('Enter',{delay:2200})
   assert.equal(await node.getAttribute('data-state'),'installed',id)
  }
  assert.equal(await page.textContent('#cargoTotal'),'0')
  await page.keyboard.press('g')
  await page.evaluate(()=>inspectCargo())
  assert.match(await page.textContent('#collectHint'),/2 s/)
  assert.match(await page.textContent('#autoCargo'),/3\.5 s/)
  const {hits,impulses,audible}=await page.evaluate(()=>ramCargo())
  assert.deepEqual(hits.map(h=>h.kind),['crate','container','drum'])
  assert.deepEqual(hits.map(h=>h.side),[1,-1,1])
  assert(hits.every(h=>h.strength>0&&h.strength<=1))
  assert.equal(impulses.length,3)
  assert(audible)
  assert.deepEqual(errors,[])
  console.log('Training, reach, save isolation, zoom, drag, resizing and winch branches OK')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
