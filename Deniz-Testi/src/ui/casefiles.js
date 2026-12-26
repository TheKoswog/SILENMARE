import {isTurkish,onLanguageChange,t} from '../i18n/i18n.js'
import {papers} from '../gameplay/case-stories.js'

const pad=n=>String(n).padStart(2,'0')
const copy=paper=>isTurkish()?paper.tr:paper.en
const kind=paper=>t(paper.issue?'Newspaper clipping':'Internal memo')

// Cut the paper itself, including its fibres and a few deeper missing pieces.
// A fixed cut per document keeps the edges still while reading or resizing.
export function paperEdge(seed,shape='sheet'){
 const tab=shape==='tab',ledger=shape==='ledger'
 const points=[]
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
 for(let side=0;side<4;side++){
  if(ledger&&side===1){
   points.push('100% 0','100% 100%')
   continue
  }
  const length=tab?(side%2?32:66):ledger?96:192
  let nick=0
  for(let i=0;i<length;i++){
   const u=i/length*100
   if(i%6===0)nick=rand()**6
   const edge=(.19+rand()*.63+nick*1.15+rand()**22*1.4)*(tab?side%2?1.7:3.2:ledger?1.36:1)
   if(ledger&&side===2&&i===0)continue
   const a=side<2?u:100-u,b=side===0||side===3?edge:100-edge
   const [x,y]=side%2?[b,a]:[a,b]
   points.push(x.toFixed(2)+'% '+y.toFixed(2)+'%')
  }
 }
 return 'polygon('+points.join(',')+')'
}

export function caseFiles(saved,save){
 const $=id=>document.getElementById(id)
 const tab=$('paperTab'),reader=$('caseReader'),index=$('fileIndex'),sheet=$('caseSheet')
 const notice=$('paperNotice')
 tab.style.setProperty('--cut',paperEdge(34,'tab'))
 let lifetime=0
 const ids=new Set(Array.isArray(saved?.found)?saved.found:[])
 const found=papers.filter(paper=>ids.has(paper.id))
 const read=new Set(Array.isArray(saved?.read)?saved.read.filter(id=>ids.has(id)):[])
 let left=found.length&&Number.isInteger(saved?.left)?Math.min(5,Math.max(1,saved.left)):1
 let active=found.length-1,lastRead=active,collection=found,change,turn
 const unread=paper=>!read.has(paper.id)
 function updateTab(){
  tab.hidden=!found.length
  if(tab.hidden)return
  const newest=found.findLast(unread)
  const count=found.filter(unread).length
  tab.classList.toggle('unread',!!newest)
  tab.querySelector('small').textContent=newest?t('New document')+(count>1?' ×'+count:''):t('Ship’s archive')
  tab.querySelector('strong').textContent=newest?copy(newest).name:found.length+' / '+papers.length
  tab.title=(newest?t('Read document'):t('Ship’s archive'))+' (N)'
  if(newest){
   notice.querySelector('span').textContent=t('New document')
   notice.querySelector('strong').textContent=copy(newest).name
   notice.querySelector('b').textContent=t('Read document')
  }
 }
 function recover(){
  if(found.length===papers.length||--left>0)return
  // The story unfolds in order, but the distance between finds varies.
  const next=papers.find(paper=>!ids.has(paper.id))
  found.push(next)
  ids.add(next.id)
  left=3+Math.floor(Math.random()*3)
  updateTab()
  lifetime=7
  notice.hidden=false
  notice.style.opacity=''
  tab.classList.remove('arrived')
  void tab.offsetWidth
  tab.classList.add('arrived')
 }
 $('adminPapers').querySelector('b').textContent=String(papers.length)
 function buildIndex(){
  index.replaceChildren()
  $('caseTitle').textContent=t(collection===papers?'Archive preview':'Ship’s archive')
  $('fileTotal').textContent=pad(collection.length)+' / '+pad(papers.length)
  collection.forEach((paper,i)=>{
   const button=document.createElement('button')
   const number=document.createElement('b'),label=document.createElement('span'),type=document.createElement('small')
   number.textContent=pad(i+1)
   label.textContent=copy(paper).name
   type.textContent=kind(paper)
   label.append(type)
   button.append(number,label)
   button.onclick=()=>select(i)
   index.append(button)
  })
 }
 function render(){
  const paper=collection[active],text=copy(paper)
  const date=t('{0} November',paper.day)
  sheet.dataset.type=paper.issue?'news':'memo'
  sheet.dataset.id=paper.id
  sheet.style.clipPath=paperEdge(paper.day)
  $('paperKind').textContent=kind(paper)
  $('paperPosition').textContent=pad(active+1)+' / '+pad(collection.length)
  $('paperBack').disabled=active===0
  $('paperNext').disabled=active===collection.length-1
  $('fileHeading').textContent=text.title
  if(paper.issue){
   $('fileDate').textContent=date
   $('issueNo').textContent=t('Issue {0}',paper.issue)
   $('filePicture').src=paper.photo
   sheet.querySelector('figcaption').textContent=text.caption
  }else{
   $('memoDesk').textContent=text.desk
   $('memoRef').textContent=date+'   /   '+paper.ref
   sheet.querySelector('.signOff').textContent=paper.signature
   sheet.querySelector('.marginNote').textContent=text.note
  }
  sheet.querySelectorAll('p').forEach((p,i)=>p.textContent=text.body[i])
  Array.from(index.children).forEach((button,i)=>{
   button.setAttribute('aria-current',String(i===active))
   const fresh=collection===found&&unread(collection[i])
   button.classList.toggle('unread',fresh)
   button.setAttribute('aria-label',copy(collection[i]).name+(fresh?' · '+t('Unread'):''))
  })
  index.children[active].scrollIntoView({block:'nearest',inline:'nearest'})
  $('paperScroll').scrollTop=0
 }
 function select(i,opening=false){
  if(i<0||i>=collection.length||(!opening&&active===i))return
  active=i
  if(collection===found)lastRead=i
  if(collection===found&&unread(found[i])){
   read.add(found[i].id)
   save()
   updateTab()
  }
  render()
  if(!opening)turn()
 }
 function close(){
  if(!reader.open)return
  reader.close()
  change(false)
  // The preview's launch button disappears when the settings menu closes.
  if(collection===papers)$('settings').focus({preventScroll:true})
 }
 function open(preview){
  if(reader.open||(!preview&&(!found.length||!tab.getClientRects().length)))return
  collection=preview?papers:found
  if(!preview){notice.hidden=true;lifetime=0}
  change(true)
  buildIndex()
  reader.showModal()
  const latest=found.findLastIndex(unread)
  select(preview?0:latest<0?lastRead:latest,true)
 }
 tab.onclick=()=>open(false)
 notice.onclick=()=>open(false)
 $('adminPapers').onclick=()=>open(true)
 $('paperClose').onclick=close
 $('paperBack').onclick=()=>select(active-1)
 $('paperNext').onclick=()=>select(active+1)
 reader.oncancel=e=>{e.preventDefault();close()}
 reader.onclick=e=>{if(e.target===reader)close()}
 reader.onkeydown=e=>{
  e.stopPropagation()
  if(e.altKey||e.metaKey||e.ctrlKey)return
  const k=e.key.toLowerCase()
  if(k==='n'){if(!e.repeat)close()}
  else if(k==='arrowleft')select(active-1)
  else if(k==='arrowright')select(active+1)
  else return
  e.preventDefault()
 }
 updateTab()
 onLanguageChange(()=>{
  updateTab()
  if(reader.open){buildIndex();render()}
 })
 return {
  recover,
  tick(dt){
   if(lifetime<=0||!dt)return
   lifetime-=dt
   if(lifetime<1)notice.style.opacity=String(Math.max(0,lifetime))
   if(lifetime<=0)notice.hidden=true
  },
  snapshot:()=>found.length?{found:found.map(p=>p.id),read:[...read],left}:undefined,
  connect(onToggle,onTurn){change=onToggle;turn=onTurn}
 }
}
