import {colors} from '../weather/meteo.js'
import {isTurkish,decimal} from '../i18n/i18n.js'

const {PI,cos,sin,hypot}=Math
const mint='#98f7d3',pale='#d3fff1',amber='#ffcd7e',muted='#7eafae'
const bearing=n=>String((Math.round(n)%360+360)%360).padStart(3,'0')+'°'
const deg=PI/180
const distance=m=>m>=1000?(m/1000)+' km':m+' m'

// 1392 × 552. The outer circle, not the canvas edge, is the selected range.
// All world layers share one rotation and one metres-to-pixels transform.
export function radarDisplay(display,weather,scope){
 let p=scope.p
 // Only the scope texture updates at chart cadence. The readouts use the
 // right-hand portion of the original instrument coordinates.
 display.p.translate(-538,0)
 const ranges=[250,500,1000,2000]
 const plot={index:2,north:false,history:[],get range(){return ranges[plot.index]}}
 function label(x,y,text,size,color=pale,align='left',font='Bahnschrift,Arial'){
  p.font='500 '+size+'px '+font;p.fillStyle=color;p.textBaseline='middle';p.textAlign=align
  p.fillText(text,x,y)
 }
 function line(x,y,a,b,color,width=1.5){
  p.strokeStyle=color;p.lineWidth=width;p.beginPath();p.moveTo(x,y);p.lineTo(a,b);p.stroke()
 }
 function ring(r,color,fill=false){
  p.beginPath();p.arc(0,0,r,0,2*PI)
  if(fill){p.fillStyle=color;p.fill()}else{p.strokeStyle=color;p.lineWidth=1.6;p.stroke()}
 }
 function triangle(y,size,color){
  p.fillStyle=color;p.beginPath()
  p.moveTo(0,y-size);p.lineTo(size*.7,y+size);p.lineTo(0,y+size*.6);p.lineTo(-size*.7,y+size);p.closePath()
  p.lineWidth=3;p.strokeStyle='#082328';p.stroke();p.fill()
 }
 plot.record=({x,d})=>{
  const history=plot.history,prev=history.at(-1)
  if(!prev||hypot(prev.x-x,prev.d-d)>=4){
   history.push({x,d});if(history.length>360)history.shift()
  }
 }
 plot.scan=({x,d,yaw,t,contacts,detect,radio})=>{
  p=scope.p
  const tr=isTurkish(),{range,north,history}=plot
  const wind=weather.sample(),orient=north?0:yaw,c=cos(orient),s=sin(orient)
  const radius=222,scale=radius/range
  const world=(e,n)=>[scale*(c*e+s*n),scale*(s*e-c*n)]
  p.fillStyle='#061316';p.fillRect(0,0,800,552)

  p.save();p.translate(268,276)
  const grd=p.createRadialGradient(-25,-66,0,0,0,229)
  grd.addColorStop(0,'#102931');grd.addColorStop(1,'#06151b')
  ring(radius,grd,true)
  p.save();p.clip()
  weather.draw(p,x,d,orient,scale,t,false,false,true,true)
  for(let i=0;i<12;i++){
   const a=orient+i*PI/6
   line(0,0,radius*sin(a),-radius*cos(a),i%3?'#8ac7bd33':'#a9e9d559')
  }
  for(let i=1;i<5;i++){
   const r=radius*i/4
   ring(r,'#aeeadb61')
  }
  p.beginPath();p.moveTo(0,0);p.setLineDash([4,4]);p.strokeStyle='#d3f8ffb0';p.lineWidth=3
  for(let i=history.length-1;i>=0;i--)p.lineTo(...world(history[i].x-x,history[i].d-d))
  p.stroke()
  p.save();p.rotate(orient-yaw)
  line(0,-11,0,-radius,'#fff1b4cc',2.5)
  p.restore();p.setLineDash([])
  // Navigation contacts only within the player's installed sonar range.
  for(const item of contacts){
   const e=item.chartX-x,n=item.chartD-d
   if(item.sink!==null||hypot(e,n)>Math.min(range,detect))continue
   const [u,w]=world(e,n)
   p.fillStyle='#d5f7ff';p.fillRect(u-5,w-5,10,10)
   p.strokeStyle='#0b2a35';p.lineWidth=2;p.strokeRect(u-5,w-5,10,10)
  }
  for(const pin of radio.fixes){
   const [u,w]=world(pin.x-x,pin.d-d)
   p.save();p.translate(u,w);p.rotate(PI/4);p.strokeStyle=amber;p.lineWidth=4;p.strokeRect(-6,-6,12,12);p.restore()
  }
  if(wind.last){
   const [u,w]=world(wind.last.x-x,-wind.last.z-d)
   p.save();p.translate(u,w)
   p.beginPath();p.moveTo(1,-17);p.lineTo(-10,2);p.lineTo(-2,2);p.lineTo(-5,17)
   p.lineTo(11,-4);p.lineTo(4,-4);p.lineTo(10,-17);p.closePath()
   p.lineWidth=3;p.strokeStyle='#051520';p.stroke();p.fillStyle='#ffe077';p.fill()
   p.restore()
  }
  p.rotate(orient-yaw);triangle(0,13,'#fffdef')
  p.restore()
  ring(radius,'#a7d3c9')
  for(let i=0;i<72;i++){
   const a=orient+i*PI/36,l=i%6?i%2?4:7:12
   line(radius*sin(a),-radius*cos(a),(radius+l)*sin(a),-(radius+l)*cos(a),i%6?muted:pale,2)
   if(i%6===0){
    const cardinal=tr?'KDGB':'NESW'
    label(249*sin(a),-249*cos(a),i%18?i*5:cardinal[i/18],i%18?16:20,i?mint:amber,'center')
   }
  }
  p.save();p.rotate(orient-yaw);triangle(-225,9,amber);p.restore();p.restore()
  label(14,26,'WX',18,mint)
  label(517,26,north?'N-UP':'H-UP',17,muted,'right')
  label(14,528,distance(range),21,pale)
  label(518,528,decimal(distance(range/4)),17,muted,'right')

  scope.map.needsUpdate=true
 }
 plot.draw=({yaw,v,goal,motor,dropped,heat,rudder,boosting,clock,autopilot})=>{
  p=display.p
  const tr=isTurkish(),hdg=-yaw/deg,wind=weather.sample(),orient=plot.north?0:yaw
  // The centre is a strip compass and matched digital engine instruments.
  // The two bars indicate actual shaft speed and speed over water.
  const white='#e6f4fc',ice='#6adbf8',grey='#8ca5b5',gold='#eab977',red='#f5795c'
  const rule=(a,b,c,d)=>line(a,b,c,d,'#293c47',1.7)
  const grad=p.createLinearGradient(0,0,0,552)
  grad.addColorStop(0,'#11222c');grad.addColorStop(1,'#060f16')
  p.fillStyle=grad;p.fillRect(538,0,854,552)
  rule(538,0,538,552);rule(1068,0,1068,552)
  p.fillStyle='#162a36';p.fillRect(539,0,854,49)
  label(560,26,'NAV   /   01',18,white)
  if(autopilot){
   p.fillStyle='#11473f';p.fillRect(720,6,168,37)
   label(804,26,'AP   '+bearing(-autopilot.course/deg),24,mint,'center')
  }
  label(1046,26,clock,22,white,'right')
  label(1089,26,tr?'HAVA':'WEATHER',18,white)
  label(1368,26,tr?'RÜZGÂR':'WIND',16,ice,'right')
  // Compass labels fade out before their centre reaches the bezel.
  for(let i=Math.floor(hdg/5)-6;i<=Math.floor(hdg/5)+7;i++){
   const n=i*5,u=804+(n-hdg)*7.6
   if(u<555||u>1050)continue
   const major=n%10===0
   line(u,64,u,major?86:76,major?white:grey,major?2.4:1.5)
   if(major&&Math.abs(u-804)<226)label(u,106,bearing(n).slice(0,3),18,grey,'center')
  }
  p.fillStyle=gold;p.beginPath();p.moveTo(804,82);p.lineTo(794,60);p.lineTo(814,60);p.closePath();p.fill()
  label(561,153,'HDG',20,grey)
  label(804,153,bearing(hdg),46,white,'center')
  label(1045,153,tr?'GERÇEK':'TRUE',17,ice,'right')
  rule(559,192,1046,192);rule(804,212,804,371)
  const knots=v*1.94384,rpm=motor.rpm*(610+Math.abs(v)*82)
  const numeric=(x,y,value,size,col=white,align='left')=>label(x,y,value,size,col,align,'Bahnschrift,Arial')
  const mode=boosting?(tr?'TAM GÜÇ':'FULL POWER'):motor.running?(tr?'DEVREDE':'RUNNING'):
   motor.state==='stopping'?(tr?'DURUYOR':'STOPPING'):motor.busy?(tr?'MARŞ':'STARTING'):
   motor.state==='broken'||motor.state==='failed'?(tr?'ARIZA':'FAULT'):(tr?'DURDU':'STOPPED')
  for(const [left,title,unit,num,value,col,note] of [
   [561,tr?'SÜRAT':'SPEED','kn',decimal((Math.abs(knots)<.05?0:knots).toFixed(1)),Math.abs(knots)/50,knots<-.05?red:ice,
    (tr?'HEDEF   ':'SET   ')+decimal(goal.toFixed(1))+' kn'],
   [826,tr?'MOTOR':'ENGINE','rpm',Math.round(rpm),rpm/3000,heat>.5?red:mint,mode]
  ]){
   label(left,226,title,18,grey)
   numeric(left,274,num,48)
   label(left+213,282,unit,22,grey,'right')
   p.fillStyle='#273a42';p.fillRect(left,317,215,6)
   p.fillStyle=col;p.fillRect(left,317,215*Math.min(value,1),6)
   for(let j=0;j<=10;j++)line(left+21.5*j,305,left+21.5*j,312,grey,1.6)
   label(left,356,note,20,col)
  }
  rule(559,389,1046,389)
  const angle=Math.round(rudder*180/PI)
  label(563,421,tr?'İSKELE':'PORT',17,red)
  label(1044,421,tr?'SANCAK':'STBD',17,mint,'right')
  label(804,421,(tr?'DÜMEN   ':'RUDDER   ')+Math.abs(angle)+'°',21,white,'center')
  for(let i=-15;i<=15;i++){
   const x=804+i*15.5
   line(x,465,x,i%5?475:488,i<0?red:i>0?mint:white,i%5?1.7:3)
   if(i%5===0)label(x,509,Math.abs(i*2),16,grey,'center')
  }
  p.save();p.translate(804+Math.max(-1,Math.min(1,rudder/.56))*246,450)
  p.rotate(PI);triangle(0,11,white);p.restore()
  // Wind is relative to the same origin as the radar's compass rose.
  p.save();p.translate(1227,151);ring(75,'#466471')
  for(let i=0;i<36;i++){
   const a=i*PI/18+orient
   line(75*sin(a),-75*cos(a),67*sin(a),-67*cos(a),grey,i%9?1.5:4)
   if(!(i%9))label(90*sin(a),-90*cos(a),(tr?'KDGB':'NESW')[i/9],16,grey,'center')
  }
  p.rotate(orient+(wind.from+180)*deg)
  line(0,50,0,-41,ice,4);triangle(-45,15,ice);p.restore()
  numeric(1091,269,decimal(wind.wind.toFixed(1))+' kn',30)
  numeric(1369,269,bearing(wind.from),26,ice,'right')
  rule(1089,302,1370,302)
  const snow=wind.rain<.08&&wind.snow>.1
  for(const [row,title,v,color] of [
   [0,snow?(tr?'KAR':'SNOW'):(tr?'YAĞMUR':'RAIN'),snow?wind.snow:wind.rain,ice],
   [1,tr?'SAĞANAK':'SQUALL',wind.squall,wind.squall>.62?gold:mint],
   [2,tr?'MOTOR ISISI':'ENGINE HEAT',heat,heat>.5?red:gold]
  ]){
   const y=331+row*44
   label(1089,y,title,17,grey)
   line(1211,y,1303,y,'#273a42',5)
   line(1211,y,1211+92*v,y,color,5)
   numeric(1369,y,Math.round(v*100)+'%',19,white,'right')
  }
  rule(1089,446,1370,446)
  label(1089,474,tr?'DEMİR':'ANCHOR',17,grey)
  label(1369,474,dropped?(tr?'AŞAĞIDA':'DOWN'):(tr?'YUKARIDA':'UP'),18,dropped?gold:mint,'right')
  label(1089,519,tr?'EKO':'ECHO',15,grey)
  for(let i=0;i<colors.length;i++){
   p.fillStyle=colors[i];p.fillRect(1160+i*23.5,514,22,10)
  }
  display.map.needsUpdate=true
 }
 return plot
}
