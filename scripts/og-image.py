"""Draws app/static/og.png, the 1200x630 preview chat apps show for a link.

Run from the repo root: python3 scripts/og-image.py (needs Pillow and DejaVu fonts).
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

W, H = 1200, 630
RED, DEEP, GOLD, CREAM = (200, 16, 46), (143, 11, 32), (245, 197, 66), (255, 248, 230)
FONTS = Path("/usr/share/fonts/truetype/dejavu")


def font(name: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(FONTS / name), size)


img = Image.new("RGB", (W, H), RED)
d = ImageDraw.Draw(img)

# Background: vertical gradient from red to deep red.
for y in range(H):
    t = y / H
    d.line([(0, y), (W, y)], fill=tuple(int(RED[i] * (1 - t) + DEEP[i] * t) for i in range(3)))

# Gold double frame.
d.rectangle([24, 24, W - 24, H - 24], outline=GOLD, width=6)
d.rectangle([40, 40, W - 40, H - 40], outline=GOLD, width=2)

# The envelope on the right: body, flap and seal.
ex, ey, ew, eh = 780, 110, 300, 410
d.rounded_rectangle([ex, ey, ex + ew, ey + eh], radius=18, fill=(214, 30, 60), outline=GOLD, width=5)
d.polygon([(ex, ey), (ex + ew, ey), (ex + ew / 2, ey + 170)], fill=(165, 13, 38), outline=GOLD)
cx, cy, r = ex + ew / 2, ey + 175, 58
d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=GOLD, outline=CREAM, width=4)
seal = font("DejaVuSerif-Bold.ttf", 40)
d.text((cx, cy), "Lộc", font=seal, fill=DEEP, anchor="mm")
d.text((cx, ey + eh - 70), "Lì xì", font=font("DejaVuSerif-Bold.ttf", 54), fill=GOLD, anchor="mm")

# Coins spilling out.
for x, y, s in [(745, 470, 34), (705, 520, 26), (1100, 140, 28), (1120, 470, 30), (760, 120, 22)]:
    d.ellipse([x - s, y - s, x + s, y + s], fill=GOLD, outline=CREAM, width=3)

# Words on the left.
d.text((90, 150), "Lì xì số", font=font("DejaVuSerif-Bold.ttf", 96), fill=GOLD)
d.text((90, 290), "Bạn nhận được lì xì!", font=font("DejaVuSans-Bold.ttf", 50), fill=CREAM)
d.text((90, 365), "Mở bằng vân tay hoặc Face ID.", font=font("DejaVuSans.ttf", 36), fill=CREAM)
d.text((90, 415), "Không cần cài ví, không mất phí.", font=font("DejaVuSans.ttf", 36), fill=CREAM)
d.text((90, 520), "Stellar testnet · tUSDC", font=font("DejaVuSans.ttf", 26), fill=GOLD)

out = Path("app/static/og.png")
img.save(out, optimize=True)
print(out, out.stat().st_size, "bytes")
