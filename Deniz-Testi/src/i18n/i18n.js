import tr from './tr.js'
import {migrateSaves} from '../../../src/migrate-saves.js'

migrateSaves('atlantic.')

const key='atlantic.silenmare.language'
let language='en'
try{if(localStorage.getItem(key)==='tr')language='tr'}catch{}
const listeners=[]
export const onLanguageChange=fn=>listeners.push(fn)
export const isTurkish=()=>language==='tr'
export const decimal=n=>isTurkish()?String(n).replace('.',','):String(n)
export function t(english,...values){
 const label=isTurkish()&&Object.hasOwn(tr,english)?tr[english]:english
 return values.length&&label.includes('{')?label.replace(/\{(\d+)\}/g,(_,i)=>values[i]):label
}

// Remember static HTML labels once. Dynamic controls render from their own state.
export function initLanguage(){
 const controls=document.querySelectorAll('#language button')
 const bindings=[]
 const walk=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT)
 for(let node=walk.nextNode();node;node=walk.nextNode()){
  const raw=node.data,label=raw.trim()
  if(!Object.hasOwn(tr,label)||node.parentElement.matches('#period,#rxHeading,#autoCargo b,#toggleFPS b'))continue
  const text=node
  bindings.push(()=>{text.data=raw.replace(label,t(label))})
 }
 for(const el of document.querySelectorAll('[aria-label],[title]')){
  if(el.id==='pause')continue
  for(const attr of ['aria-label','title']){
   const label=el.getAttribute(attr)
   if(attr==='title'&&el.matches('#skillsToggle,#throttle'))continue
   if(Object.hasOwn(tr,label))bindings.push(()=>el.setAttribute(attr,t(label)))
  }
 }
 function apply(){
  document.documentElement.lang=language
  for(const button of controls)button.setAttribute('aria-pressed',String(button.lang===language))
  for(const render of bindings)render()
 }
 apply()
 for(const button of controls)button.onclick=()=>{
  if(button.lang===language)return
  language=button.lang
  try{localStorage.setItem(key,language)}catch{}
  apply()
  for(const render of listeners)render()
 }
}
