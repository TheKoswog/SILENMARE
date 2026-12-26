const artifact=require('./artifact.cjs')
const {chromium}=require('playwright')
const {buildSync}=require('esbuild')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const src=require('node:fs').readFileSync('src/main.js','utf8')
const body=buildSync({stdin:{resolveDir:require('node:path').resolve('src'),contents:src.replaceAll('requestAnimationFrame(frame)','')
 .replace('camera.rotateZ(strikeSide',`
 if(window.look){
   const target=window.look.target?new T.Vector3(...window.look.target):nearby()[window.look.id].position
   camera.position.copy(target).add(new T.Vector3(...window.look.offset))
   camera.lookAt(target.x,target.y+.5,target.z)
 }
 camera.rotateZ(strikeSide`)+`
const group=scene.getObjectByName('Denize düşen yük')
const nearby=()=>group.children.filter(o=>o.visible&&o.position.length()<65)
window.film=i=>{
 const u=i/24
 v=lockSpeed=6.35
 window.look=u<5?
  {target:[-10,.03,-42],offset:[-10+u*1.24,3.6+.32*u,7+u*.82]}:
  {target:[-4,1,-38],offset:[-30,12+u*.49,23-(u-5)*4.9]}
 frame(last+1000/24)
}
window.preview=async(look,seconds)=>{
 await Promise.all([vessel.ready,cargoReady,stowage.ready])
 document.body.classList.add('clean')
 window.look=look
 v=0;auto=false;angle=az=-.82;tilt=el=.39;zoom=radius=48
 for(let i=0;i<seconds*20;i++){t+=.05;advanceTime(.05,t,x,-d)}
 frame(last+50)
 return nearby().map(o=>[o.name,...o.position.toArray(),o.rotation.x])
}
window.voyage=()=>{
 const sizes=[]
 for(let k=0;k<100;k++){
  updateCargo(.05,t,-12,-k,0)
  for(const o of group.children)if(o.visible&&Math.abs(o.position.z+k)<9){
   if(Math.abs(o.position.x+12)<3.6)throw Error('Hull overlap')
  }
 }
 for(let i=0;i<50;i++){
  updateCargo(.05,t,50+i*150,-i*315,.71)
  sizes.push(group.children.length)
 }
 return sizes
}
`},write:false,bundle:true,loader:{'.hdr':'binary','.ogg':'binary'}}).outputFiles[0].text
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const p=await browser.newPage({viewport:{width:1280,height:720}})
  await p.addInitScript(()=>{let seed=15928;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await p.route('**/game.js',r=>r.fulfill({body,contentType:'text/javascript'}))
  await p.goto(pathToFileURL(process.cwd()+'/index.html').href)
  await p.evaluate(()=>document.querySelector('[data-hour="720"]').click())
  async function snap(name,look,seconds){
   const state=await p.evaluate(args=>window.preview(...args),[look,seconds])
   await p.screenshot({path:artifact('silenmare-'+name+'.jpg'),quality:95})
   assert.deepEqual(errors,[])
   return state
  }
  const start=await snap('yuk',null,25)
  const next=await snap('konteyner',{id:0,offset:[-9,4,6]},2)
  assert.notEqual(start[0][2],next[0][2])
  assert.equal(start.length,1)
  assert.notEqual(start[0][4],next[0][4])
  await snap('kilit',{id:0,offset:[-7,2,1]},0)
  if(process.argv.includes('--video')){
   const encoder=process.argv[process.argv.indexOf('--video')+1]||'ffmpeg'
   const child=require('node:child_process').spawn(encoder,['-loglevel','error','-y','-f','image2pipe','-r','24','-vcodec','mjpeg','-i','-','-an','-vcodec','libx264','-preset','veryfast','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',artifact('silenmare-yuk.mp4')],{windowsHide:true,stdio:['pipe','ignore','inherit']})
   const finished=new Promise(resolve=>child.on('exit',resolve))
   try{
    for(let i=0;i<240;i++){
     await p.evaluate(i=>film(i),i)
     const jpg=await p.screenshot({type:'jpeg',quality:95})
     if(!child.stdin.write(jpg))await new Promise(resolve=>child.stdin.once('drain',resolve))
    }
   }finally{child.stdin.end()}
   assert.equal(await finished,0)
   assert.deepEqual(errors,[])
  }
  const sizes=await p.evaluate(()=>voyage())
  assert(Math.max(...sizes)<=18&&Math.min(...sizes)>0)
  console.log('Cargo, wave motion, hull avoidance, bounded object count and shader rendering OK')
 }finally{await browser.close()}
})()
