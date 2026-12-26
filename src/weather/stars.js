import * as T from 'three'
import stars from '../../assets/data/hyg-stars.json'

/*! Stellar data adapted from David Nash / Astronexus HYG v4.1, CC BY-SA 4.0.
 * https://github.com/astronexus/HYG-Database/tree/main/hyg
 * https://creativecommons.org/licenses/by-sa/4.0/
 * Filtered to magnitude 6.6, rounded positions, retained magnitude and B-V. */
export function winterSky(dome,U){
 const geometry=new T.BufferGeometry(),directions=[],photometry=[]
 for(const [ra,dec,mag,bv] of stars){
  directions.push(Math.sin(ra)*Math.cos(dec),Math.sin(dec),Math.cos(ra)*Math.cos(dec))
  photometry.push(mag,bv)
 }
 geometry.setAttribute('position',new T.Float32BufferAttribute(directions,3))
 geometry.setAttribute('photometry',new T.Float32BufferAttribute(photometry,2))
 const material=new T.ShaderMaterial({
  uniforms:U,depthWrite:false,blending:T.AdditiveBlending,transparent:true,
  vertexShader:`
   attribute vec2 photometry;
   uniform sampler2D cloudMap;
   uniform vec3 lightMix,lunarDir;
   uniform float t,screenH,extinction,rain,flash;
   varying vec3 radiance;
   varying float radius;
   varying vec2 center;
   void main(){
    vec3 d=mat3(modelMatrix)*position;
    gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*d*7100.,1.);
    float h=clamp(d.y,0.,1.);
    vec2 uv=vec2(.5+atan(d.z,d.x)*.15915494,asin(h)*.63661977);
    float gap=textureLod(cloudMap,uv,0.).a;
    float air=1./max(.032,h+.025);
    float transmittance=gap*smoothstep(.004,.059,h)*exp(-.11*air-extinction*620.);
    float moon=distance(d,lunarDir);
    transmittance*=smoothstep(.010,.052,moon)*(1.-.85*exp(-moon*6.))*(1.-.61*rain)*(1.-min(1.,flash));
    float magnitude=photometry.x;
    // Limiting magnitude changes before the brightest stars disappear.
    float limit=6.85-5.8*(1.-lightMix.z)-.074*air-1.88*exp(-moon*3.6);
    float flux=exp2(.698*(2.96-magnitude));
    transmittance*=smoothstep(-.76,.95,limit-magnitude)*lightMix.z;
    float scale=clamp(sqrt(screenH/1080.),.91,1.54);
    radius=scale*(.72+.42*smoothstep(.26,3.68,flux));
    gl_PointSize=ceil(10.*radius);
    vec2 viewport=screenH*vec2(projectionMatrix[1][1]/projectionMatrix[0][0],1.);
    center=(gl_Position.xy/gl_Position.w*.5+.5)*viewport;
    vec3 chroma=mix(vec3(.81,.895,1.),vec3(1.,.98,.938),smoothstep(-.29,.67,photometry.y));
    chroma=mix(chroma,vec3(1.,.806,.633),smoothstep(.67,1.94,photometry.y));
    float phase=dot(position,vec3(719.,131.,391.));
    float twinkle=sin(phase+t*(2.8+position.y))*sin(phase*1.87+t*(5.+position.z*2.));
    radiance=chroma*transmittance*(1.12*(1.-exp(-1.15*flux)))*(1.+twinkle*.146*exp(-h*3.));
   }`,
  fragmentShader:`
   varying vec3 radiance;
   varying float radius;
   varying vec2 center;
   void main(){
    vec2 q=(gl_FragCoord.xy-center)/radius;
    float r2=dot(q,q);
    float psf=exp(-.85*r2)+.046*exp(-.135*r2);
    gl_FragColor=vec4(radiance*psf,1.);
   }`
 })
 const field=new T.Points(geometry,material)
 field.renderOrder=-5
 field.frustumCulled=false
 dome.add(field)
 // Choose the track once at entry. Turning the camera leaves it in the sky.
 const start=U.meteorStart.value,end=U.meteorEnd.value
 U.meteorProfile={value:new T.Vector4()}
 let wait=14+Math.random()*39
 return (dt,camera)=>{
  field.visible=U.lightMix.value.z>.01
  field.rotation.set(-32*Math.PI/180,-U.sidereal.value,0,'XYZ')
  U.meteorAge.value+=dt
  if(U.clearSky.value<.99)return
  wait-=dt
  if(wait>0)return
  wait=42-64*Math.log(Math.max(.01,Math.random()))
  const dir=camera.getWorldDirection(new T.Vector3())
  const az=Math.atan2(dir.z,dir.x)+(Math.random()-.5)*1.62
  const el=.10+.32*Math.random(),bearing=(Math.random()<.5?-1:1)*(.19+Math.random()*1.21)
  const length=.048+.172*Math.random()
  const duration=.105+length*(.49+Math.random()*1.42)
  const peak=.22+.69*Math.random()**2
  const aim=(v,a,e)=>v.set(Math.cos(a)*Math.cos(e),Math.sin(e),Math.sin(a)*Math.cos(e))
  aim(start,az,el)
  aim(end,az+length*Math.sin(bearing),el-length*Math.cos(bearing))
  U.meteorProfile.value.set(duration,peak,.012+.021*Math.random(),.39+Math.random()*.43)
  U.meteorAge.value=0
 }
}

export const meteorShader=`
uniform vec3 meteorStart,meteorEnd;
uniform float meteorAge,screenH,sidereal;
uniform vec4 meteorProfile;
vec3 meteor(vec3 ray){
 float duration=meteorProfile.x;
 if(meteorAge>=duration+.12||clearSky<.99)return vec3(0.);
 vec3 track=meteorEnd-meteorStart;
 float u=clamp(dot(ray-meteorStart,track)/max(.0001,dot(track,track)),0.,1.);
 float age=meteorAge-duration*u;
 float r=length(ray-normalize(meteorStart+track*u))*screenH;
 float tail=exp(-abs(age)*mix(630.,1./meteorProfile.z,step(0.,age)));
 float peak=meteorProfile.w;
 float arc=smoothstep(.0,peak,u)*(1.-smoothstep(peak,.999,u));
 float flare=1.+.52*exp(-abs(u-peak)*54.);
 return vec3(.93,.973,1.)*arc*tail*flare*meteorProfile.y*(exp(-r*r*2.63)+.055*exp(-r*.62));
}
// Inverse of the catalogue rotation. Keep the faint unresolved band and
// its extinction lanes registered with the stars as the view turns.
vec3 deepSky(vec3 ray){
 if(lightMix.z<.05||ray.y<.01)return vec3(0.);
 vec3 eq=vec3(ray.x,.848048*ray.y-.529919*ray.z,.529919*ray.y+.848048*ray.z);
 float c=cos(sidereal),s=sin(sidereal);
 eq.xz=mat2(c,-s,s,c)*eq.xz;
 float b=dot(eq,vec3(-.198076,.455984,-.867666));
 vec2 st=vec2(dot(eq,vec3(-.873437,-.483835,-.054876)),dot(eq,vec3(-.44483,.746982,.494109)));
 vec2 uv=st*4.1+vec2(b*1.3,b*5.);
 float mist=fb(uv+fb(uv*2.8));
 float dust=fb(uv*vec2(6.71,3.78)+mist*1.46);
 float grain=n(uv*94.+dust*.45);
 float band=exp(-abs(b)*6.9)*(.35+mist*1.12);
 float core=exp(-abs(b+.036*(mist-.5))*24.)*smoothstep(.32,.71,dust);
 float glow=band*(.057+.039*grain)-core*.035;
 float transparency=textureLod(cloudMap,vec2(.5+atan(ray.z,ray.x)*.15915494,asin(ray.y)*.63661977),0.).a;
 float weight=transparency*lightMix.z*lightMix.z*smoothstep(.012,.30,ray.y)*(1.-.89*rain);
 weight*=1.-.9*exp(-distance(ray,lunarDir)*3.1);
 return vec3(.823,.906,1.)*weight*max(0.,glow);
}
`
