"""Rebuild the two Derinlik effects from local recordings. Requires NumPy and FFmpeg."""
from pathlib import Path
import sys
import subprocess
import numpy as np

root = Path(__file__).resolve().parents[1]
ff = sys.argv[1] if len(sys.argv) > 1 else 'ffmpeg'
rate = 44100

def read(name):
    raw = subprocess.check_output([ff, '-loglevel','error','-i',str(root/'studio/recordings'/name),
                                   '-ar',str(rate),'-ac','1','-f','f32le','-'])
    return np.frombuffer(raw, dtype='<f4')

def write(name, data):
    print(name, round(abs(data).max(), 3), round(np.mean(data**2)**.5, 3))
    subprocess.run([ff, '-loglevel','error','-y','-ar',str(rate),'-ac','1',
                    '-f','f32le','-i','-','-c:a','libvorbis','-q:a','6',str(root/'assets/audio'/name)],
                   input=data.astype('<f4').tobytes(), check=True)

def band(x, low, high):
    f = np.fft.rfftfreq(len(x),1/rate)
    return np.fft.irfft(np.fft.rfft(x)/np.sqrt(1+(low/(f+.001))**6+(f/high)**6),len(x))

def norm(x):
    return x / max(.0001,abs(x).max())

def env(t,*points):
    return np.interp(t,*zip(*points))

def take(x,t,start,speed,offset=0):
    return np.interp((offset+(t-start)*speed)*rate,np.arange(len(x)),x,left=0,right=0)

def space(x):
    out=x.copy()
    rng=np.random.default_rng(217)
    for k in range(35):
        shift=int(rate*(.076+k*.046+rng.uniform(0,.042)))
        out[shift:]+=x[:-shift]*.092*np.exp(-k*.07)
    return out

far=read('1797376304183-effect-86448f10.mp3')
channel=read('1797376306457-effect-afbacbd9.mp3')
close=read('1797376348761-effect-b82e6de9.mp3')
static=read('1797369095956-effect-43ee2691.mp3')
# Radio opens with a relay click. The hydrophone feed drops out twice.
t=np.arange(rate*6.25)/rate
rx=norm(band(take(channel,t,0,1),150,3200))
pulse=norm(band(take(far,t,.08,1.6),210,2500))
call=norm(band(take(close,t,.66,.83),205,1750))
gate=env(t,(0,0),(.32,0),(.41,1),(1.49,1),(1.56,.02),(1.71,.03),(1.76,1),
         (3.17,1),(3.2,.15),(3.51,.02),(3.62,.83),(4.98,.69),(5.36,0))
hiss=env(t,(0,0),(.2,.26),(.48,.064),(1.49,.05),(1.56,.34),(1.77,.06),
         (3.08,.055),(3.2,.27),(3.62,.07),(5.26,.11),(5.52,.32),(5.8,0))
radio=rx*.72+(.53*pulse+.28*call)*gate+norm(static[:len(t)])*hiss
write('abyss-call.ogg',.68*np.tanh(2.25*radio))
# One animal, heard through the hull as it passes. Leave space for the crew.
t=np.arange(rate*15)/rate
moan=norm(band(take(far,t,-.42,.67),32,1240))
body=norm(band(take(close,t,1.08,.39),29,475))
body*=env(t,(0,0),(1.08,0),(1.31,.65),(2.1,.87),(3.52,.79),(3.8,.12),(4.8,.11),
          (5.16,.65),(6.4,.84),(6.72,.33),(8.25,.24),(9.5,0))
echo=norm(band(take(far,t,4.54,.52),28,620))
pulse=norm(band(take(channel,t,6.6,.59,.51),40,670))
depth=space(.46*moan+.77*body+.46*echo+.15*pulse)
depth*=env(t,(0,0),(.6,.65),(1.6,1),(8,1),(12,.56),(14.7,0))
write('abyss-voice.ogg',.82*np.tanh(depth*1.4))

