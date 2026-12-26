# Cylindrical cargo floats on the side. The label follows the curvature of
# the drum rather than floating on a transparent card above it.
def drum(i,key,c,profile):
    Part(key,'02')
    N=40
    def pt(x,r,t):
        y,z=r*cos(t),r*sin(t)
        dent=(.091 if not i else .025)*exp(-((x+.274)**2*133+(y+.185)**2*106+(z-.241)**2*121))
        return V((x,y*(1-dent),z*(1-dent)))
    for j in range(N):
        a=j*tau/N;b=(j+1)*tau/N
        for (x,r,color),(xx,rr,_) in zip(profile,profile[1:]):
            pts=[pt(x,r,a),pt(xx,rr,a),pt(xx,rr,b),pt(x,r,b)]
            uv=[coord(994+px*1950,540+wv*23.75) for px,wv in [(x,j),(xx,j),(xx,j+1),(x,j+1)]]
            normal=pt(0,xx-x,(a+b)/2)
            normal.x=r-rr
            face(pts,color or c,normal,uv,smooth=abs(xx-x)>.023)
    for s in sides:
        # Rolled chimes and recessed end plates.
        cylinder((s*.444,0,0),.279,.018,tint(c,.84),X,36)
        rim((s*.449,0,0),.252,.009,tint(c,1.38),X,36,5)
        rim((s*.46,0,0),.295,.013,iron if i==0 else black if i==1 else zinc,X,40)
        cylinder((s*.455,0,0),.194,.005,c,X,32)
    for j in sides:
        y=.161*j;z=.063*j;r=.048 if j>0 else .033
        if i==1:r=.059
        cylinder((.454,y,z),r,.023,black,X,16)
        cylinder((.47,y,z),r*.83,.02,zinc if i==0 else rubber if i==1 else amber,X,8)
        box((.481,y,z),(.006,r*.97,.01),coal)
    if i==1:
        for s in sides:
            box((s*.469,0,0),(.033,.256,.036),black,.01)
            for y in sides:box((s*.452,y*.124,0),(.054,.041,.056),black,.009)
    if i==2:
        rim((.425,0,0),.312,.015,brass,X,40)
        box((.403,0,.311),(.072,.165,.028),iron,.009)
        pipe((.403,-.116,.33),(.403,.145,.33),.012,brass)
        for y in sides:box((.403,y*.073,.331),(.039,.022,.03),zinc)
    for a in (1.53,3.66,5.8):
        for j in range(12):
            points=[];uv=[]
            for k,h in [(j,0),(j,1),(j+1,1),(j+1,0)]:
                t=a+(k/12-.5)*.597
                points.append(pt((h-.5)*.265,profile[len(profile)//2][1]+.0018,t))
                uv.append(uvrect(tile(4+i),h,1-k/12))
            face(points,'ffffff',pt(0,1,a),uv,smooth=True)
    part.finish()
def mirrored(p):
    return p+[(-x,r,p[j-1][2]) for j,(x,r,_) in reversed(list(enumerate(p)))]

drum(0,'Fuel','b34526',mirrored([(-.464,.268,iron),(-.46,.302,iron),(-.441,.304,None),(-.422,.295,None),
    (-.205,.295,None),(-.187,.313,None),(-.17,.318,rust),(-.158,.311,None),(-.145,.295,None),(-.139,.295,'e1ccb0')]))
drum(1,'Water','1c6392',mirrored([(-.46,.271,coal),(-.455,.303,black),(-.404,.305,None),(-.36,.281,None),
    (-.327,.286,None),(-.285,.311,None),(-.265,.311,None),(-.25,.304,None),(-.233,.31,None),(-.19,.316,None),
    (-.174,.316,None),(-.153,.307,None),(-.141,.307,None)]))
drum(2,'Overpack','566241',mirrored([(-.461,.265,black),(-.447,.312,'5f6e50'),(-.408,.307,None),
    (-.379,.284,amber),(-.273,.284,amber),(-.256,.306,None),(-.232,.31,iron),(-.207,.286,None),
    (-.183,.303,None),(-.165,.312,None),(-.149,.295,None),(-.141,.295,None)]))

def pine():
    Part('Pine','03')
    def wood():return rng.choice(['b48250','ce955b','d4aa70','b68c54','a87447'])
    box((0,0,0),(1.108,.925,.921),'593d26')
    for s in sides:
        for i in range(5):
            box((0,.474*s,(i-2)*.19),(1.14,.043,.186),wood(),.004,wood=True)
            box((.556*s,0,(i-2)*.193),(.049,.979,.186),wood(),.004,wood=True)
            box((0,.19*(i-2),.473*s),(1.15,.185,.041),wood(),.005,wood=True)
        for k in sides:
            box((k*.521,.52*s,0),(.111,.053,1.031),wood(),.005,wood=True)
            box((0,.517*s,.44*k),(.948,.064,.107),wood(),.004,wood=True)
            box((k*.52,0,.516*s),(.124,1.083,.044),wood(),.004,wood=True)
            box((k*.338,0,.51*s),(.043,1.096,.026),iron,.004)
            box((k*.338,s*.549,0),(.042,.013,1.036),iron)
            box((k*.338,s*.477,.519),(.062,.107,.029),zinc,.006)
            for j in sides:
                box((k*.518,s*.551,.431*j),(.119,.011,.14),iron)
                box((k*.585,s*.481,.431*j),(.013,.141,.14),iron)
                for h in sides:
                    cylinder((k*.518,s*.561,.431*j+.037*h),.014,.012,zinc,Y,6)
                    cylinder((k*.52,.397*h,s*.54),.014,.008,black,Z,6)
        box((0,s*.521,0),(1.108,.046,.105),wood(),.004,Matrix.Rotation(.65*s,3,'Y'),True)
        for k in sides:
            box((0,k*.204,s*.504),(.649,.066,.038),wood(),.003,Matrix.Rotation(.55*k,3,'Z'),True)
        for y in sides:box((.59*s,y*.222,.165),(.041,.08,.117),iron,.006)
        def handle(f):return (.606*s+.032*s*sin(f*pi),.224*(2*f-1),.176-.133*sin(f*pi))
        for j in range(12):pipe(handle(j/12),handle((j+1)/12),.022,'c0a57c',8)
        label((s*.584,0,-.14),s*Y*.37,.23*Z,7)
    box((0,-.016,.511),(.313,.203,.037),'b88e58',.004,wood=True)
    label((0,-.016,.531),.298*X,.19*Y,7)
    part.finish()

def chest(rescue):
    Part('Rescue' if rescue else 'Spares','03')
    c='d56c26' if rescue else '646946'
    edge=coal if rescue else '384334'
    fittings=zinc if rescue else '8a8669'
    box((0,0,-.082),(1.123,.99,.814),tint(c,.95),.047)
    box((0,0,.32),(1.153,1.017,.062),rubber,.012)
    box((0,0,.421),(1.164,1.029,.174),c,.034 if not rescue else .075)
    for s in sides:
        for j in sides:
            box((0,.503*s,.323+.038*j),(1.14,.037,.025),fittings)
            box((s*.562,0,.323+.038*j),(.035,1.037,.025),fittings)
            box((.532*s,.47*j,-.074),(.124,.13,.768),edge,.021 if not rescue else .048)
            for k in sides:
                box((.533*s,.467*j,.463*k),(.143,.15,.144),fittings,.024)
                cylinder((.53*s,.469*j,.538*k),.016,.008,coal,Z,8)
                cylinder((.532*s,.544*j,.453*k),.015,.01,black,Y,8)
            # Buckles and butterfly locks span the lid seam.
            xx=j*.338
            box((xx,.526*s,.293),(.143,.04,.202),black,.012)
            box((xx,.544*s,.292),(.093,.024,.146),fittings,.011)
            box((xx,.561*s,.313),(.073,.03,.039),iron,.006)
            cylinder((xx,.577*s,.267),.018,.016,black,Y,10)
            if not rescue:box((xx,0,.517*s),(.075,1.04,.04),edge,.007)
            box((xx,.507*s,-.13),(.073,.058,.641),edge,.009)
            box((xx,s*.462,.538),(.096,.104,.022),fittings,.004)
        box((s*.57,0,.114),(.048,.384,.178),edge,.018)
        for k in sides:pipe((s*.601,k*.13,.151),(s*.604,k*.13,.021),.017,fittings)
        pipe((s*.604,-.131,.022),(s*.604,.131,.022),.022,black)
        for i in range(4):
            box((s*.569,0,-.112-i*.083),(.037,.782,.035),c,.008)
        box((0,.506*s,-.022),(.396,.021,.252),edge,.01)
        label((0,.519*s,-.022),-s*X*.371,.225*Z,9 if rescue else 8)
        if not rescue:
            for j in range(3):box((0,(.377-.051*j)*s,.511),(.49,.029,.039),c,.009)
            for j in range(6):box((-.219+j*.088,s*.501,-.274),(.056,.048,.238),c,.011)
        else:
            box((0,.509*s,-.336),(1.074,.059,.056),bone,.006)
            for x in sides:
                box((.414*x,s*.48,.508),(.217,.132,.059),coal,.013)
                box((.467*x,s*.294,.51),(.077,.344,.054),coal,.01)
                for j in range(3):box((.452*x,s*(.251+j*.058),.513),(.114,.025,.051),iron,.005)
    if rescue:
        box((0,0,.514),(.371,.105,.016),bone,.003)
        box((0,0,.515),(.111,.378,.017),bone,.003)
        for y in sides:
            box((0,y*.364,.513),(.553,.071,.031),coal,.012)
            box((0,y*.355,.531),(.339,.042,.019),bone,.004)
            box((0,y*.441,.519),(.608,.041,.028),zinc,.005)
    else:
        box((0,0,.51),(.454,.332,.025),edge,.008)
        label((0,0,.525),X*.404,Y*.252,8)
    part.finish()
pine()
chest(False)
chest(True)
