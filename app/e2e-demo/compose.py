"""Builds demo-out/lixi-so-demo.mp4 from the two phone recordings and the marks."""
import json, os, subprocess, sys

OUT = "demo-out"
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
W, H = 1920, 1080
PH = 880  # phone height on screen
PW = round(PH * 440 / 900 / 2) * 2
BG = "0x140a09"
GOLD = "0xE8C46A"

m = json.load(open(f"{OUT}/marks.json"))
cuts = sorted(m.get("cuts", []))


def shift(t):
    """Where time t of the recording lands once the cuts are taken out."""
    return t - sum(max(0, min(t, b) - a) for a, b in cuts)


end = shift(m["end"])
marks = [{"t": shift(x["t"]), "text": x["text"]} for x in m["marks"]]
drop = "+".join(f"between(t,{a:.2f},{b:.2f})" for a, b in cuts) or "0"
trim = f"fps=30,select='not({drop})',setpts=N/30/TB"


def txt(name, text):
    path = f"{OUT}/{name}.txt"
    with open(path, "w", encoding="utf-8") as f:
        f.write(text)
    return path


def card(name, lines, secs):
    """A plain title card: lines of (text, size, color, y)."""
    draws = ",".join(
        f"drawtext=fontfile={BOLD if size >= 60 else FONT}:textfile={txt(f'{name}{i}', t)}:fontsize={size}:fontcolor={c}:x=(w-text_w)/2:y={y}"
        for i, (t, size, c, y) in enumerate(lines)
    )
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", f"color=c={BG}:s={W}x{H}:d={secs}:r=30",
         "-vf", draws, "-c:v", "libx264", "-pix_fmt", "yuv420p", f"{OUT}/{name}.mp4"],
        check=True,
    )


card("intro", [
    ("Lì xì số", 120, GOLD, 360),
    ("Lunar New Year red envelopes of digital dollars, on Stellar", 44, "white", 540),
    ("No app. No seed phrase. No fees.", 40, "0xD9C9B8", 620),
    ("Real app, real testnet transactions, recorded on lixi-so.vercel.app", 30, "0x9C8B7C", 760),
], 5)

caps = []
for i, x in enumerate(marks):
    if not x["text"]:
        continue
    start = x["t"]
    stop = marks[i + 1]["t"] if i + 1 < len(marks) else end
    caps.append(
        f"drawtext=fontfile={FONT}:textfile={txt(f'cap{i}', x['text'])}:fontsize=34:fontcolor=white:"
        f"box=1:boxcolor=black@0.55:boxborderw=18:x=(w-text_w)/2:y={H - 92}:enable='between(t,{start:.2f},{stop:.2f})'"
    )
labels = [
    f"drawtext=fontfile={BOLD}:textfile={txt('la', 'Alice · sends')}:fontsize=30:fontcolor={GOLD}:x={W // 2 - PW - 60 + PW // 2}-text_w/2:y=22",
    f"drawtext=fontfile={BOLD}:textfile={txt('lb', 'Bob · opens')}:fontsize=30:fontcolor={GOLD}:x={W // 2 + 60 + PW // 2}-text_w/2:y=22",
]
graph = (
    f"color=c={BG}:s={W}x{H}:r=30:d={end:.2f}[bg];"
    f"[0:v]scale={PW}:{PH},tpad=stop_mode=clone:stop_duration=30,setpts=PTS-STARTPTS,{trim}[a];"
    f"[1:v]scale={PW}:{PH},tpad=stop_mode=clone:stop_duration=30,setpts=PTS-STARTPTS,{trim}[b];"
    f"[bg][a]overlay=x={W // 2 - PW - 60}:y=66:shortest=0[t1];"
    f"[t1][b]overlay=x={W // 2 + 60}:y=66[t2];"
    f"[t2]{','.join(labels + caps)},trim=0:{end:.2f},fps=30,format=yuv420p[v]"
)
subprocess.run(
    ["ffmpeg", "-y", "-loglevel", "error", "-i", m["alice"], "-i", m["bob"], "-filter_complex", graph,
     "-map", "[v]", "-c:v", "libx264", "-preset", "medium", "-crf", "22", f"{OUT}/main.mp4"],
    check=True,
)

card("outro", [
    ("Lì xì số", 96, GOLD, 300),
    ("Try it: lixi-so.vercel.app", 46, "white", 470),
    ("Code: github.com/Tizun71/LiXi", 40, "0xD9C9B8", 550),
    ("RedEnvelope contract on testnet: CBWGSESKHFQZEKV24L4UP4O6FQXFNIQOIMZACZE4QVKXMQRU4I4V4A3K", 26, "0x9C8B7C", 650),
    ("Test dollars (tUSDC) only. Cash-out to đồng is not built yet. Built for Stellar Hacks: Full Orbit.", 26, "0x9C8B7C", 700),
], 7)

with open(f"{OUT}/list.txt", "w") as f:
    for n in ("intro", "main", "outro"):
        f.write(f"file '{n}.mp4'\n")
subprocess.run(
    ["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", f"{OUT}/list.txt",
     "-c:v", "libx264", "-crf", "22", "-pix_fmt", "yuv420p", "-movflags", "+faststart", f"{OUT}/lixi-so-demo.mp4"],
    check=True,
)
print("duration", end + 12)
