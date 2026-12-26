import * as T from 'three'

// Fit the immersed portion of the hull to the moving water plane. Local z
// increases aft, so a positive pitch lifts the bow. Weight by waterplane area.
const stations=[[-20.5,1.75],[-15,2.43],[-10,2.69],[-5,2.72],[0,2.71],[5,2.61],[8.8,2.21]]
export function seaResponse(){
 const state={level:0,list:0,trim:0,port:0,starboard:0,entry:0,sway:0,rate:0}
 const clamp=T.MathUtils.clamp
 let lastBow,entrySpeed=0
 state.measure=(sample,dt,heave,pitch,speed)=>{
  let sum=0,weight=0,zMean=0,moment=0,inertia=0,roll=0,beam=0
  for(const [z,b] of stations){
   const port=sample(-b,z),starboard=sample(b,z),center=sample(0,z)
   const w=b*(z===8.8||z===-20.5?.5:1),h=(port+2*center+starboard)*.25
   sum+=w*h;weight+=w;zMean+=w*z;moment+=w*z*h;inertia+=w*z*z
   roll+=w*b*(starboard-port);beam+=2*w*b*b
   if(z===-20.5){state.port=port;state.starboard=starboard}
  }
  state.trim=Math.atan((zMean*sum/weight-moment)/(inertia-zMean*zMean/weight))
  state.level=(sum+zMean*state.trim)/weight
  state.list=Math.atan(roll/beam)
  const bow=(state.port+state.starboard)*.5-heave-.21-20.5*pitch
  if(dt>0){
   const rate=lastBow===undefined?0:(bow-lastBow)/dt
   entrySpeed+=(clamp(rate,-8,8)-entrySpeed)*(1-Math.exp(-dt*9))
   const loading=T.MathUtils.smoothstep(bow,-.95,.83)*T.MathUtils.smoothstep(entrySpeed,.6,4.7)
   state.entry=Math.max(loading*T.MathUtils.smoothstep(speed,1,12),state.entry*Math.exp(-dt*5.6))
   lastBow=bow
  }
 }
 // Integrate a bounded, reversible displacement. Only the change goes into
 // navigation, so a sustained slope cannot create permanent sideways thrust.
 state.travel=(dt,speed,moored)=>{
  if(!dt)return 0
  if(moored){state.sway=state.rate=0;return 0}
  const old=state.sway
  const target=-.72*Math.tanh(6.7*state.list)*T.MathUtils.smoothstep(Math.abs(speed),.6,8)
  const n=Math.ceil(dt*60)
  for(let i=0;i<n;i++){
   state.rate+=((target-state.sway)*8.8-3.35*state.rate)*dt/n
   state.sway+=state.rate*dt/n
  }
  return state.sway-old
 }
 return state
}

// Each column stores the waterline half-beam and contact strength, laid
// out along the ship's horizontal axis. Use the same loft as the steel shell.
export function waterline(U,shell,rings,extend,spectrum,collisions){
 const sections=rings.map(r=>shell(...r).slice(0,55).map(p=>{p.z=extend(p.z);return p}))
 // Outward normal projected onto the fore-and-aft axis. A knot of
 // forward motion pushes more water at the stem than amidships.
 const sheer=sections.at(-1)
 const entry=sheer.map((p,i)=>{
  const a=sheer[Math.max(0,i-1)],b=sheer[Math.min(i+1,sheer.length-1)]
  return Math.max(0,b.x-a.x)/Math.hypot(b.x-a.x,b.z-a.z)
 })
 const n=256,bytes=new Uint8Array(4*n)
 const map=new T.DataTexture(bytes,n,1)
 map.minFilter=map.magFilter=T.LinearFilter
 U.contactLine.value=map
 const point=new T.Vector3(),lower=new T.Vector3(),upper=new T.Vector3()
 const a=new T.Vector3(),b=new T.Vector3(),basis=new T.Matrix4(),tilt=new T.Euler(0,0,0,'YXZ')
 return (x,z,yaw,roll,pitch,heave,dt,speed=0)=>{
  collisions.begin()
  basis.makeRotationFromEuler(tilt.set(pitch,0,roll))
  const c=Math.cos(yaw),s=Math.sin(yaw)
  bytes.fill(0)
  for(let ch=0;ch<2;ch++){
   const side=ch?1:-1
   let prevZ=-25,prevX=0,prevLoad=0,j=0
   const transform=(v,target)=>target.set(side*v.x,v.y,v.z).applyMatrix4(basis)
   for(let i=0;i<sections[0].length;i++){
    transform(sections[0][i],lower)
    transform(sections.at(-1)[i],upper)
    transform(sections[2][i],point)
    const water=spectrum.height(x+c*point.x+s*point.z,z+c*point.z-s*point.x)-heave
    a.copy(lower)
    for(let k=1;k<sections.length;k++){
     transform(sections[k][i],b)
     if(water<=b.y||k===sections.length-1)break
     a.copy(b)
    }
    point.lerpVectors(a,b,T.MathUtils.clamp((water-a.y)/Math.max(.001,b.y-a.y),0,1))
    const width=Math.max(0,side*point.x)
    const load=T.MathUtils.smoothstep(water-lower.y,.05,1.55)*
     T.MathUtils.smoothstep(upper.y-water,-.15,.78)
    if(i<54){
     const contact=load*T.MathUtils.smoothstep(width,.01,.46)
     const advance=entry[i]*Math.max(0,speed)
     collisions.sample(ch*55+i,ch,point.z,dt,water-upper.y+sheer[i].y,contact,
      x+c*point.x+s*point.z,water+heave,z+c*point.z-s*point.x,side*c,-side*s,advance,speed)
    }
    while(j<n){
     const at=-25+j*36/(n-1)
     if(at>point.z)break
     const f=T.MathUtils.clamp((at-prevZ)/Math.max(.001,point.z-prevZ),0,1)
     bytes[j*4+ch]=Math.round(51*T.MathUtils.lerp(prevX,width,f))
     bytes[j*4+2+ch]=Math.round(255*T.MathUtils.lerp(prevLoad,load,f))
     if(i===0)bytes[j*4+ch]=bytes[j*4+2+ch]=0
     j++
    }
    prevX=width;prevZ=point.z;prevLoad=load
   }
  }
  for(let i=0;i<9;i++){
   point.set((i-4)*.46,0,9.89).applyMatrix4(basis)
   const X=x+c*point.x+s*point.z,Z=z+c*point.z-s*point.x
   const h=spectrum.height(X,Z),immersion=h-point.y-heave
   collisions.sample(110+i,2,point.x,dt,immersion,1-T.MathUtils.smoothstep(immersion,2.25,2.91),X,h,Z,s,c,0,speed)
  }
  collisions.end()
  map.needsUpdate=true
 }
}
export const contactShader=`
uniform sampler2D contactLine;
vec2 contactAt(float z,float side){
 vec4 line=texture2D(contactLine,vec2(((z+25.)*(255./36.)+.5)/256.,.5));
 return mix(line.rb,line.ga,step(0.,side))*vec2(5.,1.);
}`
