import * as T from 'three'
import {frontGLSL,ignitionDelay} from './kestrel-pressure.js'

// A small tile of interpolated 3D noise. Independent channels warp the plume
// without consuming gameplay randomness or uploading a new texture each frame.
function turbulence(){
 const n=32,bytes=new Uint8Array(n*n*n*4)
 let seed=43713
 for(let i=0;i<bytes.length;i++){
  seed=Math.imul(1664525,seed)+1013904223|0
  bytes[i]=seed>>>24
 }
 const tex=new T.Data3DTexture(bytes,n,n,n)
 tex.wrapS=tex.wrapT=tex.wrapR=T.RepeatWrapping
 tex.magFilter=tex.minFilter=T.LinearFilter
 tex.needsUpdate=true
 return tex
}

// Back-to-front slices share a single draw. The deck, railings, crane and sea
// depth-test each slice, so flames can wrap around the surviving structure.
export function deckFire(group,wind){
 const layers=32
 const uniforms={
  field:{value:turbulence()},elapsed:{value:0},contact:{value:0},wind,
  offset:{value:new T.Vector3()},extent:{value:new T.Vector3()},
  origin:{value:new T.Vector3()},slices:{value:layers}
 }
 const volume=new T.InstancedMesh(new T.PlaneGeometry(),new T.ShaderMaterial({
  uniforms,transparent:true,depthWrite:false,
  vertexShader:`
   uniform float slices;
   uniform vec3 extent,origin;
   varying vec3 samplePos;
   void main(){
    vec3 v=vec3(position.xy,(float(gl_InstanceID)+.5)/slices-.5)*extent;
    samplePos=origin+transpose(mat3(viewMatrix))*v;
    vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
    gl_Position=projectionMatrix*vec4(center.xyz+v,1.);
   }`,
  fragmentShader:`
   uniform highp sampler3D field;
   uniform vec3 offset,extent;
   uniform vec2 wind;
   uniform float elapsed,contact,slices;
   ${frontGLSL}
   varying vec3 samplePos;
   vec3 noise3(vec3 p){return texture(field,p/32.).rgb-.5;}
   void main(){
    float t=max(.0001,elapsed);
    vec3 p=samplePos;
    // A brief shell of condensation races out over the railings. It starts
    // dense, vents upward, and clears at the centre before the hot gas rises.
    float vapor=0.;
    if(contact<.44 && p.y> -3.6){
     float radius=frontRadius(contact);
     vec3 shell=p*vec3(1.,1.53,1.);
     float d=length(shell);
     vec3 dir=shell/max(d,.01);
     float edge=noise3(dir*5.1+p*.13).x+.89*noise3(p*1.62).y+.47*noise3(p*4.7).z;
     float dist=(d-radius+edge*(.48+.21*radius))/(.53+.131*radius);
     vapor=exp(-dist*dist)*max(0.,.66+1.6*edge)*smoothstep(-3.6,-2.4,p.y)
       *smoothstep(0.,.045,contact)*(1.-smoothstep(.088,.415,contact));
     vapor*=1.-.84*smoothstep(.28,.84,dir.y);
    }
    float rise=1.-exp(-t*5.);
    float cap=4.1*t+3.4*rise;
    float radius=6.2*rise+.53*t;
    // Older smoke drifts away from the original blast. Fuel burning below
    // follows the moving hull, with newly released smoke joining the plume.
    float lag=clamp(p.y*.18,0.,t);
    vec3 q=p-offset*(1.-smoothstep(0.,max(2.,cap),p.y));
    q.xz-=wind*lag*1.75;
    float h=q.y;
    float height=h/max(.01,cap);
    float r=length(q.xz);
    vec2 lobe=q.xz+vec2(sin(h*.72+t),cos(h*.51-t))*.63;
    float head=length(vec2(length(lobe),(h-cap)*1.23))/max(.15,radius);
    float trail=1.-smoothstep(3.1,5.3,t-lag);
    float base=max(0.,1.-h*.092);
    if(elapsed<=0. || h< -2. || (head>1.52 && (r>8.+t*.52 || height>1.3))){
     if(vapor<.003)discard;
     gl_FragColor=vec4(vec3(.835,.873,.9),1.-exp(-vapor*.53*extent.z/slices));
     return;
    }
    vec3 flow=q;
    flow.y-=t*4.9;
    flow.xz*=1.+.54*(1.-smoothstep(0.,7.,h));
    vec3 eddy=noise3(flow*.40+vec3(.19*t,0.,-.14*t));
    vec3 cell=flow*(.92-.31*smoothstep(1.,10.,h))+eddy*2.6;
    vec3 n=noise3(cell);
    vec3 mid=noise3(cell*2.08+n*1.82);
    vec3 fine=noise3(cell*4.42+mid*2.);
    float grain=noise3(cell*9.3).x;
    float folds=1.03*eddy.x+.81*n.z+.61*mid.x+.37*fine.z+.21*grain;
    // Bright lobes break through a colder, irregular outer shell.
    float burst=1.-smoothstep(.17,.94,t);
    vec3 radial=vec3(q.x,h-cap,q.z);
    float lobes=noise3(radial*3.6/max(.01,length(radial))).r;
    head-=lobes*.55*burst;
    float billow=1.-head+.68*folds+.12*burst;
    float funnel=(1.-r/(3.4+.16*max(h,0.))+.74*folds)*trail;
    funnel*=smoothstep(0.,.22,t)*(1.-smoothstep(.77,1.22,height));
    float mask=smoothstep(-1.7,.28,h)*(1.-smoothstep(4.,7.4,t));
    float soot=max(billow,funnel)*mask;
    float ignition=1.-smoothstep(.095,.76,t);
    float pulse=1.-smoothstep(2.,3.65,t);
    float tongue=(1.03-r*.226-h*.118+folds*.96+.23*mid.y)*pulse*rise;
    // Individual lobes cool at different rates, revealing soot at the edges.
    float cooling=smoothstep(.07,.55,t)*smoothstep(-.15,.33,eddy.y+.5*n.r);
    float blast=(1.68-head*1.38+folds*.74)*ignition-.87*cooling;
    float heat=max(blast,tongue)*mask;
    float density=max(soot*(.9+.88*burst),smoothstep(.13,.70,heat)*2.4)+vapor*.53;
    if(density<.003)discard;
    // Scattered skylight on the upper eddies, amber light from below.
    float lit=clamp(.43-1.12*soot+.54*eddy.g+.49*n.g+.27*mid.g+.18*fine.g+.14*height,0.,1.);
    vec3 ash=mix(vec3(.062,.057,.054),vec3(.43,.445,.47),lit);
    ash+=vec3(.35,.089,.018)*max(ignition,base*pulse)*max(.0,.98-r*.117);
    vec3 color=mix(ash,vec3(1.04,.15,.009),smoothstep(.06,.25,heat));
    color=mix(color,vec3(1.4,.68,.092),smoothstep(.25,.456,heat));
    color=mix(color,vec3(1.58,1.29,.86),smoothstep(.45,.77,heat));
    color=mix(color,vec3(1.08,.93,.74),burst*smoothstep(.14,.59,heat)*.72);
    color=mix(color,vec3(.835,.873,.90),vapor*.53/density);
    float alpha=1.-exp(-density*extent.z/slices);
    gl_FragColor=vec4(color,alpha);
   }`
 }),layers)
 volume.name='KestrelDeckFire'
 volume.frustumCulled=false
 volume.renderOrder=3
 volume.onBeforeRender=renderer=>{
  // The blurred sea reflection needs only a few samples.
  volume.count=uniforms.slices.value=renderer.getRenderTarget()?8:layers
 }
 group.add(volume)
 return (t,hit,deck)=>{
  volume.visible=t>0&&t<7.4
  if(!volume.visible)return
  uniforms.contact.value=t
  uniforms.elapsed.value=t-ignitionDelay
  uniforms.offset.value.subVectors(deck,hit).clampLength(0,4)
  const centre=uniforms.origin.value
  centre.set(wind.value.x*t*.95,3+2.9*t,wind.value.y*t*.95)
  volume.position.copy(hit).add(centre)
  const span=18+Math.min(14,t*4)+15*(1-T.MathUtils.smoothstep(t,.38,.64))
  uniforms.extent.value.set(span,18+6.2*t,span)
 }
}
