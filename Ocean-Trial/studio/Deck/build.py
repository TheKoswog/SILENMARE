"""OSWO break-bulk stowage, individual freight and impact crown. Run in a fresh background Blender process."""
from pathlib import Path
import bpy, bmesh, random, math, os
from mathutils import Vector, Matrix

assert bpy.app.background
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
base=Path(__file__).resolve().parent
sc=bpy.context.scene
sc.unit_settings.system='METRIC'
rng=random.Random(504)
# Blender +Z is up, -Y is aft. All units are metres.
red='a64224'; blue='354a52'; edge='ba5930'; iron='43413f'; dark='182227'
zinc='929793'; ivory='e4d9b9'; brass='ba812e'; pitch='11191b'; safety='dfa336'
wood='875436'
mat=bpy.data.materials.new("Salt steel")
if not mat.node_tree:mat.use_nodes=True
shader=mat.node_tree.nodes.get('Principled BSDF')
shader.inputs['Roughness'].default_value=.49
shader.inputs['Metallic'].default_value=.34
color=mat.node_tree.nodes.new('ShaderNodeVertexColor')
color.layer_name='Color'
color.location=(-430,350)
mat.node_tree.links.new(color.outputs[0],shader.inputs['Base Color'])
solids=[]
def part(ob,tint):
    me=ob.data
    attr=me.color_attributes.new(name='Color',type='BYTE_COLOR',domain='CORNER')
    rgb=[int(tint[i:i+2],16)/255 for i in (0,2,4)]
    gain=rng.uniform(.936,1.04)
    for p in me.polygons:
        k=gain*(.89+.11*p.normal.z) if p.normal.z<.5 else gain
        for i in p.loop_indices:attr.data[i].color_srgb=(*(v*k for v in rgb),1.)
    solids.append(ob)
def add(bm,loc,tint,rot=0,bev=0):
    if bev:
        bmesh.ops.bevel(bm,geom=list(bm.edges),offset=bev,segments=1,affect='EDGES',clamp_overlap=True)
    if rot:bm.transform(rot)
    bm.normal_update()
    me=bpy.data.meshes.new('Component')
    bm.to_mesh(me);bm.free()
    obj=bpy.data.objects.new('Component',me)
    obj.location=loc
    sc.collection.objects.link(obj)
    part(obj,tint)
def box(x,y,z,w,d,h,c,b=0,rot=0):
    bm=bmesh.new()
    bmesh.ops.create_cube(bm,size=1,matrix=Matrix.Diagonal((w,d,h,1.)))
    add(bm,(x,y,z),c,rot,b)
def pin(x,y,z,r,d,c,axis='Z',n=10):
    bm=bmesh.new()
    bmesh.ops.create_cone(bm,cap_ends=True,cap_tris=False,segments=n,radius1=r,radius2=r,depth=d)
    add(bm,(x,y,z),c,0 if axis=='Z' else Matrix.Rotation(math.pi/2,4,'X' if axis=='Y' else 'Y'))
def mark(text,x,y,z,size,c,yaw=0,up=False):
    cv=bpy.data.curves.new('Stamp','FONT')
    cv.body=text;cv.align_x='CENTER';cv.align_y='CENTER';cv.size=size
    cv.resolution_u=2;cv.space_character=1.09
    obj=bpy.data.objects.new('Stamp',cv);sc.collection.objects.link(obj)
    obj.location=(x,y,z);obj.rotation_euler=(0 if up else math.pi/2,0,yaw)
    me=bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    p=bpy.data.objects.new('Ink',me);sc.collection.objects.link(p)
    p.location=obj.location;p.rotation_euler=obj.rotation_euler
    bpy.data.objects.remove(obj,do_unlink=True);part(p,c)
def finish(name,origin=(0,0,0)):
    bpy.ops.object.select_all(action='DESELECT')
    for o in solids:o.select_set(True)
    bpy.context.view_layer.objects.active=solids[0]
    if len(solids)>1:bpy.ops.object.join()
    ob=solids[0];ob.name=ob.data.name=name
    ob.data.transform(Matrix.Translation(-Vector(origin))@ob.matrix_world)
    ob.location=origin;ob.rotation_euler=(0,0,0)
    ob.data.materials.append(mat)
    solids.clear()
    return ob

# The models share a bottom datum so the hold, the deck and jettison use the
# very same geometry. All rings below are true tubes rather than solid discs.
def shell(label,vs,fs,c,smooth=False):
    me=bpy.data.meshes.new(label)
    me.from_pydata(vs,[],fs);me.update()
    ob=bpy.data.objects.new(label,me);sc.collection.objects.link(ob)
    part(ob,c)
    if smooth:
        for p in me.polygons:p.use_smooth=True
    return ob

def loop(x,y,z,r,t,c,n=24,m=6):
    vs=[];fs=[]
    for i in range(n):
        a=math.tau*i/n
        for j in range(m):
            b=math.tau*j/m
            d=r+t*math.cos(b)
            vs.append((x+d*math.cos(a),y+d*math.sin(a),z+t*math.sin(b)))
            nxt=(i+1)%n*m
            fs.append((i*m+j,nxt+j,nxt+(j+1)%m,i*m+(j+1)%m))
    shell('Turn',vs,fs,c,True)

def rod_between(a,b,r,c,n=9):
    v=Vector(b)-Vector(a)
    bm=bmesh.new()
    bmesh.ops.create_cone(bm,cap_ends=True,cap_tris=False,segments=n,radius1=r,radius2=r,depth=v.length)
    add(bm,(Vector(a)+Vector(b))*.5,c,v.to_track_quat('Z','Y').to_matrix().to_4x4())

units=[]
def unit(name):units.append(finish(name))

# A salvaged drum. Double rolled chimes, shallow pressed ends, paired plugs.
for name,c,stripe,label in [('Oil','86382b','c8b289','15W'),('Water','286176','d5ddd2','H2O')]:
    pin(0,0,.39,.253,.757,c,n=32)
    for z in (.017,.765):
        loop(0,0,z,.249,.017,iron,32)
        pin(0,0,z,.232,.01,c,n=32)
        loop(0,0,z,.199,.006,c,32)
    for z in (.235,.541):
        loop(0,0,z,.253,.015,c,32)
        loop(0,0,z-.014,.252,.005,'725336',32)
    pin(0,0,.394,.254,.126,stripe,n=32)
    for s,r in [(-1,.041),(1,.025)]:
        pin(s*.146,0,.781,r,.029,zinc,n=8)
        pin(s*.146,0,.798,r*.68,.01,iron,n=8)
        box(s*.146,0,.805,r,.009,.008,brass)
    for s in (-1,1):
        box(0,s*.255,.393,.145,.005,.083,ivory)
        mark(label,0,s*.259,.394,.048,iron,math.pi if s>0 else 0)
    unit(name)
# Stamped jerrycan with folded seam, recessed X and triple handle.
olive='62603a'
box(0,0,.272,.41,.289,.54,olive,.036)
box(0,0,.274,.422,.034,.551,'484a32',.008)
box(0,0,.026,.414,.296,.044,iron,.013)
for s in (-1,1):
    for j in (-1,1):
        box(0,.144*s,.264,.026,.012,.394,'77744d',.005,Matrix.Rotation(.61*j,4,'Y'))
    box(.012,.153*s,.274,.174,.014,.079,olive,.004)
    mark('DIESEL',.012,.162*s,.272,.037,ivory,math.pi if s>0 else 0)
for y in (-.078,0,.078):
    for x in (-.044,.164):box(x,y,.58,.045,.031,.103,olive,.009)
    box(.061,y,.628,.244,.031,.037,olive,.008)
pin(-.136,0,.55,.059,.044,iron,'Z',10)
pin(-.136,0,.577,.052,.014,brass,'Z',8)
box(-.131,0,.591,.089,.022,.013,iron)
unit('Fuel')

# Timber cheek plates, hub, fixings and continuous winding detail.
pin(0,0,.254,.213,.418,'743c21',n=24)
for j in range(16):
    loop(0,0,.061+j*.0256,.213,.0136,['af5e35','ae603a','9d502c'][j%3],24,5)
for z in (.025,.482):
    pin(0,0,z,.268,.047,'ab7947',n=28)
    loop(0,0,z,.267,.005,iron,28)
    pin(0,0,z,.093,.052,iron,n=16)
    pin(0,0,z,.053,.054,pitch,n=16)
    for i in range(6):
        a=math.tau*i/6
        pin(.185*math.cos(a),.185*math.sin(a),z,.014,.056,zinc,n=6)
    for j in (-.145,.145):box(j,0,z,.004,.44,.048,wood)
mark('CU  25',0,-.129,.507,.042,iron,up=True)
unit('Cable')

# Bound coils of hawser with three contrasting seizings and a dark hollow core.
for j in range(8):
    for r in ((.135,.175,.215,.255) if j in (0,7) else (.135,.255)):
        loop(0,0,.02+.038*j,r,.0205,['ae9162','b39c76','9f8357'][j%3],24)
for i in range(3):
    a=math.tau*i/3
    for j in (-1,0,1):
        x,y=.195*math.cos(a)-j*.013*math.sin(a),.195*math.sin(a)+j*.013*math.cos(a)
        for z in (.005,.31):
            box(x,y,z,.174,.011,.014,'533e29',.003,Matrix.Rotation(a,4,'Z'))
        for r in (.109,.281):
            rod_between((x+(r-.195)*math.cos(a),y+(r-.195)*math.sin(a),.004),
                        (x+(r-.195)*math.cos(a),y+(r-.195)*math.sin(a),.311),.007,'533e29')
unit('Rope')

# Full bronze gear wheel and mounting boss. Open spokes and actual teeth.
for j in range(2):
    z=.077+j*.147
    for i in range(24):
        a=math.tau*i/24
        box(.24*math.cos(a),.24*math.sin(a),z,.058,.034,.114,'957956',.004,Matrix.Rotation(a,4,'Z'))
    for i in range(6):
        a=math.tau*i/6
        box(.144*math.cos(a),.144*math.sin(a),z,.166,.059,.086,iron,.006,Matrix.Rotation(a,4,'Z'))
    for z1 in (-.032,.033):
        loop(0,0,z+z1,.203,.036,'716554',32,8)
        loop(0,0,z+z1,.069,.038,zinc,20,7)
    loop(0,0,z,.207,.03,'796448',32)
unit('Parts')
# Low tray of six tins with crimped lids and a paper band.
box(0,0,.029,.562,.381,.058,wood,.007)
for i in range(3):
    for j in (-1,1):
        x=(i-1)*.18;y=j*.094
        pin(x,y,.162,.085,.216,zinc,n=16)
        pin(x,y,.158,.086,.171,'7f3427',n=16)
        pin(x,y,.155,.087,.055,ivory,n=16)
        loop(x,y,.269,.079,.006,'b9bdb4',16,5)
        pin(x,y,.27,.059,.004,iron,n=16)
        pin(x,y,.274,.055,.004,zinc,n=16)
for j in (-1,1):box(.18*j,0,.167,.018,.396,.011,brass)
unit('Food')

# Individual medical, mechanic's and accumulator bodies.
for name,col in [('Med','d6cfb4'),('Tools','9e3821'),('Battery','273539')]:
    box(0,0,.137,.535,.354,.262,col,.024)
    box(0,0,.224,.545,.362,.027,dark,.006)
    box(0,0,.268,.542,.357,.064,col,.012)
    for side in (-1,1):
        box(0,side*.179,.122,.21,.009,.086,ivory if name!='Battery' else safety,.004)
        if name=='Med':
            for w,h in ((.026,.079),(.087,.024)):box(0,side*.186,.122,w,.005,h,red)
        else:mark('12 V' if name=='Battery' else 'OSWO',0,side*.185,.121,.047,dark,math.pi if side>0 else 0)
        for x in (-.201,.201):
            box(x,side*.183,.213,.039,.019,.092,iron,.004)
            box(x,side*.194,.224,.032,.008,.047,zinc)
        if name=='Battery':
            pin(side*.202,0,.312,.035,.033,red if side>0 else iron)
            pin(side*.202,0,.341,.023,.026,zinc)
        else:box(side*.099,0,.321,.023,.035,.064,iron,.005)
    if name=='Med':
        for w,d in ((.043,.125),(.125,.043)):box(0,-.093,.302,w,d,.005,red)
    if name=='Battery':
        for j in range(6):pin((j-2.5)*.049,0,.308,.019,.02,brass,n=8)
    else:pin(0,0,.35,.018,.223,dark,'X')
    unit(name)
# Burlap. A pinched seam and diagonal compression wrinkles around both ends.
vs=[];fs=[]
for j in range(25):
    u=j/12-1
    for i in range(24):
        a=math.tau*i/24
        ripple=.012*math.sin(a*8+9*u)*u**4+.006*math.sin(a*5-12*u)
        y=(.261*(1-.097*u*u)+ripple)*math.cos(a)
        z=.134+(.13*(1-.71*u**6)+ripple)*math.sin(a)
        vs.append((u*(.51-.02*math.cos(a)**2),y,max(.001,z)))
        k=j*24+i;n=j*24+(i+1)%24
        if j:fs.append((k-24,n-24,n,k))
fs.extend([tuple(reversed(range(24))),tuple(range(576,600))])
bag=shell('Burlap',vs,fs,'b09465',True)
for side in (-1,1):
    rod_between((side*.5,-.235,.134),(side*.5,.235,.134),.013,wood)
    for j in range(11):box(side*.51,(j-5)*.038,.133,.011,.009,.048,ivory)
for j in (-1,1):box(j*.32,0,.262,.031,.133,.007,'653f2c')
mark('COFFEE',0,0,.272,.093,'423022',up=True)
unit('Coffee')

# Double eyes on welded bases. A removable clevis pin passes through the splice.
for side in (-1,1):
    for end in (-1,1):
        x=side*.709;y=end*.505
        box(x,y,.014,.117,.216,.028,iron,.008)
        for j in (-1,1):
            pin(x,y+j*.083,.037,.015,.019,zinc,'Z',6)
            box(x,y+j*.046,.056,.046,.018,.096,'886237',.006)
            pin(x,y+j*.077,.082,.022,.014,iron,'Y')
        pin(x,y,.082,.018,.147,zinc,'Y')
shoe=finish('Padeyes')

# Narrow oak bearers and rounded chafing strips, no base container.
for side in (-1,1):
    x=.415*side
    box(x,0,.025,.135,1.133,.05,'6b4d37',.006)
    for j in (-1,1):box(x,.566*j,.024,.07,.005,.017,iron)
foot=finish('Bearers')
for i in (-1,1):
    box(i*.421,0,.019,.16,1.11,.038,'93643e',.008)
    for j in (-1,1):
        box(i*.421,j*.50,.021,.158,.039,.042,iron,.003)
        pin(i*.421,j*.50,.043,.009,.008,zinc,'Z',6)
        box(i*.421,j*.316,.04,.15,.083,.008,'513829')
cap=finish('Chafe')

# Lay three distinct strands around a transported centre line, then bed
# each return eye around the clevis pin and whip its tail against the lead.
def cord(path,radius,c):
    points=list(map(Vector,path))
    fillet=[points[0]]
    for p,q,r in zip(points,points[1:],points[2:]):
        a=q+(p-q).normalized()*min(.047,(p-q).length*.32)
        b=q+(r-q).normalized()*min(.047,(r-q).length*.32)
        for i in range(5):
            t=i/4
            fillet.append(a*(1-t)**2+q*(2*t*(1-t))+b*t*t)
    fillet.append(points[-1])
    guide=[fillet[0]]
    for a,b in zip(fillet,fillet[1:]):
        k=max(1,math.ceil((b-a).length/.017))
        guide.extend(a.lerp(b,i/k) for i in range(1,k+1))
    vs=[];fs=[];axis=Vector((1,0,0));length=0
    for j,p in enumerate(guide):
        if j:length+=(p-guide[j-1]).length
        t=(guide[min(j+1,len(guide)-1)]-guide[max(0,j-1)]).normalized()
        axis=(axis-t*t.dot(axis)).normalized()
        second=t.cross(axis)
        phase=length*math.tau/.173
        for strand in range(3):
            angle=phase+strand*math.tau/3
            core=p+(axis*math.cos(angle)+second*math.sin(angle))*radius*.495
            for k in range(6):
                a=angle+k*math.tau/6
                vs.append(core+(axis*math.cos(a)+second*math.sin(a))*radius*.534)
                if j:
                    u=j*18+strand*6+k;v=j*18+strand*6+(k+1)%6
                    fs.append((u-18,v-18,v,u))
    ob=shell('Hawser',vs,fs,c,True)
    col=ob.data.color_attributes['Color']
    for poly in ob.data.polygons:
        for k in poly.loop_indices:
            idx=ob.data.loops[k].vertex_index
            v=(1,.9,.58,.44,.64,.86)[idx%6]*(.93,1,.86)[idx//6%3]
            col.data[k].color_srgb=(v*.92,v*.783,v*.559,1.)

for s in (-1,1):
    def leg(i):
        x=i*.709;y=i*s*.505
        path=[(x-i*.055,y*.97,.228),(x-i*.048,y,.096),(x-i*.034,y,.045),
              (x,y,.037),(x+i*.046,y,.052),(x+i*.05,y,.109),
              (x,y*.96,.203),(i*.574,i*s*.381,.872),(i*.487,i*s*.343,.929)]
        for j in range(4):
            pin(x-i*.023,y*.964,.162+j*.014,.052,.013,'694831' if j%3 else 'ad8f5e','Z',10)
        return path
    cord(leg(-1)+[(0,0,.934+(.045 if s==1 else 0))]+leg(1)[::-1],.027,'cab38a')
hawser=finish('HawserX')

# Open, torn sheet of spray. A short-lived film under the ballistic droplets.
vs=[];fs=[]
for j in range(8):
    u=j/7
    for i in range(112):
        a=i*math.tau/112
        crest=.491+.102*math.sin(3*a)+.138*math.sin(9*a+.71)+.099*math.cos(17*a)+.055*math.sin(35*a+1.5*u)
        r=.24+u*(.31+.06*math.cos(a*4))+.193*u**4+.05*math.sin(7*a+.4*u)+.016*math.sin(31*a+2*u)
        vs.append((r*math.cos(a),r*math.sin(a),-.125+u*crest+.113*math.sin(u*math.pi)))
        k=j*112+i;n=j*112+(i+1)%112
        if j:fs.append((k-112,n-112,n,k))
crown=shell('Splash',vs,fs,'bcd8d9',True)
crown=finish('Splash')
# The short-travel hoist rides on the under chord of the crane. Two guide
# cheeks, captive wheels and a fluted winding drum.
box(0,0,-.061,.466,.33,.116,'4c4d46',.014)
for s in (-1,1):
    box(s*.221,0,-.036,.04,.357,.235,safety,.009)
    for y in (-.105,.105):
        pin(s*.198,y,.035,.06,.087,iron,'X',16)
        pin(s*.247,y,.035,.021,.021,zinc,'X',8)
    box(s*.169,0,-.156,.047,.276,.175,safety,.008)
    pin(s*.194,0,-.17,.034,.015,dark,'X',8)
    for i in range(4):
        pin(s*(.025+i*.037),0,-.17,.067,.031,iron,'X',16)
pin(0,0,-.17,.058,.326,zinc,'X',16)
trolley=finish('Traveller')
trolley.location=(2.356,-1.868,.26)
# Clevises and a telescoping hydraulic ram. The chrome rod's pivot is
# at the lid eye. The cylinder stays hinged to the coaming.
pin(0,0,.294,.048,.595,'be7427','Z',12)
for z in (.044,.492,.566):pin(0,0,z,.059,.04,iron,'Z',12)
pin(0,0,0,.064,.099,dark,'X',12)
pin(0,0,0,.024,.126,zinc,'X',10)
ram=finish('Ram')
pin(0,0,.268,.028,.536,'c3cac1','Z',12)
pin(0,0,0,.053,.09,iron,'X',12)
pin(0,0,0,.023,.111,zinc,'X',8)
rod=finish('RamRod')
# Reusable paired hold with ladder and a non-skid sill.
box(0,0,.014,3.353,2.987,.028,'10191c')
for k in range(16):
    x=(k-7.5)*.176
    box(x,0,.037,.164,2.57,.018,'463b32' if k%3==0 else '4e4236',.003)
    for j in (-1,1):pin(x,j*1.227,.047,.014,.004,iron,n=6)
for i in (-1,1):
    box(1.648*i,0,.382,.067,3.002,.758,blue)
    box(0,1.475*i,.382,3.275,.058,.759,dark)
    for k in range(12):
        box(1.59*i,(k-5.5)*.239,.75,.108,.111,.035,safety if k%2 else iron)
    for k in range(7):box((k-3)*.433,1.415*i,.376,.064,.071,.689,blue)
    for k in range(5):box(i*1.593,(k-2)*.58,.38,.067,.071,.714,dark)
    pin(i*.254,1.309,.391,.022,.744,zinc)
for k in range(4):pin(0,1.311,.135+.176*k,.019,.561,zinc,'X')
well=finish('Well')
# Box girder on each lid, perimeter gasket, stopped yellow stripes.
box(0,0,-.009,3.159,1.377,.026,blue)
for k in range(7):box((k-3)*.475,0,-.037,.064,1.312,.076,iron,.007)
for s in [-1,1]:
    box(0,s*.589,-.032,3.136,.064,.053,dark)
    for k in range(12):box((k-5.5)*.244,s*.616,-.063,.106,.061,.01,safety)
frame=finish('Stiffener')
# Arrange all prototypes separately in the source. The loader uses local geometry.
# Exploded study and the complete set of individual articles.
for i,ob in enumerate(units):
    ob.location=(-2.56+i%6*1.016,2.53-(i//6)*.997,0)
well.location=(-1.838,-.708,0)
frame.location=(-1.838,-2.971,.44)
for ob in (cap,hawser,shoe,foot):ob.location=(1.48,-.501,.863 if ob==cap else 0)
crown.location=(3.26,-.65,0)
ram.location=(1.21,-1.874,0);rod.location=(1.53,-1.874,0)
bpy.ops.object.select_all(action='SELECT')
sc.world=bpy.data.worlds.new('North Sea')
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        v=area.spaces.active;v.region_3d.view_rotation=Matrix.Rotation(.96,4,'X').to_quaternion();v.shading.color_type='VERTEX';v.shading.show_cavity=True
        v.region_3d.view_distance=9
        v.overlay.show_overlays=False
bpy.ops.wm.save_as_mainfile(filepath=str(base/'Stowage.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=os.environ['OSWO_RAW'],export_format='GLB',export_yup=True,
    export_apply=True,export_animations=False,export_vertex_color='ACTIVE')
