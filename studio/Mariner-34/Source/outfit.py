# Deck outfitting completed after the structural pass.
group("18   /   Deck stores")
for k in (-1,1):
    # International load-line ring with adjacent seasonal ticks.
    y=2.982*k
    ring((-6.075,y,.023),.163,.014,white,Y,24,6)
    box((-6.075,y,.023),(.494,.023,.027),white)
    box((-6.664,y,.013),(.027,.023,.526),white)
    for i in range(5):
        box((-6.773,y,.23-i*.115),(.218,.026,.026),white)
    # Deck drains, lined fairleads and underside tripping brackets.
    for i in range(5):
        x=1.825+i*.984
        beam((x,k*2.342,7.215),(x,k*2.114,6.97),.021,.035,blue)
        cylinder((x,k*2.248,7.164),.053,.039,lamp,10)
    # Breakwater handrails at fo'c'sle.
    xx=[-21.67,-20.72,-19.54,-18.4]
    for x in xx[:-1]:
        tube(course(x,k,-.06,.361+.416*((x+16)/8)**2),course(x,k,-.06,1.016),.024,steel)
    for rise in (.79,1.016):
        line([course(x,k,-.06,rise) for x in xx],.024 if rise>1 else .014,cream if rise>1 else steel)
    # Dropped coils, chain leads, posts.
    for dy in range(3):
        ring((-16.273,1.141*k,2.491+dy*.052),.299,.028,rope,Z,28,6,1.16)
    for j in range(4):
        ring((-16.273,1.141*k,2.648),.298-.052*j,.026,rope,Z,28,6,1.16)
    sag((-16.273,1.41*k,2.64),(-16.616,1.928*k,2.761),.176,.026,rope,9)
    # Deck hose reel, manifold and stop valve.
    x=3.15
    tube((x,2.158*k,3.168),(x,2.415*k,3.168),.079,orange)
    ring((x,2.445*k,3.168),.148,.018,orange,Y,20,6)
    for j in range(6):
        tube((x,2.445*k,3.168),(x+.145*cos(j*pi/3),2.445*k,3.168+.145*sin(j*pi/3)),.011,orange,6)
    for r in np.arange(.207,.346,.046):ring((3.547,2.282*k,3.231),r,.022,rubber,Y,22,6)
    tube((3.547,2.197*k,3.578),(3.547,2.365*k,3.578),.032,steel)
    # Running deck lamps below gantry and nav horns.
    p=V((1.721,k*.508,7.794))
    tube(p,p+V((0,0,-.285)),.038,blue)
    tube(p,p+V((-.212,0,0)),.051,cream,14)
    tube(p+V((-.208,0,0)),p+V((-.470,0,0)),.049,cream,18,.138)
    cylinder(p+V((-.473,0,0)),.122,.012,black,18,X)
    ring(p+V((-.475,0,0)),.137,.016,cream,X,24,6)
    # Guardrails around the mast and VHF cable runs.
    tube((5.061,k*.333,8.026),(4.053,k*.4,8.134),.028,steel)
    tube((5.061,k*.33,8.01),(5.061,-k*.002,8.01),.028,steel)
    tube((4.055,k*.399,8.131),(4.055,k*.403,7.529),.028,steel)
    sag((4.06,k*.702,10.971),(5.038,k*1.812,7.899),.093,.008,black)
    # Work lamps under bridge wings.
    for i in range(4):
        x=-21.765+i*.211
        box((x,.244*k,h(x)+.011),(.051,.284,.016),gold,0,Matrix.Rotation(.221*k,3,'Z'))
    for x in [-12.816,-10.711,-8.63,-6.87,-4.81,-2.995]:
        p=V((x,1.962*k,2.478))
        ring(p,.066,.014,steel,Y,14,5)
        box((x,1.962*k,2.435),(.188,.093,.067),blue,.007)
# Access to foredeck hatch and hold.
for x in [-2.176,-14.454]:
    for y in [-.279,.279]:
        tube((x,y,2.47),(x,y,3.348),.027,steel)
    for z in [2.589,2.831,3.074,3.315]:
        tube((x,-.27,z),(x,.27,z),.023,steel)
# Line boxes behind main house, tied canvas wraps, corner plates and hinges.
for k in [-1,1]:
    x,y=8.035,2.048*k
    box((x,y,2.819),(1.167,.658,.712),blue,.038)
    box((x,y,3.184),(1.213,.703,.109),grey,.017)
    for dx in [-.374,.374]:
        box((x+dx,y-.358*k,3.074),(.075,.054,.19),steel,.009)
    for z in [2.624,2.727,2.83]:
        box((x,y+.335*k,z),(.874,.031,.037),black)
# Dataplate and registry.
lettering('B-650',(1.423,0,5.847),(-1,0,0),.268,cream)
lettering('KEEP CLEAR',(7.026,0,4.721),X,.133,black)
for k in (-1,1):
    lettering('07',(5.684,1.688*k,8.712),(0,k,0),.189,black)
    box((3.791,2.209*k,3.509),(.493,.051,.164),blue,.009)
    lettering('MUSTER',(3.792,2.242*k,3.51),(0,k,0),.114,white)
