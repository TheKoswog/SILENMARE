"""OSWO / Leviathan. Z-up native Blender source and compact indexed rest meshes.
Run with Blender -b --factory-startup --python-exit-code 1 -P studio/Deep/sculpt.py.
The joint solver needs exact ring indices and duplicated UV seams."""
from math import tau, sin, cos, exp, pi
from pathlib import Path
import bpy, struct
from mathutils import Matrix,Vector

assert bpy.app.background
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
base=Path(__file__).resolve().parent
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
library=bpy.data.collections.new('Rest shapes')
scene.collection.children.link(library)
library.hide_viewport=library.hide_render=True
import sys
sys.path.insert(0,str(base))
sys.dont_write_bytecode=True
from dermis import tissue,material
maps=tissue(base)
mat=material('01 • Bathyal hide',maps,'skin')
bone=material('02 • Horn and sucker rims',maps,'horn')
lens=material('03 • Corneal film',maps,'eye')
parts=[]
def build(name,rows,segments,point,count=1,reverse=False,rest=False,study=False):
    vs=[];faces=[];colors=[];uv=[]
    for k in range(count):
        for i in range(rows+1):
            for j in range(segments+1):
                x,y,z,col,u,v=point(k,i,j,tau*j/segments)
                a=len(vs);b=a+segments+1
                vs.append((x,-z,y));colors.append((*col,1));uv.append((u,v,0))
                if i<rows and j<segments:
                    faces.extend(((a,b,a+1),(b,b+1,a+1)) if reverse else ((a,a+1,b),(b,a+1,b+1)))
    me=bpy.data.meshes.new(name)
    me.from_pydata(vs,[],faces);me.update()
    c=me.color_attributes.new(name='Skin',type='FLOAT_COLOR',domain='POINT')
    st=me.attributes.new(name='Ripple',type='FLOAT_VECTOR',domain='POINT')
    c=me.color_attributes['Skin']
    for k in range(len(vs)):
        c.data[k].color=colors[k];st.data[k].vector=uv[k]
    for f in me.polygons:f.use_smooth=True
    me.materials.append(bone if name[:2] in ('02','03','04') else mat)
    if name.startswith('07'):
        me.materials.append(lens)
        for face in me.polygons:
            if face.index>=8*64*2:face.material_index=1
    ob=bpy.data.objects.new(name,me)
    (library if rest else scene.collection).objects.link(ob)
    if not study:parts.append(me)
    return ob

def ease(a,b,x):
    t=max(0,min(1,(x-a)/(b-a)))
    return t*t*(3-2*t)
def outline(a):return 1+.047*cos(2*a+.39)+.039*sin(3*a)+.021*sin(7*a-.62)+.011*sin(17*a)
def crest(a):return .85*cos(3*a+.71)+.46*sin(7*a)+.24*sin(13*a)
def polar(a,r,h,s):return r*cos(a)-s*sin(a),h,r*sin(a)+s*cos(a)

# Anchor ring 5 is shared with the mantle and the sockets. The throat
# corrugations become narrower and more saturated toward the oesophagus.
folds=[(22,-16,.08),(20,-8,.14),(18,-3,.19),(16.7,-.8,.31),(16.2,.1,.42),
 (15.6,.6,.33),(15.2,1,.48),(14.3,1.3,.53),(13.7,.9,.44),(13.2,.25,.34),
 (12.9,-1.5,.23),(12.25,-2.1,.42),(11.3,-2.25,.36),(10.8,-3.5,.26),
 (10.3,-6,.16),(9.6,-6.65,.32),(8.4,-6.4,.22),(7.5,-8.1,.13),
 (6.9,-10,.08),(5.8,-10.4,.14),(4.3,-13,.03),(0,-16,0)]
def buccal(k,i,j,a):
    r,y,c=folds[i]
    sinew=sin(29*a+i*.39+1.62*sin(9*a))+.46*sin(73*a+i*.42)
    fluting=(.5+.5*cos(42*a+i*.36))**3
    radius=r*(outline(a)+.012*sinew-.021*fluting)
    h=y+crest(a)+.24*sinew+.32*fluting
    cold=1-ease(4,10,i)
    val=c*(.87+.12*sinew+.11*cos(a*17)+.15*fluting)
    return (*polar(a,radius,h,0),(val*(1-.41*cold),val*(.24+.24*cold),val*(.24+.39*cold)),a*85/tau,i*1.2)
build('01 · Pleated gullet',len(folds)-1,384,buccal,reverse=True)

# Root, cutting ridge, broad face and translucent hook. Each socket
# has an independent angle and wear length, including the broken teeth.
for row,count in enumerate([42,33,26]):
    def fang(i,j,k,q):
        a=tau*(i+.37*row+.16*sin(i*83))/count
        base=[13.97,11.91,8.95][row]*outline(a)
        cusp=(.5+.5*cos(6*a+.42))**3
        length=(1-.18*row)*(3.3+1.93*cusp+.61*cos(13*i)+.67*sin(37*i))
        t=j/8*(.6 if (i+row*7)%16==3 else 1.)
        w=(.68+.16*cusp-.09*row)*(1-t)**.74*(.94+.09*sin(i*19))
        w*=1+.11*cos(3*q)+.034*cos(q*6+.9*t)
        r=base-length*(.19*t+.63*t*t)+w*cos(q)
        y=[-.39,-3.12,-7.27][row]+crest(a)+length*(1.46*t-.82*t*t)+w*.46*cos(q)
        s=-.87*w*sin(q)+(.51*sin(18*i)+.28*cos(3*a))*t*t
        c=(.35+.55*ease(.06,.71,t)+.035*cos(q*3))*(1-row*.16)
        return (*polar(a,r,y,s),(c,c*(.57+.37*t),c*(.36+.52*t)),q*.46,j*.55)
    build('02 · Hooked dentition '+str(row+1),8,9,fang,count)

# Crown of overlapping keratin scutes, tapered into the lip. These
# fold into the bite with the jaw and stay clear of the ship's keel.
def scute(i,j,k,q):
    t=j/9;a=tau*(i+.06*sin(i*25))/36
    n=(.5+.5*cos(a*6-.5))**2
    h=crest(a)-.96+(2.65+1.8*n+.39*cos(i*31))*t
    w=(1-t)**.68*(1.14+.23*sin(i*19))
    r=outline(a)*(15.8+.27*t+1.85*t*t)+w*(1+.16*cos(5*q))*cos(q)
    s=-w*1.34*sin(q)+.61*t*t
    edge=ease(.63,1,t)
    value=.68+.19*sin(q*3)+.13*sin(i*7)
    col=((.27+.41*edge)*value,(.19+.41*edge)*value,(.235+.29*edge)*value)
    return (*polar(a,r,h,s),col,q*.92,t*5)
build('03 · Coronal scutes',9,12,scute,36)
def cup(k,i,j,a):
    r,y,c=[(.66,-.39,.18),(.87,.04,.31),(1,.25,.54),(.96,.45,.78),(.82,.56,.94),
      (.67,.51,.67),(.54,.34,.36),(.48,.17,.11),(.31,.105,.073),(.21,.22,.21),(0,.24,.12)][i]
    r*=1+.032*cos(7*a)
    return r*cos(a),y+.046*cos(7*a),-r*sin(a),(c*.91,c*.65,c*.49),j*.19,i*.15
sucker=build('04 · Suction bell',10,14,cup,rest=True)

# The same cross section is skinned along the nine live spline chains.
# At rest, sample it twice as finely for the arm that grips the bow.
def arm(k,i,j,a):
    u=i/160
    r=1+.034*cos(6*a+i*.032)+.017*sin(9*a+i*.155)+.035*(.5+.5*cos(7*a+sin(4*a+.22*i)))**4*(.5+.5*sin(i*.83+a*3))
    rib=.91+.12*cos(5*a+.075*i)+.09*cos(9*a-.045*i)
    dorsal=ease(.64,.96,cos(4*a-.6*sin(13*u)))
    return r*cos(a),u,r*sin(a),(.218*rib+.045*dorsal,.141*rib,.183*rib+.027*dorsal),a*17/tau,i*.385
armRest=build('05 · Radial muscle',160,20,arm,rest=True)

# Pose the mantle off exactly the same attachment ring as the jaw.
def mantle(k,i,j,a):
    x,y,z,*_=buccal(0,5,j*2,a)
    u=i/17
    r=(x*x+z*z)**.5+u*(10.2+1.15*sin(5*a+2*u))-.31
    cheek=ease(.88,1,.897*cos(a)+.442*abs(sin(a)))
    flute=.32*cos(49*a-5*u)+.19*sin(91*a+2*u)
    keel=(.5+.5*cos(18*a+.84*sin(6*u)))**5
    h=y-.21+(1.97+2.15*cheek+flute+.68*keel)*sin(pi*u)-13*u*u
    c=(.94+.11*cos(9*a)+.14*keel+.06*sin(32*a+7*u))*(.31-.111*u)
    return r*cos(a),h,r*sin(a),(c,c*.53+.022,c*.68+.034),119*a/tau,22*u
hood=build('06 · Mantle',17,192,mantle)
profile=[(4.55,3.1,-.2,.205),(3.94,2.61,.08,.245),(3.48,2.26,.36,.31),
 (3.14,2.05,.4,.23),(2.89,1.84,.16,.16),(2.62,1.68,.53,.33),
 (2.34,1.46,.64,.32),(2.06,1.29,.41,.13),(1.92,1.16,.19,.042),
 (1.87,1.13,.29,-.07),(1.66,1.02,.49,-.42),(1.55,.98,.62,-.69),
 (1.43,.85,.7,-.91),(1.28,.56,.79,-.55),(1.16,.32,.87,-.31),
 (1.08,.25,.9,-.012),(.55,.15,.96,-.009),(0,0,.98,-.012)]
def cornea(k,i,j,a):
    w,h,d,c=profile[i]
    t=sin(a)
    ray=.19*sin(a*27+.32*i)+.12*sin(a*21)+.07*cos(13*a-i)
    bump=.25*ray+.07*cos(5*a+.44*i) if c>0 else 0
    val=abs(c)*(.78+ray+.13*cos(7*a))*(1-.32*max(0,t))
    pigment=(c,c*.55,c*.65) if c>0 else (val,val*.45,val*.145)
    return (w+bump)*cos(a),(h+bump)*t,d+bump+(.56*max(0,t) if c>0 else 0),pigment,6*a,i*.58
eye=build('07 · Nictitating eye',17,64,cornea,rest=True)
# In the study and in the game, the outer four eyelid loops blend directly
# into a cut-out in the mantle. The smaller rear pair face out to the sides.
sites=[(14,8,10,6,1.19),(178,8,10,6,1.19),(31,9,6,4,.65),(161,9,6,4,.65)]
def sockets():
    src=hood.data
    vs=[v.co.copy() for v in src.vertices]
    colors=[c.color[:] for c in src.color_attributes['Skin'].data]
    uv=[c.vector[:] for c in src.attributes['Ripple'].data]
    faces=[]
    for f in src.polygons:
        r,j=divmod(f.index//2,192)
        if not any(row-h<=r<row+h and site-w<=j<site+w for site,row,w,h,_ in sites):
            faces.append(tuple(f.vertices))
    lenses=[]
    for site,row,w,h,scale in sites:
        rim=[];x=-w;y=0
        for dx,dy,steps in [(0,-1,h),(1,0,2*w),(0,1,2*h),(-1,0,2*w),(0,-1,h)]:
            for _ in range(steps):
                rim.append((row+y)*193+site+x)
                x+=dx;y+=dy
        rim=[rim[j*len(rim)//64] for j in range(64)]
        angle=tau*site/192
        n=Vector((cos(angle),-sin(angle),.69 if w==10 else .42)).normalized()
        t=Vector((sin(angle),cos(angle),0))
        center=sum((vs[row*193+site+j] for j in range(-4,5)),Vector())/9
        prev=rim
        for k in range(18):
            row_start=len(vs)
            for j in range(64):
                vert=k*65+j
                x,z,y=eye.data.vertices[vert].co
                p=center+scale*(x*t+y*n.cross(t)+(.43-z)*n)
                p=p.lerp(vs[rim[j]],.82*(1-ease(-.5,4,k)))
                vs.append(p)
                tint=eye.data.color_attributes['Skin'].data[vert].color[:]
                blend=ease(0,5,k)
                colors.append(tuple(a+(b-a)*blend for a,b in zip(colors[rim[j]],tint)))
                # Project the surrounding skin coordinates across the eyelids.
                st=(119*site/192-x*scale,22*row/17-y*scale,0)
                blend=ease(-.5,4,k)
                uv.append(tuple(a+(b-a)*blend for a,b in zip(uv[rim[j]],st)))
            cur=list(range(row_start,row_start+64))
            for j in range(64):
                b=(j+1)%64
                if k>=9:lenses.extend([len(faces),len(faces)+1])
                if prev[j]!=prev[b]:faces.append((prev[j],prev[b],cur[j]))
                faces.append((cur[j],prev[b],cur[b]))
            prev=cur
    me=bpy.data.meshes.new('Orbital mantle')
    me.from_pydata(vs,[],faces);me.update()
    me.color_attributes.new(name='Skin',type='FLOAT_COLOR',domain='POINT')
    st=me.attributes.new(name='Ripple',type='FLOAT_VECTOR',domain='POINT')
    col=me.color_attributes['Skin']
    for j in range(len(vs)):
        col.data[j].color=colors[j];st.data[j].vector=uv[j]
    me.materials.append(mat);me.materials.append(lens)
    for f in me.polygons:f.use_smooth=True
    for j in lenses:me.polygons[j].material_index=1
    src.use_fake_user=True
    hood.data=me
sockets()

# Axial skeleton bends from the collar into a laterally flexing eel tail.
# Cross-sections keep an unbroken ring with the animation's mantle.
spine=[]
for j in range(113):
    u=j/112
    if j==0:
        spine.append(Vector())
    else:
        pitch=1.28*ease(.03,.51,u)+.48*sin(9*u)*ease(.02,.22,u)
        bank=1.18*sin(10*u+.65)*ease(.09,.48,u)
        step=Vector((-sin(pitch)*cos(bank),sin(pitch)*sin(bank),-cos(pitch)))
        spine.append(spine[-1]+step*1.55)

def frame(s):
    j=min(111,int(s))
    return spine[j].lerp(spine[j+1],s-j)
def section(s,a):
    u=s/112
    tangent=(frame(min(112,s+.4))-frame(max(0,s-.4))).normalized()
    across=Vector((0,-1,0)).cross(tangent).normalized()
    lateral=tangent.cross(across)
    n=across*cos(a)+lateral*sin(a)
    x,y,z,*_=mantle(0,17,0,a)
    # Broad collar, strong caudal peduncle and a narrowing blade at the tip.
    r=(x*x+z*z)**.5
    blend=ease(0,.31,u)
    width=(r*(1-blend)+21*blend)*(1-u)**1.43
    width+=2.57*(1-exp(-s*.45))*exp(-s*.15)
    width*=1+.14*sin(12*u)*ease(0,.2,u)
    width+=.36*ease(0,.4,u)
    width*=1+ease(0,.065,u)*(.035*cos(9*a+5*u)+.026*sin(85*u+cos(4*a)*2))
    width*=1-.32*sin(a)**2*ease(.27,.79,u)
    origin=frame(s)+Vector((0,0,-12.7+(y+12.7)*(1-blend)))
    return origin+width*n,n,tangent,width

def flank(k,i,j,a):
    u=i/112
    pt,n,_,_=section(i,a)
    _,_,_,c,*_=mantle(0,17,j,a)
    gill=ease(.54,.93,abs(sin(a)))*(.5+.5*cos(122*u+4*cos(a)))**5*(1-ease(.16,.32,u))
    pt-=n*(.66*gill*ease(0,.04,u))
    light=.87+.21*cos(a)+.08*cos(68*u-4*cos(a))+.08*sin(11*a+u)-.39*gill
    col=tuple(v+(b*light-v)*ease(0,.12,u) for v,b in zip(c,(.19,.129,.161)))
    return pt.x,pt.z,-pt.y,col,119*a/tau,22+i*.85
build('08 · Serpentine trunk',112,192,flank)

# Swept paired pectorals, a dorsal ribbon and two lobes on the tail.
# Closed section around each ray with a corrugated membrane in between.
fins=[(1.36,1,28,18),(-1.36,1,28,18),(pi,13,93,6.7),(pi,87,111,10),(0,89,111,7.2)]
def ray(k,i,j,q):
    angle,start,end,span=fins[k]
    v=i/56
    a=angle+(.14*sin(v*pi) if k<2 else 0)
    pt,n,tangent,r=section(start+v*(end-start),a)
    axis=tangent.cross(n)
    h=.5-.5*cos(q)
    ridge=(.5+.5*cos(tau*v*(12 if k<2 else 21)))**6
    lobe=sin(pi*v)**.66*(1.3-.75*v if k<3 else .6+1.03*v)
    reach=span*lobe*(1+.062*ridge)*(1.15 if k<2 else 1)
    root=min(r*.19,1.9)
    pleat=h*(.85*sin(12*v)+.32*sin(72*v))+sin(q)*(1.25+.61*ridge)*(1-.65*h)
    pt+=n*(h*reach-(1-h)*root)+tangent*(h*lobe*(17 if k<2 else 9))
    pt+=axis*(pleat*lobe)
    col=(.114+.15*ridge+.105*h,.077+.095*ridge+.06*h,.107+.091*ridge+.065*h)
    return pt.x,pt.z,-pt.y,col,v*(end-start)*1.38,17*q/tau
build('09 · Finned keel',56,20,ray,len(fins))

arms=bpy.data.collections.new('Arms • study pose')
scene.collection.children.link(arms)
up=Vector((0,0,1))
for i in range(9):
    a=[.53,1.31,1.91,2.38,2.94,3.46,4.02,4.91,5.74][i]
    radial=Vector((cos(a),-sin(a),0))
    side=Vector((sin(a),cos(a),0))
    ob=bpy.data.objects.new('Arm %02d'%(i+1),armRest.data.copy())
    arms.objects.link(ob)
    bells=bpy.data.collections.new('Bells %02d'%(i+1))
    arms.children.link(bells)
    centers=[radial*17-up*(9.7+1.45*cos(i*3))]
    length=53+8*sin(5*i)
    phase=i*1.71
    for j in range(160):
        u=(j+.5)/160
        slope=.13+(.91+.47*sin(phase))*sin(u*5+.6)+.35*sin(u*8+phase)
        hook=ease(.57,1,u)**1.5
        if i in (0,1,7,8):slope=.16+.31*sin(u*7+phase)+.38*sin(u*4)
        if i in (0,8):slope=-.11-.52*sin(6*u+phase)
        slope+=hook*(4.4+sin(i))
        swing=(.22 if i in (0,1,7,8) else .52)*sin(7*u+phase)+hook*.4
        if i in (0,8):swing=(1 if i==8 else -1)*(.13+1.15*ease(.12,.64,u))
        slope*=ease(.045,.27,u)
        centers.append(centers[-1]+(radial*(cos(slope)*cos(swing))+side*(cos(slope)*sin(swing))+up*sin(slope))*(length/160))
    facing=up.copy()
    distance=0
    skin=ob.data.color_attributes['Skin'].data
    for j,center in enumerate(centers):
        u=j/160
        axis=(centers[min(160,j+1)]-centers[max(0,j-1)]).normalized()
        right=axis.cross(facing).normalized()
        facing=right.cross(axis)
        twist=sin(phase)*1.1+1.2*sin(4*u+phase)
        if i in (0,8):twist=.67*sin(6*u+phase)
        normal=facing*cos(twist)+right*sin(twist)
        lateral=axis.cross(normal)
        width=.047+(4.14+.41*cos(i))*(1-u**1.23)*(1+.041*sin(u*26+phase))
        width*=1+.64*(1-ease(.07,.29,u))
        for k in range(21):
            v=ob.data.vertices[j*21+k]
            x,y,_=v.co
            v.co=center+width*(x*normal+y*lateral)
            color=skin[v.index].color
            flush=ease(.41,.98,x)
            color[0]+=.22*flush;color[1]+=.105*flush;color[2]+=.08*flush
        distance+=length/160
        size=.32*width
        if u<.263 or u>.949 or distance<2.17*size:continue
        distance=0
        for sign in (-1,1):
            ang=.407*sign
            n=normal*cos(ang)+lateral*sin(ang)
            bell=bpy.data.objects.new('Suction bell',sucker.data)
            bells.objects.link(bell)
            bell.location=center+n*(width*.978)
            bell.scale=(size,)*3
            bell.rotation_mode='QUATERNION'
            bell.rotation_quaternion=n.to_track_quat('Z','Y')
    ob.data.update()

studio=bpy.data.collections.new('Studio • F12')
scene.collection.children.link(studio)
target=Vector((-26,0,-37))
def aim(ob,position):
    studio.objects.link(ob)
    ob.location=position
    ob.rotation_euler=(target-ob.location).to_track_quat('-Z','Y').to_euler()
cam=bpy.data.objects.new('Portrait',bpy.data.cameras.new('Portrait'))
aim(cam,(99,142,34))
cam.data.type='ORTHO';cam.data.ortho_scale=191
scene.camera=cam
for name,pos,energy,hue,size in [
 ('Softbox',(12,-49,54),83000,(1,.79,.66),30),
 ('North rim',(-53,18,39),158000,(.42,.76,1),16),
 ('Edge',(-26,-50,9),43000,(.36,.66,1),12),
 ('Fill',(51,46,20),58000,(.62,.77,1),37),
 ('Abdomen',(32,-68,-48),47500,(.79,.66,.62),37),
 ('Underside',(-86,-46,-28),92000,(.49,.74,1),42),
 ('Bounce',(26,0,-35),14500,(.44,.65,.8),28)]:
    light=bpy.data.lights.new(name,'AREA')
    light.shape='DISK';light.energy=energy;light.color=hue;light.size=size
    aim(bpy.data.objects.new(name,light),pos)
scene.world=bpy.data.worlds.new('Twilight')
scene.world.color=(.008,.022,.034)
if scene.world.node_tree:
    scene.world.node_tree.nodes['Background'].inputs['Color'].default_value=(*scene.world.color,1)
scene.render.engine='CYCLES'
scene.cycles.samples=12
scene.cycles.max_bounces=3
scene.cycles.use_denoising=True
scene.render.resolution_x=1500;scene.render.resolution_y=1000
scene.render.resolution_percentage=100
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        space=area.spaces.active
        space.shading.color_type='VERTEX'
        space.shading.type='MATERIAL'
        space.shading.use_scene_lights=True
        space.shading.use_scene_world=True
        space.region_3d.view_distance=154
        space.region_3d.view_location=target
        space.region_3d.view_rotation=cam.rotation_euler.to_quaternion()
        space.region_3d.view_perspective='ORTHO'
        space.overlay.show_overlays=False
bpy.ops.wm.save_as_mainfile(filepath=str(base/'Leviathan-Abyss.blend'),compress=True)
# Ordered topology is part of the animation contract. Write a tiny
# little-endian vertex stream with positions, pigment, UV and triangles.
with (base.parents[1]/'assets/data/deep/leviathan.bin').open('wb') as stream:
    stream.write(b'OSW2')
    for index,me in enumerate(parts):
        units=1024 if index<9 else 128
        stream.write(struct.pack('<II',len(me.vertices),len(me.polygons)*3))
        c=me.color_attributes['Skin'];st=me.attributes['Ripple']
        for v in me.vertices:
            x,y,z=v.co;u,w,_=st.data[v.index].vector
            stream.write(struct.pack('<3h3H2h',*[round(t*units) for t in (x,z,-y)],
              *[round(t*32768) for t in c.data[v.index].color[:3]],round(u*256),round(w*256)))
        for f in me.polygons:stream.write(struct.pack('<3H',*f.vertices))
        print(me.name,len(me.vertices),len(me.polygons))
    # The tail shader uses one joint per two sections. Fins use the same
    # stations so the webbing follows the trunk even on an abrupt dive.
    for p in spine[::2]:stream.write(struct.pack('<3f',p.x,p.z,-p.y))
    for _,first,last,_ in fins:stream.write(struct.pack('<2B',first,last))
