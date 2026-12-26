import * as T from 'three'

const V=T.Vector3,Q=T.Quaternion
const down=new V(0,-1,0)
const {sin,cos,PI}=Math

// Extend the existing WebXR wrist loop with the same material, vertex
// weights and normals. Both assets use a sloping, capped 20-point rim.
// All dimensions in this construction are in mm in the palm's rest frame.
function extendWrist(mesh,side,material,bone){
 const g=mesh.geometry,attrs=g.attributes,n=attrs.position.count
 const local=mesh.matrixWorld.clone().invert()
 const at=new V(),rim=[],cap=new Set(),faces=[]
 const rings=[[26,27.4,20.2],[37,28,21],[48,29,22.3],[63,30.4,23.9],[79,32.4,25.8],[94,34,27.4],[108,35.3,28.7]]
 const anatomy=[]
 const sk=mesh.skeleton,elbow=sk.bones.length
 const wrist=sk.bones.findIndex(b=>b.name==='wrist')
 for(let i=0;i<n;i++){
  mesh.localToWorld(mesh.getVertexPosition(i,at)).multiplyScalar(1000)
  anatomy.push(side*at.x,at.y,at.z)
  if(at.y-.36*at.z < -12){
   cap.add(i)
   const theta=Math.atan2(at.z/19,at.x/26)
   // UV islands may duplicate an edge vertex.
   if(!rim.some(pt=>Math.abs(pt.theta-theta)<1e-5))rim.push({theta,i})
  }
 }
 rim.sort((a,b)=>a.theta-b.theta)
 const size=rim.length
 if(size!==20)throw Error('Unexpected WebXR wrist topology')
 for(let k=0;k<g.index.count;k+=3){
  const a=g.index.getX(k),b=g.index.getX(k+1),c=g.index.getX(k+2)
  if(!(cap.has(a)&&cap.has(b)&&cap.has(c)))faces.push(a,b,c)
 }
 const count=n+size*rings.length
 for(const [name,attr] of Object.entries(attrs)){
  const a=new attr.array.constructor(count*attr.itemSize)
  a.set(attr.array)
  g.setAttribute(name,new T.BufferAttribute(a,attr.itemSize,attr.normalized))
 }
 // Cross the wrist joint over a narrow band. The two long bones below
 // this band turn rigidly together all the way to the elbow.
 for(let i=0;i<n;i++){
  const y=anatomy[3*i+1],z=anatomy[3*i+2]
  if(y-.36*z>5||attrs.skinIndex.getX(i)!==wrist||attrs.skinWeight.getX(i)<.999)continue
  const w=T.MathUtils.smoothstep(-y+.36*z,-6,19)
  attrs.skinIndex.setXYZW(i,wrist,elbow,0,0)
  attrs.skinWeight.setXYZW(i,1-w,w,0,0)
 }
 let prev=rim.map(pt=>pt.i)
 for(const [r,[d,rx,rz]] of rings.entries()){
  const base=n+size*r
  for(let j=0;j<size;j++){
   const a=rim[j].theta,k=base+j,next=(j+1)%size
   const contour=.65*sin(3*a+.5)+.35*cos(4*a-.015*d)
   at.set((rx+contour)*cos(a)+side*.5,-d+Math.max(0,1-r*.5)*3*sin(a),(rz+contour)*sin(a))
   anatomy.push(at.x*side,at.y,at.z)
   at.multiplyScalar(.001).applyMatrix4(local)
   attrs.position.setXYZ(k,at.x,at.y,at.z)
   attrs.skinIndex.setXYZW(k,elbow,0,0,0)
   attrs.skinWeight.setXYZW(k,1,0,0,0)
   faces.push(prev[j],prev[next],k,prev[next],base+next,k)
  }
  prev=rim.map((pt,j)=>base+j)
 }
 g.setIndex(faces)
 g.setAttribute('anatomy',new T.Float32BufferAttribute(anatomy,3))
 const normals=attrs.normal.array.slice()
 g.computeVertexNormals()
 // Preserve authored normals at UV islands and between the fingers.
 for(let i=0;i<n;i++)if(!cap.has(i))attrs.normal.setXYZ(i,normals[i*3],normals[i*3+1],normals[i*3+2])
 g.computeBoundingSphere()
 mesh.bind(new T.Skeleton([...sk.bones,bone],[...sk.boneInverses,mesh.matrixWorld.clone()]),mesh.bindMatrix)
 mesh.material=material
}

export function skinMaterial(U){
 const m=new T.MeshStandardMaterial({color:0xb47c61,roughness:.57})
 m.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,{grain:U.tex,sky:U.lightMix})
  sh.vertexShader='attribute vec3 anatomy; varying vec3 handUV;\n'+sh.vertexShader
   .replace('#include <begin_vertex>','#include <begin_vertex>\n handUV=anatomy;')
  sh.fragmentShader=`
   uniform sampler2D grain;
   uniform vec3 sky;
   varying vec3 handUV;
   // Each distal phalanx has its own local tangent. Include a little free
   // edge at the end of each nail, with a rounded cuticle on the other end.
   void finger(vec3 p,vec3 tip,vec3 axis,vec3 outwards,float width,float lengthToJoint,inout vec4 mask){
    vec3 d=p-tip;
    float y=dot(d,axis);
    if(y< -lengthToJoint-7.||y>8.)return;
    vec3 transverse=normalize(cross(axis,outwards));
    float x=dot(d,transverse);
    if(abs(x)>width*1.84)return;
    float z=dot(d,cross(transverse,axis));
    if(z<1.)return;
    float dorsal=smoothstep(1.,4.8,z);
    vec2 q=abs(vec2(x/width,(y+3.7)/(width*1.34)));
    float edge=length(max(q-vec2(.51,.55),vec2(0.)))-.44;
    float plate=(1.-smoothstep(-.07,.08,edge))*dorsal;
    mask.x=max(mask.x,plate);
    mask.y=max(mask.y,smoothstep(.93,2.5,y)*plate);
    mask.z=max(mask.z,(1.-smoothstep(.03,.27,abs(edge-.1)))*dorsal);
    float line=min(abs(y+lengthToJoint),abs(y+12.))+.037*x*x;
    mask.w=max(mask.w,(1.-smoothstep(.07,1.25,line))*dorsal);
   }
  `+sh.fragmentShader
   .replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 p=handUV;
    vec2 st=(p.xy+p.z*vec2(.43,.7))*.001;
    float pores=texture2D(grain,st*5.6).g-.5;
    float hue=texture2D(grain,st*.35).r-.5;
    float fleck=texture2D(grain,st*1.6).b;
    vec4 mask=vec4(0.);
    if(p.y>65.){
     vec3 dorsal=vec3(0.,0.,1.);
     finger(p,vec3(-19.,169.,-12.),normalize(vec3(2.,11.,1.)),dorsal,4.95,35.,mask);
     finger(p,vec3(7.,177.,-9.),normalize(vec3(1.,12.,1.)),dorsal,5.3,39.,mask);
     finger(p,vec3(36.,164.,-15.),normalize(vec3(3.,12.,-1.)),dorsal,4.9,38.,mask);
     finger(p,vec3(52.,138.,-22.),normalize(vec3(3.,12.,-1.)),dorsal,4.1,31.,mask);
     finger(p,vec3(-78.,92.,-49.),normalize(vec3(-11.,9.,-5.)),vec3(-.73,-.44,.33),6.1,15.,mask);
    }
    float ridge=p.y-91.+.007*p.x*p.x;
    float knuckle=exp(-ridge*ridge*.011);
    float wrinkles=1.-smoothstep(.15,.82,abs(ridge+1.4*sin(p.x*.39)+hue*.53));
    float tendon=abs(sin(.15*p.x/(1.+.005*clamp(p.y,0.,90.))+.019*p.y));
    float vein=exp(-abs(p.x+.17*p.y+4.*sin(.088*p.y)+4.*hue)*.68);
    float back=smoothstep(-4.,8.,p.z)*(1.-smoothstep(72.,99.,p.y));
    diffuseColor.rgb*=1.+.12*pores+.19*hue-.18*smoothstep(.89,1.,fleck);
    diffuseColor.rgb*=1.+back*(.1*tendon-.055)-.045*wrinkles-.18*mask.w;
    diffuseColor.rgb*=vec3(1.,1.-.17*knuckle,1.-.11*knuckle);
    diffuseColor.rgb*=1.-back*vein*vec3(.10,.036,.018);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.316,.244),mask.x*.72);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.68,.485,.36),mask.y*.86);
    diffuseColor.rgb*=1.-mask.z*.2;
   `)
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=.57-.22*mask.x+.055*pores;')
   .replace('#include <opaque_fragment>',`
    float skyFill=.14+.29*sky.x;
    float diffuse=clamp(dot(normal,vec3(-.41,.78,.36)),0.,1.);
    float contact=smoothstep(0.,24.,handUV.y+99.);
    outgoingLight*=mix(.48,1.04,diffuse)*(.68+.32*contact);
    outgoingLight+=vec3(.055,.022,.009)*pow(diffuse,4.)*sky.x;
    outgoingLight+=diffuseColor.rgb*(vec3(.07,.113,.18)+skyFill*(.64+.31*normal.y));
    outgoingLight+=vec3(.048,.016,.008)*max(0.,-normal.y)*sky.x;
    #include <opaque_fragment>`)
 }
 return m
}

function wool(U){
 const m=new T.MeshStandardMaterial({color:0x1b2933,roughness:.94})
 m.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,{grain:U.tex,sky:U.lightMix})
  sh.vertexShader='varying vec2 weave;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n weave=uv;')
  sh.fragmentShader='uniform sampler2D grain;uniform vec3 sky;varying vec2 weave;\n'+sh.fragmentShader
   .replace('#include <color_fragment>',`
    #include <color_fragment>
    float w=weave.x,y=weave.y;
    float yarn=texture2D(grain,vec2(w*1.54,y*.0052)).g-.5;
    float wash=texture2D(grain,vec2(w*.094,y*.00039)).b-.5;
    float rib=.5+.5*cos(w*6.283*61.);
    float stitch=step(.4,fract(y*.28));
    float seam=1.-smoothstep(.45,1.16,abs(y-135.));
    float stripe=1.-smoothstep(.005,.012,abs(fract(w+.27)-.5));
    diffuseColor.rgb*=.92+.76*yarn+.52*wash;
    if(y<133.)diffuseColor.rgb*=.39+.52*rib;
    diffuseColor.rgb+=vec3(.044,.052,.056)*stitch*stripe;
    diffuseColor.rgb*=1.+.63*seam-.42*stripe;
   `)
   .replace('#include <opaque_fragment>',`
    float rim=pow(1.-max(0.,dot(normalize(vViewPosition),normal)),3.);
    float lit=clamp(dot(normal,vec3(.23,.85,.4)),0.,1.);
    outgoingLight*=.47+.66*lit;
    outgoingLight+=diffuseColor.rgb*(.19+.14*normal.y+.32*sky.x)+vec3(.018,.025,.029)*rim;
    #include <opaque_fragment>`)
 }
 return m
}

export function forearm(palm,side,skin,U){
 const arm=new T.Bone(),upper=new T.Bone()
 arm.name='Forearm';upper.name='Elbow'
 upper.position.y=-.264
 arm.add(upper);palm.add(arm)
 let hand
 palm.traverse(o=>{if(o.isSkinnedMesh)hand=o})
 extendWrist(hand,side,skin,arm)
 const rings=[
  [-96,32,25],[-94,36,30],[-94,39,33],[-97,41,35],[-102,41,35],[-120,43,38],
  [-127,44,39],[-130,44,39],[-131,49,44],[-135,53,48],[-141,53,49],[-146,52,47],[-151,52,47]
 ]
 for(let i=0;i<=77;i++){
  const d=155+i*5.6,r=52+Math.min(14,(d-155)*.116)
  rings.push([-d,r,r-3])
 }
 rings.push([-780,74,71],[-960,77,74])
 const seg=48,stride=seg+1,count=rings.length*stride
 const geom=new T.BufferGeometry(),indices=[]
 const pos=new T.BufferAttribute(new Float32Array(count*3),3)
 const weights=new T.BufferAttribute(new Float32Array(count*4),4)
 const bones=new T.BufferAttribute(new Uint16Array(count*4),4)
 const uv=new T.BufferAttribute(new Float32Array(count*2),2)
 for(let i=0;i<rings.length;i++){
  const [y,rx,rz]=rings[i],d=-y
  for(let j=0;j<=seg;j++){
   const u=j/seg,a=2*PI*u,index=i*stride+j
   const hem=T.MathUtils.smoothstep(d,116,153)
   const flow=d+21*sin(a+d*.037)+7*sin(3*a+d*.041)
   const ridge=(v,b)=>Math.exp(-((v/b)**2))
   const fold=hem*(1.9*sin(5*a+d*.045)+1.8*sin(3*a-d*.017)
    +5.1*ridge(flow-178,13)-4.5*ridge(flow-197,11)+3.8*ridge(flow-215,13)
    -5.9*ridge(d-281+33*cos(2*a+.24),12)+4.5*ridge(d-263+33*cos(2*a),13)
    +1.8*sin(flow*.073)*sin(3*a+.024*d)-4.9*ridge(d-359+17*sin(2*a-.4),14))
   pos.setXYZ(index,(rx+fold)*cos(a)*.001,y*.001,(rz+fold)*sin(a)*.001)
   const w=T.MathUtils.smoothstep(d,195,339)
   bones.setXYZW(index,0,1,0,0);weights.setXYZW(index,1-w,w,0,0)
   uv.setXY(index,u,d)
   if(j<seg&&i<rings.length-1)indices.push(index,index+1,index+stride,index+1,index+stride+1,index+stride)
  }
 }
 geom.setIndex(indices)
 geom.setAttribute('position',pos);geom.setAttribute('uv',uv)
 geom.setAttribute('skinIndex',bones);geom.setAttribute('skinWeight',weights)
 geom.computeVertexNormals()
 const normal=geom.attributes.normal,v=new V(),axis=new V()
 for(let k=0;k<count;k+=stride){
  v.fromBufferAttribute(normal,k).add(axis.fromBufferAttribute(normal,k+seg)).normalize()
  normal.setXYZ(k,v.x,v.y,v.z);normal.setXYZ(k+seg,v.x,v.y,v.z)
 }
 const sleeve=new T.SkinnedMesh(geom,wool(U))
 sleeve.name='Jacket';sleeve.frustumCulled=false;palm.add(sleeve)
 palm.updateMatrixWorld(true)
 sleeve.bind(new T.Skeleton([arm,upper]))
 const inverse=new Q(),bend=new Q(),shoulder=new V(),elbow=new V()
 return ()=>{
  // Limit wrist deviation. The forearm has a fixed length, so any extra
  // reach comes from the shoulder and the turn of the upper arm.
  const wrist=palm.position
  inverse.copy(palm.quaternion).invert()
  shoulder.set(side*.166,-.365,.203)
  axis.set(side*(.32+Math.abs(wrist.x)*.24),-.638,.019).sub(wrist).normalize().applyQuaternion(inverse)
  bend.setFromUnitVectors(down,axis)
  arm.quaternion.identity().slerp(bend,Math.min(.9,.32/Math.max(.001,2*Math.acos(Math.min(1,bend.w)))))
  inverse.premultiply(bend.copy(arm.quaternion).invert())
  elbow.copy(down).applyQuaternion(arm.quaternion).applyQuaternion(palm.quaternion).multiplyScalar(.264).add(wrist)
  axis.copy(shoulder).sub(elbow).normalize().applyQuaternion(inverse)
  bend.setFromUnitVectors(down,axis)
  upper.quaternion.identity().slerp(bend,Math.min(.86,1.34/Math.max(.001,2*Math.acos(Math.min(1,bend.w)))))
 }
}
