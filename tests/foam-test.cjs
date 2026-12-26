const artifact=require('./artifact.cjs')
const {chromium}=require('playwright'),assert=require('node:assert')
;(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:1536,height:832}})
await p.addInitScript(()=>{let seed=78293;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)})
let errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});p.on('console',m=>{if(m.type()==='error')console.log(m.text()),errors.push(m.text())})
const body=require('esbuild').buildSync({stdin:{contents:require('fs').readFileSync('src/main.js','utf8').replaceAll('requestAnimationFrame(frame)','')+`
// Compare the independently displaced GPU grid and CPU buoyancy queries
// at texel centres. Stay outside the ship's 144 m local wake simulation.
window.profile=storm=>{
 const size=U.heightField.value.image.width,bytes=new Uint8Array(size*size*4)
 let count=0,error=0,energy=0,breaking=0
 for(let frame=0;frame<6;frame++){
  t+=1.847;U.t.value=t;U.storm.value=storm
  spectrum.update(t,storm)
  updateSeaLight()
  renderer.readRenderTargetPixels(U.heightField.value.renderTarget,0,0,size,size,bytes)
  const origin=U.fieldOrigin.value
  for(let j=24;j<size-24;j+=7)for(let i=24;i<size-24;i+=7){
   const px=origin.x+((i+.5)/size-.5)*320,pz=origin.y+((j+.5)/size-.5)*320
   if(Math.abs(px-U.ship.value.x)<74&&Math.abs(pz-U.ship.value.z)<74)continue
   const k=4*(j*size+i),h=24*((bytes[k]+bytes[k+1]/255)/255-.5)
   error+=Math.abs(spectrum.height(px,pz)-h)
   energy+=h*h;breaking+=bytes[k+3]>128;count++
  }
 }
 return {rms:Math.sqrt(energy/count),meanError:error/count,breaking:breaking/count}
}
// Follow one storm continuously. The wave travels through the foam it
// deposited, while droplets in the air keep their launch coordinates.
window.trails=()=>{
 const field=U.heightField.value.image
 const sites=sea.children.find(o=>o.material?.uniforms?.births).material.uniforms.births.value
 function read(texture){
  const {width,height}=texture.image,data=new Uint8Array(width*height*4)
  renderer.readRenderTargetPixels(texture.renderTarget,0,0,width,height,data)
  return data
 }
 function tick(dt){
  t+=dt;U.t.value=t
  spectrum.update(t,1);updateSeaLight();updateSpray(renderer)
 }
 let active=0,retained=0,spent=0,prev
 for(let i=0;i<29;i++){
  tick(.05)
  if(i<19)continue
  const current=read(sites)
  if(prev)for(let j=3;j<prev.length;j+=4)if(prev[j]>40){
   active++
   if(prev[j]===current[j]&&prev[j-1]===current[j-1]&&prev[j-2]===current[j-2]&&prev[j-3]===current[j-3])retained++
  }
  prev=current
 }
 const seaData=read(U.heightField.value)
 for(let j=3;j<seaData.length;j+=4)if(seaData[j]<32&&seaData[j-1]>100)spent++
 tick(.2)
 const reset=read(sites).every(v=>v===0)
 // Isolate a single breaking strip 80–100 m ahead of the ship. Near
 // emitters cannot reach it. The same crest in calm air must stay dry.
 const strip=new Uint8Array(32*32*4)
 for(let i=6*32;i<8*32;i++){strip[4*i]=151;strip[4*i+3]=255}
 const testField=new T.DataTexture(strip,32,32),saved=U.heightField.value
 testField.needsUpdate=true
 U.heightField.value=testField
 function emission(storm){
  U.storm.value=storm
  U.t.value+=.2;updateSpray(renderer)
  U.t.value+=.05;updateSpray(renderer)
  return read(sites).filter((value,i)=>i%4===3&&value>40).length
 }
 const distant=emission(1),calm=emission(.26)
 U.heightField.value=saved;U.storm.value=1;testField.dispose()
 return {spent:spent/(field.width*field.height),active,retained:retained/active,reset,distant,calm}
}
// A late gust must change just the next step, without rewinding accumulated foam.
window.gustSteps=()=>{
 U.t.value=1200
 updateSeaLight()
 return [1,0,.6,.1].map(storm=>{
  const before=U.foamOffset.value.clone()
  const origin=U.fieldOrigin.value.clone()
  U.ship.value.x+=.72
  U.ship.value.z-=.87
  U.storm.value=storm
  U.t.value+=.025
  updateSeaLight()
  updateSeaLight() // repeated display of this same simulation step
  const drift=U.foamOffset.value.clone().sub(before)
  // Relative to the advected foam, moving the height field must shift
  // history by whole texels, even when crossing a grid boundary.
  const cells=U.fieldOrigin.value.clone().sub(origin).sub(drift).multiplyScalar(U.heightField.value.image.width/320)
  return [...drift.toArray(),...cells.toArray()]
 })
}
window.advance=(steps,radiusNew,a,b)=>{
 auto=false;az=angle=a;el=tilt=b;radius=zoom=radiusNew
 for(let i=0;i<steps;i++){
  play(.05);t+=.05;U.t.value=t;advanceTime(.05,t,x,-d);updateFront(.05,t,zoom)
  if(i>steps-72){spectrum.update(t,U.storm.value);afloat(.05,yaw);U.ship.value.set(x,yaw,-d);U.vel.value=v/8.2;updateWake(x,-d,yaw,v,t);if(i>steps-18)updateSeaLight();emitSmoke(t,v,engine(t,v,acceleration,U.lightMix.value,null))}
 }
 frame(last+1)
 return [t,U.bank.value,U.squall.value,U.rain.value]
}
`,resolveDir:require('node:path').resolve('src')},write:false,bundle:true,loader:{'.hdr':'binary','.ogg':'binary'}}).outputFiles[0].text
await p.route('**/game.js',r=>r.fulfill({body,contentType:'text/javascript'}))
await p.goto(require('url').pathToFileURL(process.cwd()+'/index.html').href)
const prefix=process.argv[2]||'ocean'
async function shot(steps,dist,angle,tilt,name){
 const state=await p.evaluate(args=>window.advance(...args),[steps,dist,angle,tilt])
 console.log(name,state)
 await p.screenshot({path:artifact(prefix+'-'+name+'.jpg'),quality:95})
}
await p.keyboard.press('h')

await p.keyboard.press('h');await p.click('#clock');await p.click('[data-hour="0"]');await p.click('#clock');await p.keyboard.press('h')
await p.keyboard.down('w')
await shot(45,43,-2.54,.04,'clear')
await shot(39,19,.96,.16,'close')
await shot(17,20,1.19,.18,'close2')
await p.keyboard.press('h');await p.click('#clock');await p.click('[data-hour="720"]');await p.click('#clock');await p.keyboard.press('h')
await shot(31,21,1.11,.21,'side')
await shot(23,23,1.07,.18,'spray')
const [mild,storm]=await p.evaluate(()=>[profile(.26),profile(1)])
console.log('Offshore', {mild,storm})
assert(storm.rms>mild.rms*1.25&&storm.rms<2)
assert(storm.breaking>mild.breaking&&storm.breaking<.035)
assert(mild.meanError<.025&&storm.meanError<.035)
const trails=await p.evaluate(()=>window.trails())
console.log('Storm trails',trails)
assert(trails.spent>.002&&trails.spent<.23)
assert(trails.active>100&&trails.retained>.75&&trails.retained<1&&trails.reset)
assert(trails.distant>10&&trails.calm===0)
const drift=await p.evaluate(()=>gustSteps())
for(const [east,south,dx,dz] of drift){
 assert(east>0&&east<.012)
 assert(south>0&&south<.022)
 assert(Math.abs(dx-Math.round(dx))<1e-6&&dx>0)
 assert(Math.abs(dz-Math.round(dz))<1e-6&&dz<0)
}
assert(drift[0][0]>drift[1][0]&&drift[0][1]>drift[1][1])
console.log('Foam displacement at 20 minutes',drift)
assert.deepEqual(errors,[])
}finally{await b.close()}
})()
