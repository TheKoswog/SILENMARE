const artifact=require('./artifact.cjs')
const {chromium}=require('playwright')
const {buildSync}=require('esbuild')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const src=fs.readFileSync('src/main.js','utf8').replaceAll('requestAnimationFrame(frame)','')
 .replace('camera.lookAt(cx,2.57+heave*.22,cz)',`
 if(window.inspection){
  const target=boat.localToWorld(new V(-2.15,1.28,-20.36))
  camera.position.copy(boat.localToWorld(new V(-5,2.25,-21.4)))
  camera.lookAt(target)
 }else camera.lookAt(cx,2.57+heave*.22,cz)`)
const body=buildSync({stdin:{resolveDir:require('node:path').resolve('src'),contents:src+`
const hook=boat.getObjectByName('Bow anchor'),links=boat.getObjectByName('Anchor chain')
window.prepare=()=>{
 document.querySelector('[data-hour="720"]').click()
 x=132;d=110
 for(let i=0;i<260;i++)advanceTime(.05,t,x,-d)
 auto=false;angle=az=-2.39;tilt=el=.16;zoom=radius=35
 v=lockSpeed=cruise;camera.fov=52
 document.body.classList.toggle('clean',!!window.inspection)
}
window.capture=()=>{
 frame(last+1000/24)
 return {p:hook.getWorldPosition(new V()).toArray(),age:anchorAge,wet:waterHit,roll,pitch,links:links.count,v,down:dropped}
}
`},write:false,bundle:true,loader:{'.ogg':'binary','.hdr':'binary'}}).outputFiles[0].text
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const p=await browser.newPage({viewport:{width:960,height:540}})
  const errors=[]
  p.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await p.route('**/game.js',r=>r.fulfill({body,contentType:'text/javascript'}))
  await p.goto(pathToFileURL(process.cwd()+'/index.html').href)
  let child,done
  const encoder=process.argv[2]
  if(encoder){
   child=require('node:child_process').spawn(encoder,['-loglevel','error','-y','-f','image2pipe','-framerate','24','-vcodec','mjpeg','-i','pipe:0','-an','-c:v','libx264','-pix_fmt','yuv420p','-crf','17','-movflags','+faststart',artifact('silenmare-kanca.mp4')],{windowsHide:true,stdio:['pipe','ignore','inherit']})
   done=new Promise(resolve=>child.on('close',resolve))
  }else await p.evaluate(()=>window.inspection=true)
  await p.evaluate(()=>prepare())
  let bed
  try{
   for(let i=0;i<(encoder?108:42);i++){
    if(i===(encoder?20:2))await p.keyboard.press('v')
    const state=await p.evaluate(()=>capture())
    if(i%12===0)console.log(i,state.age,state.v,state.roll,state.links)
    if(state.age>=1){
     assert.equal(state.v,0)
     assert.ok(state.wet>=0)
     assert.ok(state.links>50&&state.links<140)
     if(!bed)bed=state.p
     assert.ok(Math.hypot(...state.p.map((v,j)=>v-bed[j]))<.001)
    }
    if(encoder){
     const bytes=await p.screenshot({type:'jpeg',quality:94})
     if(!child.stdin.write(bytes))await new Promise(res=>child.stdin.once('drain',res))
    }else if([1,7,25].includes(i))await p.screenshot({path:artifact('silenmare-capamodel-'+i+'.jpg'),quality:96})
   }
  }finally{if(child)child.stdin.end()}
  if(child)assert.equal(await done,0)
  assert.ok(bed)
  assert.deepEqual(errors,[])
  console.log('Anchor: entry, seabed position and deployed links OK')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
