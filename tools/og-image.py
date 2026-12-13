"""Regenerate assets/og.png (1200x630 social card) and assets/apple-touch-icon.png.

Not part of the site and not needed to run it: the PNGs are committed.
Requires Pillow; uses Consolas and Nirmala UI from a Windows font folder by default.

    python tools/og-image.py [--fonts C:/Windows/Fonts]
"""

import argparse
import random
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

BG = (1, 4, 2)
FG = (51, 255, 153)
BRIGHT = (217, 255, 232)
PINK = (255, 0, 90)
CYAN = (0, 220, 255)
GLYPHS = list("अआइईउऊएऐओऔकखगघचछजझटठडढतथदधनपफबभमयरलवशसह०१२३४५६७८९01")


def rain(size, font, cell, seed=7):
    rnd = random.Random(seed)
    layer = Image.new("RGB", size, (0, 0, 0))
    d = ImageDraw.Draw(layer)
    w, h = size
    for x in range(0, w, cell):
        head = rnd.randint(-4, h // cell + 8)
        length = rnd.randint(6, 22)
        for k in range(length):
            row = head - k
            if row < 0 or row * cell > h:
                continue
            fade = (1 - k / length) ** 1.6
            col = BRIGHT if k == 0 else tuple(int(c * fade * 0.55) for c in FG)
            d.text((x + cell / 2, row * cell), rnd.choice(GLYPHS), font=font, fill=col, anchor="mt")
    return layer


def scanlines(img, pitch=3, strength=0.22):
    over = Image.new("L", img.size, 255)
    d = ImageDraw.Draw(over)
    for y in range(0, img.size[1], pitch):
        d.line([(0, y + pitch - 1), (img.size[0], y + pitch - 1)], fill=int(255 * (1 - strength)))
    return Image.composite(img, Image.new("RGB", img.size, (0, 0, 0)), over)


def vignette(img, amount=0.75):
    w, h = img.size
    mask = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(mask)
    d.ellipse([-w * 0.25, -h * 0.35, w * 1.25, h * 1.35], fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(120))
    dark = Image.new("RGB", (w, h), (0, 0, 0))
    return Image.composite(img, Image.blend(img, dark, amount), mask)


def glow_text(base, xy, text, font, color, glow=14, split=4):
    layer = Image.new("RGB", base.size, (0, 0, 0))
    d = ImageDraw.Draw(layer)
    # chromatic split
    d.text((xy[0] - split, xy[1]), text, font=font, fill=tuple(int(c * 0.7) for c in PINK))
    d.text((xy[0] + split, xy[1]), text, font=font, fill=tuple(int(c * 0.7) for c in CYAN))
    d.text(xy, text, font=font, fill=color)
    blurred = layer.filter(ImageFilter.GaussianBlur(glow))
    return ImageChops.add(ImageChops.add(base, blurred), layer)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--fonts", default="C:/Windows/Fonts")
    args = ap.parse_args()
    fonts = Path(args.fonts)
    root = Path(__file__).resolve().parent.parent
    mono_bold = ImageFont.truetype(str(fonts / "consolab.ttf"), 124)
    mono = ImageFont.truetype(str(fonts / "consola.ttf"), 36)
    mono_small = ImageFont.truetype(str(fonts / "consola.ttf"), 24)
    deva = ImageFont.truetype(str(fonts / "Nirmala.ttc"), 22)

    W, H = 1200, 630
    img = Image.new("RGB", (W, H), BG)
    r = rain((W, H), deva, 26)
    img = Image.blend(img, r, 0.9)
    img = ImageChops.add(img, r.filter(ImageFilter.GaussianBlur(6)))
    # scrim behind the type
    scrim = Image.new("L", (W, H), 0)
    ImageDraw.Draw(scrim).rectangle([40, 150, 900, 520], fill=220)
    scrim = scrim.filter(ImageFilter.GaussianBlur(70))
    img = Image.composite(Image.new("RGB", (W, H), BG), img, scrim)

    img = glow_text(img, (70, 175), "VIDHU", mono_bold, BRIGHT)
    img = glow_text(img, (70, 290), "SINHA", mono_bold, BRIGHT)
    img = glow_text(img, (74, 430), "> Lead AI Engineer @ Altiusoft", mono, FG, glow=8, split=0)
    d = ImageDraw.Draw(img)
    d.text((74, 560), "vidhu3110.github.io", font=mono_small, fill=tuple(int(c * 0.6) for c in FG))
    img = scanlines(img)
    img = vignette(img, 0.6)
    img.save(root / "assets" / "og.png", optimize=True)

    # apple touch icon: a green >_ on phosphor black
    S = 180
    icon = Image.new("RGB", (S, S), BG)
    layer = Image.new("RGB", (S, S), (0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.line([(44, 52), (86, 90), (44, 128)], fill=FG, width=14, joint="curve")
    d.rounded_rectangle([96, 116, 144, 132], radius=4, fill=FG)
    icon = ImageChops.add(icon, layer.filter(ImageFilter.GaussianBlur(8)))
    icon = ImageChops.add(icon, layer)
    icon.save(root / "assets" / "apple-touch-icon.png", optimize=True)
    print("wrote assets/og.png and assets/apple-touch-icon.png")


if __name__ == "__main__":
    main()
