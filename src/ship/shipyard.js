import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {ports,portWidth,portHeight,sheerLine} from '../deck/deck-layout.js'

// Keep both ends fast while the creature lays the stays against the
// foredeck and hatch. The two pairs spring back as each wrist unwinds.
export function rigStays(boat,foreMaterial,aftMaterial){
 const up=new T.Vector3(0,1,0)
 function pair(end,r,material,low){
  const lines=[-1,1].map(side=>{
   const a=new T.Vector3(side*2.166,7.22,-15),d=end.clone().sub(a)
   const g=new T.CylinderGeometry(r,r,d.length(),7,48)
   a.addScaledVector(d,.5)
   return g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,d.normalize())).translate(a.x,a.y,a.z)
  })
  const g=mergeGeometries(lines),sag=g.attributes.position.clone()
  for(let i=0;i<sag.count;i++){
   const z=sag.getZ(i)
   const t=T.MathUtils.clamp((z+15)/(end.z+15),0,1)
   const rest=T.MathUtils.lerp(7.22,end.y,t)
   const weight=T.MathUtils.smoothstep(t,0,.17)*(1-T.MathUtils.smoothstep(t,.72,1))
   sag.setY(i,sag.getY(i)+(low-rest)*weight)
   const drop=end.z<0?.45:.694
   g.attributes.position.setY(i,g.attributes.position.getY(i)-4*drop*t*(1-t))
  }
  g.morphAttributes.position=[sag]
  const stay=new T.Mesh(g,material)
  stay.castShadow=stay.receiveShadow=true
  boat.add(stay)
  return stay.morphTargetInfluences
 }
 const fore=pair(new T.Vector3(0,5.28,-22.47),.015,foreMaterial,3.97)
 const aft=pair(new T.Vector3(0,11.11,3.99),.017,aftMaterial,3.6)
 boat.userData.pressStays=(a,b)=>{fore[0]=a;aft[0]=b}
}

// Blender supplies the painted turret, jib and hook. Both hydraulic rams
// span the moving pin on the jib and a fixed pivot on the slewing table.
export function deckCrane(boat,scene){
 const turret=new T.Group(),jib=new T.Group(),block=new T.Group()
 turret.name='Crane turntable';jib.name='Crane boom';block.name='Hook pulley'
 turret.position.set(0,4.384,-.601);jib.position.set(0,1.015,-.25)
 boat.add(turret);turret.add(jib);scene.add(block)
 const up=new T.Vector3(0,1,0),reach=new T.Vector3()
 const paint=new T.MeshStandardMaterial({color:0xca4817,metalness:.33,roughness:.46})
 const chrome=new T.MeshStandardMaterial({color:0xd4dede,metalness:.69,roughness:.23})
 const dark=new T.MeshStandardMaterial({color:0x18212a,metalness:.45,roughness:.4})
 function cylinder(parent,r,len,y,m){
  const o=new T.Mesh(new T.CylinderGeometry(r,r,len,14),m)
  o.position.y=y;o.castShadow=o.receiveShadow=true;parent.add(o)
  return o
 }
 const rams=[-1,1].map(k=>{
  const mount=new T.Group()
  mount.position.set(k*.392,.133,-.28)
  turret.add(mount)
  const pin=cylinder(turret,.145,.22,0,dark)
  pin.rotation.z=Math.PI/2;pin.position.copy(mount.position)
  cylinder(mount,.101,2.39,1.195,paint)
  cylinder(mount,.122,.159,2.36,dark)
  const piston=cylinder(mount,.064,1,0,chrome)
  return {mount,piston,lug:new T.Vector3(k*.30646,.0903,-3.93608)}
 })
 function rotate(yaw,lift){
  turret.rotation.y=yaw;jib.rotation.x=lift
  for(const {mount,piston,lug} of rams){
   reach.copy(lug).applyQuaternion(jib.quaternion).add(jib.position).sub(mount.position)
   piston.scale.y=reach.length()
   piston.position.y=piston.scale.y/2
   mount.quaternion.setFromUnitVectors(up,reach.normalize())
  }
  jib.updateWorldMatrix(true,false)
 }
 rotate(0,0)
 return {turret,jib,block,rotate}
}

// Fixed gear is batched by material with the rest of the trawler.
export function shipyard({mesh,boat,mat,rod,box,steel,iron,white,deck,extend}){
 const worn=0x58696a,oxide=0x783322,trim=0xb5b8a9,coal=0x151a1b
 const tau=2*Math.PI
 const tube=(points,r,c,n=22)=>mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),n,r,7,false),mat(c),boat)
 function ring(x,y,z,r,w,c,axis='x'){
  const hoop=mesh(new T.TorusGeometry(r,w,7,36),mat(c),boat,x,y,z)
  if(axis==='y')hoop.rotation.x=Math.PI/2
  else if(axis==='x')hoop.rotation.y=Math.PI/2
 }
 function strake(a,b,h,d,c){
  const l=Math.hypot(b.x-a.x,b.z-a.z)
  const panel=box((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,d,h,l+.008,c)
  panel.rotation.order='YXZ';panel.rotation.y=Math.atan2(b.x-a.x,b.z-a.z)
  panel.rotation.x=-Math.atan2(b.y-a.y,l)
 }
 const {at,ribs}=sheerLine(deck,extend)
 const stops=[...ribs.map(p=>p.z),...ports.flatMap(z=>[z-portWidth/2,z+portWidth/2])].sort((a,b)=>a-b)
 const posts=[-23.94,-22.7,-21.5,-20.3,-19.1,-17.9,-16.6,-15.43,-14.31,-13,-12.09,-10.77,-9.44,-7.93,-6.61,-4.96,-3.53,-2,-.67,.91,1.98,3.14,4.5,6,7.44,8.91,9.58,10]
 for(const k of [-1,1]){
  const rim=(z,h)=>{const p=at(z);return new T.Vector3(k*p.x,p.y+h,p.z)}
  for(let j=1;j<stops.length;j++){
   const a=at(stops[j-1]),b=at(stops[j]),m=(a.z+b.z)*.5
   const bottom=ports.some(z=>Math.abs(m-z)<portWidth/2)?portHeight:0
   const height=(a.wall+b.wall)*.5-bottom
   strake(rim(a.z,a.wall-height/2),rim(b.z,b.wall-height/2),height,.075,0x405765)
   strake(rim(a.z,a.wall),rim(b.z,b.wall),.063,.123,worn)
   strake(rim(a.z,a.wall-.078),rim(b.z,b.wall-.078),.043,.083,trim)
   for(const h of [.565,.913]){
    if(h>.565||a.wall<.56)rod(rim(a.z,h).toArray(),rim(b.z,h).toArray(),.026,steel)
   }
  }
  for(const z of posts){
   const p=at(z)
   rod(rim(z,p.wall).toArray(),rim(z,.924).toArray(),.031,steel)
   rod(rim(z,p.wall).toArray(),rim(z,p.wall+.102).toArray(),.055,worn)
  }
  for(const z of ports)for(const d of [-1,1]){
   const u=z+d*(portWidth/2+.022)
   rod(rim(u,0).toArray(),rim(u,at(u).wall).toArray(),.045,steel)
  }
  // Exhaust expansion joints, ventilated heat shields, bolt flanges, hollow outlets.
  const x=k*1.5
  rod([x,7.05,5.5],[x,7.98,5.5],.234,coal)
  for(let i=0;i<22;i++){
   const a=tau*i/22,xx=x+.305*Math.cos(a),z=5.5+.305*Math.sin(a)
   rod([xx,7.08,z],[xx,7.78,z],.022,worn)
  }
  for(const h of [7.09,7.18,7.68,7.8])ring(x,h,5.5,.303,.041,steel,'y')
  for(const h of [7.86,7.91,7.96])ring(x,h,5.5,.237,.024,oxide,'y')
  tube([[x,7.95,5.5],[x,8.1,5.56],[x,8.24,5.74],[x,8.36,5.89]],.206,coal)
  const lip=mesh(new T.TorusGeometry(.21,.027,8,36),mat(worn),boat,x,8.36,5.89)
  lip.rotation.x=-.68
  const mouth=mesh(new T.CircleGeometry(.202,32),mat(0x080a0b),boat,x,8.345,5.87)
  mouth.rotation.x=-.68
  for(const dir of [-1,1]){
   rod([x+k*.16,7.53,5.5],[x+k*.49,6.23,5.5+dir*.55],.035,steel)
   box(x+k*.49,6.24,5.5+dir*.55,.164,.08,.16,iron)
  }
  // Bridge access, rain gutter, overhanging visor and side brackets.
  box(k*2.435,6.18,3.8,.08,.083,5.22,trim)
  box(k*2.29,5.964,3.81,.39,.064,4.82,worn)
  for(let j=0;j<5;j++){
   const z=2.056+j*.872
   rod([k*2.252,5.78,z],[k*2.417,5.957,z],.026,steel)
  }
  // Segmented flotation rings, retaining straps and grab rope.
  const z=5.85
  for(let i=0;i<8;i++){
   const buoy=mesh(new T.TorusGeometry(.333,.087,10,16,Math.PI/4+.004),mat(i%2?0xb3421e:0xc86226),boat,k*2.833,4.603,z)
   buoy.rotation.order='YXZ';buoy.rotation.y=1.5708;buoy.rotation.z=i*Math.PI/4
   if(i%2===0){
    const tape=mesh(new T.TorusGeometry(.333,.093,9,6,.28),mat(trim),boat,k*2.833,4.603,z)
    tape.rotation.order='YXZ';tape.rotation.y=1.5708;tape.rotation.z=i*Math.PI/4+.22
   }
  }
  ring(k*2.833,4.603,z,.449,.014,0x978467)
  // Outboard tyres are lashed to the cap rail. Real tread, sidewall and wet rubber.
  for(const z of [-13,-10,-7,-4,1,4,7]){
   const X=k*(at(z).x+.086)
   ring(X,1.52,z,.36,.13,coal)
   ring(X+k*.108,1.52,z,.339,.034,coal)
   for(const d of [-1,1]){
    const anchor=at(z+.31*d)
    tube([[k*anchor.x,anchor.y+anchor.wall,z+.31*d],[X+k*.108,2.56,z+.25*d],[X+k*.154,1.82,z+.14*d],[X,1.78,z+.13*d]],.027,0x806649)
   }
   for(let i=0;i<24;i++){
    const a=i*tau/24
    box(X,1.52+.476*Math.cos(a),z+.476*Math.sin(a),.157,.034,.073,coal).rotation.x=a
   }
  }
  for(const z of [-17.94,-12.64,-6.58,-.83,7.68]){
   const p=at(z),x=k*(p.x-.242)
   box(x,p.y+.04,z,.34,.085,.55,steel)
   rod([x,p.y,z],[x,p.y+.42,z],.085,steel)
   rod([x,p.y+.411,z-.19],[x,p.y+.411,z+.19],.077,worn)
  }
  // Mast and signalling hardware.
  for(let i=0;i<2;i++){
   const x=k*(.88+.43*i)
   rod([x,6.23,1.84],[x,6.78,1.84],.034,iron)
   rod([x,6.78,1.84],[x,8.58+.46*i,1.84],.013,trim)
   ring(x,6.36,1.84,.067,.013,trim,'y')
  }
 }
 for(const h of [.565,.913])rod([-2.15,2.45+h,10],[2.15,2.45+h,10],.026,steel)
 for(const x of [-1.09,0,1.09])rod([x,2.45,10],[x,3.376,10],.029,steel)
 box(0,2.59,10,4.3,.28,.072,0x405765)
 box(0,2.735,10,4.32,.06,.134,worn)
 box(0,5.94,1.237,4.64,.078,.46,iron)
 box(0,6.163,1.205,4.96,.094,.086,trim)
 for(let i=-2;i<=2;i++)rod([i*.83,5.94,1.22],[i*.83,5.94,1.045],.043,worn)

 // Horizontal windlass on the rising foredeck. Twin gypsies lead into
 // recessed chain pipes, with brake wheels and flared warping ends.
 const brass=0xb29a73
 rod([0,5.26,-21.4],[0,5.26,-21.13],.039,steel)
 rod([0,5.21,-21.13],[0,5.285,-21.13],.16,iron)
 rod([0,8.13,4],[0,8.13,4.33],.04,steel)
 rod([0,8.05,4.33],[0,8.14,4.33],.16,iron)
 box(0,2.828,-19.41,2.43,.245,1.02,iron).rotation.x=.12
 box(0,3.229,-19.41,.62,.59,.74,worn)
 rod([-1.31,3.32,-19.41],[1.31,3.32,-19.41],.126,steel)
 for(const k of [-1,1]){
  const x=k*.635
  box(k*.93,3.1,-19.41,.15,.5,.64,steel)
  rod([k*.51,3.32,-19.41],[k*.76,3.32,-19.41],.257,coal)
  for(const d of [.51,.76])ring(k*d,3.32,-19.41,.316,.053,oxide)
  rod([k*1.01,3.32,-19.41],[k*1.36,3.32,-19.41],.188,worn)
  for(const d of [1.035,1.335])ring(k*d,3.32,-19.41,.208,.049,steel)
  rod([k*.33,3.45,-19.42],[k*.33,3.91,-19.24],.028,steel)
  ring(k*.33,3.91,-19.24,.148,.019,oxide,'z')
  for(let j=0;j<3;j++){
   const a=j*tau/3
   rod([k*.33,3.91,-19.24],[k*.33+.14*Math.cos(a),3.91+.14*Math.sin(a),-19.24],.011,steel)
  }
  ring(x,3.044,-20.98,.203,.046,steel,'y')
  rod([x,2.93,-20.98],[x,3.041,-20.98],.18,coal)
  for(let j=0;j<18;j++){
   const u=j/17
   const link=mesh(new T.TorusGeometry(.057,.018,5,10),mat(steel),boat,x,3.58-.54*u*u,-19.43-1.55*u)
   link.scale.y=1.48
   link.rotation.order='XYZ';link.rotation.x=1.57-.61*u;link.rotation.y=j%2*1.57
  }
  // Triangulated mast, spreader platforms, cable loops and twin fog horns.
  rod([k*.47,6.24,4.28],[0,9.68,4],.057,worn)
  rod([k*.47,6.24,4.28],[0,7.55,3.71],.037,iron)
  for(const y of [8.1,9.35]){
   rod([0,y-.64,4],[k*1.04,y,4],.035,steel)
   box(k*.932,y+.058,4,.38,.046,.41,worn)
   rod([k*.93,y+.08,4],[k*.93,y+.32,4],.087,iron)
   rod([k*.94,y+.31,4],[k*.94,y+.38,4],.098,trim)
  }
  tube([[k*.13,6.26,3.89],[k*.22,7.47,3.84],[k*.39,8.01,3.87],[k*.93,8.13,3.94]],.027,coal)
  const hornX=k*1.59
  rod([hornX,6.23,3.06],[hornX,6.74,3.06],.044,worn)
  rod([hornX,6.72,3.26],[hornX,6.72,2.93],.083,steel)
  const bell=mesh(new T.CylinderGeometry(.157,.057,.39,16,1,true),mat(brass),boat,hornX,6.72,2.756)
  bell.rotation.x=-Math.PI/2
  ring(hornX,6.72,2.56,.156,.015,trim,'z')
  rod([hornX,6.72,2.63],[hornX,6.72,2.61],.135,coal)
 }
 // Foremast stays and narrow masthead service platform.
 box(0,9.39,4.11,1.19,.058,.74,worn)
 for(const k of [-1,1]){
  rod([k*.55,9.395,4.39],[k*.55,9.88,4.39],.022,trim)
  rod([k*.55,9.88,4.39],[k*.55,9.88,3.84],.019,trim)
  rod([k*.55,9.88,3.84],[k*.55,9.395,3.84],.022,trim)
  rod([k*.55,9.88,3.84],[0,9.88,3.84],.019,trim)
 }
}
