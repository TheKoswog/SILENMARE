import * as T from 'three'
import {hullBeam,railTop} from '../ship/hull-profile.js'
import {breaches,drawdown,vortexMotion,strikeGap,impactTime} from './vortex.js'

const V=T.Vector3,{cos,sin,PI}=Math,TAU=2*PI
const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)

// The grain follows the skin as the arms flex. Broad, cool sky reflections
// over a second, sharp wet highlight keep the anatomy legible at night.
function skin(U){
 return new T.ShaderMaterial({
  uniforms:{grain:U.tex,lightMix:U.lightMix,flash:U.flash,deckLights:U.deckLights,lampColor:U.lampColor},
  vertexShader:`
   attribute vec3 pigment;
   varying vec3 facing,pos,tint;
   varying vec2 st;
   void main(){
    vec4 p=vec4(position,1.);
    vec3 n=normal;
    #ifdef USE_INSTANCING
     p=instanceMatrix*p;
     n=mat3(instanceMatrix)*n;
    #endif
    p=modelMatrix*p;
    pos=p.xyz;facing=mat3(modelMatrix)*n;st=uv;tint=pigment;
    gl_Position=projectionMatrix*viewMatrix*p;
   }`,
  fragmentShader:`
   uniform sampler2D grain;
   uniform vec3 lightMix;
   uniform float flash;
   uniform vec4 deckLights[8];
   uniform vec3 lampColor[8];
   varying vec3 facing,pos,tint;
   varying vec2 st;
   vec4 fleck(vec2 u){return texture2D(grain,u/256.)-.5;}
   void main(){
    vec4 broad=fleck(st*1.7),fold=fleck(st*vec2(5.,9.)+broad.xy*2.);
    vec4 pore=fleck(st*34.+fold.xz*1.5);
    float groove=sin(st.x*8.+broad.y*5.+fold.x*1.7);
    float glass=step(tint.r,0.);
    vec3 dye=abs(tint);
    float relief=(.26*fold.w+.31*broad.x+.16*pore.x+.073*groove)*(1.-.9*glass);
    vec3 N=normalize(facing+(.235*fold.rgb+.24*pore.rgb+.108*broad.xyz)*(1.-.94*glass));
    vec3 E=normalize(cameraPosition-pos);
    vec3 L=normalize(vec3(-.52,.64,-.42));
    float rim=pow(1.-max(0.,dot(N,E)),3.);
    vec3 R=reflect(-E,N);
    float h=max(0.,dot(R,L));
    float sky=smoothstep(-.04,.8,R.y);
    float sun=dot(lightMix,vec3(1.,.71,.29));
    float high=pow(h,94.)+.31*pow(h,12.);
    vec3 glint=vec3(.68,.85,1.)*(.88*high+(.12+.38*rim)*sky);
    // Cool, mottled hide with a warmer blood supply under the ridges.
    float spot=smoothstep(.15,.45,broad.g+.34*fold.z+.18*pore.y);
    float hide=(1.-glass)*smoothstep(.025,.094,dye.b-dye.g+.036);
    dye*=mix(vec3(1.),mix(vec3(.72,.86,1.01),vec3(1.16,.97,.84),spot),hide);
    vec3 base=dye*(.58+.36*max(0.,dot(N,L))+.19*N.y+relief);
    float wet=max(glass,smoothstep(.05,.27,dye.r));
    vec3 c=base*(1.-.31*smoothstep(.19,.44,broad.z+fold.w*.61))+glint*wet+vec3(.083,.033,.021)*rim;
    c+=glass*(.17*dye+vec3(.32,.43,.54)*pow(max(R.y,0.),11.)+vec3(.7,.82,.91)*pow(h,235.));
    c*=.22+.78*smoothstep(-13.,-1.9,pos.y);
    c*=vec3(.67,.77,.88)+sun*vec3(.4,.30,.19)+.75*flash;
    // Warm bridge lamps and cold work lamps travel with the pitching deck.
    // Use the same world-space positions and engine supply as the wet hull.
    for(int i=0;i<8;i++){
     vec3 delta=deckLights[i].xyz-pos;
     float d2=dot(delta,delta);
     if(d2>100.||deckLights[i].w<.01)continue;
     vec3 dir=delta*inversesqrt(d2+.001);
     float spill=max(0.,dot(N,dir));
     float shine=pow(max(0.,dot(R,dir)),47.);
     c+=lampColor[i]*(.78*dye*spill+.29*wet*shine)*deckLights[i].w*
       (1.-smoothstep(27.,100.,d2))/(d2+3.);
    }
    c=mix(c,vec3(.16,.25,.32)*(.47+sun*.57),smoothstep(12.,120.,distance(cameraPosition,pos))*.47);
    gl_FragColor=vec4(c,1.);
   }`
 })
}

// Connected rings with a closed seam. Each row can also be the profile of
// a suction cup, a tooth or a fold of tissue in the throat.
function surface(rows,segments,count=1,reverse=false){
 const g=new T.BufferGeometry(),idx=[]
 const size=(rows+1)*(segments+1)*count
 for(const name of ['position','normal','pigment','uv']){
  const n=name==='uv'?2:3
  g.setAttribute(name,new T.BufferAttribute(new Float32Array(size*n),n))
 }
 for(let k=0;k<count;k++)for(let i=0;i<rows;i++)for(let j=0;j<segments;j++){
  const a=((rows+1)*k+i)*(segments+1)+j,b=a+segments+1
  if(reverse)idx.push(a,b,a+1,b,b+1,a+1)
  else idx.push(a,a+1,b,b,a+1,b+1)
 }
 g.setIndex(idx)
 return g
}

function sucker(){
 const path=[[.66,-.39,.22],[.87,.04,.42],[1,.25,.62],[.98,.44,.91],[.82,.56,1],
  [.67,.51,.81],[.54,.34,.46],[.48,.17,.23],[.33,.13,.15],[.21,.22,.29],[0,.24,.14]]
 const g=surface(path.length-1,14),{position,pigment,uv}=g.attributes
 path.forEach(([r,y,c],i)=>{
  for(let j=0;j<=14;j++){
   const a=TAU*j/14,k=i*15+j
   position.setXYZ(k,r*cos(a),y+.045*cos(7*a),-r*sin(a))
   pigment.setXYZ(k,c*.91,c*.65,c*.5);uv.setXY(k,j*.19,i*.15)
  }
 })
 g.computeVertexNormals()
 return g
}

function jaws(root,material){
 const mouth=new T.Group()
 root.add(mouth)
 const path=[[22,-16,.1],[20,-8,.17],[18,-3,.23],[16.7,-.8,.31],[16.2,.1,.42],
  [15.6,.6,.33],[15.2,1,.48],[14.3,1.3,.58],[13.7,.9,.44],[13.2,.25,.34],
  [12.9,-1.5,.23],[12.25,-2.1,.42],[11.3,-2.25,.36],[10.8,-3.5,.26],
  [10.3,-6,.16],[9.6,-6.65,.32],[8.4,-6.4,.22],[7.5,-8.1,.13],
  [6.9,-10,.08],[5.8,-10.4,.14],[4.3,-13,.03],[0,-16,0]]
 const g=surface(path.length-1,384,1,true)
 const {position,pigment,uv}=g.attributes
 // The ridges, sockets and gums all follow the same asymmetrical bite.
 const outline=a=>1+.047*cos(2*a+.39)+.039*sin(3*a)+.021*sin(7*a-.62)+.011*sin(17*a)
 const crest=a=>.85*cos(3*a+.71)+.46*sin(7*a)+.24*sin(13*a)
 path.forEach(([r,y,c],i)=>{
  for(let j=0;j<=384;j++){
   const a=TAU*j/384,k=i*385+j
   const tendon=sin(29*a+i*.39+1.62*sin(9*a))+.46*sin(73*a+i*.42)
   const R=r*(outline(a)+.013*tendon)
   const h=y+crest(a)+.24*tendon
   position.setXYZ(k,R*cos(a),h,R*sin(a))
   const v=c*(.91+.13*tendon+.09*cos(a*17))
   const skin=1-smooth(4,10,i)
   pigment.setXYZ(k,v*(1-.23*skin),v*(.31+.14*skin),v*(.28+.25*skin))
   uv.setXY(k,a*14,i*1.2)
  }
 })
 g.computeVertexNormals()
 mouth.add(new T.Mesh(g,material))
 // Keep a rest pose for the tissue and each row of teeth. A contraction
 // travels down the throat, leaving the submerged mantle at full size.
 const rings=[]
 function ring(geometry,start,end,depth,tooth=false){
  const p=geometry.attributes.position
  const rest=p.array.slice(start*3,end*3)
  const offsets=new Float32Array(end-start)
  for(let i=start;i<end;i++){
   const a=Math.atan2(p.getZ(i),p.getX(i))
   offsets[i-start]=.12*sin(3*a)+.064*sin(7*a+depth)
  }
  rings.push({p,start,end,rest,offsets,depth,tooth})
 }
 for(let i=0;i<path.length;i++)ring(g,i*385,(i+1)*385,i)
 // Staggered recurved dentition. Each row curves back towards the gullet.
 for(let row=0;row<3;row++){
  const count=[42,33,26][row],teeth=surface(8,9,count)
  const {position,pigment,uv}=teeth.attributes
  for(let i=0;i<count;i++){
   const a=TAU*(i+.37*row+.16*sin(i*83))/count
   const base=[13.97,11.91,8.95][row]*outline(a)
   const fang=Math.pow(.5+.5*cos(6*a+.42),3)
   const size=(1-.18*row)*(3.06+1.86*fang+.61*cos(13*i)+.67*sin(37*i))
   const h=[-.27,-3.12,-7.27][row]+crest(a)
   for(let p=0;p<=8;p++)for(let j=0;j<=9;j++){
    const f=p/8,q=TAU*j/9,k=(i*9+p)*10+j
    const w=(.64+.15*fang-.09*row)*Math.pow(1-f,.78)*(.94+.09*sin(i*19))
    const r=base-size*(.32*f+.47*f*f)+w*cos(q)
    const side=-w*sin(q)+(.59*sin(18*i)+.26*cos(3*a))*f*f
    position.setXYZ(k,r*cos(a)-side*sin(a),h+size*(1.35*f-.71*f*f)+w*.5*cos(q),r*sin(a)+side*cos(a))
    const c=(.38+.46*smooth(0,.71,f)+.055*cos(q*3))*(1-row*.19)
    pigment.setXYZ(k,c,c*(.57+.36*f),c*(.42+.42*f));uv.setXY(k,q*.46,p*.55)
   }
  }
  teeth.computeVertexNormals()
  ring(teeth,0,position.count,7+row*4,true)
  mouth.add(new T.Mesh(teeth,material))
 }
 let resting=true
 mouth.flex=grip=>{
  if(grip<3&&resting)return
  resting=grip<3
  for(const {p,start,end,rest,offsets,depth,tooth} of rings){
   const muscle=smooth(2,7,depth)
   const delay=Math.max(0,depth-7)*.081
   const gulp=smooth(3.12,4.68,grip-delay)*(1-smooth(4.72,5.93,grip-delay))
   for(let i=start;i<end;i++){
    const k=(i-start)*3,dt=grip-offsets[i-start]
    const close=smooth(6.23,7.86,dt-delay)
    const snap=smooth(5.08,5.64,dt-delay)*(1-smooth(5.64,6.17,dt-delay))
    const squeeze=(.12*snap+.96*close)*muscle
    const scale=1+muscle*.084*gulp-squeeze
    // Hinge the tips down as the gum rolls in over the stern.
    const tip=tooth?Math.floor(i%90/10)/8:0
    const radius=scale*(1+tip*(.11*gulp-.16*snap-.28*close))
    // Lateral muscles cinch against the hull before the longer axis folds.
    const pinch=muscle*(.24*snap+.55*smooth(5.98,6.89,dt-delay)*(1-close))
    const fold=close*(2.73*Math.sin(depth*.62-1.33)-offsets[i-start]*5)
    const y=rest[k+1]+muscle*(1.86*snap+3.9*close-.78*gulp+fold)-tip*(1.52*snap+4.23*close)
    p.setXYZ(i,rest[k]*radius*(1+.14*pinch),y,rest[k+2]*radius*(1-pinch))
   }
   p.needsUpdate=true
  }
  for(const m of mouth.children)m.geometry.computeVertexNormals()
 }
 return mouth
}

// Replace two patches of the mantle with eye sockets. The outer edge
// uses the mantle's actual vertex indices, including while the jaw tilts.
function eyeSockets(g,n){
 const sites=[27,n-27],stride=n+1
 const halfWidth=10,halfHeight=6,row=8
 const count=4*(halfWidth+halfHeight)
 // Width, height, relief and pigment. A negative pigment selects the
 // wet corneal highlight in the skin shader.
 const profile=[
  [4.55,3.1,-.2,.205],[3.94,2.61,.08,.245],[3.48,2.26,.36,.31],
  [3.14,2.05,.4,.23],[2.89,1.84,.16,.16],[2.62,1.68,.53,.33],
  [2.34,1.46,.64,.32],[2.06,1.29,.41,.13],[1.92,1.16,.19,.042],
  [1.87,1.13,.29,-.07],[1.66,1.02,.49,-.42],[1.55,.98,.62,-.69],
  [1.43,.85,.7,-.84],[1.28,.52,.79,-.55],[1.16,.28,.87,-.31],
  [1.08,.22,.9,-.012],[.55,.15,.96,-.009],[0,0,.98,-.012]]
 const start=g.attributes.position.count,indices=[]
 for(let k=0;k<g.index.count;k+=6){
  const a=g.index.getX(k),i=Math.floor(a/stride),j=a%stride
  if(i>=row-halfHeight&&i<row+halfHeight&&sites.some(c=>j>=c-halfWidth&&j<c+halfWidth))continue
  for(let b=0;b<6;b++)indices.push(g.index.getX(k+b))
 }
 for(const [name,attr] of Object.entries(g.attributes)){
  const data=new Float32Array((start+2*profile.length*count)*attr.itemSize)
  data.set(attr.array)
  g.setAttribute(name,new T.BufferAttribute(data,attr.itemSize))
 }
 const {position,pigment,uv}=g.attributes
 const rim=[]
 let u=-halfWidth,v=0
 for(const [du,dv,len] of [[0,-1,halfHeight],[1,0,2*halfWidth],[0,1,2*halfHeight],[-1,0,2*halfWidth],[0,-1,halfHeight]]){
  for(let j=0;j<len;j++){
   rim.push((row+v)*stride+u)
   u+=du;v+=dv
  }
 }
 const rest=[]
 for(let i=0;i<profile.length;i++){
  const [w,h,d,c]=profile[i]
  for(let j=0;j<count;j++){
   const a=TAU*j/count,t=sin(a),stria=sin(a*27+.32*i)*.19+.12*sin(a*21)+.07*cos(13*a-i)
   const bump=c>0?.25*stria+.07*cos(5*a+.44*i):0
   rest.push(new V((w+bump)*cos(a),(h+bump)*t,d+bump+(c>0?.56*Math.max(0,t):0)))
   for(const [eye,site] of sites.entries()){
    const base=start+(eye*profile.length+i)*count,k=base+j,next=(j+1)%count
    const prev=i? k-count:rim[j]+site,other=i?base+next-count:rim[next]+site
    indices.push(prev,other,k,k,other,base+next)
    const val=c*(.78+stria+.13*cos(7*a))*(1-.32*Math.max(0,t))
    if(c>0)pigment.setXYZ(k,c,c*.55,c*.65)
    else pigment.setXYZ(k,val,-.61*val,-.34*val)
    uv.setXY(k,6*a,i*.58)
   }
  }
 }
 g.setIndex(indices)
 const centre=new V(),normal=new V(),across=new V(),up=new V(),p=new V(),edge=new V()
 return (age,plunge)=>{
  const blink=Math.pow(Math.max(0,cos(1.24*age+.7)),44)
  for(const [eye,site] of sites.entries()){
   // Follow the cheek at the same material coordinates, smoothing out
   // the short wrinkles so that the eyeball doesn't vibrate with them.
   centre.set(0,0,0)
   for(let j=-4;j<=4;j++)centre.add(p.fromBufferAttribute(position,row*stride+site+j))
   centre.multiplyScalar(1/9)
   const a=Math.atan2(centre.z,centre.x)
   across.set(sin(a),0,-cos(a))
   normal.set(cos(a),.56,sin(a)).normalize()
   up.crossVectors(normal,across)
   for(let k=0;k<rest.length;k++){
    const r=rest[k],layer=Math.floor(k/count)
    const lid=1-smooth(0,8,layer)*(.56*blink+.38*plunge)
    p.copy(centre).addScaledVector(across,r.x).addScaledVector(up,r.y*lid)
     .addScaledVector(normal,r.z*lid+.35)
    if(layer<4)p.lerp(edge.fromBufferAttribute(position,rim[k%count]+site),.82*(1-smooth(-.5,4,layer)))
    position.setXYZ(start+eye*rest.length+k,p.x,p.y,p.z)
   }
  }
 }
}

// A continuous skirt of muscle spans the bases of the arms. Sample the
// moving gum seam in creature space so the web follows both tilt and bite.
function mantle(root,mouth,arms,material){
 const rows=17,n=192,g=surface(rows,n)
 const fitEyes=eyeSockets(g,n)
 const {position,pigment,uv}=g.attributes
 const edge=mouth.children[0].geometry.attributes.position
 const base=new V(),axes=arms.map(()=>new V())
 const mesh=new T.Mesh(g,material)
 mesh.name='Mantle'
 mesh.frustumCulled=false;root.add(mesh)
 position.setUsage(T.DynamicDrawUsage)
 for(let i=0;i<=rows;i++)for(let j=0;j<=n;j++){
  const a=TAU*j/n,u=i/rows,k=i*(n+1)+j
  const d=.98+.11*cos(9*a)+.065*sin(32*a+7*u)+.048*sin(65*a+u)
  const c=d*(.34-.10*u)
  pigment.setXYZ(k,c,c*.565,c*.67)
  uv.setXY(k,19*a,22*u)
 }
 return (age,rise,grip,plunge)=>{
  mesh.visible=rise>.21
  if(!mesh.visible)return
  mouth.updateMatrix()
  arms.forEach(({knots,mesh},i)=>{
   const p=knots[2],r=Math.max(.1,Math.hypot(p.x,p.z))
   axes[i].set(p.x/r,mesh.visible?smooth(-13,-2,p.y):0,p.z/r)
  })
  for(let j=0;j<=n;j++){
   base.fromBufferAttribute(edge,5*385+j*2).applyMatrix4(mouth.matrix)
   const r=Math.hypot(base.x,base.z),x=base.x/r,z=base.z/r
   const a=TAU*j/n
   let ridge=0
   for(const axis of axes){
    const dot=x*axis.x+z*axis.z
    ridge=Math.max(ridge,axis.y*smooth(.92,1,dot)**2)
   }
   for(let i=0;i<=rows;i++){
    const u=i/rows,phase=age*1.8-7*u+4*a
    const pulse=smooth(4.91,5.68,grip+u*.52)*(1-smooth(5.71,6.3,grip+u*.52))
    const span=u*(10.2+2.8*ridge+1.15*sin(5*a+2*u))
    const tendon=sin(27*a+1.5*sin(phase))*.55+.32*cos(49*a-5*u)+.19*sin(91*a+2*u)
    const cheek=smooth(.89,1,.639*x+.769*Math.abs(z))
    const pad=(2.15+2.9*cheek+ridge*(1.58+.58*sin(phase)+pulse*1.2)+tendon)*sin(PI*u)
    const h=base.y-.21+pad-u*u*(13-2*ridge)-plunge*u*6
    position.setXYZ(i*(n+1)+j,x*(r+span-.31),h,z*(r+span-.31))
   }
  }
  fitEyes(age,plunge)
  position.needsUpdate=true;g.computeVertexNormals()
 }
}

// Local contact surfaces. Keep the jib narrow, leaving
// room for the wrist to fold onto the deck on either side.
const fenders=[-13,-10,-7,-4,1,4,7]
function beam(z,y){
 const w=hullBeam(z,y)
 if(y>.93&&y<2.64){
  for(const f of fenders)if(Math.abs(z-f)<.57)return w+.255
 }
 return w+.035
}
const jibTop=z=>5.87+.12*Math.min(11.05,-z-.7)
function clearHull(p,r){
 if(p.y< -3-r||p.y>10.7+r||Math.abs(p.x)>3.5+r||p.z< -24-r||p.z>10.1+r)return
 const z=p.z,sign=p.x<0?-1:1
 const half=beam(z,p.y),rail=railTop(z)
 const bottom=p.y< -1.6
 const x=Math.abs(p.x)-half,y=bottom?-3-p.y:p.y-rail
 if(x<r&&y<r){
  if(x>0&&y>0){
   const d=Math.hypot(x,y)
   if(d<r){
    p.x=sign*(half+x*r/d)
    p.y=bottom?-3-y*r/d:rail+y*r/d
   }
  }else if(y>x)p.y=bottom?-3-r:rail+r
  else p.x=sign*(half+r)
 }
 if(p.y<2.4)return
 // Project onto a fitting's nearest exposed face. A glancing contact
 // slides along its side instead of jumping up over the entire fitting.
 function fitting(lo,hi,width,top){
  const dx=Math.abs(p.x)-width,dz=Math.max(lo-z,z-hi),dy=p.y-top
  if(dx>=r||dz>=r||dy>=r)return
  if(dy>=dx&&dy>=dz)p.y=top+r
  else if(dx>=dz)p.x=sign*(width+r)
  else p.z=z<lo+(hi-lo)*.5?lo-r:hi+r
 }
 fitting(-21.52,-21.28,.11,5.42)
 fitting(-19.9,-18.8,1.4,3.94)
 fitting(-15.7,-14.3,2.65,7.3)
 fitting(-14.34,-2.29,1.8,3.45)
 fitting(-12,-.27,.43,jibTop(z))
 fitting(.6,7.36,2.66,7.42)
 fitting(.6,5.4,1.52,10.7)
}

// A continuous spiral around the cross-section of the moving ship. The
// middle wrist makes two turns with the second landing aft of the first.
// The other wrists close on the narrower foredeck and transom.
function windArm(knots,arm,side,turns,gate,phase,flank,clearance,toHull,tow){
 const waist=arm===1
 const start=12,last=knots.length-1
 for(let j=start;j<=last;j++){
  const s=(j-start)/(last-start),turn=s*turns
  const u=j/last
  const loose=(1-smooth(0,.45,turns))*s
  const r=gripRadius(u)*.72+.02+loose*(4+1.6*sin(phase-4*s))
  const a=turn*TAU-.18,dx=cos(a),dy=sin(a)
  const z=waist?-12.73+5.33*turn-.36*dx:arm===0?-19.9+2.45*turn:8.54+.12*dx
  const top=railTop(z)
  // The girth presses against the rail, then rises over the central
  // boom only. The narrow stern coil sits aft of the wheelhouse.
  const arch=waist?jibTop(z)-top:0
  const y=(top-3)*.5+((top+3)*.5+r)*dy/Math.sqrt(.55+.45*dy*dy)+arch*Math.pow(Math.max(0,dy),4)
  const x=(hullBeam(z,y)+r)*dx/Math.sqrt(.46+.54*dx*dx)
  const wave=.076*sin(phase-7*turn)
  const p=knots[j].set(side*(x+wave),y+wave,z+.07*cos(phase*.57-4*turn))
  p.x+=side*loose*4
  p.y+=loose*(4+2*sin(phase-3*s))
  p.applyMatrix4(toHull)
  p.y-=(1-gate)*33
 }
 const rail=knots[start]
 for(let j=0;j<start;j++){
  const s=j/start,bow=sin(PI*s)
  const p=knots[j]
  // Keep a long, curved shoulder outside the cheek. Turn upwards as
  // the arm arrives alongside, matching the tangent of the first coil.
  const approach=smooth(.05,1,s)
  p.x=T.MathUtils.lerp(clearance+4,rail.x,approach)+bow*(arm===0?3.1:1.2)
  p.z=T.MathUtils.lerp(flank+3*sin(phase),rail.z,approach)+bow*3*sin(phase*.64)
  p.y=T.MathUtils.lerp(-13,rail.y,s)+bow*bow*(4.68+1.65*sin(phase-s*4)+3*tow)
  // Keep the elbow outside the hull on the way up. A side-on pull is
  // visible above the wash even when the ship is lifted clear of the sea.
  const flare=bow*bow*side*(arm===2?8.3:5.5)*(.8+.3*sin(phase*.84+3*s))
  p.x+=flare*toHull.elements[0]
  p.z+=flare*toHull.elements[2]
 }
}
const gripRadius=u=>.07+2.32*(1-Math.pow(u,2.17))

// Sparse samples of the loaded wrists drive soft contact shadows, including
// the shaded side of the hull where the sun's shadow map cannot help.
export const gripShadows={
 gripCount:{value:0},
 gripPoints:{value:Array.from({length:48},()=>new T.Vector4())}
}
const sides=20
function limb(root,material,index){
 const steps=index===7?160:80
 const geo=surface(steps,sides),mesh=new T.Mesh(geo,material)
 const {position,normal,uv,pigment}=geo.attributes
 for(const attr of [position,normal])attr.setUsage(T.DynamicDrawUsage)
 mesh.frustumCulled=false
 mesh.castShadow=index>=6
 root.add(mesh)
 const knots=Array.from({length:11},()=>new V())
 const curve=new T.CatmullRomCurve3(knots)
 const coil=index>=6?new T.CatmullRomCurve3(Array.from({length:49},()=>new V())):null
 const path=Array.from({length:steps+1},()=>new V())
 const relaxed=path.map(()=>new V())
 const up=new V(),cross=new V(),tangent=new V(),out=new V(),across=new V(),centre=new V(),cupEdge=new V()
 const basis=new T.Matrix4(),scale=new V(),contact=new V(),cupTest=new V()
 const twist=u=>index<6?0:1.71*cos(5.2*u+index*2.1)+.48
 for(let i=0;i<=steps;i++)for(let j=0;j<=sides;j++){
  const k=i*(sides+1)+j,q=j*TAU/sides
  const flush=smooth(.41,.98,cos(q-twist(i/steps)))
  const mantle=.91+.12*cos(5*q+.15*i)+.09*cos(9*q-.09*i)
  pigment.setXYZ(k,(.28+.39*flush)*mantle,(.156+.21*flush)*mantle,(.175+.14*flush)*mantle)
  uv.setXY(k,q*2.7,i*.77)
 }
 function bend(cups,time,clearance,world,breach,gate,mouth,toHull,fromHull,carry){
  const winding=carry!==undefined
  const spine=winding?coil:curve
  // Constrain the entire sweep, not just the control points. A curled tip
  // can otherwise overshoot the gums between two safe knots.
  const width=index<6?3.85+.59*cos(7*index):2.97
  function constrain(p,i){
   const distance=Math.hypot(p.x,p.z)
   const padding=winding?1.26*gripRadius(i/steps):1.49*width*(1-Math.pow(i/steps,1.27))
   const limit=clearance+padding
   if(index<6&&distance<limit){
    const s=limit/Math.max(.001,distance)
    p.x*=s;p.z*=s
   }else if(index>=6){
    // Route around the submerged cheek in the horizontal plane before
    // lifting the wrist. Only the coil carrying the ship crosses the lip.
    const rim=mouth.scale.x
    const crossLip=(carry||0)*smooth(.11,.28,i/steps)
    const guard=(24.6*rim+padding)*(1-crossLip)
    const shoulder=winding?1-smooth(.082,.25,i/steps):1-smooth(.16,.42,i/steps)
    p.x=Math.max(p.x,shoulder*limit,Math.sqrt(Math.max(0,guard*guard-p.z*p.z)))
   }
   const pad=(winding?.06:.19)+padding
   const pressure=winding?carry*smooth(.14,.26,i/steps):0
   const support=T.MathUtils.lerp(pad,.73*gripRadius(i/steps)+.025,pressure)
   // The rail and gum are in different moving frames. Sliding past the
   // gunwale can put a coil back over the teeth, so recheck the lip.
   for(let pass=0;pass<4;pass++){
    centre.copy(p).applyMatrix4(fromHull)
    if(Math.abs(centre.x)<3.55+pad&&centre.z> -24.3-pad&&centre.z<10.8+pad){
     clearHull(centre,support)
     p.copy(centre).applyMatrix4(toHull)
    }
    if(index<6)break
    const depth=(Math.hypot(p.x,p.z)-pad)/mouth.scale.x
    if(depth>=24.6)break
    const lift=mouth.position.y+Math.tan(mouth.rotation.z)*p.x+pad+5.62-27*smooth(17.6,24.6,depth)
    if(p.y>=lift-.001)break
    p.y=lift
   }
  }
  for(let i=0;i<=steps;i++)constrain(spine.getPoint(i/steps,path[i]),i)
  // Round the transition into and out of contact without allowing the
  // smoothing pass to cut a corner through the ship.
  if(index>=6){
   for(const span of winding?[6,4,3,2,1]:[3,2,1]){
    for(let i=1;i<steps;i++){
     const p=relaxed[i].copy(path[Math.max(0,i-span)]).lerp(path[Math.min(steps,i+span)],.5)
     p.lerp(path[i],span>3?.42+.58*smooth(.16,.34,i/steps):.42)
     constrain(p,i)
    }
    for(let i=1;i<steps;i++)path[i].copy(relaxed[i])
   }
  }
  let below=0
  for(let i=0;i<=steps;i++){
   const p=path[i]
   if(!breach.z){
    centre.copy(p).applyMatrix4(world)
    const height=p.y-drawdown(centre.x,centre.z)
    if(i&&height>0&&below<=0){
     centre.copy(path[i-1]).lerp(p,-below/(height-below)).applyMatrix4(world)
     breach.set(centre.x,centre.z,1.35*gate)
    }
    below=height
   }
  }
  // Parallel transport keeps both rows attached through the tight tip curls.
  up.set(1,.12,index%2?.62:-.38)
  if(winding){
   // The gripping face of the wrist bears down on the deck. Transport
   // that orientation back to the root before sweeping the entire arm.
   up.set(index===7?1:-1,0,0).multiplyScalar(vortexMotion.value.x).transformDirection(toHull)
   for(let i=steps/4;i>0;i--){
    tangent.subVectors(path[i+1],path[i-1]).normalize()
    cross.crossVectors(tangent,up).normalize()
    up.crossVectors(cross,tangent)
   }
  }
  for(let i=0;i<=steps;i++){
   const u=i/steps,p=path[i]
   tangent.subVectors(path[Math.min(steps,i+1)],path[Math.max(0,i-1)]).normalize()
   cross.crossVectors(tangent,up).normalize()
   up.crossVectors(cross,tangent)
   const radius=winding?gripRadius(u)*(1+.026*sin(i*.57-time*3)+.035*cos(i*.24+index)):
    .054+width*(1-Math.pow(u,1.27))*(1+.038*sin(i*.84-time*2)+.074*cos(i*.26+index))
   // The soft pad flattens against the plating. In the narrow gap aft
   // of the bridge it also compresses lengthwise, clear of the ensign.
   const squeeze=winding&&index===8?carry*smooth(.16,.27,u):0
   if(winding){
    contact.copy(p).applyMatrix4(fromHull)
    // 12, 24 and 12 samples along the three load-bearing spans.
    if(i>=steps/4&&i<steps&&i%5===0&&carry>0){
     gripShadows.gripPoints.value[gripShadows.gripCount.value++]
      .set(contact.x,contact.y,contact.z,radius*(1-.24*squeeze)*carry)
    }
   }
   function press(point){
    if(!winding)return
    point.applyMatrix4(fromHull)
    if(squeeze)point.z+=(contact.z-point.z)*.57*squeeze*smooth(.7,2.7,point.y)
    clearHull(point,.034)
    point.applyMatrix4(toHull)
   }
   for(let j=0;j<=sides;j++){
    const q=j*TAU/sides,k=i*(sides+1)+j
    const w=radius*(1+.034*cos(6*q+i*.064)+.017*sin(11*q+i*.31))
    out.copy(up).multiplyScalar(cos(q)).addScaledVector(cross,sin(q))
    centre.copy(p).addScaledVector(out,w)
    press(centre)
    position.setXYZ(k,centre.x,centre.y,centre.z)
    normal.setXYZ(k,out.x,out.y,out.z)
   }
   if(i<8||i>steps-4||i%2)continue
   const roll=twist(u)+(winding?.12*sin(time*1.7-9*u):0)
   for(const side of [-1,1]){
    out.copy(up).multiplyScalar(cos(roll+side*.43)).addScaledVector(cross,sin(roll+side*.43))
    across.crossVectors(out,tangent)
    centre.copy(p).addScaledVector(out,.99*radius)
    const size=Math.min(.35*radius,.93*path[i-1].distanceTo(p))*(.9+.09*sin(i*17+side)+.045*cos(i*5+side))
    press(centre)
    // The soft rim folds flat where a cup seals against steel.
    let rim=size
    if(winding){
     cupTest.copy(centre).applyMatrix4(fromHull)
     cupEdge.copy(cupTest)
     clearHull(cupEdge,size+.034)
     rim=Math.max(0,size-cupEdge.distanceTo(cupTest))
     if(rim<.01)continue
    }
    basis.makeBasis(across,out,tangent).scale(scale.setScalar(rim)).setPosition(centre)
    cups.setMatrixAt(cups.count++,basis)
   }
  }
  position.needsUpdate=normal.needsUpdate=true
 }
 return {knots,coil,bend,mesh}
}

// Launch spray in world space. A jet shed by an arm must fall behind it,
// even when the arm is being wound around the ship.
function spindrift(scene,U){
 const count=9800,g=new T.BufferGeometry()
 for(const name of ['position','velocity','life']){
  g.setAttribute(name,new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage))
 }
 const {position,velocity,life}=g.attributes
 const mat=new T.ShaderMaterial({
  uniforms:{undertowField:U.undertowField,screenH:U.screenH,lightMix:U.lightMix,grain:U.tex,flash:U.flash},
  transparent:true,depthWrite:false,
  vertexShader:`
   uniform vec4 undertowField;
   uniform float screenH;
   attribute vec3 velocity,life;
   varying vec3 mist;
   void main(){
    float a=undertowField.w-life.x;
    if(a<0.||a>life.y||life.y<.01){
     gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;
    }
    float fog=step(.8,life.z);
    vec3 p=position+velocity*a;
    p.y-=(4.905-3.12*fog)*a*a;
    vec4 q=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*q;
    gl_PointSize=clamp(screenH*life.z*(1.+fog*a)/max(1.,-q.z),1.,175.);
    mist=vec3((1.-smoothstep(.19,1.,a/life.y))*mix(.84,.094,fog),fog,life.x*50.+life.y*17.);
   }`,
  fragmentShader:`
   varying vec3 mist;
   uniform vec3 lightMix;
   uniform sampler2D grain;
   uniform float flash;
   void main(){
    vec2 p=gl_PointCoord*2.-1.;
    float f=max(0.,1.-dot(p,p));
    float opacity=mist.x*f;
    if(mist.y>.5){
     float spray=texture2D(grain,(p*5.+mist.z)/256.).x+.53*texture2D(grain,(p*17.-mist.z)/256.).x;
     opacity*=f*smoothstep(.27,1.1,spray);
    }
    vec3 color=vec3(.78,.89,.95)*(.42+dot(lightMix,vec3(.57,.41,.15))+.52*flash);
    gl_FragColor=vec4(color,opacity);
   }`
 })
 const jets=new T.Points(g,mat)
 jets.frustumCulled=false;jets.visible=false;scene.add(jets)
 let head=0,seed=149
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function emit(age,x,z,r,force,n,slam=0){
  for(let i=0;i<n;i++){
   const a=TAU*rand(),dist=r*(.8+.4*rand()),u=cos(a),v=sin(a)
   const px=x+u*dist,pz=z+v*dist
   const speed=rand()*force,cloud=rand()<.085-.067*slam
   position.setXYZ(head,px,drawdown(px,pz)-.48+rand(),pz)
   velocity.setXYZ(head,u*speed*(.28+.24*slam)+v*3,(cloud?.38:.82)*(4+speed),v*speed*(.28+.24*slam)-u*3)
   life.setXYZ(head,age,cloud?1.8:.7+rand()*.71,cloud?2.1+rand()*3:.036+(.13+.16*slam)*rand()**2)
   head=(head+1)%count
  }
 }
 function update(dt,grip,mouth,snare,animalAge,clear){
  const f=U.undertowField.value,age=f.w
  if(!dt)return
  if(!jets.visible){life.array.fill(0);jets.visible=true}
  const attack=smooth(2,4.55,animalAge)*(1-smooth(4.65,6.4,animalAge))
  const gulp=smooth(2.65,4.42,grip)*(1-smooth(6.66,7.84,grip))
  const force=Math.max(attack,gulp)
  emit(age,f.x,f.y,Math.max(16.5,1.29*vortexMotion.value.y),5+force*11,dt*(480+force*2600)*f.z)
  // The two contractions expel water trapped between the teeth. Launch
  // from the moving tissue itself, above the depressed ocean surface.
  const bite=Math.exp(-Math.abs(grip-5.51)*7)+Math.exp(-Math.abs(grip-6.48)*6)
  if(bite>.03){
   const gums=mouth.children[0].geometry.attributes.position
   const m=mouth.matrixWorld.elements
   for(let i=0;i<dt*bite*4400;i++){
    const j=7*385+Math.floor(rand()*384),x=gums.getX(j),y=gums.getY(j),z=gums.getZ(j)
    const dx=m[0]*x+m[4]*y+m[8]*z,dz=m[2]*x+m[6]*y+m[10]*z
    const cloud=rand()<.079,speed=rand()
    position.setXYZ(head,m[12]+dx,m[13]+m[1]*x+m[5]*y+m[9]*z+.29,m[14]+dz)
    velocity.setXYZ(head,dx*.36+2*rand()-1,1+speed*8,dz*.36+2*rand()-1)
    life.setXYZ(head,age,.4+speed*.58,cloud?1.5+rand()*2:.052+.12*rand())
    head=(head+1)%count
   }
  }
  for(let j=0;j<9;j++){
   const p=breaches.value[j]
   if(!p.z)continue
   if(clear>=0&&(j===6||j===7)){
    const elapsed=clear-(j-6)*strikeGap
    const crash=smooth(1.01,1.17,elapsed)*(1-smooth(1.17,1.55,elapsed))
    emit(age,p.x,p.y,2.4+crash*2,6+crash*16,dt*(250+crash*3400)*p.z,crash)
    continue
   }
   const burst=j<6?attack:1-smooth(1.26,2.32,j===8&&snare>=0?snare:grip-(j-6)*.63)
   emit(age,p.x,p.y,j<6?3.5:2.52,6+burst*10,dt*(260+burst*640)*p.z)
  }
  position.needsUpdate=velocity.needsUpdate=life.needsUpdate=true
 }
 return {update,hide(){jets.visible=false}}
}

export function leviathan(scene,U){
 const material=skin(U),root=new T.Group()
 root.name='Leviathan'
 const mouth=jaws(root,material)
 const spray=spindrift(scene,U)
 const arms=Array.from({length:9},(_,i)=>limb(root,material,i))
 const flexMantle=mantle(root,mouth,arms,material)

 const cups=new T.InstancedMesh(sucker(),material,10*70)
 cups.frustumCulled=false;cups.instanceMatrix.setUsage(T.DynamicDrawUsage)
 root.add(cups);scene.add(root)
 const inverse=new T.Matrix4(),toHull=new T.Matrix4(),fromHull=new T.Matrix4(),target=new V()
 const strikes=[new T.Matrix4(),new T.Matrix4()]
 function pose(boat,age,grip,theta,plunge,dt,retreat,snare,clear){
  const f=U.undertowField.value
  root.visible=true;root.position.set(f.x,0,f.y);root.rotation.y=-theta
  root.updateMatrixWorld(true)
  inverse.copy(root.matrixWorld).invert()
  toHull.multiplyMatrices(inverse,boat.matrixWorld)
  fromHull.copy(toHull).invert()
  boat.userData.pressStays?.(
   smooth(.74,1.15,grip)*(1-smooth(3.23,3.65,grip)),
   smooth(1.31,1.69,grip)*(1-smooth(3.73,4.17,grip)))
  const rise=smooth(2.25,5.85,age)*(1-retreat)
  mouth.position.y=-20+rise*20+.46*sin(age*2.3)-4.7*smooth(7.23,8.52,grip)
  // Lower the near lip under the keel before engulfing the bow.
  const swallow=smooth(1.08,3.57,grip)*(1-smooth(5.15,6.49,grip))
  mouth.rotation.set(0,.065*sin(age*.61),-.255*swallow,'ZXY')
  mouth.position.y-=1.54*swallow
  const breath=1+.033*sin(3*age)+.26*smooth(2.64,4.56,grip)-.22*plunge
  mouth.scale.set(breath,1,breath)
  mouth.flex(grip)
  // Keep the water cutout inside the lip, even as the jaw tilts down.
  vortexMotion.value.y=14.35*breath*smooth(.51,.88,rise)
  gripShadows.gripCount.value=0
  cups.count=0
  arms.forEach(({knots,coil,bend,mesh},i)=>{
   const breach=breaches.value[i]
   breach.z=0
   const arm=i-6
   if(clear>=0&&(arm===0||arm===1)){
    // Submerged approach. The wrist surfaces abeam, folds towards the
    // gunwale, then punches through the surface as the ship passes it.
    const elapsed=clear-arm*strikeGap,side=arm===0?1:-1
    const gate=smooth(.21,.66,elapsed)*(1-smooth(1.18,1.87,elapsed))
    mesh.visible=gate>0
    if(!mesh.visible)return
    const aim=strikes[arm]
    if(elapsed<.52)aim.copy(toHull)
    const strike=smooth(.72,impactTime+.28,elapsed)
    const after=smooth(impactTime,1.84,elapsed)
    for(let j=0;j<11;j++){
     const s=j/10,reach=smooth(.02,.43,s)
     const wrist=smooth(.39,.91,s)
     const sweep=smooth(.25+.33*s,.92+.18*s,elapsed)
     const hook=smooth(.73,1,s)
     const beam=18-3.8*s-5.5*sweep*wrist-3.2*hook+5*after+3*sin(s*PI)*(1-sweep)
     const along=20-48*s-2*arm+5*hook+5*sin(PI*hook)*(1-sweep)
     const p=knots[j].set(side*beam,0,along).applyMatrix4(aim)
     p.x=T.MathUtils.lerp(31*breath,p.x,reach)
     p.z=T.MathUtils.lerp(side*23,p.z,reach)
     const crest=10+1.4*arm+1.7*sin(5*s+arm)+4*hook-1.4*sin(hook*PI)
     const arch=crest*smooth(.21,.64,s)-14*(1-smooth(.23,.54,s))
     p.y=T.MathUtils.lerp(-13,arch-strike*(4+11*wrist+4*hook)-after*4,gate)
    }
    bend(cups,age,22*breath,root.matrixWorld,breach,gate,mouth,toHull,fromHull)
    if(elapsed>1.01){
     target.copy(knots[8]).applyMatrix4(root.matrixWorld)
     breach.set(target.x,target.z,1.8*gate)
    }
    return
   }
   const lastGrab=arm===2&&snare>=0
   const tow=lastGrab?smooth(.38,1.19,snare)*(1-smooth(0,1.52,grip))*(1-smooth(.17,1.04,clear)):0
   const clearance=i<6?26*breath:27.5*breath+1.8*swallow
   const lock=lastGrab?snare*1.46:grip-arm*.63
   const peel=Math.max(smooth(0,.97,clear),smooth(arm===0?2.67:arm===1?2.91:4.02,arm===0?3.52:arm===1?4.03:5.26,grip))
   const gate=i<6?smooth(1.3+i*.36,4.7+i*.32,age)*(1-retreat):
    smooth(0,.98,lock)*(1-smooth(.64,1,peel))
   mesh.visible=gate>0
   if(!mesh.visible)return
   const phase=age*1.23+i*3.54
   if(i<6){
    const a=1.19+.78*i+.06*sin(phase*.55)
    const reach=23+6*cos(8*i)+4*sin(phase)
    const summit=14+6*sin(i*5.8+1.4)+3*cos(phase*.77)
    // Each arm uncoils from below the surface with a travelling bend.
    for(let j=0;j<11;j++){
     const s=j/10,tip=smooth(.51,1,s),bend=phase-5*s
     const r=clearance+5+.65*reach*smooth(.12,.67,s)*sin(s*2.52)+4*sin(bend)*s-3*tip
     const side=6*sin(bend)*s+Math.sin(phase*.71)*s*5+tip*(i%2?7:-6)
     const h=-15+(summit+15)*sin(s*2.63)-tip*8*cos(bend*1.2)-6*sin(tip*PI)
     knots[j].set(r*cos(a)-side*sin(a),h-(1-gate)*(summit+18)-plunge*12,r*sin(a)+side*cos(a))
    }
   }else{
    const side=(arm===1?-1:1)*vortexMotion.value.x
    const flank=vortexMotion.value.x*(arm===0?-29:arm===1?23:lastGrab?15-33*smooth(0,2.85,grip):-18)
    const turns=arm===1?2.02*smooth(.42,2.16,lock):.87*smooth(.47,1.99,lock)
    windArm(coil.points,arm,side,turns*(1-peel),gate,phase,flank,clearance,toHull,tow)
    knots[2].copy(coil.points[7])
   }
   bend(cups,age,clearance,root.matrixWorld,breach,gate,mouth,toHull,fromHull,
    i<6?undefined:smooth(.37,1,lock)*(1-smooth(.7,1,peel)))
  })
  cups.instanceMatrix.needsUpdate=true
  flexMantle(age,rise,grip,plunge)

  mouth.updateMatrixWorld()
  spray.update(dt,grip,mouth,snare,age,clear)
 }
 return {pose,hide(){root.visible=false;gripShadows.gripCount.value=0;spray.hide()}}
}
