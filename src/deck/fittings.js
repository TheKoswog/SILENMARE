import {hatchLeaves} from './deck-layout.js'
import {holdInterior} from './interior.js'
import {hatchControl} from './hatches.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import packed from '../../assets/models/stowage.glb.gz' with {type:'bytes'}

// Only finished compartments can support a deck locker. The forward
// pair remains free at all times. Assign any spare units aft first.
const levels=[1/3,1/3,.41,.54,2/3,.78]
const boundary=(pair,capacity)=>Math.ceil(pair*capacity/3)
const paints=[0x23585d,0x963e25,0x344f60,0x9e6c2f,0x40594e,0x753c31]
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
// Render a single layer inside the liner. Keep the physical aspect ratio of
// the loose meshes, with clearance for the ribs on the underside of the lid.
function contents(item){
 const size=item.geometry.boundingBox.getSize(new T.Vector3())
 const scale=Math.min(1,.406/size.y,1.08/size.x,1.06/size.z)
 const cols=Math.min(3,Math.floor(1.15/(size.x*scale+.015)))
 const rows=Math.min(3,Math.floor(1.13/(size.z*scale+.015)))
 const load=new T.InstancedMesh(item.geometry,item.material,cols*rows)
 load.name='Crate interior';load.receiveShadow=true
 const m=new T.Matrix4().makeScale(scale,scale,scale)
 let n=0
 for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
  m.setPosition((c-(cols-1)*.5)*1.15/cols,.163+size.y*scale*.5,(r-(rows-1)*.5)*1.13/rows)
  load.setMatrixAt(n++,m)
 }
 return load
}

export function holdFittings(deck,hatches,U,recovery,goods,shade){
 const control=hatchControl(hatches,deck,U)
 const bays=[],steel=paint(U)
 const cloth=new T.MeshStandardMaterial({vertexColors:true,roughness:.93})
 const loose={}
 let last=-1,lastCapacity=0,pending=false,scene,inside,arrival=false,selected=null,cursor=0
 let manifest=[]
 const ready=install()
 async function install(){
  const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))
  scene=(await new GLTFLoader().parseAsync(await new Response(stream).arrayBuffer(),'')).scene
  for(const [id] of Object.values(goods)){
   const name=id[0].toUpperCase()+id.slice(1)
   const geometry=scene.getObjectByName(name).geometry
   geometry.center()
   const item=loose[id]=new T.Mesh(geometry,id==='coffee'||id==='rope'?cloth:steel)
   item.castShadow=item.receiveShadow=true
   item.userData.type=id
  }
  control.install(part)
  inside=holdInterior(deck,scene,U)
  levels.forEach((fraction,i)=>{
   const row=i>>1,bin=new T.Group()
   bin.name='Stack '+(i+1)
   bin.userData={fraction}
   bin.position.set(i%2 ? .821 : -.821,3.439,hatchLeaves[row].center)
   if(row===0)bin.scale.y=.85
   bin.visible=false;deck.add(bin)
   const shadow=shade.clone();shadow.position.y=-.009
   bin.add(shadow)
   part('Locker',bin,0,0,0,paints[i])
   const lid=part('Lid',bin,0,.655,-.65,paints[i])
   bays.push({bin,row,lid,load:null})
  })
 }
 function part(name,parent,x,y,z,tint){
  let g=scene.getObjectByName(name).geometry
  if(tint){
   // Keep the oxidised hardware, bare zinc and stamps separate from the enamel.
   g=g.clone()
   const ink=new T.Color(tint),c=g.getAttribute('color')
   for(let i=0;i<c.count;i++){
    const r=c.getX(i)
    if(r>.16&&r>c.getY(i)*3.8&&r>c.getZ(i)*6)c.setXYZ(i,ink.r*r*2.8,ink.g*r*2.8,ink.b*r*2.8)
   }
  }
  const o=new T.Mesh(g,steel)
  o.name=name;o.castShadow=o.receiveShadow=true
  o.position.set(x,y,z);parent.add(o)
  return o
 }
 function pack(fullness){
  pending=false
  const counts=new Map()
  for(const name of recovery.supplies){
   if(goods[name])counts.set(goods[name][0],Math.min(recovery.capacity,recovery.amount(name)))
  }
  const stock=Object.keys(loose).filter(id=>counts.get(id)>0)
  // Keep old consignments in place. Space new units proportionally
  // across the bays, including the less common goods on a saved voyage.
  manifest=manifest.filter(id=>{
   if(!counts.get(id))return false
   counts.set(id,counts.get(id)-1)
   return true
  })
  const additions=stock.flatMap(id=>{
   const n=counts.get(id)
   return Array.from({length:n},(_,i)=>({id,order:(i+.5)/n}))
  })
  additions.sort((a,b)=>a.order-b.order)
  for(const {id} of additions)manifest.push(id)
  const used=new Set(bays.filter(b=>fullness>=b.bin.userData.fraction).map(b=>b.bin.userData.type))
  const spare=stock.filter(id=>!used.has(id))
  for(const [i,b] of bays.entries()){
   const {bin}=b
   const active=fullness>=bin.userData.fraction&&stock.length>0
   if(!active){
    bin.visible=false
    b.lid.rotation.x=0
    if(selected===b)selected=null
    continue
   }
   // Never place a case on a moving hatch or drop a case from the air.
   if(control.blocked(b.row)){pending=true;continue}
   bin.visible=true
   if(stock.includes(bin.userData.type))continue
   const type=spare.shift()||stock[i%stock.length]
   if(b.load){bin.remove(b.load);b.load.dispose()}
   b.load=contents(loose[type])
   bin.add(b.load)
   bin.userData.type=type
  }
  last=fullness
 }
 function receive(){
  arrival=true
  control.receive()
 }
 function update(dt,fullness,sound){
  if(!inside)return
  const capacity=recovery.capacity
  const used=Math.round(fullness*capacity)
  const pair=used<boundary(1,capacity)?0:used<boundary(2,capacity)?1:2
  const changed=fullness!==last||lastCapacity!==capacity
  lastCapacity=capacity
  if(!arrival&&changed)pack(fullness)
  const wasClosed=control.closed
  const previousPair=last<0?pair:Math.min(2,Math.floor(last*3))
  control.update(dt,!!recovery.hauling,pair,sound,previousPair)
  if(wasClosed&&!control.closed){
   const clear=bays.filter(b=>b.bin.visible)
   if(clear.length){
    selected=clear[clear.length-1-(cursor%clear.length)]
    cursor++
   }
  }
  if(arrival||(pending&&control.closed))pack(fullness)
  if(control.closed){
   inside.close()
   selected=null
  }else if(wasClosed||changed||arrival){
   const start=boundary(control.pair,capacity),end=boundary(control.pair+1,capacity)
   inside.fill(control.center,manifest.slice(start,Math.min(used,end)),end-start)
   if(arrival)sound?.stowed?.(0)
  }
  arrival=false
  for(const b of bays){
   if(!b.bin.visible)continue
   // The low pair sits underneath the crane rams. Both sizes pivot on
   // their actual hinge pins and finish closing before the big leaves seat.
   const lift=b===selected?T.MathUtils.smootherstep(control.travel,.12,.96):0
   b.lid.rotation.x=-(b.row===0 ? .30 : 1.04)*lift
   b.load.visible=lift>.001
  }
 }
 function parcel(id){return loose[id].clone()}
 function spray(){return scene.getObjectByName('Splash').geometry}
 return {ready,receive,update,parcel,spray}
}

