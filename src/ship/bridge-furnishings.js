import * as T from 'three'

// Original coastal print and a flat-woven runner. Paint once on first entry.
function print(parent,w,h,x,y,z,width,height,rx,ry,paint){
 const sheet=document.createElement('canvas')
 sheet.width=w;sheet.height=h
 const c=sheet.getContext('2d')
 c.fillStyle='#182833';c.fillRect(0,0,w,h)
 paint(c,w,h)
 const map=new T.CanvasTexture(sheet)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const paper=new T.MeshStandardMaterial({map,roughness:.92,emissiveMap:map,emissive:0xffffff})
 const plane=new T.Mesh(new T.PlaneGeometry(width,height),paper)
 plane.position.set(x,y,z);plane.rotation.set(rx,ry,0)
 parent.add(plane)
 return paper
}

function rug(c,w,h){
 const blue='#273844',red='#994934',flax='#d79663',ivory='#dbc79e',ink='#15222a'
 function diamond(x,y,r,k){
  c.fillStyle=k;c.beginPath()
  for(let i=0;i<4;i++){
   const a=Math.PI*i/2
   c.lineTo(x+r*Math.cos(a),y+r*Math.sin(a))
  }
  c.fill()
 }
 function bloom(x,y,r){
  diamond(x,y,r,ink);diamond(x,y,r*.92,red)
  for(let i=0;i<4;i++){
   const a=Math.PI*i/2
   diamond(x+r*.59*Math.cos(a),y+r*.59*Math.sin(a),r*.24,flax)
  }
  diamond(x,y,r*.49,ink);diamond(x,y,r*.4,ivory);diamond(x,y,r*.29,blue)
  diamond(x,y,r*.1,flax)
 }
 c.fillStyle=blue;c.fillRect(0,0,w,h)
 for(let j=0;j<7;j++)for(let i=0;i<8;i++){
  const x=w/2+(i-3.5)*100,y=h/2+(j-3)*100
  bloom(x,y,44)
  diamond(x+50,y+50,22,ink);diamond(x+50,y+50,12,flax)
  diamond(x+50,y+50,8,red)
 }
 for(const [pad,k] of [[76,ink],[70,flax],[65,red],[59,ivory],[54,ink],[20,red],[14,flax],[8,ink],[4,blue]]){
  c.lineWidth=pad*2;c.strokeStyle=k;c.strokeRect(0,0,w,h)
 }
 for(let i=38;i<=w-38;i+=32)for(const y of [37,h-37])bloom(i,y,15)
 for(let i=70;i<=h-70;i+=32)for(const x of [37,w-37])bloom(x,i,15)
 const shade=c.createRadialGradient(645,504,41,645,504,297)
 shade.addColorStop(0,'#070909ee');shade.addColorStop(.52,'#0d090a99');shade.addColorStop(1,'#06030100')
 c.fillStyle=shade;c.fillRect(0,0,w,h)
 const image=c.getImageData(0,0,w,h),a=image.data
 let seed=2843
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  seed=Math.imul(1664525,seed)+1013904223|0
  const f=.84+.17*(seed/2147483648)+.13*((y+x)%2)+.055*Math.sin(.88*y)
  for(let k=0;k<3;k++)a[(y*w+x)*4+k]*=f
 }
 c.putImageData(image,0,0)
}

function survey(c,w,h){
 c.fillStyle='#e0d5ac';c.fillRect(0,0,w,h)
 let seed=716
 const rnd=()=>((seed=Math.imul(16807,seed)>>>0)%65536)/65536
 function line(x,y,u,v,colour){
  c.strokeStyle=colour;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
 }
 c.fillStyle='#bad1c5';c.fillRect(18,18,w-36,h-36)
 c.save();c.beginPath();c.rect(18,18,w-36,h-36);c.clip()
 for(let i=0;i<82;i++){
  const x=rnd()*w,y=rnd()*h
  c.fillStyle='#375260';c.font='italic 12px Georgia';c.fillText(Math.floor(60+rnd()*370),x,y)
 }
 for(const [x,y,s] of [[105,202,295],[330,43,90],[482,512,162],[685,394,31],[919,220,132],[1011,444,166],[380,371,27]]){
  const phase=rnd()*5
  for(const [r,k] of [[1.43,'#92bcba'],[1.24,'#a1cac2'],[1.10,'#cfe0ce'],[1,'#dbc58e']]){
   c.fillStyle=k;c.strokeStyle='#546c69';c.beginPath()
   for(let j=0;j<200;j++){
    const t=Math.PI*2*j/200
    const f=s*r*(.85+.15*Math.sin(5*t+phase)+.093*Math.cos(t*13)+.04*Math.sin(t*31)+.035*rnd())
    c.lineTo(x+f*Math.cos(t),y+f*Math.sin(t))
   }
   c.closePath();c.fill();c.stroke()
  }
 }
 for(let x=32;x<w;x+=64)line(x,0,x,h,'#504f3e64')
 for(let y=32;y<h;y+=64)line(0,y,w,y,'#504f3e64')
 for(let i=0;i<32;i++){
  const a=Math.PI*i/16
  line(609,204,609+Math.sin(a)*(i%4?72:94),204+Math.cos(a)*(i%4?72:94),'#35505c')
 }
 c.beginPath();c.arc(609,204,72,0,Math.PI*2);c.stroke()
 c.setLineDash([14,5]);c.lineWidth=3
 line(259,564,497,264,'#a24d3a');line(497,264,829,59,'#a24d3a')
 c.restore()
 c.fillStyle='#eee1bc';c.fillRect(40,42,283,103)
 c.fillStyle='#2e4651';c.font='bold 26px Georgia';c.fillText('NORTH ATLANTIC',54,87)
 c.font='15px Georgia';c.fillText('OSWO    /    MARINER      •      34',55,119)
 c.lineWidth=3;c.strokeStyle='#534533';c.strokeRect(17,17,w-34,h-34)
}

export function furnishings(parts,hit){
 const {WatchSeat,Starboard}=parts
 const carpet=print(Starboard,1024,940,1.433,-1.560,.488,1.936,1.774,-Math.PI/2,0,rug)
 const map=print(Starboard,1024,640,2.419,-.99,.049,.657,.418,0,-Math.PI/2,survey)
 const label=print(WatchSeat,384,112,0,1.3,-.24,.125,.036,-.18,0,(c,w,h)=>{
  c.fillStyle='#4b2b22';c.fillRect(0,0,w,h)
  c.font='bold 62px Georgia';c.fillStyle='#deb67a';c.textAlign='center';c.fillText('O S W O',192,79)
 })
 const seat=hit('rest',WatchSeat,0,.82,.078,.70,.91)
 seat.rotation.x=-.14
 return (day,light)=>{
  carpet.emissiveIntensity=.052+.28*day+.19*light.r
  label.emissiveIntensity=map.emissiveIntensity=.032+.35*day+.24*light.r
 }
}
