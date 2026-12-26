"""OSWO MARINER / North Sea coaster. Run in a dedicated Blender background process."""
import os, sys, math, random, bpy, bmesh
from pathlib import Path
from math import sin, cos, pi, tau, sqrt, atan2
from mathutils import Vector as V, Matrix
import numpy as np
DIR=Path(__file__).resolve().parent
game='--game' in sys.argv
os.chdir(DIR)
assert bpy.app.background, "Use a separate Blender background session."
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.name="OSWO MARINER | B-650"
sc.unit_settings.system='METRIC'
rng=random.Random(650)
np_rng=np.random.default_rng(734)
mats={}
def rgb(h):
    return tuple((int(h[k:k+2],16)/255)**2.2 for k in (0,2,4))
def material(name,c,metal=0,rough=.48,emit=0):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    b=m.node_tree.nodes.get('Principled BSDF')
    co=(*rgb(c),1)
    b.inputs['Base Color'].default_value=co
    b.inputs['Roughness'].default_value=rough
    b.inputs['Metallic'].default_value=metal
    m.diffuse_color=co
    m.metallic=metal
    m.roughness=rough
    if emit:
        b.inputs['Emission Color'].default_value=co
        b.inputs['Emission Strength'].default_value=emit
    mats[name]=m
    return name
navy=material('01 | North Atlantic blue','213644',.33,.46)
red=material('02 | Anti-fouling','8c3528',.18,.57)
cream=material('03 | Porcelain enamel','e4e0ca',.18,.39)
deck=material('04 | Non-skid steel','5b6967',.35,.6)
blue=material('05 | Baltic teal','224953',.37,.42)
black=material('06 | Graphite','19232b',.42,.42)
steel=material('07 | Zinc','9ba9aa',.72,.35)
bright=material('08 | Cut steel','d4dede',.87,.24)
rubber=material('09 | Rubber','181d21',.01,.72)
rust=material('10 | Oxide','824029',.44,.58)
orange=material('11 | International orange','ea541d',.21,.38)
gold=material('12 | Signal ochre','e7a42f',.24,.45)
rope=material('13 | Manila','aa8557',.02,.77)
glass=material('14 | Pilothouse glazing','284956',.5,.128)
pane=material('24 | Bridge glazing','afcbd4',.12,.085)
bs=mats[pane].node_tree.nodes.get('Principled BSDF')
bs.inputs['Transmission Weight'].default_value=.92
bs.inputs['IOR'].default_value=1.46
coal=material('15 | Shadow','090f14',0,.73)
lamp=material('16 | Work lamps','ffdd9a',0,.16,5)
port=material('17 | Port','ff1710',0,.24,4)
star=material('18 | Starboard','17ff86',0,.24,4)
brass=material('19 | Manganese bronze','b18647',.8,.32)
white=material('20 | Vinyl','f5eed6',.08,.45)
grey=material('21 | Hatch zinc','77878b',.48,.47)
cyan=material('22 | Radar','4affcb',.2,.2,1.3)
canvas=material('23 | Canvas','374c45',.02,.81)

def noise(x,y,u,v):
    a=np_rng.random((v,u),dtype=np.float32)
    x=x*u; y=y*v
    i=np.floor(x).astype('i'); j=np.floor(y).astype('i')
    x=x-i; y=y-j
    x=x*x*(3-2*x);y=y*y*(3-2*y)
    return (a[j%v,i%u]*(1-x)+a[j%v,(i+1)%u]*x)*(1-y)+(a[(j+1)%v,i%u]*(1-x)+a[(j+1)%v,(i+1)%u]*x)*y
def paint(mat,iw=512,ih=512,shell=False):
    u=np.arange(iw,dtype='f')[None,:]/iw
    v=np.arange(ih,dtype='f')[:,None]/ih
    x=u*36-25; z=v*8-3.5
    grit=np_rng.random((ih,iw),dtype='f')
    cols=8 if shell else 1
    stain=noise(u,v,68*cols,4)
    grain=noise(u,v,11*cols,9)*.45+noise(u,v,57*cols,51)*.3+grit*.25
    blot=noise(u,v,5*cols,6)
    if shell:
        under=np.array(rgb('843126'))
        belt=np.array(rgb('19232b'))
        co=np.where((z<-.24+(grain-.5)*.065)[...,None],under,np.array(rgb('233d50')))
        co=np.where(((z>-.32)&(z<.06+(grain-.5)*.04))[...,None],belt,co)
        co=np.where((z>1.84)[...,None],np.array(rgb('192c3a')),co)
        co=np.where(((z>1.70)&(z<1.765))[...,None],np.array(rgb('d2ccac')),co)
        edges=np.minimum(abs((x+z*.013+.02)%3.15-.018),abs((z+3.4)%1.24-.008))
        weld=np.exp(-(edges/.013)**2)
        dirt=(.26*stain+.74*grain)
        rustmask=np.clip((dirt-.72)*4,0,.6)
        for loc in [-20.4,-18.6,-16.5,-14.9,-11.5,-8.5,-5.5,-2.5,.28,2.5,5.5,8.25,9.35]:
            d=abs(x-loc)
            rustmask+=np.exp(-d*(3.5+grain*6))*np.clip((z+.16+sin(loc*2)*.72)/2.44,0,1)*np.clip((stain+grain-.74)*1.5,0,1)*(.46+.26*cos(loc*5))
        rustmask+=np.exp(-abs(z+.15+grain*.18)*6)*dirt*.4
        rustmask+=weld*.13
        fac=.69+stain*.38+grain*.34+(grit-.5)*.22+weld*.3
        fac*=1-.38*np.exp(-abs(z-2.03)*5)
        fac*=1-.2*np.exp(-abs(z+.03)*3)
    else:
        co=np.array(mats[mat].diffuse_color[:3])
        rustmask=np.clip((grain*.8+stain*.12+blot*.08-.722)*6,0,.64)
        fac=.72+grain*.29+stain*.15+blot*.14
    col=co*fac[...,None]
    a=np.clip(rustmask,0,.93)[...,None]
    col=col*(1-a)+np.array(rgb('883f1f'))*a
    rgba=np.ones((ih,iw,4),'f');rgba[:,:,:3]=np.clip(col,0,1)**(1/2.2)
    im=bpy.data.images.new('OSWO_'+mat[:2],width=iw,height=ih,alpha=False)
    im.pixels.foreach_set(rgba.ravel())
    im.update()
    im.file_format='PNG'
    im.pack()
    nt=mats[mat].node_tree; b=nt.nodes.get('Principled BSDF')
    tex=nt.nodes.new('ShaderNodeTexImage');tex.image=im;tex.location=(-680,230)
    nt.links.new(tex.outputs[0],b.inputs['Base Color'])
    bump=nt.nodes.new('ShaderNodeBump');bump.location=(-260,-100)
    bump.inputs['Strength'].default_value=.28
    bump.inputs['Distance'].default_value=.016
    nt.links.new(tex.outputs[0],bump.inputs['Height'])
    nt.links.new(bump.outputs[0],b.inputs['Normal'])
paint(navy,3072,768,True)
for m in (cream,deck,blue,orange,grey,gold): paint(m)

root=bpy.data.collections.new("MARINER / 34 m")
sc.collection.children.link(root)
parts={}; buckets={}
def group(name,org=(0,0,0),parent=None):
    global key
    key=name
    if name in parts:return
    f=bpy.data.collections.new(name)
    root.children.link(f)
    e=bpy.data.objects.new(name,None);f.objects.link(e);e.location=org;e.empty_display_size=.16
    if parent:
        e.parent=parts[parent][0]
        e.location=V(org)-parts[parent][1]
    parts[name]=(e,V(org),f)
def add(v,f,m,b=0,smooth=False):
    vs,fs,mi,sm,pal=buckets.setdefault((key,b),([],[],[],[],[]))
    n=len(vs)
    vs.extend(v)
    fs.extend(tuple(n+i for i in face) for face in f)
    if m not in pal:pal.append(m)
    mi.extend([pal.index(m)]*len(f))
    sm.extend([smooth]*len(f) if type(smooth)==bool else smooth)
def loft(rs,m,b=0,closed=True,smooth=False):
    k=len(rs[0]); n=len(rs)
    faces=[(i*k+j,i*k+(j+1)%k,(i+1)*k+(j+1)%k,(i+1)*k+j) for i in range(n-1) for j in range(k)]
    sm=[smooth]*len(faces)
    if closed:
        faces.extend([tuple(reversed(range(k))),tuple(range(k*(n-1),k*n))]);sm.extend([False,False])
    add([p for r in rs for p in r],faces,m,b,sm)
def box(p,d,m,b=0,rot=None):
    x,y,z=[q/2 for q in d];p=V(p)
    R=Matrix.Identity(3) if rot is None else rot
    loft([[p+R@V((i*x,j*y,h)) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]] for h in [-z,z]],m,b)
def beam(a,c,w,h,m,b=0):
    a=V(a);c=V(c);v=c-a
    box((a+c)/2,(w,h,v.length),m,b,v.to_track_quat('Z','Y').to_matrix())
def basis(n):
    n=V(n).normalized(); t=V((0,0,1)) if abs(n.z)<.95 else V((1,0,0))
    a=n.cross(t).normalized()
    return a,n.cross(a)
def tube(p,q,r,m,n=10,r2=None,b=0):
    p=V(p);q=V(q)
    if (p-q).length<.0001:return
    a,c=basis(q-p)
    ds=[a*cos(i*tau/n)+c*sin(i*tau/n) for i in range(n)]
    loft([[o+v*rad for v in ds] for o,rad in [(p,r),(q,r if r2 is None else r2)]],m,b,True,True)
def cylinder(p,r,h,m,n=16,axis=(0,0,1),b=0):
    u=V(axis).normalized()*h/2
    tube(V(p)-u,V(p)+u,r,m,n,b=b)
def line(pts,r,m,n=8):
    pts=list(map(V,pts))
    for p,q in zip(pts,pts[1:]):tube(p,q,r,m,n)
def ring(p,r,t,m,ax=(0,0,1),n=32,k=8,sy=1,squish=1):
    p=V(p);ax=V(ax).normalized();a,c=basis(ax)
    verts=[]
    for i in range(n):
        radial=a*cos(tau*i/n)+c*sin(tau*i/n)*sy
        for j in range(k):
            verts.append(p+radial*(r+t*cos(tau*j/k))+ax*t*sin(tau*j/k)*squish)
    add(verts,[(i*k+j,i*k+(j+1)%k,((i+1)%n)*k+(j+1)%k,((i+1)%n)*k+j) for i in range(n) for j in range(k)],m,0,True)
def sphere(p,r,m,n=16,k=10):
    p=V(p);dx,dy,dz=r
    loft([[p+V((dx*cos(tau*i/n)*cos(j),dy*sin(tau*i/n)*cos(j),dz*sin(j))) for i in range(n)] for j in np.linspace(-1.56,1.56,k)],m,0,True,True)
def sag(p,q,depth,r,m=black,k=14):
    p=V(p);q=V(q)
    line([p.lerp(q,i/k)-V((0,0,4*depth*i*(k-i)/k**2)) for i in range(k+1)],r,m,6)
def finish():
    for (name,b),(vs,fs,mi,sm,pal) in buckets.items():
        e,origin,f=parts[name]
        me=bpy.data.meshes.new(name)
        me.from_pydata(vs,[],fs)
        for m in pal:me.materials.append(mats[m])
        me.polygons.foreach_set('material_index',np.array(mi,'i'))
        me.polygons.foreach_set('use_smooth',np.array(sm,'?'))
        me.update()
        bm=bmesh.new();bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
        bm.to_mesh(me);bm.free();me.update()
        if any(t in pal for t in (navy,cream,deck,blue,grey,orange,gold)):
            uv=me.uv_layers.new(name='Coatings')
            for face in me.polygons:
                mat=pal[face.material_index];nx,ny,nz=map(abs,face.normal)
                if mat not in (navy,cream,deck,blue,grey,orange,gold):continue
                for j in face.loop_indices:
                    x,y,z=me.vertices[me.loops[j].vertex_index].co
                    if mat==navy:
                        u,v=((x+25)/36,(z+3.5)/8) if nx<.94 else ((y+29)/36,(z+3.5)/8)
                    elif nz>=nx and nz>=ny:u,v=x/3.9,y/3.9
                    else:u,v=(x if ny>nx else y)/3.3,z/3.3
                    uv.data[j].uv=(u,v)
        me.transform(Matrix.Translation(-origin))
        ob=bpy.data.objects.new(name+(' • edges' if b else ' • fittings'),me)
        f.objects.link(ob);ob.parent=e
        if b:
            mod=ob.modifiers.new('Edge highlights','BEVEL');mod.width=b;mod.segments=2;mod.limit_method='ANGLE';mod.angle_limit=.65;mod.harden_normals=True
            mod.use_clamp_overlap=True
            normal=ob.modifiers.new('Panel normals','WEIGHTED_NORMAL');normal.keep_sharp=True
fonts={}
def lettering(s,p,n,h,m=white,font='bahnschrift',width=1,up=(0,0,1)):
    if font not in fonts:fonts[font]=bpy.data.fonts.load('C:/Windows/Fonts/'+font+'.ttf')
    cu=bpy.data.curves.new('Marking','FONT');cu.body=s;cu.font=fonts[font];cu.size=h;cu.space_character=1.09;cu.align_x='CENTER';cu.align_y='CENTER';cu.extrude=.002;cu.resolution_u=4;cu.materials.append(mats[m])
    o=bpy.data.objects.new(s,cu);e,orig,f=parts[key];f.objects.link(o);o.parent=e;o.location=V(p)-orig
    n=V(n).normalized();x=V(up).cross(n).normalized()
    o.rotation_euler=Matrix([x,n.cross(x),n]).transposed().to_euler();o.scale.x=width
    bpy.context.view_layer.update()
    me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    tf=o.matrix_basis.copy(); me.transform(tf);bpy.data.objects.remove(o,do_unlink=True)
    label=bpy.data.objects.new('Stencil / '+s,me);f.objects.link(label);label.parent=e
Y=(0,1,0);X=(1,0,0);Z=(0,0,1)
def run(n):
    exec(compile((DIR/n).read_text(encoding='utf-8'),n,'exec'),globals())
run('shell.py')
run('deck.py')
run('bridge.py')
run('derrick.py')
run('outfit.py')
finish()
ship=bpy.data.objects.new('OSWO Mariner',None)
root.objects.link(ship);ship.empty_display_size=.29
for e,origin,coll in parts.values():
    if not e.parent:e.parent=ship
if game:
    # The game drives the lights, chain, reeving, stays and wipers in real time.
    run('web.py')
else:
    run('studio.py')
