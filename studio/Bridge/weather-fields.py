"""Build the 8-bit rain intensity maps shared by the simulation and WX display."""
from pathlib import Path
import numpy as np

size=192
y,x=np.mgrid[:size,:size].astype(float)
x=(x+.5-size/2)*7.5
y=(size/2-y-.5)*7.5
rng=np.random.default_rng(650)
def noise(period):
    gy,gx=np.mgrid[:size,:size]/period
    gy=gy.astype(float)
    iy,ix=gy.astype(int),gx.astype(int)
    arr=rng.normal(size=(int(size/period)+2,)*2)
    u,v=gx-ix,gy-iy
    u*=u*(3-2*u)
    v*=v*(3-2*v)
    return (1-v)*((1-u)*arr[iy,ix]+u*arr[iy,ix+1])+v*((1-u)*arr[iy+1,ix]+u*arr[iy+1,ix+1])

def storm(i):
    # A sheared line of showers, a multicell cluster, a broken front or
    # an isolated cell with its own shallow downwind rain shield.
    a=x+noise(27)*38+noise(7)*11+noise(2)*4
    b=y+noise(30)*36+noise(6)*12+noise(2)*4
    v=np.zeros_like(x)
    def cell(cx,cy,sx,sy,angle,weight):
        c,s=np.cos(angle),np.sin(angle)
        u=c*(a-cx)+s*(b-cy)
        w=c*(b-cy)-s*(a-cx)
        return weight*np.exp(-.96*((u/sx)**2+(w/sy)**2))
    kind=i%4
    num=[8,5,10,3][kind]
    bend=rng.uniform(-155,175)
    for j in range(num):
        f=(j-(num-1)/2)/num
        cx=f*[740,430,1030,200][kind]
        cy=bend*np.sin(5*f)+rng.normal()*[47,103,52,48][kind]
        if kind==1:cx+=rng.normal()*89
        angle=rng.uniform(-1,1)+.5*np.sin(6*f)
        strength=rng.uniform(.45,1.15)
        if kind==2 and j%3==1:strength*=.35
        envelope=cell(cx,cy, rng.uniform(110,190),rng.uniform(66,135),angle,.49*strength)
        nucleus=cell(cx+16,cy-23,rng.uniform(45,90),rng.uniform(32,71),angle,strength)
        v=np.maximum(v,envelope+.64*nucleus)
        v+=cell(cx+31,cy+40,186,113,angle,.064)
    v*=1+.118*noise(8)+.082*noise(3)+.08*rng.normal(size=x.shape)
    v*=np.clip((705-np.maximum(abs(x),abs(y)))/166,0,1)
    if i==0:
        # Initial reachable squall. Start in the dry sector just to its SW.
        v=np.maximum(v,1.1-np.sqrt((x/128)**2+(y/116)**2))
        v*=np.clip((np.hypot(x+188,y+276)-112)/141,0,1)
    # Not every shower intensifies into a thunderstorm. Some dry out
    # before the core develops and remain low green reflectivity.
    v*=[1,.47,.86,.32,.65,.85,.72,.61,.52,1,.93,.44][i]
    v=np.clip(v,0,1)
    v[v<.09]=0
    return np.round(v*255).astype('uint8')

data=np.stack([storm(i) for i in range(12)])
out=Path(__file__).resolve().parents[2]/'assets/data/weather-cells.bin'
out.write_bytes(data.tobytes())
print(out.name,len(data),data.nbytes)

