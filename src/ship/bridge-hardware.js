import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {captainHands} from './bridge-hands.js'
import packed from '../../assets/models/bridge.glb.gz' with {type:'bytes'}

// Local satin highlights from the windows, overhead luminaire and instrument lamps.
// They stay put in the wheelhouse when the hull rolls. The two finish parameters
// are stored in Blender's UV layer (glTF inverts V).
function surface(U,lamp,toHelm){
 const m=new T.MeshStandardMaterial({vertexColors:true})
 m.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,{grain:U.tex,day:U.lightMix,taskLight:lamp,toHelm})
  const vars='varying vec2 finish;varying vec3 localPoint,helmPoint;\n'
  sh.vertexShader='uniform mat4 toHelm;\n'+vars+sh.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\n localPoint=position;helmPoint=(toHelm*modelMatrix*vec4(position,1.)).xyz;finish=vec2(uv.x,1.-uv.y);')
  sh.fragmentShader='uniform sampler2D grain;uniform vec3 day,taskLight;\n'+vars+sh.fragmentShader
   .replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 grainCoord=localPoint.xy+localPoint.z*vec2(.66,.49);
    vec2 fine=texture2D(grain,grainCoord*5.8).rg-.5;
    float mottling=texture2D(grain,grainCoord*.29).r-.5;
    diffuseColor.rgb*=1.+.33*fine.x+.18*mottling;
    // Satin machining lines on the fittings, oiled grain on the teak sill.
    if(finish.x>.65)diffuseColor.rgb*=.88+.23*texture2D(grain,grainCoord*vec2(.33,12.)).r;
    if(finish.x<.09&&finish.y<.45&&finish.y>.32){
     vec2 wood=vec2(localPoint.x*.038,(localPoint.z+.3*localPoint.y)*1.24+.009*mottling);
     float fiber=texture2D(grain,wood).r;
     float grainLine=sin(wood.y*212.+3.4*fiber+2.*sin(localPoint.x*21.));
     diffuseColor.rgb*=.55+.44*fiber+.12*grainLine;
    }
   `)
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(finish.y+.09*fine.y+.07*mottling,.15,.91);')
   .replace('#include <metalnessmap_fragment>','float metalnessFactor=finish.x;')
   .replace('#include <opaque_fragment>',`
    vec3 r=reflect(-normalize(vViewPosition),normal);
    float sky=.82*day.x+.49*day.y+.14;
    float steel=finish.x;
    float fres=pow(1.-max(0.,dot(normalize(vViewPosition),normal)),3.);
    float window=smoothstep(.01,.36,r.y)*(1.-smoothstep(.35,.67,r.y));
    float tube=exp(-abs(r.y-.74)*32.)*smoothstep(-.42,.16,r.z);
    float rail=exp(-abs(r.x+.69)*17.)*max(r.y+.2,0.);
    vec3 env=(.035+.29*window+.61*rail)*sky*vec3(.63,.84,1.)+vec3(1.,.72,.43)*(.41*tube+.17*exp(-abs(r.y+.29)*28.));
    outgoingLight=outgoingLight*.43+diffuseColor.rgb*(.145+.185*sky+.12*normal.y)
      +env*(.056+.35*fres+steel*.99)*(.65+.4*(1.-roughnessFactor));
    // Local pools under the console brow and the reading light.
    float top=max(normal.y*.78+normal.z*.37,0.);
    vec2 desk=localPoint.xz;
    float pools=exp(-24.*pow(abs(abs(desk.x)-.435),2.)-55.*pow(abs(desk.y+.643),2.));
    float edge=exp(-abs(localPoint.y+.562)*29.);
    float local=.14+.20*top+.92*pools*(.24+.86*top)+.6*edge*top;
    outgoingLight+=taskLight*(local*diffuseColor.rgb+.012*top+.09*tube*steel+.045*rail*steel);
    // Two emissive panels on the instrument bus stay lit during a cabin outage.
    // Distance to the rectangular emitters, in helm space even on moving parts.
    vec3 reach=helmPoint-vec3(-.015,-.36,-.675);
    reach.xy=max(abs(reach.xy)-vec2(.18,.066),vec2(0.));
    vec3 aux=helmPoint-vec3(.39,-.37,-.61);
    float dark=(1.-.92*day.x)*(1.-.39*taskLight.x);
    float spill=exp(-dot(reach,reach)*14.)+.28*exp(-dot(aux,aux)*25.);
    outgoingLight*=1.-.46*dark;
    outgoingLight+=vec3(.115,.59,.99)*dark*spill*(.014+.103*steel+.04*fres+.91*diffuseColor.rgb);
    // Contact shadows on the varnish and warm light under the console.
    if(localPoint.y<-.52&&localPoint.y>-.54&&finish.y<.45&&finish.x<.09){
     float cup=1.-smoothstep(.056,.085,distance(desk,vec2(-.614,-.632)));
     float plinth=1.-smoothstep(.0,.028,length(max(abs(desk-vec2(0.,-.665))-vec2(.503,.073),vec2(0.))));
     float base=1.-smoothstep(.0,.036,length(max(abs(desk-vec2(.6,-.626))-vec2(.06,.075),vec2(0.))));
     vec2 d=vec2(max(0.,abs(desk.x)-.44),desk.y+.59);
     outgoingLight+=taskLight*.061*exp(-265.*dot(d,d));
     outgoingLight*=1.-.74*max(cup,max(plinth,base));
    }
    #include <opaque_fragment>`)
 }
 return m
}
export async function hardware(U){
 const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))
 const data=await new Response(stream).arrayBuffer()
 const [{scene},hands]=await Promise.all([new GLTFLoader().parseAsync(data,''),captainHands(U)])
 const lamp={value:new T.Vector3()},parts={},toHelm={value:new T.Matrix4()},coat=surface(U,lamp,toHelm)
 scene.traverse(o=>{
  if(!o.isMesh)return
  parts[o.name]=o
  o.material=coat
 })
 for(const name of ['Panel','Wheel','Radio','Transceiver','ChannelSelect','ReceiverKey','VhfKey0','VhfKey1','VhfKey2','VhfKey3','Keys','Climate','Coaster','Mug','Newspaper','ReadingLamp','Header','Starboard','WatchSeat','Telegraph','Lever','SashL','SashR','Link','Blade','Drive']){
  if(!parts[name])throw Error('Mariner bridge part missing: '+name)
 }
 return {scene,parts,lamp,toHelm,hands}
}

