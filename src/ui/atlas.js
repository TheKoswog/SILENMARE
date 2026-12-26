import {isTurkish} from '../i18n/i18n.js'
import {atlasSurface,depthKey} from './atlas-surface.js'
import {exclusion} from '../encounters/warship.js'

const tau=Math.PI*2,base=320,limit=2800
const bearing=a=>String((Math.round(a)+360)%360).padStart(3,'0')+'°'
const distance=m=>m>=1000?(m/1000).toFixed(2)+' km':Math.round(m)+' m'
const amber='#ffcf83',white='#f8f6e9',muted='#baccc6',red='#ff9479'
const icons=[
 'M5 12h14','M5 12h14M12 5v14',
 'M4 18 12 2l8 16-8-4zM6 22l6-3 6 3',
 'M2 5q2.5-3 5 0t5 0 5 0 5 0M2 11q2.5-3 5 0t5 0 5 0 5 0M2 17q2.5-3 5 0t5 0 5 0 5 0',
 'M5 15a4 4 0 0 1 .9-8A6 6 0 0 1 17.6 8a3.6 3.6 0 1 1 .4 7M10 13l-2 4m7-4-2 4m-1 2-1 2m6-3-1 2',
 'M13 3H4v18h9M10 12h12m-5-5 5 5-5 5'
]

export function oceanAtlas(renderer,U,meteo){
 let level=0,span=base,blend=0,follow=true,east=0,north=0,weather=false
 let surface,tr,goal=null,chart=true
 const track=[]
 const layer=document.createElement('canvas'),ctx=layer.getContext('2d')
 const tools=document.createElement('div')
 layer.id='atlasPlot';tools.id='atlasTools'
 tools.setAttribute('role','group')
 layer.hidden=tools.hidden=true
 document.body.append(layer,tools)
 const actions=[()=>zoom(1.45),()=>zoom(1/1.45),()=>follow=!follow,()=>chart=!chart,()=>weather=!weather,close]
 const buttons=icons.map((path,i)=>{
  const b=document.createElement('button')
  b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg><span></span>'
  b.onclick=()=>{
   actions[i]()
   if(i===3||i===4)b.setAttribute('aria-pressed',String(i===3?chart:weather))
  }
  tools.append(b)
  return b
 })
 buttons[3].setAttribute('aria-pressed','true')
 buttons[4].setAttribute('aria-pressed','false')
 function close(){level=0;follow=true}
 function zoom(factor){
  level=Math.min(Math.log(limit/base),level+Math.log(factor))
  if(level<.0001)close()
 }
 function update(x,d,ease,blocked){
  const last=track.at(-1)
  if(!last||Math.hypot(x-last.x,d-last.d)>=5){
   track.push({x,d})
   if(track.length>900)track.shift()
  }
  if(blocked)close()
  if(!level&&!blend)return
  if(follow){east=x;north=d}
  const target=level>0?1:0
  blend=blocked?0:blend+(target-blend)*ease*.68
  if(Math.abs(target-blend)<.009)blend=target
  span+=(base*Math.exp(level)-span)*ease
  if(!blend){
   span=base
   document.body.classList.remove('patrolPlotted')
  }
  if(tr!==isTurkish()){
   tr=isTurkish()
   const names=tr?['Uzaklaştır','Yakınlaştır','Gemiye odaklan','Derinlik çizgileri','Yağış','Haritayı kapat (Z)']:
    ['Zoom out','Zoom in','Follow ship','Depth contours','Precipitation','Close chart (Z)']
   const captions=tr?['','','TAKİP','DERİNLİK','YAĞIŞ','KAPAT']:['','','FOLLOW','DEPTH','RAIN','EXIT']
   tools.setAttribute('aria-label',tr?'Harita araçları':'Chart tools')
   buttons.forEach((b,i)=>{
    b.title=names[i];b.setAttribute('aria-label',names[i])
    b.lastElementChild.textContent=captions[i]
   })
  }
  document.body.classList.toggle('inAtlas',blend>.32)
  layer.hidden=!blend;tools.hidden=blend<.56||!level
  layer.style.opacity=blend
  buttons[2].setAttribute('aria-pressed',String(follow))
 }
 function line(coords,color,width=1,dash=[]){
  ctx.beginPath();ctx.setLineDash(dash);ctx.strokeStyle=color;ctx.lineWidth=width
  for(let i=0;i<coords.length;i+=2)ctx.lineTo(coords[i],coords[i+1])
  ctx.stroke();ctx.setLineDash([])
 }
 function ring(x,y,r,color,fill,dash=[]){
  ctx.beginPath();ctx.arc(x,y,r,0,tau)
  if(fill){ctx.fillStyle=fill;ctx.fill()}
  ctx.lineWidth=1;ctx.strokeStyle=color;ctx.setLineDash(dash);ctx.stroke();ctx.setLineDash([])
 }
 function text(label,x,y,size,color=white,align='left',weight=500){
  ctx.font=weight+' '+size+'px Bahnschrift, Arial, sans-serif'
  ctx.fillStyle=color;ctx.textAlign=align
  ctx.shadowColor='#000e';ctx.shadowBlur=5;ctx.fillText(label,x,y);ctx.shadowBlur=0
 }
 function vessel(px,py,rotation,color,size){
  ctx.save();ctx.translate(px,py);ctx.rotate(rotation)
  ctx.scale(size,size)
  ctx.beginPath();ctx.moveTo(0,-14);ctx.lineTo(9,10);ctx.lineTo(0,6);ctx.lineTo(-9,10);ctx.closePath()
  ctx.lineWidth=3;ctx.strokeStyle='#051925';ctx.stroke()
  ctx.fillStyle=color;ctx.fill();ctx.restore()
 }
 function grid(w,h,pitch,x,y){
  // Keep one-pixel rules aligned while the camera follows the ship.
  const ratio=ctx.getTransform().a,snap=n=>(Math.floor(n*ratio)+.5)/ratio
  const startX=(x%pitch+pitch)%pitch,startY=(y%pitch+pitch)%pitch
  ctx.save()
  ctx.lineWidth=1/ratio
  const fade=ctx.createLinearGradient(0,0,0,h)
  const edge=Math.min(.18,92/h)
  fade.addColorStop(edge,'#deecda00');fade.addColorStop(edge+.09,'#deecda33')
  fade.addColorStop(.91-edge,'#deecda33');fade.addColorStop(1-edge,'#deecda00')
  ctx.beginPath();ctx.setLineDash([2,5]);ctx.strokeStyle=fade
  for(let i=startX;i<w;i+=pitch){ctx.moveTo(snap(i),0);ctx.lineTo(snap(i),h)}
  for(let j=startY;j<h;j+=pitch){ctx.moveTo(0,snap(j));ctx.lineTo(w,snap(j))}
  ctx.stroke()
  ctx.beginPath();ctx.setLineDash([]);ctx.strokeStyle='#deecda72'
  for(let i=startX;i<w;i+=pitch)for(let j=startY;j<h;j+=pitch){
   if(j<edge*h+12||j>h-edge*h-12)continue
   const a=snap(i),b=snap(j)
   ctx.moveTo(a-4,b);ctx.lineTo(a+4,b);ctx.moveTo(a,b-4);ctx.lineTo(a,b+4)
  }
  ctx.stroke();ctx.restore()
 }
 function soundings(w,h,s,gap,X,Y,x,d){
  // Select the most pronounced high or low in each survey cell.
  const left=Math.floor((east-w/(2*s))/gap),bottom=Math.floor((north-span/2)/gap)
  ctx.font='500 '+(h>=1050?14:12)+'px Bahnschrift, Arial, sans-serif';ctx.textAlign='center'
  const patrol=U.patrol.value
  for(let i=left;i<=left+1+w/(gap*s);i++)for(let j=bottom;j<=bottom+1+span/gap;j++){
   let u,b,z,score=-1
   for(let k=0;k<5;k++){
    const e=(i+.5+.27*Math.sin(27*i+19*j+2.4*k))*gap,n=(j+.5+.27*Math.cos(13*i-23*j+2.4*k))*gap
    const depth=surface.depth(e,n),weight=Math.abs(depth-62)
    if(weight>score){u=e;b=n;z=depth;score=weight}
   }
   const a=X(u),c=Y(b)
   if(a<28||a>w-28||c<88||c>h-92||Math.hypot(u-x,b-d)*s<80)continue
   if((a<300||a>w-235)&&c<135)continue
   if(goal&&Math.abs(a-X(goal.x))<94&&Math.abs(c-Y(goal.d))<60)continue
   if(U.patrolFade.value&&Math.abs(a-X(patrol.x))<126&&Math.abs(c-Y(-patrol.y))<40)continue
   ctx.fillStyle=z<21?'#0c302de6':'#e0ede3db'
   ctx.shadowColor=z<21?'#f6e4b6':'#091c1b';ctx.shadowBlur=3
   ctx.beginPath();ctx.arc(a,c,1.45,0,tau);ctx.fill()
   ctx.fillText(z,a,c+15)
  }
  ctx.shadowBlur=0
 }
 function ship(px,py,yaw,v,s,t){
  ctx.save();ctx.translate(px,py);ctx.rotate(-yaw)
  const size=Math.min(1.2,Math.max(.72,s*.72))
  const wake=Math.min(1,Math.abs(v)*.24)
  ctx.scale(size,size)
  if(wake>.01){
   ctx.save();ctx.scale(1,Math.sign(v))
   const foam=ctx.createLinearGradient(0,0,0,110)
   foam.addColorStop(0,'#d8fff8');foam.addColorStop(1,'#bcefe400')
   ctx.globalAlpha=wake*.8
   for(const side of [-1,1])for(let i=0;i<5;i++){
    ctx.beginPath()
    for(let k=0;k<=100;k+=2){
     const ripple=Math.sin(k*.42+i*8-t*3)+Math.sin(k*.25-i+t*2)
     ctx.lineTo(side*(5+k*(.14+i*.045)+ripple*.82),k-7+i*4)
    }
    ctx.strokeStyle=foam;ctx.lineWidth=1.3;ctx.stroke()
   }
   ctx.restore()
  }
  line([0,-30,0,-125/size],'#f5f6dfba',1.25,[4,5])
  ring(0,0,27,'#e9f2de70','#0a262845')
  for(let j=0;j<4;j++){line([27,0,32,0],'#faf9e199',1.3);ctx.rotate(tau/4)}
  ctx.beginPath();ctx.moveTo(0,-20)
  ctx.quadraticCurveTo(6,-15,6,-8);ctx.lineTo(6,15)
  ctx.quadraticCurveTo(0,18,-6,15);ctx.lineTo(-6,-8)
  ctx.quadraticCurveTo(-6,-15,0,-20)
  ctx.fillStyle=white;ctx.strokeStyle='#041617';ctx.lineWidth=3;ctx.stroke();ctx.fill()
  ctx.fillStyle='#355052';ctx.fillRect(-3.5,-9,7,11);ctx.fillRect(-4,5,8,4)
  ctx.fillStyle=amber;ctx.fillRect(-3,11,6,3)
  ctx.restore()
 }
 function instruments(w,h,pad,compact,yaw,v,z,wind,step,pitch){
  const narrow=w<560
  const labels=tr?['ROTA','HIZ','DERİNLİK']:['HDG','SPEED','DEPTH']
  const values=[bearing(-yaw*360/tau),(v*1.94384).toFixed(1)+' kn',z+' m']
  const gap=compact?65:85
  ctx.letterSpacing='2px'
  text(tr?'SEYİR HARİTASI':'SEA CHART',pad,pad+10,compact?11:13,amber,'left',600)
  ctx.letterSpacing='1px'
  for(let i=0;i<3;i++){
   const left=pad+i*gap
   if(i)line([left-13,pad+26,left-13,pad+58],'#d6e2cc47')
   text(labels[i],left,pad+33,compact?9:10,muted)
   ctx.letterSpacing='0px'
   text(values[i],left,pad+57,compact?15:20)
   ctx.letterSpacing='1px'
  }
  ctx.letterSpacing='0px'
  const ax=w-pad-(compact?21:37),ay=pad+(compact?22:33)
  ctx.save();ctx.translate(ax,ay)
  if(compact)ctx.scale(.76,.76)
  ring(0,0,27,'#e2dabe66','#08181a54')
  for(let j=0;j<36;j++){
   line([0,-27,0,j%3?-24:-21],j%3?'#e6e1ca72':'#e6e1cabb')
   ctx.rotate(tau/36)
  }
  for(let j=0;j<4;j++){
   const r=j?18:26
   ctx.beginPath();ctx.moveTo(-4,0);ctx.lineTo(0,-r);ctx.lineTo(4,0)
   ctx.fillStyle=j?'#e0e5dccc':amber;ctx.fill()
   ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-r);ctx.lineTo(4,0)
   ctx.fillStyle='#172d2d91';ctx.fill()
   ctx.rotate(tau/4)
  }
  ring(0,0,3,amber,'#122426')
  text(tr?'K':'N',0,-32,12,amber,'center',600)
  ctx.restore()
  if(!narrow){
   text(tr?'RÜZGÂR':'WIND',ax-53,ay-6,10,muted,'right')
   text(bearing(wind.from)+'   '+wind.wind.toFixed(1)+' kn',ax-53,ay+14,15,white,'right')
  }
  const y=h-39
  if(w>=900&&h>=470&&chart){
   const ramp=ctx.createLinearGradient(36,0,214,0)
   for(const [i,[depth,color]] of depthKey.entries()){
    const k=i/(depthKey.length-1)
    ramp.addColorStop(k,color)
    if(i===0||i===3||i===5||i===7)text(depth+(i===7?' m':''),36+k*178,y-45,11,muted,i?'center':'left')
   }
   ctx.fillStyle=ramp;ctx.fillRect(36,y-39,178,4)
  }
  if(w>=800){
   let len=pitch
   while(len>102)len/=2
   const a=125-len/2
   line([a,y+5,a,y+10,a+len,y+10,a+len,y+5],white,1.3)
   line([125,y+7,125,y+10],white)
   text(distance(step*len/pitch),125,y,13,white,'center')
  }
 }
 function draw(x,d,yaw,v,t,contacts,fixes,range){
  surface??=atlasSurface(renderer,U,meteo)
  surface.draw(east,north,span,blend,chart,weather)
  const w=innerWidth,h=innerHeight,dpr=Math.min(devicePixelRatio,1.5)
  if(layer.width!==Math.round(w*dpr)||layer.height!==Math.round(h*dpr)){
   layer.width=Math.round(w*dpr);layer.height=Math.round(h*dpr)
  }
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,layer.width,layer.height)
  const s=h/span,X=a=>w/2+(a-east)*s,Y=a=>h/2-(a-north)*s
  const compact=w<670||h<470,pad=compact?18:36
  ctx.setTransform(dpr,0,0,dpr,0,0)
  const step=[25,50,100,200,250,500,1000].find(i=>i*s>=Math.min(172,h*.23))
  const pitch=step*s
  if(chart){
   grid(w,h,pitch,X(0),Y(0))
   if(!weather)soundings(w,h,s,pitch<205?step*2:step,X,Y,x,d)
  }
  const px=X(x),py=Y(d)
  if(track.length>1){
   ctx.beginPath()
   for(const a of track)ctx.lineTo(X(a.x),Y(a.d))
   ctx.lineTo(px,py);ctx.lineWidth=1.5;ctx.strokeStyle='#c3f5e1af';ctx.stroke()
  }
  const patrol=U.patrol.value,alpha=U.patrolFade.value
  // Leave the normal proximity warning visible if a pan or close zoom
  // takes the hostile ship past the edge of the chart.
  const a=X(patrol.x),b=Y(-patrol.y)
  document.body.classList.toggle('patrolPlotted',alpha>0&&a>12&&a<w-12&&b>15&&b<h-16)
  if(alpha>0){
   ctx.globalAlpha=alpha
   ring(a,b,exclusion*s,'#ff917ecc','#ff53381c',[6,5])
   vessel(a,b,-Math.atan2(patrol.w,patrol.z),red,.91)
   const left=a>w-180
   text('KESTREL 09',a+(left?-19:19),b-3,12,red,left?'right':'left',600)
   text(distance(Math.hypot(x-patrol.x,d+patrol.y)),a+(left?-19:19),b+13,12,white,left?'right':'left')
   ctx.globalAlpha=1
  }
  for(const item of contacts)if(item.sink===null&&Math.hypot(item.chartX-x,item.chartD-d)<=range){
   const a=X(item.chartX),b=Y(item.chartD)
   ctx.strokeStyle=amber;ctx.lineWidth=1.5;ctx.strokeRect(a-4,b-4,8,8)
  }
  for(const pin of fixes){
   const a=X(pin.x),b=Y(pin.d)
   line([a,b-6,a+6,b,a,b+6,a-6,b,a,b-6],pin.read?'#c0d0cb':amber,2)
  }
  if(goal){
   const a=X(goal.x),b=Y(goal.d),dx=goal.x-x,dy=goal.d-d
   line([px,py,a,b],amber,1.3,[5,4])
   ring(a,b,6,amber,'#23160788')
   const label=bearing(Math.atan2(dx,dy)*360/tau)+'  ·  '+distance(Math.hypot(dx,dy))
   const labelX=Math.max(67,Math.min(w-67,a)),labelY=b<50?b+23:b-30
   if(a>=0&&a<=w&&b>=0&&b<=h){
    ctx.beginPath();ctx.roundRect(labelX-59,labelY-14,118,35,4)
    ctx.fillStyle='#061919e6';ctx.fill()
    text(label,labelX,labelY,13,amber,'center')
    text((tr?'Derinlik  ':'Depth  ')+surface.depth(goal.x,goal.d)+' m',labelX,labelY+15,12,white,'center')
   }
  }
  ship(px,py,yaw,v,s,t)
  if(!follow&&(px<0||py<0||px>w||py>h)){
   const k=Math.min((w/2-25)/Math.abs(px-w/2),(h/2-25)/Math.abs(py-h/2))
   const edge=w/2+(px-w/2)*k
   vessel(edge,h/2+(py-h/2)*k,Math.atan2(px-w/2,h/2-py),white,.75)
  }
  instruments(w,h,pad,compact,yaw,v,surface.depth(x,d),meteo.sample(),step,pitch)
 }
 return {
  update,draw,zoom,
  get open(){return level>0},get blend(){return blend},
  toggle(){if(level)close();else level=Math.log(1.65)},
  pan(dx,dy){follow=false;east-=dx*span/innerHeight;north+=dy*span/innerHeight},
  mark(px,py){
   const x=east+(px-innerWidth/2)*span/innerHeight,d=north-(py-innerHeight/2)*span/innerHeight
   goal=goal&&Math.hypot(x-goal.x,d-goal.d)<18*span/innerHeight?null:{x,d}
  }
 }
}
