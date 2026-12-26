const {chromium}=require('playwright')
const {buildSync}=require('esbuild')
const {pathToFileURL}=require('node:url')
const path=require('node:path'),assert=require('node:assert/strict')

// Exercise the displayed timing windows independently of the voyage to VHF 13.
const source=`
 import {escapeDial,displayDial} from './ui/escape-dial.js'
 const overlay=document.getElementById('undertow')
 overlay.hidden=false
 overlay.classList.add('struggling')
 const dial=escapeDial(),cues=[]
 const render=displayDial(overlay,dial,cue=>cues.push(cue))
 window.stepDial=value=>{
  if(value==='reset'){dial.reset();cues.length=0}
  else if(value==='press')dial.press()
  else if(value==='next'||value==='skip'){
   const before=dial.errors
   while(!dial.result&&dial.errors===before&&dial.elapsed<12){
    if(value==='next'&&overlay.querySelector('#breakDial').dataset.ready==='true')break
    dial.advance(dial.elapsed+1/60)
    render()
   }
  }
  else dial.advance(value)
  render()
  const cap=overlay.querySelector('#dialKey')
  const shake=cap.getAnimations().some(a=>a.effect.getKeyframes().some(f=>f.transform))
  return {hits:dial.hits,errors:dial.errors,result:dial.result,cues,shake,color:getComputedStyle(cap).backgroundColor}
 }
`
const body=buildSync({stdin:{resolveDir:path.resolve('src'),contents:source},bundle:true,write:false}).outputFiles[0].text
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
  const p=await b.newPage({viewport:{width:1152,height:720}})
  await p.route('**/game.js',r=>r.fulfill({body,contentType:'text/javascript'}))
  await p.goto(pathToFileURL(path.resolve('index.html')).href)
  const face=p.locator('#breakDial'),arc=p.locator('.dialArc')
  const step=value=>p.evaluate(v=>window.stepDial(v),value)
  const opacity=()=>arc.evaluate(a=>getComputedStyle(a).opacity)
  for(const reducedMotion of ['no-preference','reduce']){
   await p.emulateMedia({reducedMotion})
   await step('reset')
   await step(.7)
   const first=await step('press')
   assert.equal(first.errors,1)
   assert.equal(first.shake,reducedMotion==='no-preference')
   assert.equal(first.color,'rgb(189, 16, 27)')
   assert.equal(await face.getAttribute('data-impact'),'miss')
   assert.equal(await p.textContent('#dialHint'),'Last chance')
   assert.equal((await step('press')).errors,1)
   await step(2.1)
   assert.equal((await step('press')).result,null)
   assert.equal(await face.getAttribute('data-locked'),'true')
   const second=await step('skip')
   assert.equal(second.result,'caught')
   assert.equal(second.color,first.color)
   assert.equal(await p.textContent('#dialHint'),'Caught!')
   await step('reset')
   assert.equal((await step('skip')).errors,1)
   assert.equal(await face.getAttribute('data-impact'),'miss')
   assert.deepEqual((await step('press')).cues,['danger'])
   assert.equal((await step('skip')).result,'caught')
   await step('reset')
   await step(.7)
   await step('press')
   const mixed=await step('skip')
   assert.equal(mixed.result,'caught')
   assert.deepEqual(mixed.cues,['danger','danger'])
   assert.deepEqual((await step('press')).cues,mixed.cues)
   await step('reset')
   await step('next')
   await step('press')
   assert.equal((await step('skip')).hits,1)
   assert.equal(await p.locator('#dialHint').evaluate(el=>getComputedStyle(el).opacity),'1')
   await step('next')
   assert.equal(await face.getAttribute('data-impact'),'')
   assert.equal(await face.getAttribute('data-locked'),'false')
   assert.equal(await p.locator('.dialGuide').evaluate(a=>a.style.opacity),'1')
   assert.equal((await step('press')).hits,2)
   assert.equal((await step('press')).errors,1)
   assert.equal((await step('skip')).result,'caught')
   await step('reset')
   await step(.7)
   await step('press')
   await step('next')
   await step('press')
   await step(2.6)
   assert.equal((await step('press')).result,'caught')
   await step('reset')
   assert.equal(await face.getAttribute('data-result'),'')
   for(let i=0;i<5;i++){
    await step('next')
    assert.equal(await face.getAttribute('data-ready'),'true')
    const result=await step('press')
    assert.equal(result.hits,i+1)
    assert.equal(result.shake,reducedMotion==='no-preference')
    assert.equal(await face.getAttribute('data-impact'),'hit')
    assert.equal((await step('press')).hits,i+1)
    assert.equal(await face.getAttribute('data-ready'),'false')
    assert.equal(await p.locator('.dialFill.done').count(),i+1)
    if(i===4){
     assert.equal(result.result,'escaped')
     assert.deepEqual(result.cues,['hit','hit','hit','hit','free'])
    }
   }
   await arc.evaluate(a=>Promise.all(a.getAnimations().map(anim=>anim.finished)))
   assert.equal(await opacity(),'0')
   await step('reset')
   assert.equal(await opacity(),'1')
   assert.equal(await p.locator('.dialFill.done').count(),0)
  }
  console.log('Escape arc, strike feedback, double presses, failure, retry and reduced motion OK')
 }finally{await b.close()}
})()
