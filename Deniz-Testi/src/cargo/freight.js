import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const {sin,cos,abs,exp,PI}=Math
const V=T.Vector3
const iron=0x384247,galv=0x858883,oak=0x876745,twine=0x938264
const stamps=['OSWO SHIPPING','COFFEE','FRESH WATER','OIL  15W40','DIESEL','NO. 048','SPARES','TOOLS','CELLS','PROVISIONS','FIRST AID','CU  •  25']
function suppliesMaterial(U){
 const atlas=document.createElement('canvas')
 atlas.width=1024;atlas.height=1024
 const ctx=atlas.getContext('2d')
 ctx.fillStyle='#fff';ctx.fillRect(0,0,1024,1024)
 stamps.forEach((mark,i)=>{
  const x=i%2*512,y=Math.floor(i/2)*144
  ctx.fillStyle=i===1?'#af9776':'#dfdcc6';ctx.fillRect(x,y,512,144)
  ctx.fillStyle='#272a26';ctx.font='bold 65px monospace'
  ctx.fillText(mark,x+20,y+74,465)
  ctx.font='bold 24px monospace';ctx.fillText('OSWO / 04'+i+'   27   ↑↑',x+20,y+119)
  for(let j=0;j<45;j++)ctx.fillRect(x+325+j*3.6,y+91,j%3+1,30)
 })
 const map=new T.CanvasTexture(atlas)
 map.anisotropy=4;map.colorSpace=T.SRGBColorSpace
 const mat=new T.MeshStandardMaterial({vertexColors:true,map,metalness:1,roughness:1})
 mat.onBeforeCompile=sh=>{
  sh.uniforms.gritMap=U.tex;sh.uniforms.wetDeck=U.rain
  const header='varying vec3 stockPoint; varying vec2 surface;\n'
  sh.vertexShader=header+'attribute vec2 finish;\n'+sh.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nstockPoint=position;surface=finish;')
  sh.fragmentShader=header+'uniform sampler2D gritMap; uniform float wetDeck;\n'+sh.fragmentShader
   .replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 grainST=stockPoint.xz+stockPoint.y*vec2(.27,.83);
    vec3 salt=texture2D(gritMap,grainST*.074).rgb;
    vec3 scuff=texture2D(gritMap,grainST*.63).rgb;
    float streak=texture2D(gritMap,vec2(stockPoint.x*.41+stockPoint.z*.29,stockPoint.y*.018)).g;
    float soil=smoothstep(.54,.85,.61*salt.r+.39*scuff.b);
    diffuseColor.rgb*=.76+.34*salt.g+.36*(scuff.r-.5)+.22*(streak-.5)-.45*soil;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.116,.054,.021),surface.y*soil*.64);
    diffuseColor.rgb*=1.-.16*wetDeck;
   `).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=clamp(surface.x+.21*(salt.b-.5)+soil*.15-.18*wetDeck,.21,.97);
   `).replace('#include <metalnessmap_fragment>',`
    #include <metalnessmap_fragment>
    metalnessFactor=surface.y*(1.-soil*.67);
   `)
 }
 return mat
}

// All fittings on a pallet are baked into one mesh. Distances are in metres.
export function freightModels(U){
 const material=suppliesMaterial(U)
 let seed=48221,parts=[]
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function part(g,tint,x,y,z,kind='metal',stamp=-1){
  const geo=g.index?g:g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
  const {position,uv,normal}=geo.attributes,n=position.count
  const colors=new T.BufferAttribute(new Float32Array(n*3),3),finish=new T.BufferAttribute(new Float32Array(n*2),2)
  const color=new T.Color(tint)
  const [roughness,metal]=({wood:[.73,.02],cloth:[.88,.01],paint:[.51,.23],rubber:[.66,.02],metal:[.39,.67],canvas:[.59,.03]})[kind]
  geo.computeBoundingBox()
  const {min,max}=geo.boundingBox
  for(let i=0;i<n;i++){
   const level=(position.getY(i)-min.y)/Math.max(.001,max.y-min.y)
   const facing=normal.getY(i)
   const ao=(.63+.37*Math.min(1,level*2.2))*(.87+.13*facing)
   const tone=ao*(kind==='wood'?.83+.28*rnd():1)
   colors.setXYZ(i,color.r*tone,color.g*tone,color.b*tone)
   finish.setXY(i,roughness,metal)
   if(stamp<0)uv.setXY(i,.5,.06)
   else uv.setXY(i,(stamp%2*512+5+uv.getX(i)*502)/1024,1-(Math.floor(stamp/2)*144+4+(1-uv.getY(i))*136)/1024)
  }
  geo.setAttribute('color',colors);geo.setAttribute('finish',finish)
  geo.translate(x,y,z)
  parts.push(geo)
 }
 function box(x,y,z,w,h,d,color,kind='metal',radius=0,angle=0){
  const g=radius?new RoundedBoxGeometry(w,h,d,1,radius):new T.BoxGeometry(w,h,d)
  part(g.rotateZ(angle),color,x,y,z,kind)
 }
 function cyl(x,y,z,r,h,c,kind='metal',side=false){
  const g=new T.CylinderGeometry(r,r,h,24)
  if(side)g.rotateZ(PI/2)
  part(g,c,x,y,z,kind)
 }
 function cord(points,width,color,kind='cloth',smooth=false){
  const curve=new T.CatmullRomCurve3(points.map(a=>new V(...a)))
  part(new T.TubeGeometry(curve,smooth?points.length*2:points.length-1,width,6,false),color,0,0,0,kind)
 }
 function tag(x,y,z,w,id,angle=0,tilt=0){
  part(new T.PlaneGeometry(w,w*.28).rotateX(tilt).rotateY(angle),0xffffff,x,y,z,'cloth',id)
 }
 function bake(name){
  const mesh=new T.Mesh(mergeGeometries(parts),material)
  mesh.castShadow=mesh.receiveShadow=true;mesh.name=name
  parts=[]
  return mesh
 }
 function pallet(){
  for(const x of [-.57,0,.57])box(x,.045,0,.095,.09,1.4,0x544435,'wood')
  for(let j=-3;j<=3;j++)box(0,.109,j*.203,1.42,.038,.19,j%2?oak:0x766045,'wood')
 }
 // Distort a rounded shell, keeping the cloth taut along the strap lines.
 function textile(w,h,d,color,seed,sack=false){
  const a=w/2,b=h/2,c=d/2
  const geo=new T.BoxGeometry(w,h,d,sack?20:48,sack?8:34,sack?14:48)
  const p=geo.attributes.position,q=new V(),core=new V()
  const r=sack?.105:.085
  for(let i=0;i<p.count;i++){
   q.fromBufferAttribute(p,i)
   const u=q.x/a,v=q.y/b,s=q.z/c
   core.set(T.MathUtils.clamp(q.x,r-a,a-r),T.MathUtils.clamp(q.y,r-b,b-r),T.MathUtils.clamp(q.z,r-c,c-r))
   q.sub(core).normalize().multiplyScalar(r).add(core)
   const seam=abs(abs(q.x)-.365),pin=1-exp(-seam*seam*94)
   const t=seed+u*5.4+s*6.1+v*1.8+1.7*cos(s*4+u*2+seed)*sin(v*2.4+s)+.9*sin(4*u+seed-s)
   const fold=.019*sin(2.5*t+sin(t+v*2.6))+.006*sin(t*6.+v*3.2)+.003*cos(t*9.+s)
   if(sack){
    q.y*=1.03-.49*u*u-.44*s*s
    q.y+=fold*.18
    q.z*=1+.05*cos(5*u+seed)
    q.x*=1+.045*sin(4*s+seed)
   }else{
    const edge=.43+.57*abs(u*s)
    q.x+=u*(fold*edge-.027+.014*(1-v))
    q.z+=s*pin*(fold*edge-.012+.008*(1-v))
    q.y+=v*pin*(.033*cos(3*u+seed)*cos(3*s)+fold*.15-.005)
    q.y-=.047*(1-s*s)*Math.max(0,v)*pin
   }
   p.setXYZ(i,q.x,q.y,q.z)
  }
  geo.computeVertexNormals()
  part(geo,color,0,0,0,sack?'cloth':'canvas')
 }
 function strap(x,h,reach,tone,r=.04){
  // Bend the webbing over the top rim before the ratchet on the front face.
  const path=[]
  for(let i=0;i<=4;i++){
   const a=PI*i/8
   path.push([h-r+(r+.008)*cos(a),reach-r+(r+.008)*sin(a)])
  }
  path.push([.1,reach+.008])
  const strip=new T.BufferGeometry(),vertices=[],indices=[]
  for(const [y,z] of [...path.slice().reverse().map(([y,z])=>[y,-z]),...path]){
   const i=vertices.length/3
   vertices.push(x-.028,y,z,x+.028,y,z)
   if(i)indices.push(i-2,i,i-1,i-1,i,i+1)
  }
  strip.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  strip.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(vertices.length/3*2),2))
  strip.setIndex(indices);strip.computeVertexNormals()
  part(strip,tone,0,0,0,'cloth')
  box(x,.35,reach+.023,.082,.15,.031,iron)
  box(x,.35,reach+.046,.058,.097,.028,galv)
  box(x,.232,reach+.041,.04,.136,.013,tone,'cloth')
 }
 const models={}
 for(const [id,h,color,phase] of [['cover',1.04,0x3b514c,1],['canvas',.79,0x455766,6]]){
  pallet()
  textile(1.37,h,1.37,color,phase)
  parts.at(-1).translate(0,.128+h/2,0)
  for(const x of [-.365,.365])strap(x,h+.13,.687,id==='cover'?0xb57336:0x91825d,.085)
  for(const side of [-1,1]){
   const line=[]
   for(let k=0;k<=10;k++){
    const z=(k-5)*.132
    const y=k%2?.105:.28+.055*cos(k*1.3+phase)
    line.push([side*.719,y,z])
    if(!(k%2))cyl(side*.709,y,z,.027,.02,galv,'metal',true)
   }
   cord(line,.012,twine)
  }
  models[id]=bake(id)
 }
 // Each loose parcel is centred on its centre of mass.
 for(const [id,color,label] of [['oil',0x77382c,3],['water',0x36536a,2],['fuel',0x726039,4]]){
  cyl(0,0,0,.252,.75,color,'paint')
  for(const y of [-.37,-.123,.132,.37]){
   cyl(0,y,0,.263,.022,y*y>.1?iron:color)
   cyl(0,y+.011,0,.258,.006,0x756b5c)
  }
  cyl(0,.38,0,.226,.009,color,'paint')
  cyl(.153,.397,0,.042,.025,iron)
  cyl(-.167,.393,0,.024,.018,galv)
  cyl(0,.01,0,.254,.119,0xaca68b,'paint')
  tag(0,.01,.257,.193,label)
  models[id]=bake(id)
 }
 for(const [id,c,label] of [['tools',0xb37232,7],['med',0x6e3834,10],['battery',0x323f44,8]]){
  box(0,0,0,.56,.337,.363,c,'paint',.027)
  box(0,.07,0,.567,.026,.368,iron,'rubber')
  for(const x of [-.207,.207]){
   box(x,.071,.194,.052,.104,.033,galv)
   for(const s of [-1,1])box(x*.75,.124,s*.181,.03,.076,.016,iron)
  }
  cord([[-.115,.162,0],[-.105,.226,0],[.105,.226,0],[.115,.162,0]],.021,iron,'rubber')
  tag(0,-.022,.183,.234,label)
  if(id==='med'){
   box(0,.17,.093,.119,.005,.033,0xe3ddc7,'paint')
   box(0,.171,.093,.033,.005,.119,0xe3ddc7,'paint')
  }
  models[id]=bake(id)
 }
 for(const [id,label] of [['food',9],['parts',6]]){
  box(0,0,0,.706,.45,.478,0x423326,'wood')
  for(const s of [-1,1]){
   for(let j=-1;j<=1;j++){
    box(s*.361,j*.15,0,.026,.144,.48,j?0x916d4c:oak,'wood')
   }
   for(const z of [-.197,.197])box(s*.383,0,z,.022,.47,.05,0x6a543e,'wood')
   for(let j=-2;j<=2;j++){
    box(0,j*.09,s*.252,.724,.087,.033,j%2?oak:0x9b774f,'wood')
    box(0,s*.235,j*.097,.703,.025,.092,j%2?0x886746:0x947453,'wood')
   }
   for(const k of [-1,1]){
    box(s*.308,0,k*.28,.071,.51,.032,0x937657,'wood')
    box(k*.202,s*.251,0,.024,.012,.55,iron)
    box(k*.202,0,s*.275,.024,.515,.012,iron)
   }
   tag(0,.029,s*.271,.266,label,s<0?PI:0)
   tag(s*.385,.017,0,.221,5,s*PI/2)
  }
  models[id]=bake(id)
 }
 for(const [id,tone] of [['cable',0xa35934],['rope',0xab9770]]){
  cyl(0,0,0,.17,.42,iron,'metal',true)
  for(let i=-8;i<=8;i++){
   const torus=new T.TorusGeometry(.218+.004*sin(i*4),.016,6,32).rotateY(PI/2)
   part(torus,tone,i*.023,0,0,id==='rope'?'cloth':'metal')
  }
  for(const s of [-1,1]){
   cyl(s*.218,0,0,.275,.036,oak,'wood',true)
   cyl(s*.242,0,0,.092,.024,iron,'metal',true)
   cyl(s*.256,0,0,.046,.006,0x141719,'rubber',true)
   for(let j=0;j<6;j++)cyl(s*.24,.156*sin(j*PI/3),.156*cos(j*PI/3),.012,.012,galv,'metal',true)
  }
  models[id]=bake(id)
 }
 textile(.86,.29,.51,0xab8a61,3,true)
 for(const s of [-1,1])cord([[-.36,0,s*.239],[-.13,0,s*.264],[.21,0,s*.243],[.35,0,s*.212]],.008,twine)
 tag(0,.155,0,.278,1,0,-PI/2)
 models.coffee=bake('coffee')
 // Reuse the loose parcels for the visible pallet stacks.
 const packed={cover:models.cover,canvas:models.canvas}
 function stack(type){
  if(packed[type])return packed[type]
  pallet()
  const rows={
   coffee:[2,2,4,.54,.73,.208,.87],cable:[2,2,2,.63,.66,.485,.94],rope:[2,2,2,.63,.66,.485,.94],
   oil:[2,2,1,.65,.65,.94,1.18],water:[2,2,1,.65,.65,.94,1.18],fuel:[2,2,1,.65,.65,.94,1.18],
   parts:[2,2,2,.68,.6,.46,.87],food:[2,2,2,.68,.6,.46,.87]
  }
  const [nx,nz,layers,dx,dz,dh,k]=rows[type]||[2,3,2,.65,.42,.412,1.04]
  const sack=type==='coffee',reel=type==='cable'||type==='rope'
  for(let y=0;y<layers;y++)for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
   const piece=models[type].geometry.clone().scale(k,k,k)
   let x=(i-(nx-1)/2)*dx,z=(j-(nz-1)/2)*dz
   if(sack){
    piece.rotateY((y%2?0:PI/2)+.17*(rnd()-.5))
    if(y%2)[x,z]=[z,x]
   }else if(reel)piece.rotateZ(PI/2)
   else if(layers===1)piece.rotateY(PI*(i+.42*j))
   else piece.rotateY(j===0?PI:0)
   piece.translate(x,.13+dh*(y+.5),z)
   parts.push(piece)
  }
  const strapColor=reel?0x917341:0x555841
  const height=.13+layers*dh+(sack?.024:layers===1?-.019:reel?.004:-.006)
  const reach=sack?.705:reel?.594:layers===1?.64:nz===3?.616:.55
  for(const s of [-1,1])strap(s*(sack?dz:dx)/2,height,reach,strapColor,sack?.115:.02)
  return packed[type]=bake(type)
 }
 return {models,stack}
}
