"""Rebuild the original oar loop and score the existing silent or voiced ink film.

Run with Python, NumPy, SciPy and ffmpeg. The MP4 video stream is copied intact.
"""
import base64
import io
import json
import subprocess
import tempfile
from pathlib import Path

import numpy as np
from scipy import signal
from scipy.io import wavfile

SCENES = Path(__file__).resolve().parents[1] / "site" / "scenes"
RATE = 44100
STROKE = 3.7  # seconds, as in estuary.js boatman()
RNG = np.random.default_rng(567)


def water():
    # Layer the bow wash with the irregular bubbles trapped by each stroke.
    n = round(RATE * STROKE * 6)
    t = np.arange(n) / RATE
    mix = np.zeros(n)

    def wash(lo, hi):
        filt = signal.butter(2, [lo, hi], btype="bandpass", fs=RATE, output="sos")
        noise = signal.sosfilt(filt, RNG.standard_normal(n))
        return noise / noise.std()

    def bubbles(at, count, delay, level, bass):
        for _ in range(count):
            start = int(RATE * (at + RNG.exponential(delay)))
            hz = min(6500, bass * 2 ** RNG.uniform(0, 3.8))
            decay = RNG.uniform(4, 16) / hz
            u = np.arange(round(6 * decay * RATE)) / RATE
            wave = np.sin(2 * np.pi * hz * u * (1 + .035 * u / decay))
            env = np.exp(-u / decay) * (1 - np.exp(-u * hz))
            amp = level * RNG.uniform(.1, 1) * (bass / hz) ** .4
            mix[(start + np.arange(len(u))) % n] += amp * wave * env

    swell = np.interp(t, np.linspace(0, t[-1], 82), RNG.uniform(.45, 1.1, 82))
    mix += swell * (.48 * wash(95, 410) + .18 * wash(700, 3100))
    for at in np.arange(0, t[-1], .12):
        bubbles(at, 6, .13, 1.3, 210)
    pull, splash = wash(120, 730), wash(650, 4900)
    for at in np.arange(0, t[-1], STROKE):
        force = RNG.uniform(.8, 1.15)
        for offset, level, tail in [(0, 1, .40), (.31, .54, .61), (2.39, .58, .17)]:
            u = (t - at - offset) % (n / RATE)
            env = force * level * (1 - np.exp(-u * 26)) * np.exp(-u / tail)
            mix += env * (1.8 * pull + 1.1 * splash * np.exp(-u * 3))
            bubbles(at + offset, 185, tail, 4 * level, 115)
            bubbles(at + offset, 300, tail * .65, 2 * level, 490)
        for offset in RNG.uniform(2.53, 3.22, 8):
            bubbles(at + offset, 4, .024, 3.6, RNG.uniform(320, 940))
    return mix * (.024 / mix.std())


def score(loop):
    t = np.arange(RATE * 56) / RATE
    bed = 1.85 * np.resize(loop, len(t))
    bed *= np.interp(t, [0, .16, 27, 30, 50, 52, 56], [0, 1, 1, .55, .55, .8, 0])
    voices = np.zeros_like(bed)
    takes = json.loads((SCENES / "voices.json").read_text())
    cues = [(4, "yu5"), (8.7, "jjyu5"), (23.7, "dang1"), (31, "seu2"),
            (36.15, "lou6"), (38.15, "jjyu5"), (40.15, "ka4"), (42.15, "qieh3"),
            (44.15, "dang1"), (46.15, "njyu8"), (48.15, "hhu7")]
    for at, key in cues:
        if key == "yu5" and key not in takes:
            continue
        raw = base64.b64decode(takes[key].split(",")[1])
        rate, pcm = wavfile.read(io.BytesIO(raw))
        clip = signal.resample_poly(pcm.astype(float), RATE, rate)
        # Raise quiet syllables without hard clipping the consonants.
        clip = .88 * np.tanh(clip * (.20 / clip.std()))
        start = round(at * RATE)
        voices[start:start+len(clip)] = clip
        end = at + len(clip) / RATE
        bed *= np.interp(t, [at-.14, at, end, end+.34], [1, .3, .3, 1])
    return voices + bed


def write(path, samples):
    assert abs(samples).max() < 1
    wavfile.write(path, RATE, (samples * 32767).astype("<i2"))


def encode(*args):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *args], check=True)


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp:
        loop = water()
        wav = Path(tmp) / "river.wav"
        film = SCENES / "ruian-ink.mp4"
        write(wav, loop)
        encode("-i", wav, "-b:a", "96k", SCENES / "oars.mp3")
        write(wav, score(loop))
        # A standalone soundtrack also works in browsers without inline video.
        encode("-i", wav, "-b:a", "128k", SCENES / "ruian-ink.mp3")
        output = Path(tmp) / "mix.mp4"
        encode("-i", film, "-i", wav, "-map", "0:v", "-map", "1:a", "-c:v", "copy",
               "-af", "pan=stereo|c0=c0|c1=c0", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", output)
        output.replace(film)
