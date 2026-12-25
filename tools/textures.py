# Draws the textures: python3 tools/textures.py (needs numpy and Pillow). Writes textures/*.webp, which themes.css lays over the page's color.
# Each is a tile that repeats without a seam. A pixel is a little white or a little black, so one picture suits every theme, in light and dark.
# Two pixels to each one in CSS, so background-size in themes.css is half the tile.
# They are pictures and not SVG noise, so that every browser draws them alike.
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "textures")

def noise(n, spectrum, seed):
    """Random and seamless, with mean 0 and spread 1. spectrum(fx, fy) says how much there is at each frequency, in waves per tile."""
    f = np.fft.fftfreq(n, 1 / n)
    fx, fy = np.meshgrid(f, f)
    field = np.fft.ifft2(np.fft.fft2(np.random.default_rng(seed).normal(size=(n, n))) * spectrum(fx, fy)).real
    return even(field)

def even(field):
    return (field - field.mean()) / field.std()

def cloud(power, low=1, sx=1, sy=1):
    """Rough at every size. A higher power is smoother; sx and sy stretch it."""
    return lambda fx, fy: np.where(np.hypot(fx, fy) == 0, 0, (low ** 2 + (fx * sx) ** 2 + (fy * sy) ** 2) ** (-power / 2))

def band(at, width):
    return lambda fx, fy: np.exp(-((np.hypot(fx, fy) - at) / width) ** 2)

def lit(height):
    """The light from the upper left on a rough surface."""
    return even(height - np.roll(height, (2, 2), (0, 1)))

def blackboard(n=560):
    return .9 * noise(n, band(105, 63), 1) + .45 * noise(n, cloud(1.6, 3), 2)

def paper(n=560):
    ground = lit(noise(n, cloud(1.9, 10), 3))
    rng, sheet = np.random.default_rng(4), Image.new("L", (n, n), 0)
    draw = ImageDraw.Draw(sheet)
    for _ in range(56):   # the fibers
        x, y, way, bend = rng.uniform(0, n), rng.uniform(0, n), rng.uniform(0, 2 * np.pi), rng.normal(0, .05)
        line = []
        for _ in range(int(rng.uniform(8, 26))):
            line.append((x, y)); x += 4 * np.cos(way); y += 4 * np.sin(way); way += bend
        for dx in (-n, 0, n):
            for dy in (-n, 0, n):
                draw.line([(a + dx, b + dy) for a, b in line], fill=255, width=2)
    fibers = np.asarray(sheet.filter(ImageFilter.GaussianBlur(.7))) / 255
    return .75 * ground + 2.6 * fibers

def linen(n=560):
    x = np.arange(n) * 2 * np.pi / 8   # a thread every 4 px on the screen
    thread = np.sin(x)
    across = noise(n, cloud(1, 1, 14, .4), 5) + .5
    down = noise(n, cloud(1, 1, .4, 14), 6) + .5
    return even(.55 * (thread[None, :] + thread[:, None]) + .55 * (across + down))

def wood(n=800):
    x = np.arange(n) / n
    bend = noise(n, cloud(3.2, 1, 1, 5), 9)
    rings = np.sin(2 * np.pi * 13 * x[None, :] + 3.2 * bend)
    return even(np.where(rings > 0, rings ** 3, .35 * rings)) + .5 * noise(n, cloud(1, 6, 1, 45), 10)

def stone(n=800):
    return lit(noise(n, cloud(2.05, 3, 1, 1.9), 12)) + .35 * noise(n, cloud(2.2, 2), 13)

# How strong each is: the spread of its lightness, out of 255, on the darkest and the lightest page alike.
STRENGTH = {blackboard: 2.6, paper: 3, linen: 3.2, wood: 3.6, stone: 4}

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    for draw, strength in STRENGTH.items():
        field = np.clip(even(draw()), -3.2, 3.2) * strength
        alpha = np.round(np.abs(field)).astype(np.uint8)
        tone = np.where(field > 0, 255, 0).astype(np.uint8)
        tone[alpha == 0] = 0
        Image.fromarray(np.dstack([tone, tone, tone, alpha]), "RGBA").save(os.path.join(OUT, draw.__name__ + ".webp"), lossless=True, method=6)
