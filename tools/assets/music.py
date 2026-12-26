"""Bake the adaptive stems for runtime/menu.ogg, preserving its sample grid.

Run with uv run --with numpy --with soundfile tools/assets/music.py.
Only the imported loops and launch cue ship in the game.
"""
from pathlib import Path

import numpy as np
import soundfile as sf


RUNTIME = Path(__file__).resolve().parents[2] / "runtime"
RATE = 44100
BEAT = .6
BAR = 4 * BEAT
OFFBEAT = .35  # The recording swings each pair of eighths at 7:5.


def sneak(song):
    # A shared spectral mask preserves stereo phase and keeps the bass in
    # place as the two arrangements blend. Leave more space on the lead side.
    size = RATE // 10
    window = np.hanning(size + 1)[:-1, None] ** .5
    hz = np.fft.rfftfreq(size, 1 / RATE)
    bass = 1 / (1 + (hz / 290) ** 6)
    air = 1 - 1 / (1 + (hz / 2100) ** 4)
    bed = np.zeros_like(song)
    for start in range(0, len(song), size // 2):
        idx = (start + np.arange(size)) % len(song)
        spectrum = np.fft.rfft(song[idx] * window, axis=0)
        left, right = np.abs(spectrum.T)
        balance = (right - left) / (left + right + 1e-6)
        comping = np.clip(.43 - .74 * balance, .29, .85)
        mask = bass + (1 - bass) * (comping * (1 - air) + .55 * air)
        bed[idx] += np.fft.irfft(spectrum * mask[:, None], axis=0) * window
    return bed + .09 * np.roll(bed[:, ::-1], round(.042 * RATE), axis=0)


def add(track, at, voice, gain, pan=0):
    # Wrap releases instead of clipping the last upbeat at the loop seam.
    idx = (round(at * RATE) + np.arange(len(voice))) % len(track)
    track[idx] += voice[:, None] * gain * np.array([1 - pan, 1 + pan])


def skin(hz, drop, decay):
    t = np.arange(round(8 * decay * RATE)) / RATE
    phase = hz * t + drop * .025 * (1 - np.exp(-t / .025))
    return np.sin(2 * np.pi * phase) * (1 - np.exp(-t / .002)) * np.exp(-t / decay)


def launch():
    # A small wooden click and a claim sheet sliding off the desk. This cue
    # has to be playable while the script VM is occupied building the city.
    rng = np.random.default_rng(41)
    track = np.zeros((round(.44 * RATE), 2))
    add(track, 0, skin(335, 260, .016), .115)
    add(track, .007, skin(205, 105, .025), .095)
    for at, length, gain, pan in [(.004, .042, .14, 0), (.023, .28, .069, -.12),
                                  (.132, .291, .043, .14)]:
        t = np.arange(round(length * RATE)) / RATE
        paper = np.diff(rng.normal(size=len(t) + 1))
        paper = np.convolve(paper, [.16, .31, .38, .31, .16], 'same')
        shape = np.sin(np.pi * t / length) ** 2 * (1 + .32 * np.cos(2 * np.pi * 31 * t))
        add(track, at, paper * shape, gain, pan)
    return track


def shuffle():
    # Light brush swishes and a short woodblock, leaving the downbeats free.
    rng = np.random.default_rng(100)
    track = np.zeros((round(8 * BAR * RATE), 2))

    def brush(decay):
        t = np.arange(round(8 * decay * RATE)) / RATE
        noise = np.diff(rng.normal(size=len(t) + 1))
        grain = np.convolve(noise, [.25, .5, .25], 'same')
        return grain * (1 - np.exp(-t / .005)) * np.exp(-t / decay)

    rim = skin(535, 67, .026) + .42 * skin(861, 102, .026)
    for bar in range(8):
        for beat in range(4):
            t = bar * BAR + beat * BEAT
            if beat % 2:
                add(track, t + .005, brush(.066), .44, -.16)
                add(track, t, skin(198, 45, .040), .25)
            add(track, t + OFFBEAT, brush(.032), .31, .24)
            if (bar + beat) % 2 == 0:
                add(track, t + OFFBEAT, rim, .16, -.20)
        if bar % 4 == 3:
            for j, offset in enumerate([1.975, 2.15, 2.275]):
                add(track, bar * BAR + offset, brush(.028), .25 + .06 * j, .12 * (1 - j))
    return track


def pluck(midi):
    # Short pizzicato response below the lead. Stagger partial decays so the
    # upper attack dies away well before the following note.
    t = np.arange(round(.46 * RATE)) / RATE
    hz = 440 * 2 ** ((midi - 69) / 12)
    phase = 2 * np.pi * hz * (t + .00021 * (1 - np.exp(-t / .018)))
    body = np.sin(phase) * np.exp(-t / .069)
    body += .40 * np.sin(2.002 * phase) * np.exp(-t / .044)
    body += .20 * np.sin(3.006 * phase) * np.exp(-t / .025)
    return body * (1 - np.exp(-t / .004))


def chase():
    # Answer the bass on the weak beats. The middle eight moves through
    # Bb major and minor, so the pitched layer follows the entire 32-bar form.
    f, d7, gm, c7 = (53, 57, 60), (50, 54, 57), (43, 46, 50), (48, 52, 55)
    am, bb, bbm = (45, 48, 52), (46, 50, 53), (46, 49, 53)
    a = [f, d7, gm, c7, am, d7, gm, c7]
    b = [bb, bbm, am, d7, gm, am, bb, c7]
    track = np.zeros((round(32 * BAR * RATE), 2))
    kick = skin(64, 94, .058)
    for bar, (root, third, fifth) in enumerate(a + a + b + a):
        t = bar * BAR
        add(track, t, kick, .53)
        add(track, t + 2 * BEAT, kick, .41)
        add(track, t + BEAT + OFFBEAT, kick, .29)
        add(track, t + OFFBEAT, pluck(fifth), .27, -.12)
        add(track, t + BEAT, pluck(third), .35, -.07)
        add(track, t + 2 * BEAT + OFFBEAT, pluck(root + 12), .31, .10)
        if bar % 4 == 3:
            for j, offset in enumerate([1.975, 2.15, 2.275]):
                add(track, t + offset, skin(207 - j * 38, 35, .034), .21 + .06 * j, .15 - j * .15)
        elif bar % 2:
            add(track, t + 3 * BEAT, pluck(fifth), .30, .08)
            add(track, t + 3 * BEAT + OFFBEAT, pluck(third), .22, -.06)
        else:
            add(track, t + 3 * BEAT + OFFBEAT, pluck(root), .32, -.06)
    return track + .095 * np.roll(track[:, ::-1], round(.086 * RATE), axis=0)


if __name__ == "__main__":
    source, rate = sf.read(RUNTIME / "menu.ogg")
    assert rate == RATE and source.shape == (round(32 * BAR * RATE), 2)
    for name, data in [('sneak', sneak(source)), ('shuffle', shuffle()), ('chase', chase())]:
        data *= min(1, .85 / np.max(np.abs(data)))
        sf.write(RUNTIME / f"{name}.ogg", data, RATE, subtype="VORBIS")
    sf.write(RUNTIME / "launch.wav", launch(), RATE, subtype="PCM_16")
