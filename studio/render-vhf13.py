"""Build the VHF 13 intercom, deck voices and orchestral bed from local takes.
Run with Python, NumPy and the path to FFmpeg as the optional first argument.
"""
from pathlib import Path
import subprocess
import sys
import numpy as np

root = Path(__file__).resolve().parents[1]
ff = sys.argv[1] if len(sys.argv) > 1 else 'ffmpeg'
rate = 44100
rng = np.random.default_rng(1307)

def frames(t):
    return round(rate*t)

def read(name, channels=1):
    data = subprocess.check_output([ff, '-loglevel', 'error', '-i',
        str(root/'studio/recordings'/f'vhf13-{name}.mp3'), '-ar', str(rate), '-ac', str(channels),
        '-f', 'f32le', '-'])
    return np.frombuffer(data, dtype='<f4').reshape(-1,channels).squeeze()

def write(name, audio):
    peak = np.max(np.abs(audio))
    data = audio * min(1, .88/peak)
    print(name, round(len(data)/rate, 2), 's, RMS', round(20*np.log10(data.std()), 1), 'dB')
    subprocess.run([ff, '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(rate),
        '-ac', '2', '-i', '-', '-c:a', 'libvorbis', '-q:a', '6',
        str(root/'assets/audio'/f'vhf13-{name}.ogg')], input=data.astype('<f4').tobytes(), check=True)

def eq(x, points):
    freq = np.fft.rfftfreq(len(x), 1/rate)
    gain = np.interp(freq, *zip(*points))
    return np.fft.irfft(np.fft.rfft(x)*10**(gain/20), len(x))

def rms(x, target):
    return x * (target / x.std())

def room(x, reflections, decay, level):
    # Separate early reflections for the steel deckhouse walls, then
    # a diffuse, short, high-frequency damped tail on each side.
    n = len(x)
    t = np.arange(n)/rate
    stereo = np.empty((n, 2))
    for channel in range(2):
        ir = rng.normal(size=n)*np.exp(-6.9*t/decay)*np.clip((t-.025)*50,0,1)
        ir = eq(ir, [(0,-40),(120,-9),(400,0),(2500,-5),(6800,-25),(18000,-60)])
        ir *= level/np.linalg.norm(ir)
        ir[0] += 1
        for delay, amp in reflections:
            ir[frames(delay + channel*.0037)] += amp
        stereo[:,channel] = np.fft.irfft(np.fft.rfft(x)*np.fft.rfft(ir),n)
    return stereo

def voice(name, speed):
    x = read(name)
    if name=='free':
        # Keep the broken intake and the exhale between the two attempts.
        x = np.r_[x[frames(.18):frames(.76)],x[frames(1.14):frames(1.69)],
                  x[frames(1.89):]]
    x = np.interp(np.arange(0,len(x),speed),np.arange(len(x)),x)
    x = np.pad(x,(frames(.055),frames(1.12)))
    if name=='snare':
        # Bridge PA: keyed noise floor, overloaded mic, horn resonances
        # and two paths across the deck to the listening position.
        x = eq(x, [(0,-60),(110,-24),(250,-5),(550,2),(1200,1),(2500,4),(5000,-5),(10000,-32)])
        t = np.arange(len(x))/rate
        clicks = np.exp(-np.abs(t-.044)*190)+.63*np.exp(-np.abs(t-1.96)*144)
        hiss = rng.normal(size=len(t))*(.0026*(t<1.96)+.074*clicks)
        x = np.tanh(x*6.4+hiss)
        x = eq(x, [(0,-62),(180,-32),(320,-9),(470,2),(700,-1),(1070,4),(1550,-2),
                   (2250,3),(3150,-2),(3980,-19),(5400,-42),(10000,-65)])
        sound = room(x,[(.018,.21),(.046,-.18),(.083,.19),(.148,.091)],1.21,.45)
        x = rms(sound,.103)
    else:
        x = eq(x,[(0,-55),(65,-17),(145,2),(350,0),(550,-2),(2300,2),(5500,-1),(12000,-7),(19000,-28)])
        x = np.tanh(x*(2.5 if name=='free' else 1.6))
        sound = room(x,[(.009,.11),(.023,-.09),(.042,.068)],.43,.15 if name=='free' else .28)
        x = rms(sound,.084 if name=='free' else .106)
    write('crew-'+name,x)

voice('snare',.91)
voice('free',.935)
voice('sink',.864)

def strings():
    # D pedal under the brass. Two upper lines tighten towards a minor
    # second before resolving to an open fifth as the ship breaks free.
    music = read('score', 2).copy()
    bed = np.zeros_like(music)
    for start, length, notes, volume in [
        (0,4.5,[50,57,64],.58), (3.3,4.85,[50,57,65,69],.85),
        (6.8,3.85,[50,57,64,69],.65), (9.4,3.72,[48,55,62,65],.72),
        (11.7,3.55,[46,53,62,65],.76), (13.9,2.74,[45,57,64,65],.94),
        (16.15,5.37,[38,50,57,62,69],.95)]:
        t = np.arange(frames(length))/rate
        envelope = np.sin(np.pi*(t/length)**1.18)**1.36
        for key in notes:
            for player in range(5):
                base = 440*2**((key-69+rng.normal(0,.064))/12)
                vibrato = np.sin(2*np.pi*rng.uniform(4.55,5.4)*t+rng.uniform(0,6))
                drift = np.interp(t,np.linspace(0,length,27),rng.normal(0,.001,27))
                phase = 2*np.pi*base*np.cumsum(1+vibrato*.0034+drift)/rate+rng.uniform(0,6)
                tone = np.zeros_like(t)
                for h in range(1,13):
                    body = .55+1.32*np.exp(-((base*h-670)/290)**2)+.37*np.exp(-((base*h-2020)/480)**2)
                    tone += np.sin(phase*h+rng.uniform(0,6))*body/(h**1.27)
                pan = rng.uniform(.12,1.45)
                section = bed[frames(start):frames(start)+len(t)]
                section += (tone*envelope*volume)[:,None]*[np.cos(pan), np.sin(pan)]
    for i in range(2):
        bed[:,i] = room(bed[:,i],[(.046,.23),(.072,-.19)],2.63,1.17)[:,i]
        music[:,i] = eq(music[:,i],[(0,-42),(32,-6),(64,-1),(200,0),(360,1),(1600,1.6),(7200,0)])
    music += rms(bed,.030)
    # Crossfade into the pickup ahead of the next downbeat. Preserve
    # the original ending beyond the loop for the two outcome cues.
    m = frames(.32)
    stop = frames(16.36)
    angle = np.linspace(0,np.pi/2,m)[:,None]
    music[stop-m:stop] = music[stop-m:stop]*np.cos(angle)+music[stop-m-frames(8):stop-frames(8)]*np.sin(angle)
    write('score',music)

strings()
