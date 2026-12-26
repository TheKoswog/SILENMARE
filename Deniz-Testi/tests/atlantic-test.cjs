'use strict'
const assert=require('node:assert/strict')
const {buildSync}=require('esbuild')
const FFT=require('fft.js')
// The production browser supports esbuild's byte imports. Some Node versions need this equivalent.
Uint8Array.fromBase64??=s=>Uint8Array.from(Buffer.from(s,'base64'))

// Sample fixed buoys, so ship speed cannot shorten the measured period.
// See https://www.ndbc.noaa.gov/faq/wavecalc.shtml for Hm0 and peak period.
const source=buildSync({
 stdin:{contents:"export {spectrum} from './sea/water.js'",resolveDir:require('node:path').resolve('src')},
 platform:'node',format:'iife',globalName:'sea',write:false,bundle:true,loader:{'.ogg':'binary'}
}).outputFiles[0].text
const loadSpectrum=new Function(source+';return sea.spectrum')
const n=1024,dt=.25,fft=new FFT(n)
function measure(seed,storm){
 const original=Math.random
 let spectrum
 try{
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  spectrum=loadSpectrum()
 }finally{Math.random=original}
 const records=Array.from({length:6},()=>new Float64Array(n))
 for(let i=0;i<n;i++){
  spectrum.update(i*dt,storm)
  records.forEach((s,j)=>s[i]=spectrum.height(55*j-100,19+106*Math.sin(j)))
 }
 // A wave entering from ahead (ship points down -Z) should cross -5 m
 // before +5 m. Hold the buoys still to separate motion from vessel speed.
 const points=[]
 const start=n*dt
 spectrum.update(start,storm)
 for(let z=-141;z<142;z+=6)for(let x=-140;x<141;x+=7){
   points.push([x,z,spectrum.height(x,z-5),spectrum.height(x,z+5)])
 }
 spectrum.update(start+.59,storm)
 let ahead=0,astern=0
 for(const [x,z,a,b] of points){
   const y=spectrum.height(x,z)
   assert(Number.isFinite(y))
   ahead+=(y-a)**2;astern+=(y-b)**2
 }
 assert(ahead<astern*.65,'Waves should travel from the bow')
 const power=new Float64Array(n/2)
 let variance=0
 for(const s of records){
  const mean=s.reduce((sum,h)=>sum+h,0)/n
  for(let i=0;i<n;i++){
   const h=s[i]-mean
   variance+=h*h/n/records.length
   s[i]=h*(.5-.5*Math.cos(2*Math.PI*i/(n-1)))
  }
  const out=fft.createComplexArray()
  fft.realTransform(out,s)
  for(let i=1;i<power.length;i++)power[i]+=out[2*i]**2+out[2*i+1]**2
 }
 // Smooth adjacent frequency bins to find the dominant wave group.
 const energy=power.map((v,i)=>i>3&&i<power.length-3?
  4*v+3*(power[i-1]+power[i+1])+2*(power[i-2]+power[i+2])+power[i-3]+power[i+3]:0)
 return {height:4*Math.sqrt(variance),period:n*dt/energy.indexOf(Math.max(...energy))}
}

for(const seed of [78293,23451,754123]){
 const storm=measure(seed,1)
 const calm=measure(seed,.29)
 console.log(seed,{storm,calm})
 assert(storm.height>3.8&&storm.height<5.9)
 assert(calm.height>1.7&&calm.height<storm.height*.75)
 assert(storm.period>4.6&&storm.period<9.5)
}
