// Render short air releases once, outside the animation loop. Each bubble
// has a damped, slightly rising resonance. Large pockets break into smaller
// ones, with progressively shorter lifetimes as they reach the surface.
export function airPockets(ac){
 const rate=24000
 let seed=543217
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function render(collapse){
  const samples=ac.createBuffer(1,rate*2,rate)
  const data=samples.getChannelData(0)
  const groups=collapse?24:37
  for(let g=0;g<groups;g++){
   const age=(g+random())/groups
   const start=.025+1.69*(collapse?age*age:age)
   const intensity=(.46+.54*random())*(collapse?1-age*.84:Math.sin(Math.PI*age)**.6)
   const size=(collapse?1.25:.79)*(.5+.85*random())
   for(let j=0;j<36;j++){
    const onset=start+.13*random()**2
    const radius=size*(.8+19*random()**3)*(1-.55*(onset-start)/.13)
    // Radius in mm. Air in a centimetre-sized void rings near 320 Hz.
    const hz=Math.min(6400,3240/radius)
    const life=.002+radius*.00052
    const decay=Math.exp(-1/(rate*life)),omega=2*Math.PI*hz/rate
    let amplitude=intensity*(.18+.82*random())*Math.sqrt(radius)
    let phase=0
    const index=Math.floor(onset*rate)
    const length=Math.min(data.length-index,Math.ceil(7*rate*life))
    for(let i=0;i<length;i++){
     phase+=omega*(1+.09*i/length)
     data[index+i]+=Math.sin(phase)*amplitude*Math.min(1,i/19)
     amplitude*=decay
    }
   }
  }
  // Limit isolated pops without flattening the quiet spaces between groups.
  for(let i=0;i<data.length;i++)data[i]=.74*Math.tanh(data[i]*.13)
  return samples
 }
 return {inlet:render(false),release:render(true)}
}
