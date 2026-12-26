import * as T from 'three'
import clip from '../../assets/data/deep/tides.json'

// Blender's acting channels, sampled every 100 ms. Times are relative
// to the first shot (head and keel) or the start of each grip (wrist).
export function motion(t,i){
 const x=Math.max(0,Math.min(t*10,clip.poses.length-1)),k=Math.floor(x)
 return T.MathUtils.lerp(clip.poses[k][i],clip.poses[Math.min(k+1,clip.poses.length-1)][i],x-k)
}
export const spiral={value:Array.from({length:43},()=>new T.Vector2())}
export const diveMap={value:null},diveLight={value:0}
// Each pair holds mean height and rotating crest amplitude. Follow the
// evaluated water shape keys in Blender, with Hermite easing between poses.
export function tide(age){
 let i=1
 while(i<clip.section.length-1&&clip.section[i][0]<age)i++
 const [t0,a]=clip.section[i-1],[t1,b]=clip.section[i]
 const w=T.MathUtils.smoothstep(age,t0,t1)
 for(let j=0;j<43;j++){
  const k=j*2
  spiral.value[j].set(T.MathUtils.lerp(a[k],b[k],w),T.MathUtils.lerp(a[k+1],b[k+1],w))
 }
}
tide(8)

// Centre, drawdown strength and time. The second uniform carries rotation
// sense, the opening uncovered by the jaws, the inward surge and seconds since release.
export const undertowField={value:new T.Vector4(0,0,0,0)}
export const vortexMotion={value:new T.Vector4(1,0,0,0)}
export const strikeGap=.93,impactTime=1.08
export const breaches={value:Array.from({length:9},()=>new T.Vector3())}

// Keep flotation, the reflection height field and the projected mesh in
// agreement. A broad central depression steepens at the shear layer. Two
// travelling swells distort its edge without meeting at a polar singularity.
export function drawdown(x,z){
 const f=undertowField.value
 if(!f.z)return 0
 x-=f.x;z-=f.y
 const r=Math.hypot(x,z)
 if(r>=83)return 0
 const time=f.w,dx=x*vortexMotion.value.x
 const arc=.157*time-.038*r
 const u=dx*Math.cos(arc)-z*Math.sin(arc),v=z*Math.cos(arc)+dx*Math.sin(arc)
 const lip=r+.078*u+.054*v+1.72*Math.sin(.17*v+.54*time)
 const t=Math.min(41.999,Math.max(0,.5*lip)),k=Math.floor(t)
 const a=spiral.value[k],b=spiral.value[k+1]
 const phase=Math.atan2(-z,dx)+.34*time+.074*r
 const wave=Math.cos(2*phase)+.36*Math.sin(3*phase-.035*r)
 const basin=T.MathUtils.lerp(a.x,b.x,t-k)+T.MathUtils.lerp(a.y,b.y,t-k)*wave
 const rim=vortexMotion.value.y
 const drain=T.MathUtils.smoothstep(rim,8,16)*(1-T.MathUtils.smoothstep(r,rim,rim+6))
 // Short travelling shoulders where the two wrists hit open water.
 let impact=0
 for(let i=0;i<2;i++){
  const elapsed=vortexMotion.value.w-impactTime-i*strikeGap
  if(elapsed<=0||elapsed>=.8)continue
  const hit=breaches.value[6+i]
  const dist=Math.hypot(x+f.x-hit.x,z+f.y-hit.y)
  const gap=dist-1.75-7.6*elapsed
  impact=T.MathUtils.smoothstep(elapsed,0,.09)*(1-T.MathUtils.smoothstep(elapsed,.24,.8))*
   (1.23*Math.exp(-.52*gap*gap)-.65*Math.exp(-.17*dist*dist))
 }
 const ebb=1-T.MathUtils.smoothstep(vortexMotion.value.w,3.34,6.45)
 return impact+ebb*(1-T.MathUtils.smoothstep(r,70,83))*(basin-4.5*vortexMotion.value.z/(1+Math.pow(Math.abs(lip)/19.8,3.2))-drain*5.2)
}

export const vortexGLSL=`
uniform vec4 undertowField;
uniform vec4 vortexMotion;
uniform vec3 breaches[9];
uniform vec2 spiral[43];
float drawdown(vec2 q){
 float r=length(q);
 if(r>=83.)return 0.;
 float impact=0.;
 for(int i=0;i<2;i++){
  float elapsed=vortexMotion.w-${impactTime}-float(i)*${strikeGap};
  if(elapsed<=0.||elapsed>=.8)continue;
  float dist=length(q+undertowField.xy-breaches[6+i].xy);
  float gap=dist-1.75-7.6*elapsed;
  impact=smoothstep(0.,.09,elapsed)*(1.-smoothstep(.24,.8,elapsed))*
   (1.23*exp(-.52*gap*gap)-.65*exp(-.17*dist*dist));
 }
 float time=undertowField.w,arc=.157*time-.038*r;
 q.x*=vortexMotion.x;
 vec2 p=mat2(cos(arc),sin(arc),-sin(arc),cos(arc))*q;
 float lip=r+.078*p.x+.054*p.y+1.72*sin(.17*p.y+.54*time);
 float t=clamp(.5*lip,0.,41.999);
 int k=int(t);
 vec2 profile=mix(spiral[k],spiral[k+1],fract(t));
 float phase=atan(-q.y,q.x+.00001)+.34*time+.074*r;
 float basin=profile.x+profile.y*(cos(2.*phase)+.36*sin(3.*phase-.035*r));
 float rim=vortexMotion.y;
 float drain=smoothstep(8.,16.,rim)*(1.-smoothstep(rim,rim+6.,r));
 float ebb=1.-smoothstep(3.34,6.45,vortexMotion.w);
 return impact+ebb*(1.-smoothstep(70.,83.,r))*(basin-4.5*vortexMotion.z/(1.+pow(abs(lip)/19.8,3.2))-drain*5.2);
}
`

// The whitecap simulation backtraces its own foam in this current. Faster
// flow near the lip stretches and then drains older patches into the core.
export const advectionGLSL=`
uniform vec4 undertowField;
uniform vec4 vortexMotion;
vec2 whirlVelocity(vec2 q){
 float r=length(q);
 vec2 radial=q/max(5.,r);
 float speed=undertowField.z*(1.-smoothstep(43.,82.,r));
 float tangential=18.*r/(17.+r)*vortexMotion.x;
 return speed*(vec2(radial.y,-radial.x)*tangential-radial*(2.1+10.*vortexMotion.z+3.9*(1.-smoothstep(16.,48.,r))));
}
`

// Supply entrained air and film coverage to the regular ocean shader.
// The sea's normals, foam cells, light transport, moonlight and reflections
// do the shading. No extra white or teal overlay above the ocean.
export const undertowFoam=`
 if(breachFoam.w>0.){
  vec2 rel=p.xz-breachFoam.xy;
  float radius=length(rel+flowWarp*1.2+eddy.xy*3.);
  float rim=abs(radius-breachFoam.z);
  if(rim<18.){
   float foamCell=fb(rel*.45+flowWarp+grain.xy*.38+undertowField.w*.2);
   float spray=breachFoam.w*(1.-smoothstep(2.,16.,rim))*smoothstep(.23,.78,foamCell+.15*whitewater.x);
   folds=clamp(folds+1.25*spray,0.,1.);
   foam+=spray*.73;
  }
 }
 if(undertowField.z>0.){
  vec2 qv=p.xz-undertowField.xy;
  float r=length(qv);
  if(r<82.){
   float age=undertowField.w;
   float force=undertowField.z*(1.-smoothstep(38.,82.,r));
   float shear=smoothstep(5.,19.,r)*(1.-smoothstep(29.,52.,r));
   float spin=vortexMotion.x*(.198*age-.058*r+.29*sin(.092*r+.19*age));
   vec2 flow=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*qv;
   // Backtrace the film as the exposed throat fills back in.
   float collapse=max(0.,vortexMotion.w-2.64);
   flow*=1.+6.*collapse*smoothstep(0.,.74,collapse)/max(8.,r);
   vec2 shearUV=flow+flowWarp*.67+2.3*eddy.xy+cells.xy*.38;
   float streak=fb(shearUV*.38+age*.16)-.5;
   float driftLines=fb(shearUV*1.39+grain.xy*.49+age*.36)-.5;
   float contact=0.;
   for(int j=0;j<9;j++){
    vec3 hit=breaches[j];
    vec2 dp=p.xz-hit.xy;
    contact+=max(0.,hit.z-dot(dp,dp)*.036);
   }
   float collision=clamp(contact,0.,1.);
   float froth=smoothstep(.065,.41,streak+.31*driftLines+.22*broken+.2*collision+
       shear*(.097+.09*crest+.12*vortexMotion.z)+.063*whitewater.x);
   float frothMask=clamp(.12+.46*walls+.31*flakes+.16*strands+.23*spray+.2*detail,0.,1.);
   // Film collects in broken arcs on the leading slopes of the two swells.
   float phase=atan(-qv.y,qv.x*vortexMotion.x+.00001)+.34*age+.074*r;
   float arc=smoothstep(.56,.98,cos(2.*phase+.76*streak+.33*driftLines+.57));
   float curl=arc*shear*sqrt(force)*(.24+.76*froth);
   float boil=force*(.28+(.52+.25*vortexMotion.z)*shear+.3*collision+.27*whitewater.x);
   float frothCover=(boil*froth+force*.33*collision+.56*curl)*frothMask;
   if(vortexMotion.w>1.&&vortexMotion.w<2.9)frothCover+=.76*collision*frothMask;
   folds=clamp(folds+frothCover,0.,1.);
   foam+=boil*(.055+.14*froth+.12*collision)+.12*curl;
   c*=1.-.74*sqrt(force)*(1.-smoothstep(2.,22.,r));
  }
 }
`
