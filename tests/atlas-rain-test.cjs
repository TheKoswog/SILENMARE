// Compare the chart's actual framebuffer against weather at the same ship coordinates.
const {chromium}=require('playwright')
const {buildSync}=require('esbuild')
const path=require('node:path')
const assert=require('node:assert/strict')

const contents=`
import * as T from 'three'
import {weatherPlot,localBand} from './weather/meteo.js'
import {air,fronts} from './weather/fronts.js'
import {atlasRain} from './ui/atlas-rain.js'
const u=value=>({value})
const U={...air,t:u(0),drift:u(new T.Vector2(10,20)),clearSky:u(0),lightMix:u(new T.Vector3(1,0,0)),
 rain:u(0),storm:u(.5),ship:u(new T.Vector3()),sun:u(new T.Vector3(0,1,0))}
const update=fronts(U,{fog:{color:new T.Color()}})
const renderer=new T.WebGLRenderer({alpha:true})
const width=769,height=513
renderer.setSize(width,height)
const camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
const view=u(new T.Vector4(224,204,height*3,width/height))
const draw=atlasRain(U,weatherPlot(U),view,u(1))
const gl=renderer.getContext()
window.probe=(time,clear)=>{
 U.t.value=time
 U.clearSky.value=clear
 renderer.clear()
 draw(renderer,camera)
 const pixels=new Uint8Array(width*height*4)
 gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
 const samples=[]
 for(let i=-24;i<=24;i++)for(let j=-16;j<=16;j++){
  const x=view.value.x+48*i,d=view.value.y+48*j
  U.ship.value.set(x,0,-d)
  update(0,time,44)
  const offset=((256+16*j)*width+384+16*i)*4
  samples.push({x,d,q:localBand(U,x,d),rain:U.rain.value,snow:U.snowfall.value,alpha:pixels[offset+3]})
 }
 return samples
}
`
const script=buildSync({stdin:{contents,resolveDir:path.resolve('src')},bundle:true,write:false}).outputFiles[0].text

;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=d3d11']})
 try{
  const page=await browser.newPage()
  await page.addScriptTag({content:script})
  for(const t of [0,14,53]){
   const samples=await page.evaluate(t=>probe(t,0),t)
   const core=samples.find(s=>s.x===224&&s.d===204)
   assert.ok(core.rain>.91&&core.alpha>145&&core.snow===0,JSON.stringify(core))
   assert.ok(samples.some(s=>s.q>.1&&s.q<.25&&s.rain>.09&&s.alpha>30))
   assert.ok(samples.some(s=>s.q===0))
   for(const s of samples){
    if(s.q===0)assert.ok(s.rain===0&&s.alpha<3,JSON.stringify(s))
    if(t===14)assert.equal(s.snow,0)
    if(s.q>.05)assert.ok(s.rain>.045&&s.alpha>16,JSON.stringify(s))
    assert.ok(Math.abs(s.rain-.92*s.q)<1e-6,JSON.stringify(s))
   }
  }
  const clear=await page.evaluate(()=>probe(53,1))
  assert.ok(clear.every(s=>s.alpha===0&&s.rain===0))
  console.log('Chart and ship rain match across moving cells and clear sky.')
 }finally{await browser.close()}
})()
