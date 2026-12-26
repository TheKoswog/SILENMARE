// Keep the parchment centred. Only the research surface pans and zooms.
export function skillView(dialog,board,tabs,cancelHold){
 const viewport=board.parentElement,grip=dialog.querySelector('#treeResize')
 const home=dialog.querySelector('#treeHome')
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))
 const defaultZoom=.85
 let scale,drag
 function setScale(next){
  scale=clamp(Math.round(next*100)/100,.6,1.85)
  board.style.setProperty('--zoom',scale)
  home.textContent=Math.round(scale*100)+'%'
 }
 setScale(defaultZoom)
 function align(){
  tabs.style.width=board.offsetWidth+'px'
  tabs.style.transform='translateX('+(board.offsetLeft-viewport.scrollLeft)+'px)'
  viewport.classList.toggle('above',viewport.scrollTop>1)
  viewport.classList.toggle('below',viewport.scrollTop+viewport.clientHeight<viewport.scrollHeight-1)
 }
 function zoom(next,point){
  cancelHold()
  const rect=viewport.getBoundingClientRect(),unit=viewport.offsetWidth/rect.width
  const x=point?(point.clientX-rect.left)*unit:viewport.clientWidth/2
  const y=point?(point.clientY-rect.top)*unit:viewport.clientHeight/2
  const u=(viewport.scrollLeft+x-board.offsetLeft)/board.offsetWidth
  const v=(viewport.scrollTop+y)/board.offsetHeight
  setScale(next)
  viewport.scrollTo(board.offsetLeft+u*board.offsetWidth-x,v*board.offsetHeight-y)
  align()
 }
 function reveal(node){
  if(!node||!dialog.open)return
  const a=viewport.getBoundingClientRect(),b=node.getBoundingClientRect()
  const unit=viewport.offsetWidth/a.width
  const shift=(p,q,low,high)=>p<low+5||q>high-5?(p+q-low-high)*unit/2:0
  viewport.scrollBy(shift(b.left,b.right,a.left,a.right),shift(b.top,b.bottom,a.top,a.bottom))
 }
 function zoomSelection(delta){
  zoom(scale+delta)
  reveal(board.querySelector('[aria-pressed=true]'))
 }
 dialog.querySelector('#treeIn').onclick=()=>zoomSelection(.15)
 dialog.querySelector('#treeOut').onclick=()=>zoomSelection(-.15)
 home.onclick=()=>{zoom(defaultZoom);viewport.scrollTo(0,0)}
 viewport.addEventListener('wheel',e=>{
  cancelHold()
  if(e.ctrlKey||e.metaKey){
   e.preventDefault()
   zoom(scale*Math.exp(-e.deltaY*.0015),e)
  }
 },{passive:false})
 viewport.onscroll=align
 board.onfocusin=e=>{if(e.target.matches(':focus-visible'))reveal(e.target)}
 const resize=new ResizeObserver(()=>{
  if(!dialog.open)return
  // Fit all five deck rows at the default zoom. Keep their spacing when dragging the grip.
  if(!dialog.style.height)board.style.setProperty('--rowHeight',viewport.clientHeight/(5*defaultZoom)+'px')
  align()
 })
 resize.observe(viewport)
 resize.observe(board)
 function size(h,initial=dialog.offsetHeight,width=dialog.offsetWidth){
  const height=clamp(h,Math.min(420,innerHeight*.78),innerHeight*.9)
  dialog.style.height=height+'px'
  dialog.style.width='min(88vw, max(680px, '+(width+(height-initial)*1.35)+'px))'
 }
 grip.ondblclick=()=>{dialog.style.height='';dialog.style.width=''}
 grip.onkeydown=e=>{
  if(e.key==='Enter')grip.ondblclick()
  else if(e.key==='ArrowUp'||e.key==='ArrowDown')size(dialog.offsetHeight+(e.key==='ArrowDown'?36:-36))
  else return
  e.preventDefault();e.stopPropagation()
 }
 for(const target of [grip,viewport]){
  target.onpointerdown=e=>{
   if(e.button||!e.isPrimary||e.target.closest('.skillNode'))return
   e.preventDefault()
   cancelHold()
   drag={x:e.clientX,y:e.clientY,left:viewport.scrollLeft,top:viewport.scrollTop,height:dialog.offsetHeight,width:dialog.offsetWidth}
   target.setPointerCapture(e.pointerId)
   target.classList.add('dragging')
  }
  target.onpointermove=e=>{
   if(!drag||!target.hasPointerCapture(e.pointerId))return
   const unit=dialog.offsetWidth/dialog.getBoundingClientRect().width
   const dx=(e.clientX-drag.x)*unit,dy=(e.clientY-drag.y)*unit
   if(target===grip)size(drag.height+dy*2,drag.height,drag.width)
   else viewport.scrollTo(drag.left-dx,drag.top-dy)
  }
  target.onlostpointercapture=e=>{
   if(e.target===target){drag=null;target.classList.remove('dragging')}
  }
 }
 return {reveal}
}
