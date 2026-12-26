"""Still life at sea. Run against the dry-dock blend, never the user's live session."""
from pathlib import Path
import bpy,sys,math
import numpy as np
from math import pi
from mathutils import Vector
d=Path(__file__).resolve().parent
assert bpy.app.background
s=bpy.context.scene
ship=bpy.data.objects['OSWO Mariner']
rig=bpy.data.collections['STUDIO / lighting and cameras']
bpy.data.objects['Dry dock'].hide_render=True
for obj in rig.objects:
    if obj.type=='LIGHT':obj.hide_render=True
s.cycles.max_bounces=7
s.world.name="West wind | evening"
world=s.world.node_tree; env=next(n for n in world.nodes if n.type=='TEX_ENVIRONMENT')
env.image=bpy.data.images.load(str(d/'kloppenheim_06_puresky.hdr'));env.image.pack()
bg=next(n for n in world.nodes if n.type=='BACKGROUND')
bg.inputs[1].default_value=.39
coord=world.nodes.new('ShaderNodeTexCoord');coord.location=(-1160,220)
rot=world.nodes.new('ShaderNodeMapping');rot.location=(-880,210)
rot.inputs[2].default_value[2]=1.9
world.links.new(coord.outputs['Generated'],rot.inputs[0]);world.links.new(rot.outputs[0],env.inputs[0])
def sun(pos,c,p):
    data=bpy.data.lights.new('Break in the clouds','SUN');data.energy=p;data.color=c;data.angle=.084
    so=bpy.data.objects.new(data.name,data);rig.objects.link(so);so.location=pos
    so.rotation_euler=(-Vector(pos)).to_track_quat('-Z','Y').to_euler()
sun((-10,-6,5),(1,.756,.508),2.84)
def cam(label,pos,target,lens):
    data=bpy.data.cameras.new(label);data.lens=lens;data.clip_end=2500
    obj=bpy.data.objects.new(label,data);rig.objects.link(obj);obj.location=pos
    obj.rotation_euler=(Vector(target)-Vector(pos)).to_track_quat('-Z','Y').to_euler()
    return obj
s.camera=cam('E  /  Under way',(-38,-34,9.45),(-8.88,0,4.45),47)
cam('F  /  Stern sea',(26,-31,12),(-3.91,0,3.94),45)
cam('G  /  Day watch',(-36,-41,19.48),(-8.32,0,4.07),52)
cam('H  /  Low swell',(-42,-28,5.81),(-9.45,0,4.98),51)
ship.rotation_euler.x=.029;ship.rotation_euler.y=.014;ship.location.z=-.058
n=616
edge=32+.108*np.cumsum(np.geomspace(1,315,189))
u=np.r_[-edge[::-1],np.linspace(-32,32,n),edge].astype('f')
n=len(u)
x,y=np.meshgrid(u-6,u)
z=x*0
rng=np.random.default_rng(621)
# Deep-water components with directional spread and short crossing chop.
for period,power,count,direction in [(20,.242,8,.39),(9,.159,10,.27),(4.1,.091,11,.81),(1.63,.051,8,-.47),(.76,.029,7,.16),(.38,.012,4,.49)]:
    for i in range(count):
        a=rng.normal(direction,.5)
        t=(x*math.cos(a)+y*math.sin(a))*(2*pi/(period*rng.uniform(.66,1.4)))+rng.uniform(0,2*pi)
        z+=(np.sin(t)-.13*np.cos(2*t))*power*math.sqrt(2/count)
# Bow shoulder, wash against plates, a dissipating broken stern wake.
kx=np.clip(x,-24,10)
beam=np.interp(kx,[-24,-23,-21,-18,-15,-4,5,8.5,9.5,10],[.02,.63,1.71,2.58,2.9,2.98,2.98,2.9,2.59,2.09])
dy=abs(y)-beam
dist=np.hypot(x-kx,np.maximum(0,dy))
sw=np.maximum(0,x+24)
wave=abs(y)-sw*.25-1.27
def fall(a):return np.exp(-np.abs(a))
def g(a):return np.exp(-a*a)
am=g((x+20)/4.9)
z=z*.78+.412*g((dist-.29)/.84)*am+.138*np.cos(wave*3.66)*fall(wave/1.19)*fall((x+13)/12)
z+=.108*np.sin(dy*3.66)*fall(dy/1.86)*g((x+8)/15)
wake=np.maximum(0,x-9.5)
grain=.71+.18*np.sin(y*2.3+x*.73+np.cos(2*y)+z*4)+.115*np.sin(y*5+x*1.72+z*2)
foam=fall(dist/(.67+.66*am))*(.632+.687*am)
foam+=.27*g(wave/1.11)*fall((x+16)/12)
foam+=(x>9.42)*(.56*g(y/(1.92+wake*.091))+.443*g((abs(y)-2.37-wake*.128)/.76))*fall(wake/22)
foam=np.clip(foam*grain,0,1)
z*=.86
mesh=bpy.data.meshes.new('B-650 | directional swell')
ids=np.arange(n*n,dtype='i').reshape(n,n)[:-1,:-1].ravel()
faces=np.stack([ids,ids+1,ids+n+1,ids+n],axis=1).ravel()
verts=np.column_stack((x.ravel(),y.ravel(),z.ravel())).astype('f')
mesh.vertices.add(n*n);mesh.vertices.foreach_set('co',verts.ravel())
mesh.loops.add(len(faces));mesh.loops.foreach_set('vertex_index',faces)
mesh.polygons.add(len(ids));mesh.polygons.foreach_set('loop_start',np.arange(len(ids),dtype='i')*4)
mesh.polygons.foreach_set('use_smooth',np.ones(len(ids),'?'))
mesh.update(calc_edges=True)
for name,arr in [('wake',foam),('swell',np.clip(z*.84+.47,0,1))]:
    att=mesh.attributes.new(name,'FLOAT','POINT');att.data.foreach_set('value',arr.astype('f').ravel())
ocean=bpy.data.objects.new("B-650 | Wind and prop wash",mesh);s.collection.objects.link(ocean)
mat=bpy.data.materials.new('Atlantic | Open water');mat.use_nodes=True;mat.diffuse_color=(.015,.045,.06,1)
mesh.materials.append(mat)
nt=mat.node_tree;nt.nodes.clear()
def node(tp,x,y):
    a=nt.nodes.new('ShaderNode'+tp);a.location=(x,y);return a
def link(dst,v):
    if isinstance(v,(int,float,tuple)):dst.default_value=v
    else:nt.links.new(v,dst)
def mathnode(op,x,y,a,b,clamp=False):
    r=node('Math',x,y);r.operation=op;r.use_clamp=clamp
    link(r.inputs[0],a);link(r.inputs[1],b)
    return r.outputs[0]
def mix(f,c1,c2,x,y):
    r=node('MixRGB',x,y)
    for i,v in enumerate([f,c1,c2]):link(r.inputs[i],v)
    return r.outputs[0]
def attr(name,x,y):
    a=node('Attribute',x,y);a.attribute_name=name;return a.outputs['Fac']
p=node('TexCoord',-1450,150).outputs['Object']
def fractal(sc,y,detail):
    t=node('TexNoise',-980,y);link(t.inputs[0],p);t.inputs['Scale'].default_value=sc;t.inputs['Detail'].default_value=detail;t.inputs['Roughness'].default_value=.623
    return t.outputs[0]
breakup=fractal(1.841,320,6)
ripples=fractal(6.9,-417,4)
spindrift=fractal(17,-750,4)
wake=attr('wake',-1230,718)
swell=attr('swell',-1219,42)
froth=mix(.38,breakup,spindrift,-842,680)
noise=mathnode('MULTIPLY_ADD',-590,675,froth,5.5)
noise.node.inputs[2].default_value=-3.18
surf=mathnode('ADD',-353,621,noise,wake)
surf=mathnode('MULTIPLY',-132,627,surf,1.88,True)
foam_mask=mathnode('MULTIPLY',104,645,surf,mathnode('MULTIPLY',-330,881,wake,2.2,True))
tint=mix(swell,(.002,.009,.015,1),(.007,.046,.051,1),-618,146)
tint=mix(wake,tint,(.052,.22,.238,1),-310,146)
co=mix(foam_mask,tint,(.512,.647,.661,1),252,207)
bs=node('BsdfPrincipled',721,190)
link(bs.inputs['Base Color'],co);bs.inputs['IOR'].default_value=1.34
depth=node('CameraData',-578,-855).outputs['View Distance']
far=mathnode('MULTIPLY',-321,-848,depth,.003,True)
micro=mix(far,(.125,.125,.125,1),(.546,.546,.546,1),-115,-825)
link(bs.inputs['Roughness'],mix(foam_mask,micro,(.68,.68,.68,1),381,498))
bump=node('Bump',165,-285);link(bump.inputs['Height'],ripples)
bump.inputs['Distance'].default_value=.053;bump.inputs['Strength'].default_value=.51
b2=node('Bump',420,-165);link(b2.inputs['Height'],breakup);link(b2.inputs['Normal'],bump.outputs[0])
b2.inputs['Distance'].default_value=.082;b2.inputs['Strength'].default_value=.58
link(bs.inputs['Normal'],b2.outputs[0])
# Visibility falls off across the sea surface. Keep the silhouette free from the mist layer.
mist=mathnode('SUBTRACT',-287,-1125,depth,54.)
mist=mathnode('MULTIPLY',-66,-1125,mist,.00092,True)
mist=mathnode('MULTIPLY',152,-1125,mist,.56)
fog=node('Emission',768,-466)
fog.inputs['Color'].default_value=(.266,.304,.351,1)
blend=node('MixShader',1064,97)
for i,src in enumerate([mist,bs.outputs[0],fog.outputs[0]]):link(blend.inputs[i],src)
out=node('OutputMaterial',1327,207);link(out.inputs[0],blend.outputs[0])
spray_m=bpy.data.materials.new('Suspended spray');spray_m.diffuse_color=(.41,.586,.625,1)
pts=[];tri=[]
for sign in [-1,1]:
    for j in range(3350):
        xx=float(rng.normal(-20.571,1.64))
        if not -24.56<xx<-15.5:continue
        ww=np.interp(xx,[-24,-23,-21,-18,-15],[0,.736,1.765,2.585,2.885])
        height=rng.exponential(.129)
        yy=sign*(ww+abs(rng.normal(.256,.192))+height*.76)
        zz=z[np.searchsorted(u,yy),np.searchsorted(u,xx+6)]+height-.014
        if height>.68:continue
        R=rng.uniform(.003,.017)*(1-.7*height)
        i=len(pts)
        pts.extend([(xx-R,yy,zz),(xx+R,yy,zz),(xx,yy+R,zz-R),(xx+R,yy,zz+R*1.762)])
        tri.extend([(i,i+2,i+1),(i,i+1,i+3),(i+1,i+2,i+3),(i+2,i,i+3)])
spr=bpy.data.meshes.new('Spray');spr.from_pydata(pts,[],tri);spr.materials.append(spray_m)
spr_obj=bpy.data.objects.new('Bow spray',spr);s.collection.objects.link(spr_obj)
s.render.filepath='//B-650.png';s.render.resolution_x=2304;s.render.resolution_y=1440
s.cycles.samples=36
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(d/'B-650.blend'),compress=True)
