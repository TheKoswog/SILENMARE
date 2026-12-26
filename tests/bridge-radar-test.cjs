const {chromium}=require('playwright')
const {buildSync}=require('esbuild')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const p=await browser.newPage()
  const contents=`
    import {weatherPlot,localBand} from './weather/meteo.js'
    import {air,fronts} from './weather/fronts.js'
    import * as T from 'three'
    const U={...air,lightMix:{value:new T.Vector3(1,0,0)},sun:{value:new T.Vector3(0,1,0)},ship:{value:new T.Vector3()}}
    for(const name of ['t','clearSky','rain','storm'])U[name]={value:0}
    const update=fronts(U,{fog:{color:new T.Color()}})
    U.drift={value:{x:0,y:0}}
    U.exposure={value:{w:10}};U.strike={value:{x:0,z:0}}
    const wx=weatherPlot(U),canvas=document.createElement('canvas')
    canvas.width=canvas.height=512
    const p=canvas.getContext('2d',{willReadFrequently:true})
    window.report=(x,d,yaw,clear,dx,dz,age)=>{
     U.drift.value={x:dx,y:dz};U.exposure.value.w=age
     U.clearSky.value=clear
     U.ship.value.set(x,0,-d)
     update(0,14,44)
     U.windRate.value.set(1,0)
     U.shear.value=0
     const core=localBand(U,x,d)
     p.clearRect(0,0,512,512)
     wx.draw(p,x,d,yaw,.45,0,false,false,true)
     const sample=(u,w)=>{
      const image=p.getImageData(Math.round(256+.45*u)-3,Math.round(256+.45*w)-3,7,7).data
      let red=0,alpha=0
      for(let i=0;i<image.length;i+=4){red+=image[i];alpha+=image[i+3]}
      return {red:red/49,alpha:alpha/49}
     }
     return {core,weather:wx.sample(),center:sample(0,0),ne:sample(188,-276),nw:sample(-276,-188)}
    }
  `
  await p.addScriptTag({content:buildSync({stdin:{resolveDir:require('node:path').resolve('src'),contents},write:false,bundle:true}).outputFiles[0].text})
  const check=(x,d,yaw=0,clear=0,dx=0,dz=0,age=10)=>p.evaluate(a=>window.report(...a),[x,d,yaw,clear,dx,dz,age])
  const north=await check(0,0),east=await check(0,0,-Math.PI/2)
  assert.equal(north.core,0)
  assert(north.ne.red>150&&north.nw.red<25)
  assert(east.nw.red>150&&east.ne.red<25)
  assert.equal(east.weather.from,270)
  assert(Math.abs(east.weather.wind-3.6*1.94384)<.001)
  const center=await check(188+36,276-72,1.2,0,10,20,1)
  assert(center.core>.99&&center.center.red>150&&center.weather.rain>.91)
  assert(center.weather.last&&!north.weather.last)
  const outside=await check(0,0)
  assert.equal(outside.center.alpha,0)
  assert.equal(outside.weather.rain,0)
  assert.equal((await check(188,276,0,1)).center.alpha,0)
  console.log('Radar and weather agree in and out of rain, in clear sky, with wind drift and a 90 degree turn.')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

