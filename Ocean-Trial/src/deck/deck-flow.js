import {ports,portWidth,portHeight,hatch,access,wheelhouseBase} from './deck-layout.js'

// Local metres, right and aft positive. Keep the exposed tops of closed
// covers in the height field. Only actual obstructions are impermeable.
export const columns=48,rows=272,cell=.125
const {abs,min,max,sqrt,exp}=Math
const inside=(x,z,rect)=>abs(x)<rect.halfWidth&&z>=rect.bow&&z<=rect.stern
export function bedHeight(p,x,z){
 if(inside(x,z,access))return p.y+access.rise
 if(inside(x,z,hatch))return hatch.top
 return p.y+.018*(1-(x/p.x)**2)
}
function solid(x,z){
 const a=abs(x)
 return inside(x,z,wheelhouseBase)||x*x+(z+.65)**2<.39**2||
  a<1.23&&abs(z+19.41)<.53||a<.11&&abs(z+21.4)<.11||
  abs(a-2.48)<.19&&(abs(z+15.68)<.25||abs(z+13.92)<.25)||
  abs(a-1.32)<.41&&abs(z-8.135)<.41||abs(a-1.48)<.52&&abs(z-9.054)<.23
}
// A rising bow wave can climb the last part of the flare. A dry
// shoulder cannot board water just because the engine is running.
export function runUp(gap,load,speed,strike,z,rise=0){
 const contact=max(0,min(1,1+gap/1.55))
 const shoulder=exp(-((z+20.4)**2)*.086)
 // Part of the incoming vertical kinetic head survives the impact.
 // A receding surface cannot lift a fresh sheet over the bulwark.
 const climb=min(.24,.24*max(0,rise)**2/(2*9.81))
 return gap+contact*(2-contact)*(shoulder*load*min(.79,speed*speed*.0064)+.21*strike+climb)
}
export function deckFlow(profile){
 const n=rows*columns,array=()=>new Float32Array(n)
 const floor=array(),depth=array(),froth=array(),east=array(),south=array()
 const delta=array(),mx=array(),mz=array(),air=array(),celerity=array()
 const cells=[],edges=[],sides=[],channels=[]
 const xAt=i=>(i+.5)*cell-3,zAt=j=>(j+.5)*cell-24
 for(let j=0;j<rows;j++){
  const z=zAt(j),p=profile.at(z)
  let first=-1,last=-1
  for(let i=0;i<columns;i++){
   const x=xAt(i),l=j*columns+i
   if(abs(x)>p.x-.015||solid(x,z))continue
   floor[l]=bedHeight(p,x,z)
   cells.push(l)
   if(first===-1)first=l
   last=l
  }
  if(first<0)continue
  for(const sign of [-1,1]){
   const l=sign<0?first:last
   if(abs(abs(xAt(l%columns))-p.x)>.16)continue
   const port=ports.findIndex(c=>abs(c-z)<portWidth*.5)
   sides.push({l,sign,p,port,head:0,gap:null,rise:0,enter:0,spill:0,over:0})
  }
 }
 for(const l of cells)if(l%columns!==columns-1&&floor[l+1])edges.push(l)
 const cross=Int32Array.from(edges),lengthwise=Int32Array.from(cells.filter(l=>floor[l+columns]))
 for(const sign of [-1,1])for(const z of ports){
  const p=profile.at(z)
  channels.push({x:sign*(p.x+.057),z,y:p.y,sign,rate:0,offset:0,spread:0,push:0,aft:0})
 }
 const active=Int32Array.from(cells)
 let stored=0,input=0,output=0,elapsed=0,maxSpeed=4.5
 // Hydrostatic reconstruction at the higher lip of each shared face.
 // Transport volume, both momentum components and aerated water together.
 // Subtracting the equilibrium pressure on each side keeps a still pond still.
 function exchange(indices,offset,u,v,mu,mv,scale){
  for(let i=0;i<indices.length;i++){
   const a=indices[i],b=a+offset,ha=depth[a],hb=depth[b]
   if(ha+hb<.00002)continue
   const step=floor[b]-floor[a]
   const left=max(0,ha-max(0,step)),right=max(0,hb+min(0,step))
   if(left+right<=0)continue
   const ua=u[a],ub=u[b],wave=max(abs(ua)+celerity[a],abs(ub)+celerity[b])
   const qa=left*(ua+wave)*scale,qb=right*(wave-ub)*scale
   const q=qa-qb,normal=qa*ua-qb*ub,tangent=qa*v[a]-qb*v[b]
   const pressure=4.905*scale*(left*left-right*right)
   delta[a]-=q;delta[b]+=q
   mu[a]+=pressure-normal;mu[b]+=pressure+normal
   mv[a]-=tangent;mv[b]+=tangent
   const foam=qa*froth[a]-qb*froth[b]
   air[a]-=foam;air[b]+=foam
   // Local white water below a drop or where two travelling fronts meet.
   if(abs(step)>.05||ua-ub>.6){
    const splash=min(1,abs(step)*2+max(0,ua-ub-.6)*.38)
    air[q>0?b:a]+=abs(q)*splash
   }
  }
 }
 function boundary(dt,speed){
  for(const edge of sides){
   const {l,sign,p,port,head}=edge
   const h=depth[l],sea=max(0,head),difference=sea-h
   if(sea<=0&&h<=0)continue
   const crest=min(.41,max(0,max(h,sea)-p.wall))
   const opening=port<0?0:min(portHeight,max(h,sea))
   if(crest+opening<=0)continue
   // A crest only sees the head above the rail, not the dry wall below.
   const jet=sqrt(19.62*min(.92,abs(difference)))
   const lip=crest*sqrt(19.62*min(crest,abs(difference)))
   const flux=(lip+opening*jet)*.63
   if(!flux)continue
   if(difference>0){
    const fill=min(difference,flux*dt/cell),newDepth=h+fill
    const impulse=fill/newDepth
    east[l]+=(-sign*min(3.55,.48+.72*jet)-east[l])*impulse
    south[l]+=(min(4,max(0,speed)*(.19+.19*crest/(crest+opening)))-south[l])*impulse
    froth[l]+=(.94-froth[l])*impulse
    depth[l]=newDepth;input+=fill*cell*cell
    edge.enter+=fill;edge.over+=fill*lip/(lip+opening*jet)
   }else{
    const loss=min(-difference,flux*dt/cell)
    depth[l]-=loss;output+=loss*cell*cell
    const spill=loss*lip/(lip+opening*jet)
    edge.spill+=spill
    if(opening>0){
     const channel=channels[(sign>0?ports.length:0)+port]
     const volume=(loss-spill)*cell*cell,dz=p.z-channel.z
     channel.rate+=volume
     channel.offset+=volume*dz;channel.spread+=volume*dz*dz
     channel.push+=volume*max(.15,.77*jet+.2*sign*east[l])
     channel.aft+=volume*south[l]
    }
   }
  }
 }
 function step(dt,roll,pitch,acceleration,speed){
  if(dt<=0)return
  for(const edge of sides)edge.enter=edge.spill=edge.over=0
  for(const port of channels)port.rate=port.offset=port.spread=port.push=port.aft=0
  const ax=-9.81*Math.sin(roll)*Math.cos(pitch),az=9.81*Math.sin(pitch)+acceleration
  let remain=dt
  while(remain>1e-7){
   // Limit the total export through the four faces, including shallow
   // fast fronts. No per-face clamp that can manufacture or lose water.
   const tick=min(remain,.44*cell/maxSpeed)
   boundary(tick,speed)
   let bound=maxSpeed
   maxSpeed=4.5
   for(let i=0;i<active.length;i++){
    const l=active[i],h=depth[l]
    if(!h){celerity[l]=delta[l]=mx[l]=mz[l]=air[l]=0;continue}
    celerity[l]=sqrt(9.81*h)
    bound=max(bound,celerity[l]+max(abs(east[l]),abs(south[l])))
    delta[l]=0;mx[l]=h*east[l];mz[l]=h*south[l];air[l]=h*froth[l]
   }
   const scale=min(tick/(2*cell),.24/bound)
   exchange(cross,1,east,south,mx,mz,scale)
   exchange(lengthwise,columns,south,east,mz,mx,scale)
   const decay=exp(-tick*2.35)
   for(let i=0;i<active.length;i++){
    const l=active[i],h=depth[l]=max(0,depth[l]+delta[l])
    if(h<.00002){east[l]=south[l]=froth[l]=0;continue}
    const drag=1+tick*(.27+.025/(h+.001)+.12*(abs(east[l])+abs(south[l])))
    east[l]=max(-5,min(5,(mx[l]/h+ax*tick)/drag))
    south[l]=max(-5,min(5,(mz[l]/h+az*tick)/drag))
    maxSpeed=max(maxSpeed,sqrt(9.81*h)+max(abs(east[l]),abs(south[l])))
    froth[l]=max(0,min(1,air[l]/h*decay))
   }
   remain-=tick
  }
  elapsed+=dt
  stored=0
  for(let i=0;i<active.length;i++)stored+=depth[active[i]]*cell*cell
  for(const port of channels)if(port.rate>0){
   port.offset/=port.rate
   port.spread=sqrt(max(0,port.spread/port.rate-port.offset**2))
   port.push/=port.rate;port.aft/=port.rate;port.rate/=dt
  }
  for(const edge of sides){edge.enter/=dt;edge.spill/=dt;edge.over/=dt}
 }
 return {step,floor,depth,east,south,froth,sides,channels,active,
  get balance(){return {input,output,stored,elapsed}}}
}
