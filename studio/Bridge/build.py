"""SILENMARE / OSWO Mariner. Build with Blender -b --factory-startup -P build.py.
Draw in metres, X starboard, Y up, Z aft. Objects are separate at moving pivots.
The glTF has linear vertex paint and UV=(metal, roughness) for the deck shader.
"""
import bpy, math, gzip, json, pathlib, struct
from mathutils import Vector, Matrix
from math import sin, cos, pi, radians
here=pathlib.Path(__file__).resolve().parent
out=here.parents[1]/'assets/models/bridge.glb.gz'
if bpy.data.filepath or not bpy.app.background:
    raise RuntimeError('Use factory startup in background mode')
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.render.engine='CYCLES'
R=Matrix.Rotation
def rx(a): return R(a,3,'X')
def ry(a): return R(a,3,'Y')
def rz(a): return R(a,3,'Z')
I=Matrix.Identity(3)
B=rx(pi/2)
def rgb(h):
    def linear(n): return n/12.92 if n<=.04045 else ((n+.055)/1.055)**2.4
    return tuple(linear(int(h[i:i+2],16)/255) for i in (0,2,4))
def stock(h,metal=.12,rough=.45): return rgb(h),metal,rough
paint=stock('465458',.32,.47)
enamel=stock('304046',.26,.43)
cast=stock('1f2a2f',.21,.53)
pad=stock('202426',.04,.67)
seal=stock('0c1215',.06,.73)
key=stock('363d40',.1,.41)
dark=stock('10191d',.15,.37)
inox=stock('acb5b4',.84,.28)
silver=stock('d0cfbf',.78,.22)
gun=stock('657276',.72,.34)
brass=stock('bf9255',.74,.32)
red=stock('cd5030',.19,.31)
ochre=stock('d89e56',.36,.38)
wood=stock('814b2e',.06,.39)
cream=stock('c2c1ac',.2,.42)
# Keep the working file readable in material preview.
mat=bpy.data.materials.new('Mariner | Satin metal and painted hardware')
if not mat.use_nodes:mat.use_nodes=True
nt=mat.node_tree
p=nt.nodes.get('Principled BSDF')
vc=nt.nodes.new('ShaderNodeVertexColor');vc.layer_name='Col';vc.location=(-580,360)
nt.links.new(vc.outputs['Color'],p.inputs['Base Color'])
tex=nt.nodes.new('ShaderNodeTexCoord');tex.location=(-820,-40)
split=nt.nodes.new('ShaderNodeSeparateXYZ');split.location=(-570,0)
nt.links.new(tex.outputs['UV'],split.inputs[0])
for i,name in enumerate(['Metallic','Roughness']): nt.links.new(split.outputs[i],p.inputs[name])
def section(name):
    global coll
    coll=bpy.data.collections.new(name);scene.collection.children.link(coll)
def start(name,loc=(0,0,0),orient=I,parent=None):
    global verts,faces,norms,colors,uvs,node
    verts=[];faces=[];norms=[];colors=[];uvs=[]
    node=name,parent,B@Vector(loc),(B@orient@B.inverted()).to_quaternion()
def finish():
    name,parent,position,rotation=node
    mesh=bpy.data.meshes.new(name+' | fabrication')
    mesh.from_pydata(verts,[],faces)
    mesh.materials.append(mat)
    col=mesh.color_attributes.new(name='Col',domain='POINT',type='FLOAT_COLOR')
    col.data.foreach_set('color',[c for v in colors for c in v])
    uv=mesh.uv_layers.new(name='Finish')
    uv.uv.foreach_set('vector',[v for l in mesh.loops for v in uvs[l.vertex_index]])
    mesh.polygons.foreach_set('use_smooth',[True]*len(faces))
    mesh.normals_split_custom_set_from_vertices(norms)
    mesh.update()
    obj=bpy.data.objects.new(name,mesh);coll.objects.link(obj)
    obj.parent=parent;obj.location=position
    obj.rotation_mode='QUATERNION';obj.rotation_quaternion=rotation
    return obj
def vertex(p,n,m,light):
    color,met,rough=m
    verts.append(tuple(B@p));norms.append(tuple(B@n.normalized()))
    colors.append(tuple(v*light for v in color)+(1.,));uvs.append((met,rough))
def skin(rows,n,cap=True):
    k=len(verts)-rows*n
    for i in range(rows-1):
        for j in range(n):
            a=k+j;b=k+(j+1)%n
            faces.append((a,b,b+n,a+n))
        k+=n
    if cap:
        base=k-(rows-1)*n
        faces.append(tuple(reversed(range(base,base+n))));faces.append(tuple(range(k,k+n)))
# Radiused chassis, with a second smaller radius on both rolled edges.
def box(x,y,z,w,h,d,m,r=.002,o=I,q=3):
    cen=Vector((x,y,z));r=min(r,w*.49,h*.49);b=min(d*.32,r*.62,.004)
    rows=[(-d/2,-1,0),(-d/2+b,0,1),(d/2-b,0,1),(d/2-b*.29,.707,.707),(d/2,1,0)]
    for zz,nz,nr in rows:
        inset=b if nr==0 else b*.29 if nz else 0
        for i in range(4):
            for j in range(q+1):
                a=(i+j/q)*pi/2;c=cos(a);s=sin(a)
                X=(w/2-r)*(1 if i in (0,3) else -1)+(r-inset)*c
                Y=(h/2-r)*(1 if i<2 else -1)+(r-inset)*s
                vertex(cen+o@Vector((X,Y,zz)),o@Vector((nr*c,nr*s,nz)),m,.71 if zz<0 else 1)
    skin(len(rows),4*(q+1))
def lathe(x,y,z,profile,m,o=I,n=36,knurl=0,cap=True):
    cen=Vector((x,y,z))
    for r,zz,nr,nz,*ao in profile:
        for j in range(n):
            a=j*2*pi/n;c=cos(a);s=sin(a)
            k=knurl*(1 if j%2==0 else -1)
            vertex(cen+o@Vector(((r+k)*c,(r+k)*s,zz)),o@Vector((nr*c-nr*s*k*n/r*.32,nr*s+nr*c*k*n/r*.32,nz)),m,(ao[0] if ao else 1)*(.69 if k<0 else 1))
    skin(len(profile),n,cap)
def cyl(x,y,z,r,d,m,o=I,n=32,k=0):
    b=min(.002,r*.15,d*.22);a=d/2
    lathe(x,y,z,[(r-b,-a,0,-1,.6),(r,-a+b,1,0,.78),(r,a-b,1,0),(r-b,a,0,1)],m,o,n,k)
def torus(x,y,z,r,t,m,o=I,n=64,q=8):
    lathe(x,y,z,[(r+t*cos(2*pi*j/q),t*sin(2*pi*j/q),cos(2*pi*j/q),sin(2*pi*j/q)) for j in range(q+1)],m,o,n,cap=False)
def rod(a,b,r,m,n=10):
    a=Vector(a);b=Vector(b);o=Vector((0,0,1)).rotation_difference(b-a).to_matrix()
    cyl(*((a+b)/2),r,(b-a).length,m,o,n)
def screw(x,y,z,r=.0045):
    cyl(x,y,z,r*1.2,.002,dark,n=12)
    cyl(x,y,z+.0016,r,.0026,gun,n=12)
    box(x,y,z+.0032,r*1.5,r*.28,.0008,seal,.0003,rz(22*x+6*y),1)
def corners(x,y,z,r=.0045):
    for i in [-1,1]:
        for j in [-1,1]:screw(i*x,j*y,z,r)
def knob(x,y,z,r):
    cyl(x,y,z,r*1.25,.007,seal)
    cyl(x,y,z+.004,r*1.12,.005,inox)
    cyl(x,y,z+.017,r,.027,key,n=56,k=.0011)
    cyl(x,y,z+.031,r*.86,.004,dark)
    cyl(x,y,z+.033,r*.68,.003,gun)
    box(x,y+r*.62,z+.035,.002,r*.65,.001,cream)
section('01 | Dash and framing')
start('Binnacle')
# Respect the 399 mm chamfers in the hull. The narrow rear of the console
# sits below the raked glass, with a wider counter in front of it.
box(.65,-.597,-.767,3.20,.52,.094,enamel,.018)
box(.65,-.358,-.801,3.20,.041,.133,pad,.015)
box(.65,-.338,-.812,3.20,.022,.082,wood,.01)
box(.65,-.34,-.744,3.20,.028,.069,pad,.01)
box(.65,-.353,-.711,3.20,.006,.006,brass,.002)
box(.65,-.789,-.636,3.36,.507,.192,cast,.023)
box(.65,-.563,-.53,3.36,.036,.033,pad,.013)
box(.65,-.63,-.531,3.34,.088,.022,enamel,.009)
for x in [-.88,-.327,.26,.88,1.42]:
    box(x,-.625,-.514,.325,.067,.016,seal,.008)
    for j in range(4):
        box(x,-.645+j*.013,-.504,.302,.005,.008,gun,.002)
    for s in [-1,1]:screw(x+s*.157,-.625,-.505,.0035)
# Lower service doors, raised kick rails and the nonslip sole below the wheel.
box(.65,-1.196,-.674,3.35,.747,.118,enamel,.018)
box(.65,-1.606,1.51,3.97,4.63,.07,pad,.68,rx(-pi/2),6)
box(.65,-.689,-.531,3.31,.026,.048,seal,.007)
for x in [-.807,-.327,.153,.633,1.113,1.593]:
    box(x,-.854,-.531,.461,.279,.024,seal,.012)
    box(x,-.854,-.518,.45,.266,.021,enamel,.012)
    box(x,-.854,-.506,.41,.222,.01,paint,.012)
    for s in [-1,1]:
        box(x-.191,-.854+s*.071,-.496,.042,.036,.015,gun)
        cyl(x-.192,-.854+s*.071,-.485,.008,.049,inox,rx(pi/2),10)
    cyl(x+.151,-.854,-.495,.028,.019,seal,n=22)
    cyl(x+.151,-.854,-.483,.023,.016,inox,n=22)
    box(x+.151,-.864,-.472,.012,.045,.01,cast,.005)
    for y in [-.966,-.742]:
        for z in [-.19,.19]:screw(x+z,y,-.503)
for x in [-.346,.346]:
    rod((x,-1.312,-.596),(x,-1.293,-.25),.021,gun)
    rod((x,-1.446,-.59),(x,-1.293,-.25),.012,gun)
rod((-.372,-1.293,-.25),(.372,-1.293,-.25),.023,inox,20)
for x in [-.19,.19]:
    cyl(x,-1.293,-.25,.029,.203,pad,ry(pi/2),16)
    for j in [-1,1]:cyl(x+.094*j,-1.293,-.25,.029,.012,brass,ry(pi/2),16)
for j in range(-19,20):
    box(j*.024,-1.562,.127,.015,.014,1.16,cast,.003,q=1)

box(.65,-.545,-.641,3.31,.021,.197,wood,.008)
# Single gasket and machined plinth supporting the three fitted modules.
box(0,-.503,-.665,.99,.071,.13,cast,.015)
box(0,-.531,-.665,1.003,.012,.145,seal,.005)
box(0,-.492,-.599,.977,.011,.004,gun,.002)
box(0,-.499,-.598,.939,.004,.004,seal,.001)
box(.65,-.541,-.536,3.32,.009,.008,brass,.006)
for i in range(6):
    x=(i-1.5)*.65
    # Inboard rubber seals and retainer hardware follow the raked frame.
    box(x,-.096,-.898,.061,1.101,.033,paint,.008,rx(-.198))
    box(x,-.096,-.879,.036,1.095,.012,enamel,.004,rx(-.198))
    for y in [-.24,.011,.26]:screw(x,y,-.871-(y+.096)*.2,.006)
for i in range(5):
    x=(i-1)*.65
    box(x,-.311,-.821,.286,.024,.055,seal,.009,rx(-.198))
    for j in range(-9,10):box(x+j*.014,-.31,-.794,.005,.021,.004,gun,.001,rx(-.198),1)
finish()
section('02 | Glass helm • 21 inch navigation display')
# Units are metres. The centre and two returns meet on the same sloped fascia.
pitch=rx(-.49)
alloy=stock('777f84',.76,.25)
graphite=stock('263037',.47,.39)
glass=stock('0a1015',.17,.2)
def housing(width,wing=0):
    box(0,-.013,-.055,width+.009,.269,.099,cast,.019)
    box(0,-.002,-.012,width+.004,.24,.025,alloy,.016)
    box(0,0,-.003,width,.233,.017,graphite,.014)
    box(0,.116,.001,width+.005,.009,.05,pad,.004)
    box(0,.111,.022,width-.018,.0017,.004,alloy,.0007)
    box(0,-.112,.004,width-.006,.008,.012,seal,.003)
    if wing:corners(width*.5-.011,.099,.006,.0024)
def keypad(x,y):
    cyl(x,y,.007,.012,.004,seal,n=24)
    cyl(x,y,.01,.0104,.003,alloy,n=24)
    cyl(x,y,.011,.0094,.002,graphite,n=24)
def grille(x,y,z,w,rows,step):
    for i in range(rows):
        v=y-i*step
        box(x,v,z,w,step*.69,.002,seal,.0014,q=2)
        box(x,v+step*.23,z+.0012,w-.002,step*.19,.0016,gun,.0005,rx(-.22),1)
start('Panel',(0,-.36,-.682),pitch)
housing(.564)
box(-.015,0,.005,.522,.216,.005,seal,.01)
box(-.015,0,.008,.518,.212,.003,glass,.009)
for s in [-1,1]:
    box(-.015,s*.099,.009,.505,.001,.001,graphite,.0004)
    box(-.015+s*.25,0,.009,.001,.198,.001,graphite,.0004)
box(.259,0,.006,.034,.206,.004,dark,.007)
for j in range(-1,2):
    y=.031+j*.035
    keypad(.259,y)
    cyl(.259,y,.013,.0087,.006,key,n=24)
knob(.259,-.066,.009,.012)
cyl(.259,.09,.009,.0027,.003,alloy,n=16)
panel=finish()
start('HelmMount',(0,-.484,-.352),rx(-.41))
cyl(0,0,-.15,.079,.245,paint)
for i in range(7):cyl(0,0,-.086-i*.014,.083,.009,pad)
cyl(0,0,-.05,.062,.074,gun)
mount=finish()
start('Wheel',parent=mount)
torus(0,0,0,.199,.017,pad,n=104,q=12)
torus(0,0,-.012,.193,.007,gun,n=96)
torus(0,0,.012,.189,.0014,wood,n=96)
for j in range(72):
    a=2*pi*j/72
    box(.187*cos(a),.187*sin(a),.012,.0016,.008,.0018,brass,.0006,rz(a),1)
for j in range(5):
    a=(j/5-.05)*2*pi;o=rz(a)
    for w,y,z,h,d,m in [(.034,.118,-.008,.148,.015,inox),(.018,.119,.0001,.119,.002,gun),(.008,.119,.001,.093,.002,seal),(.041,.179,0,.022,.021,gun)]:
        box(*(o@Vector((0,y,z))),w,h,d,m,min(w*.43,.009),o)
cyl(0,0,0,.074,.063,seal)
cyl(0,0,.031,.067,.016,inox)
cyl(0,0,.04,.048,.009,cast)
torus(0,0,.045,.041,.003,brass)
for j in range(8):screw(.056*cos(j*pi/4),.056*sin(j*pi/4),.04)
box(0,.198,0,.021,.039,.038,brass,.008)
cyl(.16,.117,.02,.018,.062,inox)
cyl(.16,.117,.063,.026,.05,wood,n=36)
cyl(.16,.117,.089,.021,.006,brass)
cyl(.16,.117,.092,.017,.004,dark)
wheel=finish()
wheel.scale=(.84,.84,.84)
section('03 | Port VHF and stainless pushbutton bank')
def wing(name,side):
    start(name,(side*.391,-.347,-.658),pitch@ry(-side*.253))
    housing(.207,side)
wing('Keys',-1)
box(0,-.032,.006,.192,.135,.004,seal,.009)
box(0,-.032,.008,.189,.132,.004,graphite,.008)
for y in [-.027,.027,-.09]:box(0,y,.0102,.165,.0007,.0004,gun,.0002,q=1)
for i in range(5):
    for j in range(2):
        x=(i-2)*.036;y=-.006-j*.055
        keypad(x,y)
keys=finish()
for j in range(2):
    for i in range(5):
        start('Key'+str(i+5*j),((i-2)*.036,-.006-j*.055,.013),parent=keys)
        cyl(0,0,0,.0082,.006,red if j==1 and i==2 else key,n=28)
        cyl(0,0,.0029,.0073,.0006,red if j==1 and i==2 else dark,n=28)
        finish()
start('Radio',(0,.07,.006),parent=keys)
box(0,0,.002,.189,.069,.009,seal,.006)
box(0,0,.007,.185,.065,.004,glass,.005)
grille(-.069,.022,.009,.032,10,.0048)
box(-.004,0,.009,.081,.049,.004,gun,.004)
box(-.004,0,.011,.079,.047,.002,seal,.004)
knob(.064,.001,.011,.012)
for i in range(11):
    a=pi*(-.82+1.64*i/10)
    box(.064+.019*sin(a),.001+.019*cos(a),.0095,.0008,.002,.0006,cream,.0003,rz(-a),1)
finish()
# The independent duplex console sits on the port sill. Local +Z faces the pilot.
section('03B | Marine VHF • handset, curly cord and message terminal')
face=ry(.816)@rx(-.218)
start('Transceiver',(-.752,-.222,-.678),face)
rubber=stock('202427',.03,.68)
slate=stock('2a343a',.43,.42)
# Foot and angled yoke, bolted through the wood insert.
up=face.inverted()
def local_mount(x,y,z):return up@Vector((x,y,z))
box(*local_mount(-.093,-.101,-.128),.136,.009,.064,seal,.005,up)
box(*local_mount(-.093,-.094,-.128),.128,.007,.058,gun,.004,up)
for x in [-.145,-.041]:
    for z in [-.11,-.146]:cyl(*local_mount(x,-.089,z),.004,.004,inox,up@rx(-pi/2),10)
rod(local_mount(-.093,-.091,-.128),(0,-.01,-.069),.016,gun,18)
box(0,-.01,-.064,.10,.06,.014,rubber,.009)
# Three-layer gasket, sealed bezel, hood and bonded glass.
box(0,0,-.031,.221,.134,.061,cast,.015)
box(0,0,-.003,.225,.139,.009,seal,.013)
box(0,0,.002,.223,.137,.009,slate,.013)
box(0,0,.006,.217,.13,.003,dark,.01)
box(0,.065,.011,.201,.005,.017,rubber,.002)
corners(.101,.057,.008,.0024)
box(-.019,.007,.008,.156,.094,.003,gun,.006)
box(-.019,.007,.01,.154,.092,.003,seal,.005)
box(-.019,.007,.012,.147,.085,.002,glass,.003)
# Channel selector with reference scale and a recessed speaker.
for j in range(13):
    a=(j-6)*.40
    box(.081+.022*sin(a),.023+.022*cos(a),.008,.0008,.0024,.001,cream,.0003,rz(-a),1)
grille(.081,-.009,.008,.035,9,.0044)
for j in range(4):
    x=-.075+.037*j
    box(x,-.05,.009,.034,.017,.004,seal,.005)
for y in [-.042,.042]:
    box(-.118,y,-.009,.043,.029,.024,slate,.006)
    box(-.14,y,.007,.041,.034,.013,rubber,.009)
# Receiver with flared caps, recessed acoustic slots and a ribbed press switch.
x=-.143
box(x,0,.031,.035,.158,.036,rubber,.015)
box(x,.002,.049,.032,.125,.012,key,.013)
for k in [-1,1]:
    box(x,k*.061,.033,.049,.047,.046,seal,.015)
    box(x,k*.061,.046,.047,.044,.029,cast,.014)
    box(x,k*.061,.06,.038,.033,.005,rubber,.011)
    for j in range(-2,3):
        box(x,k*.061+j*.004,.062,.026-.002*j*j,.002,.002,seal,.0009,q=2)
box(x-.018,.004,.034,.007,.057,.025,seal,.003)
box(x-.022,.004,.034,.004,.048,.018,ochre,.002)
for j in range(-4,5):box(x-.024,.004+.004*j,.034,.001,.001,.016,cast,.0004,q=1)
box(x,0,.055,.029,.063,.003,seal,.009)
# Moulded strain reliefs and a continuous swept spring along a U-shaped lead.
for x,y,z in [(-.143,-.086,.035),(-.066,-.071,-.01)]:
    cyl(x,y-.004,z,.005,.019,seal,rx(pi/2),14)
    for j in range(3):cyl(x,y-.009-.003*j,z,.0056,.0015,rubber,rx(pi/2),12)
def cable(t):
    a=pi*t
    c=Vector((-.1045-.0385*cos(a),-.1-.113*sin(a)+t*.016,.035-.045*t+.022*sin(a)))
    s=sin(min(1,12*t,12*(1-t))*pi/2)*.00465
    phase=2*pi*32*t
    return c+Vector((cos(phase)*cos(a)*s,cos(phase)*sin(a)*s,sin(phase)*s))
steps=32*10
v=Vector((1,0,0))
for i in range(steps+1):
    t=i/steps
    tangent=(cable(t+.0001)-cable(t-.0001)).normalized()
    w=tangent.cross(v).normalized();v=w.cross(tangent).normalized()
    for j in range(7):
        a=j*2*pi/7;normal=v*cos(a)+w*sin(a)
        vertex(cable(t)+normal*.00156,normal,rubber,1.)
skin(steps+1,7)
receiver=finish()
start('ChannelSelect',(.081,.023,.01),parent=receiver)
knob(0,0,0,.014)
finish()
start('ReceiverKey',(-.143,0,.057),parent=receiver)
box(0,0,0,.026,.058,.007,key,.006)
for j in range(-3,4):box(0,j*.004-.009,.0036,.019,.0013,.001,rubber,.0006,q=1)
box(0,.017,.004,.014,.003,.001,ochre,.001)
finish()
for i in range(4):
    start('VhfKey'+str(i),(-.075+.037*i,-.05,.012),parent=receiver)
    box(0,0,0,.031,.014,.006,key if i!=2 else stock('265751'),.004)
    finish()
section('04 | Climate, cabin lighting and engine order telegraph')
wing('Climate',1)
# Adjustable air outlet with two sets of vanes and a linked centre tab.
box(0,.069,.006,.178,.066,.005,gun,.006)
box(0,.069,.009,.174,.062,.004,seal,.005)
for side in [-1,1]:
    for j in range(8):box(side*(.009+.01*j),.069,.011,.001,.053,.002,cast,.0004,q=1)
    for j in range(-3,4):
        box(side*.043,.069+j*.0074,.014,.078,.003,.012,key,.0013,rx(.28),2)
    box(side*.043,.069,.022,.018,.006,.01,alloy,.002)
    box(side*.043,.069,.027,.012,.002,.001,dark,.0007)
box(0,-.038,.006,.18,.127,.005,seal,.008)
box(0,-.038,.009,.177,.123,.005,glass,.007)
box(-.028,-.012,.012,.106,.052,.003,graphite,.005)
# Aluminium temperature selector and soft-touch keys.
cyl(.052,-.013,.014,.028,.006,gun,n=48)
cyl(.052,-.013,.019,.026,.006,seal,n=48)
cyl(.052,-.013,.029,.021,.018,alloy,n=92,k=.00065)
cyl(.052,-.013,.038,.019,.003,graphite,n=48)
cyl(.052,-.013,.04,.016,.001,dark,n=48)
for x in [-.06,-.02,.02,.06]:
    box(x,-.071,.013,.032,.027,.005,gun,.004)
    box(x,-.071,.016,.03,.025,.006,key,.004)
    box(x,-.071,.019,.027,.022,.001,dark,.003)
finish()
start('GrabRail',(.42,0,0))
for x in [.83,1.286]:
    cyl(x,-.53,-.641,.03,.013,seal,rx(-pi/2))
    cyl(x,-.522,-.641,.026,.008,inox,rx(-pi/2))
    rod((x,-.521,-.641),(x,-.425,-.641),.013,inox,16)
    cyl(x,-.426,-.641,.017,.034,inox,ry(pi/2))
rod((.83,-.426,-.641),(1.286,-.426,-.641),.014,inox,24)
rod((.874,-.426,-.641),(1.242,-.426,-.641),.017,pad,24)
finish()
# Compact flush-mount electronic throttle. The gasket stays on the 197 mm
# worktop. A narrow arc of detents shares the shaft's actual pivot.
start('Telegraph',(.6,-.5344,-.626))
flat=rx(-pi/2)
axle=ry(pi/2)
box(0,.0015,0,.12,.15,.003,seal,.016,flat)
box(0,.004,0,.116,.146,.003,alloy,.015,flat)
box(0,.006,0,.113,.143,.0028,graphite,.015,flat)
box(0,.0075,0,.025,.098,.001,seal,.008,flat)
for s in (-1,1):
    for z in [-.06,.06]:
        cyl(s*.044,.0076,z,.0033,.0016,gun,flat,16)
        cyl(s*.044,.0084,z,.0017,.0006,seal,flat,6)
    # The centre gap is open over the entire travel, including the stops.
    box(s*.026,.022,0,.029,.032,.081,cast,.007)
    cyl(s*.026,.037,0,.036,.029,dark,axle,64)
    cyl(s*.028,.037,0,.0354,.022,graphite,axle,56)
    cyl(s*.042,.037,0,.024,.004,gun,axle,48)
    cyl(s*.044,.037,0,.021,.003,cast,axle,48)
    cyl(s*.046,.037,0,.009,.002,inox,axle,40)
    cyl(s*.047,.037,0,.006,.0014,graphite,axle,32)
    for j in range(-4,5):
        a=j*.19
        box(s*.021,.037+.036*cos(a),.036*sin(a),.014 if j%4==0 else .007,.001,.0018,
            ochre if j==0 else red if j==4 else cream,.0004,rx(a),1)
tele=finish()
start('Lever',(0,.037,0),parent=tele)
cyl(0,0,0,.012,.021,gun,axle)
box(0,.056,0,.014,.104,.017,inox,.006)
box(0,.065,.0084,.007,.055,.001,graphite,.002)
box(0,.043,.009,.019,.003,.003,ochre,.0009)
# Moulded palm grip with satin end caps and a neutral release button.
box(0,.1,0,.042,.022,.021,alloy,.007)
lathe(0,.108,0,[(.012,-.05,0,-1),(.016,-.047,.82,-.55),(.017,-.042,1,-.1),
    (.016,-.029,1,.07),(.017,0,1,0),(.016,.029,1,-.07),(.017,.042,1,.1),
    (.016,.047,.82,.55),(.012,.05,0,1)],pad,axle,48)
for s in (-1,1):
    for x in [.03,.033,.036,.039]:
        torus(s*x,.108,0,.0166,.00046,dark,axle,32,6)
    cyl(s*.046,.108,0,.0167,.003,alloy,axle,40)
    cyl(s*.049,.108,0,.014,.003,dark,axle,40)
    cyl(s*.051,.108,0,.01,.0026,gun,axle)
cyl(-.053,.108,0,.0076,.0024,red,axle)
finish()
section('05 | Watch desk • ceramic coffee, daily paper and chart lamp')
horizontal=rx(-pi/2)
china=stock('e7e4d6',.035,.28)
jade=stock('174755',.28,.35)
paper=stock('dbd0b7',.015,.84)
start('Coaster',(-.614,-.534,-.632),ry(-.15))
cyl(0,.002,0,.063,.005,seal,horizontal,48)
cyl(0,.006,0,.059,.005,gun,horizontal,48)
cyl(0,.009,0,.054,.004,pad,horizontal,48)
torus(0,.013,0,.052,.003,alloy,horizontal)
finish()
start('Mug',(-.614,-.534,-.632),ry(-.15))
lathe(0,.011,0,[(.031,0,0,-1),(.035,.004,.93,-.3),(.036,.014,1,0),(.043,.096,1,-.06),(.043,.101,1,.4),(.041,.103,.1,1),(.039,.102,-.7,.5),(.038,.099,-1,0),(.033,.018,-1,0),(.029,.012,0,1)],china,horizontal,56)
for y in [.026,.094,.097]:
    torus(0,y,0,.036+(y-.025)*.086,.0008,jade,horizontal,48,6)
torus(0,.113,0,.0408,.0016,jade,horizontal,56)
for j in range(9):
    def handle(a):return (-.036-.035*sin(a),.064+.03*cos(a),.01+.011*sin(a))
    rod(handle(j*pi/9),handle((j+1)*pi/9),.006,china,12)
finish()
start('ChartDesk',(.945,-.534,-.603))
box(0,-.011,0,.459,.315,.026,wood,.011,horizontal)
box(0,.002,0,.445,.304,.005,seal,.008,horizontal)
box(0,.005,0,.43,.291,.004,stock('294443',.075,.74),.006,horizontal)
box(0,.006,.153,.459,.016,.016,gun,.005)
for x in [-.19,.193]:
    box(x,-.074,.021,.024,.139,.168,cast,.008)
    rod((x,-.141,.003),(x,-.023,.137),.009,gun)
finish()
start('Newspaper',(.937,-.527,-.601),ry(-.194)@horizontal)
for j in range(6):
    box(.0018*cos(j),.0012*sin(j),.0006*j,.268,.209,.0007,paper,.001,rz(.009*cos(j)),1)
cyl(-.132,0,.0027,.003,.206,paper,rx(-pi/2),16)
# Lacquered chart pencil, ferrule and tip.
rod((.101,-.101,.008),(.151,.042,.008),.004,ochre,8)
rod((.102,-.097,.008),(.106,-.085,.008),.0042,alloy,10)
rod((.151,.042,.008),(.154,.051,.008),.0022,wood,8)
rod((.154,.051,.008),(.155,.054,.008),.0009,seal,6)
finish()
start('ReadingLamp',(1.121,-.528,-.695),ry(-.23))
cyl(0,.008,0,.028,.018,cast,horizontal)
cyl(0,.018,0,.023,.004,inox,horizontal)
rod((0,.016,0),(0,.156,0),.007,alloy)
for j in range(13):
    def neck(a):return (-.076*(1.-cos(a)),.154+.069*sin(a),0)
    rod(neck(j*pi/26),neck((j+1)*pi/26),.008,cast)
    if j%2==0:rod(neck(j*pi/26),neck((j+.24)*pi/26),.0083,gun)
box(-.144,.221,0,.145,.024,.043,graphite,.011)
box(-.144,.211,0,.134,.005,.041,gun,.002)
box(-.144,.208,0,.124,.003,.034,cream,.001)
finish()
start('Header')
for side in [-1,1]:
    x=side*.547
    box(x,.445,-.943,.471,.052,.145,pad,.011)
    box(x,.415,-.925,.346,.008,.076,alloy,.004)
    box(x,.411,-.925,.332,.005,.065,seal,.002)
    box(x,-.329,-.735,.276,.009,.043,cast,.003)
finish()
section('06 | Glass lifts and pantograph drive')
for i in [-1,1]:
    start('Sash'+('L' if i<0 else 'R'),(.65*i,-.1175,-.94),rx(-.198))
    box(0,.531,.015,.536,.026,.035,gun,.009)
    box(0,.544,.015,.538,.006,.042,seal)
    box(0,.516,.015,.525,.008,.038,seal)
    for s in [-1,1]:
        box(.215*s,.531,.039,.041,.034,.019,cast,.006)
        screw(.215*s,.531,.049)
    finish()
# The instances ride on the outer face, here in the parked configuration.
start('Drive',(.0,.357,-1.086),rx(-.198))
box(0,.066,0,.073,.097,.051,cast,.01)
box(0,.09,.014,.101,.045,.051,seal,.01)
box(0,.017,0,.161,.071,.065,cast,.017)
for x in [-.064,.064]:screw(x,.021,.034,.005)
box(0,.019,-.021,.146,.056,.052,gun,.013)
for s in [-1,1]:
    cyl(.019*s,0,.018,.014,.072,seal)
    cyl(.019*s,0,.051,.011,.014,gun,n=8)
finish()
start('Link',(-.02,.357,-1.114),rx(-.198)@rz(-.437))
box(0,-.278,0,.011,.556,.011,cast,.004)
box(0,-.167,.005,.008,.212,.005,cast,.002)
for j in (0,-.556):
    cyl(0,j,0,.012,.019,dark,n=16)
    cyl(0,j,.008,.007,.009,gun,n=8)
finish()
start('Blade',(-.23,-.147,-.993),rx(-.198))
box(0,0,0,.012,.742,.017,seal,.003)
box(0,0,-.011,.016,.74,.009,cast,.003)
box(0,0,-.036,.062,.047,.021,dark,.008)
for s in [-1,1]:
    rod((0,0,-.038),(0,s*.179,-.029),.006,gun,8)
    for k in [-1,1]:
        rod((0,s*.179,-.029),(0,s*(.179+k*.153),-.013),.004,cast,8)
        box(0,s*(.179+k*.153),-.01,.022,.018,.016,dark,.004)
    cyl(s*.019,0,-.036,.009,.03,gun,n=10)
finish()
# Starboard watch station. Keep the pedestal, seat and footrest on a
# common pivot, with the cushion seams in the same frame as the padding.
section('07 | Starboard watch station')
floor=-1.571
hide=stock('824732',.035,.59)
welt=stock('bf8657',.06,.51)
hideDark=stock('4a281f',.04,.62)
suede=stock('69382a',.03,.73)
leather=stock('18282e',.05,.65)
teak=stock('754328',.04,.38)
def pillow(x,y,z,w,h,d,m,r,o=I):
    # Rounded edge and slightly crowned top with a compressed perimeter.
    cen=Vector((x,y,z));q=6
    for t in [-1,-.94,-.78,-.53,0,.52,.76,.9,.98,1]:
        runoff=1-math.sqrt(max(0,1-abs(t)**3.4))
        for i in range(4):
            for j in range(q+1):
                a=(i+j/q)*pi/2;c=cos(a);s=sin(a)
                X=(w/2-r)*(1 if i in (0,3) else -1)+r*c
                Y=(h/2-r)*(1 if i<2 else -1)+r*s
                ease=runoff*min(d*.32,.03,r*.77)
                n=Vector((c*(1-runoff),s*(1-runoff),t**3))
                vertex(cen+o@Vector((X-ease*c,Y-ease*s,d*t*.5)),o@n,m,.71+.29*(1-abs(t-.17)*.73))
    skin(10,4*(q+1))
start('WatchSeat',(1.725,floor+.012,.56),ry(-2.09))
flat=rx(-pi/2)
for z,r,d,m in [(.008,.202,.016,seal),(.019,.188,.013,gun),(.032,.121,.019,cast),(.14,.087,.208,gun),(.235,.096,.029,pad),(.305,.058,.158,inox),(.373,.139,.042,cast)]:
    cyl(0,z,0,r,d,m,flat,36)
for j in range(8):
    a=pi*j/4
    cyl(.163*sin(a),.028,.163*cos(a),.009,.007,inox,flat,6)
for s in [-1,1]:
    rod((s*.09,.308,.024),(s*.165,.169,.325),.016,gun,12)
box(0,.165,.37,.428,.145,.027,gun,.034,flat)
for i in range(7):box(0,.182,.319+i*.017,.38,.01,.009,seal,.005,flat,1)
box(0,.403,0,.575,.504,.065,cast,.08,flat)
box(0,.443,0,.57,.501,.014,teak,.078,flat)
pillow(0,.496,0,.588,.543,.115,hideDark,.083,flat)
pillow(0,.535,.024,.481,.499,.089,hide,.06,flat)
for s in [-1,1]:
    pillow(s*.238,.527,.014,.099,.491,.117,suede,.044,flat@ry(s*.18))
    rod((s*.199,.573,-.18),(s*.199,.573,.22),.0022,welt,8)
    rod((s*.264,.416,-.148),(s*.298,.73,-.146),.022,gun,16)
    rod((s*.26,.425,.093),(s*.298,.73,.073),.016,cast,14)
    cyl(s*.296,.675,-.158,.041,.053,inox,ry(pi/2),24)
    box(s*.302,.73,.009,.091,.443,.042,teak,.039,flat)
    pillow(s*.302,.768,.009,.095,.44,.065,leather,.042,flat)
    rod((s*.21,.407,.19),(s*.302,.379,.237),.009,gun)
    cyl(s*.315,.378,.237,.023,.054,pad,ry(pi/2),20)
lean=rx(-.18)
def back(x,h,d):
    return Vector((0,.48,-.203))+lean@Vector((x,h,d))
box(*back(0,.34,-.068),.54,.74,.078,cast,.102,lean)
pillow(*back(0,.341,-.031),.586,.751,.127,hideDark,.115,lean)
for j in range(7):
    h=.088+j*.084
    pillow(*back(0,h,.045-.024*sin(j*.48)),.428,.098,.10,hide,.035,lean)
for s in [-1,1]:
    pillow(*back(s*.238,.351,.054),.114,.645,.143,suede,.054,lean@ry(-s*.32))
    rod(back(s*.18,.111,.102),back(s*.18,.594,.098),.002,welt,8)
    rod(back(s*.109,.654,-.019),back(s*.109,.838,-.019),.013,inox,14)
pillow(*back(0,.813,.011),.437,.224,.159,hideDark,.077,lean)
pillow(*back(0,.813,.053),.419,.202,.103,hide,.068,lean)
# A stitched maker's badge on the headrest.
box(*back(0,.812,.106),.13,.038,.003,hideDark,.009,lean)
finish()
start('Starboard',(0,0,0))
# Bronze sill and fielded, vented lockers beneath the windows.
box(2.57,-1.119,1.29,3.44,.899,.127,enamel,.024,ry(-pi/2))
box(2.54,-.673,1.29,3.448,.034,.211,teak,.012,ry(-pi/2))
box(2.43,-.681,1.29,3.449,.011,.008,brass,.004,ry(-pi/2))
for z in [.042,.888,1.734,2.58]:
    for w,h,x,m in [(.829,.79,2.502,seal),(.816,.777,2.49,paint),(.759,.719,2.48,enamel)]:
        box(x,-1.114,z,w,h,.018,m,.024,ry(-pi/2))
    for j in range(5):
        box(2.468,-1.413+.023*j,z,.52,.013,.013,dark,.005,ry(-pi/2),1)
    cyl(2.463,-.816,z+.303,.024,.023,gun,ry(-pi/2),18)
    box(2.444,-.816,z+.303,.059,.01,.015,brass,.004,ry(-pi/2))
# Coastal survey print sits behind a stepped hardwood frame.
for x,w,h,m in [(2.453,.716,.477,teak),(2.438,.684,.445,brass),(2.429,.67,.431,seal)]:
    box(x,-.99,.049,w,h,.017,m,.006,ry(-pi/2))
for j in [-1,1]:
    rod((2.464,-.753,.049+j*.186),(2.317,-.739,.049+j*.186),.009,brass)
cyl(2.316,-.739,.049,.022,.527,brass,I,20)
box(2.323,-.758,.049,.462,.012,.022,cream,.004,ry(-pi/2))
box(1.433,-1.566,.488,1.942,1.78,.01,pad,.016,flat)
# Door-side coaming and built-in chart rack keep equipment in place in a roll.
box(2.518,-1.127,-.465,.351,.876,.063,enamel,.01,ry(-pi*.64))
box(2.48,-.689,-.497,.298,.025,.117,teak,.012,ry(-pi*.64))
box(1.53,-1.561,2.606,2.07,1.492,.02,pad,.009,flat)
box(2.529,-1.14,3.125,.247,.85,.085,cast,.015,ry(-pi/2))
box(2.529,-.682,3.125,.245,.031,.167,teak,.01,ry(-pi/2))
for end in [1.363,1.761,2.121]:
    box(2.306,-1.045,end,.317,.342,.026,teak,.012)
box(2.281,-1.201,1.742,.363,.798,.037,teak,.021,flat)
box(2.261,-1.179,1.742,.337,.711,.017,seal,.014,flat)
for i,cover in enumerate(['284651','793e31','263642','8a6438','264843','612e1d','193647']):
    z=1.415+.049*i
    h=.247+.043*cos(i*5)
    binding=stock(cover,.04,.61)
    box(2.285,-1.17+h/2,z,.212,h,.044,cream,.003)
    for j in [-1,1]:box(2.276,-1.17+h/2,z+j*.022,.238,h+.008,.004,binding)
    box(2.155,-1.17+h/2,z,.021,h+.008,.048,binding,.006)
    for j in [.031,.046,h-.026]:box(2.144,-1.17+j,z,.003,.005,.044,brass)
zinc=stock('d5c7aa',.01,.8)
for i in range(5):
    h=.111+.022*(i%3)
    x,z=2.21+(i%2)*.079,1.826+.105*(i//2)
    cyl(x,-1.17+h+.075,z,.042,2*h+.145,zinc,flat,22)
    cyl(x,-1.17+h+.042,z,.043,.028,hideDark,flat,22)
    for j in range(3):torus(x,-1.172+2*h+.149,z,.035-.01*j,.004,zinc,flat,20,5)
    cyl(x,-1.17+2*h+.151,z,.012,.002,cast,flat,14)
for y in [-1.043,-1.136]:rod((2.12,y,1.348),(2.12,y,2.138),.008,brass,12)
for z in [2.265,2.91]:
    rod((2.462,-.843,z),(2.303,-.79,z),.015,gun,12)
    cyl(2.45,-.843,z,.047,.03,brass,ry(pi/2),18)
rod((2.302,-.79,2.265),(2.302,-.79,2.91),.025,teak,20)
finish()
# Keep the outliner tidy and the viewport focused on the console.
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        sp=area.spaces.active
        sp.region_3d.view_rotation=rx(1.24).to_quaternion()
        sp.region_3d.view_location=B@Vector((0,-.24,-.61))
        sp.region_3d.view_distance=1.37
        sp.overlay.show_overlays=False
        sp.shading.color_type='VERTEX'
        sp.shading.show_cavity=True
bpy.context.view_layer.update()
# Bake local contact shadows into linear paint, so distant hardware stays
# readable without adding dynamic shadow maps to the ocean renderer.
from mathutils.bvhtree import BVHTree
objects=list(scene.objects)
points=[];polygons=[]
for obj in objects:
    offset=len(points)
    points.extend(obj.matrix_world@v.co for v in obj.data.vertices)
    polygons.extend(tuple(offset+j for j in f.vertices) for f in obj.data.polygons)
tree=BVHTree.FromPolygons(points,polygons)
for obj in objects:
    paintLayer=obj.data.color_attributes['Col'].data
    normalMatrix=obj.matrix_world.to_3x3()
    samples=14
    for v in obj.data.vertices:
        n=(normalMatrix@v.normal).normalized()
        origin=obj.matrix_world@v.co+n*.00028
        basis=n.to_track_quat('Z','Y').to_matrix()
        loss=0
        for k in range(samples):
            a=k*2.399963
            r=math.sqrt((k+.5)/samples)
            direction=basis@Vector((r*cos(a),r*sin(a),math.sqrt(1.-r*r)))
            dist=tree.ray_cast(origin,direction,.082)[3]
            if dist is not None:loss+=1./(1.+(dist/.032)**2)
        gain=1.-.82*loss/samples
        c=paintLayer[v.index].color
        paintLayer[v.index].color=(c[0]*gain,c[1]*gain,c[2]*gain,1.)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(here/'Mariner-Bridge.blend'),compress=True)
dest=here/'Mariner-Bridge.glb'
bpy.ops.export_scene.gltf(filepath=str(dest),export_format='GLB',export_yup=True,export_materials='EXPORT',export_vertex_color='ACTIVE',export_texcoords=True,export_normals=True,export_cameras=False,export_lights=False)
raw=dest.read_bytes()
spec=json.loads(raw[20:20+struct.unpack_from('<I',raw,12)[0]])
assert all({'POSITION','TEXCOORD_0','NORMAL','COLOR_0'}<=q['attributes'].keys() for m in spec['meshes'] for q in m['primitives'])
out.write_bytes(gzip.compress(raw,compresslevel=8,mtime=0))
total=sum(spec['accessors'][q['indices']]['count']//3 for m in spec['meshes'] for q in m['primitives'])
print('BRIDGE',len(spec['nodes']),'nodes',total,'triangles',len(raw),'bytes ->',out.stat().st_size)

