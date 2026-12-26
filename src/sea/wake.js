import {winterPlate} from './fields.js'
import {cruise} from '../ship/machinery.js'
import {contactShader} from './waterline.js'
import * as T from 'three'

// A moving 144 m patch. Red and green are height and vertical velocity,
// blue is aerated surface coverage, alpha is short-lived turbulence.
// Position snaps to cell boundaries so a turn never rotates or blurs old wakes.
export function wakeField(renderer,U){
 const size=768,cell=144/size
 const opts={type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,depthBuffer:false}
 let front=new T.WebGLRenderTarget(size,size,opts),back=front.clone()
 const center=new T.Vector2(),shift=new T.Vector2(),body=new T.Vector4()
 U.wakeCenter={value:center}
 U.rest={value:opts.type===T.HalfFloatType?0:128/255}
 const u={winterPlate,windRate:U.windRate||{value:new T.Vector2()},boils:U.boils||{value:Array.from({length:4},()=>new T.Vector4())},boilCount:U.boilCount||{value:0},patchOrigin:U.wakeCenter,slapMap:U.slapMap,contactLine:U.contactLine,anchorWake:U.anchorWake,drive:U.drive,rest:U.rest,history:{value:front.texture},shift:{value:shift},body:{value:body},stepTime:{value:0},time:{value:0},noiseMap:U.tex,loading:U.loading,empty:{value:1}}
 const material=new T.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,
 vertexShader:`varying vec2 st;void main(){st=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`
 ${contactShader}
 uniform sampler2D history,noiseMap,slapMap,winterPlate;
 uniform vec2 windRate;
 uniform vec4 body,boils[4];
 uniform int boilCount;
 uniform vec3 anchorWake;
 uniform vec2 drive,shift,loading,patchOrigin;
 uniform float stepTime,time,empty,rest;
 varying vec2 st;
 const float ds=1./768.;
 const float grid=.1875;
 vec2 state(vec2 uv){return (texture2D(history,uv).rg-rest)*vec2(3.,12.)*(1.-empty);}
 float noiseAt(vec2 uv){return texture2D(noiseMap,uv/256.).r;}
 void main(){
   vec2 a=st+shift;
   vec2 p=(st-.5)*144.-body.xy;
   float dt=stepTime,v=abs(body.w);
   float underway=smoothstep(.012,.105,v);
   v*=underway;
   bool reversing=body.w<0.;
   mat2 local=mat2(cos(body.z),sin(body.z),-sin(body.z),cos(body.z));
   vec2 q=local*p;
   vec2 prev=state(a);
   float h=prev.x;
   float neighbors=state(a+vec2(ds,0)).x+state(a-vec2(ds,0)).x+state(a+vec2(0,ds)).x+state(a-vec2(0,ds)).x;
   float curvature=(neighbors-4.*h)/(grid*grid);
   float speed=(prev.y+dt*(12.4*curvature-1.38*h))*exp(-dt*.71);
   float along=q.y+24.;
   float side=abs(q.x);
   float load=mix(loading.x,loading.y,smoothstep(-.9,.9,q.x));
   vec2 contact=contactAt(q.y,q.x);
   float beam=contact.x;
   float bow=contact.y*smoothstep(.0,.64,beam)*exp(-max(0.,along-1.2)*.32);
   float hull=smoothstep(0.,2.,along)*(1.-smoothstep(7.5,10.,q.y));
   float stern=exp(-.38*pow(abs(q.y-9.7),2.))*exp(-.25*q.x*q.x);
   float delta=side-beam;
   float outside=smoothstep(-.09,.22,delta);
   float push=exp(-pow(abs(delta-.47),2.)*2.3)*bow*outside;
   float aft=exp(-abs(delta)*2.)*smoothstep(5.,8.,q.y)*(1.-smoothstep(9.,11.,q.y));
   if(reversing){
    bow=0.;
    push=exp(-2.4*pow(abs(q.y-10.38),2.)-.09*side*side);
    stern=0.;
   }
   float ripple=noiseAt(q*vec2(.61,.58)-vec2(0.,time*3.));
   float pulse=noiseAt(vec2(time*.56,3.8+q.x*.57));
   float eddy=noiseAt(vec2(q.x*.28,(q.y-time*5.)*.22))-.5;
   float pressure=v*(.23+.77*v)*(.57+.9*load)*(.67+.66*pulse);
   float chainSplash=anchorWake.x*exp(-dot(q-vec2(-2.67,-20.14),q-vec2(-2.67,-20.14))*1.65);
   float shoulder=exp(-.036*(q.y+16.)*(q.y+16.));
   float recoil=exp(-.055*(q.y-6.)*(q.y-6.));
   float skid=anchorWake.y*outside*exp(-abs(delta)*1.17)*hull*(.53-.34*tanh(q.x*anchorWake.z))*
    (.22+shoulder*1.95+recoil*.62)*(.4+1.2*ripple);
   // Local pressure impulses travel away from the contact, even at anchor.
   vec2 hits=texture2D(slapMap,vec2(((q.y+25.)*(255./36.)+.5)/256.,.5)).rg;
   // Clamp-to-edge can smear an impact at the last station down the whole trail.
   float sideHit=mix(hits.x,hits.y,step(0.,q.x))*outside*exp(-6.*pow(abs(delta-.28),2.))
     *smoothstep(-25.,-24.,q.y)*(1.-smoothstep(9.65,10.8,q.y));
   float aftHit=texture2D(slapMap,vec2(((q.x+3.)*42.5+.5)/256.,.5)).b*
      (1.-smoothstep(1.78,2.36,side))*exp(-5.*pow(abs(q.y-10.19),2.));
   float collision=(sideHit+aftHit)*(.44+.93*ripple);
   // Force a short crest and a low-pressure trough behind the entry.
   // The solver carries both outward after the bow has moved on.
   float release=outside*exp(-.94*pow(abs(delta-.66),2.)-.17*pow(abs(along-6.2),2.));
   vec2 world=(st-.5)*144.+patchOrigin;
   vec2 ventFlow=vec2(0.);
   float air=0.;
   for(int i=0;i<boilCount;i++){
    vec2 r=world-boils[i].xy;
    if(dot(r,r)>16.)continue;
    float inlet=boils[i].z,vent=boils[i].w;
    // Air emerges in ragged clumps. Water runs into the opening first,
    // then the collapsing pocket pushes a short, broken crest outwards.
    vec2 patchUV=world*.92+time*vec2(.23,-.38);
    vec2 irregular=vec2(noiseAt(patchUV),noiseAt(patchUV.yx+3.))-.5;
    vec2 core=r+irregular*.62;
    float rr=dot(core,core);
    float speckle=noiseAt(world*2.1+time*.49);
    float source=(.33+1.34*speckle)*exp(-rr*(1.39-.78*vent));
    float release=vent*source,draw=inlet*source;
    speed+=dt*(release*(10.*min(rr,1.5)-6.)-3.7*draw);
    ventFlow+=core*(release*1.8-draw*.73)+irregular*(draw+release);
    air+=(.82*draw+2.2*release)*(.44+.89*speckle);
   }
   speed+=dt*collision*18.;
   speed+=dt*(chainSplash*34.+skid*4.);
   speed+=dt*pressure*(push*31.-3.*bow*exp(-side*side*.54)+aft*6.4-stern*7.3);
   if(!reversing)speed-=dt*pressure*release*5.2;
   speed*=1.-hull*(1.-smoothstep(-1.2,0.,delta))*.36;
   h=clamp(h*exp(-dt*.14)+dt*speed,-.84,.96);
   float trail=max(0.,q.y-10.);
   // A starboard helm deflects the jet to starboard as the stern swings to port.
   float rudder=reversing?0.:drive.y*underway;
   // The Mariner's single screw throws a central jet into a widening pair
   // of rolling edges. Once deposited, bubbles no longer turn with the rudder.
   float intake=noiseAt(vec2(time*1.23,17.1+tanh(q.x*2.)*.94))-.5;
   float axis=q.x-rudder*.077*min(3.,trail)+eddy*.146*min(2.,trail);
   float spread=(.59+.143*trail)*(1.+.37*intake);
   float core=exp(-.5*pow(abs(axis)/spread,2.));
   float curl=exp(-.5*pow(abs(abs(axis)-spread*1.16)/(.37*spread),2.));
   float wash=core*(.93+.36*eddy)+curl*(.24+.46*ripple);
   float jet=smoothstep(8.95,10.28,q.y)*(1.-smoothstep(1.35,5.3,trail))*wash;
   if(reversing)jet=(push+aft)*(.75+.53*ripple);
   float thrust=v*(.74+.26*min(1.4,v))*clamp(1.+.18*drive.x*sign(body.w),.64,1.27);
   float churn=jet*thrust*(.56+.62*pulse+.37*eddy+.42*intake);
   // Each propeller pulse throws a pair of short divergent waves. Only
   // momentum is injected here, leaving the field to propagate past a turn.
   float race=0.;
   if(!reversing&&trail>0.&&trail<9.&&side<6.&&v>.02){
    vec2 impeller=vec2(axis*.142,(trail-time*4.7)*.073);
    float crest=texture2D(winterPlate,impeller+eddy*.032).a;
    float veer=abs(axis)-1.37-.32*trail-.41*eddy;
    float rim=exp(-veer*veer*1.77);
    float surge=sin(2.16*trail-5.73*time+1.1*eddy);
    race=rim*smoothstep(0.,1.88,trail)*(1.-smoothstep(3.,9.,trail))*thrust;
    churn*=.57+.85*crest;
    speed+=dt*(race*(3.22*surge+4.5*(crest-.46))+churn*(crest-.5)*5.7);
    race*=.24+.76*crest;
   }
   vec2 current=vec2(tanh(q.x*1.83)*(5.7*push+aft+2.3*exp(-abs(delta-1.6)*.48)*hull),0.)*v;
   current+=churn*vec2(tanh(axis*1.65)*.95+rudder*.18+eddy*.43,sign(body.w)*(3.45+.83*eddy));
   current+=vec2(tanh(axis*1.87)*2.72,.88)*race;
   current+=vec2(tanh(q.x*2.)*sideHit,aftHit)*4.9;
   current.x-=anchorWake.z*skid*1.5;
   // Two scales of current are anchored to the sea. Slow eddies carry
   // patches apart, while smaller shear pockets erode the film between them.
   vec4 swell=texture2D(noiseMap,(world*.16+vec2(.073,-.054)*time)/256.)-.5;
   vec4 shear=texture2D(noiseMap,(world*.51+swell.zw*1.34+vec2(-.14,.083)*time)/256.)-.5;
   vec2 drift=swell.xy*.33+shear.xy*.27+windRate*.049;
   // Bubbles already outside the hull retain some outward momentum.
   float boil=texture2D(history,a).a*(1.-empty);
   current.x+=tanh(q.x)*boil*(1.32+1.6*eddy)*hull*underway;
   vec2 adv=a-(transpose(local)*current+drift+ventFlow)*(dt/144.);
   // Dissipate the old track in world space after a stop. A yaw kick at
   // anchor must not pull it around with the hull or start a new screw jet.
   float erosion=smoothstep(-.29,.29,swell.z+.72*shear.w);
   float aged=1.-smoothstep(.07,.62,boil);
   vec2 decay=vec2(.18+(.087+.75*aged*aged)*erosion*erosion,.75+.62*erosion)
             +(1.-underway)*vec2(.37,.62);
   vec2 foam=texture2D(history,adv).ba*exp(-dt*decay)*(1.-empty);
   float seam=exp(-abs(delta-.18)*3.1)*hull*outside*contact.y;
   float source=collision*4.35+chainSplash*9.+skid*2.3+pressure*(push*(2.6+3.9*ripple)+aft*1.23);
   source+=seam*(.29*v+.84*pressure)*(.17+.87*pulse);
   // Bow emergence does not cut power to the screws.
   foam+=dt*air*vec2(.84,2.4);
   // At full power the pressure grows quadratically. Limit entrained air
   // at the source so a fast pass leaves room for gaps in the foam.
   float aeration=1./(1.+.68*max(0.,v-1.));
   foam+=dt*aeration*(churn*vec2(2.82+1.41*ripple,5.24)+race*vec2(.71,1.12));
   float breaking=smoothstep(.44,2.9,-curvature)*smoothstep(.061,.29,h);
   foam+=dt*vec2(source*aeration*(.36+1.28*ripple)+breaking*2.42,source*aeration*2.72+breaking*4.);
   float margin=max(abs(a.x-.5),abs(a.y-.5));
   float damp=1.-smoothstep(.369,.493,margin)*min(1.,dt*16.);
   if(margin>=.495)damp=0.;
   if(abs(h)<.0002&&abs(speed)<.001){h=0.;speed=0.;}
   gl_FragColor=vec4(vec2(h,clamp(speed,-5.,5.))*damp/vec2(3.,12.)+rest,min(foam,vec2(1.))*damp);
 }`})
 const plane=new T.Mesh(new T.PlaneGeometry(2,2),material),cam=new T.Camera()
 plane.frustumCulled=false
 // An alternating frame interval excites high-frequency modes even when
 // each individual step satisfies the Courant limit. Keep the integration
 // clock uniform and interpolate the moving source at each solved instant.
 const step=1/60
 let last,solved,px,pz,py
 return (x,z,yaw,v,t)=>{
  if(last===t)return
  if(last===undefined||t<last||Math.hypot(x-px,z-pz)>12){
   u.empty.value=1;px=x;pz=z;py=yaw
   last=solved=t-step
  }
  // Drop stale work on resume, without increasing the physics step.
  if(t-solved>.08)solved=t-4*step
  const turn=Math.atan2(Math.sin(yaw-py),Math.cos(yaw-py))
  const steps=Math.floor((t-solved+1e-8)/step)
  for(let i=0;i<steps;i++){
   solved+=step
   const k=Math.min(1,(solved-last)/(t-last)),X=px+(x-px)*k,Z=pz+(z-pz)*k
   const cx=Math.round(X/cell)*cell,cz=Math.round(Z/cell)*cell
   shift.set((cx-center.x)/144,(cz-center.y)/144);center.set(cx,cz)
   body.set(X-cx,Z-cz,py+turn*k,v/cruise)
   u.history.value=front.texture;u.time.value=solved;u.stepTime.value=step
   renderer.setRenderTarget(back);renderer.render(plane,cam)
   ;[front,back]=[back,front]
   u.empty.value=0
  }
  renderer.setRenderTarget(null);U.foamMap.value=front.texture
  last=t;px=x;pz=z;py=yaw
 }
}
