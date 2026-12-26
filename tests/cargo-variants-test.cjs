// Verify both the practice placement and the seeded offshore waters. No video output.
const {chromium}=require('playwright')
const {buildSync}=require('esbuild')
const {pathToFileURL}=require('node:url')
const fs=require('node:fs'),assert=require('node:assert/strict')
const expected=['Cold20','Dry20','Fuel','Overpack','Pine','Rescue','Spares','Tank20','Tarp40','Water']
const src=fs.readFileSync('src/main.js','utf8').replaceAll('requestAnimationFrame(frame)','')
 .replace('camera.rotateZ(strikeSide',`
 if(window.watch){
  const o=window.watch
  const a=o.name==='container'?(o.userData.variant==='Tarp40'?8.5:4.7):o.name==='crate'?1.26:.83
  const side=o.userData.variant==='Dry20'?-1:1
  camera.position.copy(o.position).add(new T.Vector3(.9*a*side,1.01*a,1.24*a))
  camera.lookAt(o.position.x,o.position.y+.12*a,o.position.z)
 }
 camera.rotateZ(strikeSide`)
const body=buildSync({stdin:{resolveDir:require('node:path').resolve('src'),contents:src+`
const loads=scene.getObjectByName('Denize düşen yük')
window.inspectLoads=async practice=>{
 await Promise.all([vessel.ready,cargoReady,stowage.ready])
 frame(last+40)
 const found=new Map()
 function record(objects){
  for(const o of objects){
   if(o.name==='wreck')continue
   const k=o.userData.variant
   if(!k||!o.geometry.index||!o.geometry.boundingBox||!o.material.map.image)throw Error('Empty cargo: '+k)
   if(found.has(k)&&found.get(k).geometry!==o.geometry)throw Error('Geometry not shared: '+k)
   if(o.name==='container'&&!o.geometry.getAttribute('printCoord'))throw Error('Missing stencil '+k)
   found.set(k,o)
  }
 }
 if(practice){
  // Inspect the authored rows only, without accidentally counting a neighbouring cell.
  const contacts=[]
  updateCargo(0,t,0,0,0,contacts)
  record(contacts.filter(o=>o.key.startsWith('0,0:')).map(o=>o.object))
  if(found.size!==10)throw Error('Incomplete practice rows '+[...found.keys()])
  boat.updateMatrixWorld(true)
  const clamp=scene.getObjectByName('Yük kilitleri')
  for(const [k,o] of found){
   const box=o.geometry.boundingBox
   const d=box.getSize(new T.Vector3())
   if(o.name==='container'?(Math.abs(d.y-2.6)>.04||Math.abs(d.z-2.44)>.07):o.name==='drum'?Math.abs(d.x-.96)>.05:Math.abs(d.y-1.08)>.08)throw Error('Bad dimensions: '+k)
   o.updateMatrixWorld()
   updateLine(o,.02,4,10)
   const m=new T.Matrix4()
   for(let i=0;i<2;i++){
    clamp.getMatrixAt(i,m)
    const at=o.worldToLocal(new T.Vector3().setFromMatrixPosition(m))
    const target=o.name==='container'?[k==='Tarp40'?5.987:2.937,1.13]:o.name==='drum'?[.449,0]:[.338,.48]
    if(Math.abs(Math.abs(at.x)-target[0])>.001||Math.abs(Math.abs(at.z)-target[1])>.001||
       Math.abs(at.y-(o.name==='drum'?o.userData.axisY+.295:box.max.y))>.001)throw Error('Misaligned hook: '+k)
   }
  }
  updateLine(null,.02,0)
 }else{
  for(let a=-7;a<=7;a++)for(let b=-7;b<=7;b++){
   updateCargo(0,0,a*295,b*295,0)
   record(loads.children)
  }
 }
 const entries=[...found.values()]
 return {keys:[...found.keys()].sort(),meshes:new Set(entries.map(o=>o.geometry)).size,
         textures:new Set(entries.map(o=>o.material.map)).size}
}
window.showLoad=key=>{
 document.body.classList.add('clean')
 const o=loads.children.find(o=>o.visible&&o.userData.variant===key)
 o.updateMatrixWorld()
 window.watch=o
 frame(last+35)
}
`},write:false,bundle:true,loader:{'.ogg':'binary','.hdr':'binary'}}).outputFiles[0].text
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await b.newPage({viewport:{width:1056,height:620}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
  await page.route('**/game.js',r=>r.fulfill({body,contentType:'text/javascript'}))
  const url=pathToFileURL(process.cwd()+'/index.html').href
  for(const practice of [false,true]){
   await page.goto(url+(practice?'?loot=1&winch=1':''))
   const result=await page.evaluate(q=>window.inspectLoads(q),practice)
   assert.deepEqual(result,{keys:expected,meshes:10,textures:1})
   console.log(practice?'Practice, rigging':'Offshore',result.keys.join(' '))
  }
  if(process.argv[2]){
   await page.evaluate(()=>document.querySelector('[data-hour="720"]').click())
   for(const k of expected){
    await page.evaluate(k=>window.showLoad(k),k)
    await page.screenshot({path:require('node:path').join(process.argv[2],k+'.jpg'),quality:94})
   }
  }
  assert.deepEqual(errors,[])
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
