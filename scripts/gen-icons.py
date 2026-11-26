import sys
from PIL import Image, ImageDraw, ImageFont
out = sys.argv[1]
S = 1024
def make(size):
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    # vertical gradient background in a rounded square
    grad = Image.new("RGBA", (S, S))
    gd = ImageDraw.Draw(grad)
    top, bot = (64, 140, 255), (20, 80, 220)
    for y in range(S):
        t = y / S
        gd.line([(0, y), (S, y)], fill=tuple(int(a + (b - a) * t) for a, b in zip(top, bot)) + (255,))
    mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=230, fill=255)
    img.paste(grad, (0, 0), mask)

    d = ImageDraw.Draw(img)
    white = (255, 255, 255, 255)
    badge = size >= 32
    cx, cy, r = (440, 440, 300) if badge else (512, 512, 360)
    w = 56 if size >= 48 else 80
    d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=white, width=w)
    d.ellipse([cx - r * 0.45, cy - r, cx + r * 0.45, cy + r], outline=white, width=w)
    d.line([(cx, cy - r), (cx, cy + r)], fill=white, width=w)
    d.line([(cx - r, cy), (cx + r, cy)], fill=white, width=w)
    if size >= 48:
        for dy in (-0.55, 0.55):
            yy = cy + r * dy
            half = (r * r - (r * dy) ** 2) ** 0.5
            d.line([(cx - half, yy), (cx + half, yy)], fill=white, width=w)

    if badge:
        bx, by, br = 735, 735, 215
        d.ellipse([bx - br - 30, by - br - 30, bx + br + 30, by + br + 30], fill=(20, 80, 220, 255))
        d.ellipse([bx - br, by - br, bx + br, by + br], fill=(255, 176, 32, 255))
        font = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial Bold.ttf", 290)
        d.text((bx, by + 8), "A", font=font, fill=white, anchor="mm")
    return img.resize((size, size), Image.LANCZOS)

for s in (16, 32, 48, 128):
    make(s).save(f"{out}/icon{s}.png")
