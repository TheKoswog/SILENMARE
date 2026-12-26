import {MathUtils,Vector3,Vector4} from 'three'

const {sin,cos,PI}=Math
const smooth=(a,b,t)=>MathUtils.smoothstep(t,a,b)
export const crossingEnd=4.35,impactAt=10.6
export const breachFoam={value:new Vector4(0,0,0,0)}
// Pitch is measured from the mouth's upward axis. Each vertebra follows
// the pitch of the preceding section with a delay along the spine.
export function flightPitch(t){
 return PI*smooth(5.32,10.12,t)
}

export function sagroot(){
 const centre=new Vector3(),eye=new Vector3(),aim=new Vector3(),offset=new Vector3()
 let angle,originX,originD
 function start(x,d,yaw){
  angle=yaw
  originX=x;originD=d
  centre.set(x-6.9*sin(yaw),0,-d-6.9*cos(yaw))
 }
 function point(out,across,height,aft){
  return out.set(centre.x+across*cos(angle)+aft*sin(angle),height,centre.z-across*sin(angle)+aft*cos(angle))
 }
 function pose(root,t){
  const dive=t<crossingEnd
  const pitch=dive?-PI/2:flightPitch(t)
  root.scale.setScalar(1.36)
  root.rotation.set(0,angle,pitch,'YXZ')
  if(dive)point(root.position,-83+77*t,-39-18*smooth(2.9,4.35,t),-3)
  else{
   const flight=(t-7.9)/2.7
   point(root.position,91*(1-smooth(5.2,10.28,t)),67*(1-flight*flight),0)
  }
  root.updateMatrixWorld(true)
  // The wake stays at the launch site while the head travels above the sea.
  const launch=smooth(4.94,5.46,t)*(1-smooth(6.7,9.88,t))
  const impact=smooth(10.18,impactAt,t)*(1-smooth(10.84,11.8,t))
  point(offset,launch?91:0,0,0)
  const radius=launch?29+7*smooth(5.4,8.9,t):28+18*smooth(10.5,11.5,t)
  breachFoam.value.set(offset.x,offset.z,radius,launch+impact)
 }
 function camera(cam,t){
  const scale=Math.max(1,1.55/cam.aspect)
  if(t<crossingEnd){
   const rise=smooth(0,1.28,t)
   offset.copy(cam.position).sub(centre)
   const bearing=Math.atan2(offset.x,offset.z)-angle
   const radius=MathUtils.lerp(Math.hypot(offset.x,offset.z),39*scale,rise)
   const a=bearing*(1-rise)-.29*rise
   point(eye,radius*sin(a),MathUtils.lerp(offset.y,85*scale,rise),radius*cos(a))
   point(aim,9*rise,2,0)
  }else if(t<9.12){
   // Profile shot. Leave the vessel at the lower left as a scale reference.
   const up=smooth(4.35,7.5,t)
   point(eye,12-23*scale,(12+15*up)*scale,scale*(152+58*up))
   point(aim,53-10*up,13+46*up,0)
  }else{
   const drop=smooth(9.12,10.85,t)
   const kick=Math.exp(-Math.abs(t-impactAt)*4)
   point(eye,-scale*(72-13*drop),scale*(10+7*drop)+kick*sin(47*t),scale*(44+11*drop))
   point(aim,1,22-21*drop,0)
  }
  cam.position.copy(eye)
  cam.lookAt(aim)
  cam.rotateZ(.014*sin(1.9*t)+.048*sin(33*t)*Math.exp(-Math.abs(t-impactAt)*4))
 }
 function move(state,t){
  const wash=Math.exp(-Math.abs(t-1.87)*2.3)
  const swallow=smooth(10.37,11.38,t)
  state.way=0
  state.lift=swallow
  state.list=.19*wash*sin(5*t)-.38*swallow
  state.trim=.04*wash+.26*swallow
  state.sink=1.85*wash-32*swallow
  return {x:originX,d:originD,yaw:angle,hold:1}
 }
 return {start,pose,camera,move}
}
