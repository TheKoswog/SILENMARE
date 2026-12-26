group("05   /   Cargo hold")
for k in [-1,1]:
    # Coaming, perimeter bulb seals, stringers, brackets and walking lanes.
    box((-8.315,k*1.745,2.85),(12.13,.112,.94),blue,.018)
    for z in [2.44,3.04,3.19]:box((-8.315,k*1.82,z),(12.16,.067,.06),black,.008)
    for i in range(25):
        x=-14.22+i*.492
        box((x,1.827*k,2.79),(.058,.106,.83),grey,.01)
        beam((x,1.98*k,2.392),(x,1.862*k,2.728),.07,.077,blue)
    for loc in np.arange(-14.2,.2,.4):
        box((loc,k*2.105,h(loc)+.008),(.35,.053,.01),gold)
    for y in [k*1.64,k*1.76]:box((-8.315,y,3.32),(12.16,.057,.055),steel)
for x in [-14.30,-2.32]:box((x,0,2.836),(.106,3.54,.896),blue,.018)
for i in range(8):
    x=-14.34+.753+i*1.506
    group("06.%02d   /   Hatch"%(i+1),(x-.74,0,3.323))
    box((x,0,3.32),(1.485,3.584,.17),grey,.018)
    for j in [-1,1]:
        box((x+j*.675,0,3.41),(.056,3.48,.025),steel,.007)
        for k in [-1,1]:
            box((x+j*.48,k*1.733,3.411),(.16,.09,.013),black)
            box((x+j*.48,k*1.733,3.422),(.103,.022,.013),bright)
            cylinder((x+j*.47,k*1.828,3.278),.05,.28,steel,12,X)
            box((x+j*.47,k*1.846,3.189),(.064,.058,.19),black,.01)
    for y in (-1.52,-.49,.49,1.52):box((x,y,3.41),(1.31,.037,.02),grey)
    if i not in (0,7):
        lettering('%02d'%(8-i),(x,-1.225,3.411),Z,.31,cream,'consolab',1,Y)
group("07   /   Forecastle")
def bollard(x,y,z,sign=1):
    box((x,y,z+.057),(.85,.376,.118),blue,.012)
    for i in (-1,1):
        cylinder((x+i*.231,y,z+.238),.112,.33,black,16)
        cylinder((x+i*.231,y,z+.399),.142,.059,steel,16,b=.008)
        cylinder((x+i*.231,y,z+.109),.135,.067,black)
def roll(x,y,z,r=.31,length=.59):
    box((x,y,z+.07),(r*2.3,length+.48,.14),black,.016)
    for k in (-1,1):
        yy=y+k*(length/2+.042)
        beam((x-r*.87,yy,z+.114),(x,yy,z+r+.183),.125,.077,blue)
        beam((x+r*.87,yy,z+.114),(x,yy,z+r+.183),.125,.077,blue)
        cylinder((x,y+k*length/2,z+r+.18),r,.061,orange,24,Y,.011)
        cylinder((x,y+k*(length/2+.056),z+r+.18),r*.39,.113,black,16,Y,.012)
        cylinder((x,y+k*(length/2+.121),z+r+.18),r*.23,.025,steel,12,Y)
    cylinder((x,y,z+r+.18),r*.794,length-.025,rope,24,Y)
    count=round(length/.043)
    for j in range(1,count):
        ring((x,y-length/2+(length/count)*j,z+r+.18),r*.795,.022,rope,Y,22,5)
for k in [-1,1]:
    for x in [-19.7,-16.6,-.85,8.77]:
        bollard(x,k*(w(x)-.48),h(x))
    x=-19.05
    roll(x,.735*k,h(x),.392,.656)
    cylinder((x,k*.15,h(x)+.567),.283,.44,blue,18,Y)
    for j in range(16):
        xx=-21.435+j*.128
        yy=k*(.724-.017*(15-j))
        ring((xx,yy,h(xx)+.075),.068,.021,black,Z if j%2 else Y,10,5,.64)
    cylinder((-21.42,k*.46,h(-21.42)+.026),.218,.075,black,22)
    ring((-21.42,k*.46,h(-21.42)+.068),.177,.035,steel)
    for j in range(5):ring((8.44,k*1.33,2.465+j*.047),.35,.026,rope,Z,24,6,1.05)
    for j in range(4):ring((8.44,k*1.33,2.681),.35-.05*j,.025,rope,Z,24,6,1.05)
    for l in (-1,1):
        cylinder((9.127,1.05*k+l*.158,2.667),.101,.493,steel)
        cylinder((9.127,1.05*k+l*.158,2.95),.146,.112,blue)
for y in [-.755,.755]:roll(-13.54,y,3.433,.445,1.13)
for x in (-17.04,):
    # Match access.rise in deck-layout.js for the overtopping simulation.
    rise=.112 if game else .194
    box((x,0,h(x)+(rise-.04)/2),(1.1,1.28,rise-.03),blue,.035)
    box((x,0,h(x)+rise-.024),(1.152,1.35,.048),grey,.016)
    for y in (-.42,.42):
        box((x-.12,y,h(x)+rise+.02),(.24,.032,.042),steel)
cylinder((-22.47,0,4.253),.056,2.42,steel)
cylinder((-22.47,0,3.37),.115,.37,blue)
if not game:
    cylinder((-22.47,0,5.485),.099,.142,lamp)
    cylinder((-22.47,0,5.57),.125,.05,black)
# A-frame with two outer floodlights and insulated rigging.
group("08   /   Light gantry")
def flood(p,yaw=0,sz=.40):
    p=V(p);R=Matrix.Rotation(yaw,3,'Z')@Matrix.Rotation(.68,3,'Y')
    box(p,(.166,sz,.273),black,.019,R)
    box(p+R@V((.09,0,0)),(.029,sz*.88,.205),lamp,.01,R)
    for a in [-1,1]:box(p+R@V((.112,a*.07,0)),(.012,.012,.206),black,0,R)
for k in [-1,1]:
    x=-15;y=k*2.505
    box((x,y,2.53),(.495,.451,.157),black,.018)
    beam((x,y,2.55),(x,k*2.18,7.235),.182,.195,blue,.018)
    beam((x+1.48,y,2.427),(x,k*2.222,6.69),.12,.12,blue,.013)
    beam((x,k*2.22,6.35),(x,k*1.52,7.095),.102,.122,steel)
    if not game:
        flood((x+.154,k*1.763,6.991))
        sag((x,k*2.166,7.22),(3.99,0,11.11),.694,.017)
        sag((x,k*2.166,7.22),(-22.47,0,5.28),.45,.014)
    for j in range(12):tube((x-.136,y-k*.025*j,2.882+j*.32),(x+.136,y-k*.025*j,2.882+j*.32),.014,steel,6)
box((-15,0,7.195),(.187,4.556,.235),blue,.014)
box((-15.105,0,7.206),(.033,4.487,.105),cream)
