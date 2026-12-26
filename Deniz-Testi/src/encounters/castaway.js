import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Metres, face down. The local +z axis runs from shoulders toward the boots.
export function castaway(index,noise){
 const second=index===1,third=index===2
 const root=new T.Group(),joints=[]
 root.name='Denizde bulunan kişi'
 const cloth=new T.MeshStandardMaterial({vertexColors:true,roughness:.66,metalness:.01,side:T.DoubleSide})
 // Keep wet patches and the small woven pattern attached to each moving limb.
 if(noise)cloth.onBeforeCompile=sh=>{
  sh.uniforms.weave=noise
  const header='varying vec3 yarn;\n'
  sh.vertexShader=header+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n yarn=position;')
  sh.fragmentShader=header+'uniform sampler2D weave;\n'+sh.fragmentShader
   .replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 thread=yarn.xz+yarn.y*vec2(.59,-.78);
    vec3 nap=texture2D(weave,thread*vec2(1.51,1.13)).rgb;
    float wet=smoothstep(.19,.83,texture2D(weave,thread*.065).g*.68+.32*nap.r);
    diffuseColor.rgb*=(.82+.36*nap.b)*(1.-.23*wet);
   `).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=.8-.38*wet+.12*(nap.g-.5);
   `)
 }

 const coat=third?0x463449:second?0x99461e:0x586b69,trim=third?0x272436:second?0x432e25:0x233b47
 const pants=third?0x605346:second?0x24303b:0x303539,boot=0x171c20,band=third?0x73555c:0xd6d0a7,skin=third?0x795343:second?0x956048:0xbb8a70
 root.scale.setScalar([1,.95,1.065][index])
 const red=new T.Color(0x641817),side=second?1:-1
 let pieces=[]
 function finish(parent){
  const g=mergeGeometries(pieces)
  pieces.forEach(part=>part.dispose())
  pieces=[]
  const mesh=new T.Mesh(g,cloth)
  mesh.castShadow=mesh.receiveShadow=true
  parent.add(mesh)
 }
 function tint(g,color){
  g.deleteAttribute('uv')
  const c=new T.Color(color),rgb=[]
  for(let i=0;i<g.attributes.position.count;i++)rgb.push(c.r,c.g,c.b)
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  pieces.push(g)
 }
 function oval(color,center,scale,tilt=0){
  const g=new T.SphereGeometry(1,20,14)
  g.scale(...scale);g.rotateZ(tilt);g.translate(...center)
  tint(g,color)
 }
 function piping(color,r,points){
  const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
  tint(new T.TubeGeometry(path,points.length*3,r,6),color)
 }
 // Loft each garment over an elliptical profile. Rings bunch around the
 // elbows, cuffs and knees. Stitching, folds and soaked cloth share one mesh.
 function fabric(from,to,profile,base,folds=.04,stain=false){
  const origin=new T.Vector3(...from),line=new T.Vector3(...to).sub(origin)
  const forward=line.clone().normalize(),right=new T.Vector3().crossVectors(new T.Vector3(0,1,0),forward).normalize()
  const up=new T.Vector3().crossVectors(forward,right)
  const xyz=[],rgb=[],index=[],steps=32,point=new T.Vector3(),color=new T.Color()
  const length=line.length()
  let row=0
  for(let i=0;i<profile.length-1;i++){
   const [lo,a,b,tint]=profile[i],[hi,aa,bb]=profile[i+1]
   const count=Math.max(1,Math.ceil((hi-lo)*length/.012))
   for(let j=0;j<count+(i===profile.length-2?1:0);j++,row++){
    const f=j/count,u=lo+(hi-lo)*f
    for(let k=0;k<steps;k++){
     const theta=k*2*Math.PI/steps
     const X=Math.cos(theta),Y=Math.sin(theta)
     const phase=u*length*71+4.6*X+1.8*Math.sin(3*theta+u*12)+origin.x*23
     const crease=Math.sin(phase+1.1*Math.sin(phase*.53))*(.64+.36*Math.cos(8*u+theta))
     const wrinkle=1+folds*(.78*crease+.64*Math.sin(17*u-3*X)+.51*Math.cos(theta*5+6*u)
      +.36*Math.sin(2.37*phase+theta*7)+.37*Math.sin(8*theta+u*19))
     point.copy(origin).addScaledVector(line,u)
      .addScaledVector(right,(a+f*(aa-a))*X*wrinkle)
      .addScaledVector(up,(b+f*(bb-b))*Y*wrinkle)
     if(stain){
      // Tailor the back and yoke around the shoulder blades and lower spine.
      const spine=Math.exp(-point.x*point.x*910)
      point.y+=Y*(.017*Math.sin(3.3*u+.5)*Math.sin(7*theta+u*2)-.016*spine)
      point.x+=.013*Math.sin(u*5.5+side)
     }
     xyz.push(point.x,point.y,point.z)
     color.set(tint??base)
     if(stain){
      const edge=.021*Math.sin(38*point.z+8*X)+.012*Math.cos(63*point.x-20*point.z)
      const dist=Math.hypot((point.x-side*.114)*1.35,point.z+.35)+edge
      color.lerp(red,.84*(1-T.MathUtils.smoothstep(dist,.033,.126)))
      if(u>.23&&u<.905&&Y>.08){
       if(k===8||k===3||k===13)color.multiplyScalar(.62)
       if((k===2||k===14)&&second)color.set(trim)
       if((k===4||k===12)&&!third&&u<.47)color.set(band)
       if(u>.797&&u<.827&&!third)color.set(band)
      }
      if(u>.9&&u<.94&&k%3===0)color.multiplyScalar(1.48)
     }
     color.multiplyScalar((k%16===0?.63:1)*(.88+.092*crease+.06*Math.sin(k*19+row*11)))
     rgb.push(color.r,color.g,color.b)
     if(row){
      const v=row*steps+k,w=row*steps+(k+1)%steps
      index.push(v-steps,w-steps,v,w-steps,w,v)
     }
    }
   }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setIndex(index);g.computeVertexNormals()
  pieces.push(g)
 }
 // Shoulder yoke, reflective tape, gathered waist and raised collar.
 fabric([0,0,-.55],[0,0,.085],[
  [0,.09,.079,trim],[.058,.19,.124,trim],[.13,.241,.151,trim],[.194,.249,.156,band],
  [.229,.246,.157],[.35,.227,.155],[.69,.174,.127],[.82,.187,.13],[.9,.171,.117,trim],
  [.94,.195,.129,trim],[.97,.18,.109],[1,.135,.086]],coat,.046,true)
 oval(pants,[0,-.006,.074],[.187,.133,.144])
 fabric([0,.018,-.598],[0,.033,-.477],[[0,.104,.1],[.19,.15,.141],[.36,.154,.149],[.9,.148,.136],[1,.14,.12]],trim,.037)
 // Folded storm hood, drawcord, gathered hem and belt keeper.
 fabric([0,.104,-.547],[.008,.137,-.333],[[0,.086,.029],[.18,.143,.055],[.31,.166,.058],
  [.39,.17,.053,trim],[.46,.163,.061],[.71,.143,.045],[.91,.096,.027],[1,.04,.003]],second?0xb05221:trim,.085)
 piping(trim,.005,[[-.11,.16,-.486],[-.044,.191,-.454],[.018,.198,-.443],[.107,.178,-.47]])
 for(const s of [-1,1]){
  fabric([s*.11,.093,.025],[s*.113,.098,.103],[[0,.012,.006],[.27,.017,.013],[.76,.016,.009],[1,.012,.004]],trim)
 }
 // Separate the neck, jaw and hairline. Turn each submerged face to one side.
 oval(skin,[0,-.039,-.588],[.074,.077,.088])
 const headStart=pieces.length
 oval(skin,[0,0,0],[.088,.104,.115])
 oval(skin,[0,-.058,.047],[.066,.054,.074])
 oval(skin,[0,-.102,.021],[.018,.024,.031])
 for(const s of [-1,1]){
  oval(skin,[s*.085,-.004,.016],[.014,.024,.033])
  oval(0x634538,[s*.097,-.004,.016],[.005,.014,.021])
 }
 if(third||second){
  const hair=third?0x544f49:0x221916
  oval(hair,[0,.023,-.022],[.093,.093,.109])
  // Clumps lie along the curved crown and taper towards the wet nape.
  for(let j=-12;j<=12;j++){
   const x=j*.0072,d=Math.sqrt(1-(x/.098)**2)
   const lock=j%3?hair:third?0x77746e:0x362822
   piping(lock,.0056,[[x*.69,.036*d,-.119*d],[x+.003,.097*d,-.078*d],
    [x+.006,.116*d,-.019*d],[x,.097*d,.043*d],[x*.78,.068*d,.083*d+.01*Math.sin(j*7)]])
  }
 }else{
  oval(0x242e32,[0,.006,-.045],[.098,.114,.109])
  fabric([0,0,-.075],[0,0,-.008],[[0,.093,.105],[.12,.105,.119],[.91,.102,.117],[1,.092,.105]],0x36434a,.022)
  for(let j=0;j<27;j++){
   const a=Math.PI*j/26
   piping(0x232e34,.0027,[-.069,-.043,-.015].map(z=>[.103*Math.cos(a),.117*Math.sin(a),z]))
  }
 }
 for(const g of pieces.slice(headStart)){
  g.rotateZ(second?.84:third?-.96:-.57);g.rotateY(third?.18:-.13);g.translate(side*.015,-.034,-.66)
 }
 finish(root)
 for(const s of [-1,1]){
  const bent=s===side
  const shoulder=[s*.186,0,-.43]
  const elbow=[s*(bent?.432:second?.302:.408),bent?-.009:-.023,bent?-.589:second?-.15:-.22]
  const wrist=[s*(bent?.39:second?.41:.63),bent?-.018:-.044,bent?-.855:second?.084:-.092]
  const sleeve=new T.Group()
  sleeve.position.set(...shoulder)
  const local=p=>p.map((x,i)=>x-shoulder[i])
  const torn=!second&&s===(third?1:-1)
  let forearm
  if(torn){
   // A collapsed, torn sleeve ends just below the shoulder.
   fabric([0,0,0],[s*.115,-.055,-.025],[[0,.102,.11],[.48,.094,.085],[.81,.084,.055,trim],[1,.052,.022]],coat,.17)
   oval(trim,[s*.11,-.054,-.025],[.025,.033,.069])
   for(let j=-2;j<=2;j++)oval(coat,[s*(.121+.008*Math.cos(j*4)),-.059,j*.024-.025],[.035,.009,.013],s*-.54)
  }else{
   fabric([0,0,0],local(elbow),[[0,.097,.111],[.24,.096,.103],[.58,.087,.091,band],[.682,.088,.091],[.92,.079,.086],[1,.083,.077]],coat,.059)
   oval(coat,local(elbow),[.083,.08,.085])
   finish(sleeve)
   forearm=new T.Group()
   forearm.position.set(...local(elbow))
   sleeve.add(forearm)
   fabric(local(elbow),local(wrist),[[0,.082,.079],[.42,.079,.072],[.78,.066,.063],[.85,.067,.064,trim],[.97,.049,.048,trim],[1,.043,.045]],coat,.065)
   const handStart=pieces.length
   oval(boot,[0,-.018,.045],[.041,.026,.062])
   oval(0x313534,[0,.002,.055],[.033,.009,.042])
   for(let j=0;j<4;j++){
    const z=.098-.005*Math.abs(j-1),x=(j-1.5)*.018
    piping(boot,.009,[[x,-.021,z-.025],[x,-.026,z+.014],[x*.98,-.043,z+.036],[x*.96,-.065,z+.037]])
   }
   oval(boot,[-s*.041,-.021,.071],[.019,.019,.034])
   for(const g of pieces.slice(handStart)){
    g.rotateY(Math.atan2(wrist[0]-elbow[0],wrist[2]-elbow[2]))
    g.translate(...local(wrist))
   }
   for(const g of pieces)g.translate(...local(elbow).map(x=>-x))
  }
  finish(forearm||sleeve)
  root.add(sleeve)
  const hip=[s*.092,0,.091],knee=[s*(bent?.228:.116),bent?-.04:-.024,.476]
  const ankle=[s*(bent?.135:second?.264:.17),bent?-.063:-.016,bent?.871:.855]
  const leg=new T.Group()
  leg.position.set(...hip)
  const offset=p=>p.map((x,i)=>x-hip[i])
  fabric([0,0,0],offset(knee),[[0,.097,.114],[.3,.103,.116],[.68,.09,.096],[.89,.082,.082],[1,.079,.078]],pants,.036)
  oval(pants,offset(knee),[.079,.077,.08])
  fabric([s*.021,.088,.057],[s*.054,.082,.19],[[0,.049,.012],[.12,.061,.024],[.28,.062,.024,0x1e2224],[.32,.06,.021],[.89,.06,.018],[1,.046,.005]],pants,.014)
  finish(leg)
  const shin=new T.Group()
  shin.position.set(...offset(knee))
  leg.add(shin)
  fabric(offset(knee),offset(ankle),[[0,.077,.078],[.28,.081,.085],[.56,.074,.073],[.74,.073,.07],[.97,.058,.061],[1,.056,.05]],pants,.058)
  const [ax,ay,az]=offset(ankle)
  fabric([ax,ay,az-.155],[ax,ay,az+.049],[[0,.072,.072],[.08,.076,.076],[.19,.071,.069],[.7,.057,.062],[1,.059,.061]],boot,.023)
  oval(boot,[ax,ay-.051,az+.017],[.06,.125,.065],s*.23)
  oval(0x101418,[ax,ay-.064,az+.076],[.063,.137,.021],s*.23)
  for(let j=-2;j<=4;j++){
   const y=j*.036
   const tread=new T.BoxGeometry(j===4?.074:.099,.017,.014)
   tread.rotateY((j%2?.12:-.12));tread.rotateZ(s*.23)
   tread.translate(ax+s*.23*y,ay-y,az+.094-.014*((y-.062)/.15)**2)
   tint(tread,0x202526)
  }
  fabric([ax,ay,az-.147],[ax,ay,az-.128],[[0,.072,.077],[.4,.076,.078],[1,.071,.072]],trim,.02)
  for(const g of pieces)g.translate(...offset(knee).map(x=>-x))
  finish(shin)
  root.add(leg)
  joints.push({sleeve,leg,s,forearm,shin,elbow,wrist,knee,ankle})
 }
 root.userData.joints=joints
 return root
}
