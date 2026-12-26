import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// Use one frame profile on all four faces. Each fixture is specified in
// the plane of its bulkhead, with depth measured towards the exterior.
export function deckhouse({boat,mesh,box,rod,mat,pane,cabin,steel,iron,white}){
 const trim=0xb5b8a9,alloy=0x879497
 function rounded(x,y,z,w,h,d,r,c){
  return mesh(new RoundedBoxGeometry(w,h,d,2,r),mat(c),boat,x,y,z)
 }
 rounded(0,3.24,4,4.38,1.8,6,.119,white)
 rounded(0,4.161,4,4.88,.179,6.6,.074,steel)
 rounded(0,4.58,3.8,4.17,.72,4.46,.12,white)
 rounded(0,4.9,3.8,4.34,.11,4.67,.047,steel)
 function face(side,sign){
  const at=(x,y,d)=>side?[sign*(2.19+d),y,4+x]:[x,y,4+sign*(3+d)]
  function plate(x,y,d,w,h,thick,color,r=0){
   const args=[...at(x,y,d),side?thick:w,h,side?w:thick]
   return r?rounded(...args,r,color):box(...args,color)
  }
  function bar(x,y,d,u,v,e,r,c){rod(at(x,y,d),at(u,v,e),r,c)}
  function bezel(x,y,d,r,t,c){
   const torus=mesh(new T.TorusGeometry(r,t,8,36),mat(c),boat,...at(x,y,d))
   if(side)torus.rotation.y=Math.PI/2
  }
  function window(x,lit){
   plate(x,3.51,.019,.795,.611,.084,steel,.039)
   plate(x,3.51,.063,.708,.512,.035,iron,.016)
   plate(x,3.51,.085,.639,.441,.017,lit?cabin:pane)
   plate(x,3.849,.082,.86,.041,.193,alloy,.017)
   for(const d of [-1,1]){
    plate(x+d*.354,3.51,.091,.031,.391,.023,alloy)
    for(const y of [3.33,3.69])bar(x+d*.355,y,.105,x+d*.355,y,.119,.015,iron)
   }
  }
  function door(x,hand){
   const a=x+.367*hand,b=x-.29*hand
   plate(x,3.248,.023,.966,1.722,.113,steel,.053)
   plate(x,3.248,.085,.88,1.637,.062,iron,.03)
   plate(x,3.248,.13,.815,1.564,.065,trim,.032)
   plate(x,3.248,.164,.709,1.447,.026,white,.012)
   plate(x,2.438,.114,1.01,.072,.27,alloy,.027)
   plate(x,4.054,.104,1.07,.049,.241,steel)
   bar(x,3.611,.174,x,3.611,.188,.184,iron)
   bar(x,3.611,.189,x,3.611,.195,.148,0x102232)
   bezel(x,3.611,.203,.18,.025,alloy)
   bezel(x,3.611,.204,.148,.013,steel)
   for(let j=0;j<8;j++){
    const angle=j*Math.PI/4,X=x+.181*Math.sin(angle),Y=3.611+.181*Math.cos(angle)
    bar(X,Y,.225,X,Y,.233,.009,iron)
   }
   for(const y of [2.71,3.31,3.827]){
    plate(a,y,.178,.166,.106,.039,steel,.014)
    bar(a+.037*hand,y-.077,.194,a+.037*hand,y+.077,.194,.027,alloy)
   }
   plate(b,3.081,.192,.091,.22,.032,steel)
   bar(b,3.12,.206,b,3.12,.274,.033,alloy)
   bar(b,3.12,.274,b+.191*hand,3.12,.274,.022,iron)
   for(const y of [2.64,3.86])bar(b,y,.179,b,y,.205,.036,steel)
  }
  return {window,door,plate,bar,bezel}
 }
 const aft=face(false,1),front=face(false,-1)
 aft.door(0,1)
 for(const k of [-1,1]){
  const wall=face(true,k)
  front.door(k*1.12,k)
  aft.window(k*1.039,true)
  for(let j=0;j<4;j++)wall.window((j-1.5)*1.32,j===1||j===2)
  for(const z of [-1.32,1.32]){
   wall.plate(z,2.837,.025,1.044,.436,.073,steel,.031)
   wall.plate(z,2.837,.069,.969,.366,.032,iron)
   for(let i=0;i<5;i++)wall.plate(z,2.698+i*.071,.099,.928,.027,.061,alloy).rotation.z=-k*.37
  }
  for(const z of [-2.713,2.713]){
   wall.bar(z,2.47,.079,z,4.11,.079,.038,alloy)
   for(const y of [2.62,3.81])wall.plate(z,y,.06,.126,.042,.149,steel)
  }
  // Keep the lower windows and the starboard escape ladder clear.
  const x=k*1.092,y=2.812
  aft.plate(x,y+.285,.068,.128,.183,.142,steel)
  aft.bezel(x,y,.156,.273,.068,0xb3421e)
  aft.bezel(x,y,.156,.349,.012,0x967855)
  for(let j=0;j<4;j++)mesh(new T.TorusGeometry(.273,.072,9,8,.39),mat(trim),boat,x,y,7.156).rotation.z=.586+j*Math.PI/2
  for(let i=0;i<4;i++){
   const z=1.48+1.31*i
   rod([k*2.181,3.89,z],[k*2.68,4.205,z],.041,steel)
  }
  box(k*2.46,4.193,3.87,.644,.132,5.85,white)
  for(const h of [4.576,4.95]){
   rod([k*2.733,h,1],[k*2.733,h,6.795],.026,alloy)
   rod([k*2.733,h,1],[k*2.06,h,1],.026,alloy)
   rod([k*2.733,h,6.795],[k*2.396,h,7.23],.026,alloy)
   const end=k>0?2.15:1.44
   rod([k*2.396,h,7.23],[end,h,7.23],.026,alloy)
  }
  for(let i=0;i<=6;i++)rod([k*2.733,4.23,1+i*.966],[k*2.733,4.967,1+i*.966],.028,alloy)
  for(const [x,z] of [[k*2.396,7.23],[k*2.06,1]])rod([x,4.17,z],[x,4.957,z],.029,alloy)
  box(k*2.42,5.96,2.06,.22,.22,.39,k===1?0x207c53:0xc04332)
 }
 for(const x of [-1.45,-.47,.48,1.44,2.15])rod([x,4.176,7.23],[x,4.963,7.23],.027,alloy)
 for(const x of [1.49,2.025]){
  rod([x,2.46,7.398],[x,4.83,7.398],.029,alloy)
  rod([x,4.83,7.398],[x,4.951,7.23],.029,alloy)
  for(const y of [2.536,3.817])rod([x,y,7.398],[x,y,6.961],.029,steel)
 }
 for(let j=0;j<7;j++)box(1.757,2.596+j*.266,7.398,.542,.038,.113,steel)
}

// The imported bridge has continuous raked glass behind five window
// frames. Project the rain in panel space, matching the moving wipers.
export function wheelhouse(boat,U,shipPower){
 const sweep={value:0}
 const glazing=new T.MeshStandardMaterial({
  color:0x243d48,roughness:.115,metalness:.57,envMapIntensity:.58,
  transparent:true,opacity:.4,depthWrite:false
 })
 glazing.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,{bridgeSky:U.lightMix,wet:U.rain,clockTime:U.t,grain:U.tex,sweep})
  sh.vertexShader=`varying vec2 paneUV;varying float frontPane;
`+sh.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   float level=(position.y-5.988)/1.177;
   frontPane=step(.9,-normal.z);
   float ux=abs(normal.x)>.9?(position.z-3.8)/.784:position.x/.65;
   paneUV=vec2(ux+.5,level);
  `)
  sh.fragmentShader='varying vec2 paneUV;varying float frontPane;uniform vec3 bridgeSky;uniform float wet,clockTime,sweep;uniform sampler2D grain;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
   vec2 pane=vec2(fract(paneUV.x),paneUV.y);
   vec2 edge=min(pane,1.-pane);
   float seal=1.-smoothstep(.012,.037,min(edge.x,edge.y));
   float angle=1.-abs(dot(normalize(vViewPosition),normal));
   vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
   float bead=texture2D(grain,paneUV*vec2(.18,.021)+vec2(0.,clockTime*.013)).g;
   float stream=wet*smoothstep(.68,.89,bead);
   float pass=acos(clamp((pane.x-.5)/.37,-1.,1.));
   float elapsed=mod(sweep-pass,6.283185);
   elapsed=min(elapsed,mod(sweep+pass,6.283185));
   stream*=1.-frontPane*smoothstep(.13,.16,edge.y)*smoothstep(.13,.14,edge.x)*exp(-elapsed*.77);
   float horizon=exp(-abs(ray.y+.18+.09*stream)*6.);
   outgoingLight+=vec3(.15,.23,.32)*(.12+horizon+stream*.5)*dot(bridgeSky,vec3(.8,.48,.13));
   outgoingLight*=1.-.89*seal;
   diffuseColor.a=clamp(.24+.43*bridgeSky.x+.52*angle*angle+.11*stream+.7*seal,.0,1.);
   #include <opaque_fragment>
  `)
 }
 // One instanced linkage per pane, driven by the same phase as the rain.
  const wipers=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({color:0x14212b}),15)
  wipers.name='Köprüüstü silecekleri'
  wipers.scale.x=.65/.83
  boat.add(wipers)
  wipers.frustumCulled=false
  const pivot=new T.Object3D(),link=new T.Object3D()
  pivot.rotation.x=-.198
  function bar(i,x,y,z,w,h,a){
   link.position.set(x,y,z);link.rotation.z=a;link.scale.set(w,h,.022)
   link.updateMatrix()
   wipers.setMatrixAt(i,link.matrix.premultiply(pivot.matrix))
  }
  function pose(){
   const x=-.296*Math.cos(sweep.value),drop=Math.sqrt(.54*.54-x*x)
   for(let i=0;i<5;i++){
    pivot.position.set((i-2)*.83,6.5765,1.342)
    pivot.updateMatrix()
    for(let j=0;j<2;j++)bar(3*i+j,x*.5+(j-.5)*.059,.521-drop*.5,-.073,.019,.54,Math.atan2(x,drop))
    bar(3*i+2,x,.521-drop,-.042,.03,.675,0)
   }
   wipers.instanceMatrix.needsUpdate=true
  }
  pose()
  function wipeGlass(dt){
   const rain=U.rain.value
   if(!dt||!shipPower.value||(rain<.12&&!sweep.value))return
   sweep.value+=dt*shipPower.value*(2.1+3.54*rain)
   if(sweep.value>=Math.PI*2)sweep.value=rain<.12?0:sweep.value-Math.PI*2
   pose()
  }
 return {glazing,wipeGlass}
}
