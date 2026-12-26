# Hydraulic luffing salvage crane. Local pivots coincide with slew and trunnion centres.
cx=-.601
group("13   /   Crane stool")
cylinder((cx,0,2.491),.766,.251,blue,36,b=.03)
tube((cx,0,2.559),(cx,0,4.384),.572,blue,32,.428)
for i in range(12):
    a=tau*i/12
    beam((cx+cos(a)*.68,sin(a)*.68,2.544),(cx+cos(a)*.499,sin(a)*.499,3.101),.078,.065,blue)
    cylinder((cx+cos(a)*.706,sin(a)*.706,2.635),.049,.056,steel,6)
for z,r,mat in [(4.212,.521,steel),(4.31,.592,black),(4.409,.583,orange)]:
    cylinder((cx,0,z),r,.113,mat,36,b=.01)
for k in (-1,1):
    box((cx,k*1.34,2.408),(1.36,.037,.017),gold)
    for i in range(7):
        box((cx-.632+i*.2,k*1.578,2.412),(.066,.264,.015),gold,0,Matrix.Rotation(.52,3,'Z'))
group("14   /   Crane slew",(cx,0,4.384))
box((cx,0,4.684),(1.162,1.104,.508),orange,.056)
box((cx+.568,0,5.036),(.398,.975,.857),blue,.042)
for j in range(6):box((cx+.776,0,4.802+j*.089),(.031,.84,.029),black)
for k in (-1,1):
    box((cx-.25,k*.494,5.157),(.6,.098,.835),orange,.041)
    beam((cx+.432,k*.476,4.815),(cx-.193,k*.476,5.507),.138,.147,orange,.017)
    cylinder((cx-.253,k*.561,5.399),.143,.131,black,24,Y)
    cylinder((cx-.253,k*.629,5.399),.096,.034,steel,18,Y,.009)
    for j in range(6):
        cylinder((cx-.253+.113*sin(j*pi/3),k*.64,5.399+.113*cos(j*pi/3)),.015,.023,bright,6,Y)
    for j in range(3):
        sag((cx+.185,k*(.552+j*.021),4.846),(cx-.763,k*(.541+j*.021),4.424),.241+j*.045,.018,rubber,12)
cylinder((cx+.06,0,5.165),.259,.78,black,20,Y)
for t in np.arange(-.353,.361,.048):ring((cx+.06,t,5.165),.263,.023,steel,Y,18,5)
group("15   /   Luffing jib",(cx-.25,0,5.399),"14   /   Crane slew")
def jib(t,k,level):
    return (-.851-10.725*t,k*(.385-.214*t),5.376+1.02*t+level*(.326-.177*t))
for k in (-1,1):
    for l in [-1,1]:
        beam(jib(0,k,l),jib(1,k,l),.081,.083,blue,.009)
    for i in range(14):
        t=i/14;q=(i+1)/14
        beam(jib(t,k,1),jib(t,k,-1),.057,.055,blue,.006)
        beam(jib(t,k,(-1)**i),jib(q,k,(-1)**(i+1)),.046,.049,blue,.005)
        beam(jib(t,k,1),jib(q,-k,1),.038,.038,steel)
        if i%2==0:beam(jib(t,k,-1),jib(t,-k,-1),.051,.05,blue)
    p=V((-.881,k*.392,4.517));q=V(jib(.367,k,-1))
    if not game:
        cylinder(p,.145,.22,black,16,Y)
        tube(p,p.lerp(q,.609),.101,orange,16)
        tube(p.lerp(q,.583),p.lerp(q,.638),.122,black,14)
        tube(p.lerp(q,.633),q,.064,bright,16)
    cylinder(q,.121,.232,orange,16,Y)
    cylinder(q+V((0,k*.128,0)),.068,.03,steel,16,Y)
    box((-11.51,k*.235,6.357),(.613,.099,.457),gold,.035)
    cylinder((-11.644,k*.304,6.353),.083,.063,black,16,Y)
    box((-2.05,k*.402,5.485),(1.762,.055,.453),orange,.014,Matrix.Rotation(.094,3,'Y'))
    lettering('SWL   5.0 T',(-2.049,k*.436,5.481),(0,k,0),.253,black,'bahnschrift',.94,up=(.094,0,1))
    sag((-.77,k*.132,5.918),(-11.64,k*.123,6.556),.124,.016,black,22)
    tube((-.731,k*.134,5.31),(-.77,k*.132,5.918),.019,black)
    cylinder((-.77,k*.132,5.83),.091,.084,steel,12,Y)
    cylinder((-11.641,k*.123,6.359),.207,.083,black,20,Y)
group("16   /   Hook",(-11.68,0,6.394),"15   /   Luffing jib")
for k in [-1,1]:
    if not game:tube((-11.759,.123*k,6.369),(-11.759,k*.123,4.773),.017,black,9)
    box((-11.759,k*.126,4.735),(.343,.056,.418),gold,.029)
    for i in range(3):
        box((-11.866+i*.115,k*.157,4.73),(.049,.019,.293),black,0,Matrix.Rotation(.361,3,'Y'))
cylinder((-11.759,0,4.735),.171,.188,black,18,Y)
cylinder((-11.759,0,4.509),.082,.162,steel,12)
line([(-11.759,0,4.46),(-11.86,0,4.29),(-11.85,0,4.212),(-11.78,0,4.152),(-11.68,0,4.152),(-11.607,0,4.239),(-11.606,0,4.305)],.044,steel,10)
tube((-11.759,0,4.433),(-11.607,0,4.239),.013,bright)

# Bridge interior behind the individual panes.
group("17   /   Navigation")
box((2.057,0,6.027),(.621,3.145,.193),blue,.039)
box((2.058,0,6.124),(.692,3.076,.048),black,.018)
box((3.618,0,7.135),(4.174,3.747,.047),cream)
for y in [-1.17,-.65,.59,1.154]:
    R=Matrix.Rotation(-.357,3,'Y')
    box((2.155,y,6.276),(.094,.394,.267),black,.021,R)
    box((2.207,y,6.299),(.014,.302,.191),cyan,0,R)
for y in (-.756,.749):
    cylinder((3.115,y,6.144),.077,.368,steel)
    box((3.121,y,6.325),(.534,.513,.133),black,.054)
    box((3.34,y,6.573),(.109,.521,.497),blue,.042,Matrix.Rotation(.116,3,'Y'))
    box((3.397,y,6.846),(.124,.313,.134),black,.04)
ring((2.436,0,6.27),.241,.022,rope,X)
for j in range(6):
    tube((2.436,0,6.27),(2.436,.266*sin(pi*j/3),6.27+.266*cos(pi*j/3)),.015,steel)
for x in (2.524,4.939):
    box((x,0,7.099),(.111,2.465,.019),lamp)
    li=bpy.data.lights.new("Chart lamp","POINT");li.color=(1,.497,.175);li.energy=45;li.shadow_soft_size=.54
    ob=bpy.data.objects.new('Chart lamp',li);parts[key][2].objects.link(ob);ob.location=(x,0,6.924)
