"""Two steel hull stress cues for the VHF 13 sequence. Pass FFmpeg as argv[1]."""
from pathlib import Path
import numpy as np
import sys,subprocess
root=Path(__file__).resolve().parents[1]
sr=44100
rng=np.random.default_rng(713)
ff=sys.argv[1] if len(sys.argv)>1 else 'ffmpeg'
def layer(audio,name,at,offset,duration,speed,level):
    raw=subprocess.check_output([ff,'-loglevel','error','-i',str(root/'assets/audio'/(name+'.ogg')),
        '-ac','1','-ar',str(sr),'-f','f32le','-'])
    take=np.frombuffer(raw,dtype='<f4')
    n=round(duration*sr)
    p=round(at*sr)
    u=np.arange(n)/sr
    sample=np.interp((offset+u*speed)*sr,np.arange(len(take)),take,right=0)
    window=np.clip(u*53,0,1)*np.clip((duration-u)*6,0,1)
    audio[p:p+n]+=level*sample*window/(1.e-5+sample.std())
def write(name,duration,events):
    audio=np.zeros(int(sr*duration))
    if name=='keel':
        layer(audio,'vhf13-strain',0,.08,3.72,.93,.065)
        layer(audio,'hull-hit',1.05,.47,2.57,.74,.052)
    else:
        layer(audio,'vhf13-strain',0,2.06,1.63,1.29,.076)
        layer(audio,'impact-container',.02,.18,1.57,.6,.039)
    for at,length,level,pitch in events:
        t=np.arange(int(length*sr))/sr
        x=t/length
        def noise(hz):
            n=max(2,round(length*hz))
            return np.interp(x,np.linspace(0,1,n),rng.standard_normal(n))
        # A stressed plate slips in uneven pulses. Excite non-harmonic
        # plate modes, then leave the low hull resonance ringing.
        friction=np.maximum(0,.78+.35*noise(27)+.32*noise(79))
        phase=np.cumsum(pitch*(1+.16*np.sin(x*4.5)+.039*noise(11)+.014*noise(104)))*2*np.pi/sr
        creak=np.zeros_like(t)
        for ratio,amp in [(1,.34),(1.71,.23),(2.43,.19),(3.93,.16),(6.81,.095),(10.2,.043),(14.8,.02)]:
            creak+=amp*np.sin(phase*ratio+noise(7))*(.57+.43*friction)
        creak*=np.minimum(1,t/.067)*np.exp(-3.8*x)*np.minimum(1,(1-x)*12)
        creak*=.14
        # Short, irregular bursts excite the deck and fasteners at once.
        # The higher modes die before the hull stops ringing.
        for offset in np.cumsum(rng.exponential(.043,10)):
            if offset>=length:break
            k=round(offset*sr)
            u=t[:min(len(t)-k,round(.45*sr))]
            tap=noise(5700)[:len(u)]*np.exp(-u*195)
            for freq in [54,83,124,208,357,762,1228,1674,3276]:
                f=freq*rng.uniform(.88,1.15)
                tap+=np.sin(u*2*np.pi*f)*np.exp(-u*(12+f*.078))*min(.43,178/f)
            creak[k:k+len(u)]+=tap*np.clip(u*3800,0,1)*rng.uniform(.033,.33)
        p=int(at*sr)
        audio[p:p+len(t)]+=level*creak
    audio=.86*np.tanh(audio*.138/audio.std())
    print(name,'dB RMS',round(20*np.log10(audio.std()),1))
    subprocess.run([ff,'-loglevel','error','-y','-f','f32le','-ar',str(sr),'-ac','1','-i','-',
        '-c:a','libvorbis','-q:a','6',str(root/'assets/audio'/('vhf13-'+name+'.ogg'))],input=audio.astype('<f4').tobytes(),check=True)
write('keel',3.72,[(.06,1.51,.37,89),(.56,1.81,.51,74),(1.04,2.1,.88,58),
    (1.28,1.21,.58,133),(1.52,1.67,.75,77),(2.17,1.44,.43,96)])
write('rivets',1.63,[(0,1.38,.97,86),(.115,.47,.49,185),(.26,1.25,.58,53),(.53,.94,.45,117)])
