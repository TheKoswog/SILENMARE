import * as T from 'three'
import {atlasRain} from './atlas-rain.js'

// North-up chart coordinates in metres. These survey features shape the
// local banks and gullies, on top of a continuous field across the voyage.
// [east, north, long radius, short radius, orientation, depth change]
const features=[
 [-206,  82,112, 66, -.65,  78],
 [-116,  16, 86, 28, -.45,  27],
 [-300, 165,181, 41, -.80,  31],
 [-158,-172,159, 65,  .56, -42],
 [-312, -85,102, 60,  .72, -31],
 [  68, 135,147, 45,  .42, -35],
 [ 166, -66,154, 62,  .69,  68],
 [ 240,  42, 86, 41, 1.27,  45],
 [  58,-188,124, 40, 1.15,  36],
 [ 341, -95,131, 68,  .94, -45],
 [ 330, 218,164, 47,  .35, -35]
].map(([x,y,a,b,r,d])=>({
 x,y,d,xx:Math.cos(r)/a,xy:Math.sin(r)/a,yx:-Math.sin(r)/b,yy:Math.cos(r)/b
}))
const levels=[0,10,20,40,60,90,120,160]
const palette=['#e6d4a1','#b9bc92','#75a694','#3c8077','#235c5d','#173e46','#102d36','#0a1c26']
export const depthKey=levels.map((depth,i)=>[depth,palette[i]])
const rgb=palette.map(hex=>new T.Vector3(...hex.slice(1).match(/../g).map(s=>parseInt(s,16)/255)))

// Use the same linear noise samples for sounding figures and contour lines.
// Coordinates point to texel centres, including across a repeating edge.
function sounder(bytes){
 function n(x,y,ch=0){
  const i=Math.floor(x),j=Math.floor(y)
  let u=x-i,v=y-j
  u=u*u*(3-2*u);v=v*v*(3-2*v)
  const lo=(j&255)*1024,hi=((j+1)&255)*1024,l=(i&255)*4+ch,r=((i+1)&255)*4+ch
  return ((bytes[lo+l]*(1-u)+bytes[lo+r]*u)*(1-v)+(bytes[hi+l]*(1-u)+bytes[hi+r]*u)*v)/255-.5
 }
 return (x,y)=>{
  const warp=c=>55*n(x/126,y/126,c)+17*n(x/51,y/51,c)+5*n(x/19,y/19,c)
  const a=x+warp(0),b=y+warp(1)
  const u=a+.57*b,v=b-.57*a
  let h=47+70*n(u/360,v/280,2)+48*n(u/195,v/122,1)+20*n(a/77,b/86,0)+7*n(u/46,v/23,2)
  const ocean=T.MathUtils.smoothstep(Math.hypot(x,y),350,850)
  h+=ocean*(55+112*n(a/1250,b/980,0)-.38*h)
  for(const f of features){
   const dx=a-f.x,dy=b-f.y
   h+=f.d*Math.exp(-((dx*f.xx+dy*f.xy)**2+(dx*f.yx+dy*f.yy)**2))
  }
  return Math.round(5+Math.max(h-5,0)+Math.log1p(Math.exp(-Math.abs(h-5)*.2))*5)
 }
}

export function atlasSurface(renderer,U,meteo){
 const camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const uniforms={
  grain:U.tex,colors:{value:rgb},view:{value:new T.Vector4()},fade:{value:0},
  time:U.t,daylight:U.lightMix,wind:U.windRate,drift:U.drift,chart:{value:1},
  sites:{value:features.map(f=>new T.Vector3(f.x,f.y,f.d))},
  axes:{value:features.map(f=>new T.Vector4(f.xx,f.xy,f.yx,f.yy))}
 }
 const sheet=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  transparent:true,depthTest:false,depthWrite:false,uniforms,
  vertexShader:`
   varying vec2 screen;
   void main(){screen=uv-.5;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`
   uniform sampler2D grain;
   uniform vec4 view;
   uniform vec3 colors[${levels.length}],sites[${features.length}];
   uniform vec4 axes[${features.length}];
   uniform float fade,time,chart;
   uniform vec2 wind,drift;
   uniform vec3 daylight;
   varying vec2 screen;
   // Interpolate after conversion to float. Hardware filtering on the
   // byte noise texture quantises shallow gradients into visible steps.
   vec3 atCell(ivec2 cell){
    return texelFetch(grain,cell & ivec2(255),0).rgb;
   }
   vec3 n(vec2 p){
    ivec2 i=ivec2(floor(p));
    vec2 a=smoothstep(vec2(0.),vec2(1.),fract(p));
    return mix(mix(atCell(i),atCell(i+ivec2(1,0)),a.x),
               mix(atCell(i+ivec2(0,1)),atCell(i+ivec2(1,1)),a.x),a.y)-.5;
   }
   float sounding(vec2 p){
    vec2 q=p+55.*n(p/126.).xy+17.*n(p/51.).xy+5.*n(p/19.).xy;
    vec2 uv=mat2(1.,-.57,.57,1.)*q;
    float h=47.+70.*n(uv/vec2(360.,280.)).z+48.*n(uv/vec2(195.,122.)).y
               +20.*n(q/vec2(77.,86.)).x+7.*n(uv/vec2(46.,23.)).z;
    h+=smoothstep(350.,850.,length(p))*(55.+112.*n(q/vec2(1250.,980.)).x-.38*h);
    for(int i=0;i<${features.length};i++){
     vec2 d=q-sites[i].xy;
     vec2 r=vec2(dot(d,axes[i].xy),dot(d,axes[i].zw));
     h+=sites[i].z*exp(-dot(r,r));
    }
    return 5.+5.*log(1.+exp(.2*(h-5.)));
   }
   // Analytic slopes for the small rocky features avoid two-pixel blocks
   // from screen-space differences as the ship moves under the chart.
   vec2 slopeAt(vec2 p){
    ivec2 i=ivec2(floor(p));
    vec2 f=fract(p),u=f*f*(3.-2.*f);
    float a=atCell(i).r,b=atCell(i+ivec2(1,0)).r;
    float c=atCell(i+ivec2(0,1)).r,d=atCell(i+ivec2(1,1)).r;
    return 6.*f*(1.-f)*vec2(mix(b-a,d-c,u.y),mix(c-a,d-b,u.x));
   }
   float isobath(float z,float spacing,float width){
    float delta=abs(fract(z/spacing+.5)-.5)*spacing;
    float pixel=max(fwidth(z),.0001);
    return (1.-smoothstep(0.,width,delta/pixel))*(1.-smoothstep(.16,.43,pixel/spacing));
   }
   // Two crossing trains of wind ripples. Only the surface reflection
   // moves, so a contour remains fixed under the cursor in rough weather.
   vec3 water(vec2 p,float metres,vec3 bed){
    float chop=clamp(length(wind)*.27,0.,1.);
    vec2 st=mat2(.96,.28,-.28,.96)*(p-.18*vec2(drift.x,-drift.y));
    float phase=time*.72;
    vec2 swell=texture2D(grain,(st/vec2(18.,7.)-vec2(0.,phase*.21))/256.).rg-.5;
    vec2 first=texture2D(grain,(st/vec2(4.5,1.18)+swell*1.3-vec2(.05,.84)*phase)/256.).rg;
    vec2 second=texture2D(grain,((st+.29*st.yx)/vec2(2.3,.55)+swell*1.9-vec2(.12,1.4)*phase)/256.).gb;
    float crest=dot(first+second,vec2(.32,.18));
    float gleam=smoothstep(.59,.87,crest+.11*swell.y);
    float patchiness=.52+.48*n(p/82.).r;
    float light=.43+.57*daylight.x+.36*daylight.y;
    vec3 sky=mix(vec3(.79,.92,.90),vec3(1.,.82,.59),daylight.y);
    float sheen=exp(-4.*length((screen-vec2(.29,.3))*vec2(1.35,1.)));
    float reflection=light*patchiness*(.22+.8*sheen)*(.7+.3*chop);
    float clarity=1.-smoothstep(.5,3.,metres);
    return bed+sky*reflection*(.06+.11*swell.x+clarity*(.22*(crest-.5)+.72*gleam));
   }
   void main(){
    vec2 world=view.xy+screen*vec2(view.w,1.)*view.z;
    float z=sounding(world);
    vec3 color=colors[0];
    ${levels.slice(1).map((d,i)=>'color=mix(color,colors['+(i+1)+'],clamp((z-'+levels[i]+'.)/'+(d-levels[i])+'.,0.,1.));').join('\n')}
    // Hillshade the finer ridges separately so the isobaths stay legible.
    mat2 rock=mat2(.81,-.59,.59,.81);
    vec2 r=world*rock;
    float metres=length(dFdy(world));
    vec2 slope=vec2(dFdx(z),dFdy(z))/metres;
    slope+=rock*(vec2(.20,.105)*slopeAt(r/vec2(13.,23.)));
    slope+=.135*slopeAt(world/8.);
    slope+=.116*rock*slopeAt(r/3.8)*(1.-smoothstep(1.,3.8,metres));
    slope+=.104*slopeAt(world/1.65)*(1.-smoothstep(.5,1.65,metres));
    vec3 normal=normalize(vec3(slope*.89,1.));
    float hill=dot(normal,normalize(vec3(-.76,.82,.73)));
    color*=.76+.49*hill;
    color+=vec3(.10,.13,.10)*max(0.,hill-.6);
    color=water(world,metres,color);
    float major=isobath(z,20.,1.25);
    float middle=isobath(z,10.,1.0)*(1.-smoothstep(550.,1360.,view.z));
    vec3 ink=mix(vec3(.02,.19,.17),vec3(.74,.86,.77),smoothstep(22.,60.,z));
    color=mix(color,ink,chart*max(.145*middle,.40*major));
    color+=.014*(texture2D(grain,gl_FragCoord.xy/256.).bbb-.5);
    float vignette=smoothstep(.18,.74,length(screen));
    float margin=smoothstep(.31,.51,abs(screen.y));
    color=mix(color,vec3(.016,.055,.066),.21*vignette+.63*margin);
    gl_FragColor=vec4(color,fade);
   }`
 }))
 sheet.frustumCulled=false
 let drawRain
 return {
  depth:sounder(U.tex.value.image.data),
  draw(x,d,span,blend,chart,weather){
   uniforms.chart.value=chart?1:0
   uniforms.view.value.set(x,d,span,innerWidth/innerHeight)
   uniforms.fade.value=blend
   const clear=renderer.autoClear
   renderer.autoClear=false
   renderer.render(sheet,camera)
   if(weather){
    drawRain??=atlasRain(U,meteo,uniforms.view,uniforms.fade)
    drawRain(renderer,camera)
   }
   renderer.autoClear=clear
  }
 }
}
