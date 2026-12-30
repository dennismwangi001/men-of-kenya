#!/usr/bin/env python3
"""Add a strong, deep Kenyan male voice-over to the promo video.

Uses edge-tts (neural voice en-KE-ChilembaNeural), tuned slower + deeper,
placed line-by-line so the narration lands with each scene.
"""
import asyncio
import subprocess
import sys
from pathlib import Path

import edge_tts

VIDEO = Path(__file__).resolve().parent
ROOT = VIDEO.parent
WORK = VIDEO / "vo"
WORK.mkdir(exist_ok=True)

VOICE = "en-KE-ChilembaNeural"
RATE = "-8%"      # a touch slower = calmer, more weight
PITCH = "-22Hz"   # lower the pitch for a deep chest tone
VOLUME = "+0%"

# (text, start time in seconds)
LINES = [
    ("Men of Kenya. A safe space for Kenyan men.", 0.4),
    ("Honest talk. Real brotherhood.", 5.4),
    ("Share your story. No judgement.", 11.4),
    ("Join a circle near you.", 17.4),
    ("Meet up in person.", 23.4),
    ("Find mentorship, work, and opportunity.", 29.4),
    ("Connect with brothers, eighteen and over.", 35.4),
    ("And when it gets heavy, we carry each other.", 41.4),
    ("Joining is completely free. Sign up in minutes.", 47.4),
    ("Karibu, ndugu. Welcome to Men of Kenya.", 53.2),
]

VIDEO_IN = VIDEO / "Men-of-Kenya-promo.mp4"
VIDEO_OUT = ROOT / "Men-of-Kenya-promo.mp4"


def run(args):
    r = subprocess.run([str(a) for a in args], capture_output=True, text=True)
    if r.returncode != 0:
        print(r.stdout[-2000:])
        print(r.stderr[-3000:])
        sys.exit(f"ffmpeg failed ({r.returncode})")


async def synth():
    paths = []
    for i, (text, _) in enumerate(LINES):
        out = WORK / f"line{i:02d}.mp3"
        comm = edge_tts.Communicate(text, VOICE, rate=RATE, pitch=PITCH, volume=VOLUME)
        await comm.save(str(out))
        paths.append(out)
        print("voiced", out.name, "=", text)
    return paths


def duration(path):
    r = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration",
         "-of", "default=nw=1:nk=1", str(path)],
        capture_output=True, text=True)
    return float(r.stdout.strip())


def main():
    paths = asyncio.run(synth())

    for (text, start), p in zip(LINES, paths):
        d = duration(p)
        print(f"  {start:5.1f}s  len={d:4.1f}s  {'OK' if d < 5.6 else 'LONG'}  {text}")

    args = ["ffmpeg", "-y", "-i", VIDEO_IN]
    for p in paths:
        args += ["-i", p]

    chain = []
    labels = []
    for i, (_, start) in enumerate(LINES):
        idx = i + 1  # input 0 is the video
        ms = int(start * 1000)
        lbl = f"a{i}"
        chain.append(f"[{idx}:a]adelay={ms}:all=1,aresample=48000[{lbl}]")
        labels.append(f"[{lbl}]")
    chain.append(
        "".join(labels)
        + f"amix=inputs={len(LINES)}:normalize=0[mix]"
    )
    # Warmth + strength + steady loudness.
    chain.append(
        "[mix]bass=g=4:f=120:w=0.7,"
        "acompressor=threshold=-18dB:ratio=3:attack=6:release=160:makeup=2,"
        "loudnorm=I=-16:TP=-1.5:LRA=9[out]"
    )

    args += [
        "-filter_complex", ";".join(chain),
        "-map", "0:v", "-map", "[out]",
        "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
        "-movflags", "+faststart", VIDEO_OUT.as_posix(),
    ]
    run(args)
    print("WROTE", VIDEO_OUT)


if __name__ == "__main__":
    main()
