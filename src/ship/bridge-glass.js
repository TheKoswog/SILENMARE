import * as T from 'three'

const {PI,sin,cos,asin}=Math
const rake=-.198,span=.233,length=.556,top=.469
// All five pantographs and the wet film use the same measured blade path.
// Each texel stores the last pass at that abscissa. Parked blades leave no
// permanently dry sector. The side sashes interlock with their own motors.
export function windshieldDrive(boat,U,power,model){
 const opened={value:new T.Vector2()},target=[0,0],slide=[0,0]
 const width=192,strip=new Uint8Array(5*width),wetAge=new Float32Array(strip.length).fill(8)
 strip.fill(255)
 const film={value:new T.DataTexture(strip,width,5,T.RedFormat)}
 film.value.magFilter=film.value.minFilter=T.LinearFilter
 film.value.needsUpdate=true
 const mount=new T.Object3D(),joint=new T.Object3D()
 const drive={mode:0,opened,target,slide,film,phase:0,speed:0,reversal:0,limit:0}
 let base,arms,blades,idle=0
 const panePhase=[0,0,0,0,0]
 // A small linkage offset, zero at park, keeps all five motors on one relay.
 const offset=[-.27,0,.22,-.14,.32]
 function instances(m,n){
  m.removeFromParent()
  const g=new T.InstancedMesh(m.geometry,m.material,n)
  g.name='Mariner / '+m.name;g.frustumCulled=false
  g.instanceMatrix.setUsage(T.DynamicDrawUsage)
  boat.add(g)
  return g
 }
 function part(g,index,x,y,z,angle=0){
  joint.position.set(x,y,z);joint.rotation.z=angle
  joint.updateMatrix();g.setMatrixAt(index,joint.matrix.premultiply(mount.matrix))
 }
 mount.rotation.x=rake
 function pose(){
  if(!arms)return
  for(let i=0;i<5;i++){
   const x=-span*cos(panePhase[i]),angle=asin(x/length),y=top-length*cos(angle)
   mount.position.set((i-2)*.65,6.5765,1.342);mount.updateMatrix()
   part(base,i,0,top,-.067)
   for(let j=0;j<2;j++)part(arms,2*i+j,(j-.5)*.038,top,-.056,angle)
   part(blades,i,x,y,-.018)
  }
  arms.instanceMatrix.needsUpdate=blades.instanceMatrix.needsUpdate=base.instanceMatrix.needsUpdate=true
 }
 drive.ready=model.then(({parts})=>{
  base=instances(parts.Drive,5);arms=instances(parts.Link,10);blades=instances(parts.Blade,5)
  pose()
 })
 function wipeGlass(dt){
  if(!dt)return
  const rain=U.rain.value,volts=power.value
  const automatic=drive.mode===0,requested=drive.mode===1||(automatic&&rain>.085)
  const old=drive.phase
  idle=Math.max(0,idle-dt)
  const advancing=old>0||requested&&idle<=0&&volts>.97
  // Link speed eases smoothly at the two crank dead centres.
  const rate=volts<=0?0:volts<.97?5.4:automatic?2.82+rain*1.99:4.13
  let phase=old+(advancing?rate*dt:0)
  const park=phase>=2*PI
  if(park){
   idle=automatic?.24+Math.max(0,.73-rain)*3.6:0
   phase=0
  }
  drive.phase=phase
  if(park||old<PI&&phase>=PI)drive.reversal++
  drive.speed=advancing?Math.abs(sin(phase))*rate/4.81:0
  const moving=old!==phase
  let dirty=false
  for(let i=0;i<5;i++){
   const k=i===0?0:i===2?1:-1
   const prev=panePhase[i],next=phase+offset[i]*sin(phase*.5)
   if(k<0)panePhase[i]=next
   else{
    if(panePhase[i]||(!target[k]&&!slide[k]&&old===0))panePhase[i]=next
    const now=slide[k]
    if(!panePhase[i]||volts===0)slide[k]=T.MathUtils.clamp(now+Math.sign(target[k]-now)*dt*.79,0,1)
    if(now!==slide[k]&&slide[k]===target[k])drive.limit++
    opened.value.setComponent(k,slide[k]*slide[k]*(3-2*slide[k]))
   }
   const now=panePhase[i],a=-span*cos(prev),b=-span*cos(now)
   const left=Math.min(a,b)-.007,right=(prev<PI&&now>=PI?span:Math.max(a,b))+.007
   for(let j=0;j<width;j++){
    const pos=((j+.5)/width-.5)*.65,c=i*width+j
    if(prev!==now&&pos>=left&&pos<=right)wetAge[c]=0
    else if(wetAge[c]<8)wetAge[c]=Math.min(8,wetAge[c]+dt)
    else continue
    const v=Math.round(255*wetAge[c]/8)
    if(v!==strip[c]){strip[c]=v;dirty=true}
   }
  }
  if(moving)pose()
  if(dirty)film.value.needsUpdate=true
 }
 drive.update=wipeGlass
 return drive
}

// R stores seconds since the actual rubber edge crossed a column, not
// opacity. A droplet born before that pass must never reappear behind it.
export const glassFunctions=`
uniform sampler2D wiped;
uniform vec2 opened;
float sash(float index){
 return index<.5?opened.x:(abs(index-2.)<.5?opened.y:0.);
}
float passAge(vec2 pane,float index){
 float x=(pane.x-.5)*.65;
 float centre=.469-sqrt(.556*.556-x*x);
 float edge=abs((pane.y-.5)*1.19-centre);
 float age=texture2D(wiped,vec2(pane.x,(index+.5)*.2)).r*8.;
 return mix(age,8.,smoothstep(.361,.371,edge));
}
float swept(vec2 pane,float index){
 return 1.-smoothstep(.42,2.45,passAge(pane,index));
}`

// Raked face, quarter lights and both side walls follow the Mariner glazing.
// Side windows have no wipe history. The lee pane receives less driven rain.
export function innerGlass(U,drive,room){
 const positions=[],tex=[],indices=[]
 function panel(a,b,c,d,u,v){
  const i=positions.length/3
  positions.push(...a,...b,...c,...d)
  tex.push(u,0,v,0,v,1,u,1)
  indices.push(i,i+1,i+2,i+2,i+3,i)
 }
 panel([-1.625,5.993,1.477],[1.625,5.993,1.477],[1.625,7.16,1.243],[-1.625,7.16,1.243],0,5)
 for(const side of [-1,1]){
  const k=side<0?7:15
  panel([side*1.627,5.993,1.48],[side*2.002,5.993,1.878],[side*2.089,7.16,1.715],[side*1.627,7.16,1.245],k,k+.89)
  panel([side*2.002,5.993,1.878],[side*2.002,5.993,5.77],[side*2.089,7.16,5.77],[side*2.089,7.16,1.715],k+1,k+7)
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geometry.setAttribute('uv',new T.Float32BufferAttribute(tex,2))
 geometry.setIndex(indices)
 const view={value:null},size=new T.Vector2()
 let captured=-Infinity
 const glass=new T.Mesh(geometry,new T.ShaderMaterial({
  transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,
  uniforms:{chill:{value:0},warm:{value:0},wet:U.rain,clockTime:U.t,wiped:drive.film,
   outside:view,resolution:{value:size},
   opened:drive.opened,lightMix:U.lightMix,flow:U.windRate,ship:U.ship,velocity:U.vel},
  vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 v;
  uniform float clockTime,wet,chill,warm,velocity;
  uniform vec3 lightMix,ship;
  uniform vec2 flow;
  uniform sampler2D outside;
  uniform vec2 resolution;
  ${glassFunctions}
  vec3 hash3(vec2 p){
   vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
   q+=dot(q,q.yxz+33.33);
   return fract((q.xxy+q.yzz)*q.zyx);
  }
  // Each bead has an impact, a short adhesion phase and a finite lifetime.
  // Sliding drops grow a thin tail, then detach instead of looping in place.
  vec4 beads(vec2 p,float time,float clearAge,float density,float slope,float scale){
   vec2 cell=floor(p);
   vec3 key=hash3(cell+scale*191.);
   float period=mix(1.15,3.2,key.y)*scale;
   float phase=time/period+key.x;
   float life=fract(phase);
   vec3 r=hash3(cell+floor(phase)*vec2(1.79,5.17)+41.);
   float age=life*period;
   float deposit=smoothstep(r.z,r.z+.075,density);
   if(deposit<=0.||clearAge<age+.31+.42*r.y)return vec4(0.);
   // Surface tension pins fine beads until enough water collects.
   float mobile=smoothstep(.43,.81,r.y*scale+.23*key.z);
   float mover=mobile*smoothstep(.17+.16*key.y,.89,life);
   float fall=mover*mover*(.29+.27*r.y);
   vec2 uv=fract(p)-vec2(.26+.48*r.x,.22+.36*r.y+mobile*.19);
   uv.y+=fall;
   float path=clamp(fall-uv.y,0.,fall);
   uv.x-=path*(slope+.051*sin(path*17.+r.x*23.));
   float rad=(.041+.13*r.y*r.y+.014*key.y)*(.74+.34*smoothstep(.0,.14,life));
   vec2 q=uv/rad;
   q.y*=.99-.27*mover-.07*sin(phase*6.283);
   q.x*=clamp(1.+q.y*(.11+.23*mover),.78,1.6);
   // A small adhering lobe draws into the parent bead as it starts to run.
   vec2 lobe=(q-vec2((r.x-.5)*1.45,.85-.68*mover))*(1.7+.9*key.x);
   float join=smoothstep(-.35,.35,dot(q,q)-dot(lobe,lobe))*step(.58,key.y);
   q=mix(q,lobe,join);
   float len=dot(q,q);
   float fade=deposit*smoothstep(0.,.042,age)*(1.-smoothstep(.73,1.,life));
   float tip=(1.-smoothstep(.65,1.08,len))*fade;
   float trail=smoothstep(.0,.12,uv.y)*(1.-smoothstep(fall,fall+.045,uv.y));
   float tail=(1.-smoothstep(.025,.26,abs(uv.x/rad)))*trail*mover*fade;
   tail*=.23+.45*smoothstep(.6,1.,sin(path*87.+r.x*9.));
   float arc=pow(clamp(-q.y*.99+.13*q.x,0.,1.),3.);
   vec2 spot=q-vec2(-.27,.49);
   float glint=1.-smoothstep(.0,.095,dot(spot,spot));
   return vec4(q*tip*scale,tip*(.44*arc+.84*glint)+.2*tail,tip+tail);
  }
  // Long runs on the unswept glass. Evaluate the path at the current
  // height so the thin film stays behind when the heavier head moves on.
  vec4 runoff(vec2 pos,float clearAge,float rain,float slope){
   vec2 p=pos*vec2(9.,2.7);
   p.y+=hash3(vec2(floor(p.x),9.)).x;
   vec2 cell=floor(p);
   vec3 h=hash3(cell+34.1);
   float period=2.3+2.2*h.y;
   float cycle=clockTime/period+h.z;
   float life=fract(cycle);
   vec3 r=hash3(cell+floor(cycle)*vec2(4.83,2.11)+18.7);
   float amount=smoothstep(r.x,r.x+.16,rain*.67);
   if(amount<=0.||clearAge<life*period+.44)return vec4(0.);
   float slide=smoothstep(.12+.19*h.x,.91,life);
   float travel=slide*(.57+.16*r.z);
   float start=.83+.047*r.y;
   vec2 uv=fract(p);
   float path=clamp(start-uv.y,0.,travel);
   float x=.27+.46*r.y+.27*slope*path+.044*sin(14.*path+23.*r.y)
           +.012*sin(47.*path+9.*r.z);
   float rad=.043+.026*r.z+.023*slide;
   vec2 q=vec2(uv.x-x,(uv.y-start+travel)*3.333)/rad;
   q.y*=1.-.36*slide;
   q.x*=clamp(1.+.28*q.y,.85,1.8);
   float fade=amount*smoothstep(.0,.08,life)*(1.-smoothstep(.8,1.,life));
   float head=fade*(1.-smoothstep(.66,1.12,dot(q,q)));
   float trail=fade*(1.-smoothstep(.035,.34,abs(q.x)*.58))*smoothstep(.0,.09,path)
             *smoothstep(.0,.05,travel-path)*exp(-2.9*(travel-path));
   float shine=1.-smoothstep(.0,.12,dot(q-vec2(-.32,.41),q-vec2(-.32,.41)));
   return vec4(q*head+vec2(q.x*trail,0.),head*(.76*shine+.36*max(0.,-q.y))+.09*trail,head+.36*trail);
  }
  void main(){
   float index=floor(v.x);
   bool front=index<5.;
   float side=index>14.?1.:-1.;
   float open=front?sash(index):0.;
   vec2 pane=vec2(fract(v.x),v.y+open*.86);
   if(pane.y>.957)discard;
   // The front mesh spans all five panes, including the steel mullions.
   if(front&&min(pane.x,1.-pane.x)<.083)discard;
   float clearAge=front&&open<.03?passAge(pane,index):8.;
   float rim=pow(max(0.,1.-min(min(pane.x,1.-pane.x),min(pane.y,1.-pane.y))*2.),8.);
   float crossWind=dot(flow,vec2(cos(ship.y),-sin(ship.y)));
   float driven=front?1.:clamp(.71-.32*side*crossWind,.33,1.);
   float slope=front?clamp(.32*crossWind,-.42,.42):.23+.18*min(1.,velocity);
   float rain=clamp(wet*driven,0.,1.);
   vec4 water=vec4(0.);
   if(rain>.008&&clearAge>.28){
    vec2 pos=vec2(v.x,pane.y*1.83);
    float density=sqrt(rain)*.85;
    water=beads(pos*20.7,clockTime,clearAge,density,slope,1.);
    water+=.64*beads(pos*37.3+17.,clockTime,clearAge,density*.81,slope,.65);
    if(rain>.18)water+=.42*smoothstep(.18,.37,rain)*beads(pos*68.2-31.,clockTime,clearAge,density*.69,slope,.48);
    if(clearAge>.44&&rain>.1)water+=runoff(pos,clearAge,rain,slope)*smoothstep(.10,.36,rain);
   }
   // Rubber pressure varies along the blade. The wet edge follows the same
   // curved stroke as the linkage and breaks up as the thin film drains.
   float smear=0.;
   if(front&&clearAge<1.65&&rain>.008){
    float x=(pane.x-.5)*.65;
    float y=(pane.y-.5)*1.19-.469+sqrt(.556*.556-x*x);
    float stripe=y*430.+index*81.+.24*sin(x*26.+y*14.);
    vec3 grooves=hash3(vec2(floor(stripe),index));
    float ridge=(1.-smoothstep(.03,.39,abs(fract(stripe)-.5)))*pow(grooves.x,5.);
    float ends=smoothstep(.324,.361,abs(y));
    float film=(.022+.15*ridge+.09*ends)*exp(-clearAge*(2.6+3.*grooves.y));
    float taper=(1.-smoothstep(.209,.24,abs(x)))*(1.-smoothstep(.346,.367,abs(y)));
    smear=sqrt(rain)*(film+.048*exp(-clearAge*20.))*taper;
   }
   float level=.61+.39*lightMix.x;
   float edgeWet=chill*rim*(.28+.22*hash3(floor(pane*300.)).r);
   float tint=warm*rim*.105;
   vec3 tinting=vec3(.41,.67,.84)*edgeWet+vec3(.78,.29,.05)*tint;
   float base=.016+.066*rim+edgeWet+tint;
   vec3 color=(tinting+level*vec3(.21,.32,.39))*base;
   color+=smear*level*vec3(.68,.8,.91);
   float opacity=min(.91,.81*water.w);
   if(opacity>.003){
    vec2 bend=water.xy/max(.001,water.w);
    vec2 screen=gl_FragCoord.xy/resolution;
    float edge=min(1.,dot(bend,bend));
    vec2 offset=vec2(resolution.y/resolution.x,1.)*(vec2(0.,.006)-(.032+.039*edge)*bend);
    vec3 refracted=texture2D(outside,clamp(screen+offset,.001,.999)).rgb;
    vec3 drop=refracted*(1.-.58*edge)+level*vec3(.86,.93,1.)*water.z/water.w;
    color+=opacity*drop;
   }
   float alpha=base+smear+opacity;
   gl_FragColor=vec4(color/alpha,min(1.,alpha));
  }`
 }))
 glass.renderOrder=8
 glass.onBeforeRender=renderer=>{
  glass.material.uniforms.chill.value=room.cold
  glass.material.uniforms.warm.value=room.hot
  // Refract the deck and sea already drawn behind the glass. No second
  // scene render, CPU image transfer or framebuffer copy in dry weather.
  if(U.rain.value<=.008||renderer.getRenderTarget())return
  renderer.getDrawingBufferSize(size)
  if(!view.value||view.value.image.width!==size.x||view.value.image.height!==size.y){
   view.value?.dispose()
   view.value=new T.FramebufferTexture(size.x,size.y)
   view.value.minFilter=view.value.magFilter=T.LinearFilter
   captured=-Infinity
  }
  if(U.t.value-captured>=1/30){
   renderer.copyFramebufferToTexture(view.value)
   captured=U.t.value
  }
 }
 return glass
}
