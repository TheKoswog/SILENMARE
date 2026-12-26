// Render the Mariner with the game's water shader, at fixed time steps.
// Run from the game root with node tools/render-title.cjs <ffmpeg executable>.
const {chromium}=require('playwright')
const {buildSync}=require('esbuild')
const {spawn}=require('node:child_process')
const {once}=require('node:events')
const fs=require('node:fs'),path=require('node:path')
const {pathToFileURL}=require('node:url')
const fps=24,seconds=10
let code=fs.readFileSync('src/main.js','utf8')
function change(from,to){
 if(!code.includes(from))throw Error('Missing render hook '+from)
 code=code.replace(from,to)
}
change('if(!firstView)requestAnimationFrame(frame)','')
change('if(!rival.active)play(dt)','if(!rival.active)v=0')
change('advanceTime(dt,t,x,-d,minutes)','advanceTime(dt,t,x,-d,0)')
change('let impact=afloat(dt,yaw);',`
 const phase=t*2*Math.PI/${seconds}
 let impact=afloat(dt,yaw)
 const i=Math.round(t*${fps})
 if(i>=0&&i<${fps})poses[i]=[heave,roll,pitch]
 if(i>=${fps*seconds}){
  const j=i-${fps*seconds},a=T.MathUtils.smoothstep(j,0,${fps-1})
  const pose=poses[j]
  boat.position.y=heave+(pose[0]-heave)*a
  boat.rotation.set(pitch+(pose[2]-pitch)*a,yaw,roll+(pose[1]-roll)*a,'YXZ')
 }
`)
change('let firstView=true','const poses=[];let firstView=true')
change('let cx=x-6.9','heading=-2.54+.046*sin(phase);r=39+.65*cos(phase);let cx=x-6.9')
change('camera.lookAt(cx,2.57+heave*.22,cz)','camera.lookAt(cx,1.4,cz);camera.rotateY(.315)')
change('if(loadingScreen?.finish)loadingScreen.finish(sail)',`
 if(loadingScreen)window.renderStill=i=>{
  t=(i-1)/${fps}
  frame(last+1000/${fps})
  return renderer.domElement.toDataURL('image/jpeg',.96).split(',')[1]
 }
`)
const bundle=buildSync({stdin:{contents:code,resolveDir:path.resolve('src')},bundle:true,write:false,minify:true,loader:{'.hdr':'binary','.ogg':'binary'}})
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:1600,height:900}})
  page.on('pageerror',e=>console.warn(e.message.slice(0,120)))
  await page.route('**/dist/game.js',r=>r.fulfill({body:Buffer.from(bundle.outputFiles[0].contents),contentType:'application/javascript'}))
  await page.goto(pathToFileURL(path.resolve('index.html')).href)
  await page.waitForFunction(()=>!!window.renderStill)
  // The camera and hull close their cycles exactly. Dissolve only the
  // non-periodic spray, glints and wave field over the extra second.
  const ff=spawn(process.argv[2]||'ffmpeg',['-y','-loglevel','error','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0',
   '-filter_complex',`[0:v]format=yuv420p,split[a][b];[a]trim=start=1,setpts=PTS-STARTPTS[out];[b]trim=end=1,setpts=PTS-STARTPTS[in];[out][in]xfade=transition=fade:duration=1:offset=${seconds-1},format=yuv420p`,
   '-t',String(seconds),'-c:v','libx264','-crf','21','-preset','medium','-maxrate','3200k','-bufsize','6400k','-movflags','+faststart','-an','assets/brand/mariner-loop.mp4'],{stdio:['pipe','ignore','inherit'],windowsHide:true})
  const ended=once(ff,'close')
  for(let i=-fps;i<fps*(seconds+1);i++){
   const bytes=Buffer.from(await page.evaluate(n=>window.renderStill(n),i),'base64')
   if(i<0)continue
   if(!ff.stdin.write(bytes))await once(ff.stdin,'drain')
   if(i%fps===0)console.log('Rendered frame',i)
  }
  ff.stdin.end()
  if((await ended)[0])throw Error('Video encoding failed')
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message.slice(0,300));process.exitCode=1})
