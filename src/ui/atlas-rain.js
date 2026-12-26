import * as T from 'three'
import {colors,rainField} from '../weather/meteo.js'

// Upload the twelve weather masks once. A single draw call stretches and
// rotates all visible cells, using the exact transforms used by localBand.
export function atlasRain(U,meteo,view,fade){
 const {levels,size,count,half}=rainField
 const tiles=new T.DataArrayTexture(levels,size,size,count)
 tiles.format=T.RedFormat
 tiles.minFilter=tiles.magFilter=T.LinearFilter
 tiles.needsUpdate=true
 const plane=new T.PlaneGeometry(2,2)
 const geo=new T.InstancedBufferGeometry()
 geo.setIndex(plane.index)
 geo.setAttribute('position',plane.attributes.position)
 geo.setAttribute('uv',plane.attributes.uv)
 const capacity=128
 const centers=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage)
 const axes=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
 geo.setAttribute('cellCenter',centers)
 geo.setAttribute('cellAxes',axes)
 const material=new T.ShaderMaterial({
  uniforms:{tiles:{value:tiles},view,fade,clearSky:U.clearSky,
   palette:{value:colors.map(hex=>new T.Color(hex).convertLinearToSRGB())}},
  transparent:true,depthWrite:false,depthTest:false,
  vertexShader:`
   uniform vec4 view;
   attribute vec3 cellCenter;
   attribute vec4 cellAxes;
   varying vec3 coord;
   void main(){
    vec2 metres=cellCenter.xy+cellAxes.xy*position.x+cellAxes.zw*position.y;
    gl_Position=vec4(2.*metres/(view.z*vec2(view.w,1.)),0.,1.);
    coord=vec3(uv.x,1.-uv.y,cellCenter.z);
   }`,
  fragmentShader:`
   uniform highp sampler2DArray tiles;
   uniform float fade,clearSky;
   uniform vec3 palette[${colors.length}];
   varying vec3 coord;
   void main(){
    float q=texture(tiles,coord).r;
    if(q<${rainField.cutoff})discard;
    float wet=(1.-clearSky)*fade;
    float level=clamp(q*${colors.length}.-.5,0.,${colors.length-1}.);
    int key=int(level);
    vec3 echo=mix(palette[key],palette[min(key+1,${colors.length-1})],fract(level));
    gl_FragColor=vec4(echo,wet*min(1.,q*4.)*(.4+.23*q));
   }`
 })
 const mesh=new T.Mesh(geo,material)
 mesh.frustumCulled=false
 return (renderer,camera)=>{
  if(U.clearSky.value>=.99)return
  const {x,y,z,w}=view.value
  let i=0
  meteo.visibleCells(x,y,z*w,z,b=>{
   if(i===capacity)return
   centers.setXYZ(i,b.x-x,b.d-y,b.id)
   axes.setXYZW(i,half*b.c*b.sx,half*b.s*b.sx,-half*b.s*b.sy,half*b.c*b.sy)
   i++
  })
  if(!i)return
  geo.instanceCount=i
  centers.needsUpdate=axes.needsUpdate=true
  renderer.render(mesh,camera)
 }
}
