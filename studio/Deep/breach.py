"""VHF 13. Run from SEA with Blender in background on Leviathan-Abyss.blend.
Bake the water sections and the acting curves, never a movie."""
from pathlib import Path
from math import sin,cos,pi,tau,exp
import bpy,json
from mathutils import Vector
assert bpy.app.background
s=bpy.context.scene
base=Path(__file__).resolve().parent
assert Path(bpy.data.filepath).name=='Leviathan-Abyss.blend'
bpy.context.preferences.filepaths.save_version=0
s.render.fps=30
s.frame_start=1
s.frame_end=409
s.name='VHF 13 • Undertow'
def frame(t):return 1+round(t*30)
def add(name,data=None):
    obj=bpy.data.objects.new(name,data)
    s.collection.objects.link(obj)
    return obj
def key(obj,prop,t,value):
    setattr(obj,prop,value)
    obj.keyframe_insert(data_path=prop,frame=frame(t))
def mesh(name,v,f):
    me=bpy.data.meshes.new(name)
    me.from_pydata(v,[],f)
    me.update()
    for poly in me.polygons:poly.use_smooth=True
    return add(name,me)
def ease(a,b,x):
    u=max(0,min(1,(x-a)/(b-a)))
    return u*u*(3-2*u)
def bump(x,width):return exp(-(x/width)**2)
def section(r,stage):
    # A slow low ridge precedes the sinking eye. The outer wall spills
    # back in before the lower lip rolls out during the breach.
    depth,width,bank,peak,wave=stage
    f=1-ease(48,82,r)
    core=-depth/(1+(r/width)**3.2)
    return f*(core+bank*bump(r-peak,6.9)),wave*ease(5,19,r)*(1-ease(29,67,r))
stages=[(0,(0,18,0,18,0)),(1.5,(.16,27,.09,13,.08)),(2.6,(.86,24,.29,21,.19)),
        (3.6,(2.95,22,.59,26,.48)),(4.6,(6.35,20,.95,29,.71)),
        (5.7,(10.22,18,1.15,27,.97)),(6.5,(12.5,19,.62,23,1.09)),
        (7.7,(11.8,19.8,.38,27,.87))]
def surface(i,j,stage):
    a=tau*j/128;r=i*2
    depth,ridge=section(r,stage)
    q=a+.074*r
    return (r*cos(a),r*sin(a),depth+ridge*(cos(2*q)+.36*sin(3*q-.035*r)))
faces=[]
for i in range(42):
    for j in range(128):
        k=i*128+j;b=i*128+(j+1)%128
        faces.append((k,k+128,b+128,b))
ocean=mesh('Spiral • 84 m',[surface(i,j,stages[0][1]) for i in range(43) for j in range(128)],faces)
ocean.shape_key_add(name='Still')
for k,(time,stage) in enumerate(stages[1:],1):
    block=ocean.shape_key_add(name='Surge %02d'%k)
    for idx,p in enumerate(block.data):p.co=surface(idx//128,idx%128,stage)
    for h in range(k-1,min(k+2,len(stages))):
        key(block,'value',stages[h][0],float(h==k))
for t in [0,2,4,7,10,13.6]:
    key(ocean,'rotation_euler',t,(0,0,-.34*t))
water=bpy.data.materials.new('Undertow • aerated shear')
if not water.node_tree:water.use_nodes=True
nodes=water.node_tree.nodes
shader=nodes['Principled BSDF']
shader.location=(1060,360)
nodes['Material Output'].location=(1400,360)
shader.inputs['Roughness'].default_value=.32
shader.inputs['IOR'].default_value=1.333
# Keep the air streaks on the rotating shoulders. Wound coordinates avoid
# a texture seam at the polar axis. The smaller eddies evolve independently.
for name,kind in [('Shear','FLOAT_VECTOR'),('Bank','FLOAT'),('Depth','FLOAT')]:
    ocean.data.attributes.new(name=name,type=kind,domain='POINT')
coords,bank,depth=[ocean.data.attributes[k].data for k in ('Shear','Bank','Depth')]
for idx in range(len(coords)):
    r=2*(idx//128);a=tau*(idx%128)/128
    q=a+.074*r
    coords[idx].vector=(r*cos(q),r*sin(q),.32*r)
    lip=ease(5,18,r)*(1-ease(32,57,r))
    bank[idx].value=lip*(.18+.67*ease(.44,.99,cos(2*q+.57))+.15*cos(5*q-.12*r))
    depth[idx].value=ease(3,30,r)
def node(kind,x,y):
    n=nodes.new('ShaderNode'+kind)
    n.location=x,y
    return n
def feed(socket,value):
    if isinstance(value,bpy.types.NodeSocket):water.node_tree.links.new(value,socket)
    else:socket.default_value=value
def math(op,x,y,left,right):
    n=node('Math',x,y)
    n.operation=op
    feed(n.inputs[0],left);feed(n.inputs[1],right)
    return n.outputs[0]
def attr(name,y):
    n=node('Attribute',-1590,y)
    n.attribute_name=name
    return n.outputs['Vector' if name=='Shear' else 'Fac']
def swirls(scale,y,speed):
    n=node('TexNoise',-1310,y)
    n.noise_dimensions='4D'
    feed(n.inputs['Vector'],uv)
    n.inputs['Scale'].default_value=scale
    n.inputs['Detail'].default_value=5
    n.inputs['Roughness'].default_value=.63
    n.inputs['Distortion'].default_value=.4
    for t in (0,4.6,8.6,13.6):key(n.inputs['W'],'default_value',t,t*speed)
    return n.outputs['Fac']
uv=attr('Shear',220)
wave=swirls(.29,190,.41)
lace=swirls(1.47,-360,.85)
strength=node('Value',-1320,810)
strength.label='Spin-up'
for t,v in [(0,0),(1.5,.06),(3.6,.5),(5.7,1),(7.7,.8)]:
    key(strength.outputs[0],'default_value',t,v)
flow=math('MULTIPLY',-1000,620,attr('Bank',630),strength.outputs[0])
film=math('ADD',-720,440,math('MULTIPLY',-990,400,flow,.44),wave)
foam=math('ADD',-455,390,film,math('MULTIPLY',-719,120,lace,.55))
tones=node('ValToRGB',-179,370)
feed(tones.inputs[0],math('MULTIPLY',-420,128,foam,.83))
ramp=tones.color_ramp
ramp.elements[0].position=.56
ramp.elements[0].color=(.005,.025,.044,1)
ramp.elements[1].position=.95
ramp.elements[1].color=(.029,.123,.15,1)
for level,rgba in [(.73,(.01,.055,.079,1)),(.986,(.27,.45,.51,1)),(1,(.57,.69,.75,1))]:
    ramp.elements.new(level).color=rgba
shade=node('MixRGB',660,540)
feed(shade.inputs[0],attr('Depth',1080))
feed(shade.inputs[1],(.002,.009,.016,1))
feed(shade.inputs[2],tones.outputs[0])
feed(shader.inputs['Base Color'],shade.outputs[0])
bump=node('Bump',660,-85)
bump.inputs['Strength'].default_value=.58
bump.inputs['Distance'].default_value=.39
feed(bump.inputs['Height'],math('ADD',250,-130,wave,math('MULTIPLY',-215,-255,lace,.35)))
feed(shader.inputs['Normal'],bump.outputs['Normal'])
feed(shader.inputs['Alpha'],math('ADD',675,188,.52,math('MULTIPLY',338,199,flow,.48)))
water.surface_render_method='BLENDED'
ocean.data.materials.append(water)
# Rigid head and soft stroke in the swimming pass. The visible game uses
# the same measured head keys plus live spline arms and a jointed spine.
animal=add('Leviathan • crossing')
for ob in list(s.objects):
    if ob.type=='MESH' and ob!=ocean and not ob.users_collection[0].hide_render:
        ob.parent=animal
for i in range(9):
    ob=bpy.data.objects['Arm %02d'%(i+1)]
    pivot=add('Scapula %02d'%(i+1))
    pivot.parent=animal
    pivot.location=sum((v.co for v in ob.data.vertices[:20]),Vector())/20
    for piece in [ob,*bpy.data.collections['Bells %02d'%(i+1)].objects]:
        piece.parent=pivot
        piece.location-=pivot.location
    axis=Vector((pivot.location.y,-pivot.location.x,0)).normalized()
    pivot.rotation_mode='AXIS_ANGLE'
    for n in range(35):
        t=.4*n
        spread=ease(4.5,7.25,t-.15*(i%4))
        flex=.13*sin(t*2.7+.87*i)+.12*cos(t*1.54-i)
        angle=flex-.51*(1-spread)-(.85*spread if i in (0,8) else 0)
        key(pivot,'rotation_axis_angle',t,(angle,*axis))
for time,x,y,h,pitch,roll in [(0,84,-6,-49,-1.31,.12),(.53,73,-3,-38,-1.19,.04),
    (1.63,52,0,-32,-1.05,-.06),(2.57,31,5,-34,-.88,-.19),
    (3.67,5,2,-46,-.58,.11),(4.2,0,0,-40,-.28,.06),(4.6,0,0,-26,0,0),
    (5.13,0,0,-19,0,0),(5.77,0,0,-11.4,0,0),(6.16,0,0,-6.1,0,0),
    (6.63,0,0,-2.9,0,0),(7.23,0,0,1.15,0,0),(7.8,0,0,-.47,0,0),(8.2,0,0,.0,0,0)]:
    key(animal,'location',time,(x,y,h))
    key(animal,'rotation_euler',time,(roll,pitch,0))
# Inspect the throw against the real bulkhead and coamings.
bpy.ops.import_scene.gltf(filepath=str(base.parents[1]/'assets/models/mariner.glb'))
ship=add('Keel • response')
bpy.data.objects['OSWO Mariner'].parent=ship
for time,x,y,z,list_,trim in [(0,52,-6.9,0,0,0),(1.25,52,-6.9,.29,-.025,.012),
    (1.86,52,-6.9,-.36,.053,-.041),(2.53,52,-6.9,.2,-.031,.025),
    (3.59,51,-6.9,0,0,0),(6.3,46,-6.9,-.62,.062,0),(8.6,42,-6.9,-1.1,.095,0),
    (9.6,40,-6.9,-1.7,.16,-.03),(10.1,38,-6.9,-1.13,.07,.06),
    (11.1,37,-6.9,-1.48,.18,.02),(12,37,-6.9,.95,.29,-.01),(13.6,35,-6.9,4.8,.37,-.13)]:
    key(ship,'location',time,(x,y,z))
    # Preserve the orientation imported with the root.
    ship.rotation_mode='XYZ'
    key(ship,'rotation_euler',time,(trim,list_,0))

# Time a muscle wave from shoulder to distal tip. One turn closes first
# at the keel before the second turn lays across the centre hold.
motion=add('Wrist • reach / wind / compress')
for t,raise_,wrap,grip in [(0,0,0,0),(.24,.09,0,0),(.55,.52,.043,0),(.83,.89,.27,.03),
    (1.06,1,.62,.34),(1.29,.98,.84,.58),(1.48,1,.935,.91),
    (1.7,1,.956,.84),(1.97,1,1,1),(2.22,1,1,.97),(2.4,1,1,1)]:
    key(motion,'location',8.6+t,(raise_,wrap,grip))
def coil(u,raise_,winding,load):
    turn=2.02*winding*u
    q=tau*turn-.18
    loose=u*(1-winding)
    radius=4.9+(.7-load)*.85+3*loose
    return (-radius*cos(q)-loose*5,12.73-5.33*turn+.36*cos(q),
        1+radius*sin(q)+4.5*max(0,sin(q))**4-15*(1-raise_)+loose*9)
def path(u,lift,wind,load):
    if u>=0:return Vector(coil(u,lift,wind,load))
    shoulder=Vector((-23,10,-14))
    v=1+u*4
    return shoulder.lerp(Vector(coil(0,lift,wind,load)),v)+Vector((0,6,-3))*sin(v*pi)
def guide(raise_,wind,load):
    verts=[]
    for k in range(101):
        u=(k-20)/80
        origin=path(u,raise_,wind,load)
        tangent=(path(u+.001,raise_,wind,load)-path(u-.001,raise_,wind,load)).normalized()
        right=tangent.cross(Vector((0,1,0))).normalized()
        up=right.cross(tangent)
        for j in range(16):
            a=tau*j/16
            verts.append(origin+(right*cos(a)+up*sin(a))*(1.78*(1-u**2)+.08))
    return verts
faces=[(i*16+j,i*16+(j+1)%16,i*16+(j+1)%16+16,i*16+j+16) for i in range(100) for j in range(16)]
arm=mesh('Centre wrist • blocking',guide(0,0,0),faces)
arm.parent=ship
for t,reached in [(0,0),(6.4,0),(7.45,.34),(8.6,1)]:
    # Feed the wet arm out of the submerged shoulder before the first turn.
    key(arm,'scale',t,(reached,)*3)
    key(arm,'location',t,path(-.25,0,0,0)*(1-reached))
arm.shape_key_add(name='Subsurface')
arm.data.materials.append(bpy.data.materials['01 • Bathyal hide'])
color=arm.data.color_attributes.new(name='Skin',domain='POINT',type='FLOAT_COLOR')
st=arm.data.attributes.new(name='Ripple',domain='POINT',type='FLOAT_VECTOR')
for i,c in enumerate(arm.data.color_attributes['Skin'].data):
    c.color=(.23,.125,.17,1)
    st.data[i].vector=(17*(i%16)/16,i//16*.62,0)
for j in range(1,25):
    t=8.6+j/10
    s.frame_set(frame(t))
    block=arm.shape_key_add(name='Cinch %02d'%j)
    for p,v in zip(block.data,guide(*motion.location)):p.co=v
    for h in [-1,0,1]:
        if j+h<=24:key(block,'value',t+h/10,float(not h))
# Sample evaluated keys, including eased tangents, at fixed time intervals.
# Limit the radial data to a mean and spin amplitude per two-metre section.
profiles=[]
for time,stage in stages:
    s.frame_set(frame(time))
    evaluated=ocean.evaluated_get(bpy.context.evaluated_depsgraph_get())
    row=[]
    for i in range(43):
        heights=[evaluated.data.vertices[i*128+j].co.z for j in range(128)]
        avg=sum(heights)/128
        amp=sum(v*cos(2*(tau*j/128+.148*i)) for j,v in enumerate(heights))/64
        row.extend((avg,amp))
    profiles.append([time,[round(x,5) for x in row]])
motion_data=[]
for i in range(83):
    s.frame_set(frame(i/10))
    head=[*animal.location,animal.rotation_euler.y,animal.rotation_euler.x]
    deck=[ship.location.z,ship.rotation_euler.y,ship.rotation_euler.x]
    s.frame_set(frame(8.6+min(24,i)/10))
    motion_data.append([round(v,5) for v in (*head,*deck,*motion.location)])
(base.parents[1]/'assets/data/deep/tides.json').write_text(json.dumps(dict(section=profiles,poses=motion_data),separators=(',',':'))+'\n')
for t,name in [(0,'Crossing'),(1.63,'Keel pressure'),(3.6,'Eddy'),(4.6,'Rise'),(6.16,'Water breaks'),(8.6,'Wrap study'),(10.08,'Contact'),(12,'Heave')]:
    s.timeline_markers.new(name,frame=frame(t))
s.frame_set(frame(10.73))
cam=s.camera
cam.location=(86,-101,79)
cam.rotation_euler=(Vector((14,0,-3))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.ortho_scale=136
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        space=area.spaces.active
        space.region_3d.view_location=Vector((16,0,0))
        space.region_3d.view_distance=121
        space.region_3d.view_rotation=Vector((.7,-.9,.96)).to_track_quat('Z','Y')
bpy.ops.wm.save_as_mainfile(filepath=str(base/'Undertow.blend'),compress=True)
