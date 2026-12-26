"""Sample travelling deep-water bands from Blender's evaluated Ocean modifiers.
Run with blender -b --factory-startup --python-exit-code 1 -P studio/Ocean/build.py
"""
import bpy, math, numpy as np
from pathlib import Path
from math import pi

assert bpy.app.background
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
folder=Path(__file__).resolve().parent
sc=bpy.context.scene
sc.unit_settings.system='METRIC'
sc.frame_start=1
sc.frame_end=576
sc.render.fps=24
# Tile width, wind velocity, JONSWAP fetch, alignment, heading and seed.
parameters=[
    ('01  |  Swell',384,15.7,460,1.85,1.94,1163),
    ('02  |  Cross sea',96,10,191,1.37,2.48,7881),
    ('03  |  Wind chop',30,6,58,1.0,2.13,3731),
    ('04  |  Short ripples',6,3.25,14,.85,2.07,7321)
]
def sample(b):
    obj=bpy.data.objects.new(b[0],bpy.data.meshes.new(b[0]))
    sc.collection.objects.link(obj)
    o=obj.modifiers.new('Offshore','OCEAN')
    name,L,speed,fetch,alignment,heading,seed=b
    o.geometry_mode='GENERATE'
    o.spectrum='JONSWAP'
    o.fetch_jonswap=fetch
    o.sharpen_peak_jonswap=.38
    o.resolution=o.viewport_resolution=12
    o.spatial_size=L
    o.wind_velocity=speed
    o.wave_alignment=alignment
    o.damping=.95
    o.wave_direction=heading
    o.random_seed=seed
    o.wave_scale_min=.0001*L
    o.wave_scale=1
    o.depth=400
    o.choppiness=0
    # The final row and column repeat the start of the surface.
    def field(t):
        o.time=t
        evaluated=obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
        pts=evaluated.data.vertices
        N=math.isqrt(len(pts))
        assert N*N==len(pts) and N>=129
        co=np.empty((N,N,3),dtype=np.float32)
        pts.foreach_get('co',co.ravel())
        h=co[:-1,:-1,2]
        assert np.isfinite(h).all() and h.std()>1e-9
        return np.fft.ifft2(h)
    # The two samples are independent of choppiness. The inverse of the
    # oscillator's two-time system separates opposing directions of travel.
    dt=.022
    a=field(3-dt)
    b=field(3+dt)
    k=np.fft.fftfreq(len(a))*len(a)
    K=np.hypot(k[:,None],k[None,:])*2*pi/L
    omega=np.sqrt(9.81*K)
    omega[0,0]=1
    c=(a+b)/(2*np.cos(omega*dt))+(b-a)/(2j*np.sin(omega*dt))
    c[0,0]=0
    power=np.abs(c)**2
    peak=np.unravel_index(power.argmax(),power.shape)
    x,z=np.meshgrid(k,k)
    tx=np.sum(power*x);tz=np.sum(power*z)
    print(name,'sigma',round(np.sqrt(power.sum()/2),4),'peak',round(2*pi/K[peak],3),'heading',round(math.atan2(tz,tx),3),'modes',np.round([power[(2*pi/np.maximum(K,.001)>l)&(2*pi/np.maximum(K,.001)<2*l)].sum()/power.sum() for l in [0.1,.2,.4,.8,1.6,3.2,6.4,12.8,25.6,51.2,102.4]],3))
    return obj,o,c,x,z
bands=[sample(b) for b in parameters]

# The GPU computes the longest waves analytically. Keep a bounded mixture
# of directions, with wave packets from the main peak and its shoulders.
out=[]
for index,(obj,mod,wave,kx,kz) in enumerate(bands):
    L=parameters[index][1]
    r=np.hypot(kx,kz)
    if not index:
        weight=np.abs(wave)
        weight[(r<2.75)|(r>14)|(kz<=0)]=0
        selected=np.argsort(-weight.ravel())[:32]
        spectrum=wave.ravel()[selected]
        amp=np.abs(spectrum)**.76
        amp/=np.linalg.norm(amp)
        long=np.column_stack([kx.ravel()[selected]*2*pi/L,kz.ravel()[selected]*2*pi/L,
                              amp,pi*.5-np.angle(spectrum)])
        out.append(long)
        print('Long wave periods:',np.round(2*pi/np.sqrt(9.81*np.linalg.norm(long[:,:2],axis=1)),1))
    else:
        # Remove components near Nyquist before the game computes derivatives.
        fade=np.clip((57-r)/17,0,1)
        band=wave*fade*fade*(3-2*fade)
        ids=np.arange(-64,64)
        grid=band[np.ix_(ids,ids)]
        grid*=.69/np.sqrt(.5*np.sum(np.abs(grid)**2))
        out.append(np.stack([grid.real,grid.imag],axis=-1))
    # Leave a scrubbable four-scale inspection scene in Blender.
    mod.wave_scale=(.93,.28,.068,.012)[index]/np.sqrt(np.sum(np.abs(wave)**2)/2)
    mod.choppiness=.94
    mod.use_normals=True
    mod.use_foam=True
    mod.foam_layer_name='Crest'
    mod.time=3;mod.keyframe_insert('time',frame=1)
    mod.time=3+575/24;mod.keyframe_insert('time',frame=576)
    obj.location.x=(0,255,330,357)[index]
    obj.select_set(False)
    obj['tile_metres']=L
    obj['spectrum_seed']=parameters[index][-1]
    m=bpy.data.materials.new('Petrol | '+obj.name)
    m.diffuse_color=(.019,.117,.15,1)
    m.use_nodes=True
    shader=m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=(.009,.061,.084,1)
    shader.inputs['Roughness'].default_value=.18
    shader.inputs['IOR'].default_value=1.333
    obj.data.materials.append(m)
payload=b''.join(np.asarray(b,dtype='<f4').tobytes() for b in out)
assert len(payload)==4*(32*4+3*128*128*2)
(folder.parents[1]/'assets/data/ocean/Atlantic.bin').write_bytes(payload)
sc.frame_set(1)
root=bands[0][0]
bpy.context.view_layer.objects.active=root
root.select_set(True)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.overlay.show_overlays=False
            space.region_3d.view_distance=184
            space.shading.color_type='MATERIAL'
            space.shading.show_cavity=True
bpy.ops.wm.save_as_mainfile(filepath=str(folder/'Atlantic.blend'),compress=True)

