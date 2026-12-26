// Blend the tail into the lead-in once, after decoding. The loop then wraps
// to the next sample of the original lead-in even at a different playback rate.
export function waterLoop(ac,buffer,overlap,start=0,end=buffer.duration){
 const rate=buffer.sampleRate,first=Math.round(start*rate)
 const span=Math.min(buffer.length,Math.round(end*rate))-first
 const fade=Math.min(Math.round(overlap*rate),Math.floor(span/2))
 const size=span-fade
 const out=ac.createBuffer(buffer.numberOfChannels,size,rate)
 for(let ch=0;ch<buffer.numberOfChannels;ch++){
  const src=buffer.getChannelData(ch),dst=out.getChannelData(ch)
  dst.set(src.subarray(first+fade,first+span))
  for(let i=0;i<fade;i++){
   const a=i*Math.PI/(2*fade)
   dst[size-fade+i]=dst[size-fade+i]*Math.cos(a)+src[first+i]*Math.sin(a)
  }
 }
 return out
}
