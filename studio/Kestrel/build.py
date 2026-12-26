"""Vanta Maritime Kestrel 09. Metres, +Y bow, Z=0 design waterline."""
import bpy, bmesh, math, gzip, pathlib
from mathutils import Vector as V
from math import sin, cos, pi
folder=pathlib.Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
materials=[]
def finish(name,hex,rough=.45,metal=.34,glow=0):
    rgb=tuple((int(hex[j:j+2],16)/255)**2.2 for j in (0,2,4))+(1,)
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    m.diffuse_color=rgb
    bs=m.node_tree.nodes.get('Principled BSDF')
    for k,v in [('Base Color',rgb),('Roughness',rough),('Metallic',metal),('Emission Color',rgb),('Emission Strength',glow)]:
        bs.inputs[k].default_value=v
    materials.append(m)
    return len(materials)-1
hull=finish('Baltic blue','718492',.51,.22)
upper=finish('Mist grey','929FA5',.46,.24)
shade=finish('Dazzle','253341')
deck=finish('Non-slip','35424A',.76,.13)
trim=finish('Gunmetal','17212B')
iron=finish('Satin steel','7C8B91',.29,.72)
ivory=finish('Stencils','E2DFCB',.68,.05)
gold=finish('Signal orange','BC6230',.47,.14)
red=finish('Oxide','842F29')
glass=finish('Bridge','102733',.15,.54,.3)
lit=finish('Watch','FFD6A0',.3,.1,1.6)
lamp=finish('Flood','C0ECFF',.2,.1,4)
port=finish('Port','FF3821',.3,0,4)
star=finish('Starboard','49FFBA',.3,0,3)
verts=[];faces=[];ids=[]
def poly(points,c):
    faces.append(tuple(range(len(verts),len(verts)+len(points))))
    ids.append(c);verts.extend(points)
def loft(rows,c,caps=True):
    if caps: poly(rows[0][::-1],c);poly(rows[-1],c)
    for a,b in zip(rows,rows[1:]):
        for j in range(len(a)):poly([a[j-1],a[j],b[j],b[j-1]],c)
def slab(x,y,z,w,d,h,c,w2=None,d2=None,shift=0,cut=.04):
    def ring(z,w,d,sy):
        a=w/2;b=d/2;k=min(a*.88,b*.88,cut)
        return [(x+i,y+j+sy,z) for i,j in [(-a+k,-b),(a-k,-b),(a,-b+k),(a,b-k),(a-k,b),(-a+k,b),(-a,b-k),(-a,-b+k)]]
    loft([ring(z,w,d,0),ring(z+h,w2 or w,d2 or d,shift)],c)
def rod(a,b,r,c,n=8,top=None):
    a,b=V(a),V(b);u=(b-a).normalized()
    v=u.orthogonal().normalized();w=u.cross(v)
    loft([[tuple(p+radius*(v*cos(2*pi*j/n)+w*sin(2*pi*j/n))) for j in range(n)] for p,radius in [(a,r),(b,top or r)]],c)
def drum(x,y,z,r,h,c,n=16,r2=None):rod((x,y,z),(x,y,z+h),r,c,n,r2)
def mark(word,loc,size,ang,c):
    font=bpy.data.curves.new(word,'FONT');font.body=word;font.size=size;font.align_x='CENTER';font.align_y='CENTER'
    font.extrude=.006;font.space_character=1.1
    obj=bpy.data.objects.new(word,font);scene.collection.objects.link(obj)
    obj.location=loc;obj.rotation_euler=(pi/2,0,ang)
    font.materials.append(materials[c])
    bpy.context.view_layer.objects.active=obj;obj.select_set(True)
    bpy.ops.object.convert(target='MESH')
    obj.select_set(False)
    return obj
def assemble(name):
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces)
    for material in materials:mesh.materials.append(material)
    for f,c in zip(mesh.polygons,ids):f.material_index=c
    bm=bmesh.new();bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=.0002)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
    bm.to_mesh(mesh);bm.free()
    ob=bpy.data.objects.new(name,mesh);scene.collection.objects.link(ob)
    verts.clear();faces.clear();ids.clear()
    return ob
# Hull stations, with a raised sheer and a hard chine.
stations=[(-35,5.4),(-30,5.95),(-21,6.35),(-12,6.65),(8,6.65),(15,6.28),(21,5.48),(26,4.23),(30,2.86),(34,1.11),(36,.09)]
def sheer(y):return 4.05+max(y-12,0)**2*.0027
def section(y,w,s):
    return [(s*w*k,y-f*(max(0,y-12)/24)**3,h) for k,h,f in [(.42,-3.6,5),(.79,-2.7,3.8),(.93,-.18,2.7),(.942,.35,2.3),(1,2.38,1),(.969,sheer(y),0)]]
for (y,w),(Y,W) in zip(stations,stations[1:]):
    for s in (-1,1):
        a,b=section(y,w,s),section(Y,W,s)
        for j,c in enumerate([red,red,trim,hull,hull]):
            poly([a[j],b[j],b[j+1],a[j+1]],c)
        poly([a[-1],b[-1],(0,Y,sheer(Y)),(0,y,sheer(y))],deck)
        poly([a[0],b[0],(0,Y,-3.6),(0,y,-3.6)],red)
        if y<30:
            for i in range(2):
                p,q=a[-1],b[-1]
                line=lambda k,h:((p[0]+(q[0]-p[0])*k)*.966,y+(Y-y)*k,p[2]+(q[2]-p[2])*k+h)
                rod(line(0,.51+i*.43),line(1,.51+i*.43),.024,iron,5)
            for i in range(math.ceil((Y-y)/2.4)):
                k=i/math.ceil((Y-y)/2.4);rod(line(k,0),line(k,.96),.032,iron,6)
for y,w in [stations[0],stations[-1]]:poly(section(y,w,1)+section(y,w,-1)[::-1],hull)
for s in (-1,1):
    for start,length,c in [(-8.16,1.53,shade),(-6.63,.48,gold),(-6.15,.34,shade),(-5.81,.12,ivory)]:
        for lo,hi,x0,x1 in [(.35,2.38,.942,1),(2.38,4.05,1,.969)]:
            poly([(s*(6.65*k+.015),start+dy+h*.84,h) for h,k,dy in [(lo,x0,0),(lo,x0,length),(hi,x1,length),(hi,x1,0)]],c)
    digits=mark('09',(s*6.588,5.2,3.13),1.43,s*pi/2,ivory)
    digits.rotation_euler.x=pi/2-.123
    mark('VANTA',(s*6.68,-.2,2.02),.78,s*pi/2,ivory)
    for y in (-10,-8,-6,-4,-2,0,2,8):
        rod((s*6.58,y,3.44),(s*6.65,y,3.44),.126,trim,10)
    for y in (-30,-24,-14,11,18,24,29):
        x=s*(4.92 if y<18 else 4 if y==18 else 2)
        for t in [-.24,.24]:
            drum(x,y+t,sheer(y),.156,.36,trim);drum(x,y+t,sheer(y)+.35,.2,.06,iron)
mark('VANTA   /   KESTREL',(0,-35.03,2.66),.82,0,ivory)
# Faceted citadel, stepped bridge and armoured flybridge.
slab(0,-3,4,11.63,26,3.48,hull,10.1,24,-.2,1.15)
slab(0,3,7.46,9.94,11.65,2.31,upper,8.9,10.6,0,1.1)
slab(0,3.45,9.74,11.08,9.9,.32,trim,cut=1.28)
slab(0,3.45,10,10.35,8.88,1.47,glass,11.14,9.66,0,1.44)
slab(0,3.45,11.45,11.63,10.06,.32,upper,cut=1.5)
slab(0,3.45,11.76,10.1,8.86,.16,trim,cut=1.42)
for i in range(-4,5):
    rod((i*.91,7.9,10),(i*1.02,8.3,11.47),.067,iron)
for s in (-1,1):
    for j in range(-3,4):rod((s*5.19,3.45+j*.99,10),(s*5.59,3.45+j*1.11,11.45),.066,iron)
    for y in (-12,-8,-4,0,4,7):
        slab(s*5.52,y,5.23,.15,2.2,1.25,trim,shift=0)
        for i in range(5):slab(s*(5.68-i*.042),y,5.28+i*.24,.14,2.14,.087,iron)
    slab(s*5.51,6,11.79,.45,.65,.092,trim)
    drum(s*5.55,6,11.88,.169,.27,shade,16)
    drum(s*5.55,6,11.94,.176,.135,star if s>0 else port,16)
    drum(s*5.55,6,12.12,.194,.055,iron,16)
    # Lipped frames and a catwalk around the sensor tower.
    for y in [-.2,1.18,2.56,3.94,5.32,6.70]:
        rod((s*4.98,y,11.79),(s*4.98,y,12.59),.029,iron,6)
    for z in [12.17,12.58]:
        rod((s*4.98,-.2,z),(s*4.98,6.70,z),.024,iron,6)
        rod((s*4.98,6.70,z),(s*3.46,7.88,z),.024,iron,6)
    for i in range(5):
        slab(s*3.63,2.12+.44*i,11.91,.94,.34,.087,iron)
    for y in [-.7,2.81,5.5]:
        slab(s*5.53,y,11.55,.19,.53,.091,trim)
    # Small intake baffles, access door, grab rail and sealed hatch latches.
    for j in range(7):
        z=12.55+j*.204
        slab(s*1.56,3.61-j*.068,z,.63,.117,.079,trim)
    for j in range(13):
        x=s*(2.83-j*.079)
        rod((x,-.84,12.25+j*.4),(x,-.35,12.25+j*.4),.024,iron,6)
    rod((s*2.84,-.84,12.23),(s*1.84,-.84,17.1),.032,iron)
    rod((s*2.84,-.35,12.23),(s*1.84,-.35,17.1),.032,iron)
    for y in (1.3,5.7,-14,-8):
        slab(s*5.74,y,5.29,.43,.51,.11,trim)
        slab(s*5.87,y,5.20,.15,.33,.084,lit)
    for y in (-2,6):
        rod((4*s,y,11.8),(4.62*s,y,15),.045,trim)
    letters=mark('VANTA',(s*4.852,3,8.18),.86,s*pi/2,shade)
    letters.rotation_euler.x=pi/2-.221
    # Walkway lights on the edge of the house, shielded from the bridge.
    for y in (-12.9,-6.4,-1.4,8):
        slab(s*5.025,y,7.34,.29,.55,.15,trim)
        slab(s*5.12,y,7.323,.11,.38,.05,lit)
    # Recessed life raft canisters and retaining bands along the aft house.
    for y in (-14.3,-12.42,-10.54):
        x=s*5.49
        rod((x,y-.77,7.98),(x,y+.77,7.98),.347,upper,14)
        for dy in (-.54,.54):
            rod((x,y+dy-.064,7.98),(x,y+dy+.064,7.98),.364,trim,14)
            slab(x,y+dy,7.14,.5,.107,.61,iron)
    # Fit the catwalk lights to the solid sill, inside its chamfered ends.
    # The lens sits below the lip, with two end caps and a dark mounting pad.
    for y in (.94,3.45,5.96):
        slab(s*5.55,y,9.79,.089,.55,.21,shade)
        slab(s*5.60,y,9.91,.21,.51,.078,iron)
        slab(s*5.616,y,9.84,.127,.346,.073,lit)
        for dy in (-.21,.21):
            slab(s*5.62,y+dy,9.814,.159,.07,.103,trim)
            rod((s*5.69,y+dy,9.86),(s*5.707,y+dy,9.86),.018,iron,6)
    for j in range(7):
        slab(s*(6.63-j*.025),-11.9,2.45+j*.206,.099,.26 if j%2 else .45,.054,ivory)
    for j in range(4):
        slab(4.85*s,-18.47-j*.94,4.16,.5,.62,.17,iron)
    for j in range(3):
        slab(4.82*s,10.9+1.95*j,4.2,.69,1.75,.33,hull)
        slab(4.82*s,10.9+1.95*j,4.53,.71,1.77,.065,iron)
    for k in range(4):
        slab(s*4.74,1.1+k*1.27,8.95,.24,.9,.43,glass)
# Integrated mast, two radomes, antenna arrays and paired exhausts.
slab(0,1,11.86,5.6,5.52,6.37,hull,2.98,2.79,-.81,.69)
slab(0,.2,17.85,3.9,3.65,.37,shade)
slab(0,.2,18.22,2.9,2.72,1.49,upper,2.45,2.1)
slab(0,3.24,13.65,3.45,.16,2.19,shade,3.12,.16,-.75)
slab(0,3.25,13.69,3.21,.18,2.04,iron,2.94,.18,-.7)
for j in range(7):
    slab(0,3.34-j*.097,13.83+j*.28,3.14-.037*j,.04,.025,trim)
for k in (-1,1):
    rod((k*1.77,3.29,13.38),(k*1.59,2.40,16.05),.041,iron)
    for j in range(5):
        slab(k*1.69,3.3-.17*j,13.55+.52*j,.24,.15,.075,trim)
    # Under-bridge floodlight housings and access panels.
    x=k*2.62
    slab(x,8.69,9.52,.86,.47,.21,shade)
    slab(x,8.92,9.51,.64,.062,.116,lit)
    slab(x,8.93,9.63,.93,.16,.07,iron)
    for j in range(2):
        z=7.72+j*.92
        rod((x-.68,8.81-j*.21,z),(x+.68,8.81-j*.21,z),.026,iron)
for j in range(3):
    slab(0,8.75-j*.068,8.02+j*.3,2.49,.127,.23,shade)
    slab(0,8.82-j*.068,8.16+j*.3,2.55,.105,.061,iron)
for s in (-1,1):
    slab(2.52*s,.5,13.52,.14,2.97,2.39,trim)
    for j in range(8):slab(2.61*s,.45,13.72+j*.23,.06,2.72,.052,iron)
    rod((s*1.09,0,17),(s*5.04,0,17),.125,trim)
    rod((s*1.09,0,15.56),(s*4.68,0,17),.085,iron)
    rod((s*4.72,0,16.86),(s*4.72,0,21.05),.045,iron,6,.019)
    drum(4.46*s,0,17.12,.13,.18,port if s<0 else star)
    drum(3.06*s,-4.7,7.47,1.14,2.51,shade)
    for j in range(6):
        a=j*pi/12;b=(j+1)*pi/12
        drum(s*3.06,-4.7,9.98+1.24*sin(a),1.24*cos(a),1.24*(sin(b)-sin(a)),ivory,20,max(.006,1.24*cos(b)))
    slab(2.34*s,-9,7.41,4.23,5.54,4.44,hull,3.12,4.3,-1.12,.61)
    slab(2.34*s,-10.1,11.81,3.26,4.36,.86,trim,3.13,3.99,-.23,.45)
    slab(2.34*s,-9.95,11.45,3.41,4.64,.35,shade,cut=.52)
    for j in range(3):drum(2.34*s,-11.56+j*1.22,12.62,.54,.29,shade)
    for j in range(10):slab(s*(4.49-.04*j),-9.36-.09*j,8+j*.28,.1,3.14,.13,shade)
    # Rear countermeasure pods and service cradles.
    slab(4.5*s,-14.04,7.46,1.12,1.34,1.44,shade)
    for j in range(6):
        y=-14.47+(j%3)*.41
        rod((s*4.45,y,8.55+j//3*.36),(s*5.32,y,9.46+j//3*.36),.17,iron)
drum(0,.2,19.63,.54,.66,trim)
drum(0,.2,20.22,.22,3.67,iron,10,.09)
drum(0,.2,23.89,.15,.2,port)
drum(0,.2,20.26,.73,.31,shade)
# Foredeck launcher. The centre starboard hatch has its own hinge pivot.
def bore_slab(index,top=True):
    # Replace the octagonal slab cap with a ring around the active well.
    # Match the circle to the Y scale baked into the hull below.
    face=faces.pop(index)
    c=ids.pop(index)
    corners=[verts[i] for i in face]
    if not top:corners.reverse()
    def angle(p):return math.atan2(1.2*(p[1]-14.28),p[0]-.76)
    for i,p in enumerate(corners):
        q=corners[i-1]
        a,b=angle(q),angle(p)
        if b<a:b+=2*pi
        n=math.ceil((b-a)*48/(2*pi))
        inner=[(.76+.46*cos(t),14.28+.46*sin(t)/1.2,p[2])
               for t in (a+(b-a)*k/n for k in range(n+1))]
        poly([q,p,inner[-1]],c)
        for u,v in zip(inner,inner[1:]):poly([q,v,u],c)
def collar(r,z,R,Z,c):
    loft([[(.76+rad*cos(j*pi/32),14.28+rad*sin(j*pi/32)/1.2,h)
           for j in range(64)] for rad,h in [(r,z),(R,Z)]],c,False)
slab(0,14.3,4.12,7.46,6.21,1.36,shade,6.67,5.74,0,.5)
bore_slab(len(faces)-9)
# Bevelled covers, captive fasteners, anti-slip centre panel and latch pockets.
# Static covers are made before the hull proportions are baked.
def cover(x,y,z,sy):
    slab(x,y,z,1.344,1.74*sy,.057,hull,1.313,1.71*sy,cut=.087)
    slab(x,y,z+.057,1.261,1.65*sy,.018,iron,1.228,1.62*sy,cut=.095)
    slab(x,y,z+.075,1.19,1.58*sy,.009,shade,cut=.116)
    slab(x,y,z+.084,1.162,1.55*sy,.017,hull,1.132,1.52*sy,cut=.11)
    slab(x,y,z+.101,.798,1.102*sy,.009,deck,cut=.132)
    slab(x,y,z+.11,.761,1.065*sy,.012,hull,cut=.125)
    for s in [-1,1]:
        slab(x+s*.469,y,z+.101,.071,1.19*sy,.036,upper,.042,1.08*sy,cut=.02)
        for t in [-1,1]:
            u=x+s*.498;v=y+t*.645*sy
            drum(u,v,z+.101,.053,.008,trim,12)
            drum(u,v,z+.109,.036,.024,iron,6)
            drum(u,v,z+.133,.016,.003,shade,6)
        slab(x+s*.276,y+.645*sy,z+.101,.218,.104,.007,trim)
        rod((x+s*.203,y+.645*sy,z+.109),(x+s*.349,y+.645*sy,z+.109),.014,iron)
    # Amber and black hazard band along the release edge.
    slab(x,y-.676*sy,z+.101,.72,.087*sy,.004,trim)
    for k in range(-3,4):
        poly([(x+k*.09+i,y+(j-.676)*sy,z+.107) for i,j in
              [(-.045,-.033),(.004,-.033),(.045,.033),(-.004,.033)]],gold)
for i in range(4):
    for j in range(3):
        x=(i-1.5)*1.52;y=12.55+1.73*j
        slab(x,y,5.47,1.45,1.64,.13,trim)
        if i==2 and j==1:
            bottom=len(faces)-10
            bore_slab(bottom+1)
            bore_slab(bottom,False)
            collar(.589,5.6,.576,5.637,iron)
            collar(.576,5.637,.517,5.637,iron)
            collar(.517,5.637,.485,5.637,gold)
            collar(.485,5.637,.445,5.605,trim)
            collar(.445,5.605,.41,4.125,trim)
            for k in range(4):
                collar(.442-k*.006,5.585-.2*k,.42-k*.006,5.56-.2*k,iron)
            for k in range(8):
                a=k*pi/4
                rod((x+.414*cos(a),y+.345*sin(a),4.15),
                    (x+.442*cos(a),y+.368*sin(a),5.57),.023,iron,8)
            for k in range(16):
                a=k*pi/8
                drum(x+.556*cos(a),y+.46*sin(a),5.625,.024,.014,shade,6)
            for s in [-1,1]:
                slab(x+s*.618,y,5.6,.1,1.35,.028,iron)
                slab(x+s*.618,y,5.628,.074,1.28,.009,shade)
                for k in range(6):
                    drum(x+s*.618,y+.18*k-.45,5.637,.029,.009,trim,12)
                    drum(x+s*.618,y+.18*k-.45,5.646,.019,.006,gold,12)
                for k in (-1,1):
                    slab(x+s*.408,y+k*.606,5.6,.301,.126,.036,shade)
                    rod((x+s*.295,y+k*.606,5.64),(x+s*.517,y+k*.606,5.64),.028,iron,12)
                rod((x+s*.29,y-.753,5.72),(x+s*.62,y-.753,5.72),.092,shade,24)
                for dx in (.31,.53,.61):
                    rod((x+s*dx,y-.753,5.72),(x+s*(dx+.026),y-.753,5.72),.098,iron,24)
        else:
            cover(x,y,5.622,1/1.2)
            label=mark('%02d'%(1+i+4*j),(x,y,5.745),.326,pi,upper)
            label.rotation_euler.x=0
            for s in [-1,1]:
                rod((x+s*.22,y-.735,5.69),(x+s*.62,y-.735,5.69),.063,shade,12)
                rod((x+s*.31,y-.735,5.69),(x+s*.53,y-.735,5.69),.079,iron,12)
# Forward gun, aft landing circle and perimeter net.
drum(0,22.1,4.26,2.4,.59,trim,24)
slab(0,22,4.84,4.82,5.07,2.58,upper,3.04,3.41,-.45,.95)
slab(0,24,5.5,1.05,.69,1.56,trim)
rod((0,23.9,6.39),(0,30.24,7.21),.21,shade,12,.099)
rod((0,29.91,7.17),(0,30.53,7.25),.14,trim,12)
rod((0,30.53,7.25),(0,30.55,7.25),.09,shade,12)
for i in range(4):
    y=24.94+i*.69
    z=6.39+(y-23.9)*.13
    rod((0,y,z),(0,y+.095,z+.012),.209-i*.018,iron,16)
for side in [-1,1]:
    for j in range(3):
        slab(2.37*side,21.04+j*.68,5.17,.052,.46,.34,shade)
        slab(2.41*side,21.04+j*.68,5.45,.073,.5,.053,iron)
    rod((side*2.23,20.43,5.49),(side*1.62,20.19,7.19),.036,iron)
    slab(side*1.05,22.19,7.39,.59,.98,.083,shade)
    slab(side*1.05,22.19,7.46,.47,.85,.055,hull)
drum(0,22.1,4.64,2.48,.075,iron,32)
for j in range(24):
    a=pi*j/12
    drum(2.37*cos(a),22.1+2.37*sin(a),4.71,.06,.13,iron,6)
for j in range(56):
    a=j*pi/28;b=(j+1)*pi/28
    rod((4.36*cos(a),-25.42+4.36*sin(a),4.06),(4.36*cos(b),-25.42+4.36*sin(b),4.06),.068,ivory,6)
for s in (-1,1):
    slab(s*1.21,-25.42,4.06,.38,4.06,.028,gold)
    slab(s*5.03,-25.42,4.06,.095,14.06,.025,ivory)
    for j in range(5):slab(s*4.6,-31.25+j*2.86,4.07,.2,.21,.049,lamp)
slab(0,-25.42,4.06,2.51,.38,.028,gold)
slab(0,-15.99,4.09,7.54,.14,3.06,trim)
for j in range(12):slab(0,-16.1,4.22+j*.235,7.27,.09,.172,hull)
# Foredeck equipment, anchor pockets, vents, handrails and rescue boats.
rubber=finish('RIB fender','24292A',.81,.03)
bronze=finish('Corten','654737',.7,.43)
navy=finish('Shadow','101923',.64,.15)
for s in (-1,1):
    # Against the taper of the bow
    p=V((s*3.71,27.49,3.08));axis=V((s*.91,.29,.09))
    rod(p,p+axis*.17,.56,hull,20)
    rod(p+axis*.17,p+axis*.19,.43,navy,20)
    a=p+axis*.27
    rod(a+V((0,0,.15)),a+V((0,0,-.83)),.106,iron)
    for k in (-1,1):
        end=a+V((-.14*s*k,.42*k,-.36))
        rod(a+V((0,0,-.72)),end,.091,trim)
        rod(end,end+V((0,0,.31)),.14,iron,6,.015)
    drum(1.46*s,27.1,4.65,.5,.46,shade)
    drum(1.46*s,27.1,5.1,.36,.29,iron)
    drum(1.46*s,27.1,5.39,.49,.12,trim)
    for j in range(13):
        y=27.48+j*.26
        rod((1.52*s,y,sheer(y)+.079),(1.52*s,y+.21,sheer(y)+.1),.079,bronze,6)
    for j in range(9):
        y=-14.92+j*2.82
        rod((s*5.68,y,7.33),(s*5.68,y,8.48),.033,iron)
        for z in (7.94,8.46):
            rod((s*5.68,y,z),(s*5.68,y+2.82,z),.022,iron)
    # Catwalk, supports and signal lamps under the bridge.
    slab(s*5.14,3.2,9.43,1.37,8.71,.17,shade)
    for y in [-.96,.43,1.82,3.21,4.6,5.99,7.38]:
        rod((s*4.8,y,8.61),(s*5.79,y,9.44),.061,hull)
        rod((s*5.8,y,9.54),(s*5.8,y,10.46),.026,iron)
    for z in (10.03,10.46):rod((s*5.8,-.96,z),(s*5.8,7.38,z),.025,iron)
    for y in (-11.2,-7.9,-4.5,-1.2,2.3,5.9,8.1):
        slab(s*5.68,y,4.32,.18,.88,1.78,shade)
        slab(s*5.79,y,4.44,.071,.68,1.55,upper)
        rod((s*5.82,y,5.61),(s*5.86,y,5.61),.132,trim)
        rod((s*5.875,y-.13,5.1),(s*5.875,y+.14,5.1),.034,trim)
        for z in [4.61,5.73]:slab(s*5.835,y+.353,z,.07,.115,.134,iron)
    # A pair of recessed fast boats with davits and grab ropes.
    for y in (-6.44,-2.63):
        slab(4.65*s,y,7.44,.25,.28,2.17,iron)
        rod((4.65*s,y,9.53),(6.03*s,y,9.79),.095,hull)
        rod((6.03*s,y,9.79),(5.55*s,y,8.08),.024,trim)
    for k in (-1,1):
        x=s*(5.4+.68*k)
        rod((x,-7.1,7.82),(x,-2.75,7.82),.231,rubber,12)
        rod((x,-2.75,7.82),(s*5.4,-1.66,8.21),.23,rubber,12)
        for y in (-6.5,-5.1,-3.55):
            rod((x,y,7.82),(x,y+.105,7.82),.24,upper,12)
    slab(s*5.39,-4.66,7.49,1.26,4.47,.37,gold,cut=.28)
    slab(s*5.39,-5.1,7.81,.63,.84,.77,upper)
    slab(s*5.39,-4.83,8.55,.64,.25,.28,glass)
    slab(5.4*s,-7.07,7.52,.67,.55,.86,trim)
    # Mast stays, receiver posts, yardarm and navigation radar.
    for z in [14.1,16.05,18.55]:
        rod((s*1.2,1,z),(s*3.19,1,z),.063,iron)
        drum(s*3.14,1,z,.11,.64,ivory)
        drum(s*3.14,1,z+.64,.025,.88,trim)
    for y in (-13,7.46):
        rod((s*1.13,.23,18.28),(s*4.36,y,11.94 if y>0 else 7.6),.015,trim,5)
    rod((s*.1,.2,22.92),(s*4.59,0,17.1),.021,trim)
    rod((s*4.1,1,11.9),(s*4.6,1,16.47),.057,iron,8,.024)
    # Repeated panels, scuppers, deck lights and emergency floats.
    for y in (-27,-23,-19,-15.4,12.4):
        x=(5.77 if y<-24 else 6.08)*s
        slab(x,y,4.1,.41,1.1,.47,hull)
        slab(x,y,4.57,.43,1.14,.055,iron)
    for y in (-17,-1.8,8.45):
        x=5.9*s
        for j in range(14):
            a=j*pi/7;b=a+pi/7
            rod((x,y+.305*cos(a),4.93+.305*sin(a)),(x,y+.305*cos(b),4.93+.305*sin(b)),.073,ivory if j%4==0 else gold)
    for y in [-12.62,-10.84,7.42]:
        for k in (-1,1):
            rod((s*5.99,y+k*.24,4.12),(s*5.37,y+k*.24,7.53),.036,iron)
        for j in range(11):
            x=s*(5.95-j*.054)
            rod((x,y-.24,4.36+j*.28),(x,y+.24,4.36+j*.28),.025,iron)
# Bow jackstaff, electronic sensor balls and bridge wipers.
rod((0,35,5.44),(0,35,8.08),.042,iron,8,.024)
drum(0,35,8.08,.082,.09,lamp)
for x in (-3.3,3.3):
    drum(x,5.69,11.82,.58,.54,shade)
    drum(x,5.69,12.36,.45,.48,upper)
    drum(x,5.69,12.84,.45,.28,upper,16,.19)
    rod((x,6.07,12.6),(x,6.16,12.6),.179,glass)
for x in [-3.46,-2.09,-.69,.69,2.09,3.46]:
    rod((x,7.88,11.73),(x,7.88,12.61),.027,iron)
for z in [12.17,12.58]:rod((-3.46,7.88,z),(3.46,7.88,z),.024,iron)
for j in range(-3,4):
    x=j*.94+.37
    slab(x,8.33,11.39,.39,.21,.12,trim)
    rod((x,8.42,11.37),(x,8.42,11.26),.044,iron,8)
    rod((x,8.26,11.28),(x-.27,8.015,10.37),.025,trim)
    rod((x-.54,8.015,10.37),(x+.04,8.015,10.37),.021,trim)
# Forecastle fairleads, hawse pipes, edge beading, bow draft numerals and
# a pair of reels. Keep the outside walkways clear around the launch cells.
for s in [-1,1]:
    for (y,w),(Y,W) in zip(stations,stations[1:]):
        rod((s*w*.97,y,sheer(y)-.041),(s*W*.97,Y,sheer(Y)-.041),.063,iron)
        if y>14 or y<-17:
            for f in [.18,.76]:
                x=s*(w+(W-w)*f)*.966
                u=y+(Y-y)*f
                slab(x,u,sheer(u)-.15,.12,.63,.17,trim)
                slab(x,u,sheer(u),.14,.69,.07,iron)
    for j in range(6):
        slab(5.48*s,18.03,4.24+j*.15,.06,.72 if j%2==0 else .4,.03,iron)
    x=4.29*s
    for y in (18.59,19.48):
        rod((x,y,4.23),(x,y,4.88),.083,iron)
        rod((x,y,4.83),(x,y+.05,4.83),.43,trim,20)
    for j in range(12):
        rod((x,18.65+.07*j,4.83),(x,18.71+.07*j,4.83),.342,bronze,16)
    for y in [12.2,14.2,16.2]:
        slab(s*3.62,y,4.53,.15,1.33,.32,trim)
        for j in range(3):
            slab(s*3.68,y,4.59+j*.1,.09,1.26,.038,iron)
    for y in [-30,-22,-19,18,24]:
        x=s*(5.69 if y<0 else (5.42 if y==18 else 4.26))
        rod((x,y,4.23),(x,y,4.99),.044,trim)
        drum(x,y,4.92,.083,.13,lit)
# Aft lattice communications tower with cross braces and a maintenance ladder.
def truss(k,j,n):
    return (k*(1.28-.16*n),-13.65+j*(.99-.12*n)-n*.077,7.45+n*1.52)
for k in [-1,1]:
    for j in [-1,1]:
        rod(truss(k,j,0),truss(k,j,5),.089,iron,8,.05)
        for n in range(5):
            rod(truss(k,j,n),truss(-k,j,n+1),.034,hull,6)
            rod(truss(k,j,n),truss(k,-j,n+1),.034,hull,6)
            if k>0:rod(truss(k,j,n),truss(-k,j,n),.042,trim)
    rod((k*.25,-12.56,7.51),(k*.25,-13.63,15.04),.035,iron)
    rod((k*1.12,-14.03,15.22),(k*1.48,-14.03,18.3),.038,iron,6,.014)
    rod((k*.48,-14,15.17),(k*4.44,-18.8,4.89),.015,trim,5)
    # Twin insulated whips aft, flight deck safety nets folded over the rail.
    rod((k*4.77,-33,4.06),(k*5.01,-33,9.33),.053,iron,6,.012)
    for j in range(10):
        y=-31.6+j*1.29
        for h in [0,.225,.45]:
            rod((k*(5.91+h),y,4.06-h*.48),(k*(5.91+h),y+1.29,4.06-h*.48),.021,iron,5)
        rod((k*5.65,y,4.1),(k*6.36,y,3.84),.036,iron)
    # Paired forward shield, access rails and signal yards.
    for dy in [-1,1]:
        rod((k*.89,dy*.65,19.37),(k*3.19,dy*.65,19.45),.091,iron)
        rod((k*1.41,dy*.65,18.4),(k*3.11,dy*.65,19.45),.057,hull)
    rod((k*3.12,0,19.44),(k*3.28,0,22.7),.037,trim,6,.013)
    rod((k*3.14,0,19.51),(k*4.95,-12.06,7.92),.013,trim,6)
    for i in range(10):
        rod((k*4.62,-7.3-i*.47,11.61),(k*4.63,-7.3-i*.47,12.01),.029,iron)
    for z in [11.61,12.01]:rod((k*4.63,-7.3,z),(k*4.63,-11.54,z),.028,iron)
for i in range(24):
    y=-12.56-.044*i
    rod((-.25,y,7.68+i*.31),(.25,y,7.68+i*.31),.023,iron,6)
slab(0,-14.03,15.02,2.7,1.91,.17,shade)
drum(0,-14.03,15.19,.58,1.04,hull)
drum(0,-14.03,16.23,.84,.39,upper,20)
for n in range(6):
    a=n*pi/12
    drum(0,-14.03,16.62+.84*sin(a),.84*cos(a),.84*(sin(a+pi/12)-sin(a)),ivory,24,max(.003,.84*cos(a+pi/12)))
for k in [-1,1]:
    for x in [1.8,2.88,3.86]:
        drum(k*x,2.34,11.86,.104,.35,shade)
        rod((k*x,2.34,12.2),(k*x,2.34,14.2+.42*x),.035,iron,6,.015)
ob=assemble('Kestrel 09')
# Large surface markings use the same draw batches as the rest of the vessel.
bpy.ops.object.select_all(action='SELECT')
bpy.context.view_layer.objects.active=ob
bpy.ops.object.join()
# Longer hull, reduced topside height. Flight geometry remains in real metres.
for v in ob.data.vertices:
    v.co.y*=1.2
    if v.co.z>4:v.co.z=4+(v.co.z-4)*.9
ob.data.update()
# Bake short-range contact shadows into the mesh so the rails, deck fittings
# and bridge retain depth even beyond the player's small realtime shadow map.
from mathutils.bvhtree import BVHTree
def contact_shadows(obj):
    mesh=obj.data
    tree=BVHTree.FromPolygons([v.co for v in mesh.vertices],[p.vertices[:] for p in mesh.polygons])
    colors=mesh.color_attributes.new(name='Contact',type='BYTE_COLOR',domain='CORNER')
    mesh.color_attributes.active_color=colors
    samples=[]
    for j in range(16):
        a=j*2.39996
        r=math.sqrt((j+.5)/16)
        samples.append(V((r*cos(a),r*sin(a),math.sqrt(1-r*r))))
    for poly in mesh.polygons:
        if poly.material_index in [glass,lit,lamp,port,star]:
            for i in poly.loop_indices:colors.data[i].color=(1,1,1,1)
            continue
        n=poly.normal
        orient=n.to_track_quat('Z','Y')
        rays=[orient@u for u in samples]
        for i in poly.loop_indices:
            p=mesh.vertices[mesh.loops[i].vertex_index].co.lerp(poly.center,.04)+n*.017
            occ=0
            for ray in rays:
                dist=tree.ray_cast(p,ray,2.8)[3]
                if dist is not None:occ+=1/(1+dist*1.7)
            lum=max(.23,1.-.062*occ)
            colors.data[i].color=(lum,lum,lum,1)
contact_shadows(ob)
slab(0,0,0,5.54,.37,.52,shade)
slab(0,.196,.047,5.41,.047,.38,upper)
for i in range(-8,9):slab(i*.31,-.2,.038,.045,.087,.47,iron)
for x in [-2.61,2.61]:drum(x,0,.49,.029,.58,iron,6)
scanner=assemble('Scanner')
scanner.location=(0,.24,18.88)
# Authored locally around the aft pin, +Y extends toward the bow when shut.
cover(0,.904,-.019,1.)
slab(0,.904,-.041,1.266,1.599,.023,trim,cut=.104)
slab(0,.904,-.049,1.23,1.56,.009,shade,cut=.13)
# Recessed steel pressure plate, rubber seal and nested compression flanges.
# The underside is visible throughout the close-up.
def flange(r,z,R,Z,c):
    loft([[(rad*cos(j*pi/40),.904+rad*sin(j*pi/40),h) for j in range(80)]
          for rad,h in ((r,z),(R,Z))],c,False)
for r,z,R,Z,c in [
    (.561,-.048,.537,-.058,iron),(.537,-.058,.503,-.058,hull),
    (.503,-.058,.494,-.064,trim),(.494,-.064,.467,-.064,trim),
    (.467,-.064,.453,-.059,iron),(.453,-.059,.425,-.059,iron),
    (.425,-.059,.402,-.081,shade),(.402,-.081,.361,-.084,iron),
    (.361,-.084,.341,-.069,hull),(.341,-.069,.29,-.061,deck)]:
    flange(r,z,R,Z,c)
drum(0,.904,-.061,.291,.014,shade,64)
for k in range(20):
    a=k*pi/10
    drum(.519*cos(a),.904+.519*sin(a),-.064,.014,.008,trim,6)
    if k%2==0:
        drum(.382*cos(a),.904+.382*sin(a),-.089,.017,.009,shade,6)
rod((-.682,0,0),(.682,0,0),.055,iron,24)
for s in (-1,1):
    slab(s*.199,.118,-.052,.142,.355,.127,hull,cut=.028)
    rod((s*.109,0,0),(s*.289,0,0),.086,iron,24)
    for k in (.133,.24):
        rod((s*k,0,0),(s*(k+.018),0,0),.088,shade,24)
    rod((s*.66,0,0),(s*.698,0,0),.047,trim,6)
    for t in (-1,1):
        p=(s*.534,.904+t*.59,-.052)
        rod(p,(s*.323,.904+t*.402,-.052),.03,iron,8)
        slab(p[0],p[1],-.082,.112,.171,.034,hull)
        for h in (-.044,.044):
            drum(p[0],p[1]+h,-.091,.023,.013,iron,6)
    slab(s*.355,1.719,-.065,.148,.126,.15,iron)
    slab(s*.355,1.736,-.072,.089,.079,.01,trim)
    rod((s*.31,1.747,-.07),(s*.395,1.747,-.07),.017,gold,12)
for y in (.238,1.56):
    slab(0,y,-.06,.56,.091,.017,deck)
    for j in range(-2,3):
        poly([(j*.095+i,y+h,-.061) for i,h in
              [(-.043,-.036),(.002,-.036),(.043,.036),(-.002,.036)]],gold)
lid=assemble('CellHatch')
bpy.ops.object.select_all(action='DESELECT')
for word,loc,size,rot,col in [
    ('07',(0,.904,.105),.326,(0,0,pi),upper),
    ('07',(0,.904,-.062),.275,(0,pi,0),upper),
    ('V A N T A',(0,.739,-.062),.049,(0,pi,0),ivory)]:
    label=mark(word,loc,size,0,col)
    label.rotation_euler=rot
    label.select_set(True)
lid.select_set(True)
bpy.context.view_layer.objects.active=lid
bpy.ops.object.join()
contact_shadows(lid)
lid.location=(.76,(14.28-.753)*1.2,5.548)
# A separate, local-space flight mesh. The scene anchors it to the open cell.
def missile():
    # Continuous spun shell with inset joints and a smoke-grey ceramic nose.
    sections=[(-2.16,.144,trim),(-2.09,.17,iron),(-2.05,.198,trim),(-2.02,.213,iron),
        (-1.95,.216,shade),(-1.9,.219,upper),(-1.39,.222,iron),(-1.35,.222,ivory),
        (-1.24,.222,gold),(-1.19,.222,ivory),(-.48,.222,iron),(-.46,.222,ivory),
        (.31,.222,upper),(.34,.222,ivory),(.93,.222,gold),(.973,.222,ivory),
        (1.16,.222,trim),(1.18,.221,iron),(1.21,.22,shade)]
    for k in range(1,19):
        u=k/18
        sections.append((1.21+u*1.045,.22*(1-u*u*.944),shade if k<16 else iron))
    def point(a,r,h,z):return (r*cos(a)-h*sin(a),r*sin(a)+h*cos(a),z)
    rings=[[point(k*pi/20,r,0,z) for k in range(40)] for z,r,_ in sections]
    for j,ring in enumerate(rings[1:]):loft([rings[j],ring],sections[j][2],False)
    poly(rings[-1],iron)
    loft([rings[0], [point(k*pi/20,.125,0,-2.16) for k in range(40)],
          [point(k*pi/20,.087,0,-1.94) for k in range(40)]],trim,False)
    shell_faces=len(faces)
    for j in range(4):
        a=pi/4+pi*j/2
        def fin(r,h,z):return point(a,r,h,z)
        for base,tip,trail,lead in [(-1.94,.54,-2.035,-1.31),(-.46,.424,-.56,.57)]:
            def wing(r,z,b,w):
                return [fin(r,0,z),fin(r,-w,z+.21*b),fin(r,-w*.52,z+.87*b),
                        fin(r,0,z+b),fin(r,w*.52,z+.87*b),fin(r,w,z+.21*b)]
            loft([wing(.207,base,lead-base,.023),wing(tip,trail,.205,.008)],upper)
            loft([wing(tip-.038,trail+.012,.244,.011),wing(tip+.002,trail,.202,.009)],trim)
        rod(fin(.212,0,-1.88),fin(.212,0,-1.29),.047,iron,10,.026)
        rod(fin(.219,.037,-1.33),fin(.219,.037,.94),.009,upper,6)
        for k in range(3):
            z=.74+k*.038
            poly([fin(.223,h,z+dz) for h,dz in [(-.032,0),(.032,0),(.032,.015),(-.032,.015)]],trim)
    flight=assemble('Flight')
    for face in list(flight.data.polygons)[:shell_faces]:
        face.use_smooth=True
    for v in flight.data.vertices:
        v.co.x*=.55
        v.co.y*=.55
        v.co.z*=.66
    flight.location=(.76,17.136,5.488)
missile()
scene.render.fps=30
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.region_3d.view_distance=83
        area.spaces.active.region_3d.view_rotation=V((1,-1,.47)).to_track_quat('Z','Y')
        area.spaces.active.shading.color_type='MATERIAL'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(folder/'Kestrel.blend'))
out=folder/'Kestrel.glb'
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',export_yup=True,export_tangents=False,export_vertex_color='ACTIVE')
target=folder.parents[1]/'assets/models/kestrel.glb.gz'
target.write_bytes(gzip.compress(out.read_bytes(),compresslevel=9,mtime=0))
print('KESTREL',len(ob.data.polygons),'faces',tuple(ob.dimensions),target.stat().st_size)
