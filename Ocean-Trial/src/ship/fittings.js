import * as T from 'three'
import {access,hatch,sheerLine} from '../deck/deck-layout.js'

// Deck equipment in ship coordinates. These pieces are batched with the other rigging.
export function fittings({mesh,boat,rod,box,mat,steel,iron,white,deck,extend}){
 const rust=0x81412a,alloy=0x879497,rubber=0x192024
 function line(control,width,color){
  const curve=new T.CatmullRomCurve3(control.map(p=>new T.Vector3(...p)))
  mesh(new T.TubeGeometry(curve,18,width,6,false),mat(color),boat)
 }
 function collar(x,y,z,r,w,color,axis='x'){
  const m=mesh(new T.TorusGeometry(r,w,8,28),mat(color),boat,x,y,z)
  if(axis==='x')m.rotation.y=Math.PI/2
  if(axis==='y')m.rotation.x=Math.PI/2
 }
 const {at}=sheerLine(deck,extend)
 const zMid=(hatch.bow+hatch.stern)*.5,length=hatch.stern-hatch.bow
 box(0,2.859,zMid,hatch.halfWidth*2,1.018,length,steel)
 box(0,3.346,zMid,3.649,.066,length+.04,iron)
 for(const k of [-1,1]){
  for(let j=0;j<=6;j++)box(k*1.815,2.862,hatch.bow+.037+j*1.995,.068,.986,.065,steel)
  for(let j=0;j<6;j++){
   const z=-13.34+2.01*j
   box(k*1.827,3.252,z,.07,.155,.232,iron)
   rod([k*1.875,3.28,z-.083],[k*1.875,3.28,z+.083],.02,alloy)
  }
 }
 // Segmented fish hold covers, raised seams, dogging handles and draining lips.
 for(let j=0;j<6;j++){
  const z=-13.34+2.01*j
  box(0,hatch.top-.024,z,3.55,.048,1.96,0x55686d)
  for(let k of [-1,1]){
   box(k*1.64,3.436,z,.054,.046,1.92,steel)
   for(let x of [.38,.98])box(k*x,3.429,z,.068,.026,1.79,0x778284)
   const x=k*1.41
   line([[x,3.42,z-.15],[x,3.49,z-.11],[x,3.49,z+.11],[x,3.42,z+.15]],.023,alloy)
   rod([k*1.74,3.43,z-.71],[k*1.74,3.43,z-.42],.046,iron)
  }
 }
 // Armoured conduits and stanchions round the roof.
 for(let k of [-1,1]){
  for(let h of [6.41,6.66]){
   rod([k*2.14,h,1.58],[k*2.14,h,5.92],.018,alloy)
   rod([k*2.14,h,5.92],[k*.12,h,5.92],.018,alloy)
  }
  for(let i=0;i<=5;i++)rod([k*2.14,6.21,1.58+i*.868],[k*2.14,6.68,1.58+i*.868],.022,steel)
  line([[k*1.5,6.25,5.26],[k*1.88,6.26,4.42],[k*1.87,6.26,2.84],[k*1.1,6.26,2.15],[k*.26,6.27,2.23]],.037,rubber)
  // A clear centre aisle to the stern door and two paired mooring bitts.
  const x=k*1.48
  box(x,2.465,9.054,1.045,.083,.456,steel)
  for(const d of [-1,1]){
   const u=x+d*.271
   rod([u,2.496,9.054],[u,2.874,9.054],.114,iron)
   rod([u,2.845,9.054],[u,2.904,9.054],.158,steel)
  }
  const coilX=k*1.32
  box(coilX,2.453,8.135,.84,.09,.83,steel)
  for(let j=0;j<6;j++)collar(coilX,2.525+j*.049,8.135,.277,.027,0x967855,'y')
  line([[coilX,2.777,8.397],[x,2.62,8.72],[x+k*.18,2.606,9.05],[x,2.55,9.2],[x-k*.2,2.613,9.05]],.027,0x967855)
  for(let j=0;j<2;j++){
   let x=k*(.18+j*.06)
   line([[x,2.57,-.38],[k*.31,3.5,-.38],[x,4.71,-.68],[x,4.96,-2.71],[x,5.53,-4.49]],.023,rubber)
  }
  // Rubber strakes follow the upper hull, with metal wear pads and fasteners.
  line([[k*2.63,1.95,-18.1],[k*2.98,1.93,-12.1],[k*3.02,1.9,-2.1],[k*3.03,1.9,5.2],[k*2.95,1.95,8.47]],.063,rubber)
  for(let j=0;j<18;j++){
   let z=-10.4+j*.96
   box(k*3.03,1.91,z,.065,.16,.088,steel)
   rod([k*3.055,1.917,z],[k*3.089,1.917,z],.025,alloy)
  }
  // Blackened flues and perforated surrounds
  for(let i=0;i<12;i++){
   const a=i*Math.PI/6,x=k*1.5+.29*Math.cos(a),z=5.5+.29*Math.sin(a)
   rod([x,6.34,z],[x,7.07,z],.017,steel)
  }
  // Exhaust stack collars, weather caps and heat shields
  for(let y of [6.34,6.67,7.07])collar(k*1.5,y,5.5,.284,.036,alloy,'y')

  // Anchor hawse, mooring line, chocks
  collar(k*2.052,1.93,-20.36,.218,.061,steel)
  rod([k*1.91,1.93,-20.36],[k*2.09,1.93,-20.36],.18,iron)
  // Stowed cylindrical life raft canisters
  let X=k*1.68
  box(X,4.35,6.56,1.04,.15,.6,steel)
  rod([X-.42,4.61,6.56],[X+.42,4.61,6.56],.233,white)
  for(let i of [-1,1]){
   collar(X+i*.299,4.61,6.56,.231,.028,iron)
   mesh(new T.SphereGeometry(.228,18,12),mat(white),boat,X+i*.417,4.61,6.56).scale.x=.38
  }
  // One cable winch on a bolted foundation, clear of the hatch lids.
  const z=-12.85
  box(k*.865,3.537,z,1.684,.178,1.483,steel)
  for(const d of [-1,1]){
   const x=k*(.85+.679*d)
   for(const s of [-1,1])rod([x,3.602,z+s*.488],[x,4.142,z],.087,steel)
   rod([x-.064,4.142,z],[x+.064,4.142,z],.521,rust)
   collar(x+k*.067,4.142,z,.488,.029,alloy)
  }
  rod([k*.233,4.142,z],[k*1.479,4.142,z],.33,iron)
  rod([k*1.606,4.142,z],[k*1.796,4.142,z],.195,steel)
  for(let j=0;j<26;j++)collar(k*(.251+j*.047),4.142,z,.366,.024,j%2?0x79684d:0x967855)
  // Flush access hatch with a coaming on the rising foredeck.
  const base=at(-17.03).y
  rod([k*.38,base+.164,-17.19],[k*.38,base+.164,-16.91],.023,steel)
  for(const d of [-1,1])rod([k*.38,base+.08,-17.05+d*.14],[k*.38,base+.165,-17.05+d*.14],.02,steel)
 }
 const level=at(-17.03).y,slope=Math.atan(at(-17.53).y-at(-16.53).y)
 box(0,level+.039,-17.03,2*access.halfWidth,.092,access.stern-access.bow,iron).rotation.x=slope
 box(0,level+access.rise-.023,-17.03,1.205,.046,1.057,alloy).rotation.x=slope
 for(let j=0;j<12;j++)rod([-.228,6.41+j*.255,4.12],[.228,6.41+j*.255,4.12],.018,steel)
 for(let x of [-.23,.23])rod([x,6.29,4.12],[x,9.32,4.12],.022,steel)
}
