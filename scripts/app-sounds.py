"""Makes the short sounds for what happens inside the app, in the same voice as the launch
sound: wooden marimba notes, a small coin and a drop of water, all around the note A.

Everything is synthesised here, so there is no recording to license.
Run from the repository root: python scripts/app-sounds.py   (needs ffmpeg)
"""
import array
import math
import os
import subprocess
import tempfile
import wave

RATE = 44100
OUT = 'modules/splash-sound/android/src/main/res/raw/'
MARIMBA = [(1, 1, 1), (3.93, 0.22, 0.3), (9.2, 0.05, 0.12)]
COIN = [(1, 1, 1), (2.42, 0.6, 0.6), (4.1, 0.3, 0.35)]
F4, A4, CS5, D5, E5, A5, CS6, E6, A6 = 349.23, 440, 554.37, 587.33, 659.26, 880, 1108.73, 1318.51, 1760


def note(start, hz, gain=0.5, decay=0.13, partials=MARIMBA):
    return start, decay * 5, lambda t: gain * min(1, t / 0.003) * sum(
        g * math.exp(-t / (decay * d)) * math.sin(2 * math.pi * hz * m * t) for m, g, d in partials)


def coin(start, hz=2093, gain=0.2, decay=0.09):
    return note(start, hz, gain, decay, COIN)


def drop(start, low, high, seconds=0.13, gain=0.5):
    """A bubble: its pitch bends from low to high as it closes."""
    def sample(t):
        x = min(1, t / seconds)
        phase = 2 * math.pi * (low * t + (high - low) * t ** 3 / (3 * seconds ** 2))
        return math.sin(phase) * gain * min(1, t / 0.004) * (1 - x) ** 2
    return start, seconds, sample


SOUNDS = {
    # Money out: one coin put down.
    'spend': (0.42, [coin(0, gain=0.24), note(0.03, E5, 0.5, 0.09)]),
    # Money in: coins landing, each a step higher.
    'income': (0.85, [coin(0, 1976), note(0, E5, 0.4, 0.09), coin(0.1, 2217), note(0.1, A5, 0.42, 0.1), coin(0.2, 2637, 0.22, 0.14), note(0.2, CS6, 0.46, 0.15)]),
    # Into a goal: a drop in the jar, which rings.
    'saved': (0.65, [drop(0, 280, 900), note(0.12, A5, 0.45, 0.14), coin(0.12, 2637, 0.08)]),
    # A goal reached: the whole chord, with a sparkle on top.
    'reached': (1.7, [note(0, A4, 0.4, 0.16), note(0.11, CS5, 0.4, 0.16), note(0.22, E5, 0.42, 0.18), note(0.33, A5, 0.5, 0.3), note(0.33, E5, 0.25, 0.3), note(0.33, CS6, 0.25, 0.3), coin(0.46, 2637, 0.1, 0.16), coin(0.56, 3520, 0.08, 0.2)]),
    # Something went away, and something came back: the same two notes, down and up.
    'removed': (0.45, [note(0, A4, 0.45, 0.07), note(0.09, 329.63, 0.45, 0.1)]),
    'undone': (0.5, [note(0, E5, 0.42, 0.07), note(0.09, A5, 0.45, 0.11)]),
    # Finished, nothing to do about it.
    'done': (0.6, [note(0, A5, 0.4, 0.09), note(0.1, E6, 0.32, 0.13)]),
    # Worth a look, then over the limit. Low and short: a word, not an alarm.
    'alert': (0.6, [note(0, D5, 0.5, 0.09), note(0.15, D5, 0.5, 0.12)]),
    'over': (0.85, [note(0, A4, 0.55, 0.12), note(0.17, F4, 0.6, 0.18), note(0.17, F4 / 2, 0.35, 0.16)]),
}

for name, (length, parts) in SOUNDS.items():
    n = int(RATE * length)
    mix = [0.0] * n
    for start, seconds, sample in parts:
        first = int(start * RATE)
        for i in range(min(int(seconds * RATE), n - first)):
            mix[first + i] += sample(i / RATE)
    tail = int(RATE * 0.06)
    for i in range(tail):
        mix[n - tail + i] *= 1 - i / tail
    peak = max(abs(x) for x in mix)
    data = array.array('h', (int(x / peak * 0.5 * 32767) for x in mix))
    path = os.path.join(tempfile.mkdtemp(), 'sound.wav')
    with wave.open(path, 'wb') as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(RATE)
        out.writeframes(data.tobytes())
    target = f'{OUT}feloos_{name}.m4a'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', path, '-c:a', 'aac', '-b:a', '64k', '-movflags', '+faststart', target], check=True)
    print(target, os.path.getsize(target), 'bytes')
