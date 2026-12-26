// Metres in the final, stretched hull. The steelwork and the water solver
// use the same sheer, sill heights, hatch footprint and freeing ports.
export const ports=[-17.25,-14.9,-11.5,-8.5,-5.5,-2.5,.28,2.5,5.5,8.25]
export const portWidth=.68,portHeight=.167
export const hatch={halfWidth:1.79,bow:-14.34,stern:-2.29,top:3.422}
// The GLB numbers its meshes from bow to stern. Painted hold numbers run
// in the opposite direction. Each pair opens outwards away from its joint.
export const hatchLeaves=Array.from({length:6},(_,i)=>{
 const side=i%2?-1:1,center=-3.045-i*1.506
 return {side,center,hinge:center+side*.753,number:i+1}
})
export const access={halfWidth:.645,bow:-17.59,stern:-16.47,rise:.112}
export const bridgeRoof={halfWidth:2.28,center:3.754,length:5.4,top:7.52}
export const wheelhouseBase={halfWidth:2.19,bow:1,stern:7}
export function sheerLine(deck,extend){
 const ribs=deck.slice(0,55).map(p=>({x:p.x,y:p.y,z:extend(p.z)}))
 function at(z){
  const i=Math.max(1,ribs.findIndex(p=>p.z>=z))
  const b=z>=10?ribs.at(-1):ribs[i],a=z>=10?b:ribs[i-1]
  const t=a===b?0:Math.max(0,(z-a.z)/(b.z-a.z))
  const s=Math.min(1,Math.max(0,(-14-z)/7))
  return {z,x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,wall:.296+.45*s*s*(3-2*s)}
 }
 return {at,ribs}
}
