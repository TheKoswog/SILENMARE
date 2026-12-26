import * as T from 'three'

// Smoke stays where it was emitted as the ship turns. Both funnels sample
// their own position on the rolling hull and share the snow's wind.
export function funnels(scene,boat,U){
 const geom=new T.InstancedBufferGeometry(),plane=new T.PlaneGeometry(1,1)
 geom.index=plane.index;geom.setAttribute('position',plane.attributes.position)
 const count=560,birth=new T.InstancedBufferAttribute(new Float32Array(count*4),4)
 const state=new T.InstancedBufferAttribute(new Float32Array(count*4),4)
 const jet=new T.InstancedBufferAttribute(new Float32Array(count*3),3)
 geom.setAttribute('origin',birth);geom.setAttribute('motion',state)
 geom.setAttribute('jet',jet)
 geom.instanceCount=count
 for(let i=0;i<count;i++)birth.setW(i,-100)
 const mat=new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,
 vertexShader:`
 uniform float t,storm,rain;
 uniform vec2 drift;
 attribute vec3 jet;
 attribute vec4 origin,motion;
 varying vec2 st;
 varying float age,spin,opacity,soot,lit;
 void main(){
  age=max(0.,t-origin.w);
  if(age>6.35){gl_Position=vec4(2.,2.,2.,1.);return;}
  float f=motion.w;
  spin=f*31.+age*(.29+f*.34);
  float throttle=motion.z;
  float expansion=1.-exp(-age*.67);
  vec2 wind=drift-motion.xy;
  // Jet momentum decays before the plume is carried off by the crosswind.
  vec3 center=origin.xyz+jet*(1.-exp(-age*4.3));
  center.xz+=wind*(.24+(1.88+.69*storm)*expansion);
  center.y+=(.78+.48*throttle)*log(1.+age*2.17)+(.19+.15*throttle)*age;
  center.xz+=vec2(sin(age*1.56+f*35.),cos(age*1.23+f*37.))*(.026+age*.106);
  center.y+=sin(age*1.81+f*19.)*.19*expansion;
  float radius=.236+age*(.49+.47*f+.11*storm)+(.49+.46*throttle)*expansion;
  center.x+=age*.28*sin(age*2.1-t*.79+f*.9);
  center.y+=age*.19*sin(age*2.64+t*.56+f*.8);
  st=position.xy*2.;
  vec4 v=viewMatrix*vec4(center,1.);
  v.xy+=st*radius;
  soot=smoothstep(.13,1.28,throttle);
  lit=max(0.,.66+.34*sin(1.4*origin.w+f*.79));
  opacity=(.054+.275*throttle)*(1.-smoothstep(.57,6.35,age))*exp(-age*(.29+.1*rain))/(1.+age*.58);
  gl_Position=projectionMatrix*v;
 }`,
 fragmentShader:`
 uniform sampler2D tex;
 uniform vec3 lightMix;
 uniform float flash,rain,clearSky;
 varying vec2 st;
 varying float age,spin,opacity,soot,lit;
 float n(vec2 p){return texture2D(tex,p/256.).g;}
 void main(){
  vec2 q=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*st;
  vec2 a=q*2.83+spin*.41+vec2(.14,-.31)*age;
  a+=.79*(texture2D(tex,(a*1.6+age*.48)/256.).gb-.5);
  float f=.5*n(a)+.28*n(a*2.03)+.15*n(a*4.14)+.07*n(a*8.4);
  float density=1.-smoothstep(.04,.97,length(q)+(.5-f)*1.21);
  float vapor=smoothstep(.0,1.92,age)*(.72+.28*(1.-clearSky));
  float rim=(1.-density)*(.38+.62*lit);
  vec3 day=mix(vec3(.24,.249,.252),vec3(.067,.066,.065),soot);
  day+=vec3(.39,.414,.43)*vapor*(.33+.49*f+.61*rim);
  vec3 night=vec3(.084,.093,.103)*(1.-.65*soot)+vec3(.19,.221,.248)*(vapor*(.34+rim)+.33*rim);
  night+=vec3(.09,.114,.143)*exp(-1.86*age)*(1.-soot*.89);
  vec3 col=day*(lightMix.x+.73*lightMix.y)+night*lightMix.z;
  gl_FragColor=vec4(col+flash*.4,opacity*density*(.53+f));
 }`})
 const plume=new T.Mesh(geom,mat)
 plume.frustumCulled=false;plume.renderOrder=3;scene.add(plume)
 const tips=[-1,1].map(k=>new T.Vector3(k*1.29,9.882,6.056)),pos=new T.Vector3()
 const current=tips.map(p=>p.clone()),prior=tips.map(p=>p.clone()),kick=new T.Vector3(),aft=new T.Vector3()
 let head=0,last=-1,prev=0
 return (t,v,emission=[.25+v/11,.25+v/11])=>{
  if(t===last)return
  let step=last<0?0:t-last
  boat.updateWorldMatrix(true,false)
  aft.setFromMatrixColumn(boat.matrixWorld,2)
  const reset=last<0||step>.45
  for(let i=0;i<2;i++){
   current[i].copy(tips[i]).applyMatrix4(boat.matrixWorld)
   if(reset)prior[i].copy(current[i])
  }
  if(reset)prev=t-.025
  const start=head
  while(prev+.025<=t+.0001){
   prev+=.025
   const k=Math.min(1,Math.max(0,1-(t-prev)/Math.max(.001,step)))
   for(let j=0;j<2;j++){
    if(emission[j]<.046)continue
    pos.lerpVectors(prior[j],current[j],k)
    const f=(head*.75487766)%1
    birth.setXYZW(head,pos.x,pos.y,pos.z,prev)
    const lag=t-prev,load=emission[j]
    state.setXYZW(head,U.drift.value.x-lag*U.windRate.value.x,U.drift.value.y-lag*U.windRate.value.y,load,f)
    kick.set(.068*(f-.5),.63,.78).transformDirection(boat.matrixWorld)
    kick.multiplyScalar(.54+.29*load).addScaledVector(aft,-.088*v)
    jet.setXYZ(head,kick.x,kick.y,kick.z)
    head=(head+1)%count
   }
  }
  if(start!==head)birth.needsUpdate=state.needsUpdate=jet.needsUpdate=true
  for(let j=0;j<2;j++)prior[j].copy(current[j])
  last=t
 }
}

