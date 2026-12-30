#!/usr/bin/env python3
"""
Procedural seamless PBR texture forge for the sports coupe.
Generates per-material map sets: baseColor(sRGB), normal(linear), roughness(linear),
metallic(linear), ao(linear), clearcoat(linear), clearcoatRoughness(linear), emissive(sRGB).
All patterns are tileable (periodic value-noise / periodic geometry).
Usage:
  python3 generate-textures.py --size 2048 --out ../textures
  python3 generate-textures.py --size 4096 --out ../textures-4k --materials paint,carbon,leather
"""
import argparse, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

# ---------------------------------------------------------------- helpers
def value_noise(s, period, rng):
    """Seamless bilinear value noise, period divides the tile."""
    grid = rng.random((period, period)).astype(np.float32)
    xs = np.linspace(0, period, s, endpoint=False)
    ix = np.floor(xs).astype(np.int32) % period
    ix1 = (ix + 1) % period
    fx = (xs - np.floor(xs)).astype(np.float32)
    fx = fx * fx * (3 - 2 * fx)  # smoothstep
    g00 = grid[ix[:, None], ix[None, :]]
    g01 = grid[ix[:, None], ix1[None, :]]
    g10 = grid[ix1[:, None], ix[None, :]]
    g11 = grid[ix1[:, None], ix1[None, :]]
    top = g00 * (1 - fx[None, :]) + g01 * fx[None, :]
    bot = g10 * (1 - fx[None, :]) + g11 * fx[None, :]
    return (top * (1 - fx[:, None]) + bot * fx[:, None]).astype(np.float32)

def fbm(s, periods, rng, weights=None):
    if weights is None:
        weights = [1.0 / p ** 0.45 for p in periods]
    tot = sum(weights); acc = np.zeros((s, s), np.float32)
    for p, w in zip(periods, weights):
        acc += value_noise(s, int(p), rng) * (w / tot)
    return acc

def box_blur_wrap(a, r):
    if r <= 0: return a
    k = 2 * r + 1
    for axis in (0, 1):
        pad = [(0, 0), (0, 0)]; pad[axis] = (r, r)
        p = np.pad(a, pad, mode='wrap')
        c = np.cumsum(p, axis=axis)
        zpad = [(0, 0), (0, 0)]; zpad[axis] = (1, 0)
        c = np.pad(c, zpad, mode='constant')
        hi = np.take(c, range(k, c.shape[axis]), axis=axis)
        lo = np.take(c, range(0, c.shape[axis] - k), axis=axis)
        a = (hi - lo) / k
    return a.astype(np.float32)

def height_to_normal(h, strength=1.0):
    dx = (np.roll(h, -1, axis=1) - np.roll(h, 1, axis=1)) * strength
    dy = (np.roll(h, -1, axis=0) - np.roll(h, 1, axis=0)) * strength
    n = np.stack([-dx, dy, np.ones_like(h)], axis=-1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return ((n * 0.5 + 0.5) * 255).clip(0, 255).astype(np.uint8)

def gray(a): return a.clip(0, 255).astype(np.uint8)

def tint(a, rgb):
    rgb = np.asarray(rgb, np.float32)
    return (a[..., None] * rgb[None, None, :] / 255.0).clip(0, 255).astype(np.uint8)

def save(img, path):
    Image.fromarray(img).save(path, optimize=True)

def save_set(outdir, mat, maps):
    os.makedirs(outdir, exist_ok=True)
    for k, img in maps.items():
        save(img, os.path.join(outdir, f"{mat}_{k}.png"))
    print(f"  {mat}: {', '.join(maps.keys())}")

BLACK_EMISSIVE = np.zeros((128, 128, 3), np.uint8)

def base_maps(base, rough, metal, ao, cc, ccr, height, strength, emissive=None):
    return {
        'baseColor': base, 'normal': height_to_normal(height, strength),
        'roughness': rough, 'metallic': metal, 'ao': ao,
        'clearcoat': cc, 'clearcoatRoughness': ccr,
        'emissive': BLACK_EMISSIVE if emissive is None else emissive,
    }

# ---------------------------------------------------------------- materials
def mat_paint(s, rng):
    h = box_blur_wrap(fbm(s, [32, 64, 128, 256, 512], rng), max(1, s // 2048))
    flake = (rng.random((s, s)) > 0.9975).astype(np.float32)
    flake = box_blur_wrap(flake, 1) * 3.0
    base = tint(228 + fbm(s, [16, 64], rng) * 22 + flake * 26, (224, 232, 246))
    rough = gray(76 + fbm(s, [32, 128, 256], rng) * 34)
    metal = gray(232 + fbm(s, [64], rng) * 14)
    ao = gray(238 + fbm(s, [8, 32], rng) * 15)
    cc = gray(238 + fbm(s, [32], rng) * 14)
    ccr = gray(26 + fbm(s, [64, 256], rng) * 22)
    var = (h - 0.5)
    return base_maps(base, rough, metal, ao, cc, ccr, h + var * 0.15, strength=0.35)

def mat_carbon(s, rng):
    # memory-lean weave (broadcast 1-D profiles instead of int64 meshgrids; safe at 4096)
    cell = max(8, s // 64)              # 64 tows across the tile (2x2 twill)
    idx = np.arange(s, dtype=np.int32)
    c1d = idx // cell
    horiz = ((c1d[:, None] + c1d[None, :]) % 2) == 0
    frac = ((idx % cell) / cell).astype(np.float32)
    dome1d = np.sin(np.pi * frac) ** 0.85
    dome = np.where(horiz, dome1d[:, None], dome1d[None, :]).astype(np.float32)
    del horiz
    streak = box_blur_wrap(value_noise(s, 256, rng) * 0.6 + value_noise(s, 64, rng) * 0.4,
                           max(1, s // 1024))
    height = dome * (0.82 + 0.28 * streak)
    shade = 0.16 + 0.84 * dome
    var = (0.78 + 0.42 * streak) * shade
    base = (np.stack([var * 52, var * 58, var * 70], -1)).clip(0, 255).astype(np.uint8)
    rough = gray(88 + (1 - dome) * 70 + streak * 26)
    metal = gray(185 + dome * 55)
    ao = gray(168 + dome * 82)
    cc = gray(225 + dome * 25)
    ccr = gray(34 + (1 - dome) * 40)
    return base_maps(base, rough, metal, ao, cc, ccr, height, strength=1.6)

def mat_aluminum(s, rng):
    row = rng.random(s).astype(np.float32)
    for _ in range(3):  # smooth rows -> long brushed streaks along X
        row = (np.roll(row, 1) * 0.25 + row * 0.5 + np.roll(row, -1) * 0.25)
    streak = np.repeat(row[:, None], s, axis=1)
    fine = fbm(s, [128, 512], rng)
    height = box_blur_wrap(streak * 0.85 + fine * 0.15, 1)
    base = tint(168 + streak * 62 + fine * 22, (240, 244, 248))
    rough = gray(74 + streak * 66 + fine * 20)
    metal = gray(np.full((s, s), 252, np.float32))
    ao = gray(246 + fine * 8)
    return base_maps(base, rough, metal, ao, gray(np.zeros((s, s), np.float32)),
                     gray(np.full((s, s), 90, np.float32)), height, strength=0.5)

def mat_rubber(s, rng, tread=False):
    grain = fbm(s, [64, 256, 512, 1024], rng)
    if tread:
        yy, xx = np.mgrid[0:s, 0:s]
        u, v = xx / s, yy / s
        height = np.full((s, s), 0.72, np.float32)
        for gv in (0.22, 0.5, 0.78):                       # circumferential grooves
            height[np.abs(v - gv) < 0.022] = 0.12
        phase = (u * 28 + (v - 0.5) * 2.2) % 1.0           # lateral angled sipes
        phase_m = (u * 28 - (v - 0.5) * 2.2) % 1.0
        lat = np.where(v < 0.5, phase, phase_m)
        height[lat < 0.10] = 0.30
        height = np.minimum(height, 0.25 + grain * 0.7)
        blocks = height
    else:
        blocks = box_blur_wrap(grain, 1)
        height = blocks
    base_level = (14 + blocks * 30) if tread else (16 + grain * 26)
    base = tint(base_level, (255, 255, 255))
    rough = gray(196 + grain * 48)
    metal = gray(np.zeros((s, s), np.float32))
    ao = gray(150 + blocks * 105)
    return base_maps(base, rough, metal, ao, gray(np.zeros((s, s), np.float32)),
                     gray(np.full((s, s), 200, np.float32)), height,
                     strength=2.2 if tread else 1.3), ('tread' if tread else 'rubber')

def mat_brake(s, rng):
    img = Image.new('L', (s, s), 128)
    d = ImageDraw.Draw(img); c = s / 2
    for i in range(60):                                    # machined concentric grooves
        r = c * (0.18 + 0.014 * i)
        d.ellipse([c - r, c - r, c + r, c + r], outline=int(105 + (i % 5) * 14), width=max(1, s // 1024))
    for ring, cnt in [(0.34, 18), (0.45, 24), (0.56, 30), (0.67, 36), (0.78, 42), (0.88, 48)]:
        r = c * ring; hr = s * 0.011
        for k in range(cnt):
            a = 2 * np.pi * k / cnt + ring * 7
            x, y = c + r * np.cos(a), c + r * np.sin(a)
            d.ellipse([x - hr, y - hr, x + hr, y + hr], fill=18)
            d.arc([x - hr * 1.5, y - hr * 1.5, x + hr * 1.5, y + hr * 1.5], 200, 320, fill=205, width=max(1, s // 2048))
    for k in range(10):                                    # slots
        a0 = k * 36
        for rr in (0.40, 0.62, 0.84):
            d.arc([c - c * rr, c - c * rr, c + c * rr, c + c * rr], a0 + rr * 40, a0 + rr * 40 + 16,
                  fill=70, width=max(2, s // 256))
    height = np.asarray(img.filter(ImageFilter.GaussianBlur(max(1, s // 2048))), np.float32) / 255.0
    noise = fbm(s, [64, 256], rng)
    base = tint(150 + height * 55 + noise * 26, (242, 245, 248))
    rough = gray(78 + height * 70 + noise * 36)
    metal = gray(np.full((s, s), 250, np.float32))
    ao = gray(150 + height * 105)
    return base_maps(base, rough, metal, ao, gray(np.zeros((s, s), np.float32)),
                     gray(np.full((s, s), 120, np.float32)), height, strength=1.8)

def mat_leather(s, rng):
    h = fbm(s, [32, 64, 128, 256, 512], rng, weights=[0.45, 0.75, 1.0, 0.85, 0.55])
    h = box_blur_wrap(h, max(1, s // 1024))
    pebble = 0.5 + 0.5 * np.sin(np.clip(h, 0, 1) * np.pi * 3.2) ** 2
    crease = np.exp(-((h - 0.52) ** 2) / 0.0012)           # crease network at level-set
    height = h * 0.65 + pebble * 0.35 - crease * 0.35
    tone = fbm(s, [64, 128, 256], rng)
    level = 33 + pebble * 15 + tone * 7 - crease * 9
    base = (np.stack([level * 1.06, level * 1.0, level * 0.94], -1)).clip(0, 255).astype(np.uint8)
    rough = gray(138 + tone * 42 + crease * 30)
    metal = gray(np.zeros((s, s), np.float32))
    ao = gray(196 + pebble * 52 - crease * 60)
    return base_maps(base, rough, metal, ao, gray(np.zeros((s, s), np.float32)),
                     gray(np.full((s, s), 170, np.float32)), height, strength=1.5)

def mat_grille(s, rng):
    yy, xx = np.mgrid[0:s, 0:s]
    cell = s // 64
    dx = (xx % cell) - cell / 2; dy = (yy % cell) - cell / 2
    dist = (np.abs(dx) + np.abs(dy)) / cell                 # diamond wire mesh
    wire = np.clip(1 - dist, 0, 1)
    height = wire ** 0.7
    base = tint(16 + height * 105, (210, 216, 222))
    rough = gray(120 + (1 - height) * 80)
    metal = gray(120 + height * 130)
    ao = gray(60 + height * 180)
    return base_maps(base, rough, metal, ao, gray(np.zeros((s, s), np.float32)),
                     gray(np.full((s, s), 140, np.float32)), height, strength=1.4)

def led_strip(s, rng, color, segments=9):
    img = np.zeros((s, s, 3), np.uint8)
    y0, y1 = int(s * 0.44), int(s * 0.58)
    seg_w = s // segments
    for i in range(segments):
        x0 = i * seg_w + seg_w // 7; x1 = (i + 1) * seg_w - seg_w // 7
        img[y0:y1, x0:x1] = color
    img = np.asarray(Image.fromarray(img).filter(ImageFilter.GaussianBlur(max(1, s // 1024))))
    base = (img.astype(np.float32) * 0.12).astype(np.uint8)
    return base, img

def mat_led_head(s, rng):
    base, em = led_strip(s, rng, (225, 244, 255))
    n = height_to_normal(np.full((s, s), 0.5, np.float32), 0.1)
    m = base_maps(base, gray(np.full((s, s), 60, np.float32)), gray(np.full((s, s), 40, np.float32)),
                  gray(np.full((s, s), 200, np.float32)), gray(np.full((s, s), 255, np.float32)),
                  gray(np.full((s, s), 30, np.float32)), np.full((s, s), 0.5, np.float32), 0.1, emissive=em)
    m['normal'] = n
    return m

def mat_led_tail(s, rng):
    base, em = led_strip(s, rng, (255, 26, 18), segments=7)
    m = base_maps(base, gray(np.full((s, s), 70, np.float32)), gray(np.full((s, s), 30, np.float32)),
                  gray(np.full((s, s), 200, np.float32)), gray(np.full((s, s), 255, np.float32)),
                  gray(np.full((s, s), 35, np.float32)), np.full((s, s), 0.5, np.float32), 0.1, emissive=em)
    return m

def mat_display(s, rng):
    w, h = s, s // 2
    img = Image.new('RGB', (w, h), (4, 10, 18))
    d = ImageDraw.Draw(img)
    for i in range(h):  # subtle vertical gradient
        v = int(6 + 14 * i / h); d.line([(0, i), (w, i)], fill=(4, 8 + v // 2, 14 + v))
    # road-map abstract
    for gx in range(0, w, w // 16): d.line([(gx, 0), (gx, h)], fill=(18, 34, 48))
    for gy in range(0, h, h // 8): d.line([(0, gy), (w, gy)], fill=(18, 34, 48))
    d.line([(w * 0.08, h * 0.85), (w * 0.35, h * 0.55), (w * 0.55, h * 0.62), (w * 0.82, h * 0.2)], fill=(70, 220, 255), width=max(2, s // 256))
    # gauge arcs
    for cx, r, col in [(w * 0.20, h * 0.34, (90, 220, 255)), (w * 0.80, h * 0.34, (255, 255, 255))]:
        d.arc([cx - r, h * 0.5 - r, cx + r, h * 0.5 + r], 120, 420, fill=col, width=max(2, s // 256))
        for k in range(9):
            a = np.radians(120 + k * 37.5)
            d.line([(cx + r * 0.82 * np.cos(a), h * 0.5 + r * 0.82 * np.sin(a)),
                    (cx + r * 0.98 * np.cos(a), h * 0.5 + r * 0.98 * np.sin(a))], fill=col, width=max(1, s // 512))
    for k in range(6):  # bar graph
        bh = h * (0.12 + 0.05 * ((k * 37) % 5))
        d.rectangle([w * 0.42 + k * w * 0.035, h * 0.82 - bh, w * 0.455 + k * w * 0.035, h * 0.82], fill=(90, 220, 255))
    em = np.asarray(img)
    base = (em.astype(np.float32) * 0.35).astype(np.uint8)
    m = base_maps(base, gray(np.full(em.shape[:2][::-1], 70, np.float32)), gray(np.zeros(em.shape[:2][::-1], np.float32)),
                  gray(np.full(em.shape[:2][::-1], 255, np.float32)), gray(np.full(em.shape[:2][::-1], 200, np.float32)),
                  gray(np.full(em.shape[:2][::-1], 40, np.float32)), np.full(em.shape[:2][::-1], 0.5, np.float32), 0.05, emissive=em)
    return m

BUILDERS = {
    'paint': mat_paint, 'carbon': mat_carbon, 'aluminum': mat_aluminum,
    'rubber': lambda s, r: mat_rubber(s, r, False)[0],
    'tread': lambda s, r: mat_rubber(s, r, True)[0],
    'brake': mat_brake, 'leather': mat_leather, 'grille': mat_grille,
    'ledHead': mat_led_head, 'ledTail': mat_led_tail, 'display': mat_display,
}

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--size', type=int, default=2048)
    ap.add_argument('--out', required=True)
    ap.add_argument('--materials', default='all')
    a = ap.parse_args()
    names = list(BUILDERS) if a.materials == 'all' else a.materials.split(',')
    for i, name in enumerate(names):
        rng = np.random.default_rng(20261223 + i * 7919 + a.size)
        print(f"[{a.size}] {name} ...", flush=True)
        maps = BUILDERS[name](a.size, rng)
        save_set(a.out, name, maps)

if __name__ == '__main__':
    main()
