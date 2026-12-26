import * as T from 'three'
import {sheerLine,hatch,access,bridgeRoof} from './deck-layout.js'
import {cruise} from '../ship/machinery.js'
import {deckFlow,columns,rows,cell,runUp} from './deck-flow.js'
import {floodGLSL} from '../ship/worklights.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// One cell per 12.5 cm on the uppermost exposed surface. Water, ice and
// snow are stored separately. Water flows down the tilted deck and over lips.
export function deckWeather(boat,deck,extend,U,common,spectrum){
 const profile=sheerLine(deck,extend),washFlow=deckFlow(profile)
 const w=columns,h=rows,n=w*h,field=new Uint8Array(n*4)
 const map=new T.DataTexture(field,w,h)
 map.minFilter=map.magFilter=T.LinearFilter
 const stream=new T.DataTexture(new Uint8Array(n*4),w,h)
 stream.minFilter=stream.magFilter=T.LinearFilter
 const previousStream=new T.DataTexture(new Uint8Array(n*4),w,h)
 previousStream.minFilter=previousStream.magFilter=T.LinearFilter
 const blend={value:0}
 // Dry and solid texels must encode zero velocity too.
 for(const texture of [stream,previousStream])for(let i=0;i<n;i++){
  texture.image.data[i*4+1]=texture.image.data[i*4+2]=128
 }
 const contour=new T.DataTexture(new Uint8Array(4*h),h,1)
 contour.minFilter=contour.magFilter=T.LinearFilter
 for(let j=0;j<h;j++){
  const p=profile.at((j+.5)*cell-24)
  contour.image.data.set([Math.round(p.x*80),Math.round((p.y-2.32)*200),0,255],j*4)
 }
 contour.needsUpdate=true
 U.deckPass={value:false}
 U.deckEdge={value:contour};U.toDeck={value:new T.Matrix4()}
 const alloc=()=>new Float32Array(n)
 const drift=alloc()
 const shelter=alloc(),liquid=alloc(),ice=alloc(),snow=alloc(),bed=alloc(),flux=alloc(),level=alloc(),height=alloc()
 const bank=deck.slice(0,55).map(p=>new T.Vector3(p.x,p.y,extend(p.z)))
 const parts=[],verts=[],faces=[]
 for(let i=0;i<bank.length;i++){
  const p=bank[i],k=2*i
  verts.push(-p.x,p.y+.009,p.z,p.x,p.y+.009,p.z)
  if(i)faces.push(k-2,k,k-1,k,k+1,k-1)
 }
 const deckSkin=new T.BufferGeometry()
 deckSkin.setAttribute('position',new T.Float32BufferAttribute(verts,3))
 deckSkin.setIndex(faces);parts.push(deckSkin)
 function plate(width,length,y,z){
  const g=new T.PlaneGeometry(width,length).rotateX(-Math.PI/2).translate(0,y,z)
  g.deleteAttribute('uv');g.deleteAttribute('normal');parts.push(g)
 }
 for(let j=0;j<8;j++)plate(3.54,1.48,hatch.top+.007,-13.587+j*1.506)
 plate(2*bridgeRoof.halfWidth,bridgeRoof.length,bridgeRoof.top+.006,bridgeRoof.center)
 const center=(access.bow+access.stern)/2
 const cover=new T.PlaneGeometry(1.2,1.05).rotateX(-Math.PI/2)
 cover.rotateX(Math.atan(profile.at(center-.5).y-profile.at(center+.5).y))
 cover.translate(0,profile.at(center).y+access.rise+.004,center)
 cover.deleteAttribute('uv');cover.deleteAttribute('normal');parts.push(cover)
 const {sin,cos,abs,min,max}=Math
 for(let j=0;j<h;j++){
  const z=(j+.5)/8-24,k=bank.findIndex(p=>p.z>=z)
  if(k<=0)continue
  const a=bank[k-1],b=bank[k],r=(z-a.z)/(b.z-a.z)
  for(let i=0;i<w;i++){
   const x=(i+.5)/8-3,l=j*w+i
   if(abs(x)>a.x+r*(b.x-a.x))continue
   const lid=abs(x)<hatch.halfWidth&&z>hatch.bow&&z<hatch.stern
   const panel=abs(x)<access.halfWidth&&z>access.bow&&z<access.stern
   const roof=abs(x)<bridgeRoof.halfWidth&&abs(z-bridgeRoof.center)<bridgeRoof.length/2
   height[l]=roof?bridgeRoof.top:lid?hatch.top:a.y+r*(b.y-a.y)+(panel?access.rise:0)
   // Snow catches on the lee side of the wheelhouse and the winches.
   const screen=abs(x)<2.48&&z>1.12&&z<7.34&&!roof
   const reel=abs(x)<1.82&&abs(z+12.85)<.74
   shelter[l]=screen?.08:reel?.26:1
   drift[l]=.75+.35*sin(.73*z+1.48*x+.3*sin(2*z))+.43*max(0,abs(x)-2)
   bed[l]=.24*sin(3.37*x+z+.91*sin(5*z))*cos(2.3*z+sin(x*3))+.13*cos(6*z-5*x+sin(z*3+x))+.17*sin(1.92*z+x+1.35*cos(x*2.4-z))+.06*sin(i*8+j*2)
   liquid[l]=max(.015,.15-bed[l]*.56)
  }
 }
 let accumulator=0
 function transfer(a,b){
  if(!height[b])return
  const pressure=(height[a]-height[b])*7+level[a]-level[b]
  const q=pressure>0?min(liquid[a]*.18,pressure*.19):-min(liquid[b]*.18,-pressure*.19)
  flux[a]-=q;flux[b]+=q
 }
 const probe=new T.Vector3()
 function update(dt,roll,pitch,accel){
  U.toDeck.value.copy(boat.matrixWorld).invert()
  if(!dt)return
  accumulator+=dt
  blend.value=Math.min(1,accumulator*20)
  if(accumulator+.000001<.05)return
  const step=min(.1,Math.floor((accumulator+.000001)/.05)*.05)
  accumulator=max(0,accumulator-step)
  blend.value=accumulator*20
  // Sample the moving sheer on BOTH sides, never the centre of a closed deck.
  // Dynamic head models run-up where the flared shoulders stop the wave.
  const speed=U.vel.value*cruise
  const response=1-Math.exp(-step/.105)
  for(const edge of washFlow.sides){
   const {p,sign}=edge
   probe.set(sign*(p.x+.19),p.y,p.z).applyMatrix4(boat.matrixWorld)
   const load=sign<0?U.loading.value.x:U.loading.value.y
   const strike=U.slapMap.value.image.data[4*Math.round((p.z+25)*255/36)+(sign>0?1:0)]/255
   // Measure relative motion at this station, including roll and pitch.
   const gap=spectrum.height(probe.x,probe.z)-probe.y
   const rate=(gap-(edge.gap??gap))/step
   edge.gap=gap
   edge.rise+=(max(-6,min(6,rate))-edge.rise)*response
   edge.head=runUp(gap,load,speed,strike,p.z,edge.rise)
  }
  washFlow.step(step,roll,pitch,accel,speed)
  const {depth,east,south,froth}=washFlow
  const packed=stream.image.data
  previousStream.image.data.set(packed)
  previousStream.needsUpdate=true
  for(let i=0;i<washFlow.active.length;i++){
   const l=washFlow.active[i]
   packed[l*4]=min(255,Math.round(Math.sqrt(depth[l]/1.5)*255))
   packed[l*4+1]=128+Math.round(east[l]*25)
   packed[l*4+2]=128+Math.round(south[l]*25)
   packed[l*4+3]=255*froth[l]
  }
  stream.needsUpdate=true
  floodSurface.update(washFlow)
  // Snow, ice and the residual wet film remain separate from shipped water.
  const rain=U.rain.value,freeze=max(0,1-U.clearSky.value-rain)*(.53+.47*U.lightMix.value.z)
  flux.fill(0)
  for(let j=0;j<h;j++){
   const z=(j+.5)/8-24
   for(let i=0;i<w;i++){
    const l=j*w+i
    if(!height[l])continue
    const x=(i+.5)/8-3
    const wash=min(1,depth[l]*24)
    const exposed=rain*shelter[l]
    const melt=min(ice[l],step*(exposed*.066+wash*1.2+U.clearSky.value*.018))
    const thaw=min(snow[l],step*(exposed*.112+wash*2.9+liquid[l]*.018+U.clearSky.value*.025))
    const crystallize=min(liquid[l],step*freeze*.082)
    ice[l]=min(1,ice[l]+crystallize-melt)
    snow[l]=min(1,max(0,snow[l]+step*(1-U.clearSky.value-rain)*.053*drift[l]*shelter[l]-thaw))
    liquid[l]=min(1.5,max(0,liquid[l]+.32*thaw+melt-crystallize+step*(.136*exposed+wash*5-.022-.151*liquid[l])))
    level[l]=liquid[l]+bed[l]+x*roll*6-z*(pitch-accel*.017)*5
   }
  }
  for(let l=0;l<n;l++)if(height[l]){
   if(l%w<w-1)transfer(l,l+1)
   if(l<n-w)transfer(l,l+w)
  }
  for(let l=0;l<n;l++){
   if(!height[l])continue
   const edge=l%w===0||l%w===w-1||!height[l-1]||!height[l+1]||!height[l+w]||!height[l-w]
   liquid[l]=max(0,liquid[l]+flux[l])*(edge?Math.exp(-step*3):1)
   field[l*4]=min(255,liquid[l]*239)
   field[l*4+1]=255*ice[l];field[l*4+2]=255*snow[l];field[l*4+3]=255*shelter[l]
  }
  map.needsUpdate=true
 }
 const target=new T.WebGLRenderTarget(1280,720),cam=new T.PerspectiveCamera(),projection=new T.Matrix4()
 const mat=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,
 polygonOffset:true,polygonOffsetFactor:0,polygonOffsetUnits:-2,
 uniforms:{...U,film:{value:map},reflectedShip:{value:target.texture},projectDeck:{value:projection}},
 vertexShader:`
 varying vec3 p,local,up;
 uniform float hatchAngles[6];
 void main(){
  local=position;
  vec3 point=position;
  vec3 n=vec3(0.,1.,0.);
  // Rotate the wet film with its steel leaf. The field stays in rest
  // coordinates so opening the hold never turns snow into a floating sheet.
  if(abs(local.y-3.429)<.01&&local.z>-11.328&&local.z<-2.292){
   int leaf=int(floor((-2.292-local.z)/1.506));
   float side=leaf%2==0?1.:-1.;
   float hinge=-3.045-float(leaf)*1.506+side*.753;
   float a=hatchAngles[leaf],c=cos(a),s=sin(a);
   point.yz=mat2(c,s,-s,c)*(local.yz-vec2(3.34,hinge))+vec2(3.34,hinge-side*.155*(1.-c));
   n=vec3(0.,c,s);
  }
  p=(modelMatrix*vec4(point,1.)).xyz;
  up=mat3(modelMatrix)*n;
  gl_Position=projectionMatrix*(modelViewMatrix*vec4(point,1.));
 }`,
 fragmentShader:common+floodGLSL+`
 varying vec3 local,up;
 uniform sampler2D film,reflectedShip;
 uniform mat4 projectDeck;
 uniform vec4 deckLights[8];
 uniform vec3 lampColor[8];
 void main(){
  vec2 st=local.xz;
  vec4 wetMap=texture2D(film,(st+vec2(3.,24.))/vec2(6.,34.));
  vec3 depth=wetMap.rgb;
  float patches=fb(st*4.7)+.22*n(st*62.);
  float basin=fb(st*.93+fb(st*2.8)*1.45);
  float water=smoothstep(.21,.46,depth.r+.68*(basin-.55)+.32*(patches-.55));
  float ice=smoothstep(.01,.12,depth.g)*smoothstep(.13,.49,depth.g+.64*(patches-.56));
  float snow=smoothstep(.01,.14,depth.b)*smoothstep(.18,.57,depth.b+.56*(patches-.57)+.83*(basin-.55));
  // Two independently timed ring fields break up the reflection as rain strikes.
  vec2 rings=vec2(0.);
  for(int j=0;j<2;j++){
  vec2 cell=j==0?st*4.2:mat2(.8,-.6,.6,.8)*st*6.7+1.27;
  vec2 seed=texture2D(tex,(floor(cell)+.5)/256.).rg;
  vec2 d=fract(cell)-.5-(seed-.5)*.27;
  float age=fract(t*(1.51+seed.x*1.35)+seed.y*19.);
  float r=length(d)-age*.36;
  rings+=wetMap.a*rain*water*d/max(.01,length(d))*sin(r*75.)*exp(-abs(r)*19.)*(1.-age);
  }
  float granules=n(st*89.);
  vec2 fracture=vec2(n(st*12.),n(st.yx*15.))-.5;
  vec2 ripple=rings*.179+fracture*(.014+.085*ice+.16*snow);
  vec3 N=normalize(up+vec3(ripple.x,0.,ripple.y));
  vec3 V=normalize(cameraPosition-p),R=reflect(-V,N);
  float fres=.13+.87*pow(1.-clamp(dot(N,V),0.,1.),4.);
  vec4 clip=projectDeck*vec4(p,1.);
  vec2 uv=clip.xy/clip.w*.5+.5+rings*.018;
  vec4 shipImage=texture2D(reflectedShip,uv);
  float valid=step(.0,uv.x)*step(.0,uv.y)*step(uv.x,1.)*step(uv.y,1.)*(1.-step(5.,local.y));
  vec3 skyLight=pow(sky(R),vec3(2.2));
  vec3 reflected=skyLight*(1.-shipImage.a*valid)+shipImage.rgb*valid;
  vec3 light=vec3(0.);
  for(int i=0;i<8;i++){
   vec3 delta=deckLights[i].xyz-p;
   vec3 L=normalize(delta);
   float gloss=mix(118.,22.,clamp(.2*rain+.59*ice+snow,0.,1.));
   float spec=pow(max(0.,dot(R,L)),gloss)*(.68+.009*gloss)+.11*pow(max(0.,dot(R,L)),12.);
   light+=lampColor[i]*deckLights[i].w*(.046+spec*2.4)*max(0.,dot(N,L))/(1.+dot(delta,delta));
  }
  for(int i=0;i<4;i++){
   vec3 delta=p-floodOrigin[i].xyz;
   vec3 L=-normalize(delta);
   float glaze=pow(max(0.,dot(R,L)),mix(70.,14.,ice))*(1.-snow);
   light+=floodTint(i)*floodAt(i,delta)*max(0.,dot(N,L))*(.074+.51*glaze+.31*snow);
  }
  float day=dot(lightMix,vec3(1.,.54,.086))+flash*.6;
  vec3 pool=reflected*(.19+fres*.7)+light*.81+day*vec3(.006,.017,.023);
  // In a downpour the reflected cloud opening supplies most of the light.
  pool+=day*pow(max(0.,dot(R,sun)),360.)*1.6*(1.-.95*frontLight);
  pool/=1.+frontLight*max(vec3(0.),pool-.34)*1.5;
  pool=mix(pool,day*vec3(.34,.49,.57)*(.56+patches)+reflected*.27+light,ice*.78);
  float crust=.49+.32*patches+.17*granules+.25*max(0.,dot(N,sun));
  float sparkle=pow(max(0.,dot(R,sun)),84.)*smoothstep(.69,.92,granules);
  pool=mix(pool,day*vec3(.74,.84,.91)*(crust+sparkle)+light*.39,snow);
  gl_FragColor=vec4(pool,clamp(.56*water+.68*ice+snow,.0,.96));
  #include <colorspace_fragment>
 }`})
 const overlay=new T.Mesh(mergeGeometries(parts),mat);boat.add(overlay)
 overlay.renderOrder=1
 const floodSurface=shippedWater(boat,profile,{...mat.uniforms,stream:{value:stream},previousStream:{value:previousStream},blend},common)

 // Small ejecta originate on exposed wet surfaces, never in mid-air.
 const impacts=new T.BufferGeometry(),seeds=[]
 for(let j=0;j<n;j+=3){
  if(!height[j]||shelter[j]<.5)continue
  seeds.push((j%w+.5)/8-3,height[j]+.014,(Math.floor(j/w)+.5)/8-24)
 }
 impacts.setAttribute('position',new T.Float32BufferAttribute(seeds,3))
 const drops=new T.Points(impacts,new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,
 vertexShader:`
 uniform float t,rain,screenH;
 varying float opacity;
 void main(){
  float key=fract(sin(dot(position.xz,vec2(43.31,89.74)))*29755.2);
  float life=fract(t*(1.12+key*.97)+key*127.)*4.7;
  float f=min(1.,life);
  opacity=rain*rain*(1.-f)*.57;
  vec3 loc=position+vec3(.068*sin(key*83.)*f,.31*f*(1.-f),.063*cos(key*83.)*f);
  vec4 v=modelViewMatrix*vec4(loc,1.);
  gl_Position=projectionMatrix*v;
  gl_PointSize=clamp(.032*screenH/max(1.,-v.z),1.,3.);
 }`,fragmentShader:`
 varying float opacity;
 uniform vec3 lightMix;
 uniform float flash;
 void main(){
  float alpha=1.-smoothstep(.1,.48,length(gl_PointCoord-.5));
  gl_FragColor=vec4(vec3(.87,.93,.98)*(dot(lightMix,vec3(1.,.78,.38))+flash),alpha*opacity);
 }`}))
 drops.renderOrder=2;boat.add(drops)
 const normal=new T.Vector3(),origin=new T.Vector3(),dir=new T.Vector3(),plane=new T.Plane()
 function reflect(renderer,scene,camera,sea){
  normal.set(0,1,0).transformDirection(boat.matrixWorld)
  origin.set(0,3.43,0).applyMatrix4(boat.matrixWorld)
  plane.setFromNormalAndCoplanarPoint(normal,origin)
  cam.copy(camera)
  cam.position.addScaledVector(normal,-2*plane.distanceToPoint(camera.position))
  cam.up.setFromMatrixColumn(camera.matrixWorld,1).reflect(normal)
  cam.lookAt(camera.getWorldDirection(dir).reflect(normal).add(cam.position))
  cam.updateMatrixWorld()
  projection.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
  const old=renderer.clippingPlanes,alpha=renderer.getClearAlpha(),shadows=renderer.shadowMap.autoUpdate
  U.deckPass.value=true
  floodSurface.mesh.visible=overlay.visible=sea.visible=false
  renderer.shadowMap.autoUpdate=false
  renderer.clippingPlanes=[plane];renderer.setClearAlpha(0);renderer.setRenderTarget(target)
  renderer.render(scene,cam)
  renderer.setRenderTarget(null);renderer.clippingPlanes=old;renderer.setClearAlpha(alpha)
  renderer.shadowMap.autoUpdate=shadows
  U.deckPass.value=false
  floodSurface.mesh.visible=floodSurface.wet
  overlay.visible=sea.visible=true
 }
 return {update,reflect,map,washFlow}
}

// A displaced free surface above the deck film. Dry triangles, the heel of
// the crane and closed compartments never receive a full-screen water layer.
function shippedWater(boat,profile,uniforms,common){
 const g=new T.PlaneGeometry(6,34,columns,rows).rotateX(-Math.PI/2).translate(0,0,-7)
 const pos=g.attributes.position
 for(let i=0;i<pos.count;i++){
  const p=profile.at(pos.getZ(i))
  const x=T.MathUtils.clamp(pos.getX(i),-p.x+.012,p.x-.012)
  pos.setXYZ(i,x,p.y+.009+.018*(1-(x/p.x)**2),p.z)
 }
 // Reconstruct an absolute water elevation at shared corners. A dry
 // lid contributes no height, so nearby water cannot slope up its wall.
 const surface=()=>new T.BufferAttribute(new Float32Array(pos.count*3),3).setUsage(T.DynamicDrawUsage)
 const prior=surface(),current=surface(),stride=columns+1
 g.setAttribute('prior',prior);g.setAttribute('current',current)
 const neighbours=new Int32Array(pos.count*4).fill(-1)
 for(let i=0;i<pos.count;i++){
  const j=Math.floor(i/stride),x=i%stride,l=j*columns+x
  if(x&&j)neighbours[i*4]=l-columns-1
  if(x<columns&&j)neighbours[i*4+1]=l-columns
  if(x&&j<rows)neighbours[i*4+2]=l-1
  if(x<columns&&j<rows)neighbours[i*4+3]=l
 }
 for(let i=0;i<pos.count;i++)current.setX(i,pos.getY(i))
 function update({floor,depth,balance}){
  if(!state.wet&&balance.stored<.0002)return
  state.wet=mesh.visible=balance.stored>=.0002
  prior.array.set(current.array)
  for(let i=0;i<pos.count;i++){
   let weight=0,level=0
   for(let j=i*4;j<i*4+4;j++){
    const k=neighbours[j]
    if(k<0||depth[k]<.0005)continue
    const w=Math.min(1,depth[k]*95)
    weight+=w;level+=w*(floor[k]+depth[k])
   }
   current.setX(i,weight?Math.max(pos.getY(i),level/weight+.006):pos.getY(i))
  }
  for(let i=0;i<pos.count;i++){
   const x=i%stride
   const sx=current.getX(x?i-1:i)-current.getX(x<columns?i+1:i)
   const sz=current.getX(i>=stride?i-stride:i)-current.getX(i<pos.count-stride?i+stride:i)
   current.setY(i,sx/(2*cell));current.setZ(i,sz/(2*cell))
  }
  prior.needsUpdate=current.needsUpdate=true
 }
 const readWash=`
   uniform sampler2D stream,previousStream;
   uniform float blend;
   vec4 sampleWash(vec2 st){
    vec4 a=texture2D(previousStream,st),b=texture2D(stream,st);
    a.r*=a.r;b.r*=b.r;
    return mix(a,b,blend);
   }`
 const material=new T.ShaderMaterial({
  uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
  vertexShader:readWash+`
   attribute vec3 prior,current;
   varying vec3 p,local,waterNormal;
   void main(){
    vec3 h=mix(prior,current,blend);
    local=vec3(position.x,h.x,position.z);
    waterNormal=mat3(modelMatrix)*normalize(vec3(h.y,1.,h.z));
    p=(modelMatrix*vec4(local,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
  fragmentShader:common+floodGLSL+readWash+`
   varying vec3 local,waterNormal;
   uniform sampler2D reflectedShip;
   uniform mat4 projectDeck;
   uniform vec4 deckLights[8];
   uniform vec3 lampColor[8];
   void main(){
    vec2 st=(local.xz+vec2(3.,24.))/vec2(6.,34.);
    vec4 f=sampleWash(st);
    float depth=f.r*1.5;
    if(depth<.0009)discard;
    vec2 velocity=(f.gb*255.-128.)/25.;
    float speed=min(1.,length(velocity)*.49);
    // Two overlapping phases advect the small ripples with the local flow.
    float phase=fract(t*1.9);
    vec2 uv=local.xz*6.4;
    vec2 d=velocity*(6.4/1.9);
    vec2 a=uv-d*phase,b=uv-d*(phase-1.);
    float blendNoise=smoothstep(0.,1.,phase);
    float churn=mix(fb(a),fb(b),blendNoise);
    vec2 ripple=mix(texture2D(tex,a*2.1/256.).gb,texture2D(tex,b*2.1/256.).gb,blendNoise)-.5;
    float rim=1.-smoothstep(.004,.048,depth);
    vec3 N=normalize(waterNormal+vec3(ripple.x,0.,ripple.y)*(.035+.14*speed+.18*f.a));
    vec3 eye=normalize(cameraPosition-p),R=reflect(-eye,N);
    float fres=.075+.92*pow(1.-clamp(dot(eye,N),0.,1.),4.);
    vec4 clip=projectDeck*vec4(p,1.);
    vec2 uvR=clip.xy/clip.w*.5+.5+N.xz*.061;
    vec4 image=texture2D(reflectedShip,clamp(uvR,0.,1.));
    vec3 env=pow(skyRadiance(R,false),vec3(2.2))*(1.-image.a)+image.rgb;
    vec3 light=vec3(0.);
    for(int i=0;i<8;i++){
     vec3 d=deckLights[i].xyz-p;
     float spec=pow(max(0.,dot(R,normalize(d))),79.);
     light+=lampColor[i]*deckLights[i].w*(.097+spec*2.6)/(1.+dot(d,d));
    }
    for(int i=0;i<4;i++){
     vec3 d=p-floodOrigin[i].xyz;
     light+=floodTint(i)*floodAt(i,d)*(.084+.66*pow(max(0.,dot(R,-normalize(d))),33.));
    }
    float day=dot(lightMix,vec3(1.,.51,.124))+flash*.51;
    float breakers=clamp(f.a*1.15+.62*speed*(rim+.36)+.75*(1.-N.y),0.,1.);
    float foam=breakers*smoothstep(.48,.78,churn+.19*breakers+.14*ripple.y);
    float absorption=1.-exp(-depth*3.1);
    vec3 color=vec3(.012,.08,.096)*day*absorption+light+env*(.14+fres);
    color=mix(color,vec3(.63,.79,.86)*(.68*day+.55*light),foam*.85);
    float opacity=smoothstep(.001,.012,depth)*min(.95,.16+.6*absorption+fres+foam*.56+.13*speed);
    gl_FragColor=vec4(color,opacity);
    #include <colorspace_fragment>
   }`
 })
 const mesh=new T.Mesh(g,material)
 mesh.renderOrder=2;mesh.visible=false;boat.add(mesh)
 const state={mesh,update,wet:false}
 return state
}
