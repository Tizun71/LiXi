"""Draws app/static/og.png, the 1200x630 preview chat apps show for a link.

The look follows the app's first screen: the night sky of New Year's Eve with a gold horizon,
and a red envelope with its card rising out of it. Text uses the app's own fonts (Playfair
Display and Be Vietnam Pro from node_modules/@fontsource), with the Latin and Vietnamese
subsets merged so every diacritic draws.

Run from the repo root after pnpm install: python3 scripts/og-image.py
Needs Pillow, fontTools and brotli (python3 -m pip install pillow fonttools brotli).
"""
import io
import random
from pathlib import Path

from fontTools.merge import Merger
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 1200, 630
PAD = 72  # keep words and the envelope inside a safe zone; some apps crop the edges
NIGHT_TOP, NIGHT_LOW = (16, 6, 11), (46, 12, 23)
RED, DEEP, GOLD, PALE_GOLD, CREAM = (211, 20, 47), (143, 11, 32), (255, 214, 107), (255, 233, 168), (255, 243, 223)
ROOT = Path(__file__).resolve().parent.parent


def fontsource(family: str, weight: int, size: int) -> ImageFont.FreeTypeFont:
    """The Latin and Vietnamese subsets of one web font, merged into one face."""
    files = next(ROOT.glob(f"node_modules/.pnpm/@fontsource+{family}@*/node_modules/@fontsource/{family}/files"))
    parts = []
    for subset in ("latin", "vietnamese"):
        f = TTFont(str(files / f"{family}-{subset}-{weight}-normal.woff2"))
        f.flavor = None
        buf = io.BytesIO()
        f.save(buf)
        buf.seek(0)
        parts.append(buf)
    merged = Merger().merge(parts)
    out = io.BytesIO()
    merged.save(out)
    out.seek(0)
    return ImageFont.truetype(out, size)


img = Image.new("RGB", (W, H))
d = ImageDraw.Draw(img)

# Night sky: dark at the top, warmer toward the horizon.
for y in range(H):
    t = y / H
    d.line([(0, y), (W, y)], fill=tuple(int(NIGHT_TOP[i] * (1 - t) + NIGHT_LOW[i] * t) for i in range(3)))

# A warm glow rising from below the horizon, and a red glow behind the envelope.
glow = Image.new("RGB", (W, H), (0, 0, 0))
g = ImageDraw.Draw(glow)
g.ellipse([W * 0.15, H * 0.78, W * 0.85, H * 1.6], fill=(150, 80, 30))
g.ellipse([760, 60, 1160, 520], fill=(110, 10, 30))
glow = glow.filter(ImageFilter.GaussianBlur(90))
img = Image.blend(img, Image.composite(glow, img, glow.convert("L")), 0.85)
img = Image.eval(img, lambda v: v)  # keep as RGB
d = ImageDraw.Draw(img)

# Fixed stars, so the picture is the same on every run.
rnd = random.Random(7)
for _ in range(110):
    x, y, r = rnd.uniform(0, W), rnd.uniform(0, H * 0.7), rnd.uniform(0.6, 2.0)
    a = int(rnd.uniform(90, 230))
    d.ellipse([x - r, y - r, x + r, y + r], fill=(a, int(a * 0.95), int(a * 0.82)))

# The thin gold line of the horizon.
d.arc([-200, H - 70, W + 200, H + 900], start=180, end=360, fill=GOLD, width=3)

# The envelope, slightly turned, with the card rising out of it.
env = Image.new("RGBA", (300, 400), (0, 0, 0, 0))
e = ImageDraw.Draw(env)
e.rounded_rectangle([4, 4, 296, 396], radius=18, fill=RED, outline=GOLD, width=5)
e.rounded_rectangle([18, 18, 282, 382], radius=12, outline=(244, 194, 91), width=2)
e.text((150, 300), "Lì xì", font=fontsource("playfair-display", 700, 54), fill=GOLD, anchor="mm")
env = env.rotate(6, resample=Image.BICUBIC, expand=True)

card = Image.new("RGBA", (260, 330), (0, 0, 0, 0))
c = ImageDraw.Draw(card)
c.rounded_rectangle([2, 2, 258, 328], radius=8, fill=(255, 250, 236), outline=(232, 182, 74), width=6)
c.rectangle([20, 20, 240, 310], outline=(232, 182, 74), width=2)
c.ellipse([96, 40, 164, 108], fill=(244, 194, 91), outline=(201, 141, 22), width=3)
c.text((130, 75), "Lộc", font=fontsource("playfair-display", 700, 26), fill=DEEP, anchor="mm")
c.text((130, 170), "8,88", font=fontsource("playfair-display", 700, 70), fill=(200, 16, 46), anchor="mm")
c.text((130, 225), "tUSDC · Lộc đầu năm", font=fontsource("be-vietnam-pro", 500, 18), fill=DEEP, anchor="mm")
c.text((130, 275), "AN KHANG · THỊNH VƯỢNG", font=fontsource("be-vietnam-pro", 700, 14), fill=DEEP, anchor="mm")
card = card.rotate(-3, resample=Image.BICUBIC, expand=True)

shadow = Image.new("RGBA", img.size, (0, 0, 0, 0))
s = ImageDraw.Draw(shadow)
s.rounded_rectangle([815, 200, 1125, 600], radius=24, fill=(0, 0, 0, 150))
shadow = shadow.filter(ImageFilter.GaussianBlur(24))
img = Image.alpha_composite(img.convert("RGBA"), shadow)
img.alpha_composite(env, (800, 170))
img.alpha_composite(card, (830, PAD - 10))
d = ImageDraw.Draw(img)

# Words on the left, inside the safe zone: one title, one line of news, one line of how.
d.text((PAD, 150), "Lì xì số", font=fontsource("playfair-display", 700, 104), fill=PALE_GOLD)
d.text((PAD, 300), "Bạn nhận được lì xì!", font=fontsource("be-vietnam-pro", 700, 54), fill=CREAM)
d.text((PAD, 380), "Mở bằng vân tay hoặc Face ID,", font=fontsource("be-vietnam-pro", 400, 34), fill=(240, 220, 200))
d.text((PAD, 425), "không cần cài ví.", font=fontsource("be-vietnam-pro", 400, 34), fill=(240, 220, 200))
d.text((PAD, H - PAD - 30), "Stellar testnet · tUSDC", font=fontsource("be-vietnam-pro", 500, 26), fill=GOLD)

out = ROOT / "app/static/og.png"
img.convert("RGB").save(out, optimize=True)
print(out, out.stat().st_size, "bytes")
