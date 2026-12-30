#!/usr/bin/env python3
"""Assemble the Men of Kenya promo/tutorial video from captured screenshots.

Vertical 9:16 (1080x1920). Bilingual on-screen text (English + Swahili).
Subtle Ken Burns zoom on each scene, crossfades between scenes.
"""
import subprocess
import sys
from pathlib import Path

VIDEO = Path(__file__).resolve().parent
SHOTS = VIDEO / "shots"
WORK = VIDEO / "work"
WORK.mkdir(exist_ok=True)

W, H = 1080, 1920
FPS = 30
XFADE = 0.5
FONT_BOLD = "C\\:/Windows/Fonts/segoeuib.ttf"
FONT_REG = "C\\:/Windows/Fonts/segoeui.ttf"


def run(args):
    print(">>", " ".join(str(a) for a in args[:6]), "...")
    r = subprocess.run([str(a) for a in args], capture_output=True, text=True)
    if r.returncode != 0:
        print(r.stdout[-3000:])
        print(r.stderr[-4000:])
        sys.exit(f"ffmpeg failed ({r.returncode})")


# (image, duration, english caption, swahili caption)
SCENES = [
    ("intro.png", 5.0, None, None),
    ("landing.png", 6.5, "Honest talk. Real brotherhood.", "Mazungumzo ya ukweli. Udugu."),
    ("feed.png", 6.5, "Share your story without judgement.", "Shiriki bila hukumu."),
    ("circles.png", 6.5, "Join a circle near you.", "Jiunge na kikundi chako."),
    ("events.png", 6.5, "Meet up in person.", "Kutana ana kwa ana."),
    ("opportunities.png", 6.5, "Find mentorship and work.", "Pata mshauri na kazi."),
    ("brothers.png", 6.5, "Brothers 18 and over.", "Ndugu wa miaka 18+."),
    ("support.png", 6.5, "Support when it matters.", "Msaada wakati wa shida."),
    ("register.png", 6.5, "Free to join in minutes.", "Kujiunga ni bure kabisa."),
    ("outro.png", 7.0, None, None),
]


def build_clip(index, img, dur, en, sw):
    src = (SHOTS / img) if (SHOTS / img).exists() else (VIDEO / img)
    out = WORK / f"clip{index:02d}.mp4"
    vf = [
        f"scale={int(W*1.1)}:{int(H*1.1)}:force_original_aspect_ratio=increase",
        f"crop={int(W*1.1)}:{int(H*1.1)}",
        f"zoompan=z='min(1.0+0.0006*on,1.14)':x='(iw-iw/zoom)/2':y='(ih-ih/zoom)/2'"
        f":d=1:s={W}x{H}:fps={FPS}",
    ]
    if en:
        vf.append(
            f"drawtext=fontfile='{FONT_BOLD}':text='{en}':expansion=none"
            f":fontcolor=white:fontsize=50:box=1:boxcolor=0x0b3d24@0.86:boxborderw=28"
            f":x=(w-text_w)/2:y=h-372"
        )
        vf.append(
            f"drawtext=fontfile='{FONT_REG}':text='{sw}':expansion=none"
            f":fontcolor=0xbfe6cf:fontsize=44:box=1:boxcolor=0x0b3d24@0.86:boxborderw=24"
            f":x=(w-text_w)/2:y=h-262"
        )
    vf.append("format=yuv420p")

    run([
        "ffmpeg", "-y", "-loop", "1", "-framerate", str(FPS), "-t", str(dur),
        "-i", src.as_posix(),
        "-vf", ",".join(vf),
        "-r", str(FPS), "-c:v", "libx264", "-preset", "medium", "-crf", "19",
        "-pix_fmt", "yuv420p", "-an", out.as_posix(),
    ])
    return out, dur


def main():
    clips = [build_clip(i, img, dur, en, sw)
             for i, (img, dur, en, sw) in enumerate(SCENES)]

    # Chain crossfades.
    args = ["ffmpeg", "-y"]
    for c, _ in clips:
        args += ["-i", c.as_posix()]

    filt = []
    for i in range(len(clips)):
        filt.append(f"[{i}:v]fps={FPS},format=yuv420p,settb=AVTB[v{i}]")
    acc = clips[0][1]
    prev = "v0"
    for i in range(1, len(clips)):
        offset = acc - XFADE
        label = f"x{i}"
        filt.append(
            f"[{prev}][v{i}]xfade=transition=fade:duration={XFADE}:offset={offset:.3f}[{label}]"
        )
        prev = label
        acc = acc + clips[i][1] - XFADE

    out = VIDEO / "Men-of-Kenya-promo.mp4"
    args += ["-filter_complex", ";".join(filt), "-map", f"[{prev}]",
             "-r", str(FPS), "-c:v", "libx264", "-preset", "medium", "-crf", "20",
             "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", out.as_posix()]
    run(args)
    print("METADATA_DURATION", round(acc, 2))
    print("WROTE", out)


if __name__ == "__main__":
    main()
