import levels from '../../assets/data/weather-cells.bin' with {type:'bytes'}

// Cells move in metres east/north. Both the instruments and the simulation
// use the same field, including the rotation, expansion and local wind drift.
const {sin,cos,hypot,max,min,PI}=Math
const spacing=1540,size=192,resolution=7.5,count=levels.length/(size*size)
const half=size*resolution*.5
export const rainField={levels,size,count,half,cutoff:.005}
function cell(U,i,j){
 const t=U.t.value
 let h=(Math.imul(i,73856093)^Math.imul(j,19349663))>>>0
 h=Math.imul(h^(h>>>13),0x85ebca6b)>>>0
 const seed=(h&65535)*.00009587
 const angle=seed+.31*sin(.023*t+seed)
 return {x:i*spacing+188+(h?((h>>>16)%905)-452:0)+3.6*U.drift.value.x,
  d:j*spacing+276+(h?((h>>>8)%821)-410:0)-3.6*U.drift.value.y,
  c:cos(angle),s:sin(angle),angle,id:h%count,
  sx:1+.22*sin(t*.027+seed*2),sy:.92+.23*sin(t*.033+seed*5)}
}
function cells(U,x,d,visit,extent=1){
 const ix=Math.round((x-188-3.6*U.drift.value.x)/spacing)
 const iz=Math.round((d-276+3.6*U.drift.value.y)/spacing)
 for(let i=ix-extent;i<=ix+extent;i++)for(let j=iz-extent;j<=iz+extent;j++)visit(cell(U,i,j))
}
export function localBand(U,x,d){
 let q=0
 cells(U,x,d,b=>{
  const dx=x-b.x,dz=d-b.d
  const col=(b.c*dx+b.s*dz)/(b.sx*resolution)+size*.5-.5
  const row=(b.s*dx-b.c*dz)/(b.sy*resolution)+size*.5-.5
  if(col<0||row<0||col>=size-1||row>=size-1)return
  const i=col|0,j=row|0,u=col-i,v=row-j,k=(b.id*size+j)*size+i
  q=max(q,((1-v)*((1-u)*levels[k]+u*levels[k+1])+v*((1-u)*levels[k+size]+u*levels[k+size+1]))/255)
 })
 return q<rainField.cutoff?0:q
}
export const colors=['#084a45','#067658','#12a967','#66cf4e','#ecee44','#ffb319','#ff6725','#e83236','#fb5894']
let atlas
function echo(){
 if(atlas)return atlas
 const tile=document.createElement('canvas')
 tile.width=size;tile.height=size*count
 const p=tile.getContext('2d',{willReadFrequently:true}),img=p.createImageData(size,size*count),data=img.data
 const palette=colors.map(hex=>parseInt(hex.slice(1),16))
 for(let i=0;i<levels.length;i++){
  const v=levels[i]
  if(!v)continue
  const rgb=palette[min(8,v*9>>8)],k=i*4
  data[k]=rgb>>16;data[k+1]=rgb>>8&255;data[k+2]=rgb&255;data[k+3]=min(255,v*3)
 }
 p.putImageData(img,0,0)
 return atlas=tile
}
export function weatherPlot(U){
 // Reject off-screen tiles before submitting instances to the chart.
 function visibleCells(x,d,width,height,visit){
  const reach=half*Math.hypot(1.22,1.15)
  const extent=Math.ceil((Math.max(width,height)*.5+reach+452)/spacing)
  cells(U,x,d,b=>{
   const c=Math.abs(b.c),s=Math.abs(b.s)
   if(Math.abs(b.x-x)>width*.5+half*(c*b.sx+s*b.sy))return
   if(Math.abs(b.d-d)>height*.5+half*(s*b.sx+c*b.sy))return
   visit(b)
  },extent)
 }
 function sample(){
  const east=3.6*U.windRate.value.x+3*U.shear.value,north=-3.6*U.windRate.value.y+.7*U.shear.value
  const last=U.exposure?.value.w<9?U.strike.value:null
  return {last,east,north,wind:hypot(east,north)*1.94384,from:(Math.atan2(-east,-north)*180/PI+360)%360,
   rain:U.rain.value,squall:U.squall.value,snow:U.snowfall.value}
 }
 function draw(p,x,d,yaw,scale,t,compact=false,weatherOnly=false,plotter=false,centered=false){
  const width=centered?512:p.canvas.width,height=centered?512:p.canvas.height
  const c=cos(yaw),s=sin(yaw),wet=1-U.clearSky.value
  const {east,north}=sample()
  const wx=east*c+north*s,wy=east*s-north*c
  p.save()
  if(!centered)p.translate(width/2,height/2)
  if(wet>.01){
   cells(U,x,d,b=>{
    const e=b.x-x,n=b.d-d
    if(hypot(e,n)>1100+hypot(width,height)*.5/scale)return
    p.save()
    p.translate((e*c+n*s)*scale,(e*s-n*c)*scale)
    p.rotate(yaw-b.angle)
    p.scale(scale*b.sx,scale*b.sy)
    p.globalAlpha=wet*(compact&&!weatherOnly?.46:1)*min(1,.43+.42*U.storm.value+.28*U.rain.value+.36*U.squall.value)
    p.drawImage(echo(),0,b.id*size,size,size,-720,-720,1440,1440)
    p.restore()
   },Math.ceil((hypot(width,height)*.5/scale+1200)/spacing))
  }
  if(plotter){p.restore();return hypot(wx,wy)*1.94384}
  // Wind streamlines share drift with the precipitation. The vector
  // indicates flow towards the destination, the readout is in knots.
  const wind=Math.atan2(wy,wx),r=compact?width*.39:height*.29
  if(!compact||weatherOnly){
   p.strokeStyle='rgba(147,223,220,.31)';p.lineWidth=1.4
   p.beginPath()
   for(let i=0;i<64;i++){
    const q=((i*.618+t*.079)%1-.5)*width*1.32,h=sin(i*512)*height*.67
    const u=q*cos(wind)-h*sin(wind),v=q*sin(wind)+h*cos(wind)
    p.moveTo(u,v);p.lineTo(u+wx*2,v+wy*2)
   }
   p.stroke()
  }
  p.rotate(wind);p.translate(r,0)
  p.strokeStyle='#071d25';p.lineWidth=4;p.fillStyle='#9cf5f2'
  p.beginPath();p.moveTo(12,0);p.lineTo(-9,-8);p.lineTo(-4,0);p.lineTo(-9,8);p.closePath()
  p.stroke();p.fill()
  p.restore()
  return hypot(wx,wy)*1.94384
 }
 return {draw,sample,visibleCells}
}
