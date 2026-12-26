'use strict'
const assert=require('node:assert/strict')
const {buildSync}=require('esbuild')
const FFT=require('fft.js')

// Sample fixed buoys, so ship speed cannot shorten the measured period.
// See https://www.ndbc.noaa.gov/faq/wavecalc.shtml for Hm0 and peak period.
const source=buildSync({
 stdin:{contents:"export {spectrum} from './sea/water.js'",resolveDir:require('node:path').resolve('src')},
 platform:'node',format:'iife',globalName:'sea',write:false,bundle:true,loader:{'.ogg':'binary'}
}).outputFiles[0].text
const loadSpectrum=new Function(source+';return sea.spectrum')
const n=1024,dt=.25,fft=new FFT(n)
function measure(seed){
 const original=Math.random
 let spectrum
 try{
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  spectrum=loadSpectrum()
 }finally{Math.random=original}
 const records=Array.from({length:6},()=>new Float64Array(n))
 for(let i=0;i<n;i++){
  spectrum.update(i*dt,1)
  records.forEach((s,j)=>s[i]=spectrum.height(55*j-100,19+106*Math.sin(j)))
 }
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
// Fixed buoys sampled in the 16 December sea. Allow a few centimetres
// for the combined displacement used by the current buoyancy solver.
for(const [seed,hm0,peak] of [[78293,4.27,7.11],[23451,4.33,7.11],[754123,4.22,6.56],[991835,4.21,7.11]]){
 const {height,period}=measure(seed)
 console.log(seed,'storm Hm0 (m)',height.toFixed(2),'peak period (s)',period.toFixed(2))
 assert(Math.abs(height-hm0)<.04)
 assert(Math.abs(period-peak)<.05)
}
