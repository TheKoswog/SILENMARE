const {buildSync}=require('esbuild')
const assert=require('node:assert/strict')
const {seaResponse}=eval(buildSync({entryPoints:['src/sea/waterline.js'],bundle:true,write:false,format:'iife',globalName:'hull'}).outputFiles[0].text+';hull')
const near=(value,target,error=1e-6)=>assert(Math.abs(value-target)<error,`${value} differs from ${target}`)
const flat=seaResponse()
flat.measure((u,z)=>1.3+.17*u-.067*z,.02,0,0,8)
near(flat.list,Math.atan(.17));near(flat.trim,Math.atan(.067));near(flat.level,1.3,.001)
function sail(fps,side,speed){
 const sea=seaResponse()
 let travel=0,peak=0,slam=0
 for(let i=0;i<12*fps;i++){
  const t=i/fps
  sea.measure((u,z)=>1.1*Math.sin(u*side*.14+z*.11-t*2.46),1/fps,0,0,speed)
  travel+=sea.travel(1/fps,speed,false)
  peak=Math.max(peak,Math.abs(travel))
  slam=Math.max(slam,sea.entry)
  near(sea.travel(0,speed,false),0)
 }
 near(sea.travel(.05,speed,true),0)
 near(sea.sway,0)
 return {travel,peak,slam}
}
const a=sail(30,1,12),b=sail(120,1,12),c=sail(30,-1,12)
assert(a.peak>.18&&a.peak<.8&&a.slam>.12)
near(a.travel,b.travel,.035);near(a.travel,-c.travel)
near(sail(60,0,11).peak,0);near(sail(60,1,0).peak,0)
console.log('Directional waves, zero drift, pause, anchor, frame rate and bow entry OK',a,b)
