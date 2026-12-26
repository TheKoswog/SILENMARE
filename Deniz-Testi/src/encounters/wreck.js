import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Emergency work lamps. The water shader uses the same world-space emitters.
const lamps=[[-17,9.63,4.69],[-17,9.63,-4.69],[22.5,9.3,2.1],[22.5,9.3,-2.1]]
const spot=new T.Vector3()
export function reflectWreck(ship,lights){
 ship.updateMatrixWorld()
 lamps.forEach((coords,i)=>{
  spot.fromArray(coords).applyMatrix4(ship.children[i>>1].matrixWorld)
  lights[i].set(spot.x,spot.y,spot.z,T.MathUtils.smoothstep(spot.y,-.1,1.2))
 })
}

function salvageSteel(steel,lightMix){
 const mat=steel.clone()
 mat.defines={SHIPWRECK:1}
 mat.roughness=.34
 mat.metalness=.47
 mat.onBeforeCompile=shader=>{
  steel.onBeforeCompile(shader)
  shader.uniforms.wreckLight=lightMix
  shader.vertexShader='varying float waterHeight;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   waterHeight=(modelMatrix*vec4(position,1.)).y;`)
  shader.fragmentShader='uniform vec3 wreckLight; varying float waterHeight;\n'+shader.fragmentShader
   .replace('#include <roughnessmap_fragment>',`
    vec3 q=cargoPoint;
    float wet=1.-smoothstep(.15,2.4,waterHeight);
    float streak=texture2D(map,vec2(.48+.46*sin(q.x*1.07+q.z),.6+.18*sin(q.y*.53))).r;
    float salt=(1.-smoothstep(.21,.79,streak))*smoothstep(.08,.44,grime+.18*wet);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.118,.036,.013),salt*.43);
    diffuseColor.rgb*=mix(1.,.62,wet);
    // Rolled plating and a bleached boot stripe on the exposed shell.
    if(q.y<2.84&&abs(q.z)>3.8){
     vec2 seam=abs(fract(vec2((q.x+step(1.42,q.y)*1.9)/3.8,q.y/1.42))-.5);
     diffuseColor.rgb*=1.-.42*smoothstep(.482,.5,max(seam.x,seam.y));
     diffuseColor.rgb+=vec3(.056,.042,.029)*(1.-smoothstep(.04,.09,abs(q.y-.62)));
    }
    #include <roughnessmap_fragment>`)
   .replace('#include <opaque_fragment>',`
    float night=.28+.6*wreckLight.y+.87*wreckLight.z;
    vec3 glow=q.x<0.?vec3(1.,.53,.21):vec3(.72,.86,1.);
    vec3 toLight=(q.x<0.?vec3(-17.,9.63,4.69):vec3(22.5,9.3,2.1))-vec3(q.xy,abs(q.z));
    float pool=max(0.,toLight.y+.4)/(1.+dot(toLight,toLight));
    float bulb=max(0.,vMapUv.x-1.);
    if(bulb>0.)outgoingLight*=.25;
    outgoingLight+=night*smoothstep(-.12,.26,waterHeight)*glow*(bulb+pool*diffuseColor.rgb*2.37);
    #include <opaque_fragment>`)
 }
 return mat
}

// Local X runs from the stern to the bow. The two meshes pivot at the fracture.
export function brokenFreighter(steel,lightMix){
 const ship=new T.Group()
 const skin=salvageSteel(steel,lightMix)
 ship.name='wreck'
 const black=0x19242a,blue=0x334e59,rust=0xa3482c,ivory=0xe5e0ce,iron=0x58564d,gold=0xd49946
 for(const sign of [-1,1]){
  const stern=sign<0,parts=[]
  const taper=u=>stern?1-.24*Math.max(0,(u-26)/4)**2:1-.98*Math.max(0,(u-21)/9)**1.5
  function part(geo,tint,x,y,z,angle=0,emission=0){
   geo.rotateZ(sign*angle).translate(sign*x,y,z)
   const {position,uv}=geo.attributes,col=new T.Color(tint),colors=[]
   for(let i=0;i<position.count;i++){
    colors.push(col.r,col.g,col.b)
    uv.setXY(i,emission?1+emission:.12+.78*uv.getX(i),.36+.58*uv.getY(i))
   }
   geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
   parts.push(geo.toNonIndexed())
  }
  const box=(x,y,z,l,h,w,tint,angle,emission)=>part(new T.BoxGeometry(l,h,w),tint,x,y,z,angle,emission)
  const stack=(x,y,z,r,h,tint)=>part(new T.CylinderGeometry(r,r*1.05,h,16),tint,x,y,z)
  function spar(x,y,z,u,v,w,r,tint){
   const axis=new T.Vector3(sign*(u-x),v-y,w-z)
   const tube=new T.CylinderGeometry(r,r,axis.length(),6)
   tube.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize()))
   part(tube,tint,(x+u)/2,(y+v)/2,(z+w)/2)
  }
  // Continuous bands share the same jagged end profile and flared waterline.
  for(const [bottom,top,color] of [[-4,.15,rust],[.15,2.84,blue],[2.84,3,ivory],[3,3.25,iron]]){
   const geo=new T.BoxGeometry(28,top-bottom,10.6,28,1,12)
   const pos=geo.attributes.position
   for(let i=0;i<pos.count;i++){
    const u=16+sign*pos.getX(i),z=pos.getZ(i),y=pos.getY(i)+(bottom+top)/2
    const tear=u===2?.82*Math.sin(z*13+sign*2)+.28*Math.sin(y*4):0
    pos.setXYZ(i,sign*(u+tear),y,z*taper(u)*(1+.045*Math.min(y,0)))
   }
   geo.computeVertexNormals()
   part(geo,color,0,0,0)
  }
  for(let i=0;i<13;i++){
   const z=(i-6)*.82
   box(2.35,3.27,z,2.6+.85*Math.sin(i*19),.18,.34,i%2?rust:iron,.67*Math.sin(i*3.7))
   box(1.97,1.83,z,.26,3,.17,black)
  }
  for(const side of [-1,1]){
   // Sheared longitudinal girders, draped wire and a torn rail.
   spar(4,3.96,side*5.12,1.48,3.48,side*5.8,.063,iron)
   spar(1.48,3.48,side*5.8,.81,2.08,side*5.47,.052,rust)
   for(let j=0;j<9;j++){
    const a=j/9,b=(j+1)/9
    spar(5-4*a,4-a-1.8*Math.sin(a*Math.PI),side*(5.2+a*.61),
     5-4*b,4-b-1.8*Math.sin(b*Math.PI),side*(5.2+b*.61),.037,black)
   }
   // White draught marks at the ends of the parallel midbody.
   for(let j=0;j<10;j++)box(stern?24:20,.58+j*.177,side*5.314,j%2?.21:.41,.049,.039,ivory)
   for(const j of [7,15,19]){
    const u=j+sign*.14
    spar(u,4.15,side*5.13,u-.8,2.04,side*5.49,.047,iron)
    part(new T.TorusGeometry(.49,.14,7,18),black,u-.8,1.67,side*5.48)
   }
   for(let i=0;i<6;i++){
    const u=2.8+i*.19,angle=.27*Math.cos(i+sign)
    box(u,2.31,side*5.32,.25,1.9+i*.19,.068,i%2?blue:iron,angle)
   }
   for(let i=0;i<5;i++)box(6.5+3.6*i,1.9,side*5.31,.046,1.85,.052,iron)
   for(let u=4;u<=28;u+=2){
    const z=side*taper(u)*5.12
    box(u,3.73,z,.063,1,.063,ivory)
    if(u<28){
     const dz=side*(taper(u+2)-taper(u))*5.12
     for(const y of [3.78,4.2]){
      const rail=new T.BoxGeometry(Math.hypot(2,dz),.05,.05)
      rail.rotateY(-sign*Math.atan2(dz,2))
      part(rail,ivory,u+1,y,z+dz/2)
     }
    }
    if(u<=20)box(u,2.48,side*5.31,.73,.21,.055,black)
   }
  }
  const paint=[0x944934,0x305b5c,0x384f63,0x977248,0xb3b3a2,0x743934]
  for(let bay=0;bay<(stern?2:3);bay++)for(let lane=0;lane<3;lane++){
   const x=6.6+bay*6.32,z=(lane-1)*2.53
   const layers=1+Number((bay+lane+sign+3)%3===1&&bay!==0)
   if(bay===0&&lane===(stern?2:0))continue
   for(let k=0;k<layers;k++){
    const y=4.56+2.54*k,tint=paint[(bay*5+lane*2+k+sign+2)%paint.length]
    const start=parts.length
    box(x,y,z,6,2.48,2.36,tint)
    for(const side of [-1,1]){
     box(x+side*2.99,y,z,.07,2.51,2.43,tint)
     for(const h of [-1.21,1.21])box(x,y+h,z+side*1.19,6.08,.11,.1,iron)
     box(x+side*2.94,y,z+side*1.19,.14,2.51,.14,iron)
     box(x+side*3.06,y+.72,z+.54,.024,.29,.51,ivory)
     box(x-1.84,y+.89,z+side*1.25,1.25,.17,.03,ivory)
     for(const offset of [-.86,-.3,.3,.86])box(x+side*3.04,y,z+offset,.04,2.34,.046,ivory)
    }
    for(let j=-10;j<=10;j++){
     const u=x+j*.27
     if(k===layers-1)box(u,y+1.24,z,.12,.072,2.34,tint)
     if(lane!==1||k)box(u,y,z+Math.sign(z||1)*1.19,.12,2.37,.085,tint)
    }
    if(!bay&&lane===1){
     for(const g of parts.slice(start))g.translate(-sign*x,-y,0).rotateZ(.26*sign).rotateY(.31*sign).translate(sign*(x-1.54),y-.18,stern?1:-1)
    }
   }
  }
  if(stern){
   box(21,5.36,0,6.7,4.2,7.8,ivory)
   box(20,7.49,0,6.2,.21,10,blue)
   box(20,8.66,0,5.7,2.23,8.84,ivory)
   box(20,9.83,0,6.25,.22,9.4,iron)
   box(20,9.68,0,6.17,.15,9.29,rust)
   box(21.6,10.35,0,2.3,.91,2.8,ivory)
   box(25.7,5.65,0,4.9,4.9,5.3,blue)
   for(const side of [-1,1]){
    for(let j=-4;j<=4;j++)box(20+side*2.86,8.99,j*.92,.08,.84,.79,black,0,j===1||j===-3?.34:.018)
    for(let j=-2;j<=2;j++){
     box(20+j,8.99,side*4.43,.84,.86,.08,black,0,j===side?.41:.019)
     box(21+j,6.5,side*3.91,.45,.58,.08,black)
    }
    part(new T.SphereGeometry(1,14,8).scale(2.42,.64,.68),0xac4b1a,21,5.14,side*4.48)
    part(new T.SphereGeometry(1,14,6).scale(2.47,.116,.728),black,21,5.17,side*4.48)
    box(21,5.72,side*4.48,2.42,.59,.94,0xc45625)
    for(let j=-2;j<=2;j++)box(21+.42*j,5.83,side*4.96,.32,.21,.053,black)
    for(const u of [19.7,22.3]){
     spar(u,4.54,side*5.02,u,7.5,side*4.86,.073,iron)
     spar(u,7.5,side*4.86,u,6.1,side*4.03,.071,ivory)
     box(u,5.12,side*5.13,.119,.7,.082,ivory)
    }
    for(const u of [23.55,24.12])box(u,6.07,side*3.18,.062,5.54,.066,iron)
    for(let j=0;j<17;j++)box(23.84,3.55+j*.31,side*3.18,.57,.057,.063,ivory)
    box(25.8,7.92,side*2.76,4.43,.18,.51,ivory)
    box(25.8,8.92,side*2.87,4.43,.065,.07,iron)
    for(let j=0;j<5;j++)box(23.73+j,8.45,side*2.87,.061,.96,.06,iron)
    for(let j=0;j<8;j++)box(25.6,6.1+j*.18,side*2.67,3.2,.1,.09,black)
    stack(25.66,9.48,side*1.1,.83,3.3,iron)
    stack(25.66,10.54,side*1.1,.87,.57,rust)
    stack(25.66,11.04,side*1.1,.91,.52,black)
    for(let j=0;j<6;j++){
     const u=17.35+j*1.05
     box(u,10.3,side*4.5,.051,.83,.051,ivory)
     box(u,7.98,side*4.85,.051,.93,.051,ivory)
    }
    box(20,10.71,side*4.5,5.4,.048,.048,ivory)
    box(20,8.42,side*4.85,5.4,.048,.048,ivory)
    box(17,9.63,side*4.69,.39,.23,.19,ivory,0,3.2)
    spar(20,14.08,0,22,9.93,side*4.22,.031,black)
    spar(20,13,0,17.1,9.95,side*4.19,.027,black)
    stack(21,10.74,side*2.71,.47,1.6,ivory)
    stack(21,11.6,side*2.71,.55,.19,iron)
    stack(18.5,11.49,side*3.39,.05,3.16,black)
    for(let j=0;j<4;j++)stack(27+j*.53,3.62,side*3.37,.14,.76,black)
   }
   box(20,12,0,.2,5.6,.2,ivory)
   box(20,13,0,.18,.14,4.8,ivory)
   box(19,10.7,0,.27,1.6,.27,iron)
   box(19,11.52,0,.42,.34,3,ivory)
   box(20,14.83,0,.18,.21,.2,ivory,0,2.9)
  }else{
   box(24,4.1,0,5.1,1.7,5.7,blue)
   for(const z of [-1.1,1.1])box(25,5.35,z,1.4,.88,1.38,black)
   // Damaged derrick and suspended rigging.
   box(23,7.1,0,.64,6.3,.65,gold,.13)
   box(17.2,10,0,10.9,.55,.6,gold,-.16)
   box(22.42,10.7,0,.25,4,.25,iron)
   box(17.2,11.72,0,10.64,.055,.055,black,.155)
   box(12,9.7,0,.07,2.4,.07,black)
   stack(23,5.65,0,1.05,1.95,iron)
   for(const side of [-1,1]){
    box(22.5,9.3,side*2.1,.33,.27,.41,ivory,0,3.5)
    spar(22.5,9.4,0,22.5,9.4,side*2.18,.064,iron)
    spar(22.42,12.68,0,26,4.16,side*2.92,.034,black)
    spar(22.42,12.66,0,11.99,10.88,side*.27,.028,black)
    spar(12,10.8,side*.3,22.48,9.8,side*.3,.084,iron)
    for(let j=0;j<9;j++)spar(12+j*1.16,10.8-j*.1,side*.3,13+j*1.16,10.52-j*.18,side*.3,.049,gold)
    stack(26.4,3.65,side*2.27,.32,.82,black)
   }
   for(let j=0;j<9;j++)box(23.45,5.6+j*.46,.04,.13,.055,.65,iron)
  }
  const half=new T.Mesh(mergeGeometries(parts),skin)
  half.name=stern?'Kıç':'Pruva'
  ship.add(half)
 }
 return ship
}

export function driftHalves(ship,time,sink){
 for(const [i,half] of ship.children.entries()){
  const sign=2*i-1
  half.position.set(sign*(1.35+sink*2),-3.1+i*.28+.14*Math.sin(time*.89+i*2)-22*sink**2,sign*.58)
  half.rotation.set(sign*(.18+.035*Math.sin(time*.72+i)+sink*.55),
   sign*(.091+.014*Math.cos(time*.31+i)+sink*.15),sign*(.12+.018*Math.sin(time*.61+i)+sink*.32),'YXZ')
 }
}
