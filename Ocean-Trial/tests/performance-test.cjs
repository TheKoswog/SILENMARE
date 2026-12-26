// Repeatable real-time PC benchmark. Only the test bundle forces the weather and camera path.
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const fs=require('node:fs')
const source=fs.readFileSync('src/main.js','utf8')
 .replace('let dt=max(0,min(.06,(now-last)/1000))',`
 if(window.runCase){
  const {mode,start}=window.runCase
  const age=(now-start)/1000
  auto=false;radius=zoom=45;tilt=el=.32
  angle=mode==='orbit'?1.55*Math.sin(age*2.3):0
  keys.a=mode==='rudder'&&Math.sin(age*2)>0
  keys.d=mode==='rudder'&&!keys.a
  v=10
 }
 let dt=max(0,min(.06,(now-last)/1000))`)
 .replace('updateFront(dt,t,zoom)',`updateFront(dt,t,zoom)
 if(window.runCase){
  const w=window.runCase.weather
  U.rain.value=w;U.squall.value=w*.9;U.storm.value=.8;U.clearSky.value=0
 }`)
 .replace('updateClouds(renderer,camera)',`const cloudBefore=U.cloudMap.value
 if(!window.skip?.clouds)updateClouds(renderer,camera)
 if(U.cloudMap.value!==cloudBefore)window.cloudCount++`)
 .replace('deckState.reflect(renderer,scene,camera,sea)','if(!window.skip?.deck)deckState.reflect(renderer,scene,camera,sea)')
 .replace('renderer.render(scene,camera);droplets(dt);present(U.flash.value,U.frontLight.value)',`
 if(window.skip?.rain)snow.visible=false
 renderer.render(scene,camera)
 if(!window.skip?.lens)droplets(dt)
 if(!window.skip?.post)present(U.flash.value,U.frontLight.value)`)
 .replace('function frame(now){','function frame(now){const cpuStart=performance.now()')

 .replace(/\}\s*(?=Promise\.all\(\[vessel\.ready,)/,`
 if(window.runCase)window.times.push([now,performance.now()-cpuStart])
}
window.gpuInfo=()=>{const gl=renderer.getContext();return [gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),renderer.domElement.dataset.graphics]}
`)
const body=require('esbuild').buildSync({stdin:{resolveDir:require('node:path').resolve('src'),contents:source},write:false,bundle:true,loader:{'.ogg':'binary','.hdr':'binary'}}).outputFiles[0].text
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--disable-frame-rate-limit','--disable-gpu-vsync']})
 try{
  const p=await browser.newPage({viewport:{width:2560,height:1440}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
  await p.addInitScript(()=>{
   let seed=777
   Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  })
  await p.route('**/game.js',r=>r.fulfill({body,contentType:'text/javascript'}))
  await p.goto(pathToFileURL(process.cwd()+'/index.html').href)
  await p.evaluate(()=>{
   window.times=[];window.cloudCount=0
   window.runCase={mode:'orbit',weather:1,start:performance.now()}
  })
  await p.waitForTimeout(7500)
  console.log(await p.evaluate(()=>gpuInfo()))
  const tests=process.argv.includes('--parts')
   ?['normal','clouds','rain','post','lens','deck'].map(k=>['orbit',1,k])
   :[['orbit',1],['steady',1],['orbit',1],['rudder',1],['orbit',1],['orbit',0],['steady',0]]
  for(const test of tests){
   console.log(...test,await p.evaluate(async ([mode,weather,skip])=>{
    window.times=[];window.cloudCount=0;window.skip={[skip]:true}
    window.runCase={mode,weather,start:performance.now()}
    await new Promise(r=>setTimeout(r,1300))
    window.times=[];window.cloudCount=0;window.runCase.start=performance.now()
    await new Promise(r=>setTimeout(r,4500))
    const ms=times.slice(1).map(([t],i)=>t-times[i][0]),cpu=times.map(t=>t[1])
    const q=(a,p)=>+a.sort((a,b)=>a-b)[Math.floor(p*a.length)].toFixed(2)
    if(!ms.length)throw Error('No frames collected')
    const seconds=ms.reduce((a,b)=>a+b,0)/1000
    return {
     fps:+(ms.length/seconds).toFixed(1),median:q(ms,.5),p95:q(ms,.95),p99:q(ms,.99),
     cpu:q(cpu,.5),slow:ms.filter(t=>t>33.4).length,cloudMapsPerSec:Math.round(cloudCount/seconds)
    }
   },test))
   if(errors.length)throw Error(errors.join('\n'))
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1})
