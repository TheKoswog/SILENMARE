"""Run in background on Atlantic.blend. Bake air, whitewater and celestial detail."""
import bpy, math, numpy as np
from pathlib import Path
from mathutils import noise
from math import sin,cos,pi
assert bpy.app.background
path=Path(__file__).resolve().parent
sc=bpy.context.scene
bpy.context.preferences.filepaths.save_version=0
rng=np.random.default_rng(597)
# Evaluate the compression of an actual choppy ocean. Preserve spatial tiling
# and use a percentile curve rather than isolated overexposed singularities.
o=bpy.data.objects['03  |  Wind chop']
mod=o.modifiers[0]
mod.choppiness=1.7
mod.use_foam=False
mod.viewport_resolution=16
mod.wave_scale*=2.95
dg=bpy.context.evaluated_depsgraph_get()
mesh=o.evaluated_get(dg).data
v=np.empty((len(mesh.vertices),3),'f')
mesh.vertices.foreach_get('co',v.ravel())
n=math.isqrt(len(v))-1
assert n==256
xy=v.reshape(n+1,n+1,3)[:-1,:-1,:2]
uv=np.mgrid[:n,:n][::-1].transpose(1,2,0)
# Displacements are periodic; the base grid itself is not.
rest=v.reshape(n+1,n+1,3)
axes=np.stack((rest[0,-1,:2]-rest[0,0,:2],rest[-1,0,:2]-rest[0,0,:2]))
disp=xy-uv@axes/n
grad=[(np.roll(disp,-1,k)-np.roll(disp,1,k))*.5*n/30+axes[1-k]/30 for k in (1,0)]
compression=1-np.linalg.det(np.stack(grad,axis=2))*np.sign(np.linalg.det(axes))
def normalize(a):
    a,b=(a-np.mean(a)),np.std(a)
    assert b>1e-7
    return np.clip(.5+.189*a/b,0,1)
roll=normalize(compression)
assert compression.std()>1e-6
print('Ocean compression',round(float(compression.std()),4),round(float(roll.std()),4))
# Periodic 3D Blender Perlin fields with smooth endpoint correction.
def cloud(L):
    N=64
    coords=np.arange(N+1)*L/N
    block=np.fromiter((noise.noise((x+8.35,y+3.98,z+7.2),noise_basis='PERLIN_NEW')
        for z in coords for y in coords for x in coords),float).reshape((N+1,)*3)
    for dim in range(3):
        a=np.swapaxes(block,dim,0)
        diff=a[-1]-a[0]
        u=np.linspace(0,1,N+1)[:,None,None]
        a-=diff*u*u*(3-2*u)
        a-=np.mean(a,axis=0)*.67
    return normalize(block[:-1,:-1,:-1])
flow=cloud(5.5)
turb=cloud(13.)
air=np.stack((flow,turb),axis=-1)
# Lunar basins and impact rings in orthographic disc space.
y,x=(np.mgrid[:n,:n]+.5)/128-1
mu=np.sqrt(np.maximum(0,1-x*x-y*y))
rough=normalize(np.array([noise.fractal((float(a*6),float(b*6),float(c*6)),.78,2.12,6)
       for a,b,c in zip(x.ravel(),y.ravel(),mu.ravel())]).reshape(n,n))
moon=.738+.26*(rough-.5)
h=(rough-.5)*.08
for cx,cy,w,d in [(-.47,.19,.36,.34),(-.59,-.14,.24,.24),(-.22,.45,.28,.20),
                  (.29,.32,.239,.205),(.49,.12,.237,.146),(.40,-.11,.154,.151),
                  (.73,.304,.094,.121),(-.26,-.26,.164,.123),(-.016,.118,.12,.109)]:
    mask=np.clip((1.-((x-cx)/w)**2-((y-cy)/d)**2+.91*(rough-.51))*2.6,0,1)
    moon-=mask*.214;h-=mask*.06
for i in range(347):
    cx,cy=rng.uniform(-1,1,2)
    size=.009+rng.random()**5*.056
    if i==0:cx,cy,size=-.135,-.612,.072
    r=np.hypot(x-cx,y-cy)/size
    rim=np.exp(-((r-1)*4.4)**2)
    hole=np.exp(-r*r*2.7)
    moon+=rim*.162-.094*hole
    h+=size*(.35*rim-hole)
    if i<10:
        a=np.arctan2(y-cy,x-cx)
        moon+=np.maximum(0,np.cos(11*a+3*np.sin(7*a)))**22*np.exp(-r*.32)*.192
solar=.47+.47*mu+.055*rough+.056*rng.random((n,n))
# Build four different ice crystal meshes and project the same branches into a small atlas.
flakes=np.zeros_like(moon)
for i in range(4):
    r=np.array([x*2+1-(i%2)*2,y*2+1-(i//2)*2])
    vertices=[];indices=[]
    def branch(a,b,w):
        d=b-a
        t=np.clip(((r[0]-a[0])*d[0]+(r[1]-a[1])*d[1])/(d@d),0,1)
        length=np.hypot(r[0]-a[0]-t*d[0],r[1]-a[1]-t*d[1])
        np.maximum(flakes,np.clip(.5+(w-length)*39,0,1),out=flakes)
        perp=np.array([-d[1],d[0]])*w/np.linalg.norm(d)
        p=len(vertices)
        vertices.extend([(float(v[0]),float(v[1]),0) for v in [a-perp,b-perp,b+perp,a+perp]])
        indices.append([p,p+1,p+2,p+3])
    for j in range(6):
        a=j*pi/3
        axis=np.array([cos(a),sin(a)])
        branch(np.zeros(2),axis*.883,.046+i*.011)
        for s in (-1,1):
            for k in range(i+1):
                branch(axis*(.57-k*.13),axis*(.57-k*.13)+(.21+k*.02)*np.array([cos(a+s*.925),sin(a+s*.925)]),.038)
    me=bpy.data.meshes.new('Ice dendrite')
    me.from_pydata(vertices,[],indices)
    crystal=bpy.data.objects.new('Dendrite %d'%(i+1),me)
    sc.collection.objects.link(crystal)
    crystal.location=(324+i*3,19,1)
    crystal.rotation_euler.x=pi*.5
# Store an inspectable relief and photosphere alongside the driving wave patch.
for j,(label,albedo) in enumerate([('Moon • relief',moon),('Sun • limb',solar)]):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=144, ring_count=72,radius=4,location=(323+j*11,25,3))
    ball=bpy.context.object;ball.name=label
    mesh=ball.data
    attr=mesh.color_attributes.new(name='Disc',type='BYTE_COLOR',domain='POINT')
    for vert,p in zip(mesh.vertices,attr.data):
        a,b=int((vert.co.x/4+1)*127.5),int((vert.co.z/4+1)*127.5)
        if not j:vert.co*=1+.24*h[b,a]
        k=np.clip(albedo[b,a],0,1);p.color=(k,k*(.77 if j else 1),k*(.38 if j else 1),1)
    bpy.ops.object.shade_smooth()
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active;view.shading.color_type='VERTEX'
            view.region_3d.view_location=(329,19,1);view.region_3d.view_distance=29
plate=np.stack((np.clip(moon,0,1),solar,flakes,roll),axis=-1)
with open(path.parents[1]/'assets/data/ocean/Winter.bin','wb') as f:
    for a in (plate,air):f.write(np.round(np.clip(a,0,1)*255).astype('u1').tobytes())
bpy.ops.wm.save_as_mainfile(filepath=str(path/'Winter.blend'),compress=True)
