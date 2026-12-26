"""Generate the original, shared weathering and freight stencil atlas."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import numpy as np
from math import sin, cos, pi
import random

here=Path(__file__).resolve().parent
r=random.Random(650)
rng=np.random.default_rng(650)
W,H=2048,1536
def noise(w,h,x,y):
    f=Image.fromarray(rng.normal(0,1,(y,x)).astype('f'))
    return np.asarray(f.resize((w,h),Image.Resampling.BICUBIC))

# Greyscale modulation of the vertex paint. Thin oxide trails originate in chips.
steel=220+noise(W,1024,19,10)*9+noise(W,1024,72,46)*6+noise(W,1024,382,9)*6
steel+=noise(W,1024,512,256)*5+noise(W,1024,W,1024)*6
tex=Image.new('RGB',(W,H))
tex.paste(Image.fromarray(np.clip(steel,0,255).astype('uint8')),(0,512))
p=ImageDraw.Draw(tex,'RGBA')
for i in range(1500):
    x=r.randrange(W);y=r.randrange(512,H);size=r.random()**4
    n=int(4+size*r.uniform(15,108))
    for k in range(n):
        p.line((x-1,y+k,x+3*size,y+k),(133,65,32,int(78*(1-k/n))))
    for j in range(16):
        xx=x+r.gauss(0,3+size*6);yy=y+r.gauss(0,2)
        p.ellipse((xx,yy,xx+r.random()*3,yy+r.random()*2),(101,63,39,r.randint(15,167)))
for _ in range(1400):
    x=r.randrange(W);y=r.randrange(512,H)
    p.line((x,y,x+r.random()**2*48,y+r.uniform(-5,5)),r.choice([(87,70,61,61),(253,248,234,164)]))
# Grain and irregular, concentric knots for milled timber.
yy,xx=np.mgrid[0:512,0:1024]
v=yy+noise(1024,512,8,9)*2+.82*np.sin(.019*xx)
wood=215+noise(1024,512,9,256)*11+noise(1024,512,58,462)*10
for x,y in [(219,105),(724,276),(709,48),(406,389),(882,451),(54,228)]:
    t=np.hypot((xx-x)/39,(yy-y)/10)
    v+=np.exp(-t*t/7)*np.sign(yy-y)*11
    wood+=np.exp(-t*t/4)*np.sin(t*14)*35-np.exp(-t*t)*93
wood+=7*np.sin(v*2)+9*noise(1024,512,1024,512)
tex.paste(Image.fromarray(np.clip(wood,0,255).astype('uint8')),(0,0))
def font(size):
    return ImageFont.truetype('C:/Windows/Fonts/bahnschrift.ttf',size)
cream='#e4dec9'
ink='#22282b'
red='#963822'
slate='#18323b'
def text(pos,label,size,fill,anchor='lm'):
    p.text(pos,label,font=font(size),fill=fill,anchor=anchor,stroke_width=int(size>=25))
def barcode(x,y,w,h):
    for a in range(0,w,5):
        p.rectangle((x+a,y,x+a+r.randrange(1,5),y+h),ink)
for i,(serial,kind) in enumerate([('781032 6','22G1'),('158247 3','42U1'),('053200 4','22R1'),('625107 2','22T6')]):
    y=i*128
    p.rectangle((1024,y,1535,y+127),[ink,slate,slate,ink][i])
    text((1040,y+40),'OSWU  '+serial,54,cream)
    text((1040,y+94),kind+'     MAX.  30,480 KG',25,cream)
    p.line((1037,y+72,1505,y+72),cream,2)
    p.rectangle((1440,y+84,1511,y+106),cream)
    barcode(1443,y+86,64,18)
for i,(top,sub,col) in enumerate([('LUBE  46','208 L',red),('WATER','200 L',slate),('SALVAGE','220 L','#545735'),
                                ('FRAGILE','UP',ink),('SPARES','M-7','#414630'),('RESCUE','03',red)]):
    x=1536+256*(i%2);y=i//2*160
    p.rectangle((x,y,x+255,y+159),cream)
    p.rectangle((x+7,y+7,x+248,y+45),col)
    text((x+15,y+28),'OSWO   /   B-650',22,cream)
    text((x+14,y+72),top,30,ink)
    text((x+14,y+110),sub,24,ink)
    barcode(x+16,y+130,111,17)
    a,b=x+201,y+100
    p.polygon([(a,b-43),(a+43,b),(a,b+43),(a-43,b)],col,outline=ink,width=2)
    if i==5:
        for w,h in ((23,6),(6,23)):p.rectangle((a-w,b-h,a+w,b+h),cream)
    elif i==3:
        for off in (-8,8):
            p.rectangle((a+off-2,b-9,a+off+2,b+18),cream)
            p.polygon(((a+off,b-20),(a+off-7,b-6),(a+off+7,b-6)),cream)
    elif i==1:
        p.ellipse((a-13,b-7,a+13,b+20),cream)
        p.polygon(((a,b-24),(a-13,b+3),(a+13,b+3)),cream)
    else:text((a,b),'!' if i!=4 else '7',42,cream,'mm')
for x in range(1536,2048,4):
    p.rectangle((x,480,x+3,511),'#f3b539' if x%64<32 else ink)
for i in range(9500):
    x=r.randrange(1024,W);y=r.randrange(512)
    p.line((x,y,x+r.randint(0,4),y+1),(129,100,69,r.randrange(20,120)))
tex.save(here/'Surface.jpg',quality=94,subsampling=0)
