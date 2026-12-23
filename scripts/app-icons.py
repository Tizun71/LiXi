"""Draws the home-screen icons named in app/static/manifest.webmanifest.

A red envelope with a gold flap line and a gold "Lộc" coin on the night colour, like the
favicon. The maskable icon keeps the envelope inside the middle 80 %, which launchers may crop
to a circle or a rounded square.

Run from the repo root after pnpm install: python3 scripts/app-icons.py
Needs Pillow, fontTools and brotli, like scripts/og-image.py.
"""
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent


def fontsource(family: str, weight: int, size: int):
    # Reuse the subset merge from og-image.py without running its drawing code.
    src = (ROOT / "scripts/og-image.py").read_text()
    head = src.split("img = Image.new")[0]
    ns: dict = {"__file__": str(ROOT / "scripts/og-image.py")}
    exec(head, ns)
    return ns["fontsource"](family, weight, size)


NIGHT, RED, GOLD, DEEP = (29, 9, 17), (200, 16, 46), (245, 197, 66), (143, 11, 32)


def icon(size: int, scale: float) -> Image.Image:
    img = Image.new("RGB", (size, size), NIGHT)
    d = ImageDraw.Draw(img)
    w, h = size * 0.6 * scale, size * 0.78 * scale
    x0, y0 = (size - w) / 2, (size - h) / 2
    d.rounded_rectangle([x0, y0, x0 + w, y0 + h], radius=w * 0.12, fill=RED)
    lw = max(2, round(size * 0.03 * scale))
    d.line([(x0, y0 + h * 0.1), (size / 2, y0 + h * 0.42), (x0 + w, y0 + h * 0.1)], fill=GOLD, width=lw, joint="curve")
    r = w * 0.24
    cx, cy = size / 2, y0 + h * 0.54
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=GOLD)
    d.text((cx, cy), "Lộc", font=fontsource("playfair-display", 700, round(r * 0.78)), fill=DEEP, anchor="mm")
    return img


out = ROOT / "app/static"
icon(192, 1.0).save(out / "icon-192.png", optimize=True)
icon(512, 1.0).save(out / "icon-512.png", optimize=True)
icon(512, 0.78).save(out / "icon-maskable-512.png", optimize=True)
icon(180, 1.0).save(out / "apple-touch-icon.png", optimize=True)
print("icons written")
