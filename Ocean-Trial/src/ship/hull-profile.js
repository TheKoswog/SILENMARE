import * as T from 'three'
// Loft the shell between transverse stations, including a raised forecastle.
const stations=[[-14,.025,1.12],[-13,.76,.93],[-11,1.78,.59],[-8,2.6,.22],[-5,2.91,.05],[-2,3,0],[5,3,0],[8.5,2.93,.04],[9.5,2.64,.08],[10,2.15,.09]]
export const ribs=new T.CatmullRomCurve3(stations.map(([z,w,h])=>new T.Vector3(w,h,z))).getPoints(54)
export const rings=[[-3,.36],[-1.4,.77],[-.25,.91],[.9,.978],[1.94,1],[2.06,1.016],[2.27,1.016],[2.36,1]]
export function extend(z){return z-10*Math.min(1,Math.max(0,(-z-1)/7))}
export function sectionPoint(p,y,scale){
 return new T.Vector3(p.x*scale,y+p.y*Math.max(0,y/2.36),p.z*(.94+.06*scale)+Math.max(0,2.36-y)*p.y*.41)
}

// The keel draws back from the stem. Slice each lofted ring at the
// contact station before interpolating vertically between its neighbours.
const levels=rings.map(([y,scale])=>ribs.map(p=>{
 const q=sectionPoint(p,y,scale)
 q.z=extend(q.z)
 return q
}))
const deck=levels.at(-1)
function sample(line,z,key){
 let a=0,b=line.length-1
 if(z<=line[a].z)return line[a][key]
 if(z>=line[b].z)return line[b][key]
 while(b-a>1){
  const m=(a+b)>>1
  if(line[m].z<z)a=m
  else b=m
 }
 const l=line[a],r=line[b]
 return T.MathUtils.lerp(l[key],r[key],(z-l.z)/(r.z-l.z))
}
export function railTop(z){return sample(deck,z,'y')+.955}
export function hullBeam(z,y){
 if(y>=1.94)return sample(deck,z,'x')*1.016
 let i=1
 while(y>rings[i][0])i++
 const t=Math.max(0,(y-rings[i-1][0])/(rings[i][0]-rings[i-1][0]))
 return T.MathUtils.lerp(sample(levels[i-1],z,'x'),sample(levels[i],z,'x'),t)
}
