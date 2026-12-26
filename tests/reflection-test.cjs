const artifact=require('./artifact.cjs')
const {chromium}=require('playwright'),assert=require('node:assert')
;(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:1024,height:880}})
let errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const body=require('esbuild').buildSync({stdin:{contents:require('fs').readFileSync('src/main.js','utf8').replaceAll('requestAnimationFrame(frame)','')+`
window.advance=(steps,viewAngle,viewTilt)=>{
 radius=zoom=39;angle=viewAngle;tilt=viewTilt;auto=false;az=angle-yaw;el=tilt
 for(let i=0;i<steps;i++){
  play(.05);t+=.05;U.t.value=t;advanceTime(.05,t,x,-d);updateFront(.05,t,zoom)
  spectrum.update(t,U.storm.value);afloat(.05,yaw)
  U.ship.value.set(x,yaw,-d);U.vel.value=Math.max(0,v)/cruise
  U.drift.value.x+=.044;U.drift.value.y-=.015;emitSmoke(t,v);updateWake(x,-d,yaw,v,t)
  if(i>steps-26)updateSeaLight()
 }
 az=angle-yaw;frame(last+1)
 const aligned=runningBulbs.every((bulb,i)=>{
  const light=U.runningLights.value[i],pos=new T.Vector3().setFromMatrixPosition(bulb.matrixWorld)
  return pos.distanceTo(light)<1e-5&&light.w===bulb.material.emissiveIntensity&&light.w>0
 })
 return [t,v,yaw,U.lightMix.value.z,aligned]
}
`,resolveDir:require('node:path').resolve('src')},write:false,bundle:true,loader:{'.hdr':'binary','.ogg':'binary'}}).outputFiles[0].text
await p.route('**/game.js',r=>r.fulfill({body,contentType:'text/javascript'}))
await p.goto(require('url').pathToFileURL(process.cwd()+'/index.html').href)
await p.keyboard.press('m');await p.keyboard.down('w')
async function shot(n,az,el,name){
 const [t,v,heading,night,aligned]=await p.evaluate(args=>window.advance(...args),[n,az,el])
 console.log({t,v,heading,night,aligned})
 assert(night>.95)
 assert(aligned)
 await p.screenshot({path:artifact(name+'.jpg'),quality:92})
}
await p.click('#clock');await p.click('[data-hour="0"]');await p.click('#clock')
await p.keyboard.press('h')
await shot(138,-.245,.16,'stern-light')
await shot(2,2.94,.075,'bow-light')
console.log(errors);assert.deepEqual(errors,[])
}finally{await b.close()}
})()
