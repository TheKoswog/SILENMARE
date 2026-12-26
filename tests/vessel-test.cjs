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
window.checkVessel=async()=>{
 await Promise.all([vessel.ready,cargoReady,stowage.ready])
 const model=boat.getObjectByName('OSWO Mariner · 34 m')
 const screw=model.getObjectByName('Pervane'),rudder=model.getObjectByName('Dümen'),radar=model.getObjectByName('Radar')
 const {turret,jib,block}=vessel.crane
 const size=new T.Box3().setFromObject(model,true).getSize(new T.Vector3())
 const populated=[screw,rudder,radar,turret,jib,block].every(p=>p.children.some(n=>n.isMesh))
 const original=boat.matrix.clone()
 boat.position.set(-31,2,115);boat.rotation.set(.11,.73,-.18,'YXZ')
 boat.updateMatrixWorld(true)
 updateLine(null,.05,0)
 const eye=jib.localToWorld(new T.Vector3(0,.97,-10.908))
 eye.y-=1.634
 const offset=eye.distanceTo(block.position)
 original.decompose(boat.position,boat.quaternion,boat.scale)
 boat.updateMatrixWorld(true)
 const voltage=shipPower.value
 shipPower.value=1
 vessel.update(.05,.82,6,1,U.lightMix.value)
 const ahead=screw.rotation.z,scan=radar.rotation.y,right=rudder.rotation.y
 shipPower.value=0
 vessel.update(.05,.82,-6,-1,U.lightMix.value)
 const responds=ahead>0&&Math.abs(screw.rotation.z)<1e-6&&right>0&&rudder.rotation.y<0&&scan>0&&radar.rotation.y===scan
 shipPower.value=voltage
 screw.rotation.z=rudder.rotation.y=radar.rotation.y=0
 return {populated,offset,responds,size:size.toArray()}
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
const rig=await p.evaluate(()=>window.checkVessel())
console.log(rig)
assert(rig.populated&&rig.responds&&rig.offset<1e-5)
assert(Math.abs(rig.size[2]-34)<.25&&Math.abs(rig.size[0]-6.8)<.15)
const prefix=process.argv[2]||'ocean'
async function shot(steps,dist,angle,tilt,name){
 const state=await p.evaluate(args=>window.advance(...args),[steps,dist,angle,tilt])
 console.log(name,state)
 await p.screenshot({path:artifact(prefix+'-'+name+'.jpg'),quality:95})
}
await p.keyboard.press('h')
await shot(100,84,1.16,.29,'sea')
await p.keyboard.press('h');await p.click('#clock');await p.click('[data-hour="720"]');await p.click('#clock');await p.keyboard.press('h')
await p.keyboard.down('w')
await shot(104,34,-1.11,.27,'side')
await shot(16,29,-2.42,.225,'bow')
await shot(15,24,.78,.29,'stern')
await p.keyboard.press('h');await p.click('#clock');await p.click('[data-hour="0"]');await p.click('#clock');await p.keyboard.press('h')
await shot(11,34,1.19,.187,'night')
assert.deepEqual(errors,[])
}finally{await b.close()}
})()
