import {onLanguageChange,t,isTurkish} from '../i18n/i18n.js'
// Bow-up chart. World positions use east (x) and north (d), in metres.
const degrees=180/Math.PI
const radius=68
// Drawing units are local to a single plot, independent of camera zoom.
const symbols={
 container:'<path d="M-7-2 3-4.6 7-2.3V2.9L-3.2 5.2-7 3Z" fill="#77c9bc" stroke-width=".9"/><path d="M-7-2 3-4.6 7-2.3-3 .2Z" fill="#cbffee" stroke="none"/><path d="M-6.7-1.8-3 .3 6.8-2M-3 .3V5M.4.9v2M3.7.1V2" stroke="#133a42" stroke-width="1.2"/>',
 crate:'<path d="M-5-5H5V5H-5Z"/><path d="m-3-3 6 6m0-6-6 6"/>',
 drum:'<path d="M-4-4.5c0-2.4 8-2.4 8 0v9c0 2.4-8 2.4-8 0Z"/><path d="M-4-4.5c0 2.4 8 2.4 8 0M-4 1q4 1.7 8 0"/>',
 wreck:'<path d="M-8-2h5v-4h6v4h5L5 3H-5ZM0-9v3M-8 6q2-2 4 0t4 0 4 0 4 0"/>'
}
const graduations=Array.from({length:72},(_,i)=>
 '<path transform="rotate('+5*i+')" d="M0 -79v'+(i%9===0?6:i%3===0?4:2)+'"/>').join('')
const place=(x,y)=>'translate('+x.toFixed(2)+' '+y.toFixed(2)+')'
const rotate=a=>'rotate('+a.toFixed(2)+')'

export function seaChart(button,recovery,meteo){
 button.innerHTML=`<svg viewBox="-102 -102 204 204" aria-hidden="true">
  <defs>
   <radialGradient id="soundings" cx=".46" cy=".42" r=".6">
    <stop stop-color="#184353" stop-opacity=".84"/>
    <stop offset=".7" stop-color="#092734" stop-opacity=".9"/>
    <stop offset="1" stop-color="#051722" stop-opacity=".97"/>
   </radialGradient>
   <linearGradient id="chartAhead" x2="0" y2="1">
    <stop stop-color="#64dfd7" stop-opacity=".02"/>
    <stop offset="1" stop-color="#82eee0" stop-opacity=".32"/>
   </linearGradient>
   <clipPath id="chartLimit"><circle r="79"/></clipPath>
  </defs>
  <circle r="81" fill="url(#soundings)" stroke="#a9d5dd" stroke-opacity=".67" stroke-width="1.1"/>
  <g clip-path="url(#chartLimit)">
   <foreignObject x="-79" y="-79" width="158" height="158" pointer-events="none">
    <div class="weatherEcho" xmlns="http://www.w3.org/1999/xhtml"></div>
   </foreignObject>
   <g fill="none" stroke="#9dd5dd" stroke-width=".8" opacity=".36">
    <circle r="48" stroke-dasharray="1.5 3"/><circle r="24"/>
    <path d="M-75 0H75M0 -75V75" opacity=".5"/>
   </g>
   <g class="plotSea">
    <path class="track" stroke="#bcf6ed" stroke-dasharray="1 4" stroke-linecap="round" stroke-width="1.6" opacity=".78"/>
   </g>
   <path fill="url(#chartAhead)" d="M0 -4 -20 -80H20Z"/>
   <path d="M0 -18V-78" stroke="#dcffff" stroke-width=".95" opacity=".5" stroke-dasharray="2 5"/>
   <circle class="sonarWave" r="1" stroke="#9ef8df" stroke-width="1.4" opacity="0"/>
  </g>
  <g class="compass" stroke="#b6e6ed" stroke-opacity=".67" stroke-width="1">
   ${graduations}
   <path d="M-4 -79H4L0 -71Z" stroke="none" fill="#ffd48c"/>
  </g>
  <path d="M-4 -82H4L0 -76Z" fill="#fff"/>
  <g class="points"><text class="chartNorth">N</text><text>E</text><text>S</text><text>W</text></g>
  <g class="cargoMarks"></g>
  <g class="signalMarks"></g>
  <g class="ownShip">
   <path d="M0-14Q5.7-10 5.7-4V9L4.4 11H-4.4L-5.7 9V-4Q-5.7-10 0-14Z" fill="#efffff" stroke="#061d28" stroke-width="1.6"/>
   <path fill="#28717b" d="M-2.6-6.3h5.2v6h-5.2Z"/>
   <path fill="#0e3447" d="M-4 2h8v2.7h-8ZM-3 6.4h6v1.7h-6Z"/>
  </g>
  <rect x="63" y="75" width="44" height="18" rx="5" fill="#091d2c" opacity=".85"/>
  <text class="chartRange" x="85" y="84"></text>
 </svg>`
 const find=name=>button.querySelector('.'+name)
 const tile=document.createElement('canvas')
 tile.width=tile.height=316
 tile.style.width=tile.style.height='158px'
 find('weatherEcho').attachShadow({mode:'open'}).append(tile)
 const echo=tile.getContext('2d')
 let weatherOnly=false
 const compass=find('compass'),sea=find('plotSea'),track=find('track'),letters=find('points').children
 const cargo=find('cargoMarks'),signals=find('signalMarks'),ring=find('chartRange')
 const wave=find('sonarWave'),still=matchMedia('(prefers-reduced-motion: reduce)')
 const log=[],plots=[]
 let scales=recovery.radarRanges
 let rangeIndex=0,last=-Infinity,scale,pingAt=-Infinity,probe=false
 function changeScale(i){
  rangeIndex=i
  const range=weatherOnly?1000:scales[i]
  scale=radius/range
  ring.textContent=weatherOnly?'1 km':range+' m'
  const action=t(weatherOnly?'Return to radar':scales.length>1?'Change range':'Scan with radar')
  button.setAttribute('aria-label',t('Radar, range {0} meters. {1}',range,action))
  button.title=weatherOnly?action:[action,meteo&&t('Right-click for weather radar'),t('Cargo icons show type. Gold markers indicate radio signals.')].filter(Boolean).join(' · ')
  cargo.style.display=weatherOnly?'none':''
  last=-Infinity
 }
 function localize(){
  const points=isTurkish()?'KDGB':'NESW'
  for(let i=0;i<4;i++)letters[i].textContent=points[i]
  if(scales.length)changeScale(rangeIndex)
 }
 localize()
 onLanguageChange(localize)
 function activate(animate){
  if(!scales.length)return
  changeScale(scales.length-1)
  button.toggleAttribute('data-first',button.hidden&&animate)
  button.hidden=false
  if(animate){
   probe=true
   if(!still.matches){
    button.classList.add('scanning')
   }
  }
 }
 activate(false)
 const finishScan=e=>{
  if(e.animationName==='radarPulse')button.classList.remove('scanning')
 }
 button.addEventListener('animationend',finishScan)
 button.addEventListener('animationcancel',finishScan)
 button.onclick=()=>{
  if(!scales.length)return
  if(weatherOnly){weatherOnly=false;changeScale(rangeIndex);return}
  changeScale((rangeIndex+1)%scales.length)
  probe=true
 }
 button.oncontextmenu=e=>{
  if(!scales.length||!meteo)return
  e.preventDefault()
  weatherOnly=!weatherOnly
  changeScale(rangeIndex)
 }
 let plotted=0
 // Keep the same SVG nodes between frames so bearing changes don't restart the pulse.
 function mark(parent,n,east,north,kind,read,c,s){
  const signal=kind==='signal'
  const distance=Math.hypot(east,north)
  const r=Math.max(17,Math.min(distance*scale,radius))
  const angle=Math.atan2(east*c+north*s,north*c-east*s)
  let el=parent.children[n]
  if(!el){
   el=document.createElementNS('http://www.w3.org/2000/svg','g')
   parent.append(el)
  }
  if(el.dataset.kind!==kind){
   el.dataset.kind=kind
   el.innerHTML=signal?
    '<circle class="chartContact" r="7" stroke="#ffce74"/><path stroke="#261c13" stroke-width="1.7" fill="#ffd078"/><circle r="2.1" fill="#6c4018"/>':
    '<g>'+(symbols[kind]||symbols.container)+'</g><circle class="echo" r="2.15"/>'
  }
  const x=r*Math.sin(angle),y=-r*Math.cos(angle)
  el.setAttribute('transform',place(x,y))
  // Reserve room for radio fixes as well as cargo. Measure in plot space
  // so rotating the compass cannot swap which contacts get full detail.
  const point=plots[plotted]??(plots[plotted]={})
  point.el=el;point.x=x;point.y=y;point.gap=19;point.signal=signal
  for(let i=0;i<plotted;i++){
   const other=plots[i],dx=x-other.x,dy=y-other.y
   if(Math.abs(dx)>19||Math.abs(dy)>19)continue
   const gap=Math.sqrt(dx*dx+dy*dy)
   other.gap=Math.min(other.gap,gap-(signal?4:0))
   point.gap=Math.min(point.gap,gap)
  }
  plotted++
  if(signal){
   el.firstElementChild.style.display=read?'none':''
   const arrow=el.children[1]
   const outside=distance*scale>radius
   arrow.setAttribute('d',outside?'M0 -9 7 6 0 4 -7 6Z':'M0 -8 7 0 0 8 -7 0Z')
   arrow.setAttribute('transform',rotate(outside?angle*degrees:0))
  }
 }
 return (now,x,d,yaw,contacts,radio,seconds=now*.001,sonar)=>{
  if(scales.length!==recovery.radarRanges.length){
   scales=recovery.radarRanges
   activate(true)
  }
  if(!scales.length)return
  // Markers, heading and reflectivity share the same presentation time.
  // Carry fractional frame time forward instead of skipping a second frame.
  const period=1000/30
  if(now>last-1&&now-last<period-.1)return
  last=now<last||now-last>period*2?now:last+period
  const prev=log.at(-1)
  if(!prev||Math.hypot(x-prev.x,d-prev.d)>3){
   log.push({x,d})
   if(log.length>110)log.shift()
  }
  if(document.body.classList.contains('clean'))return
  if(meteo){
   echo.clearRect(0,0,316,316)
   const wind=meteo.draw(echo,x,d,yaw,scale*2,seconds,true,weatherOnly)
   if(weatherOnly){
    echo.font='bold 18px monospace';echo.textAlign='center'
    echo.fillStyle='#05222bea';echo.fillRect(102,237,112,24)
    echo.fillStyle='#b9fff3';echo.fillText(wind.toFixed(1)+' kn',158,255)
   }
  }
  const heading=rotate(yaw*degrees)
  compass.setAttribute('transform',heading)
  sea.setAttribute('transform',heading)
  let route='M0 0'
  for(let i=log.length-1;i>=0;i--){
   const east=(log[i].x-x)*scale,north=(log[i].d-d)*scale
   route+='L'+east.toFixed(1)+' '+(-north).toFixed(1)
   if(Math.hypot(east,north)>90)break
  }
  track.setAttribute('d',route)
  for(let i=0;i<4;i++){
   const a=yaw+i*Math.PI/2
   letters[i].setAttribute('transform',place(92*Math.sin(a),-92*Math.cos(a)))
  }
  const c=Math.cos(yaw),s=Math.sin(yaw)
  plotted=0
  let n=0,closest=Infinity,pan=0
  function locate(east,north,kind,read){
   const distance=Math.hypot(east,north)
   if(distance<closest){
    closest=distance
    pan=(east*c+north*s)/Math.max(1,distance)
   }
   mark(kind==='signal'?signals:cargo,n++,east,north,kind,read,c,s)
  }
  for(const item of contacts){
   const east=item.chartX-x,north=item.chartD-d
   if(item.sink===null&&Math.hypot(east,north)<=scales[rangeIndex])
    locate(east,north,item.object?.name||'container',false)
  }
  while(cargo.childElementCount>n)cargo.lastElementChild.remove()
  n=0
  for(const pin of radio.fixes)locate(pin.x-x,pin.d-d,'signal',pin.read)
  while(signals.childElementCount>n)signals.lastElementChild.remove()
  for(let i=0;i<plotted;i++){
   const {el,gap,signal}=plots[i]
   if(signal)continue
   const size=Math.max(.45,Math.min(1,gap/17))
   const compact=gap<8
   el.classList.toggle('compact',compact)
   if(!compact)el.firstElementChild.setAttribute('transform','scale('+size.toFixed(2)+')')
  }
  if(sonar?.(seconds,closest,pan,probe)||probe)pingAt=seconds
  probe=false
  const age=seconds-pingAt
  if(age<1.6&&!still.matches){
   wave.setAttribute('r',10+age*44)
   wave.setAttribute('opacity',.48*(1-age/1.6))
  }else wave.setAttribute('opacity',0)
 }
}
