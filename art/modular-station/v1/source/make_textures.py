"""make_textures.py - writes the two tileable texture sets to ../textures/.

Run (needs numpy, which Blender's Python includes):
    /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python make_textures.py

Each set is 1024 x 1024 and covers 2 x 2 m: basecolor (sRGB), roughness, metallic and a
tangent-space normal map (+Y up). They tile because every ingredient wraps: the noise is
filtered in a way that has no edges, the stud grid divides the tile evenly, and slopes are
measured across the border as if the image continued on the other side.
Base colours hold paint and wear only. No light, shadow or labels are baked in.
"""
import struct
import zlib
from pathlib import Path

import numpy as np

OUT = Path(__file__).resolve().parent.parent / "textures"
N, TILE_M = 1024, 2.0
PX = TILE_M / N                         # metres per pixel
rng = np.random.default_rng(1006)
ROW, COL = np.mgrid[0:N, 0:N]
X, Y = (COL + 0.5) * PX, (N - ROW - 0.5) * PX      # metres from the tile's left and bottom edges


def noise(blur_px):
    """Smooth random field in 0..1 that wraps at every edge."""
    spectrum = np.fft.fft2(rng.standard_normal((N, N)))
    fy, fx = np.meshgrid(np.fft.fftfreq(N), np.fft.fftfreq(N), indexing="ij")
    field = np.fft.ifft2(spectrum * np.exp(-2 * (np.pi * blur_px) ** 2 * (fx ** 2 + fy ** 2))).real
    return np.clip((field - field.mean()) / (field.std() * 6) + 0.5, 0, 1)


def soft(edge0, edge1, value):
    t = np.clip((value - edge0) / (edge1 - edge0), 0, 1)
    return t * t * (3 - 2 * t)


def hex_rgb(colour):
    return np.array([int(colour[i:i + 2], 16) for i in (1, 3, 5)], dtype=float) / 255


def mix(a, b, amount):
    return a + (b - a) * amount[..., None]


def normal_map(height_m, strength=1.0):
    """Slopes of a height field as a +Y tangent normal map. np.roll makes the edges wrap."""
    du = (np.roll(height_m, -1, axis=1) - np.roll(height_m, 1, axis=1)) / (2 * PX)
    dv = (np.roll(height_m, 1, axis=0) - np.roll(height_m, -1, axis=0)) / (2 * PX)     # image rows run downward
    n = np.dstack([-du * strength, -dv * strength, np.ones_like(du)])
    return n / np.linalg.norm(n, axis=2, keepdims=True) * 0.5 + 0.5


def write_png(path, image):
    """8-bit PNG from a 0..1 array shaped (N, N) for grey or (N, N, 3) for colour."""
    data = np.round(np.clip(image, 0, 1) * 255).astype(np.uint8)
    data = data[..., None] if data.ndim == 2 else data
    height, width, channels = data.shape
    rows = np.hstack([np.zeros((height, 1), np.uint8), data.reshape(height, width * channels)]).tobytes()

    def chunk(tag, body):
        return struct.pack(">I", len(body)) + tag + body + struct.pack(">I", zlib.crc32(tag + body))

    header = struct.pack(">IIBBBBB", width, height, 8, 0 if channels == 1 else 2, 0, 0, 0)
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(rows, 9)) + chunk(b"IEND", b""))


def save(name, basecolor, roughness, metallic, height_m, strength):
    for channel, image in (("basecolor", basecolor), ("roughness", roughness), ("metallic", metallic),
                           ("normal", normal_map(height_m, strength))):
        write_png(OUT / f"{name}_{channel}.png", image)
        print(f"WROTE  textures/{name}_{channel}.png")


def green_enamel():
    """Jade enamel over metal: soft mottling, a few scuffs, a gentle orange-peel surface."""
    broad, mid, fine = noise(90), noise(18), noise(2.5)
    scuffs = soft(0.55, 0.85, noise(7))                  # faint and evenly spread, so no patch repeats as a stain
    colour = mix(hex_rgb("#32684D"), hex_rgb("#579765"), 0.05 + 0.22 * broad + 0.10 * (mid - 0.5))
    colour = colour * (1 + 0.05 * (fine - 0.5))[..., None]
    colour = mix(colour, hex_rgb("#6FA581"), 0.10 * scuffs)
    roughness = 0.32 + 0.14 * (mid - 0.5) + 0.12 * scuffs
    height = 0.006 * (broad - 0.5) + 0.0005 * (fine - 0.5) - 0.0002 * scuffs
    save("green_enamel", colour, roughness, np.zeros((N, N)), height, 1.0)


def floor_panels():
    """Four 1 m deck plates per tile: seams, corner bolts and rows of round anti-slip studs worn to bare metal."""
    broad, mid, fine = noise(70), noise(14), noise(2.5)
    edge_x, edge_y = np.minimum(X % 1.0, 1 - X % 1.0), np.minimum(Y % 1.0, 1 - Y % 1.0)    # metres to the plate's edges
    seam = 1 - soft(0.003, 0.009, np.minimum(edge_x, edge_y))

    pitch = 0.125                                         # 16 studs across the tile, so the grid wraps evenly
    centre_x, centre_y = (X // pitch + 0.5) * pitch % 1.0, (Y // pitch + 0.5) * pitch % 1.0
    clear_of_seams = (np.minimum(centre_x, 1 - centre_x) > 0.15) & (np.minimum(centre_y, 1 - centre_y) > 0.15)
    dx, dy = X % pitch - pitch / 2, Y % pitch - pitch / 2
    studs = np.clip(1 - (dx ** 2 + dy ** 2) / 0.020 ** 2, 0, 1) ** 0.5 * clear_of_seams
    bolts = np.clip(1 - ((edge_x - 0.07) ** 2 + (edge_y - 0.07) ** 2) / 0.014 ** 2, 0, 1) ** 0.5   # one per plate corner
    worn = soft(0.35, 0.8, studs) * (0.55 + 0.45 * mid)

    colour = mix(hex_rgb("#3F6154"), hex_rgb("#55786A"), 0.25 + 0.5 * broad + 0.2 * (mid - 0.5))
    colour = colour * (1 + 0.06 * (fine - 0.5))[..., None]
    colour = mix(colour, hex_rgb("#A9B8B0"), 0.85 * worn)            # studs rubbed down to bright metal
    colour = mix(colour, hex_rgb("#33464A"), soft(0.2, 0.7, bolts))
    colour = mix(colour, hex_rgb("#1E2B2B"), seam)
    roughness = 0.55 + 0.16 * (mid - 0.5) - 0.22 * worn + 0.25 * seam
    metallic = np.clip(worn + soft(0.2, 0.7, bolts), 0, 1)
    height = 0.0025 * studs + 0.0020 * bolts - 0.0030 * seam + 0.003 * (broad - 0.5) + 0.0004 * (fine - 0.5)
    save("floor_panels", colour, roughness, metallic, height, 1.0)


OUT.mkdir(exist_ok=True)
green_enamel()
floor_panels()
