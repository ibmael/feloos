"""Makes the launch sound: a wave rising, the coin dropping in, two soft notes as it settles.

Everything is synthesised here, so there is no recording to license.
Run from the repository root: python scripts/splash-sound.py   (needs ffmpeg)
IMPACT must match COIN_AT + FALL_MS in src/components/Splash.tsx.
"""
import array
import math
import os
import random
import subprocess
import tempfile
import wave

RATE = 44100
LENGTH = 3.2
IMPACT = 1.5
OUT = 'modules/splash-sound/android/src/main/res/raw/feloos_splash.m4a'
random.seed(7)
n = int(RATE * LENGTH)
mix = [0.0] * n


def smooth(x):
    x = max(0.0, min(1.0, x))
    return x * x * (3 - 2 * x)


# The wave: noise through a low-pass that opens as the water rises.
a = b = low = 0.0
for i in range(n):
    t = i / RATE
    level = smooth((t - 0.1) / 1.1) * (1 - smooth((t - 1.35) / 1.5))
    cutoff = 220 + 950 * smooth((t - 0.15) / 1.0) * (1 - 0.6 * smooth((t - 1.3) / 1.2))
    k = 1 - math.exp(-2 * math.pi * cutoff / RATE)
    a += k * (random.uniform(-1, 1) - a)
    b += k * (a - b)
    low += 0.006 * (b - low)
    mix[i] += (b - low) * level * (0.8 + 0.2 * math.sin(2 * math.pi * 1.3 * t)) * 1.6


def add(start, seconds, sample):
    first = int(start * RATE)
    for i in range(int(seconds * RATE)):
        if first + i < n:
            mix[first + i] += sample(i / RATE)


def bubble(start, low_hz, high_hz, seconds, gain):
    """A bubble rings higher as it closes."""
    phase = [0.0]

    def sample(t):
        x = t / seconds
        phase[0] += 2 * math.pi * (low_hz + (high_hz - low_hz) * x * x) / RATE
        return math.sin(phase[0]) * gain * min(1, t / 0.004) * (1 - x) ** 2

    add(start, seconds, sample)


def note(start, hz, gain, decay, partials):
    add(start, decay * 5, lambda t: gain * min(1, t / 0.003) * sum(
        g * math.exp(-t / (decay * d)) * math.sin(2 * math.pi * hz * m * t) for m, g, d in partials))


# The coin: a small ring of metal as it touches, the plunge, and what comes up after it.
note(IMPACT - 0.01, 2093, 0.10, 0.16, [(1, 1, 1), (2.42, 0.6, 0.6), (4.1, 0.3, 0.35)])
add(IMPACT, 0.22, lambda t: 0.5 * math.sin(2 * math.pi * (75 * t + 9 * (1 - math.exp(-t / 0.03)) * 0.35)) * math.exp(-t / 0.06) * min(1, t / 0.003))
bubble(IMPACT + 0.03, 260, 880, 0.15, 0.55)
bubble(IMPACT + 0.19, 480, 1150, 0.09, 0.26)
bubble(IMPACT + 0.30, 640, 1500, 0.07, 0.16)
# Two marimba notes as it settles, a fourth apart.
MARIMBA = [(1, 1, 1), (3.93, 0.22, 0.3), (9.2, 0.05, 0.12)]
note(IMPACT + 0.42, 659.26, 0.24, 0.22, MARIMBA)
note(IMPACT + 0.60, 880.00, 0.28, 0.32, MARIMBA)

for i in range(n):
    mix[i] *= 1 - smooth((i / RATE - (LENGTH - 0.35)) / 0.35)
peak = max(abs(x) for x in mix)
data = array.array('h', (int(x / peak * 0.62 * 32767) for x in mix))
path = os.path.join(tempfile.mkdtemp(), 'splash.wav')
with wave.open(path, 'wb') as out:
    out.setnchannels(1)
    out.setsampwidth(2)
    out.setframerate(RATE)
    out.writeframes(data.tobytes())
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', path, '-c:a', 'aac', '-b:a', '64k', '-movflags', '+faststart', OUT], check=True)
print(OUT, os.path.getsize(OUT), 'bytes')
