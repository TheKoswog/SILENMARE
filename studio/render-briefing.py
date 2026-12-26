"""Pass FFmpeg as argv[1]. Use --ten or --sagroot for later calls, --voss-only to skip replies."""
from pathlib import Path
import subprocess
import sys
import numpy as np

root = Path(__file__).resolve().parents[1]
ff = sys.argv[1] if len(sys.argv) > 1 else 'ffmpeg'
rate = 44100
start, speed = .56, .945
ten = '--ten' in sys.argv[2:]
source = 'voss-ten.mp3' if ten else 'voss-warning.wav'
close = 8.18 if ten else 17.1
dismissal = '--sagroot' in sys.argv[2:]
if dismissal:
    source, close = 'voss-dismissal.mp3', 13.48
t = np.arange(round((close+1.1)*rate))/rate
rng = np.random.default_rng(650)

def filter_audio(x, points):
    f = np.fft.rfftfreq(len(x), 1/rate)
    return np.fft.irfft(np.fft.rfft(x)*10**(np.interp(f, *zip(*points))/20), len(x))

def noise(points):
    x = filter_audio(rng.normal(size=len(t)), points)
    return x/x.std()

def envelope(at, attack, decay):
    age = np.maximum(t-at, 0)
    return np.exp(-age/decay)*(1-np.exp(-age/attack))

# One voice at a constant rate, matched to the subtitle clock in briefing.js.
raw = subprocess.check_output([ff,'-loglevel','error','-i',str(root/'studio/recordings'/source),
    '-af',f'aresample={rate},asetrate={round(rate*speed)},aresample={rate}',
    '-ac','1','-f','f32le','-'])
take = np.frombuffer(raw,dtype='<f4')
voice = np.zeros_like(t)
offset = round(start*rate)
voice[offset:offset+len(take)] = take
# Keep the body of the voice and soften the upper edge of the radio mic.
voice = filter_audio(voice,[(0,-55),(50,-18),(105,-1),(165,1),(360,-1),(1200,0),
                            (2400,1),(4300,0),(6500,-3),(10000,-12),(18000,-45)])
word_time=(t-start)*speed
# Match the levels on the two sides of the edit at 7.65 s and tame the emphasis.
gain = np.interp(word_time,[0,1,1.5,5.6,6.6,7.65,8.6,9.8,10.6,11.1,12.65,13.1,14,14.8],
                           [1.35,1.35,1,1.05,1.24,.97,.8,1,1.42,.56,.56,.72,.63,1.06])
if ten:
    gain = np.interp(word_time,[0,.9,1.1,3.1,4.6,6.6],[1.13,1.13,.95,1,.91,1.07])
if dismissal:
    gain = np.interp(word_time,[0,8,8.8,9.4,10.6,11.8],[1,1,.54,.68,.97,1.18])
voice *= gain
dry = voice * (.082/voice.std())

# Keep the ElevenLabs VHF one-shots outside the voice reverb. The relay
# clicks and carrier tail then stay in sync even after a pause or a seek.
def receiver(name, at, level):
    raw = subprocess.check_output([ff,'-loglevel','error','-i',str(root/f'studio/recordings/oswo-vhf-{name}.mp3'),
        '-ar',str(rate),'-ac','1','-f','f32le','-'])
    clip = np.frombuffer(raw,dtype='<f4')
    signal = np.zeros_like(t)
    offset = round(at*rate)
    signal[offset:offset+len(clip)] = level*clip
    return signal

def chirp(at, hz, length):
    u = t-at
    window = np.interp(u,[0,.005,length-.007,length],[0,1,1,0])
    return .09*window*np.sin(2*np.pi*hz*u)

vhf = receiver('open',.08,.63) + receiver('close',close,.31)
vhf += chirp(.355,1260,.092) + chirp(close-.16,1260,.062) + chirp(close-.087,880,.073)
hiss = noise([(0,-55),(590,-15),(2100,0),(5300,-15),(9200,-55)])
vhf += hiss*np.interp(t,[.08,.14,.48,close-.25,close+.02,close+.65],[0,.025,.002,.002,.01,0])
if dismissal:
    # The switch bounces before the line drops, catching the order across the room.
    vhf += receiver('close',9.04,.21) + hiss*.043*envelope(9.1,.015,.39)
    far = filter_audio(dry, [(0,-44),(230,-10),(880,1),(2400,2),(4600,-16),(8000,-52)])
    distance = np.interp(word_time,[8,8.8,10.4,11.8],[0,1,.76,.38])
    dry = dry*(1-distance)+distance*(.82*far+.075*np.roll(far,round(.047*rate)))

# A low hull resonance and the inharmonic partials of a distant bronze bell.
bed = np.zeros_like(t)
bell = 3.95 if ten else 6.6
for at,strength in [(.04,1),(bell-.05,.69),(close-2.55,.88)]:
    bed += strength*envelope(at,.053,1.9)*(.081*np.sin(2*np.pi*48*t-3*np.exp(-np.maximum(t-at,0)*9))
                                        +.037*np.sin(2*np.pi*72.35*t))
for f,amp,decay in [(146,.019,2.3),(294,.017,2.9),(349,.009,2.1),(438,.008,1.8),(608,.004,1.2),(914,.003,.52)]:
    bed += amp*envelope(bell,.014,decay)*np.sin(2*np.pi*f*t+.42*np.sin(5*t))
fade = np.interp(t,[0,.16,close+.1,t[-1]],[0,1,1,0])
# A short, quiet room return leaves breaths and consonants in focus.
out = []
for side in [0,1]:
    ir = noise([(0,-32),(190,-3),(550,0),(3200,-9),(6700,-40)])*envelope(.017,.012,.075)
    ir *= .052/np.linalg.norm(ir)
    ir[0] = 1
    wet = np.fft.irfft(np.fft.rfft(dry)*np.fft.rfft(ir),len(t))
    out.append((wet+.28*bed)*fade+.58*vhf)
audio = np.column_stack(out)
# Round just the loudest transients, leaving normal speech linear.
excess = np.maximum(0,np.abs(audio)-.55)
audio += np.sign(audio)*(.29*np.tanh(excess/.29)-excess)
target = 'oswo-ten.ogg' if ten else 'oswo-briefing.ogg'
if dismissal:
    target = 'oswo-sagroot.ogg'
subprocess.run([ff,'-loglevel','error','-y','-f','f32le','-ar',str(rate),'-ac','2','-i','-',
                '-c:a','libvorbis','-q:a','6',str(root/'assets/audio'/target)],
               input=audio.astype('<f4').tobytes(),check=True)

if '--voss-only' in sys.argv[2:]:
    sys.exit(0)

if dismissal:
    eq = ('highpass=f=74,equalizer=f=185:t=q:w=1.2:g=1.9,equalizer=f=6200:t=q:w=1.8:g=-2.2,'
          'loudnorm=I=-17:TP=-2:LRA=9,aresample=44100,apad=pad_dur=0.2')
    # Keep the gasping and the first three cries. Fade before the repeated scream.
    cut = 'atrim=end=5.05,afade=t=out:st=4.94:d=0.11,'
    for take, target, edit in [('captain-retort','captain-retort',''),
                               ('captain-terror','captain-panic',cut)]:
        subprocess.run([ff,'-loglevel','error','-y','-i',str(root/f'studio/recordings/{take}.mp3'),
                        '-af',edit+eq,'-ac','1','-c:a','libvorbis','-q:a','6',
                        str(root/f'assets/audio/{target}.ogg')],check=True)

if ten:
    # Match the dry, close-mic EQ of the first reply. Ease the cough down
    # independently so its transient doesn't bury the words.
    eq = ('highpass=f=74,equalizer=f=185:t=q:w=1.2:g=1.9,equalizer=f=6200:t=q:w=1.8:g=-2.2,'
          "volume='if(lt(t,1.15),1.05,2.2)':eval=frame,adelay=90,apad=pad_len=15435,"
          'alimiter=limit=0.92:level=0')
    subprocess.run([ff,'-loglevel','error','-y','-i',str(root/'studio/recordings/captain-ten.mp3'),'-af',eq,
                    '-c:a','libvorbis','-q:a','6',str(root/'assets/audio'/'captain-ten.ogg')],check=True)
