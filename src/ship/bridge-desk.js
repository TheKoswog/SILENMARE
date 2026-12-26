import * as T from 'three'
import vesselPhoto from '../../assets/images/bridge-news.jpg' with {type:'bytes'}
import {papers} from '../gameplay/case-stories.js'
import {isTurkish,decimal} from '../i18n/i18n.js'

function newsprint(sheet,photo,tr){
 const story=papers[0][tr?'tr':'en']
 const g=sheet.p
 g.fillStyle='#e7e0cd';g.fillRect(0,0,1024,790)
 g.fillStyle='#272a28';g.textAlign='center';g.font='bold 86px Georgia'
 g.fillText(tr?'Liman Postası':'The Harbour Post',512,92)
 for(const y of [17,112,150,734])g.fillRect(32,y,960,3)
 g.font='bold 20px Georgia'
 g.fillText(tr?'DENİZCİLİK     •     17 ARALIK     /     SAYI 481     •     LİMAN HABERLERİ':'SHIPPING     •     17 DECEMBER     /     NO. 481     •     HARBOUR EDITION',512,140)
 g.font='bold 52px Georgia';g.fillText(story.title,512,220,938)
 if(photo.naturalWidth){
  g.filter='grayscale(1) contrast(1.15)';g.globalAlpha=.89
  g.drawImage(photo,36,252,603,315);g.filter='none';g.globalAlpha=1
 }
 g.textAlign='left';g.font='italic 15px Georgia';g.fillText(story.caption,37,590,600)
 const column=(x,y,w,lines,para)=>{
  const words=para.split(' ')
  g.font='18px Georgia'
  for(let row=0;row<lines&&words.length;row++){
   let text=words.shift()
   while(words.length&&g.measureText(text+' '+words[0]).width<w)text+=' '+words.shift()
   g.fillText(text,x,y+row*22)
  }
 }
 column(665,267,321,21,story.body.join(' '))
 column(36,619,296,5,story.body[1]);column(345,619,292,5,story.body[2])
 g.font='italic 18px Georgia';g.fillText('OSWO   /   B–650',37,766)
 const fold=g.createLinearGradient(0,0,1024,0)
 for(const [t,c] of [[0,'#402c1b55'],[.06,'#564b3500'],[.47,'#41281000'],[.499,'#1b110b44'],[.506,'#fff4e25c'],[.548,'#fff4ed00'],[1,'#41210022']])fold.addColorStop(t,c)
 g.fillStyle=fold;g.fillRect(0,0,1024,790)
 sheet.map.needsUpdate=true
}

export function watchDesk(parts,room,screen,add,light,hit){
 const {Mug,Newspaper,ReadingLamp,Climate,Header,Panel,Keys}=parts
 const paper=screen(Newspaper,0,0,.0038,.266,.206,1024,790)
 const photo=new Image()
 // Package the press miniature as bytes so file:// never taints the WebGL map.
 const local=URL.createObjectURL(new Blob([vesselPhoto],{type:'image/jpeg'}))
 photo.onload=()=>{newsprint(paper,photo,isTurkish());URL.revokeObjectURL(local)}
 photo.onerror=()=>URL.revokeObjectURL(local)
 photo.src=local
 hit('coffee',Mug,0,.064,.018,.116,.127)
 // Thin convective wisps above the enamel rim. A cold draft carries them
 // sideways. Their opacity falls away as the drink cools during the watch.
 const mist=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,
  uniforms:{elapsed:{value:0},draft:{value:0},steam:{value:1}},
  vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 coord;uniform float elapsed,draft,steam;
  void main(){
   float h=coord.y,x=coord.x-.5-draft*h*h;
   float alpha=0.;
   for(int i=0;i<3;i++){
    float t=elapsed+float(i)*2.12;
    float u=x+.062*(float(i)-1.)+(.028+.065*h)*sin(h*10.-t*2.2)+.035*sin(h*16.-t*1.9);
    float width=.028+.079*h;
    alpha+=exp(-u*u/(width*width))*(.5+.45*sin(t*2.3-9.*h));
   }
   gl_FragColor=vec4(.83,.88,.92,.14*steam*alpha*smoothstep(.04,.26,h)*pow(1.-h,1.84));
  }`
 })
 const vapour=add(Mug,new T.PlaneGeometry(.158,.207),mist,0,.213,0)
 vapour.rotation.y=.89
 const seal=screen(Mug,0,0,0,.033,.046,128,172,false,true)
 // Wrap the printed insignia to the taper of the mug instead of
 // intersecting its curved face with the corners of a flat decal.
 seal.plane.geometry.dispose()
 seal.plane.geometry=new T.CylinderGeometry(.04195,.03799,.046,28,1,true,.315,.83)
 seal.plane.position.y=.067
 const mark=seal.p
 mark.strokeStyle='#103640';mark.lineWidth=5;mark.beginPath();mark.arc(64,60,51,0,2*Math.PI);mark.stroke()
 seal.print('⚓',64,59,70,'#153741','center','Segoe UI Symbol')
 seal.print('O S W O',64,138,24,'#153741')
 const lamp=light(0xffffff)
 hit('reading',ReadingLamp,-.144,.221,.008,.155,.061)
 for(const side of [-1,1]){
  const line=add(Header,new T.PlaneGeometry(.306,.046),lamp,.547*side,.407,-.925)
  line.rotation.x=Math.PI/2
  add(Header,new T.PlaneGeometry(.23,.0032),lamp,side*.547,-.33,-.712)
 }
 add(Header,new T.PlaneGeometry(.922,.0026),lamp,0,-.498,-.595)
 add(ReadingLamp,new T.PlaneGeometry(.119,.0038),lamp,-.144,.21,.019)
 const pool=screen(ReadingLamp,-.144,.006,.073,.384,.32,256,256,false,true)
 pool.plane.rotation.x=-Math.PI/2
 const beam=pool.p.createRadialGradient(128,128,4,128,128,124)
 beam.addColorStop(0,'#fffffff0');beam.addColorStop(.55,'#ffffff69');beam.addColorStop(1,'#ffffff00')
 pool.p.fillStyle=beam;pool.p.fillRect(0,0,256,256)
 pool.plane.material.blending=T.AdditiveBlending
 const under=add(ReadingLamp,new T.PlaneGeometry(.119,.031),lamp,-.144,.206,0)
 under.rotation.x=Math.PI/2
 const functionLabels=screen(Panel,-.015,-.105,.010,.178,.008,740,32,false,true)
 functionLabels.print('O S W O     /     M A R I N E       •       N X    2 1',370,17,22,'#9ea9af')
 const plate=screen(Keys,0,-.082,.011,.135,.008,622,38,false,true)
 plate.print('O S W O     /     H E L M       0 1',311,20,21,'#7b929e')
 const hvac=screen(Climate,-.028,-.012,.014,.102,.048,512,240)
 const ring=screen(Climate,.052,-.013,.041,.053,.053,256,256,true,true)
 const dial=ring.p
 for(let i=0;i<32;i++){
  const a=.8*Math.PI+1.4*Math.PI*i/31
  dial.lineWidth=5;dial.strokeStyle=i<15?'#62d0f3':i<17?'#ede7d3':'#f69255'
  dial.beginPath();dial.moveTo(128+109*Math.cos(a),128+109*Math.sin(a))
  dial.lineTo(128+121*Math.cos(a),128+121*Math.sin(a));dial.stroke()
 }
 ring.print('−     +',128,152,38,'#dbe3e7')
 const dot=add(Climate,new T.CircleGeometry(.0016,16),light(0xffffff),.052,0,.042)
 for(const [s,id] of [[-1,'dialCool'],[1,'dialWarm']])hit(id,Climate,.052+s*.0135,-.013,.044,.027,.058)
 hit('hvac',Climate,-.028,-.012,.016,.104,.05)
 const backlights=[]
 for(const [i,id] of ['cooler','warmer','fan','lamps'].entries()){
  const x=-.06+.04*i
  hit(id,Climate,x,-.071,.021,.037,.043)
  const icon=screen(Climate,x,-.071,.02,.021,.019,128,116,false,true)
  if(i<2)icon.print(i?'+':'−',64,60,81,i?'#ffa76a':'#8ad8ff')
  else{
   const c=icon.p;c.translate(64,58);c.fillStyle='#d4e0e5'
   c.strokeStyle='#e7eee7';c.lineWidth=6
   if(i===2){
    for(let j=0;j<4;j++){
     c.rotate(Math.PI/2);c.beginPath();c.moveTo(0,-5);c.bezierCurveTo(-14,-10,-24,-43,7,-39)
     c.bezierCurveTo(33,-36,6,-24,6,-4);c.closePath();c.fill()
    }
   }else{
    c.beginPath();c.arc(0,0,19,0,6.29);c.stroke()
    for(let j=0;j<8;j++){c.rotate(Math.PI/4);c.fillRect(-3,27,6,13)}
   }
   backlights.push(icon.plane.material)
  }
 }
 let last,language
 return state=>{
  const tr=isTurkish()
  if(language!==tr){newsprint(paper,photo,tr);language=tr}
  const {light:rgb,time}=room
  mist.uniforms.elapsed.value=time
  mist.uniforms.steam.value=Math.exp(-time/440)*(.7+room.cold*.58)
  mist.uniforms.draft.value=.05+.21*state.leftAir+.05*Math.sin(time*.89)
  pool.plane.material.color.copy(rgb).multiplyScalar(.027)
  lamp.color.copy(rgb).multiplyScalar(1.2).addScalar(.018)
  paper.plane.material.color.copy(rgb).multiplyScalar(.53).addScalar(.13+.31*state.day)
  vapour.rotation.x=-Mug.rotation.x
  const a=.8*Math.PI+1.4*Math.PI*(room.target-12)/20
  dot.position.set(.052+.013*Math.cos(a),-.013-.013*Math.sin(a),.042)
  backlights[0].color.set(room.enabled?0xa8e5ff:0x63676a)
  backlights[1].color.copy(lamp.color).addScalar(.11)
  const load=room.load>.14?1:room.load<-.14?-1:0
  const sig=[tr,room.temperature.toFixed(1),room.target,room.enabled,room.fan,load,Math.round(room.blower*5)].join('/')
  if(last===sig)return
  last=sig
  const color=load>0?'#ffb276':load<0?'#80d9ff':'#94dcce'
  hvac.p.fillStyle='#071319';hvac.p.fillRect(0,0,512,240)
  hvac.print(tr?'KABİN':'CABIN',20,37,32,'#93acb5','left')
  hvac.print('⏻',257,37,32,room.enabled?'#8ee4c1':'#6b8288','center','Segoe UI Symbol,Arial')
  hvac.print(room.enabled?(tr?'HEDEF':'SET'):'OFF',490,37,32,'#93acb5','right')
  hvac.print(decimal(room.temperature.toFixed(1))+'°',18,116,84,'#e6f3f4','left')
  hvac.print(room.enabled?room.target+'°C':'—',491,117,64,color,'right')
  hvac.print(!room.enabled?'OFF':load>0?(tr?'ISITMA':'HEAT'):load<0?(tr?'SOĞUTMA':'COOL'):(tr?'DENGE':'HOLD'),20,200,30,color,'left')
  hvac.print(room.fan?'FAN '+room.fan:'AUTO',323,200,29,'#bacbd0','right')
  for(let i=0;i<5;i++){hvac.p.fillStyle=i<Math.round(room.blower*5)?color:'#26363f';hvac.p.fillRect(347+i*30,205-i*6,20,13+i*6)}
  hvac.map.needsUpdate=true
 }
}
