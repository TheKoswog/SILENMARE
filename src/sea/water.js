import * as T from 'three'
import {frontGLSL,ignitionDelay} from '../encounters/kestrel-pressure.js'
import {ocean,longModes} from './ocean.js'
import {rainRipples} from '../weather/rain.js'
import {deepShadow,passage,backbone} from '../encounters/abyss.js'
import {breachFoam} from '../encounters/sagroot.js'
import {undertowField,vortexMotion,breaches,drawdown,vortexGLSL,undertowFoam,advectionGLSL,spiral,diveMap,diveLight} from '../encounters/vortex.js'
// Change the time origin on each voyage without shuffling the wind directions.
// grid frequencies in ocean.js use 96 metres as the common reference length.
const epoch=2500*Math.random()
const swell=ocean(0,epoch),wind=ocean(1,epoch*Math.sqrt(3.2))
const ripples=ocean(2,epoch*4)
let clock=0,weather=.5
const modes=[]
for(let j=0;j<longModes.length;j+=4){
 const k=Math.hypot(longModes[j],longModes[j+1]),omega=Math.sqrt(9.81*k)
 modes.push({k,dx:longModes[j]/k,dz:longModes[j+1]/k,omega,
    amp:longModes[j+2],phase:(longModes[j+3]-epoch*omega)%(2*Math.PI)})
}
// Horizontal orbital motion draws the short waves together under each
// passing crest. Invert the displacement for hull and spray queries.
function orbit(x,z,out){
 let h=0,ox=0,oz=0
 for(const m of modes){
  const phase=m.k*(m.dx*x+m.dz*z)-m.omega*clock+m.phase
  const shift=m.amp*Math.cos(phase)
  h+=m.amp*Math.sin(phase)
  ox+=m.dx*shift;oz+=m.dz*shift
 }
 const a=.52+1.01*weather
 out.x=ox*a*1.13;out.z=oz*a*1.13
 // A weak bound harmonic rounds the trough and lifts short groups of peaks.
 return a*(h+.068*(h*h-.5))
}
const disp={x:0,z:0}
const f=v=>v.toFixed(8)
export const longSea=`
struct Orbit{vec3 offset;vec2 slope;vec3 compression;};
Orbit orbital(vec2 uv){
 vec3 offset=vec3(0.),compression=vec3(0.);
 vec2 slope=vec2(0.);
 ${modes.map(m=>`{
  vec2 d=vec2(${f(m.dx)},${f(m.dz)});
  float phase=dot(d,uv)*${f(m.k)}-${f(m.omega)}*t+${f(m.phase)};
  float h=sin(phase)*${f(m.amp)};
  vec2 lateral=cos(phase)*${f(m.amp)}*d;
  offset+=vec3(lateral.x,h,lateral.y);
  slope+=${f(m.k)}*lateral;
  compression+=h*${f(m.k)}*vec3(d.x*d.x,d.y*d.y,d.x*d.y);
 }`).join('\n')}
 float a=.52+1.01*storm;
 slope*=1.+.136*offset.y;
 offset.y+=.068*(offset.y*offset.y-.5);
 return Orbit(offset*vec3(1.13,1.,1.13)*a,slope*a,compression*1.13*a);
}
vec2 seaGain(vec2 uv){
 return vec2(.236+storm*.292+.066*sin(dot(uv,vec2(.031,.036))-.197*t)+.037*sin(dot(uv,vec2(.075,-.014))-.117*t),
             .052+storm*.056+.024*sin(dot(uv,vec2(.121,.059))-.46*t)+.011*sin(dot(uv,vec2(.026,-.173))+.23*t));
}`
export const spectrum={
 update(t,strength=.5){
  const elapsed=Math.max(0,t-clock)
  clock=t;weather=strength
  swell.update(t,.236+.292*weather,elapsed)
  wind.update(t*Math.sqrt(3.2),.1664+.1792*weather,elapsed)
  ripples.update(t*4)
 },
 height(x,z){
  const worldX=x,worldZ=z
  // Invert the same combined displacement as the rendered surface.
  let height=0
  for(let i=0;i<4;i++){
   height=orbit(x,z,disp)
   const swellGain=.236+weather*.292+.066*Math.sin(.031*x+.036*z-.197*clock)+.037*Math.sin(.075*x-.014*z-.117*clock)
   const windGain=.052+weather*.056+.024*Math.sin(.121*x+.059*z-.46*clock)+.011*Math.sin(.026*x-.173*z+.23*clock)
   height+=swell.displace(x,z,swellGain,disp)
   height+=wind.displace(x*3.2,z*3.2,windGain,disp)
   x=worldX-disp.x;z=worldZ-disp.z
  }
  return height+drawdown(worldX,worldZ)
 }
}
const reflected=new T.PerspectiveCamera(),matrix=new T.Matrix4(),target=new T.WebGLRenderTarget(1600,900)
target.depthTexture=new T.DepthTexture(target.width,target.height)
const dir=new T.Vector3()
export function mirror(renderer,scene,camera,sea){
 reflected.copy(camera)
 reflected.position.y*=-1
 camera.getWorldDirection(dir);dir.y*=-1
 reflected.up.set(0,-1,0);reflected.lookAt(dir.add(reflected.position))
 reflected.updateMatrixWorld()
 matrix.multiplyMatrices(reflected.projectionMatrix,reflected.matrixWorldInverse)
 sea.visible=false
 const alpha=renderer.getClearAlpha();renderer.setClearAlpha(0)
 renderer.setRenderTarget(target);renderer.render(scene,reflected);renderer.setClearAlpha(alpha)
 renderer.setRenderTarget(null);sea.visible=true
}
export const uniforms={swellSlope:{value:swell.slopes},windSlope:{value:wind.slopes},fineSlope:{value:ripples.slopes},spectrum:{value:swell.map},windMap:{value:wind.map},mirrorMap:{value:target.texture},reflectionMatrix:{value:matrix}}
uniforms.mirrorDepth={value:target.depthTexture}
// Bake three sizes of foam cells once. The gap between the two nearest
// sites is narrow on a film wall. Mips preserve the area of those walls
// when several bubbles fall inside a single pixel.
function foamCells(){
 const size=256,pixels=new Uint8Array(size*size*4)
 let state=74391
 const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
 for(const [channel,count] of [8,19,47].entries()){
  const sites=Float32Array.from({length:2*count*count},random)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const u=(x+.5)*count/size,v=(y+.5)*count/size
   const col=Math.floor(u),row=Math.floor(v)
   let first=9,second=9
   for(let j=row-1;j<=row+1;j++)for(let i=col-1;i<=col+1;i++){
    const k=2*((i+count)%count+count*((j+count)%count))
    const dx=i+sites[k]-u,dz=j+sites[k+1]-v
    const d=dx*dx+dz*dz
    if(d<first){second=first;first=d}
    else if(d<second)second=d
   }
   const gap=Math.sqrt(second)-Math.sqrt(first)
   pixels[4*(y*size+x)+channel]=255*(1-T.MathUtils.smoothstep(gap,.009,.22))
  }
 }
 for(let i=3;i<pixels.length;i+=4)pixels[i]=random()*256
 const map=new T.DataTexture(pixels,size,size)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
 map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true
 return map
}
uniforms.foamCells={value:foamCells()}
Object.assign(uniforms,{undertowField,vortexMotion,breaches,spiral,diveMap,diveLight,breachFoam})
const shared=vortexGLSL+`

uniform sampler2D spectrum,windMap;
varying vec2 gain,gravitySlope;
varying vec3 strain;
varying vec2 oceanUV;
uniform vec2 wakeCenter,loading;
vec4 localSea(vec2 uv){
 vec2 st=(uv-wakeCenter)/144.;
 if(max(abs(st.x),abs(st.y))>=.5)return vec4(0.);
 vec4 f=texture2D(foamMap,st+.5);
 f.r=(f.r-rest)*3.;
 return f;
}
// Cross section follows the narrowing bow. The two shoulders hit different waves.
float shoulder(vec2 q){
 vec2 edge=contactAt(q.y,q.x);
 float gap=abs(q.x)-edge.x;
 float along=q.y+24.;
 float load=mix(loading.x,loading.y,smoothstep(-1.,1.,q.x));
 float pulse=.5+.27*sin(1.97*along-6.15*t+1.8*q.x)+.23*sin(3.51*along-9.6*t);
 float crest=exp(-pow(abs(gap-.34-.32*pulse),2.)*2.6)*smoothstep(-.11,.31,gap);
 return crest*edge.y*smoothstep(.05,.8,edge.x)*(1.-smoothstep(2.2,8.6,along))*vel*(.085+.27*load)*(.64+.58*pulse);
}
vec2 localBoat(vec2 uv){
 vec2 a=uv-ship.xz;
 return mat2(cos(ship.y),sin(ship.y),-sin(ship.y),cos(ship.y))*a;
}
`
const geometry=shared+`
float displace(float spacing){
 oceanUV=p.xz;
 // Vertex texture lookups have no implicit footprint. Filter each FFT band
 // against projected row spacing before the triangles stretch to the horizon.
 float lod=log2(max(.01,spacing)/.75);
 vec4 w=textureLod(spectrum,oceanUV/96.+.00390625,max(0.,lod));
 vec4 chop=textureLod(windMap,oceanUV*(3.2/96.)+.00390625,max(0.,lod+1.665));
 Orbit wave=orbital(oceanUV);
 gain=seaGain(oceanUV);
 float resolved=1.-smoothstep(3.,23.,spacing);
 gravitySlope=wave.slope*resolved;strain=wave.compression*resolved;
 p.y=((w.r-.502)*gain.x+(chop.r-.502)*gain.y)*6.54;
 p.xz+=((w.gb-.502)*gain.x+(chop.gb-.502)*gain.y)*5.1;
 p+=wave.offset*resolved;
 if(undertowField.z>0.)p.y+=drawdown(p.xz-undertowField.xy);
 vec2 q=localBoat(p.xz);
 vec4 disturbed=localSea(p.xz);
 p.y+=disturbed.r+shoulder(q)+.065*disturbed.a*(n(p.xz*2.1-t)-.5);
 return (w.w-.502)*gain.x+(chop.w-.502)*gain.y*3.2;
}
`
// Render a top-down local height field, including the ship wake, for
// ray visibility. Track collapsed crests in world space across frames.
export function seaLight(renderer,U,common){
 const size=512,extent=320
 let current=new T.WebGLRenderTarget(size,size,{depthBuffer:false}),previous=current.clone()
 const origin=new T.Vector2(),shift=new T.Vector2(),transport=new T.Vector2()
 U.foamOffset={value:new T.Vector2()}
 U.heightField={value:current.texture};U.fieldOrigin={value:origin}
 const step={value:0},history={value:previous.texture},valid={value:0}
 const material=new T.ShaderMaterial({
  uniforms:{...U,step,shift:{value:shift},history,valid},
  side:T.DoubleSide,depthTest:false,depthWrite:false,
  vertexShader:common+geometry+`
   uniform vec2 fieldOrigin;
   varying float collapse;
   void main(){
    p=vec3(fieldOrigin.x,0.,fieldOrigin.y)+vec3(position.x,0.,position.y)*165.;
    float breaking=displace(0.);
    // Principal horizontal shortening of the displaced surface. Two
    // crossing slopes alone do not produce a continuous foam line.
    float principal=.5*(strain.x+strain.y+length(vec2(strain.x-strain.y,2.*strain.z)));
    collapse=.82*principal+1.53*breaking;
    gl_Position=vec4((p.xz-fieldOrigin)/160.,0.,1.);
   }`,
  fragmentShader:`
   uniform sampler2D history;
   uniform float t,step,valid;
   uniform vec2 shift;
   varying float collapse;
   varying vec3 p;
   ${advectionGLSL}
   void main(){
    vec2 uv=gl_FragCoord.xy/${size}.+shift;
    if(undertowField.z>0.)uv-=step*whirlVelocity(p.xz-undertowField.xy)/${f(extent)};
    float old=texture2D(history,uv).b*valid;
    if(any(greaterThan(abs(uv-.5),vec2(.5))))old=0.;
    float fold=collapse;
    if(undertowField.z>0.){
     vec2 slope=vec2(dFdx(p.y),dFdy(p.y))*${f(size/extent)};
     float r=length(p.xz-undertowField.xy);
     float shear=undertowField.z*smoothstep(5.,18.,r)*(1.-smoothstep(29.,61.,r));
     fold+=shear*(.068+.16*smoothstep(.2,.74,length(slope)));
    }
    float steep=length(vec2(dFdx(p.y),dFdy(p.y)))*${f(size/extent)};
    float aeration=smoothstep(.235,.48,fold)*(.46+.54*smoothstep(.08,.44,steep));
    float drain=.98+.34*sin(p.x*.83+p.z*.62)+.22*sin(p.x*.51-p.z*1.13);
    float foam=max(max(0.,old*exp(-step*drain)-.09*step),aeration);
    // At high frame rates the decay can be less than half a byte.
    // Stochastic rounding prevents a permanent film in the RGBA8 history.
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))+t*61.73);
    foam=floor(foam*255.+jitter)/255.;
    // 16-bit height, split for hardware without float render targets.
    float h=clamp(.5+p.y/24.,0.,1.)*255.;
    gl_FragColor=vec4(floor(h)/255.,fract(h),foam,aeration);
   }`
 })
 const grid=new T.Mesh(new T.PlaneGeometry(2,2,size,size),material)
 grid.frustumCulled=false
 let last=-1
 return ()=>{
  if(last===U.t.value)return
  step.value=last<0?0:Math.min(.1,U.t.value-last)
  last=U.t.value
  // Integrate the surface current, never multiply a new gust by the age of the voyage.
  // The crest history and wake detail share this drift.
  const storm=U.storm.value
  transport.set(.19+.27*storm,.38+.46*storm).multiplyScalar(step.value)
  U.foamOffset.value.add(transport)
  // Anchor the history lattice to the current. The previous texels now
  // shift by whole pixels, avoiding repeated bilinear diffusion at high FPS.
  const drift=U.foamOffset.value
  const X=drift.x+Math.round((U.ship.value.x-drift.x)*size/extent)*extent/size
  const Z=drift.y+Math.round((U.ship.value.z-drift.y)*size/extent)*extent/size
  shift.set((X-origin.x-transport.x)/extent,(Z-origin.y-transport.y)/extent);origin.set(X,Z)
  history.value=previous.texture
  const saved=renderer.getRenderTarget()
  renderer.setRenderTarget(current);renderer.render(grid,reflected);renderer.setRenderTarget(saved)
  U.heightField.value=current.texture;valid.value=1
  ;[current,previous]=[previous,current]
 }
}
export const vertex=geometry+`
uniform vec2 screenShape;
void main(){
 // Rays interpolate from the lower viewport to a point just below the horizon.
 mat3 toWorld=transpose(mat3(viewMatrix));
 float slope=screenShape.y;
 // A rolling bridge camera tilts the horizon across the viewport. Project
 // each column separately, including its lateral offset before solving Y.
 vec3 right=toWorld[0],up=toWorld[1];
 vec3 f=right*(position.x*screenShape.x*slope*1.26)-toWorld[2];
 float rise=max(.01,up.y);
 float horizon=(-cameraPosition.y/5700.-f.y)/rise;
 float hi=min(1.24*slope,horizon);
 // At a steep angle, a trough pulls the top edge of the projected grid
 // down into view. Extend only its outer rows and never cross the horizon.
 float topPad=min(horizon-hi,2.8/max(3.,cameraPosition.y));
 float edgeRow=max(0.,4.*uv.y-3.);
 // Extend only the lowest rows toward the lens so tall foreground
 // crests cannot expose the lower edge of the projection.
 float skirt=pow(max(0.,1.-uv.y*4.),3.);
 float warp=1.-smoothstep(-.24,.0,hi-slope);
 float rows=mix(uv.y,1.-pow(1.-uv.y,1.82),warp);
 float vertical=mix(-1.25*slope,hi,rows)-skirt*slope*3.5+topPad*edgeRow*edgeRow*edgeRow;
 vec3 ray=f+up*vertical;
 float depth=min(5700.,cameraPosition.y/max(.00001,-ray.y));
 // A nearby crest can be displaced sideways several metres. Pad only
 // the outer columns so the edge of the grid never slices across the bow.
 float guard=pow(abs(position.x),5.)*min(2.4,8./depth);
 // Grow the skirt parallel to the sea plane so it cannot lower a column's
 // terminal row or change the distance of the ray/sea intersection.
 vec3 across=right-up*(right.y/rise);
 ray+=across*(position.x*guard);
 p=cameraPosition+ray*depth;
 p.y=0.;
 float rowStep=((hi+1.25*slope)*mix(1.,1.82*pow(1.-uv.y,.82),warp)+12.*topPad*edgeRow*edgeRow)/620.;
 float spacing=max(2.52*screenShape.x*slope/928.,rowStep*depth/cameraPosition.y)*depth;
 displace(spacing*smoothstep(70.,165.,depth));
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`
uniforms.passage=passage
uniforms.backbone=backbone
export const fragment=shared+deepShadow+`
uniform sampler2D mirrorMap,heightField;
uniform sampler2D diveMap;
uniform float diveLight;
uniform vec4 breachFoam;
uniform vec3 blast;
${frontGLSL}
uniform vec4 patrol;
uniform float patrolRadius;
uniform float patrolFade;
uniform vec4 patrolLights[12];
uniform highp sampler2D mirrorDepth;
uniform sampler2D deckEdge;
uniform mat4 toDeck;
uniform int cargoCount;
uniform vec4 cargoShape[10],cargoAxis[10],cargoSkin[10];
uniform vec2 cargoRing[10];
uniform vec4 splashOrigin[6];
uniform vec4 bloodDrift[3];
uniform vec2 castawayAxis[3];
uniform vec2 fieldOrigin,foamOffset;
${rainRipples}
float waveOcclusion(vec2 here,vec3 ray,float reach){
 float clearance=ray.y;
 if(reach>0. && ray.y<.42){
  float stepLen=1.65;
  for(int i=0;i<7;i++){
   vec2 rg=texture2D(heightField,here+ray.xz*stepLen/320.).rg;
   float h=(dot(rg,vec2(1.,1./255.))-.5)*24.;
   clearance=min(clearance,ray.y+(p.y+.19-h)/stepLen);
   stepLen*=1.62;
  }
 }
 return mix(smoothstep(-.10,.16,ray.y),smoothstep(-.105,.115,clearance),reach);
}
uniform vec4 deckLights[8],wreckLights[4],runningLights[4],railPlane;
uniform vec3 lampColor[8];
// A nearby crest between a lamp and its reflected image intermittently
// breaks the highlight. Sample the displaced surface in world space.
float lampPath(vec2 here,vec3 toLamp){
 float clearance=1.;
 for(int j=1;j<=3;j++){
  float f=float(j*j)*.08;
  vec2 rg=texture2D(heightField,here+toLamp.xz*f/320.).rg;
  float height=(dot(rg,vec2(1.,1./255.))-.5)*24.;
  clearance=min(clearance,p.y+f*toLamp.y-height);
 }
 return smoothstep(-.23,.19,clearance);
}
float distribution(float nh,float variance){
 float den=1.-nh*nh*(1.-variance);
 return variance/(3.14159*den*den);
}
uniform float shock;
uniform mat4 reflectionMatrix,projectionMatrix;
uniform sampler2D swellSlope,windSlope,fineSlope,foamCells;
vec2 decodeSlope(vec2 s){return (s*255.-128.)/105.;}
void main(){
 vec3 eye=cameraPosition-p;float dist=length(eye);eye/=dist;
 vec2 uv=oceanUV,q=localBoat(p.xz);
 // Once the lips break the surface the inner throat occludes the sea.
 if(undertowField.z>0.&&length(p.xz-undertowField.xy)<vortexMotion.y)discard;
 // An overtopping wave enters through the sheer. Its continuation on
 // board is simulated separately, so it cannot rise through the floor.
 if(blast.z<0.&&abs(q.x)<5.&&q.y>-26.&&q.y<12.&&
    (undertowField.z<.95||length(p.xz-undertowField.xy)>22.)){
  vec3 onboard=(toDeck*vec4(p,1.)).xyz;
  vec2 deck=texture2D(deckEdge,vec2((onboard.z+24.)/34.,.5)).rg;
  if(onboard.z>=-24.&&onboard.z<=10.&&abs(onboard.x)<deck.x*(255./80.)
     &&onboard.y>2.29+deck.y*(255./200.))discard;
 }
 
 float turbulence=fb(uv*1.5-t*.68);
 vec4 disturbance=localSea(p.xz);
 vec2 flowWarp=vec2(fb(uv*.91-vec2(.27,.05)*t),fb(uv*1.27+.38*t))-.5;
 // Keep the wake footprint in the same world coordinates as its history.
 // Orbital UVs are only used for the fine foam pattern on the wave faces.
 float oldFilm=(1.-smoothstep(.085,.84,disturbance.a))*smoothstep(.01,.12,disturbance.b);
 vec2 washFlow=texture2D(tex,(p.xz*.19+vec2(.073,-.054)*t)/256.).xy-.5;
 vec4 lace=localSea(p.xz+flowWarp*(.65+1.22*disturbance.a+oldFilm*1.6)+washFlow*oldFilm*2.2);
 vec2 contact=contactAt(q.y,q.x);
 float outboard=mix(1.,smoothstep(-.03,.25,abs(q.x)-contact.x)*contact.y,
                    smoothstep(-24.,-23.,q.y)*(1.-smoothstep(-16.,-12.,q.y)));
 float foam=mix(disturbance.b,lace.b,.49+.26*oldFilm)*outboard;
 // Wind scours gaps through older bubbles. No hull-relative cutoff:
 // the broken ends stay on the water when the vessel changes course.
 float pocketsLeft=smoothstep(.33,.73,n(p.xz*.41+flowWarp*1.37+washFlow+vec2(-.11,.056)*t));
 foam*=mix(1.,.045+1.14*pocketsLeft,oldFilm);
 disturbance.a*=outboard;
 // The bubbles use world water coordinates. Changing course cannot
 // rotate a patch that has separated from the propeller.
 float nearHull=smoothstep(-25.,-21.,q.y)*(1.-smoothstep(8.,12.,q.y))*(1.-smoothstep(3.,8.,abs(q.x)));
 float tail=smoothstep(.018,.32,foam+disturbance.a)*(1.-nearHull);
 vec2 washUV=(p.xz-foamOffset+flowWarp*.74+washFlow)*vec2(.11,.083);
 float rollers=texture2D(winterPlate,washUV+vec2(.021,-.027)*t).a;
 foam*=mix(1.,clamp(.46+1.14*rollers,.42,1.39),tail);
 float wake=foam+.34*disturbance.a;
 float gust=smoothstep(.25,.76,fb(uv*.055-vec2(.12,.044)*t));
 // Separate scales move with their own deep-water dispersion. Sample
 // in surface coordinates so the fine waves ride the larger crests.
 vec4 sw=texture2D(swellSlope,uv/96.+.00390625);
 vec4 chop=texture2D(windSlope,uv*(3.2/96.)+.00390625);
 // Bend the short-wave patches with the larger surface instead of
 // repeating two parallel strips on every wave face.
 vec2 warped=uv+gravitySlope*.84+decodeSlope(sw.rg)*.17+flowWarp*.073;
 mat2 turn=mat2(.75471,-.65606,.65606,.75471);
 vec2 small=decodeSlope(texture2D(fineSlope,warped*(16./96.)+.00390625).rg);
 vec2 micro=decodeSlope(texture2D(fineSlope,turn*warped*(33.71/96.)-vec2(.065,.137)*t).rg)*turn;
 vec2 crosswind=decodeSlope(texture2D(windSlope,warped*turn*(12.47/96.)-vec2(.14,.047)*t).rg)*transpose(turn);
 // Wind roughens the exposed face. The lee of each swell remains glossy.
 float fetch=smoothstep(-.16,.28,dot(gravitySlope+decodeSlope(sw.rg)*gain.x,vec2(.44,.898)));
 vec2 ripple=(small*(.073+.068*storm)+micro*.069+crosswind*.108)*(.58+gust*.62+.36*fetch);
 vec2 slope=decodeSlope(sw.rg)*gain.x+decodeSlope(chop.rg)*gain.y*3.2+ripple;
 vec2 e=vec2(.1875,0.);
 vec2 delta=vec2(localSea(p.xz+e).r-localSea(p.xz-e).r,localSea(p.xz+e.yx).r-localSea(p.xz-e.yx).r);
 vec2 dh=vec2(shoulder(q+e)-shoulder(q-e),shoulder(q+e.yx)-shoulder(q-e.yx));
 slope+=(delta+mat2(cos(ship.y),-sin(ship.y),sin(ship.y),cos(ship.y))*dh)/.375;
 // Transform derivatives through the horizontal orbital displacement.
 vec2 diagonal=vec2(1.)-strain.xy;
 slope=(mat2(diagonal.y,strain.z,strain.z,diagonal.x)*(slope+gravitySlope))/
        max(.52,diagonal.x*diagonal.y-strain.z*strain.z);
 slope+=ripple*disturbance.a*1.42;
 slope+=flowWarp*min(wake,1.)*.29;
 vec2 dxSea=dFdx(p.xz),dzSea=dFdy(p.xz);
 slope+=impactSlope(p.xz,slope,dist,dxSea,dzSea);
 // Fade unresolved capillary normals into a broader reflection.
 float farField=smoothstep(96.,740.,dist);
 float grazing=smoothstep(1.5,20.,dist*dist/(max(cameraPosition.y,1.)*940.));
 slope*=1.-.19*farField-.36*grazing;
 if(undertowField.z>0.){
  vec2 offset=p.xz-undertowField.xy;
  if(dot(offset,offset)<6889.){
   float y=drawdown(offset);
   slope+=4.*(vec2(drawdown(offset+vec2(.25,0.)),drawdown(offset+vec2(0.,.25)))-y);
  }
 }
 vec3 N=normalize(vec3(-slope.x,1.,-slope.y));
 vec3 R=reflect(-eye,N);
 // Grazing rays also see adjoining wave faces. Attenuate sky
 // reflections on the lee side and inside troughs.
 float cosView=clamp(dot(N,eye),0.,1.);
 float fres=.022+.978*pow(1.-max(cosView,.048+.055*gust),4.85);
 vec2 here=(p.xz-fieldOrigin)/320.+.5;
 float reachMask=1.-smoothstep(.215,.353,length(here-.5)+.026*(gust-.5));
 float exposed=waveOcclusion(here,R,reachMask);
 float daylight=waveOcclusion(here,sun,reachMask);
 vec2 whitewater=texture2D(heightField,here).ba;
 // Project a point along the reflected ray. The parallax between the
 // real crest and the mirror plane increases as the camera approaches.
 float rayLength=clamp((3.6-p.y)/max(.21,R.y),1.4,14.);
 vec3 probe=p+R*rayLength;
 vec4 pr=reflectionMatrix*vec4(probe,1.);
 vec2 st=pr.xy/pr.w*.5+.5;
 vec4 ref=texture2D(mirrorMap,clamp(st,.002,.998));
 float border=smoothstep(.448,.498,max(abs(st.x-.5),abs(st.y-.5)));
 // The reflection texture contains only scene geometry. Sky is identical everywhere.
 vec3 reflected=skyRadiance(normalize(vec3(R.x,sqrt(R.y*R.y+.0014+.004*gust),R.z)),false);
 float reflection=(1.-border)*smoothstep(-.12,.1,R.y)*smoothstep(0.,1.,pr.w);
 // A tilted wave can project onto the underside of a nearer hull in
 // the planar mirror. Reconstruct the hit and reject geometry behind
 // the reflected ray or below the local surface.
 if(ref.a>.001&&reflection>0.){
  float depth=texture2D(mirrorDepth,st).r;
  float distanceZ=projectionMatrix[3][2]/(2.*depth-1.+projectionMatrix[2][2]);
  vec3 origin=cameraPosition*vec3(1.,-1.,1.);
  vec3 hit=origin+(probe-origin)*(distanceZ/pr.w);
  vec3 ray=hit-p;
  float align=dot(ray,R)*inversesqrt(max(.04,dot(ray,ray)));
  reflection*=smoothstep(.35,.93,align)*smoothstep(-.74,.38,ray.y);
  // Small facets also reflect the surrounding sky, especially in rain.
  reflection*=1.-(.14*gust+.21*rain);
 }
 reflected=reflected*(1.-ref.a*reflection)+pow(max(ref.rgb,vec3(0.)),vec3(.4545))*reflection;
 float shadow=exp(-length(vec2(q.x*.33,(q.y+4.)*.067))*.68);
 float squeeze=(sw.b-.502)*gain.x+(chop.b-.502)*gain.y*3.2;
 float crest=smoothstep(.035,.38,strain.x+strain.y+squeeze);
 float backlit=pow(max(0.,dot(-eye,sun)),3.);
 float brightness=dot(lightMix,vec3(1.,.46,.052-.022*midnight));
 vec3 overcast=mix(vec3(1.),vec3(.7,.79,.88),rain);
 float diffuse=.61+.39*max(0.,dot(N,sun));
 float aerated=smoothstep(.06,.28,squeeze+.54*dot(gravitySlope,vec2(.41,.89)));
 float penetration=smoothstep(-1.7,1.95,p.y+.6*gust-.25);
 // A thin, lit lip transmits blue-green light. Deep water chiefly
 // reflects the sky or another wave face, depending on visibility.
 // Light enters the thin back of a wave and leaves through its forward face.
 // Broad slopes carry the transmitted light, fine facets only break the reflection.
 vec2 broad=gravitySlope+decodeSlope(sw.rg)*gain.x;
 float faceLight=smoothstep(-.09,.38,-dot(broad,vec2(.46,.888)));
 float ridge=smoothstep(.04,.28,strain.x+strain.y+.73*squeeze);
 float shoulderLight=smoothstep(-.57,1.82,p.y)*(.17+.83*faceLight);
 float lip=(.21+.79*daylight)*(.43+.67*backlit)*ridge*(.27+.73*faceLight);
 lip*=.54+.46*smoothstep(.135,.48,length(slope));
 float trough=smoothstep(-1.92,.55,p.y+.17*gust);
 vec3 deep=mix(vec3(.002,.007,.016),vec3(.0045,.023,.035),trough);
 vec3 base=brightness*overcast*(deep*diffuse+vec3(.009,.075,.091)*
    (lip+.18*shoulderLight+.061*gust+.071*aerated));
 base+=lightMix.z*vec3(.0021,.0058,.0084)*
   (.18*penetration+.12*gust+.38*shoulderLight+.54*ridge+.23*fetch);
 vec3 bounced=brightness*vec3(.017,.042,.057)*(.18+.52*diffuse+.56*penetration);
 float roughWater=clamp(.07+.13*gust+.05*rain-.09*farField,.04,.25);
 vec3 env=mix(bounced,pow(reflected,vec3(2.2)),roughWater+(1.-roughWater)*exposed);
 vec3 c=mix(base,env,fres*(.67+.33*trough));
 if(passage.w>=0.)c=underWater(c,eye,N,fres,brightness,turbulence);
 if(diveLight>0.){
  // Only the moving animal is rendered into this pass. Refract it under
  // the wave normals before adding surface glints, foam, rain and spray.
  vec4 clip=projectionMatrix*viewMatrix*vec4(p,1.);
  vec2 screen=clip.xy/clip.w*.5+.5;
  vec2 bend=(mat3(viewMatrix)*vec3(N.x,0.,N.z)).xy;
  vec2 lookup=screen+bend*.018+(screen-.5)*.026;
  vec4 shape=texture2D(diveMap,lookup);
  float film=smoothstep(.00,.09,min(min(lookup.x,lookup.y),min(1.-lookup.x,1.-lookup.y)));
  float penetration=diveLight*film*(1.-fres)*smoothstep(.1,.61,eye.y);
  float ripple=fb(uv*.46+.27*flowWarp+vec2(t*.37,t*.15));
  vec3 haze=vec3(.008,.064,.092)*(.3+.7*brightness)*(.27+.73*ripple);
  float ink=smoothstep(.02,.65,shape.a);
  vec3 hide=shape.rgb*vec3(.32,.61,.73)*(.6+.68*ripple);
  c=mix(c,c*.075+hide+haze*.028,ink*penetration);
  c+=haze*penetration*(1.-ink)*(.66+.4*turbulence);
 }
 // Subsurface dye follows the moving surface. Glints and foam stay above it.
 float suspendedDye=0.;
 for(int i=0;i<3;i++){
  vec4 plume=bloodDrift[i];
  if(plume.w<=0.)continue;
  vec2 delta=p.xz-plume.xy;
  float radiusSq=dot(delta,delta);
  if(radiusSq>=25.)continue;
  plume.w*=1.-smoothstep(12.25,25.,radiusSq);
  float age=plume.z;
  float spread=.24+.86*(1.-exp(-age*.16))+.019*age;
  vec2 flow=vec2(.94,-.34);
  vec2 dye=delta/spread;
  vec2 warp=flowWarp*1.11+(vec2(fb(3.1*dye-t*.11),fb(4.3*dye+t*.14))-.5)*.81;
  dye+=warp+.14*N.xz;
  vec2 streak=vec2(dot(dye,flow),dot(dye,vec2(-flow.y,flow.x)));
  streak.x-=.37;
  float cloud=exp(-dot(streak*vec2(.94,2.4),streak*vec2(.94,2.4)));
  float source=exp(-6.*dot(dye,dye));
  float filament=fb(streak*vec2(4.,12.)+warp*2.-t*.21);
  float density=clamp((cloud*(.07+1.1*filament)+source*.76)*plume.w,0.,1.);
  suspendedDye=max(suspendedDye,density);
  vec3 dyeLight=vec3(.095,.002,.002)*brightness*(.51+.49*diffuse);
  c=mix(c,c*vec3(.34,.11,.1)+dyeLight,density*(1.-.8*fres));
  vec2 axis=castawayAxis[i];
  vec2 body=mat2(axis.x,axis.y,-axis.y,axis.x)*delta+vec2(i==0?-.11:.11,-.35);
  float edge=length(body*vec2(3.68,1.24))+.45*(turbulence-.5);
  float rim=1.-smoothstep(.0,.27,abs(edge-1.));
  c*=1.-.44*plume.w*(1.-smoothstep(.62,1.38,edge));
  c+=brightness*plume.w*rim*vec3(.21,.26,.25)*smoothstep(.46,.77,fb(19.*delta-.4*t));
 }
 c+=brightness*vec3(.021,.042,.044)*whitewater.x*reachMask*(.25+gust);
 c*=1.-.72*shadow;
 vec3 emitter=lightMix.z>.5?lunarDir:solarDir;
 float sunCos=clamp(dot(R,emitter),0.,1.);
 vec3 lamp=vec3(1.,.94,.84)*lightMix.x+vec3(1.,.52,.23)*lightMix.y*.84+vec3(.114,.151,.201)*lightMix.z;
 vec2 sunUV=vec2(.5+atan(emitter.z,emitter.x)*.15915494,asin(max(0.,emitter.y))*.63661977);
 vec2 spread=vec2(.0015,.0057);
 float windowLight=.5*textureLod(cloudMap,sunUV,0.).a;
 windowLight+=.25*(textureLod(cloudMap,sunUV+spread,0.).a+textureLod(cloudMap,sunUV-spread,0.).a);
 float width=.00083+.0015*gust+.0019*rain+.002*farField+.004*grazing;
 float spec=width/(width+max(0.,1.-sunCos));
 float beam=spec*spec*(.008/width)+pow(sunCos,73.)*.139;
 // Combine glints on smooth facets and a broader sheen on the rough
 // water between them. Conserve the footprint at grazing angles.
 float footprint=min(.003,.0625*(dot(dFdx(N),dFdx(N))+dot(dFdy(N),dFdy(N))));
 float coreWidth=.00029+.00073*gust+footprint+.003*grazing;
 float core=coreWidth/(coreWidth+max(0.,1.-sunCos));
 beam+=lightMix.z*(core*core*.0028/coreWidth+.117*pow(sunCos,32.));
 float direct=pow(windowLight,.76)*(1.-.76*rain)*(lightMix.z>.5?
   smoothstep(.5,.96,lightMix.z)*smoothstep(.0,.079,lunarDir.y):
   smoothstep(0.,.025,solarDir.y)*(1.-smoothstep(.04,.5,lightMix.z)));
 c+=lamp*daylight*exposed*direct*beam*(.68+.83*fres)*(1.-ref.a*reflection);
 // Orbital displacement belongs to the breakers. Reapplying it to the
 // deposited propeller wash pulls its visible pattern back across the stern.
 float deposited=smoothstep(.015,.26,wake);
 vec2 swept=mix(uv,p.xz,deposited)+flowWarp*mix(.49,.18,deposited)-foamOffset;
 float bubbles=fb(swept*6.4+ripple*1.1);
 float fineFoam=n(swept*34.+flowWarp);

 float veins=fb(swept*vec2(2.9,5.7)+flowWarp*2.4+vec2(0.,t*.27));
 // Bubbles persist behind the advancing front. Break up the edges
 // with moving filaments and let subpixel froth merge into the sea.
 float remnant=max(sw.a,.72*chop.a);
 float thread=fb(warped*1.87+flowWarp*1.63+vec2(.08,-.39)*t);
 float lacework=abs(thread-.51)+abs(veins-.48)*.44;
 float strands=(1.-smoothstep(.012,.089,lacework))*smoothstep(.26,.71,bubbles);
 float spray=smoothstep(.51,.73,.6*veins+.4*bubbles);
 float spilling=smoothstep(.147,.34,strain.x+strain.y+squeeze)*smoothstep(-.22,1.27,p.y);
 float source=max(crest*remnant*.68,mix(spilling,whitewater.x*.71+whitewater.y*.29,reachMask));
 float caps=source*(.14+.86*storm)*(.075+strands*.77+spray*.85);
 caps*=1.-smoothstep(130.,490.,dist);
 // Cell walls are reserved for the wake, floating objects and vortices.
 const vec2 windSea=vec2(.523,.852);
 vec2 drift=mix(p.xz,uv,.73)-foamOffset;
 vec2 sheet=vec2(dot(drift,windSea),dot(drift,vec2(-windSea.y,windSea.x)));
 vec4 eddy=texture2D(tex,sheet*vec2(.41,.63)/256.)-.5;
 vec2 filmUV=sheet+eddy.xy*.74+flowWarp*.38;
 vec4 cells=texture2D(tex,(filmUV*vec2(1.12,2.65)+vec2(-.19,.04)*t)/256.)-.5;
 vec4 grain=texture2D(tex,(filmUV*vec2(3.37,7.55)+cells.xy*1.09)/256.)-.5;
 // Distort the film in the current. Filter by the undistorted footprint
 // so a stretched filament stays visible beside a turbulent patch.
 vec2 scale=vec2(.084,.136);
 vec2 filmSt=(filmUV+cells.xy*.27+grain.xy*.083)*scale;
 vec4 pores=textureGrad(foamCells,filmSt,dFdx(sheet)*scale,dFdy(sheet)*scale);
 float detail=pores.a-.5;
 float walls=.45*pores.r+.35*pores.g+.2*pores.b;
 float broken=.48*cells.z+.56*grain.z+.41*detail+.38*eddy.w;
 float filmBody=.47*eddy.z+.48*cells.x+.22*grain.w;
 float flakes=smoothstep(.11,.41,broken+.57*filmBody+.18*whitewater.x);
 float folds=0.;
 ${undertowFoam}
 float coverage=foam*(.27+.38*veins)+disturbance.a*.164+caps*.32;
 float white=smoothstep(.63,1.055,coverage+foam*.18*(fb(swept*1.6+flowWarp)-.5)+bubbles*.57+fineFoam*.20+turbulence*.131);
 white*=max(smoothstep(.012,.16,wake),caps);
 // Air entrained alongside the moving hull drains into irregular networks
 // of foam. Keep the underlying water and its specular glints visible.
 float beside=(1.-smoothstep(9.,14.,q.y))*smoothstep(-26.,-23.,q.y)
             *(1.-smoothstep(1.6,4.9,abs(q.x)-contact.x));
 float pools=fb(swept*1.82+vec2(veins,thread)*1.84);
 float film=smoothstep(.31,.71,pools+.21*(bubbles-.5)+.17*disturbance.a);
 float laceEdge=1.-smoothstep(.012,.083,abs(pools-.49)+.19*abs(veins-.5));
 float scud=min(wake,1.)*(.02+.21*laceEdge+.29*strands+.135*spray);
 white=mix(white,white*(.18+.63*film)+scud,beside);
 // Break up the dense film thrown sideways off the stem. Preserve
 // individual lace walls and let the water show through between them.
 float entry=beside*(1.-smoothstep(-18.,-9.,q.y))*smoothstep(.02,.41,wake);
 float pockets=smoothstep(-.09,.25,filmBody+.41*broken+.33*(pools-.5));
 white*=1.-entry*(1.-clamp(.18+.51*pockets+.39*walls+.26*strands+.15*laceEdge,0.,1.));
 float laceWash=smoothstep(.33,.79,.39*walls+.23*film+.21*rollers+.39*veins);
 float crests=disturbance.a*(.04+.173*laceWash)+foam*(.023+.136*laceWash);
 float draught=smoothstep(.23,.78,.47*rollers+.29*film+.24*veins);
 white=mix(white,clamp(white*(.39+.46*draught)+crests,0.,.94),tail);
 float air=min(1.,foam+.62*disturbance.a);
 vec3 foamDepth=mix(vec3(.041,.151,.181),vec3(.004,.02,.026),lightMix.z);
 c=mix(c,foamDepth,air*(.18+.33*film));
 vec3 froth=mix(vec3(.68,.76,.79),vec3(.29,.49,.71),lightMix.z)*sqrt(brightness)*
            (.34+bubbles*.55+fineFoam*.24+veins*.094)*(.72+.32*dot(N,sun));
 c+=brightness*vec3(.012,.058,.061)*min(foam,1.);
 vec3 capColor=vec3(.31,.45,.48)*sqrt(brightness)*(.22+bubbles*.48+fineFoam*.18+veins*.094)*(.71+.29*dot(N,sun));
 float spindrift=caps*(.35+.63*fineFoam)*(.45+.55*flakes);
 c=mix(c,mix(capColor,froth,deposited),clamp(white*(.51+.38*deposited)+spindrift,0.,1.));
 if(folds>0.){
  vec3 churn=mix(vec3(.59,.68,.72),vec3(.19,.29,.39),lightMix.z)*sqrt(brightness);
  churn*=overcast*(.34+.27*diffuse+.22*daylight+.12*exposed)*(.92+.43*grain.w+.45*detail+.19*cells.w);
  churn*=1.-frontLight*(.56-.23*backlit-.09*daylight);
  c=mix(c,churn,folds);
  white=max(white,folds);
 }
 // Kestrel's propeller wash follows the same circular track as the stern.
 // Use the existing water-space foam noise so the texture stays behind.
 if(dot(patrol.zw,patrol.zw)>.5 && distance(p.xz,patrol.xy)<210.){
  vec3 openWater=c;
  vec2 h=mat2(patrol.z,patrol.w,-patrol.w,patrol.z)*(p.xz-patrol.xy);
  float foamBand=0.;
  if(abs(h.y)<46. && abs(h.x)<18.){
   float along=h.y/1.2;
   float width=6.18-6.08*pow(smoothstep(7.,36.,-along),2.)-.95*smoothstep(14.,35.,along);
   float border=max(abs(h.x)-width,max(along-35.,-along-34.));
   float band=abs(border+.58*(veins-.5));
   c*=mix(.42,1.,smoothstep(-.21,2.9,border));
   float bow=smoothstep(6.,26.,-along)*(1.-smoothstep(33.,36.,-along));
   foamBand=(1.-smoothstep(.04,1.06+1.37*bow,band))*clamp(veins*1.57-.53+.48*bow,0.,.86);
  }
  if(h.y>38.){
   float aft=h.y-42.;
   float crossTrack=length(h+vec2(patrolRadius,0.))-length(vec2(patrolRadius,42.));
   float spread=max(0.,aft)*.073;
   float offset=abs(crossTrack+(.86+.35*spread)*(filmBody+.62*broken));
   float screws=1.-smoothstep(.24,2.36+spread,abs(offset-2.45));
   float crest=1.-smoothstep(.22,1.75+.32*spread,abs(offset-4.8-aft*.24));
   float fade=smoothstep(-4.,2.,aft)*(1.-smoothstep(4.,141.,aft));
   float churn=fade*(screws*.82+crest*.56)*clamp(.14+walls*.74+.43*film+.66*broken,.04,1.);
   foamBand=max(foamBand,churn);
  }
  c=mix(c,froth,min(foamBand,.92));
  // Hull shields the far side. Sample only the six fittings on this side,
  // using their positions after pitch and roll, with wave-broken glints.
  float dark=lightMix.z+.52*lightMix.y;
  if(dark>.001 && abs(h.x)<56. && abs(h.y)<80.){
   int first=h.x<0.?0:6;
   vec3 navigation=h.x<0.?vec3(1.,.027,.008):vec3(.013,1.,.29);
   vec3 shine=vec3(0.);
   for(int i=0;i<6;i++){
    vec4 spot=patrolLights[first+i];
    vec3 ray=spot.xyz-p;
    float d2=dot(ray,ray);
    if(d2>2304.)continue;
    vec3 L=ray*inversesqrt(max(.1,d2));
    float nh=clamp(dot(N,normalize(eye+L)),0.,1.);
    float gloss=distribution(nh,.0028+.004*gust+.003*rain+footprint);
    float scatter=distribution(nh,.027+footprint);
    float cutoff=(1.-smoothstep(680.,2304.,d2))*max(0.,dot(N,L));
    vec3 hue=i==0?navigation:(i==5?vec3(.52,.78,1.):vec3(1.,.56,.23));
    shine+=hue*spot.w*cutoff*(.045+(.68*gloss+.31*scatter)*(.27+fres))/(d2+1.);
   }
   c+=shine*dark*smoothstep(4.85,7.5,abs(h.x))*(1.-foamBand*.72);
  }
  c=mix(openWater,c,patrolFade);
 }
 if(blast.z>=0.){
  float age=max(0.,blast.z-${ignitionDelay});
  float radial=distance(p.xz,blast.xy);
  if(blast.z<.67){
   float air=frontRadius(blast.z);
   float front=radial-air+1.26*(veins-.5);
   float pressure=exp(-abs(front)*1.23)*smoothstep(.028,.1,blast.z)*(1.-smoothstep(.19,.67,blast.z));
   c=mix(c,froth,pressure*clamp(veins*1.48,.1,.9));
  }
  float wave=abs(radial-age*5.9+1.35*(veins-.5));
  float wash=exp(-wave*1.37-age*.42)+exp(-.019*dot(q*vec2(1.,.39),q*vec2(1.,.39)))*smoothstep(.2,3.,age);
  c=mix(c,froth,clamp(wash*veins*1.75,0.,.84));
  // Only facets facing the burning deck catch a strong reflection.
  if(age>0. && age<3.55 && radial<40.){
   vec3 delta=vec3(blast.x,5.4,blast.y)-p;
   vec3 L=normalize(delta);
   float nh=clamp(dot(N,normalize(eye+L)),0.,1.);
   float sparkle=distribution(nh,.019+.012*gust+.008*rain+footprint);
   float light=exp(-age*3.7)*16.+(1.-smoothstep(.45,3.55,age))*(2.8+.47*sin(23.*age)+.28*sin(39.*age));
   float spill=max(0.,dot(N,L))*(.13+sparkle*(.48+fres));
   c+=vec3(1.,.285,.038)*light*spill*(1.-smoothstep(24.,40.,radial))/(1.+.04*dot(delta,delta));
  }
 }
 // Water darkens immediately alongside floating hulls. Break the meniscus
 // into small, moving patches of foam rather than a solid outline.
 float marker=0.;
 if(cargoCount>0 && dot(q,q)<10000.){
  for(int i=0;i<cargoCount;i++){
   vec2 offset=p.xz-cargoShape[i].xy;
   if(cargoRing[i].y>0.){
    float gapToRing=length(offset)-cargoRing[i].x;
    vec2 radial=offset/max(.001,length(offset));
    float px=clamp(length(vec2(dot(dxSea,radial),dot(dzSea,radial))),.006,.18);
    float line=1.-smoothstep(.15,1.12,abs(gapToRing)/px);
    marker=max(marker,cargoRing[i].y*(.87*line+.024*(1.-smoothstep(-.25,.0,gapToRing))));
   }
   float extent=cargoShape[i].z;
   if(dot(offset,offset)>max(64.,(extent+3.)*(extent+3.)))continue;
   vec3 axis=cargoAxis[i].xyz;
   vec2 local=mat2(axis.x,axis.y,-axis.y,axis.x)*offset;
   vec2 edge=abs(local)-cargoShape[i].zw;
   float flooded=cargoAxis[i].w;
   float wash=1.;
   if(cargoShape[i].z>20.){
    edge.x=max(edge.x,3.25+2.*flooded-abs(local.x));
    float across=local.y+abs(local.x)*(.09+.15*flooded)-.58*sign(local.x);
    edge.y=abs(across)-5.3;
    if(flooded>0.){
     vec2 swirl=vec2((abs(local.x)-5.-23.*flooded)*.57,across)+flowWarp*1.65;
     wash=(1.-smoothstep(1.,9.,length(swirl)+5.*(veins-.5)))*(.43+.49*film);
     edge=mix(edge,vec2(-1.),smoothstep(.08,.36,flooded));
    }
   }
   float gap=length(max(edge,vec2(0.)));
   vec4 skin=cargoSkin[i];
   if(extent>2.&&extent<20.){
    float roof=skin.x+dot(skin.yz,clamp(local,-cargoShape[i].zw,cargoShape[i].zw));
    float depth=p.y-roof;
    // A wet rim breaks where the actual moving wave passes over the lid.
    float rim=gap+min(max(edge.x,edge.y),0.);
    float seam=1.-smoothstep(.015,.36,abs(rim+.11*(veins-.51)));
    float lace=.14+.33*strands+.42*spray+.26*film;
    float solid=1.-smoothstep(.01,.4,depth);
    c*=1.-.44*solid*axis.z*(1.-smoothstep(.02,.62,gap));
    float foam=seam*solid*(.56+.7*skin.w);
    if(flooded>0.||skin.w>.005){
     float age=smoothstep(.04,.38,flooded);
     float path=1.-smoothstep(.04,.58,abs(depth+.22*(veins-.48)));
     float tear=fb(p.xz*2.03+flowWarp*1.8-vec2(.42,-.31)*t);
     float ragged=.24*(veins-.5)+.58*(tear-.48);
     // Foam follows the moving waterline over the roof and tears away
     // from the corners. Never leave a complete rectangle on open water.
     float wetEdge=1.-smoothstep(.04,.55,abs(rim-.24+ragged));
     float fragments=smoothstep(.33,.76,tear*.65+film*.35);
     float breaking=age*(1.-smoothstep(.02,.88,depth));
     float runup=path*(1.-smoothstep(.0,.61,gap))*age;
     foam+=wetEdge*fragments*(breaking+.41*skin.w)+runup*(.46+.83*fragments);
     float cells=smoothstep(.54,.82,tear*.48+fineFoam*.52);
     foam*=.78+.47*cells+.59*strands;
    }
    c=mix(c,froth,clamp(foam*lace*axis.z,0.,.96));
   }else{
    float contact=axis.z*wash*(1.-smoothstep(.0,.56,gap+.15*(veins-.45)));
    c*=1.-.49*contact;
    c=mix(c,froth,contact*(.28*strands+.4*spray+.08*film));
    float eddy=axis.z*wash*smoothstep(.08,.41,flooded)*(1.-smoothstep(.1,1.6,gap));
    c=mix(c,froth,clamp(eddy*(.31*film+.56*strands+.44*spray),0.,1.));
   }
  }
 }
 if(dot(q,q)<2500.){
  for(int i=0;i<6;i++){
   vec4 hit=splashOrigin[i];
   if(hit.w>0.){
    vec2 radial=p.xz-hit.xy;
    float radius=length(radial*vec2(.91,1.08))+.31*(veins-.5)+.18*(bubbles-.5);
    float lip=radius-.17-1.19*hit.z;
    float splash=exp(-lip*lip*26.)*.39*exp(-hit.z*1.65)+exp(-radius*radius*(2.6-1.6*min(1.,hit.z)))*.93;
    float lace=.12+.56*strands+.91*spray+.39*fineFoam;
    c=mix(c,froth,clamp(splash*hit.w*lace,0.,.88));
   }
  }
 }
 // Each lamp follows its own deck fitting as the hull rolls. A microfacet
 // distribution breaks the streak on waves without painted circles on the water.
 if((wreckLights[0].w+wreckLights[1].w+wreckLights[2].w+wreckLights[3].w)>0.){
  for(int i=0;i<4;i++){
   vec4 spot=wreckLights[i];
   vec3 ray=spot.xyz-p;
   float d2=dot(ray,ray);
   if(d2<1089.&&spot.w>0.){
    vec3 L=ray*inversesqrt(max(.1,d2));
    float nh=clamp(dot(N,normalize(eye+L)),0.,1.);
    float sparkle=distribution(nh,.004+.009*gust+.004*rain+footprint);
    vec3 tint=i<2?vec3(1.,.54,.24):vec3(.69,.86,1.);
    float energy=spot.w*(1.-smoothstep(460.,1089.,d2))*(.27+.88*lightMix.y+lightMix.z);
    c+=tint*energy*max(0.,dot(N,L))*(.05+sparkle*(.22+fres)*.86)/(d2+1.);
   }
  }
 }
 if(abs(q.x)<42.&&abs(q.y)<63.){
  vec3 glints=vec3(0.);
  float heightToRail=railPlane.w-dot(vec3(p.x-ship.x,p.y,p.z-ship.z),railPlane.xyz);
  float chopVar=.0013*gust+.00165*rain+.017*disturbance.a+footprint;
  vec2 transverse=normalize(eye.zx*vec2(1.,-1.)+vec2(.00001));
  for(int i=0;i<12;i++){
   vec4 lamp;
   vec3 color;
   if(i<8){
    lamp=deckLights[i];
    color=lampColor[i];
   }else{
    lamp=runningLights[i-8];
    color=i==8?vec3(.88,.94,1.):i==9?vec3(1.,.72,.39):i==10?vec3(1.,.013,.004):vec3(.006,1.,.24);
    if(i>=10){
     float bearing=(i==10?-q.x:q.x)-2.45;
     lamp.w*=smoothstep(-.3,.88,bearing)*(1.-smoothstep(1.,3.8,q.y-2.06-.42*bearing));
    }
   }
   vec3 v=lamp.xyz-p;
   float d2=dot(v,v);
   if(d2>1444.||lamp.w<=0.)continue;
   vec3 L=v*inversesqrt(max(.1,d2));
   vec3 H=normalize(eye+L);
   float nh=clamp(dot(N,H),0.,1.);
   // A sharp capillary glint sits inside the longer streak from
   // unresolved facets. Filter both lobes with the pixel footprint.
   float lateral=dot((H-N).xz,transverse);
   float across=max(0.,nh-.77*lateral*lateral);
   float D=.58*distribution(nh,.00044+chopVar)
          +.69*distribution(across,.0055+2.1*chopVar)+.08*distribution(across,.048);
   // Trace toward each lamp at rail height. Outside the hull both
   // port and starboard reflections are continuous across the centreline.
   vec2 lampLocal=localBoat(lamp.xz);
   vec2 rail=mix(q,lampLocal,clamp(heightToRail/max(.05,dot(v,railPlane.xyz)),0.,1.));
   float hullWidth=contactAt(rail.y,rail.x).x;
   float hullMask=smoothstep(-24.,-21.,rail.y)*(1.-smoothstep(8.4,10.4,rail.y));
   float occlude=1.-hullMask*(1.-smoothstep(hullWidth-1.2,hullWidth+.38,abs(rail.x)));
   occlude=mix(1.,occlude,smoothstep(-.5,.82,heightToRail));
   float cutoff=1.-smoothstep(380.,1444.,d2);
   float visible=occlude*cutoff*max(0.,dot(N,L));
   if(visible>.0){
    visible*=lampPath(here,v);
    float grazingLight=1.-clamp(dot(eye,H),0.,1.);
    float glimmer=D*(.24+1.31*fres+1.42*grazingLight*grazingLight)*(1.-min(1.,white)*.87);
    float scatter=.004+.33*white+.069*disturbance.a;
    vec3 tintedScatter=vec3(scatter)+suspendedDye*(1.-fres)*vec3(.124,-.007,-.008);
    glints+=color*lamp.w*visible*(tintedScatter+glimmer)/(d2+1.);
   }
  }
  c+=glints;
 }
 vec3 toHit=vec3(strike.x,3.8,strike.z)-p;
 float reach=dot(toHit,toHit);
 float skyArc=pow(max(0.,dot(R,normalize(toHit))),12.);
 c+=shock*vec3(.58,.74,1.)*(.57+9.*skyArc)*28./(reach+2.);
 if(shock>.001&&reach<144.){
  float age=-log(shock)/4.6;
  float radius=length(toHit.xz);
  float ring=radius-3.3*age+.16*(veins-.5);
  float splash=exp(-ring*ring*11.)*exp(-age*2.85)*(.26+.68*spray+.43*strands);
  c+=vec3(.44,.62,.87)*splash*(.33+flash);
 }
 c=pow(max(c/(1.+c*.31),vec3(0.)),vec3(.4545));
 vec3 horizon=skyRadiance(normalize(vec3(-eye.x,.005,-eye.z)),false);
 float fogAmount=1.-exp(-dist*(.00093+.00024*storm+.00091*rain));
 fogAmount*=1.-frontLight*.78*(1.-smoothstep(40.,350.,dist));
 vec3 fog=horizon;

 float bolt=pow(max(0.,dot(normalize(p.xz-cameraPosition.xz),normalize(strike.xz-cameraPosition.xz))),171.);
 c=mix(c,fog,fogAmount)+flash*vec3(.87,.91,.98)*(.032+bolt*(.018+.66*fres)*smoothstep(-.19,.45,R.y));
 gl_FragColor=vec4(mix(bankFog(c,-eye,min(dist,1600.)),vec3(1.),marker),1.);
}`
