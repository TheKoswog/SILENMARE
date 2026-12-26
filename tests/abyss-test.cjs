const assert=require('node:assert/strict')
const {buildSync}=require('esbuild')
const result=buildSync({entryPoints:['src/encounters/abyss.js'],write:false,bundle:true,format:'cjs',platform:'node',target:'node20',loader:{'.ogg':'binary'}})
const api={}
new Function('module','require',result.outputFiles[0].text)(api,require)
const {backbone,passage,encounter,swim,displacement}=api.exports
const bones=backbone.value
for(let frame=0;frame<900;frame++){
 swim(frame/60)
 for(let i=1;i<bones.length;i++){
  const a=bones[i-1],b=bones[i]
  assert(b.x<a.x&&b.w>0&&b.y+b.w<0)
  assert(Math.abs(Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)-2)<1e-6)
 }
}
// At every tested speed the spine crosses the keel, even with no throttle.
for(const speed of [0,1.55,5,11.32,16.98])for(const coast of [false,true]){
 const scene=encounter()
 scene.start(0,0,0,speed,coast)
 let closest=Infinity,travel=0,v=speed,pressure=0,hits=0
 for(let i=1;i<=910;i++){
  if(coast)v=Math.max(0,v-(.12+.15*v+.017*v*v)/60)
  travel+=v/60
  scene.update(1/60,true,0)
  if(scene.contact(0,-travel,0,0,0,0))hits++
  const z=passage.value.y+travel
  pressure=Math.max(pressure,displacement(-2.65,-travel)+displacement(2.65,-travel))
  for(const b of bones)closest=Math.min(closest,Math.hypot(b.x,b.z+z))
 }
 assert.equal(hits,1,'Impact count at '+speed+' m/s')
 assert(closest<3,'Missed keel at '+speed+' m/s: '+closest)
 assert(pressure>1.4,'Insufficient displacement at '+speed+' m/s')
 assert(passage.value.w<0)
}
// At higher speeds even a late engine cut must not strand the animal
// ahead of the ship. Include a delayed shutdown at both speed limits.
for(const initial of [22/1.94384,33/1.94384]){
 for(const cut of [.2,.7,1.5,3]){
  const scene=encounter()
  scene.start(0,0,0,initial)
  let speed=initial,travel=0,hits=0
  for(let i=1;i<=315;i++){
   const coasting=i/30>=cut
   if(coasting)speed=Math.max(0,speed-(.12+.15*speed+.017*speed**2)/30)
   travel+=speed/30
   scene.pursue(1/30,0,travel,0,speed,coasting)
   scene.update(1/30,true,0)
   if(scene.contact(0,-travel,0,0,0,0))hits++
  }
  assert.equal(hits,1,'Late shutdown at '+initial+' m/s after '+cut+' seconds')
 }
}
// The only visual is sampled inside the water shader. Keep the full
// back under sea level even as the shoulder rises to meet the keel.
for(const side of [-1,1])for(let frame=0;frame<900;frame++){
 swim(frame/60,side)
 for(const b of bones)assert(b.y+b.w<-.5)
}
// Sample the gain automation with a steady input, including the release
// that must still run after the playhead passes the end of the encounter.
const gainNode=()=>({
 connect(node){return node},
 pan:{value:0},
 gain:{value:1,setTargetAtTime(value){this.value=value}}
})
const ctx={currentTime:0,createGain:gainNode,createStereoPanner:gainNode,
 decodeAudioData:async()=>({duration:15})}
const mix=encounter(),weather=mix.connect(ctx,gainNode(),gainNode())
mix.start(0,0,0,0)
for(let i=1;i<=910;i++){
 ctx.currentTime=i/60
 mix.update(1/60,true,0)
 if(i===60||i===910)assert.equal(weather.gain.value,1)
 if([240,420,600,780].includes(i))assert(Math.abs(weather.gain.value-.2)<.001)
}
console.log('Ambient target is 20% during each of four lines and returns to full after the pass')
// The next pass comes from the other side. A boat outside the path
// should not be hit, even when the event timer reaches the crossing.
const collision=encounter(),yaw=2.8
for(const side of [-1,1]){
 collision.start(100,200,yaw,0)
 const impacts=[]
 for(let i=0;i<360;i++){
  collision.update(1/30,true,0)
  assert.equal(collision.contact(240,-200,yaw,0,0,0),null)
  const hit=collision.contact(100,-200,yaw,1,0,0)
  if(hit)impacts.push(hit.side)
 }
 assert.deepEqual(impacts,[side])
}
const subtitle={hidden:true,firstElementChild:{},lastElementChild:{}}
const repeat=encounter(subtitle)
for(const [watch,deck] of [['Captain! Look down!','It’s right under us!'],['What the hell is that?','I can’t see where it ends.']]){
 repeat.start(0,0,0,0)
 repeat.update(4,true,0)
 assert(!subtitle.hidden&&subtitle.lastElementChild.textContent===watch)
 repeat.update(3,true,0)
 assert(!subtitle.hidden&&subtitle.lastElementChild.textContent===deck)
 repeat.update(3,true,0)
 assert(!subtitle.hidden&&subtitle.lastElementChild.textContent==='What… what was that?')
 repeat.update(3,true,0)
 assert(!subtitle.hidden&&subtitle.lastElementChild.textContent==='It was… it was huge.')
 repeat.update(2,true,0)
 assert(subtitle.hidden)
}
console.log('Spine length, depth, ten powered and drifting crossings, displacement, departure and crew exchanges OK')
