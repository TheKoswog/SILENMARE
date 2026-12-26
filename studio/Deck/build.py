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
packing=False
finishes={}
def part(ob,tint):
    me=ob.data
    # One drawable per package. UV.x identifies surface finish, UV.y
    # records bevels where handling rubs away paint or darkens paper.
    if packing:
        uv=me.uv_layers.new(name='Finish')
        for p in me.polygons:
            edge_face=max(map(abs,p.normal))<.88
            for i in p.loop_indices:uv.data[i].uv=(finishes.get(tint,0),float(edge_face))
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

# All four transport packs share a 0.81 x 0.61 m footprint and a .31 m
# stacking pitch. Keep the fastenings and stamps below the bearing faces.
packing=True
timber=['aa7344','ac7849','93603c','c08c55','b78350','875a39']
paper=['bd935f','ae8252','cda774','96663f']
enamel=['304253','3c5669','26333e']
canvas=['486354','3a5045']
for code,colors in enumerate((timber,paper,enamel,canvas),1):
    finishes.update(dict.fromkeys(colors,code))
ink='302a21'
def ticket(x,y,z,a=0):
    # Offset printed waybill with a coloured header and a machine code.
    r=Matrix.Rotation(a,4,'Z')
    def tag(u,v,w,d,c,h):
        p=r@Vector((u,v,0))
        box(x+p.x,y+p.y,z+h,w,d,.0016,c,0,r)
    tag(0,0,.156,.113,'e0d3ad',0)
    tag(-.04,.032,.058,.018,'844124',.001)
    for i,w in enumerate([.055,.038,.049]):tag(.035,.035-i*.011,w,.005,ink,.001)
    for i in range(16):tag((i-7.5)*.0085,-.022,.002+.002*(i*7%3),.042,ink,.001)

def arrows(x,y,z):
    box(x,y-.036,z,.089,.008,.002,ink)
    for u in (-.023,.023):
        box(x+u,y,z,.009,.061,.002,ink)
        for s in (-1,1):
            box(x+u+s*.009,y+.023,z,.01,.029,.002,ink,0,Matrix.Rotation(.71*s,4,'Z'))

# Planked export crate. Recessed lid, raised cross battens, steel hoops
# and nail heads. The underside runners sit directly on the next crate.
box(0,0,.154,.783,.575,.237,'473326',.005)
for i in range(5):
    box(0,(i-2)*.115,.28,.791,.111,.026,timber[i],.002)
for s in (-1,1):
    for i in range(3):
        box(0,.292*s,.077+i*.079,.786,.017,.076,timber[(i+2)%6],.002)
        box(.394*s,0,.077+i*.079,.017,.581,.076,timber[4-i],.002)
    x=.29*s
    for z,h in ((.019,.038),(.300,.02)):
        box(x,0,z,.103,.603,h,timber[4],.003)
    for j in (-1,1):
        box(x,.3*j,.155,.102,.014,.272,timber[3],.002)
        for z in (.067,.241):pin(x,.308*j,z,.008,.004,iron,'Y',7)
    for j in (-1,1):
        for k in (-1,1):pin(x+j*.028,k*.244,.31,.007,.002,iron,n=7)
    for z in (.29,-.29):box(.183*s,z,.161,.025,.028,.269,dark)
    box(.183*s,0,.295,.025,.606,.004,blue)
    box(.183*s,.178,.3,.033,.048,.005,zinc,.001)
    box(0,s*.303,.163,.236,.003,.049,'775031')
    mark('OSWO',0,s*.305,.163,.046,ivory,math.pi if s>0 else 0)
mark('OSWO',0,.118,.295,.094,ink,up=True)
mark('B-650',0,.002,.295,.051,ink,up=True)
ticket(-.062,-.165,.295,-.083)
arrows(.095,-.168,.295)
unit('Dunnage')

# Folded wax paper, linen tape and two loops of tarred parcel string.
box(0,0,.155,.782,.576,.288,paper[0],.024)
for s in (-1,1):
    box(.391*s,0,.153,.007,.511,.237,paper[1],.003)
    for j in (-1,1):
        rod_between((.396*s,j*.248,.264),(.396*s,j*.094,.146),.0037,paper[3],6)
    box(.395*s,0,.099,.006,.491,.106,paper[2],.003)
    box(0,.287*s,.154,.07,.006,.257,paper[1])
    for z in (.006,.302):
        box(.222*s,0,z,.023,.55,.006,paper[3])
        for d in (-.006,.006):pin(.222*s+d,0,z,.0055,.576,'e2c58e','Y',7)
    for j in (-1,1):
        for d in (-.006,.006):pin(.222*s+d,j*.289,.154,.0055,.291,'e2c58e','Z',7)
    pin(.397*s,.008,.153,.0055,.296,wood)
    pin(0,.008,.006 if s<0 else .304,.0055,.792,wood,'X')
box(0,0,.3,.07,.545,.003,paper[2])
box(.224,.009,.307,.036,.028,.006,wood,.002)
mark('B-650',-.104,.132,.302,.052,'68442c',-.068,True)
ticket(-.102,-.139,.303,.081)
arrows(.117,-.13,.303)
unit('Packet')

# Compression sealed instrument case with inset ribs and recessed handle.
box(0,0,.136,.786,.561,.252,enamel[0],.022)
box(0,0,.235,.798,.568,.028,pitch,.007)
box(0,0,.266,.794,.563,.051,enamel[1],.011)
for i in (-1,1):
    box(.317*i,0,.012,.107,.526,.024,dark,.005)
    box(.317*i,0,.3,.112,.546,.02,enamel[0],.006)
    box(.317*i,0,.309,.034,.522,.002,'d8a252')
    for j in (-1,1):
        box(.317*i,.279*j,.129,.079,.017,.209,enamel[1],.006)
        box(.234*i,.29*j,.223,.064,.025,.117,dark,.006)
        box(.234*i,.304*j,.219,.045,.011,.084,zinc,.004)
        pin(.234*i,.311*j,.245,.008,.055,iron,'X')
        box(.234*i,.311*j,.203,.024,.003,.016,iron)
    for j in (-2,-1,0,1,2):
        box(.392*i,j*.091,.122,.015,.037,.163,enamel[1],.006)
    for j in (-1,1):box(.177*i,.108*j,.294,.119,.024,.011,enamel[0],.003)
    box(.084*i,.003,.296,.028,.067,.014,iron,.004)
    pin(.084*i,.003,.302,.011,.038,zinc,'X')
    box(0,.282*i,.122,.215,.003,.103,enamel[2])
    mark('OS - 04',0,.285*i,.12,.051,ivory,math.pi if i>0 else 0)
box(0,.003,.293,.144,.086,.004,dark,.002)
pin(0,.003,.303,.008,.157,iron,'X')
mark('OS - 04',0,.192,.294,.063,'d6c791',up=True)
ticket(.061,-.189,.294)
unit('Transit')

# Heavy waxed sailcloth. Compressed corners, puckering near the webbing
# and contrasting brass keepers on the two tension straps.
bm=bmesh.new()
bmesh.ops.create_cube(bm,size=1,matrix=Matrix.Diagonal((.776,.562,.29,1.)))
bmesh.ops.bevel(bm,geom=list(bm.edges),offset=.056,segments=3,affect='EDGES')
bmesh.ops.subdivide_edges(bm,edges=list(bm.edges),cuts=4,use_grid_fill=True)
bm.normal_update()
for v in bm.verts:
    x,y,z=v.co
    s=abs(x)-.228
    wrinkle=(.008*math.cos(38*x+9*y-17*z)+.005*math.sin(39*y-17*x+12*z))
    v.co+=v.normal*(wrinkle*min(1,abs(s)*16)-.009*math.exp(-s*s*440))
    limit=.144 if abs(x)<.197 and abs(y)<.124 else .154
    v.co.z=max(-.154,min(limit,v.co.z))
for f in bm.faces:f.smooth=True
add(bm,(0,0,.155),canvas[0])
for i in (-1,1):
    x=.226*i
    for z in (.006,.303):
        box(x,0,z,.046,.566,.012,'ac8044',.002)
    for j in (-1,1):
        box(x,j*.282,.154,.046,.013,.299,'9a6a39',.002)
        for s in (-1,1):box(x+s*.024,.125,.306,.006,.052,.008,zinc)
        box(x,.125+j*.027,.306,.055,.007,.008,zinc)
    box(0,.282*i,.156,.757,.014,.041,canvas[1],.006)
box(0,0,.299,.304,.123,.006,canvas[1],.002)
for i in (-1,1):
    for j in range(12):box((j-5.5)*.024,i*.051,.303,.012,.003,.001,'928557')
mark('OSWO',0,0,.305,.071,'c6b995',up=True)
unit('Canvas')
packing=False

# Fork pockets, lower runners, protected feet, corrugated liners.
box(0,0,.102,1.39,1.326,.086,iron,.009)
box(0,0,.148,1.297,1.253,.025,pitch)
for i in (-1,1):
    box(i*.614,0,.039,.122,1.34,.078,dark,.012)
    box(0,i*.657,.116,1.4,.049,.102,red,.006)
    for j in (-1,1):
        x=i*.658;y=j*.623
        box(x,y,.355,.079,.082,.554,edge,.008)
        for z in (.062,.623):
            box(x,y,z,.113,.127,.109,iron,.009)
            box(x,j*.688,z,.056,.004,.041,pitch,.002)
            box(i*.716,y,z,.004,.065,.042,pitch,.002)
        box(i*.29,j*.683,.11,.207,.007,.064,dark)
        box(i*.29,j*.687,.154,.236,.009,.013,zinc)
    for k in range(9):
        box(i*.674,(k-4)*.13,.363,.042,.069,.415,red,.009)
    box(i*.642,0,.378,.035,1.199,.479,red)
    box(i*.655,0,.594,.061,1.19,.058,edge,.006)
    box(0,i*.615,.378,1.24,.033,.479,red)
    for k in (-4,-3,3,4):box(k*.132,i*.646,.36,.066,.045,.401,red,.008)
    box(0,i*.635,.591,1.23,.069,.07,edge,.009)
    box(i*.655,0,.632,.052,1.197,.017,dark)
    box(0,i*.635,.632,1.227,.049,.017,dark)
    # Keeper plates, draw latches and wire handles.
    for j in (-1,1):
        x=.412*j
        box(x,i*.668,.534,.108,.032,.169,iron,.008)
        box(x,i*.694,.532,.064,.025,.135,zinc,.004)
        box(x,i*.707,.545,.033,.014,.083,dark)
        pin(x,i*.708,.592,.014,.112,zinc,'X')
        for zz in (.486,.571):pin(x,i*.717,zz,.008,.009,ivory,'Y',6)
        if i>0:pin(x,.651,.659,.025,.22,iron,'X')
    box(i*.702,0,.322,.019,.39,.163,blue,.004)
    for j in (-1,1):
        box(i*.718,j*.122,.355,.036,.038,.074,zinc,.004)
        pin(i*.74,j*.122,.325,.014,.087,iron,'Z')
    pin(i*.74,0,.284,.015,.258,zinc,'Y')
    box(i*.697,.405,.488,.015,.188,.107,ivory)
    for j in range(5):box(i*.707,.404,.453+.016*j,.006,.13-.011*j,.007,iron)
    box(0,i*.635,.367,.552,.012,.228,blue)
    mark('OSWO',0,i*.643,.385,.138,ivory,0 if i<0 else math.pi)
    mark('B-650   /   OS',0,i*.643,.299,.042,ivory,0 if i<0 else math.pi)
# Four corner clamps seat the runners on the steel cover.
for s in (-1,1):
    for j in (-1,1):
        box(s*.681,j*.566,.016,.169,.142,.031,iron,.006)
        pin(s*.724,j*.566,.041,.024,.023,zinc,'Z',6)
        box(s*.683,j*.566,.064,.042,.087,.064,'81613b',.006)
case=finish('Locker')
# The pivot is on the forward hinge axle. The underside is ribbed too.
box(0,0,.681,1.37,1.307,.074,red,.012)
for i in (-1,1):
    box(i*.651,0,.721,.058,1.26,.039,edge,.006)
    box(0,i*.609,.724,1.349,.071,.044,iron,.006)
    for j in (-1,1):
        box(j*.601,i*.568,.745,.141,.151,.043,zinc,.007)
        pin(j*.601,i*.568,.769,.035,.009,dark)
        box(j*.439,i*.615,.752,.119,.03,.012,safety)
    box(i*.411,-.653,.656,.095,.051,.088,zinc,.005)
    for j in range(4):box(i*(.239+j*.096),0,.726,.045,1.045,.029,edge,.007)
    box(i*.408,0,.623,.057,1.065,.046,iron,.005)
box(0,0,.72,.313,.459,.011,blue)
mark('B-650',0,0,.728,.077,ivory,math.pi/2,True)
lid=finish('Lid',(0,.65,.655))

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
    # Caged lamp recess. The lit glass is mounted at runtime on the
    # two walls of the active bay only.
    box(i*1.579,-.18,.632,.059,.508,.142,iron,.01)
    box(i*1.584,0,.114,.052,2.76,.071,'674d37',.003)
    for j in (-1,1):
        box(i*1.524,-.18,.632+j*.046,.068,.474,.023,blue,.004)
        box(i*1.52,-.18+j*.218,.632,.067,.034,.106,dark,.004)
        pin(i*1.483,-.18+j*.218,.633,.009,.012,zinc,'X',6)
        pin(i*1.559,j*.644,.631,.011,.386,iron,'Y',8)
    for k in range(5):pin(i*1.497,-.18+k*.08-.16,.632,.006,.099,dark,'Z',7)
    pin(i*1.49,-.18,.632,.004,.436,iron,'Y',7)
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
    ob.location=((-2.56+i%6*1.016,2.53-i//6,0) if i<11 else ((i-12.5)*1.016,3.53,0))
well.location=(-1.838,-.708,0)
frame.location=(-1.838,-2.971,.44)
case.location=(1.48,-.501,0)
lid.location=(1.48,.149,.655)
lid.rotation_euler.x=-.97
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
