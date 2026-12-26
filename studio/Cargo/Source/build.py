"""Rebuild the ten OSWO salvage meshes in an isolated Blender background scene."""
import bpy, gzip, random, sys
from pathlib import Path
from mathutils import Vector as V, Matrix
from math import sin, cos, pi, tau, sqrt, exp
from functools import lru_cache

assert bpy.app.background
src=Path(__file__).resolve().parent
dest=src.parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
scene.name='B-650 | Freight register'
scene.unit_settings.system='METRIC'
X,Y,Z=V((1,0,0)),V((0,1,0)),V((0,0,1))
sides=(-1,1)
black='1e2426'; coal='363c3e'; zinc='a8b1ae'; iron='586463'; amber='e5a233'
bone='e9e3ce'; rust='84422b'; rubber='191c1b'; brass='c99b56'
rng=random.Random(650)
atlas=bpy.data.images.load(str(src/'Surface.jpg'))
atlas.pack()
mat=bpy.data.materials.new('OSWO | Worn surfaces & data plates')
mat.use_nodes=True
nodes=mat.node_tree.nodes
links=mat.node_tree.links
base=nodes.get('Principled BSDF')
base.inputs['Metallic'].default_value=.22
base.inputs['Roughness'].default_value=.53
texture=nodes.new('ShaderNodeTexImage');texture.image=atlas;texture.location=(-670,440)
col=nodes.new('ShaderNodeVertexColor');col.layer_name='Paint';col.location=(-650,40)
multiply=nodes.new('ShaderNodeMixRGB');multiply.blend_type='MULTIPLY';multiply.inputs[0].default_value=1
multiply.location=(-260,250)
links.new(texture.outputs[0],multiply.inputs[1]);links.new(col.outputs[0],multiply.inputs[2])
links.new(multiply.outputs[0],base.inputs['Base Color'])
collections={}
for key in ['01   Containers','02   Drums','03   Cases']:
    collection=bpy.data.collections.new(key)
    collections[key[:2]]=collection;scene.collection.children.link(collection)

@lru_cache(None)
def rgb(hexcode):
    return tuple((int(hexcode[i:i+2],16)/255.)**2.2 for i in (0,2,4))
def tint(c,s):
    return tuple(min(1,v*s) for v in (rgb(c) if isinstance(c,str) else c))
def coord(x,y):return x/2048,1-y/1536
# Four ID plates, three drum labels and three crate labels. UV bounds
# stay a few pixels inside the tile to limit bleed from adjacent mip levels.
def tile(index):
    if index<4:return 1028,128*index+4,504,120
    j=index-4
    return 1540+256*(j%2),160*(j//2)+4,248,152
def uvrect(rect,u,v):
    x,y,w,h=rect
    return coord(x+u*w,y+(1-v)*h)
def swatch(wood=False,area=1):
    if wood:
        return (rng.uniform(6,160),rng.uniform(5,369),rng.uniform(680,855),rng.uniform(62,130))
    w,h=1910*area,932*area
    return (rng.uniform(14,2023-w),rng.uniform(526,1512-h),w,h)

models=[]
class Part:
    def __init__(self,key,category):
        global part
        self.key=key;self.category=category
        self.v=[];self.faces=[];self.uv=[];self.ink=[];self.paint=[];self.smooth=[]
        self.lookup={}
        part=self
    def vertex(self,point):
        k=tuple(point)
        if k not in self.lookup:
            self.lookup[k]=len(self.v);self.v.append(k)
        return self.lookup[k]
    def finish(self):
        me=bpy.data.meshes.new(self.key)
        me.from_pydata(self.v,[],self.faces)
        me.update()
        for key,values in [('Surface',self.uv),('Stencil',self.ink)]:
            layer=me.uv_layers.new(name=key,do_init=False)
            layer.data.foreach_set('uv',values)
        me.uv_layers.active_index=0
        me.uv_layers[0].active_render=True
        colors=me.color_attributes.new(name='Paint',type='BYTE_COLOR',domain='CORNER')
        colors.data.foreach_set('color',self.paint)
        me.polygons.foreach_set('use_smooth',self.smooth)
        me.materials.append(mat)
        obj=bpy.data.objects.new(self.key,me)
        collections[self.category].objects.link(obj);models.append(obj)
        me.calc_loop_triangles()
        print('Load:',self.key,len(me.loop_triangles),'triangles')
        return obj

def face(points,c,n,uv=None,ink=None,shade=None,smooth=False):
    idx=[part.vertex(p) for p in points]
    N=len(idx)
    if uv is None:
        rect=swatch(area=.13)
        uv=[uvrect(rect,.5+.5*cos(i*tau/N),.5+.5*sin(i*tau/N)) for i in range(N)]
    order=list(range(N))
    if (V(points[1])-V(points[0])).cross(V(points[2])-V(points[0])).dot(n)<0:order.reverse()
    part.faces.append(tuple(idx[i] for i in order))
    part.smooth.append(smooth)
    color=tint(c,1)
    for i in order:
        part.uv.extend(uv[i])
        part.ink.extend(ink[i] if ink else (0,0))
        part.paint.extend(tint(color,shade[i]) if shade else color)
        part.paint.append(1.)

def label(p,u,v,id,c='ffffff'):
    # u and v are full vectors along the reading direction and the vertical.
    p=V(p);u=V(u);v=V(v)
    corners=[(0,0),(1,0),(1,1),(0,1)]
    face([p+(a-.5)*u+(b-.5)*v for a,b in corners],c,u.cross(v),
         [uvrect(tile(id),a,b) for a,b in corners])

def box(p,size,c,b=0,R=None,wood=False):
    p=V(p)
    ax=[X,Y,Z] if R is None else [R@i for i in (X,Y,Z)]
    dims=V(size)*.5
    b=min(b,.8*min(dims))
    m=[dims[i]-b for i in range(3)]
    for i in range(3):
        j,k=(i+1)%3,(i+2)%3
        if m[k]>m[j]:j,k=k,j
        rect=swatch(wood,min(.92,.12+max(dims[j],dims[k])*.37))
        for s in sides:
            pts=[p+ax[i]*(s*dims[i])+ax[j]*(a*m[j])+ax[k]*(b_*m[k]) for a,b_ in [(-1,-1),(1,-1),(1,1),(-1,1)]]
            face(pts,c,ax[i]*s,[uvrect(rect,u,v) for u,v in [(0,0),(1,0),(1,1),(0,1)]])
    if not b:return
    for i in range(3):
        j,k=(i+1)%3,(i+2)%3
        for a in sides:
            for d in sides:
                mid=p+ax[j]*(a*m[j])+ax[k]*(d*m[k])
                pts=[mid+ax[i]*(s*m[i])+e*b for s,e in [(-1,ax[j]*a),(1,ax[j]*a),(1,ax[k]*d),(-1,ax[k]*d)]]
                face(pts,tint(c,rng.uniform(1.03,1.46)),ax[j]*a+ax[k]*d)
    for a in sides:
        for d in sides:
            for e in sides:
                axes=[ax[0]*a,ax[1]*d,ax[2]*e]
                mid=p+sum((v*s for v,s in zip(axes,m)),V())
                face([mid+b*v for v in axes],tint(c,1.35),sum(axes,V()))

def beam(a,b,w,h,c,bevel=0,wood=False):
    delta=V(b)-V(a)
    rot=delta.to_track_quat('X','Z').to_matrix()
    box((V(a)+V(b))*.5,(delta.length,w,h),c,bevel,rot,wood)

def axes(n):
    n=V(n).normalized()
    u=n.cross(Z if abs(n.z)<.94 else Y).normalized()
    return u,n.cross(u)
def cylinder(center,r,length,c,n=Z,N=12,cap=True):
    p=V(center);u,v=axes(n);rect=swatch(area=.17)
    ring=[u*cos(i*tau/N)+v*sin(i*tau/N) for i in range(N)]
    lo=[p+t*r-n*length*.5 for t in ring]
    hi=[p+t*r+n*length*.5 for t in ring]
    if cap:face(lo,c,-n);face(hi,c,n)
    for i in range(N):
        j=(i+1)%N
        face([lo[i],lo[j],hi[j],hi[i]],c,ring[i]+ring[j],
            [uvrect(rect,a/N,b) for a,b in [(i,0),(i+1,0),(i+1,1),(i,1)]],smooth=N>=12)
def pipe(a,b,r,c,N=8):
    d=V(b)-V(a)
    cylinder((V(b)+V(a))*.5,r,d.length,c,d.normalized(),N)
def rim(p,r,t,c,n=X,N=32,M=6):
    u,v=axes(n)
    def point(i,j):
        e=u*cos(i*tau/N)+v*sin(i*tau/N)
        return V(p)+e*(r+t*cos(j*tau/M))+n*(t*sin(j*tau/M))
    rows=[[point(i,j) for j in range(M)] for i in range(N)]
    for i in range(N):
        for j in range(M):
            a,d=rows[i],rows[(i+1)%N];k=(j+1)%M
            normal=(u*cos((i+.5)*tau/N)+v*sin((i+.5)*tau/N))*cos((j+.5)*tau/M)+n*sin((j+.5)*tau/M)
            face([a[j],d[j],d[k],a[k]],c,normal,smooth=True)

def run(name):
    exec(compile((src/name).read_text(encoding='utf8'),name,'exec'),globals())
run('containers.py')
run('small.py')
assert len(models)==10
for o in models:o.select_set(True)
bpy.context.view_layer.objects.active=models[0]
asset=dest/'OSWO-Cargo.glb'
bpy.ops.export_scene.gltf(filepath=str(asset),export_format='GLB',
     use_selection=True,export_texcoords=True,export_vertex_color='ACTIVE',export_yup=True,
     export_materials='EXPORT',export_animations=False,export_cameras=False,export_lights=False)
(dest.parents[1]/'assets/models/cargo.glb.gz').write_bytes(gzip.compress(asset.read_bytes(),compresslevel=7,mtime=0))
run('layout.py')
