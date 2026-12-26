"""Render the breach from 5.05 s to impact at 10.60 s. Pass FFmpeg as argv[1]."""
from pathlib import Path
import subprocess
import sys
import numpy as np

root = Path(__file__).resolve().parents[1]
ff = sys.argv[1] if len(sys.argv) > 1 else 'ffmpeg'
rate = 44100
t = np.arange(round(rate * 5.55)) / rate

def read(take):
    source = root / f'studio/recordings/sagroot-{take}.mp3'
    raw = subprocess.check_output([ff, '-loglevel', 'error', '-i', str(source),
        '-af', 'highpass=f=40,lowpass=f=15000', '-ar', str(rate), '-ac', '1', '-f', 'f32le', '-'])
    x = np.frombuffer(raw, dtype='<f4')
    return x / np.max(np.abs(x))

def play(sample, seconds):
    return np.interp(seconds * rate, np.arange(len(sample)), sample, left=0, right=0)

# Stretch the throat pulses through the apex, then accelerate towards the hull.
clock = np.cumsum(np.interp(t, [0, .7, 2.4, 3.25, 4.7, 5.55], [.98, .8, .58, .62, .93, 1.06])) / rate
bellow, snarl = read('bellow'), read('snarl')
chest = play(bellow, clock * .63)
voice = play(bellow, clock) + .53 * play(snarl, clock - .38)
voice += .45 * chest + .16 * play(voice, t - .134)
voice *= np.interp(t, [0, .22, 1, 3.8, 5.24, 5.55], [0, .86, 1, 1, .46, 0])
subprocess.run([ff, '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(rate), '-ac', '1',
    '-i', '-', '-af', 'highpass=f=32,equalizer=f=1850:t=q:w=0.85:g=-4,loudnorm=I=-18:TP=-2:LRA=10,aresample=44100',
    '-c:a', 'libvorbis', '-q:a', '6', str(root/'assets/audio/sagroot-roar.ogg')],
    input=voice.astype('<f4').tobytes(), check=True)
