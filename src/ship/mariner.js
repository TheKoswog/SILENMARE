import {hatchLeaves} from '../deck/deck-layout.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import bytes from '../../assets/models/mariner.glb' with {type:'bytes'}
import {deckCrane} from './shipyard.js'
import {wheelhouse} from './wheelhouse.js'

// Blender's export is Y-up, with the ship's -90° heading on the root.
// Bake the rest pose in hull metres so the deck film, wet paint, shadows
// and the cable solver use the same coordinates, even while the ship rolls.
export function mariner(boat,scene,U,shipPower,wetPaint,cabin){
 const body=new T.Group()
 body.name='OSWO Mariner · 34 m'
 boat.add(body)
 const {glazing,wipeGlass,drive,model}=wheelhouse(boat,U,shipPower)
 const crane=deckCrane(boat,scene)
 const screw=new T.Group(),rudder=new T.Group(),radar=new T.Group()
 screw.name='Pervane';rudder.name='Dümen';radar.name='Radar'
 body.add(screw,rudder,radar)
 // The low-detail helm in the exterior GLB is baked into five material
 // batches. Partition the triangles of the original navigation assembly
 // once, keeping the exterior silhouette and the original GLB intact.
 const proxies=[]
 function partitionHelm(g,id){
  const v=g.attributes.position,index=g.index
  if(!index)return
  const isProxy=i=>v.getY(i)>5.91&&v.getY(i)<6.59&&v.getZ(i)>1.69&&v.getZ(i)<2.58&&Math.abs(v.getX(i))<1.65
  // The solid exterior cabin contains overlapping caps at sill height.
  // Remove them together with the proxy so they cannot cut through the desk.
  const capLevels=({3:[6.036],4:[5.962,6.012],5:[5.676,5.987]})[id]
  function isCap(i,j,k){
   if(!capLevels)return false
   const y=v.getY(i)
   return Math.abs(v.getY(j)-y)<.0001&&Math.abs(v.getY(k)-y)<.0001&&
    capLevels.some(h=>Math.abs(y-h)<.0001)&&[i,j,k].every(n=>Math.abs(v.getX(n))<2.07&&v.getZ(n)>1.4&&v.getZ(n)<6.21)
  }
  // The low-detail seating floats above the interior floor.
  const stool=i=>Math.abs(v.getX(i))>.43&&Math.abs(v.getX(i))<1.08&&v.getZ(i)>2.8&&v.getZ(i)<3.52&&v.getY(i)>5.94&&v.getY(i)<6.94
  const indices=index.array
  let end=index.count
  for(let i=0;i<end;){
   if(!(isProxy(indices[i])&&isProxy(indices[i+1])&&isProxy(indices[i+2]))&&
      !(stool(indices[i])&&stool(indices[i+1])&&stool(indices[i+2]))&&!isCap(indices[i],indices[i+1],indices[i+2])){i+=3;continue}
   end-=3
   for(let j=0;j<3;j++){
    const old=indices[i+j];indices[i+j]=indices[end+j];indices[end+j]=old
   }
  }
  if(end!==index.count)proxies.push({g,end})
 }
 function interior(on,fitted=on){
  glazing.visible=!on
  for(const {g,end} of proxies)g.setDrawRange(0,fitted?end:Infinity)
 }
 const lights=new Map()
 const hatches=hatchLeaves.map(({hinge,number})=>{
  const pivot=new T.Group()
  pivot.position.set(0,3.34,hinge)
  pivot.name='Ambar kapağı 0'+number
  body.add(pivot)
  return pivot
 })
 const assemblies=[
  ['Propeller',screw],['Rudder',rudder],['Radar',radar],
  ['Crane slew',crane.turret],['Luffing jib',crane.jib],['Hook',crane.block]
 ]
 function fit({scene:asset,parser}){
  asset.updateMatrixWorld(true)
  const mounts=new Map(),painted=new Map(),groups=new Map()
  // Use the original GLB node labels. Three.js sanitizes object names on import.
  asset.traverse(node=>{
   const index=parser.associations.get(node)?.nodes
   const def=parser.json.nodes[index]
   const cover=def?.name?.match(/^06\.0([3-8])\s+\/\s+Hatch$/)
   if(cover){
    const pivot=hatches[8-Number(cover[1])]
    mounts.set(node,{pivot,origin:pivot.position})
   }
   if(def?.name&&def.mesh===undefined)groups.set(def.name.split('/').pop().trim(),node)
  })
  for(const [label,pivot] of assemblies){
   const source=groups.get(label)
   if(!source)throw new Error('Missing Mariner assembly: '+label)
   const origin=new T.Vector3().setFromMatrixPosition(source.matrixWorld)
   if(pivot===crane.block){
    // Blender's hook pivot is on the sheave. The payout solver uses the block's eye.
    origin.set(0,4.735,-11.759)
   }else{
    pivot.position.copy(origin)
    if(pivot===crane.jib)pivot.position.sub(crane.turret.position)
   }
   mounts.set(source,{pivot,origin})
  }
  const identity={pivot:body,origin:new T.Vector3()}
  function install(node,mount){
   mount=mounts.get(node)||mount
   if(node.isMesh){
    const g=node.geometry
    g.applyMatrix4(node.matrixWorld)
    const {origin,pivot}=mount
    g.translate(-origin.x,-origin.y,-origin.z)
    const m=node.material,id=parseInt(m.name,10)
    if(pivot===body&&[3,4,5,6,7,13,22].includes(id))partitionHelm(g,id)
    let surface=m
    if(id===24)surface=glazing
    else if(id===14)surface=cabin
    else if(id===16||id===22)lights.set(m,id)
    else if(pivot===body&&m.metalness>.14){
     // The same paint is also used by the moving crane. Its local origin
     // cannot serve as a waterline for the hull shader.
     if(!painted.has(m)){
      const steel=m.clone()
      steel.onBeforeCompile=wetPaint
      painted.set(m,steel)
     }
     surface=painted.get(m)
    }
    if(m.map)m.map.anisotropy=4
    const part=new T.Mesh(g,surface)
    part.name=node.name
    part.castShadow=!surface.transparent
    part.receiveShadow=true
    pivot.add(part)
   }
   for(const child of node.children)install(child,mount)
  }
  install(asset,identity)
  body.userData.ready=true
 }
 // Embedded bytes keep index.html, Loot-Testi and Vinc-Testi working over file://.
 const ready=Promise.all([new GLTFLoader().parseAsync(bytes.buffer,'').then(fit),drive.ready])
 function update(dt,rpm,speed,helm,sky){
  radar.rotation.y+=dt*1.47*shipPower.value
  screw.rotation.z+=dt*rpm*T.MathUtils.clamp(speed*2.9,-25,25)
  // The trailing edge (+Z) swings to starboard (+X) on a right turn.
  rudder.rotation.y+=(helm*.56-rudder.rotation.y)*(1-Math.exp(-dt*6))
  for(const [m,id] of lights)m.emissiveIntensity=shipPower.value*(id===22?.73:.03+1.56*sky.y+2.12*sky.z)
 }
 return {ready,crane,hatches,wipeGlass,glazing,drive,model,interior,update,get rudderAngle(){return rudder.rotation.y}}
}
