# Draws the blackboard texture: python3 tools/blackboard.py (needs numpy and Pillow). Writes textures/blackboard.webp, which themes.css lays over the page's color.
# It is a tile that repeats without a seam, two pixels to each one in CSS. A pixel is a little white or a little black, so one picture suits every theme, in light and dark.
# It is a picture and not SVG noise, so that every browser draws it alike.
import os
import numpy as np
from PIL import Image

N = 560          # background-size in themes.css is half of this
STRENGTH = 2.6   # the spread of its lightness, out of 255

def noise(spectrum, seed):
    """Random and seamless, with mean 0 and spread 1. spectrum(f) says how much there is at each frequency, in waves per tile."""
    f = np.fft.fftfreq(N, 1 / N)
    field = np.fft.ifft2(np.fft.fft2(np.random.default_rng(seed).normal(size=(N, N))) * spectrum(np.hypot(*np.meshgrid(f, f)))).real
    return (field - field.mean()) / field.std()

dust = noise(lambda f: np.exp(-((f - 105) / 63) ** 2), 1)
smudges = noise(lambda f: np.where(f == 0, 0, (9 + f ** 2) ** -.8), 2)
field = .9 * dust + .45 * smudges
field = np.clip(field / field.std(), -3.2, 3.2) * STRENGTH
alpha = np.round(np.abs(field)).astype(np.uint8)
tone = np.where((field > 0) & (alpha > 0), 255, 0).astype(np.uint8)
Image.fromarray(np.dstack([tone, tone, tone, alpha]), "RGBA").save(
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "textures", "blackboard.webp"), lossless=True, method=6)
