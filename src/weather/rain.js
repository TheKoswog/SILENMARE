import * as T from 'three'
import {sprayLight} from '../sea/impacts.js'

// Smaller drops follow gusts more readily. Use the same coefficients for
// the integrated displacement, the exposure streak and the last metre.
export const dropMotion=`
uniform vec2 shipVelocity;
float fallRate(float size){return 4.7+5.2*size;}
float windDrag(float size){return 1.12-.39*size;}
vec3 dropVelocity(float size){
 vec2 horizontal=(3.6*windRate+vec2(3.,-.7)*shear)*windDrag(size);
 return vec3(horizontal.x,-fallRate(size)*rainSpeed,horizontal.y);
}
vec2 apparentMotion(vec3 speed,vec3 view){
 vec3 v=mat3(viewMatrix)*(speed-vec3(shipVelocity.x,0.,shipVelocity.y));
 return v.xy-v.z*view.xy/min(-.25,view.z);
}
float exposure(float size){return .009+.009*size;}
`

// A drop, its rebound and the travelling ripple share one impact in
// world space. Only the visible window of the lattice follows the camera.
const impacts=`
const float rainSpacing=.82;
struct RainHit { vec2 centre; float age; float size; float energy; };
RainHit rainHit(vec2 cell){
 ivec2 address=ivec2(cell);
 vec2 clock=texelFetch(tex,address&ivec2(255),0).xy;
 float cycle=.54+.19*clock.y;
 float phase=t/cycle+clock.x;
 ivec2 offset=ivec2(73,131)*int(floor(phase))+ivec2(13,51);
 vec4 seed=texelFetch(tex,(address+offset)&ivec2(255),0);
 vec2 centre=(cell+.5+.53*(seed.xy-.5))*rainSpacing;
 float energy=rain*smoothstep(seed.w-.14,seed.w+.14,.24+.31*rain+.33*squall);
 return RainHit(centre,(fract(phase)-.33)*cycle,seed.z,energy);
}
float rainRange(float dist){
 return 1.-smoothstep(17.,44.,dist);
}
`

// Deform the reflecting normal. A moving ring can catch a deck light
// on one side and reflect dark water on the other, even on a steep face.
export const rainRipples=impacts+`
vec2 impactSlope(vec2 point,vec2 slope,float dist,vec2 dx,vec2 dz){
 if(rain<.001||dist>=44.)return vec2(0.);
 RainHit hit=rainHit(floor(point/rainSpacing));
 if(hit.age<=0.||hit.age>.35||hit.energy<=0.)return vec2(0.);
 vec2 delta=point-hit.centre;
 float rise=dot(slope,delta);
 float radius=sqrt(dot(delta,delta)+rise*rise);
 vec2 radial=(delta+rise*slope)/max(.003,radius);
 float pixel=length(vec2(dot(radial,dx),dot(radial,dz)));
 float travel=.009+hit.age*(.52+.11*hit.size-.21*hit.age);
 float wave=radius-travel;
 float fade=(1.-smoothstep(.07,.35,hit.age))*(1.-smoothstep(.15,.19,radius));
 // The first ridge expands while a smaller trough trails behind. Filter
 // the fine ripples before the projected wavelength falls below two pixels.
 float band=exp(-abs(wave)*29.)*sin(118.*wave);
 band+=.28*exp(-abs(wave+.044)*44.)*sin(152.*(wave+.044));
 float visible=1.-smoothstep(.011,.034,pixel);
 return radial*band*fade*visible*hit.energy*rainRange(dist)*(.28+.39*hit.size);
}`

export function rainContacts(U){
 // The 90.2 m window extends beyond the 44 m fade on all sides.
 const side=110
 const sites=new Float32Array(side*side*2*3)
 for(let i=0;i<side*side;i++){
  const x=i%side-side/2,z=Math.floor(i/side)-side/2
  sites.set([x,z,0,x,z,1],6*i)
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.BufferAttribute(sites,3))
 const material=new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,
  vertexShader:`
   uniform sampler2D tex;
   uniform float t,rain,rainSpeed,squall,shear,screenH,flash;
   uniform vec2 windRate;
   uniform vec3 lightMix;
   varying vec2 axis;
   varying float alpha,aspect;
   ${sprayLight}
   ${impacts}
   ${dropMotion}
   void main(){
    gl_Position=vec4(2.,2.,2.,1.);
    gl_PointSize=1.;
    vec2 cell=floor(cameraPosition.xz/rainSpacing)+position.xy;
    RainHit hit=rainHit(cell);
    float age=hit.age;
    bool falling=age<0.;
    if(hit.energy<=0.||age<-.17||age>.31||(falling&&position.z>0.))return;
    vec2 delta=hit.centre-cameraPosition.xz;
    if(dot(delta,delta)>44.*44.||any(greaterThan(abs(hit.centre-fieldOrigin),vec2(157.))))return;
    vec3 speed=dropVelocity(hit.size);
    vec2 motion=speed.xz;
    float rise=age*speed.y;
    float size=.0;
    float fade=smoothstep(-.17,-.075,age);
    if(!falling){
     // Two beads part downwind, rise under their initial impulse and
     // fall back through the moving surface under gravity.
     float launch=.96+.59*hit.size-.26*position.z;
     float az=hit.size*39.3+2.69*position.z;
     motion=vec2(cos(az),sin(az))*(.31+.29*hit.size)+.033*speed.xz;
     rise=age*(launch-4.905*age);
     if(rise<=0.)return;
     speed=vec3(motion.x,launch-9.81*age,motion.y);
     size=(.027+.038*hit.size)*(1.-.29*position.z);
     fade=1.-smoothstep(.05,.29,age);
    }
    vec2 xz=hit.centre+age*motion;
    vec3 world=vec3(xz.x,surfaceHeight(hit.centre)+rise,xz.y);
    vec4 v=viewMatrix*vec4(world,1.);
    float dist=length(v.xyz);
    vec4 clip=projectionMatrix*v;
    if(dist>=44.||clip.w<=0.||any(greaterThan(abs(clip.xy),vec2(clip.w+.4))))return;
    vec2 projected=apparentMotion(speed,v.xyz);
    if(falling)size=exposure(hit.size)*length(projected);
    float pixels=size*screenH*.5*projectionMatrix[1][1]/max(1.,-v.z);
    gl_PointSize=clamp(pixels,falling?1.25:1.9,falling?25.:6.);
    axis=normalize(projected+.0001);
    aspect=falling?max(1.5,.49*gl_PointSize):1.31;
    alpha=fade*hit.energy*rainRange(dist)*outsideHull(world)*min(1.,pixels);
    alpha*=falling?.19:(.62+.35*hit.size);
    sprayTint=sprayColor(world);
    gl_Position=clip;
   }`,
  fragmentShader:`
   varying vec3 sprayTint;
   varying vec2 axis;
   varying float alpha,aspect;
   void main(){
    vec2 q=(gl_PointCoord-.5)*vec2(2.,-2.);
    float along=dot(q,axis);
    float across=dot(q,vec2(axis.y,-axis.x))*aspect;
    float f=max(0.,1.-along*along-across*across);
    gl_FragColor=vec4(sprayTint,alpha*f*f);
   }`
 })
 const points=new T.Points(geometry,material)
 points.frustumCulled=false
 points.renderOrder=3
 points.onBeforeRender=()=>geometry.setDrawRange(0,U.rain.value>.001?side*side*2:0)
 return points
}
