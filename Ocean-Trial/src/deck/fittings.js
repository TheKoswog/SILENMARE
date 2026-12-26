import {hatchLeaves} from './deck-layout.js'
import {holdInterior} from './interior.js'
import {hatchControl} from './hatches.js'
import {tieDown,loadForces} from './lashing.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import packed from '../../assets/models/stowage.glb.gz' with {type:'bytes'}

// The forward pair stays clear of lashings, even with a full hold.
const levels=[.16,.28,.41,.54,.66,.78]
const layout={
 oil:[2,2,1],water:[2,2,1],fuel:[3,3,1],coffee:[1,2,3],parts:[2,2,2],
 med:[2,3,2],tools:[2,3,2],battery:[2,3,2],cable:[2,2,2],rope:[2,2,3],food:[2,3,3]
}
function paint(U){
 const m=new T.MeshStandardMaterial({vertexColors:true,metalness:.38,roughness:.59})
 m.onBeforeCompile=sh=>{
  sh.uniforms.salt=U.tex;sh.uniforms.wet=U.rain
  sh.vertexShader='varying vec3 grainPoint;\n'+sh.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\ngrainPoint=position;')
  sh.fragmentShader='uniform sampler2D salt;uniform float wet;varying vec3 grainPoint;\n'+sh.fragmentShader
   .replace('#include <color_fragment>',`
#include <color_fragment>
vec2 st=grainPoint.xy+grainPoint.z*vec2(.68,.33);
vec3 speck=texture2D(salt,st*.64).rgb;
float streak=texture2D(salt,st*vec2(.198,.024)).r;
float chip=smoothstep(.73,.94,.62*speck.g+.38*streak);
diffuseColor.rgb*=.69+.31*speck.r+.23*streak;
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.119,.067,.031),.73*chip);
diffuseColor.rgb*=1.-.13*wet;
`).replace('#include <roughnessmap_fragment>',`
#include <roughnessmap_fragment>
roughnessFactor=clamp(roughnessFactor+.23*(speck.b-.5)-wet*.25,.23,.83);`)
 }
 return m
}
// One shared geometry per article. A bundle is a single instanced draw, with
// no intermediate container. The same article can be thrown overboard by itself.
function catalogue(scene,steel){
 const bundles={},loose={}
 const cloth=new T.MeshStandardMaterial({vertexColors:true,roughness:.93})
 const transform=new T.Matrix4()
 for(const [id,[nx,nz,ny]] of Object.entries(layout)){
  const name=id[0].toUpperCase()+id.slice(1)
  const geometry=scene.getObjectByName(name).geometry
  geometry.computeBoundingBox()
  const size=geometry.boundingBox.getSize(new T.Vector3())
  const mat=['coffee','rope'].includes(id)?cloth:steel
  // Centre the loose item about its own mass for tumbling.
  geometry.center()
  const item=new T.Mesh(geometry,mat)
  item.castShadow=item.receiveShadow=true
  item.userData.type=id
  loose[id]=item
  const bundle=new T.InstancedMesh(geometry,mat,nx*nz*ny)
  bundle.name=name
  bundle.castShadow=bundle.receiveShadow=true
  const sx=1.08/(size.x*nx),sz=1.062/(size.z*nz)
  const h=Math.min(size.y*ny,.952)
  const sy=h/(ny*size.y)
  let j=0
  for(let y=0;y<ny;y++)for(let z=0;z<nz;z++)for(let x=0;x<nx;x++){
   transform.makeScale(sx,sy,sz)
   if((x+z+y)%2){transform.elements[0]*=-1;transform.elements[10]*=-1}
   transform.setPosition((x-(nx-1)*.5)*1.093/nx,(y+.5)*h/ny,(z-(nz-1)*.5)*1.076/nz)
   bundle.setMatrixAt(j,transform)
   bundle.setColorAt(j,new T.Color().setScalar(.84+.049*((x+z*2+y*4)%6)))
   j++
  }
  bundle.userData.height=h
  bundles[id]=bundle
 }
 return {bundles,loose}
}

export function holdFittings(deck,hatches,U,recovery,goods,shade,jib){
 const control=hatchControl(hatches,deck,U),force=loadForces(deck.parent,U)
 const bays=[],steel=paint(U)
 const fibre=new T.MeshStandardMaterial({vertexColors:true,roughness:.92,metalness:.01})
 let last=-1,started=false,pending=false,scene,stock=[],items,inside,arrival=null
 const ready=install()
 async function install(){
  const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))
  scene=(await new GLTFLoader().parseAsync(await new Response(stream).arrayBuffer(),'')).scene
  items=catalogue(scene,steel)
  control.install(part)
  inside=holdInterior(deck,items.loose,part("Traveller",jib))
  levels.forEach((fraction,i)=>{
   const row=i>>1,bin=new T.Group()
   bin.name='Stack '+(i+1)
   bin.userData={fraction}
   bin.position.set(i%2 ? .821 : -.821,3.439,hatchLeaves[row].center)
   bin.visible=false;deck.add(bin)
   const shadow=shade.clone();shadow.position.y=-.009;shadow.scale.setScalar(.87)
   bin.add(shadow)
   part('Padeyes',bin)
   const rig=tieDown(bin,scene,fibre,i)
   part('Bearers',rig.cargo)
   const cap=part('Chafe',rig.cargo)
   bays.push({bin,row,rig,cap,load:null,settle:0})
  })
 }
 function part(name,parent,x=0,y=0,z=0){
  const o=new T.Mesh(scene.getObjectByName(name).geometry,steel)
  o.name=name;o.castShadow=o.receiveShadow=true
  o.position.set(x,y,z);parent.add(o)
  return o
 }
 function readStock(){
  const have=new Set(Array.from(recovery.supplies,name=>goods[name]?.[0]))
  return ['oil','cable','coffee','fuel','rope','water','tools','parts','med','battery','food'].filter(id=>have.has(id))
 }
 function pack(fullness){
  pending=false
  stock=readStock()
  // Keep surviving consignments in place when another article is jettisoned.
  const used=new Set()
  for(const {bin} of bays){
   const {fraction,type}=bin.userData
   if(fullness>=fraction&&stock.includes(type))used.add(type)
  }
  const spare=stock.filter(id=>!used.has(id))
  for(const [i,b] of bays.entries()){
   const {bin,rig}=b
   const active=fullness>=bin.userData.fraction&&stock.length>0
   if(!active){bin.visible=false;rig.reset();continue}
   if(control.blocked(b.row)){pending=true;continue}
   if(!bin.visible){bin.visible=true;b.settle=started ? .55 : 0}
   const old=bin.userData.type
   if(old&&stock.includes(old))continue
   const type=spare.shift()||stock[i%stock.length]
   if(b.load){rig.cargo.remove(b.load);b.load.dispose()}
   const load=b.load=items.bundles[type].clone()
   load.position.y=.05
   rig.cargo.add(load)
   bin.userData.type=type
   b.cap.position.y=.05+load.userData.height
   rig.atHeight(b.cap.position.y)
   if(started)b.settle=.55
  }
  last=fullness;started=true
 }
 function receive(haul){
  arrival=haul?Array.from(haul.keys(),name=>goods[name]?.[0]).filter(Boolean):[]
  control.receive()
 }
 function update(dt,fullness,sound){
  const loading=!!recovery.hauling
  // Select a clear opening against the previous inventory first. This also
  // handles a quick winch completing in the same tick as it starts.
  if(!arrival&&fullness!==last)pack(fullness)
  const wasClosed=control.closed
  control.update(dt,loading,bays,sound)
  if(wasClosed&&!control.closed)inside.open(control.center,stock,last,recovery.hauling?.position)
  if(arrival||(pending&&control.closed))pack(fullness)
  if(arrival){
   inside.receive(arrival,stock,fullness)
   arrival=null
  }
  inside.update(dt,control,sound)
  const forces=force(dt)
  for(const b of bays){
   if(!b.bin.visible)continue
   b.settle=Math.max(0,b.settle-dt)
   const k=b.settle/.55
   b.rig.move(dt,forces,.069*k*k)
  }
 }
 function parcel(id){return items.loose[id].clone()}
 function spray(){return scene.getObjectByName('Splash').geometry}
 return {ready,receive,update,parcel,spray}
}

