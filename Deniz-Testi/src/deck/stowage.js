import * as T from 'three'
import {waterFilm} from './pressure.js'
import {holdFittings} from './fittings.js'

const V=T.Vector3,{sin,exp,abs,random}=Math
// Mesh, mass in kg, fraction of volume submerged at equilibrium, time to take on water.
const goods={
 'Kahve':['coffee',24,.72,2.8], 'Yedek parça':['parts',48,1.4,0],
 'Bakır kablo':['cable',42,1.22,0], 'Halat':['rope',17,.58,4.3],
 'Motor yağı':['oil',54,.84,4], 'Mazot':['fuel',49,.8,5], 'Tatlı su':['water',56,.97,3],
 'İlk yardım seti':['med',8,.51,3.4], 'Takım çantası':['tools',33,1.58,0],
 'Pil':['battery',29,1.43,0], 'Konserve':['food',31,.93,1.8]
}
function contactShadow(){
 const size=96,data=new Uint8Array(size*size*4)
 for(let i=0;i<size*size;i++){
  const x=abs((i%size+.5)/size-.5),z=abs((Math.floor(i/size)+.5)/size-.5)
  data[i*4+3]=172*(1-T.MathUtils.smoothstep(Math.max(x,z),.29,.5))
 }
 const tex=new T.DataTexture(data,size,size)
 tex.magFilter=T.LinearFilter;tex.needsUpdate=true
 const shadow=new T.Mesh(new T.PlaneGeometry(1.76,1.76).rotateX(-Math.PI/2),
  new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetUnits:-1}))
 shadow.position.y=-.026;shadow.renderOrder=2
 return shadow
}

export function deckCargo(scene,boat,spectrum,U,recovery,collisions,hatches,jib){
 const deck=new T.Group()
 deck.name='Güverte yükü';boat.add(deck)
 const cargo=holdFittings(deck,hatches,U,recovery,goods,contactShadow(),jib)

 const flights=[],hits=U.splashOrigin={value:Array.from({length:6},()=>new T.Vector4(0,0,0,0))}
 const plumes=hits.value.map(()=>({scale:1}))
 const orientation=new T.Matrix4(),axis=new V(),up=new V(0,1,0)
 let next=0
 function throwLoad(item,count,speed,drift,az,heaveSpeed=0,delay=0){
  const side=sin(az)>0?1:-1
  const [type,mass,draft,soak]=goods[item]||goods['Konserve']
  const bin=deck.children.find(b=>b.visible&&b.userData.type===type)
  // Unload in small batches. Hold each parcel in the ship frame until it clears the rail.
  for(let i=0;i<Math.min(4,count);i++){
   const mesh=cargo.parcel(type)
   mesh.visible=false;mesh.name='Denize atılan yük';scene.add(mesh)
   const z=T.MathUtils.clamp((bin?.position.z??-5.35)+(.5-random())*1.2,-7.2,-3.44)
   const throwSpeed=2.18+13/(mass+4)+random()*.64
   const spin=new V(random()-.5,random()-.5,-side*(.64+.4*random())).normalize()
   if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox()
   flights.push({mesh,age:-delay-i*(.382+.043*random()),side,z,velocity:new V(),spin,
    speed,drift,heaveSpeed,throwSpeed,mass,draft,soak,rate:(1.45+random()*1.3)*Math.sqrt(24/mass),
    half:mesh.geometry.boundingBox.getSize(new V()).multiplyScalar(.5),hit:false})
  }
 }
 function impact(f,camera,sound){
  const p=f.mesh.position,vel=f.velocity
  const dir=p.clone().sub(camera.position).normalize()
  const pan=dir.dot(axis.setFromMatrixColumn(camera.matrixWorld,0))
  const scale=T.MathUtils.clamp(Math.sqrt(f.mass/35)*abs(vel.y)/8,.44,1.3)
  sound?.overboard?.(pan,scale)
  f.hit=true;f.age=0
  const slot=next++%hits.value.length,h=hits.value[slot]
  h.set(p.x,p.z,0,scale)
  const plume=plumes[slot]
  // A reusable, torn sheet of water joins the spray and the foam ring.
  if(!plume.crown){
   plume.crown=new T.Mesh(cargo.spray(),waterFilm(U))
   plume.crown.name='Sıçrama';scene.add(plume.crown)
  }
  plume.yaw=random()*Math.PI*2
  plume.scale=scale
  plume.dx=vel.x*.14;plume.dz=vel.z*.14
  collisions.cargoSpray(p.x,spectrum.height(p.x,p.z),p.z,vel,scale)
  vel.y*=.31;vel.x*=.48;vel.z*=.48
 }
 function advance(f,dt,camera,sound){
  const {mesh,side,velocity:v,half}=f,p=mesh.position
  f.age+=dt
  if(f.age<0)return
  mesh.visible=true
  if(!f.released){
   // Lift across the narrow side deck. Reach the rail with a matching
   // outward velocity before ballistic motion takes over in world space.
   const duration=.36+f.mass*.0018
   const lift=Math.min(1,f.age/duration)
   const rise=T.MathUtils.smootherstep(lift,0,.935)
   p.set(side*(2.23+.49*lift*lift),2.49+half.y+1.37*rise,f.z).applyMatrix4(boat.matrixWorld)
   mesh.quaternion.copy(boat.quaternion)
   mesh.rotateZ(-side*(.29*lift*lift))
   if(lift<1)return
   f.released=true
   v.set(side*f.throwSpeed+f.drift,.85+7/f.mass,-f.speed+.85*(random()-.5))
    .applyAxisAngle(up,boat.rotation.y)
   v.y+=T.MathUtils.clamp(f.heaveSpeed,-1.5,1.5)
  }
  const water=spectrum.height(p.x,p.z)
  // Vertical extent of the tumbling parcel, including its current orientation.
  const e=orientation.makeRotationFromQuaternion(mesh.quaternion).elements
  const extent=abs(e[1])*half.x+abs(e[5])*half.y+abs(e[9])*half.z
  if(!f.hit&&v.y<0&&f.age>.32&&p.y-extent<=water)impact(f,camera,sound)
  if(f.hit){
   const immersed=T.MathUtils.clamp((water-p.y+extent)/(2*extent),0,1)
   const density=f.draft+Math.max(0,f.age-f.soak)*.72
   const drag=exp(-dt*(.24+immersed*3.8))
   v.x*=drag;v.z*=drag
   v.y+=9.81*(immersed/density-1)*dt
   v.y*=exp(-dt*immersed*2.7)
   f.rate*=exp(-dt*immersed*2.5)
   // Tilt floating parcels into the local slope and let them roll down the swell.
   if(f.age>.27&&immersed>.06&&density<1.15){
    axis.set(spectrum.height(p.x-.5,p.z)-spectrum.height(p.x+.5,p.z),1,
      spectrum.height(p.x,p.z-.5)-spectrum.height(p.x,p.z+.5)).normalize()
    v.x+=axis.x*dt*4;v.z+=axis.z*dt*4
    const face=up.clone().applyQuaternion(mesh.quaternion)
    if(face.dot(axis)<0)face.negate()
    const align=new T.Quaternion().setFromUnitVectors(face,axis)
    mesh.quaternion.premultiply(align.slerp(new T.Quaternion(),exp(-dt*1.32)))
   }
  }else v.y-=9.81*dt
  p.addScaledVector(v,dt)
  mesh.rotateOnAxis(f.spin,f.rate*dt)
  return f.hit&&(p.y<water-2.6||f.age>f.soak+5)
 }
 function update(dt,fullness,camera,sound){
  cargo.update(dt,fullness,sound)
  const steps=Math.max(1,Math.ceil(dt/.016))
  for(let i=flights.length-1;i>=0;i--){
   for(let j=0;j<steps;j++)if(advance(flights[i],dt/steps,camera,sound)){
    scene.remove(flights[i].mesh);flights.splice(i,1);break
   }
  }
  for(let i=0;i<hits.value.length;i++){
   const h=hits.value[i]
   if(!h.w)continue
   const plume=plumes[i]
   h.z+=dt;h.w=plume.scale*Math.max(0,1-h.z/2.1)**1.5
   h.x+=plume.dx*dt*exp(-h.z*3);h.y+=plume.dz*dt*exp(-h.z*3)
   const {crown,scale}=plume,u=h.z/(.34+.24*scale)
   crown.visible=u<1
   if(!crown.visible)continue
   const x=h.x,z=h.y,reach=.39+u*1.18
   crown.position.set(x,spectrum.height(x,z),z)
   axis.set(spectrum.height(x-.5,z)-spectrum.height(x+.5,z),1,
    spectrum.height(x,z-.5)-spectrum.height(x,z+.5)).normalize()
   crown.quaternion.setFromUnitVectors(up,axis)
   crown.rotateY(plume.yaw)
   crown.scale.set(reach*scale,(.12+4.2*u*(1-u))*scale,reach*scale)
   crown.material.uniforms.phase.value=u
  }
 }
 return {update,throwLoad,ready:cargo.ready,receive:cargo.receive}
}
