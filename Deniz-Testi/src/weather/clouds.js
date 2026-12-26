import {airFlow} from '../sea/fields.js'
import * as T from 'three'

// Periodic 3D noise. Hardware interpolation keeps sampling continuous in all axes.
function volume(){
 let seed=513, data=new Uint8Array(64**3*2)
 for(let i=0;i<data.length;i+=2){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  data[i]=seed>>>24
 }
 // Periodic distance to the nearest cell centre gives turbulent lobes
 // with concave seams, independent of the large-scale coverage field.
 for(let i=0;i<64**3;i++){
  const x=(i&63)/8,y=((i>>6)&63)/8,z=(i>>12)/8
  let best=1
  for(let k=(z|0)-1;k<=(z|0)+1;k++)
   for(let j=(y|0)-1;j<=(y|0)+1;j++)
    for(let a=(x|0)-1;a<=(x|0)+1;a++){
     const idx=6*((a&7)+8*(j&7)+64*(k&7))
     const dx=x-a-.1-data[idx]/320,dy=y-j-.1-data[idx+2]/320,dz=z-k-.1-data[idx+4]/320
     best=Math.min(best,dx*dx+dy*dy+dz*dz)
    }
  data[2*i+1]=Math.floor(255*(1-Math.sqrt(best)))
 }
 const volume=new Uint8Array(4*64**3)
 for(let i=0,j=0;i<data.length;i+=2,j+=4){
  volume[j]=data[i];volume[j+1]=data[i+1]
  volume[j+2]=airFlow[i];volume[j+3]=airFlow[i+1]
 }
 const tex=new T.Data3DTexture(volume,64,64,64)
 tex.format=T.RGBAFormat
 tex.wrapR=tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.minFilter=tex.magFilter=T.LinearFilter
 tex.needsUpdate=true
 return tex
}

// Integrate an upper hemisphere once for the sky, sea and wet deck.
// RGB is premultiplied in-scattering. Alpha is direct optical transmission.
export function cloudField(U){
 let front=new T.WebGLRenderTarget(2560,640,{depthBuffer:false,wrapS:T.RepeatWrapping})
 let back=front.clone()
 U.cloudMap={value:front.texture}
 U.cloudOrigin={value:new T.Vector3()}
 U.airNoise={value:volume()}
 // Keep one coherent weather and lighting snapshot across all strips.
 const origin=new T.Vector3()
 const fields=['t','rain','storm','midnight','sprayWind','squall','clearSky','twilightBlue']
 const capture={origin:{value:origin},airNoise:U.airNoise,drift:{value:new T.Vector2()},sun:{value:new T.Vector3()},lightMix:{value:new T.Vector3()}}
 for(const key of fields)capture[key]={value:0}
 const mesh=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms:capture,
  vertexShader:`varying vec2 coord;
  void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`
  varying vec2 coord;
  uniform highp sampler3D airNoise;
  uniform vec2 drift;
  uniform vec3 origin,sun,lightMix;
  uniform float t,rain,storm,midnight,sprayWind,squall,clearSky,twilightBlue;
  float field(vec3 q){
   vec3 f=fract(q);
   return texture(airNoise,(floor(q)+f*f*(3.-2.*f)+.5)/64.).r;
  }
  // A common condensation level under separate rising cells. Follow the
  // integrated wind, with stronger shear and a slower turnover aloft.
  const float floorY=285.,depth=1070.;
  vec3 cellSpace(vec3 p,float h){
   vec3 q=p*vec3(.00147,.00139,.00147)+vec3(9.6,1.96,5.4);
   // Westerly shear inclines the towers, with a different velocity above the inversion.
   q.xz-=vec2(.64,-.216)*h;
   q.xz-=drift*.0037*h;
   q.y-=.013*t;
   return q;
  }
  // Coarse density is also used for shadow rays. Large weather cells set
  // the height of each tower. Smaller cells round the shoulders of the bank.
  float mass(vec3 p,out vec3 q){
   float h=(p.y-floorY)/depth;
   q=cellSpace(p,h);
   float cover=field(vec3(q.xz*.35,4.25+.0037*t));
   float rise=field(vec3(q.zx*.71,2.6-.006*t));
   q.xz+=vec2(rise,cover)*.59;
   float head=.24+.75*rise+.32*cover+.12*squall;
   float base=.09+.137*(.5-cover)+.089*(.5-rise)-.051*squall;
   float upright=(h-base)/(head-base);
   float profile=.236*pow(max(0.,(upright-.36)*1.54),2.)+.32*max(0.,.12-upright)*5.;
   vec2 turbulence=texture(airNoise,q*.126+vec3(.2,.31,-.016)).ba;
   float core=field(q+vec3(turbulence.x-.5,.62*(turbulence.y-.5),.5-turbulence.x)*.51);
   float lobes=texture(airNoise,(q.zxy*1.61+vec3(4.,.014*t,.004*t))/8.).g;
   float weather=.065*rain+.097*squall+.045*(storm-.5)-.21*clearSky-.019*lightMix.z;
   return .341*core+.193*lobes+.328*cover+.082*rise+.056*turbulence.x+weather-profile-.641;
  }
  float curl(vec3 q){
   vec4 e=texture(airNoise,(q.yzx*3.9+vec3(.011*t,2.,.007*t))/8.);
   return .68*e.g+.32*e.a;
  }
  float shadowAt(vec3 p){
   if(p.y>floorY+depth)return 0.;
   vec3 q;
   float body=mass(p,q);
   return smoothstep(-.034,.115,body+.112*(curl(q)-.48));
  }
  float density(vec3 p,float farFade){
   vec3 q;
   float body=mass(p,q);
   if(body<-.114)return 0.;
   float roll=curl(q);
   vec2 fold=texture(airNoise,(q*9.55+.62*roll+vec3(0.,-.038*t,0.))/8.).rg;
   float fray=texture(airNoise,(q.zxy*24.2+fold.y*.49)/8.).g;
   float edge=.157*(roll-.48)+.088*(fold.y-.48)+.047*(fray-.48)+.029*(fold.x-.5);
   float h=(p.y-floorY)/depth;
   return smoothstep(-.026-.018*farFade,.089,body+edge*(1.-.39*farFade))
      *smoothstep(0.,.052,h)*(1.-smoothstep(.9,1.,h));
  }
  // Thin upper ice streaks cross the gaps at a different wind speed.
  float cirrus(vec3 ray){
   vec2 uv=(origin.xz+ray.xz*(3350.-origin.y)/max(ray.y,.042)-vec2(22.,-6.)*t)*.00087;
   uv=mat2(.86,.51,-.51,.86)*uv;
   float bend=field(vec3(uv*.56,11.));
   uv.y+=.66*bend;
   float wisps=field(vec3(uv*vec2(.9,4.7),7.+.004*t));
   wisps+=.41*field(vec3(uv*vec2(2.6,13.),2.))+.19*field(vec3(uv*vec2(7.,37.),5.));
   return .16*smoothstep(.73,1.47,wisps)*smoothstep(.29,.79,bend)*smoothstep(.04,.28,ray.y)*(1.-clearSky);
  }
  // A curtain of precipitation below a wet cloud cell. Its foot trails
  // downwind of its top, with the same motion as the parent cloud bank.
  float rainShaft(vec3 ray,vec3 eye){
   if(rain<.08||ray.y>.44)return 0.;
   vec3 p=eye+ray*1240.;
   p.xz+=vec2(.64,-.21)*(p.y-floorY);
   vec3 q=p*vec3(.0038,.00054,.0038);
   float cell=field(q+vec3(4.,1.,.3));
   float folds=field(q*vec3(7.,2.,7.)+cell);
   float parent=shadowAt(vec3(p.x,floorY+175.,p.z));
   float veil=smoothstep(.39,.81,cell+.22*(folds-.5))*(.29+.71*parent);
   return veil*(.24*rain+.66*squall)*(1.-smoothstep(.12,.39,ray.y));
  }
  void main(){
   if(clearSky>=1.){gl_FragColor=vec4(0.,0.,0.,1.);return;}
   float az=(coord.x-.5)*6.2831853,el=coord.y*1.5707963;
   vec3 ray=vec3(cos(az)*cos(el),sin(el),sin(az)*cos(el));
   vec3 eye=origin;
   eye.xz-=5.6*drift+vec2(4.6,-1.55)*(.68*t+.32*sprayWind);
   float start=max(0.,floorY-eye.y)/max(ray.y,.001);
   float end=min(17200.,(floorY+depth-eye.y)/max(ray.y,.001));
   vec3 col=vec3(0.);
   float tr=1.;
   vec3 day=vec3(.365,.422,.526)*lightMix.x;
   vec3 dusk=mix(vec3(.262,.212,.252),vec3(.119,.164,.25),twilightBlue)*lightMix.y;
   vec3 base=day+dusk+vec3(.052,.064,.084)*lightMix.z;
   vec3 lit=vec3(.704,.654,.567)*lightMix.x+mix(vec3(.68,.333,.147),vec3(.194,.195,.27),twilightBlue)*lightMix.y+vec3(.106,.139,.177)*lightMix.z;
   float facing=max(dot(ray,sun),0.);
   float forwardGlow=pow(facing,8.);
   vec3 haze=vec3(.69,.773,.831)*lightMix.x+mix(vec3(.418,.429,.552),vec3(.197,.273,.405),twilightBlue)*lightMix.y+vec3(.139,.166,.19)*lightMix.z;
   haze*=1.-.24*rain-.21*midnight;
   haze+=forwardGlow*(vec3(.118,.097,.067)*lightMix.x+vec3(.38,.148,.021)*lightMix.y*(1.-twilightBlue));
   float rimLight=pow(facing,52.)+.83*pow(facing,194.);
   // Neighbouring rays visit the same distance shells, even at the
   // horizon. Rescaling the entire march by elevation causes banding.
   const float shell=.0215;
   float r=exp(shell*ceil(log(max(start,1.))/shell));
   for(int i=0;i<116;i++,r*=exp(shell)){
    if(tr<.009||r>end)break;
    float span=r*shell;
    vec3 p=eye+ray*r;
    float rho=density(p,smoothstep(2400.,11600.,r));
    if(rho<.002)continue;
    // Sample along the sun direction, with a short dense core and a
    // longer, softer tail. Multiple scattering leaves blue in the shade.
    float shade=.54*shadowAt(p+sun*36.)+.86*shadowAt(p+sun*104.)
               +1.15*shadowAt(p+sun*236.)+.77*shadowAt(p+sun*485.);
    float direct=exp(-2.47*shade-.58*rho);
    float diffuse=exp(-.82*shade-.53*rho);
    float h=clamp((p.y-floorY)/depth,0.,1.);
    float silver=rimLight*direct*(1.-rho*.71);
    float rim=pow(facing,74.)*exp(-3.5*shade)*(1.-rho);
    float under=smoothstep(.06,.48,h);
    vec3 source=base*(.60+.58*h+.28*diffuse-.092*rho)
     +lit*(direct*(.77+.17*forwardGlow)+.27*diffuse+.11*h+.72*silver);
    source*=mix(vec3(.77,.81,.86),vec3(1.07,1.055,1.03),under);
    source+=rim*(vec3(.55,.541,.484)*lightMix.x+vec3(.71,.285,.08)*lightMix.y+vec3(.057,.101,.16)*lightMix.z);
    source*=1.-.235*rain-.115*midnight;
    float absorb=1.-exp(-rho*span*.019*(1.-smoothstep(12300.,17200.,r))*(1.-clearSky));
    float aerial=exp(-r*(.000107+.00011*rain+.000122*squall));
    col+=mix(haze,source,aerial)*tr*absorb;
    tr*=1.-absorb;
   }
   // A separate layer of elongated high ice catches the last light above the low deck.
   vec2 ice=(origin.xz+ray.xz*4250./max(ray.y,.04)-drift*11.)*.000146;
   vec2 fibre=texture(airNoise,vec3(ice.x+.27*ice.y,ice.y*3.8,2.1+.0017*t)).ba;
   float veil=cirrus(ray)+.143*smoothstep(.51,.89,.74*fibre.x+.26*fibre.y)*smoothstep(.055,.24,ray.y)*(1.-clearSky);
   col+=tr*veil*(base+lit*(.65+.35*forwardGlow));
   tr*=1.-veil;
   float curtain=rainShaft(ray,eye);
   vec3 rainLight=mix(haze*.72,base*(.78+.43*forwardGlow),smoothstep(0.,.15,ray.y));
   gl_FragColor=vec4(mix(col,rainLight,curtain),tr*(1.-curtain));
  }`
 }))
 mesh.frustumCulled=false
 // The map spans 360 degrees. Turning needs no redraw of the whole dome.
 // Spread the slower-moving rain clouds over more frames than the foreground.
 let last=-1,empty=false,tile=0,tiles=1,previous=-1,interval=1/60
 return (renderer,camera)=>{
  const clear=U.clearSky.value===1,time=U.t.value
  if(time>previous&&previous>=0)interval+=.12*(Math.min(.06,time-previous)-interval)
  previous=time
  if(clear&&empty)return
  const immediate=last<0||clear!==empty||time-last>.18
  if(immediate)tile=0
  if(!tile){
   const rain=T.MathUtils.smoothstep(U.rain.value,.05,.85)
   const budget=.032+rain*(.023+.025*T.MathUtils.smoothstep(interval,.014,.027))
   if(!immediate&&time-last<budget-.003)return
   empty=clear
   origin.copy(camera.position);last=time
   for(const key of fields)capture[key].value=U[key].value
   capture.sun.value.copy(U.sun.value)
   capture.drift.value.copy(U.drift.value)
   capture.lightMix.value.copy(U.lightMix.value)
   tiles=immediate?1:Math.max(1,Math.min(6,Math.round(budget/interval)))
  }
  const start=Math.floor(tile*back.width/tiles),end=Math.floor((tile+1)*back.width/tiles)
  back.scissor.set(start,0,end-start,back.height)
  back.scissorTest=tiles>1
  const old=renderer.getRenderTarget()
  renderer.setRenderTarget(back)
  renderer.render(mesh,camera)
  renderer.setRenderTarget(old)
  if(++tile===tiles){
   tile=0
   const swap=front;front=back;back=swap
   U.cloudMap.value=front.texture
   U.cloudOrigin.value.copy(origin)
  }
 }
}
