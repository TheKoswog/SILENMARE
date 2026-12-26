# Longitudinal stations from the game's deck envelope, with an immersed run and transom.
stations=[(-24,.045,1.12),(-23,.76,.93),(-21,1.78,.59),(-18,2.60,.22),(-15,2.91,.05),(-3.43,3.,0),(5,3.,0),(8.5,2.93,.04),(9.5,2.64,.08),(10,2.15,.09)]
def interp(x,n):
    for i in range(len(stations)-1):
        a,p,q,b=[stations[max(0,min(len(stations)-1,j))] for j in [i-1,i,i+1,i+2]]
        if x<=q[0]:
            t=max(0,min(1,(x-p[0])/(q[0]-p[0])))
            m=(q[n]-a[n])*(q[0]-p[0])/(q[0]-a[0])
            l=(b[n]-p[n])*(q[0]-p[0])/(b[0]-p[0])
            return p[n]+(q[n]-p[n])*t*t*(3-2*t)+t*(1-t)*((1-t)*m-t*l)
    return q[n]
def w(x):return min(3,interp(x,1))
def h(x):return 2.36+interp(x,2)
xs=[-24,-23.92]+list(np.arange(-23.8,-14.9,.25))+list(np.arange(-14.75,8,.5))+list(np.arange(8,9.99,.125))+[10]
group("01   /   Shell and keel")
profile=[(0.24,-2.57),(.48,-2.50),(.65,-2.36),(.79,-2.1),(.89,-1.76),(.95,-1.26),(.976,-.69),(.991,-.19),(.997,.40),(1,1.37),(1,2.31)]
def frame(x):
    bow=max(0,(-x-16)/8)**2; aft=max(0,(x-3)/7)**2
    def pt(y,z):
        f=max(0,(2.31-z)/4.88)
        taper=(1-f*.79*bow)*(1-aft*f**2*.81)
        return (x+1.95*bow*f-2.7*aft*f*f,y*w(x)*taper,z+(h(x)-2.36)*max(0,z/2.31)+aft*2.01*f**2)
    return [pt(k*i,z) for k,pr in [(-1,profile[::-1]),(1,profile)] for i,z in pr]
loft([frame(x) for x in xs],navy,0,True,True)
def course(x,k,d,z):return (x,k*(w(x)+d),h(x)+z)
def band(start,end,z1,z2,d1,d2,k,m,b=0):
    loc=[start]+[a for a in xs if start<a<end]+[end]
    loft([[course(x,k,d,z) for d,z in [(d1,z1),(d2,z1),(d2,z2),(d1,z2)]] for x in loc],m,b)
loft([[(x,k*w(x),h(x)+z) for k,z in [(-1,-.066),(1,-.066),(1,0),(-1,0)]] for x in xs],deck)
ports=[-17.25,-14.9,-11.5,-8.5,-5.5,-2.5,.28,2.5,5.5,8.25]
for k in (-1,1):
    band(-23.92,10,-.41,-.27,-.018,.095,k,black,.016)
    band(-23.85,10,-.31,-.29,.09,.103,k,steel)
    band(-23.88,10,.218,.316,-.088,.01,k,blue)
    band(-23.88,10,.306,.345,-.12,.035,k,black,.009)
    last=-23.88
    for a in ports+[10.34]:
        band(last,a-.34,-.06,.222,-.074,0,k,blue)
        last=a+.34
    # Rising forecastle.
    loft([[course(x,k,d,z) for d,z in [(-.07,.31),(0,.31),(0,.355+.42*((x+16)/8)**2),(-.07,.355+.42*((x+16)/8)**2)]] for x in xs if x<=-16],blue)
    line([course(x,k,-.04,.355+.42*((x+16)/8)**2) for x in xs if x<=-16],.051,black)
    for x in np.arange(-23,9.7,1.12):
        beam(course(x,k,-.17,.008),course(x,k,-.08,.29),.047,.067,steel)
    for x in (-21.,-18.3,-12.9,-3.65,4,9.15):
        box(course(x,k,.027,.136),(.52,.065,.14),black,.025)
        box(course(x,k,.063,.136),(.4,.014,.078),coal)
    # Welded bilge runners.
    line([(x,k*(w(x)*.90),-1.72) for x in np.linspace(-15,2,12)],.07,red)
    for pos in [-14.64,3.85]:
        for j in range(14):
            z=-.82+j*.16; y=w(pos)*float(np.interp(z,[t[1] for t in profile],[t[0] for t in profile]))
            box((pos,k*(y+.005),z),(.127 if j%2 else .205,.019,.029),white)
            if j in (0,4,8,12):lettering(str(14+j),(pos-k*.19,k*(y+.014),z), (0,k,0),.146)
    # Fitted lettering on curved bow.
    word="OSWO MARINER"
    for i,ch in enumerate(word):
        if ch==' ':continue
        x=-17.58-k*(i-5.5)*.347
        slope=(w(x+.01)-w(x-.01))/.02
        lettering(ch,(x,k*(w(x)+.019),1.13+.52*(h(x)-2.62)),(-slope,k,0),.695,white,'bahnschrift',.91)
    for i in range(2):
        x=-20.65+i*.40
        cylinder((x,k*(w(x)+.01),1.56),.102,.07,black,16,Y)
        cylinder((x,k*(w(x)+.055),1.56),.072,.017,coal,16,Y)
    # Hawse collar, shank, flukes.
    moving=game and k<0
    x=-20.36 if moving else -21.07
    y=k*(w(x)+.04)
    level=1.93 if moving else 1.02
    ax=V((-.42,k,.04)).normalized()
    cylinder((x,y,level),.37,.18,black,24,ax)
    ring((x,y+k*.09,level),.30,.06,steel,ax,24)
    if not moving:
        tube((x,y,1.02),(x+.28,y+k*.26,.31),.09,black)
        beam((x-.19,y+k*.04,.22),(x+.70,y+k*.43,.32),.16,.18,black,.025)
        for t in [-1,1]:
            v=V((x+.26+.32*t,y+k*(.22+t*.15),.25))
            beam(v,v+V((t*.11,-k*.045,.38)),.23,.12,black,.018)
    # Boarding rail and two intermediates.
    pts=[-18.4]+list(np.linspace(-17.7,8.6,26))+[9.27,9.67,9.94]
    for j,x in enumerate(pts):
        a=course(x,k,-.05,.326);b=course(x,k,-.05,1.016)
        tube(a,b,.024,steel)
        if j%3==1:tube(course(x,k,-.29,.025),course(x,k,-.05,.7),.021,steel)
    for height in (.55,.782,1.016):
        line([course(x,k,-.05,height) for x in pts],.028 if height>1 else .015,cream if height>1 else steel)
    # Rope-slung tyre fenders, tread and sidewall ribs.
    group("02   /   Fenders")
    for i,x in enumerate([-13.53,-10.47,-7.38,-4.35,-1.31,1.87,4.9,8.13]):
        z=1.39+rng.uniform(-.19,.18)
        y=k*(w(x)+.205)
        ring((x,y,z),.408,.133,rubber,Y,32,10,squish=1.18)
        for rad in (.316,.44,.477):
            ring((x,y+.142*k,z),rad,.012,black,Y,32,5)
        for a in np.arange(0,tau,.2244):
            p=V((x+.536*cos(a),y,z+.536*sin(a)))
            box(p,(.019,.214,.068),rubber,0,Matrix.Rotation(-a,3,'Y'))
        for t in (-1,1):
            p=course(x+t*.39,k,.054,.346)
            line([course(x+t*.39,k,-.23,.11),p,(x+t*.22,y+.17*k,z+.31),(x+t*.15,y+.07*k,z+.195),(x+t*.13,y-.11*k,z+.25),p],.025,rope,7)
            cylinder((x+t*.385,p[1],p[2]-.058),.049,.085,rope,8)
    group("01   /   Shell and keel")
for z in (.55,.782,1.016):tube((9.94,-2.16,h(9.94)+z),(9.94,2.16,h(9.94)+z),.022,steel)
for y in [-1.2,-.35,.35,1.2]:cylinder((9.94,y,3.02),.022,.875,steel,8)
box((9.955,0,2.57),(.1,4.28,.39),blue)
box((10,0,2.10),(.14,4.32,.16),black,.024)
lettering('OSWO MARINER',(10.02,0,1.45),X,.59,white,'bahnschrift',.88)
lettering('OSWO SHIPPING' if game else 'B - 650    /    SALVAGE',(10.022,0,1.0),X,.215,white)
# Stern gear below the waterplane.
tube((4,0,-1.69),(8.32,0,-1.69),.33,red,24,.18)
loft([[(x,y,z) for x,y in [(7.63,0),(8.25,-.315),(9.56,-.196),(9.56,.196),(8.25,.315)]] for z in (-.412,1.588)],navy,.024)
group("03   /   Propeller",(8.55,0,-1.69))
tube((8.12,0,-1.69),(8.93,0,-1.69),.235,brass,24,.112)
for i in range(4):
    spin=Matrix.Rotation(tau*i/4,3,'X')
    rs=[]
    for u in np.linspace(0,1,10):
        r=.14+.737*u;scale=.067+.18*sin(u*pi)**.56
        rs.append([V((8.51,0,-1.69))+spin@V((scale*cos(a)*(.61-.35*u)+.036*sin(a),.22*u*u+scale*cos(a),r)) for a in np.linspace(0,tau,13)[:-1]])
    loft(rs,brass,0,True,True)
group("04   /   Rudder",(9.23,0,-1.6))
cylinder((9.25,0,-.373),.129,2.62,black)
cylinder((9.25,0,.019),.238,1.016,red)
cylinder((9.25,0,-.521),.186,.097,steel)
loft([[(x,y,z) for x,y in [(9.01,0),(9.16,-.095),(9.94,-.028),(9.94,.028),(9.16,.095)]] for z in (-2.46,-.64)],red,.025)
