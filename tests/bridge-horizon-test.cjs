const {chromium}=require('playwright')
const {buildSync}=require('esbuild')
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs')
const {pathToFileURL}=require('node:url')
const testCode=`
window.horizonTest=async()=>{
 await Promise.all([vessel.ready,cargoReady,stowage.ready])
 bridgeMode(true)
 document.body.classList.add('clean')
 const slider=$('hour');slider.value=720;slider.dispatchEvent(new Event('input'))
 for(let i=0;i<161;i++)advanceTime(.05,t,x,-d)
 U.t.value=t=0;v=15.74;lockSpeed=v;yaw=-.733
 // White coverage from the actual displaced sea grid, isolated from every
 // atmospheric layer. Below the geometric horizon there must be no background.
 const width=420,height=252
 const screen=new T.WebGLRenderTarget(width,height)
 const isolate=new T.Scene()
 const mask=new T.Mesh(seaGeo,new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,
   vertexShader:sea.material.vertexShader,fragmentShader:'void main(){gl_FragColor=vec4(1.);}' }))
 mask.frustumCulled=false;isolate.add(mask)
 isolate.background=new T.Color(0)
 const raw=new Uint8Array(width*height*4)
 const counts=[]
 for(const tilt of [0,-.22,-.41,.41,.22]){
  roll=tilt;pitch=.094;heave=-.78
  frame(last)
  if(U.bank.value||U.extinction.value||U.rain.value)throw Error('Must run without fog or rain')
  const e=camera.matrixWorld.elements,slope=U.screenShape.value.y
  renderer.setRenderTarget(screen);renderer.render(isolate,camera)
  renderer.readRenderTargetPixels(screen,0,0,width,height,raw);renderer.setRenderTarget(null)
  let holes=0
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
   const y=-e[9]+slope*((2*(i+.5)/width-1)*camera.aspect*e[1]+(2*(j+.5)/height-1)*e[5])
   if(y<-.014&&raw[4*(width*j+i)]<128)holes++
  }
  counts.push({tilt,holes})
 }
 screen.dispose();mask.material.dispose()
 return counts
}
`
;(async()=>{
 const contents=fs.readFileSync('src/main.js','utf8').replaceAll('requestAnimationFrame(frame)','')+testCode
 const body=buildSync({stdin:{resolveDir:path.resolve('src'),contents},write:false,bundle:true,loader:{'.hdr':'binary','.ogg':'binary'}}).outputFiles[0].text
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const p=await browser.newPage({viewport:{width:1280,height:768}}),errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-640))})
  await p.addInitScript(()=>{localStorage.setItem('silenmare.language','tr');let seed=335;Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)})
  await p.route('**/game.js',r=>r.fulfill({body,contentType:'text/javascript'}))
  await p.goto(pathToFileURL(path.resolve('index.html')).href)
  const counts=await p.evaluate(()=>horizonTest())
  console.log(counts)
  if(process.env.SEA_QA)await p.screenshot({path:path.join(process.env.SEA_QA,'rolled.jpg'),quality:94})
  assert.deepEqual(errors,[])
  assert(counts.every(c=>c.holes===0),'Uncovered pixels below the horizon')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

