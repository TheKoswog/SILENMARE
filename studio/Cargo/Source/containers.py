# The same ISO corner centres are used by chain.js, even after capsizing.
def frame(a,c,style):
    for s in sides:
        for l in sides:
            box((s*(a-.085),l*1.132,0),(.148,.159,2.432),c,.011)
            box((s*(a-.08),0,l*1.217),(.145,2.2,.144),tint(c,.82),.008)
            box((0,s*1.155,l*1.22),(2*a-.32,.116,.138),tint(c,.81),.007)
            box((0,s*1.214,l*1.259),(2*a-.35,.013,.042),c)
            for m in sides:
                x=s*(a-.093);y=l*1.13;z=m*1.212
                box((x,y,z),(.18,.177,.176),iron,.015)
                box((x,y,m*1.298),(.162,.159,.012),zinc)
                box((x,y,m*1.305),(.105,.057,.005),rubber,.0018)
                box((x,l*1.22,z),(.081,.006,.058),rubber)
                box((s*(a-.002),y,z),(.006,.071,.083),rubber)
                # Angled guide stripes along the top and lower corner rails.
                for j in range(4):
                    xx=s*(a-.295-.112*j)
                    box((xx,l*1.224,m*1.224),(.071,.008,.109),amber,0,Matrix.Rotation(.37*l,3,'Y'))
                    box((xx,l*1.15,m*1.291),(.071,.108,.006),amber,0,Matrix.Rotation(.37*l,3,'Z'))
        if style!=3:
            box((s*(a-.955),s*1.204,.905),(1.33,.033,.306),black,.007)
            label((s*(a-.955),s*1.224,.905),-X*s*1.29,Z*.285,style)
            for j in range(2):
                xx=-s*(a-.407+j*.19)
                box((xx,s*1.203,.912),(.162,.04,.189),tint(c,.65))
                for l in range(5):box((xx,s*1.229,.842+l*.034),(.14,.023,.012),iron)
    if style!=3:
        for s in sides:
            box((0,s*1.1,-1.21),(2*a-.34,.14,.135),iron)
            for i in range(2):
                x=(2*i-1)*1.046
                box((x,s*1.219,-1.217),(.315,.012,.111),black)
                box((x,s*1.225,-1.254),(.304,.014,.018),zinc)
def panels(p,u,v,w,h,N,depth,c,mark=0,fade=.43):
    # Pressed sheet with tapered returns at both ends of the flutes.
    norm=u.cross(v)
    band=[(0,0),(.16,0),(.305,1),(.695,1),(.84,0)]
    prev=[]
    width=7.25 if w>7 else 4.77
    rect=swatch(area=.97)
    for j in range(len(band)*N+1):
        f,height=band[j%len(band)]
        a=(j//len(band)+f)/N
        x=w*(a-.5)
        row=[]
        for b in (0,.055,.945,1):
            y=h*(b-.5)
            edge=0 if b in (0,1) else 1
            relief=edge*height
            point=V(p)+x*u+y*v+norm*depth*relief
            ink=(.5+x/width,mark*4+.5+4*(y-fade)/width) if mark else (0,0)
            row.append((point,uvrect(rect,a,b),ink,(.66+.34*height)*(.75+.25*edge)))
        if prev:
            for i in range(3):
                q=list(zip(prev[i],row[i],row[i+1],prev[i+1]))
                face(q[0],c,norm,*q[1:])
        prev=row
def doors(a,c,style):
    # Deep door reveals, pressed ribs, vertical lock rods, cams, grab handles.
    x=-a
    for s in sides:
        box((x+.102,s*.54,0),(.062,1.08,2.345),rubber)
        box((x+.074,s*.54,0),(.043,1.027,2.267),c,.012)
        for j in range(-2,3):
            box((x+.048,s*.54,j*.4),(.051,.934,.192),tint(c,.92),.017)
        for z in [-.954,-.37,.31,.941]:
            box((x+.012,s*.988,z),(.045,.208,.087),iron,.008)
            cylinder((x-.021,s*1.057,z),.031,.113,zinc,Z,8)
        for k in sides:
            y=s*(.536+k*.325)
            cylinder((x-.01,y,0),.024,2.308,zinc,Z,10)
            for z in [-1.128,-.612,.58,1.128]:
                box((x-.021,y,z),(.073,.108,.078),iron)
                box((x-.052,y,z),(.021,.077,.043),zinc)
            box((x-.051,y-.103*s,-.199),(.052,.284,.042),zinc,.007)
            box((x-.06,y-.194*s,-.206),(.089,.066,.119),black)
            box((x-.111,y-.194*s,-.24),(.017,.018,.095),amber)
        label((x+.014,s*.53,.801),-Y*.557,Z*.132,style)
        box((x+.004,s*.536,.334),(.026,.343,.154),iron)
        for j in range(4):box((x-.011,s*.528,.385-j*.032),(.006,.253-j*.027,.012),bone)
        box((x+.012,s*.54,-.69),(.02,.255,.259),bone,0,Matrix.Rotation(.785,3,'X'))
        box((x-.003,s*.54,-.69),(.016,.218,.221),rust if style==0 else amber,0,Matrix.Rotation(.785,3,'X'))
        box((x-.014,s*.54,-.69),(.01,.159,.04),bone)

def roof_tag(a,style,z):
    for s in sides:
        x=s*(a-.956)
        box((x,s*.827,z),(1.316,.314,.019),black)
        label((x,s*.827,z+.011),X*s*1.287,Y*s*.277,style)

def canvas(a):
    # Waxed tarpaulin. The centre sags between bows while the edges pucker
    # towards eyelets on two continuous lines of lacing.
    tarp='596954'
    def top(u,v):
        q=14*u
        return (1.225-.115*sin(pi*q)**2*(.41+.59*(1-v*v))-.052*v*v
            +.014*cos(q*5.8+v*6)+.018*sin(8.7*q+v*5)*v**4)
    prev=[]
    for i in range(113):
        u=i/112;x=(u-.5)*(2*a-.332)
        row=[]
        for j in range(15):
            v=(j-7)/7
            z=top(u,v)
            row.append(((x,1.151*v,z),coord(18+2002*u,1016-470*v),
                        (.5+x/7.12,8.5+v*.65),.93+.51*(z-1.17)+.029*sin(j*4+i)))
        if prev:
            for j in range(14):
                q=list(zip(prev[j],row[j],row[j+1],prev[j+1]))
                face(q[0],tarp,Z,*q[1:],smooth=True)
        prev=row
    for i in range(15):
        x=(i/14-.5)*(2*a-.332)
        for s in sides:
            p=(x,s*1.113,top(i/14,.97*s))
            q=(x,s*1.208,1.25)
            pipe(p,q,.016,'b3a185',6)
            cylinder(q,.036,.025,brass,Z,8)
        if i in [2,5,9,12]:
            for j in range(10):
                def point(v):return (x,v*1.155,top(i/14,v)+.008)
                beam(point(j/5-1),point((j+1)/5-1),.069,.024,'323b36')
    for s in sides:
        box((0,s*1.204,1.137),(2*a-.34,.036,.135),tarp)
        for i in range(29):
            x=(i/28-.5)*(2*a-.54)
            cylinder((x,s*1.227,1.126),.032,.016,brass,Y,8)
            if i<28:
                pipe((x,s*1.229,1.13-.101*(i%2)),(x+(2*a-.54)/28,s*1.229,1.13-.101*((i+1)%2)),.015,'b39d77',5)

def cold_unit(a):
    # Twin axial condensers, concentric guards, louvres and service hatch.
    box((a-.154,0,0),(.261,2.217,2.313),iron,.03)
    for s in sides:
        y=.528*s
        box((a-.029,y,.506),(.063,1.015,1.081),black,.028)
        for j in range(9):
            t=j*tau/9
            box((a+.009,y+.23*cos(t),.5+.23*sin(t)),(.028,.369,.088),iron,.009,Matrix.Rotation(t+.31,3,'X'))
        for r in (.144,.236,.343,.43):
            rim((a+.045,y,.5),r,.01,zinc,X,28,4)
        cylinder((a+.04,y,.5),.094,.079,zinc,X,16)
        for j in range(3):
            box((a+.057,y,.5),(.026,.935,.019),iron,0,Matrix.Rotation(j*pi/3,3,'X'))
        box((a+.022,s*.497,-.57),(.075,.956,.86),black,.014)
        for j in range(13):
            box((a+.062,s*.497,-.930+j*.058),(.038,.921,.031),zinc,0,Matrix.Rotation(-.32,3,'Y'))
        for z in [-.166,.235]:
            box((0,s*1.184,z),(2*a-.417,.037,.101),'29788a')
        box((0,s*1.19,1.02),(2*a-.4,.021,.05),'266379')

def tank(a,c):
    # Pressure tank held clear of the envelope by an open ISO frame.
    def pt(x,r,t):return V((x,r*cos(t),r*sin(t)))
    profile=[(-2.748,.21),(-2.695,.55),(-2.584,.817),(-2.439,.972),(-2.3,1.02),(-2.21,1.028)]
    profile+= [(-x,r) for x,r in profile[::-1]]
    for (x,r),(xx,rr) in zip(profile,profile[1:]):
        for j in range(40):
            u,v=tau*j/40,tau*(j+1)/40
            points=[pt(x,r,u),pt(xx,rr,u),pt(xx,rr,v),pt(x,r,v)]
            side=1 if sin((u+v)/2)>0 else -1
            ink=[(.5-p.x*side/4.67,4.5+(p.z-.36)*.934) for p in points] if abs(cos((u+v)/2))<.79 else None
            face(points,'d6d5c9',pt(0,1,(u+v)/2),[coord(1024+p.x*351,525+(j+k)*24) for p,k in zip(points,[0,0,1,1])],ink,smooth=True)
    for s in sides:
        cylinder((s*2.75,0,0),.267,.11,iron,X,20)
        cylinder((s*2.815,0,0),.18,.1,amber,X,12)
        for y in sides:
            for z in sides:
                beam((s*2.92,y*.43,z*1.174),(s*2.92,y*1.144,z*.388),.117,.125,c,.009)
                beam((s*2.106,y*1.163,z*1.19),(s*2.948,y*1.163,z*.169),.083,.131,c)
            box((s*2.39,y*1.201,.37),(.727,.044,.69),iron)
            label((s*2.39,y*1.226,.578),-y*X*.69,Z*.164,3)
            box((s*2.39,y*1.23,.223),(.267,.014,.267),amber,0,Matrix.Rotation(pi/4,3,'Y'))
        for x in [1.83,2.207]:
            cylinder((s*x,0,0),1.043,.079,iron,X,40,False)
            rim((s*x,0,0),1.04,.013,zinc,X,40,5)
        box((0,s*1.156,0),(5.82,.114,.083),c,.009)
        box((s*2.95,-.588,0),(.061,.06,2.311),c)
        for j in range(8):pipe((s*2.97,-1.105,-.991+.279*j),(s*2.97,-.59,-.991+.279*j),.023,zinc)
    # Raised longitudinal walkway and maintenance lids.
    for y in [-.77,-.44]:
        box((0,y,1.101),(5.921,.057,.107),iron)
    for j in range(65):
        box((-2.88+j*.09,-.606,1.157),(.051,.448,.039),zinc)
    for x in [-1.52,0,1.52]:
        cylinder((x,0,1.038),.339,.166,black,Z,28)
        cylinder((x,0,1.135),.356,.069,c,Z,28)
        rim((x,0,1.189),.26,.024,zinc,Z,24,6)
        cylinder((x,0,1.184),.176,.041,iron,Z,20)
        for j in range(8):
            cylinder((x+.307*cos(j*pi/4),.307*sin(j*pi/4),1.19),.032,.053,zinc,Z,6)
    pipe((-2.86,.574,.987),(2.773,.574,.987),.059,amber,12)
    for x in (-2.73,-1.81,-.77,.77,1.81,2.73):
        cylinder((x,.574,.987),.09,.065,iron,X)
        box((x,.574,.881),(.069,.084,.181),iron)
    for s in sides:
        for k in sides:
            beam((s*1.005+k*.414,.81,1.089),(s*1.005+k*.414,1.102,1.21),.039,.047,iron)
        box((s*1.005,.81,1.11),(1.044,.305,.054),black,.012)
        label((s*1.005,.81,1.14),X*1.02,Y*.266,3)

for style,(key,c) in enumerate([('Dry20','bc4f33'),('Tarp40','237477'),('Cold20','dedacc'),('Tank20','d89021')]):
    part=Part(key,'01')
    a=6.08 if style==1 else 3.03
    frame(a,c,style)
    if style==3:
        tank(a,c)
    else:
        box((0,0,-.095),(2*a-.394,2.243,2.139),tint(c,.41))
        for s in sides:
            panels((0,s*1.132,0),-s*X,Z,2*a-.291,2.35,42 if style==1 else 21,
                   .053 if style!=2 else .021,c,1)
        panels((0,0,-1.177),X,-Y,2*a-.31,2.241,22 if style!=1 else 45,.049,c,2,0)
        if style==1:canvas(a)
        else:
            panels((0,0,1.176),X,Y,2*a-.31,2.243,22 if style==0 else 12,.061 if style==0 else .033,c,2,0)
            roof_tag(a,style,1.249 if style==0 else 1.219)
        if style==2:cold_unit(a)
        else:panels((a-.083,0,0),Y,Z,2.224,2.337,9,.06,c)
        doors(a,c,style)
    part.finish()
