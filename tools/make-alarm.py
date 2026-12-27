"""Synthesise the station alarm the noise makers set off.

A two-tone evacuation siren through a worn horn loudspeaker in a hard tiled
hall. It rings for eight seconds (the length the game uses) and then leaves a
short echo. Everything is generated here; no recording is used.

Needs Python 3 with NumPy and SciPy, and ffmpeg on the PATH.
"""
from pathlib import Path
import subprocess
import tempfile

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, sosfilt

ROOT, RATE, RING, TAIL = Path(__file__).resolve().parents[1], 44100, 8.0, .9
rng = np.random.default_rng(9)
t = np.arange(int(RATE * RING)) / RATE

# High and low tones swap every half second. A few milliseconds of glide and a
# slow wobble are what separate a mechanical siren from a test tone.
high = (t % 1.0) < .5
pitch = np.where(high, 960.0, 760.0)
glide = np.ones(int(RATE * .012)) / int(RATE * .012)
pitch = np.convolve(np.pad(pitch, len(glide) // 2, 'edge'), glide, 'same')[len(glide) // 2:][:len(t)]
pitch *= 1 + .0035 * np.sin(2 * np.pi * 5.3 * t) + .002 * np.sin(2 * np.pi * .7 * t)
phase = 2 * np.pi * np.cumsum(pitch) / RATE
tone = sum(np.sin(phase * n) / n ** 1.15 for n in (1, 2, 3, 5, 7)) + .22 * np.sin(phase * .5)
since = (t % .5)
tone *= .80 + .20 * np.exp(-since * 9)              # each tone bites, then settles
tone *= 1 - .10 * (np.sin(2 * np.pi * 50 * t) > .2)  # mains buzz in the amplifier
tone *= np.minimum(1, t / .012)
horn = np.tanh(tone * 1.9)
horn = sosfilt(butter(3, [430, 4200], 'bandpass', fs=RATE, output='sos'), horn)
horn += .012 * sosfilt(butter(2, [900, 5000], 'bandpass', fs=RATE, output='sos'), rng.standard_normal(len(t)))
horn[-int(RATE * .02):] *= np.linspace(1, 0, int(RATE * .02))

dry = np.concatenate([horn, np.zeros(int(RATE * TAIL))])
span = np.arange(int(RATE * 1.1)) / RATE
room = rng.standard_normal(len(span)) * np.exp(-span * 6.2)
room = sosfilt(butter(2, [260, 3000], 'bandpass', fs=RATE, output='sos'), room)
room[:int(RATE * .012)] = 0
room /= np.sqrt(np.sum(room ** 2))
for delay, level in ((.017, .5), (.031, .38), (.053, .27), (.083, .18)):
    room[int(RATE * delay)] += level
wet = fftconvolve(dry, room)[:len(dry)]
mix = dry / np.abs(dry).max() + .42 * wet / np.abs(wet).max()
mix[-int(RATE * .15):] *= np.linspace(1, 0, int(RATE * .15))
mix *= .84 / np.abs(mix).max()

target = ROOT / 'assets/audio/station-alarm.mp3'
with tempfile.TemporaryDirectory() as folder:
    wav = Path(folder) / 'alarm.wav'
    wavfile.write(wav, RATE, (mix * 32767).astype('int16'))
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(wav), '-ac', '1', '-b:a', '80k', '-map_metadata', '-1', str(target)], check=True)
print(f'{target.relative_to(ROOT)}  {len(mix) / RATE:.1f} s  {target.stat().st_size / 1024:.0f} KB')
