import * as T from 'three'
import {portWidth} from '../deck/deck-layout.js'
import {sprayLight} from './impacts.js'
import {waterJets} from './bow.js'

// Integrate discharge per port. Each packet inherits the velocity of
// that part of the pitching hull only at the instant of detachment.
export function scuppers(boat,U,flow){
 const wash=boardingWater(boat,U,flow)
 const jets=waterJets(boat,U,true)
 const ports=flow.channels.map(()=>({last:new T.Vector3(),volume:0}))
 const across=new T.Vector3(),aft=new T.Vector3(),outlet=new T.Vector3(),travel=new T.Vector3()
 const p=new T.Vector3(),v=new T.Vector3(),relative=new T.Vector3()
 let first=true,total=0,seed=4391
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 return dt=>{
  if(!dt)return total
  wash(dt)
  across.setFromMatrixColumn(boat.matrixWorld,0)
  aft.setFromMatrixColumn(boat.matrixWorld,2)
  total=0
  for(let i=0;i<ports.length;i++){
   const o=flow.channels[i],port=ports[i]
   outlet.set(o.x,o.y+.027,o.z).applyMatrix4(boat.matrixWorld)
   travel.subVectors(outlet,port.last).multiplyScalar(first?0:1/dt).clampLength(0,21)
   port.last.copy(outlet)
   total+=o.rate
   if(!o.rate)continue
   const fill=Math.min(1,Math.sqrt(o.rate*8))
   const rate=Math.min(138,160*fill)
   port.volume+=dt*rate
   while(port.volume>=1){
    port.volume--
    const age=port.volume/rate,phase=(U.t.value-age)*13+i*3.84
    const span=Math.min(portWidth*.48-Math.abs(o.offset),o.spread+.02)
    const width=fill*(.86+.14*Math.sin(phase*1.78))
    // A dense core breaks into rivulets and finally sparse wind-blown drops.
    const strands=1+Math.floor(width*2.5+rand())
    for(let j=0;j<strands;j++){
     const drop=rand()<.24||fill<.16
     const lane=j===0?0:j%2?-1:1
     const pulse=Math.sin(phase+lane*2.31)
     const offset=o.offset+span*(lane*.61+.22*pulse+.27*(rand()-.5))
     p.copy(outlet).addScaledVector(travel,-age).addScaledVector(aft,offset)
     const spray=drop?.66:.12
     const speed=o.push*(.86+.17*pulse)+(rand()-.5)*spray
     relative.copy(across).multiplyScalar(o.sign*Math.max(.085,speed))
     relative.addScaledVector(aft,o.aft*.41+lane*.08+(rand()-.5)*spray)
     relative.y-=.17+.36*rand()
     v.copy(travel).add(relative)
     const r=drop?.008+.013*rand():(.014+.044*width)*(j?.62:1)
     jets.emit(p,v,relative,age,r,drop?r*1.8:r*(1.24+.58*rand()),.72+.36*rand(),drop?1:.16+rand()*.54)
    }
   }
  }
  first=false
  jets.update()
  total=Math.min(1,total*4)
  return total
 }
}

// Only actual overtopping gets a crest. Low inlets are part of the
// simulated surface and never project a second curtain across the deck.
function boardingWater(boat,U,{sides,depth}){
 const g=new T.BufferGeometry(),indices=[],segments=13
 const positions=new T.BufferAttribute(new Float32Array(sides.length*segments*3),3)
 const wash=new T.BufferAttribute(new Float32Array(sides.length*segments*2),2)
 g.setAttribute('position',positions);g.setAttribute('wash',wash)
 const last=[-1,-1]
 for(let i=0;i<sides.length;i++){
  const edge=sides[i],k=edge.sign<0?0:1,prev=last[k]
  if(prev>=0&&edge.p.z-sides[prev].p.z<.14){
   for(let j=1;j<segments;j++){
    const a=prev*segments+j,b=i*segments+j
    indices.push(a-1,a,b-1,b-1,a,b)
   }
  }
  last[k]=i
 }
 g.setIndex(indices)
 const mat=new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
 vertexShader:`
  attribute vec2 wash;
  uniform vec3 lightMix;
  uniform float flash,t;
  ${sprayLight}
  varying vec3 stream;
  void main(){
   float f=wash.x;
   float strength=abs(wash.y);
   stream=vec3(wash.y>0.?f:-f,deckPass?0.:strength,position.z);
   vec3 world=(modelMatrix*vec4(position,1.)).xyz;
   // Bridge from the actual moving ocean, over the cap, to the local pool.
   float outside=-f;
   if(outside>0.){
    float sea=surfaceHeight(world.xz);
    world.y=mix(world.y,sea-.05,smoothstep(.03,1.,outside));
   }
   world.y+=strength*(1.-f*f)*(.043*sin(6.8*position.z+4.1*t)+.026*sin(17.7*position.z-6.4*t));
   sprayTint=strength>.001?sprayColor(world):vec3(0.);
   gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }`,
 fragmentShader:`
  uniform sampler2D tex;
  uniform float t;
  varying vec3 stream,sprayTint;
  void main(){
   vec2 uv=vec2(stream.z,stream.x-t*2.1);
   vec2 swell=texture2D(tex,uv*vec2(2.7,1.8)/256.).rg-.5;
   vec2 fold=uv+swell*.34;
   float air=texture2D(tex,fold*vec2(9.,5.6)/256.).r*.58+
             texture2D(tex,fold*vec2(26.,13.)/256.).r*.42;
   float foam=smoothstep(.38,.81,air+.16*stream.y+.18*swell.y);
   float alpha=stream.y*(1.-smoothstep(.4,1.,abs(stream.x)+swell.x*.15))*(.63+.34*foam);
   gl_FragColor=vec4(mix(vec3(.09,.26,.31),vec3(.77,.9,.93),foam)*sprayTint,alpha);
  }`})
 const surface=new T.Mesh(g,mat)
 surface.frustumCulled=false;surface.renderOrder=3;surface.visible=false;boat.add(surface)
 const memory=new Float32Array(sides.length)
 return dt=>{
  const decay=Math.exp(-dt*17)
  let visible=false
  for(let i=0;i<sides.length;i++){
   const {p,over,spill,sign,head,l}=sides[i]
   // Flow direction affects the moving foam, never the vertex order.
   const flow=memory[i]=memory[i]*decay+(1-decay)*T.MathUtils.clamp((over-spill)*.43,-1,1)
   const level=Math.abs(flow),inward=flow>=0
   visible||=level>.012
   const lip=p.wall+.038+Math.min(.27,Math.max(0,(inward?head:depth[l])-p.wall)*.44)
   const reach=Math.min(.78*p.x,.26+.74*level)
   const end=Math.min(lip,depth[l]*.72)
   for(let j=0;j<segments;j++){
    const s=2*j/(segments-1)-1,v=i*segments+j
    const out=-s
    const h=lip+(out<0?end-lip:0)*s*s
    positions.setXYZ(v,sign*(p.x+out*(out<0?reach:.74)),p.y+h,p.z)
    wash.setXY(v,s,flow)
   }
  }
  surface.visible=visible
  if(visible)positions.needsUpdate=wash.needsUpdate=true
 }
}
