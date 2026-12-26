"""Build the captain's two lines and a single unlooped watch from the original takes."""
from pathlib import Path
import subprocess
import sys
import numpy as np

root = Path(__file__).resolve().parents[1]
ff = sys.argv[1] if len(sys.argv) > 1 else 'ffmpeg'
rate = 44100

def read(name):
    path = root / 'studio/recordings' / (name + '.mp3')
    data = subprocess.check_output([ff, '-v', 'error', '-i', str(path), '-ac', '1',
                                    '-ar', str(rate), '-f', 'f32le', '-'])
    return np.frombuffer(data, dtype='<f4')

def write(name, samples):
    path = root / 'assets/audio' / (name + '.ogg')
    assert np.abs(samples).max() < .91
    subprocess.run([ff, '-v', 'error', '-y', '-f', 'f32le', '-ar', str(rate), '-ac', '1',
                    '-i', '-', '-c:a', 'libvorbis', '-q:a', '5', str(path)],
                   input=samples.astype('<f4').tobytes(), check=True)
    print(name, round(len(samples)/rate, 2), 'seconds, RMS', round(samples.std(), 5))

def soften(x, fade, release):
    t = np.arange(len(x))/rate
    return x * np.interp(t, [0, fade, t[-1]-release, t[-1]], [0, 1, 1, 0])

for name in ['captain-rest', 'captain-wake']:
    x = read(name)
    write(name, soften(x, .014, .092) * (.039/x.std()))

# Suppress sibilance without eliminating the texture of the exhale.
def breath(take, start, end, gain):
    x = take[round(start*rate):round(end*rate)]
    f = np.fft.rfftfreq(len(x), 1/rate)
    eq = np.interp(f, [0, 54, 125, 520, 1400, 3200, 6400, 12000],
                   [-60, -22, 0, 1, 0, -4, -10, -30])
    x = np.fft.irfft(np.fft.rfft(x)*10**(eq/20), len(x))
    return soften(x, .13, .31) * (gain/x.std())

a, b = read('sleep-breath-a'), read('sleep-breath-b')
watch = np.zeros(rate*20)
# Keep the silences between breaths. Use four different inhalations.
for at, take, start, end, gain in [
    (.08, a, 0, 4.83, .0077),
    (5.21, b, 5.69, 10.04, .0061),
    (10.05, a, 7.60, 11.67, .0059),
    (14.58, b, .55, 5.64, .0069),
]:
    clip = breath(take, start, end, gain)
    offset = round(at*rate)
    watch[offset:offset+len(clip)] = clip
write('sleep-breath', watch)
write('wake-breath', breath(a, 7.65, 8.65, .013))
