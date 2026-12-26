group('09   /   Accommodation')
def rail(a,b,height=.99,n=5,skip=(),col=cream):
    a=V(a);b=V(b)
    for i in range(n+1):
        p=a.lerp(b,i/n);tube(p,p+V((0,0,height)),.023,col,9)
    for i in range(n):
        if i in skip:continue
        for h0 in [.39,.692,1]:
            u=V((0,0,h0*height))
            tube(a.lerp(b,i/n)+u,a.lerp(b,(i+1)/n)+u,.02 if h0<1 else .028,col,9)
def life(x,y,z,n,r=.375):
    p=V((x,y,z));n=V(n);u=Z;v=n.cross(V(Z))
    ring(p,r,.093,orange,n,36,10);ring(p,r+.127,.012,rope,n,32,6)
    for i in [0,1,2,3]:
        a=i*pi/2+.66
        ds=[p+(v*cos(t)+V(Z)*sin(t))*r for t in np.linspace(a-.157,a+.157,6)]
        line(ds,.097,white,10)
        q=p+(v*cos(a)+V(Z)*sin(a))*(r+.067)
        tube(q,q+(q-p).normalized()*.068,.014,white)
def ladder(x,y,z,t):
    for j in [-1,1]:
        line([(x-.23,y+j*.248,z),(x,y+j*.248,z),(x,y+j*.248,t+.65),(x-.071,y+j*.248,t+.83),(x-.272,y+j*.248,t+.83)],.026,steel)
    for q in np.arange(z+.19,t+.08,.268):
        tube((x,y-.252,q),(x,y+.252,q),.022,steel,8)
def door(p,n):
    p=V(p);n=V(n);t=V(Z).cross(n)
    R=Matrix([t,V(Z),n]).transposed()
    box(p,(.925,2.03,.070),blue,.034,R)
    box(p+n*.052,(.835,1.941,.064),cream,.032,R)
    for i in [-1,1]:
        for dz in [-.7,-.29,.21,.76]:
            cylinder(p+n*.109+t*.397*i+V((0,0,dz)),.039,.132,steel,8,Z)
    q=p+n*.09+V((0,0,.408))
    cylinder(q,.205,.052,black,24,n);cylinder(q+.033*n,.171,.019,glass,24,n)
    ring(q+n*.049,.194,.013,steel,n,24,6)
    q=p+n*.14+t*.291-V((0,0,.087))
    cylinder(q,.045,.12,black,12,n)
    tube(q+.056*n,q+.056*n-t*.18,.024,bright)
    box(p+n*.088-V((0,0,.506)),(.296,.183,.025),blue,.012,R)
    for dz in [-.56,-.53,-.50,-.47,-.44]:
        tube(p+n*.108+V((0,0,dz))-t*.12,p+n*.108+V((0,0,dz))+t*.12,.009,steel,6)
def light(p,n):
    box(p,(.134,.134,.13),black,.016)
    cylinder(V(p)+V(n)*.052-V((0,0,.072)),.081,.12,lamp,12)
    cylinder(V(p)+V(n)*.052-V((0,0,.14)),.085,.018,black,12)
    a=bpy.data.lights.new('Warm bulkhead light','POINT');a.energy=13;a.color=(1,.57,.24);a.shadow_soft_size=.17
    ob=bpy.data.objects.new('Deck lighting',a);parts[key][2].objects.link(ob);ob.location=V(p)+V(n)*.19-V((0,0,.19))
box((4,0,3.656),(6,4.38,2.55),cream,.063)
box((4,0,2.55),(6.075,4.46,.336),blue,.035)
box((4,0,4.912),(6.48,5.432,.185),blue,.025)
box((4,0,5.017),(6.49,5.47,.068),deck,.014)
box((4,0,4.943),(6.502,5.489,.051),cream,.008)
for k in [-1,1]:
    n=(0,k,0)
    for i,x in enumerate([1.45,2.4,3.44,4.49,5.53,6.57]):
        beam((x,2.17*k,4.37),(x,2.653*k,4.86),.096,.075,cream)
        if i in (1,4):light((x,2.26*k,4.43),n)
    for x in [1.651,2.783,3.941,5.102]:
        box((x,2.194*k,3.987),(.824,.077,.686),black,.037)
        box((x,2.239*k,3.987),(.715,.022,.574),glass,.011)
        box((x,2.287*k,4.355),(.926,.191,.04),cream,.009)
        for i in [-1,1]:box((x+.401*i,2.244*k,3.987),(.026,.02,.547),steel)
    for x in [1.92,4.602]:
        box((x,2.208*k,3.113),(1.17,.073,.52),black,.022)
        for j in range(7):box((x,2.275*k,2.912+.065*j),(1.09,.073,.028),steel,0,Matrix.Rotation(-k*.36,3,'X'))
    door((6.276,k*2.19,3.618),n)
    for z in [2.817,2.955]:
        tube((1.19,2.269*k,z),(5.672,k*2.269,z),.025,steel)
    rail((.86,k*2.66,5.046),(7.14,k*2.66,5.046),.944,7)
    life(5.756,k*2.75,5.572,n,.321)
    door((1,k*1.387,3.601),(-1,0,0))
    light((.961,k*.811,4.49),(-1,0,0))
    for z in (3.103,4.035):
        cylinder((1,k*.531,z),.235,.105,blue,20,X)
        cylinder((.932,k*.531,z),.186,.016,glass,20,X)
    box((7.035,k*.992,3.932),(.071,.689,.557),blue,.018)
    box((7.085,k*.992,3.932),(.032,.58,.469),glass,.013)
    life(7.144,k*.929,3.056,X,.293)
    light((7.048,k*1.306,4.53),X)
    for y in [k*1.974,k*1.871]:
        tube((7.068,y,2.5),(7.068,y,4.859),.032,steel)
door((7,0,3.611),X)
rail((.86,-2.66,5.046),(.86,2.66,5.046),.944,6)
rail((7.12,-2.66,5.046),(7.12,2.66,5.046),.944,7,(1,))
ladder(7.36,-1.536,2.616,5.047)
for k in [-1,1]:
    line([(1.23,2.201*k,2.473),(1.23,2.35*k,2.54),(1.23,2.35*k,4.4),(1.23,2.221*k,4.51)],.022,blue)
    cylinder((1.64,2.32*k,3.097),.081,.425,orange)
    ring((1.64,2.32*k,3.2),.085,.018,cream)
# Chamfered bridge with raked windscreen, bonded glazing, wiper arms and visor.
group('10   /   Wheelhouse')
def cabinloop(z,front,rear,w0,cut):
    return [(x,k*y,z) for x,y,k in [(front,w0-cut,-1),(front+cut,w0,-1),(rear-cut,w0,-1),(rear,w0-cut,-1),(rear,w0-cut,1),(rear-cut,w0,1),(front+cut,w0,1),(front,w0-cut,1)]]
loft([cabinloop(z,1.48,6.164,2.016,.399) for z in [5.04,6.036]],cream,.03)
loft([cabinloop(z,1.44,6.195,2.055,.399) for z in [5.676,5.987]],blue,.015)
lo= cabinloop(5.988,1.46,6.176,2.024,.40)
hi= cabinloop(7.165,1.224,6.278,2.113,.47)
for i in range(8):
    j=(i+1)%8
    section=[V(p) for p in (lo[i],lo[j],hi[j],hi[i])]
    sideN=(section[1]-section[0]).cross(section[-1]-section[0]).normalized()
    loft([section,[p-sideN*.014 for p in section]],pane)
loft([cabinloop(z,1.486,6.126,1.989,.419) for z in [5.962,6.012]],deck)
for i,segs in enumerate([1,5,1,5,1,5,1,5]):
    a,b,c,d=map(V,[lo[i],lo[(i+1)%8],hi[i],hi[(i+1)%8]])
    norm=(b-a).cross(c-a).normalized()
    for j in range(segs+1):
        aa=a.lerp(b,j/segs);cc=c.lerp(d,j/segs)
        beam(aa,cc,.104 if j in (0,segs) else .071,.104,cream,.009)
    for j in range(segs):
        aa=a.lerp(b,j/segs+.016);cc=c.lerp(d,j/segs+.016)
        bb=a.lerp(b,(j+1)/segs-.016);dd=c.lerp(d,(j+1)/segs-.016)
        for pp,qq in [(aa,cc),(bb,dd),(aa,bb),(cc,dd)]:tube(pp+norm*.029,qq+norm*.029,.025,black,7)
        if i==7 and not game:
            tip=cc.lerp(dd,.563)+norm*.09
            bottom=aa.lerp(bb,.272)+norm*.086+V((0,0,.17))
            tube(tip,bottom,.018,black);tube(bottom,bottom+V((-.098,0,.58)),.021,black)
            box(tip,(.102,.151,.114),black,.012)
for z1,z2,dilation,m in [(7.121,7.232,.14,black),(7.228,7.402,.22,orange),(7.388,7.477,.256,cream),(7.476,7.52,.17,deck)]:
    loft([cabinloop(z,1.223-dilation,6.285+dilation,2.11+dilation,.45) for z in (z1,z2)],m,.017)
for k in [-1,1]:
    y=k*2.335
    box((2.154,y,7.175),(.586,.225,.141),blue,.018)
    if not game:
        cylinder((2.15,y,7.326),.115,.166,star if k>0 else port,16)
        cylinder((2.15,y,7.429),.135,.044,black)
    lettering('OSWO   |   07',(3.532,k*2.063,5.842),(0,k,0),.227)
    box((5.729,2.07*k,6.079),(.23,.11,.52),orange,.025)
    if not game:
        y0=1.442
        flood((1.136,y0*k,7.635),pi,.43)
        tube((1.35,k*y0,7.49),(1.143,k*y0,7.649),.043,black)
    # SOLAS rafts on the bridge roof.
    for x in (2.376,3.091):box((x,k*1.607,7.628),(.163,.728,.197),black,.014)
    cylinder((2.76,1.604*k,7.938),.306,1.10,cream,24,X)
    for x in (2.21,3.31):sphere((x,k*1.604,7.938),(.132,.305,.305),cream)
    for x in (2.402,3.108):cylinder((x,k*1.604,7.938),.319,.057,black,24,X)
    for x in [2.109,3.414]:cylinder((x,k*1.604,7.938),.117,.05,orange,16,X)
    rail((3.5,k*2.075,7.504),(6.031,k*2.075,7.504),.698,4,(),steel)
    # Twin swept engine uptakes with louvres and heat shields.
    x=5.507; y=1.29*k
    box((x,y,7.632),(1.133,1.035,.21),blue,.027)
    def stack(z,dx,r):
        return [(x+dx+a*r,y+b*r,z) for a,b in [(-1,-.7),(-.72,-1),(.72,-1),(1,-.7),(1,.7),(.72,1),(-.72,1),(-1,.7)]]
    for j,(z,d,m) in enumerate([(7.718,8.65,blue),(8.65,8.872,cream),(8.872,9.098,orange),(9.098,9.407,black)]):
        loft([stack(t,(t-7.7)*.128,.429-(t-7.7)*.047) for t in [z,d]],m,.009)
    for j in range(7):
        z=7.91+j*.086
        box((x+.128*(z-7.7),y+k*(.434-.047*(z-7.7)),z),(.546,.034,.052),black,.006)
    line([(x+.19,y,9.34),(x+.24,y,9.586),(x+.535,y,9.86)],.258,black,24)
    q=V((x+.549,y,9.882));n=V((.295,0,.274)).normalized()
    ring(q,.259,.026,steel,n,28);cylinder(q,.242,.018,coal,24,n)
    tube((5.061,k*.33,7.55),(5.09,k*.33,8.03),.049,cream)
    # Satcom dome.
    cylinder((4.267,k*1.336,7.878),.089,.746,steel)
    cylinder((4.267,k*1.336,8.188),.228,.162,blue)
    sphere((4.267,k*1.336,8.369),(.322,.322,.356),cream)
    ring((4.267,k*1.336,8.305),.318,.014,steel)
rail((6.141,-1.912,7.514),(6.141,1.912,7.514),.694,5,(3,),steel)
ladder(6.62,.772,5.176,7.52)
group("11   /   Communications")
for y in [-.4,.4]:
    for x in [3.48,4.55]:
        tube((x,y,7.538),(4.043,.12*y,11.26),.058,blue,12)
for z in np.arange(7.74,10.685,.276):
    tx=3.48+.563*(z-7.53)/3.72
    tube((tx,-.292,z),(tx,.292,z),.018,steel,8)
for z,t in [(8.79,1.17),(9.879,1.42),(10.97,.85)]:
    box((4,0,z),(.166,t*2,.112),blue,.01)
    for k in [-1,1]:
        tube((4.04,0,z-.38),(4,k*t*.74,z),.03,steel)
        cylinder((4,k*t,z+.19),.078,.29,cream)
        cylinder((4,k*t,z+.805),.016,1.01,black,7)
        if z>10:cylinder((4,k*t,z+.33),.056,.096,lamp)
tube((4.04,0,8.02),(4.04,0,12.233),.094,blue,12,.067)
if not game:
    cylinder((4.04,0,12.227),.116,.218,lamp)
    cylinder((4.04,0,12.369),.14,.071,black)
for z in [9.77,10.71,11.65]:
    cylinder((4.04,0,z),.117,.059,cream)
for k in [-1,1]:
    sag((4,k*1.362,9.86),(6.11,k*1.822,7.52),.175,.012)
    cylinder((1.852,k*.86,8.29),.019,1.56,steel)
    cylinder((1.852,k*.86,9.69),.012,1.34,black)
cylinder((2.423,0,8.289),.123,1.542,blue)
cylinder((2.423,0,9.07),.242,.24,cream)
group("12   /   Radar",(2.423,0,9.21))
box((2.423,0,9.286),(.196,2.797,.181),cream,.035,Matrix.Rotation(.145,3,'Z'))
box((2.423,0,9.198),(.355,.456,.206),cream,.029)
