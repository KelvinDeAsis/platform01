"""Bake the station's surface art into assets/textures and assets/ui.

Every surface starts as a height field, so bevels, grout, cracks and missing
tiles are lit and shadowed consistently. All of it is baked here; the game only
copies finished pixels. Output is deterministic.

    python tools/bake-station-art.py            # everything
    python tools/bake-station-art.py floor door # selected pieces

Needs Python 3 with NumPy, SciPy and Pillow.
"""
from pathlib import Path
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter

ROOT = Path(__file__).resolve().parents[1]
TEXTURES, UI = ROOT / 'assets/textures', ROOT / 'assets/ui'
CEILING = 2.65  # world units covered by the height of a wall texture
SS = 2          # supersampling


def smooth(edge0, edge1, x):
    t = np.clip((x - edge0) / (edge1 - edge0), 0, 1)
    return t * t * (3 - 2 * t)


def noise(rng, shape, *sigmas, mode='wrap'):
    """Seamless noise in -1..1, one octave per sigma, finest octave weakest."""
    total = np.zeros(shape)
    for i, sigma in enumerate(sigmas):
        layer = gaussian_filter(rng.standard_normal(shape), sigma, mode=mode)
        total += layer / layer.std() * .6 ** (len(sigmas) - 1 - i)
    return np.clip(total / (np.abs(total).std() * 3.2), -1, 1)


def relief(height, scale, light=(-.3, -.72, .8), mode='wrap'):
    """Diffuse shading (1 = flat) and a tight highlight for a height field."""
    if mode == 'wrap':
        gy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) / 2
        gx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / 2
    else:
        gy, gx = np.gradient(height)
    nx, ny, nz = -gx * scale, -gy * scale, np.ones_like(height)
    length = np.sqrt(nx * nx + ny * ny + 1)
    light = np.array(light) / np.linalg.norm(light)
    diffuse = np.clip((nx * light[0] + ny * light[1] + nz * light[2]) / length, 0, None) / light[2]
    half = light + (0, 0, 1)
    half /= np.linalg.norm(half)
    gloss = np.clip((nx * half[0] + ny * half[1] + nz * half[2]) / length, 0, 1) ** 60
    return diffuse, gloss - half[2] ** 60


def occlusion(height, radius, strength, mode='wrap'):
    return np.clip(1 - strength * np.clip(gaussian_filter(height, radius, mode=mode) - height, 0, None), .25, 1)


def cracks(rng, shape, count, length, width=1.6, wrap=True):
    h, w = shape
    image = Image.new('L', (w, h))
    draw = ImageDraw.Draw(image)

    def walk(x, y, angle, steps, thick):
        for _ in range(steps):
            angle += rng.normal(0, .42)
            nx, ny = x + np.cos(angle) * length, y + np.sin(angle) * length
            for ox in ((-w, 0, w) if wrap else (0,)):
                draw.line((x + ox, y, nx + ox, ny), fill=255, width=max(1, round(thick)))
            if rng.random() < .16 and thick > 1:
                walk(nx, ny, angle + rng.choice((-1, 1)) * rng.uniform(.6, 1.2), steps // 3, thick * .6)
            x, y, thick = nx, ny, max(1, thick * .97)
    for _ in range(count):
        walk(rng.uniform(0, w), rng.uniform(0, h), rng.uniform(0, 6.28), int(rng.integers(7, 15)), width * SS / 1.5)
    return gaussian_filter(np.asarray(image, float) / 255, .55)


def colour(rgb):
    return np.array(rgb, float)[None, None]


def mix(a, b, t):
    return a + (b - a) * t[..., None]


def save(name, rgb, quality=88, folder=TEXTURES, alpha=None):
    h, w = rgb.shape[:2]
    channels = [rgb] if alpha is None else [rgb, alpha[..., None] * 255]
    data = np.clip(np.concatenate(channels, 2), 0, 255).astype('uint8')
    image = Image.fromarray(data, 'RGB' if alpha is None else 'RGBA')
    image = image.resize((w // SS, h // SS), Image.LANCZOS)
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / f'{name}.webp'
    image.save(path, 'WEBP', quality=quality, method=6)
    print(f'{path.relative_to(ROOT)}  {image.width}x{image.height}  {path.stat().st_size / 1024:.0f} KB')


# --- walls: one world unit wide, floor to ceiling, seamless sideways ---------

CREAM, JADE, OCHRE, SKIRT = (168, 163, 142), (55, 82, 73), (158, 124, 66), (50, 55, 48)
MORTAR, SCREED = (106, 106, 92), (112, 108, 93)


def wall(name, seed, broken=(), crack=0, streak=.35, rust=0, tone=1.0):
    rng = np.random.default_rng(seed)
    H, W = 512 * SS, 256 * SS
    y, x = (np.mgrid[0:H, 0:W] + .5)
    px, py = x / W, y / H * CEILING
    # Row edges: eight cream courses, a slim ochre liner, six green, a skirting.
    edges = np.concatenate([np.linspace(0, 1.285, 9), np.linspace(1.365, 2.33, 7), [CEILING]])
    row = np.clip(np.searchsorted(edges, py, 'right') - 1, 0, len(edges) - 2)
    wide = np.where((row == 8) | (row == 15), .5, .25)
    shifted = px + np.where(row % 2 == 1, wide / 2, 0)
    col = np.floor(shifted / wide).astype(int) % np.round(1 / wide).astype(int)
    dx = np.minimum(shifted % wide, wide - shifted % wide)
    dy = np.minimum(py - edges[row], edges[row + 1] - py)
    edge = np.minimum(dx, dy)

    table = rng.random((16, 4, 5))
    t = table[row, col]
    gap = np.zeros((16, 4), bool)
    for r, c in broken:
        gap[r, c] = True
    gone = gap[row, col]
    fine, broad = noise(rng, (H, W), 1.2, 3, 8), noise(rng, (H, W), 22, 60)
    ragged = edge + fine * .004
    face = smooth(.0045, .013, ragged)
    cx, cy = (shifted % wide) / wide - .5, (py - edges[row]) / (edges[row + 1] - edges[row]) - .5
    height = face * (1 + (t[..., 0] - .5) * .16 + cx * (t[..., 1] - .5) * .5 + cy * (t[..., 2] - .5) * .5)
    height = np.where(gone, .10 + fine * .10 + .05 * np.sin(py * 210 + broad * 3), height)
    lines = cracks(rng, (H, W), crack, 15 * SS) if crack else np.zeros((H, W))
    height = height - lines * .35 + fine * .012

    base = np.empty((H, W, 3))
    base[:] = CREAM
    base[(row > 8) & (row < 15)] = JADE
    base[row == 8] = OCHRE
    base[row == 15] = SKIRT
    base *= (1 + (t[..., 3] - .5) * .17)[..., None]
    base += (t[..., 4] - .5)[..., None] * colour((9, 2, -10)) * np.where(row < 8, 1, .3)[..., None]
    base = mix(colour(MORTAR) * (1 + fine[..., None] * .14), base, smooth(.002, .008, ragged))
    base = np.where(gone[..., None], colour(SCREED) * (1 + fine[..., None] * .2 + broad[..., None] * .1), base)

    diffuse, gloss = relief(height, 5.2)
    lit = np.clip(.42 + .58 * diffuse, .3, 1.5) * occlusion(height, 5 * SS, .46)
    rgb = base * lit[..., None] + np.clip(gloss, 0, 1)[..., None] * np.where(gone, 0, 74)[..., None] * colour((1, 1, .92))
    rgb *= (1 - lines * .55)[..., None]

    # Water runs down from the ceiling line; dirt rises from the floor.
    runs = gaussian_filter(rng.standard_normal((H, W)), (75 * SS, 1.7 * SS), mode='wrap')
    runs = np.clip(runs / runs.std() - .7, 0, 2) / 2 * smooth(0, .9, py + broad * .4)
    rgb = mix(rgb, rgb * colour((.55, .53, .42)), np.clip(runs * streak * 1.5, 0, .85))
    if rust:
        source = np.exp(-(((px - .42) / .035) ** 2)) + .75 * np.exp(-(((px - .61) / .02) ** 2))
        trail = source * smooth(.28, .5, py) * (1 - smooth(1.7, 2.45, py)) * (.75 + fine * .35)
        rgb = mix(rgb, colour((104, 62, 30)) * lit[..., None], np.clip(trail * rust, 0, .8))
    grime = smooth(1.55, 2.62, py + broad * .22) * .34 + (1 - smooth(0, .34, py + broad * .06)) * .30
    rgb = mix(rgb, rgb * colour((.44, .46, .38)), np.clip(grime + np.clip(broad, 0, 1) * .16, 0, .8))
    # Contact darkening where the wall meets the floor and the ceiling.
    contact = (.62 + .38 * smooth(0, .16, CEILING - py)) * (.72 + .28 * smooth(0, .15, py))
    save(name, rgb * contact[..., None] * tone)


def tunnel():
    rng = np.random.default_rng(44)
    H, W = 512 * SS, 256 * SS
    y, x = (np.mgrid[0:H, 0:W] + .5)
    px, py = x / W, y / H * CEILING
    fine, broad = noise(rng, (H, W), 1, 2.5, 6), noise(rng, (H, W), 16, 50)
    joint = np.minimum(np.minimum(px, 1 - px), np.abs((py % .883) - .44) * -1 + .44)
    height = smooth(.004, .02, joint + fine * .003) + fine * .05
    for hx, hy in ((.2, .25), (.8, .25), (.2, 1.13), (.8, 1.13), (.2, 2.0), (.8, 2.0)):
        height -= .6 * (1 - smooth(.013, .02, np.hypot(px - hx, py - hy)))
    lines = cracks(rng, (H, W), 3, 15 * SS)
    diffuse, _ = relief(height - lines * .3, 4.5)
    rgb = colour((60, 65, 56)) * (1 + broad[..., None] * .18 + fine[..., None] * .10)
    rgb = rgb * (np.clip(.4 + .6 * diffuse, .3, 1.5) * occlusion(height, 5 * SS, .6) * (1 - lines * .5))[..., None]
    runs = gaussian_filter(rng.standard_normal((H, W)), (80 * SS, 2 * SS), mode='wrap')
    rgb = mix(rgb, colour((92, 94, 80)), np.clip(runs / runs.std() - 1.1, 0, 1.4) * .22)
    contact = .55 + .45 * smooth(0, .3, CEILING - py)
    save('wall-tunnel', rgb * contact[..., None])


# --- horizontal surfaces -----------------------------------------------------

def floor():
    """Two by two world units of half-unit terrazzo tiles, seamless both ways."""
    rng = np.random.default_rng(12)
    N = 512 * SS
    y, x = (np.mgrid[0:N, 0:N] + .5) / N * 2
    col, row = (x * 2).astype(int), (y * 2).astype(int)
    lx, ly = x % .5, y % .5
    edge = np.minimum(np.minimum(lx, .5 - lx), np.minimum(ly, .5 - ly))
    fine, mid, broad = noise(rng, (N, N), 1, 2), noise(rng, (N, N), 4, 9), noise(rng, (N, N), 34, 90)
    t = rng.random((4, 4, 4))[row, col]
    face = smooth(.0035, .010, edge + fine * .0022)
    lines = cracks(rng, (N, N), 5, 17 * SS, 1.5)
    corner = np.hypot(np.minimum(lx, .5 - lx), np.minimum(ly, .5 - ly))
    chip = (1 - smooth(.022, .036, corner + mid * .012)) * (t[..., 3] > .62)
    height = face * (1 + (lx - .25) * (t[..., 0] - .5) * .9 + (ly - .25) * (t[..., 1] - .5) * .9) - chip * .5 - lines * .3 + fine * .012
    shade = np.where((row + col) % 2 == 0, 1.03, .93) * (1 + (t[..., 2] - .5) * .13)
    rgb = colour((112, 116, 101)) * shade[..., None]
    # Terrazzo chips: sparse light and dark aggregate.
    grain = gaussian_filter(rng.standard_normal((N, N)), 1.1 * SS / 2, mode='wrap')
    grain /= grain.std()
    rgb = mix(rgb, colour((150, 149, 131)), np.clip(grain - 1.35, 0, 1) * .55)
    rgb = mix(rgb, colour((58, 66, 57)), np.clip(-grain - 1.35, 0, 1) * .55)
    rgb = mix(colour((44, 49, 42)) * (1 + fine[..., None] * .15), rgb, smooth(.002, .007, edge + fine * .002))
    rgb = mix(rgb, colour((66, 66, 55)), chip * .8)
    diffuse, _ = relief(height, 4.4, light=(-.45, -.55, .9))
    lit = np.clip(.45 + .55 * diffuse, .35, 1.4) * occlusion(height, 4 * SS, .5) * (1 - lines * .5)
    dirt = np.clip(broad * .55 + mid * .2 + (1 - smooth(.0, .05, edge)) * .35, 0, 1)
    rgb = mix(rgb * lit[..., None], rgb * colour((.50, .50, .40)), dirt * .62)
    save('floor', rgb)


def ceiling():
    """Two by two world units: four pressed panels. The game picks a panel for
    each cell, so the stained one (top right) stays occasional."""
    rng = np.random.default_rng(23)
    N = 512 * SS
    y, x = (np.mgrid[0:N, 0:N] + .5) / N * 2
    col, row = x.astype(int), y.astype(int)
    lx, ly = x % 1, y % 1
    edge = np.minimum(np.minimum(lx, 1 - lx), np.minimum(ly, 1 - ly))
    fine, mid, broad = noise(rng, (N, N), 1, 2), noise(rng, (N, N), 5, 12), noise(rng, (N, N), 40, 90)
    hole = np.hypot((lx * 20) % 1 - .5, (ly * 20) % 1 - .5) / 20
    holes = (1 - smooth(.006, .011, hole)) * smooth(.085, .1, edge)
    height = smooth(.008, .02, edge) + smooth(.05, .062, edge) * .25 - holes * .24 + fine * .015
    tint = rng.random((2, 2))[row, col]
    rgb = colour((72, 80, 68)) * (1 + (tint - .5) * .14 + fine * .05)[..., None]
    diffuse, _ = relief(height, 3.4, light=(.3, .5, .9))
    lit = np.clip(.45 + .55 * diffuse, .35, 1.4) * occlusion(height, 5 * SS, .55) * (1 - holes * .22)
    rgb = rgb * lit[..., None] * (.42 + .58 * smooth(.003, .013, edge))[..., None]
    rgb = mix(rgb, rgb * colour((.62, .60, .48)), np.clip(broad + .1, 0, 1) * .3)
    ring = np.hypot(x - 1.46, y - .52) + mid * .055
    stain = (1 - smooth(.26, .30, ring)) * .35 + np.exp(-((ring - .285) / .017) ** 2) * .6
    rgb = mix(rgb, rgb * colour((.84, .70, .50)), np.clip(stain, 0, 1) * .8)
    save('ceiling', rgb)


def lamp():
    """One ceiling cell with a recessed twin-tube fitting. The tube window is
    u .43-.55, v .12-.88; the game lights only those pixels."""
    rng = np.random.default_rng(31)
    N = 256 * SS
    v, u = (np.mgrid[0:N, 0:N] + .5) / N
    base = np.asarray(Image.open(TEXTURES / 'ceiling.webp').convert('RGB').crop((0, 256, 256, 512)).resize((N, N), Image.BICUBIC), float)
    fine = noise(rng, (N, N), 1, 2)
    out = np.maximum(np.abs(u - .49) - .098, np.abs(v - .5) - .418)
    rim = np.maximum(np.abs(u - .49) - .06, np.abs(v - .5) - .38)
    housing = colour((104, 110, 95)) * (1 + fine[..., None] * .06)
    slope = np.where(u < .49, 1.16, .74) * np.where(np.abs(v - .5) > .395, .8, 1)
    rgb = mix(housing * slope[..., None], base * (.55 + .45 * smooth(0, .035, out))[..., None], smooth(-.004, .004, out))
    tube = np.exp(-(((u - .462) / .0135) ** 2)) + np.exp(-(((u - .518) / .0135) ** 2))
    ends = smooth(.12, .155, v) * (1 - smooth(.845, .88, v))
    glow = colour((150, 160, 128)) + colour((104, 94, 92)) * np.clip(tube * ends, 0, 1)[..., None]
    glow *= (.93 + .07 * np.abs(np.sin(v * np.pi * 9)) ** .3)[..., None]
    save('ceiling-lamp', mix(glow, rgb, smooth(-.004, .003, rim)), 90)


def track():
    """World x 1-6 by one unit along the line: ballast, three sleepers, two
    rails, then the platform coping and its tactile warning strip."""
    rng = np.random.default_rng(57)
    H, W = 128 * SS, 640 * SS
    y, x = (np.mgrid[0:H, 0:W] + .5)
    wx, wy = x / W * 5 + 1, y / H
    fine, mid, broad = noise(rng, (H, W), 1, 2), noise(rng, (H, W), 3, 5), noise(rng, (H, W), 18, 40)
    # Ballast: cellular stones from jittered points, wrapped along the line.
    gx, gy = 80, 16
    pts = (np.stack(np.meshgrid(np.arange(gx), np.arange(gy)), -1) + rng.uniform(.12, .88, (gy, gx, 2))).reshape(-1, 2)
    level = rng.uniform(.62, 1.25, len(pts))
    from scipy.spatial import cKDTree
    wrapped = np.concatenate([pts + (0, k * gy) for k in (-1, 0, 1)])
    dist, index = cKDTree(wrapped).query(np.stack([x / W * gx, y / H * gy], -1), k=2)
    stone = np.clip((dist[..., 1] - dist[..., 0]) * 2.2, 0, 1)
    height = smooth(0, .8, stone) * .8 + fine * .05
    rgb = colour((62, 64, 54)) * (level[index[..., 0] % len(pts)] * (.45 + .55 * stone))[..., None]
    beam = np.abs((wy * 3) % 1 - .5) / 3
    sleeper = (1 - smooth(.052, .058, beam + fine * .002)) * (wx > 1.75) * (wx < 5.1)
    wood = colour((78, 66, 49)) * (1 + mid[..., None] * .16 + np.sin(wy * 240 + broad * 7)[..., None] * .07)
    rgb = mix(rgb, wood, sleeper)
    height = np.where(sleeper > .5, 1.15 + mid * .06, height)
    for rail in (2.45, 4.45):
        d = np.abs(wx - rail)
        rgb = mix(rgb, colour((70, 50, 35)) * (1 + mid[..., None] * .2), 1 - smooth(.085, .092, d))
        rgb = mix(rgb, colour((158, 166, 152)) * (1 + broad[..., None] * .08), 1 - smooth(.036, .046, d))
        height = np.where(d < .09, 1.6 + .5 * (1 - smooth(.036, .05, d)), height)
    coping = smooth(5.196, 5.204, wx)
    stoneface = colour((104, 107, 94)) * (1 + mid[..., None] * .06 + fine[..., None] * .07)
    rgb = mix(rgb, stoneface, coping)
    height = np.where(coping > .5, 2 - (1 - smooth(5.2, 5.225, wx)) * .5, height)
    strip = smooth(5.446, 5.452, wx) * (1 - smooth(5.798, 5.804, wx))
    dome = np.hypot(((wx - 5.45) / .35 * 6) % 1 - .5, (wy * 17) % 1 - .5)
    wear = np.clip(broad * .5 + mid * .4, 0, 1)
    rgb = mix(rgb, mix(np.broadcast_to(colour((188, 152, 62)), rgb.shape), colour((112, 104, 78)), wear), strip)
    height = height + strip * (1 - smooth(.2, .36, dome)) * .55
    diffuse, _ = relief(height, 1.7, light=(-.5, -.35, .85))
    lit = np.clip(.4 + .6 * diffuse, .3, 1.55) * occlusion(height, 3 * SS, .42)
    save('track', rgb * lit[..., None])


# --- locker ------------------------------------------------------------------

def steel(rng, shape, base, wear=.5, mode='nearest'):
    fine, mid, broad = noise(rng, shape, 1, 2, mode=mode), noise(rng, shape, 5, 12, mode=mode), noise(rng, shape, 40, 100, mode=mode)
    rgb = colour(base) * (1 + broad * .10 + mid * .04 + fine * .035)[..., None]
    chips = np.clip(mid * 1.2 + fine * .7 - 1.15 + wear * .22, 0, 1) * 1.6
    return rgb, np.clip(chips, 0, 1), fine, broad


def door():
    """The outside of a locker door: louvres, number plate and latch."""
    rng = np.random.default_rng(71)
    H, W = 768 * SS, 256 * SS
    y, x = (np.mgrid[0:H, 0:W] + .5) / SS
    rgb, chips, fine, broad = steel(rng, (H, W), (92, 118, 102))
    edge = np.minimum(np.minimum(x, 256 - x), np.minimum(y, 768 - y))
    height = smooth(2, 7, edge) * 1.4 + smooth(13, 18, edge) * -.35
    inset = np.maximum(np.abs(x - 128) - 100, np.abs(y - 560) - 178)
    height += (1 - smooth(-5, 0, inset)) * -.5
    slots = np.zeros((H, W))
    for band in range(6):
        top = 138 + band * 23
        inside = (np.abs(x - 128) < 88) & (y > top) & (y < top + 17)
        local = (y - top) / 17
        height = np.where(inside, height + (local - .62) * 2.1, height)
        slots = np.maximum(slots, np.where(inside, 1 - smooth(.0, .42, local), 0))
    plate = np.maximum(np.abs(x - 128) - 43, np.abs(y - 77) - 28)
    on_plate = 1 - smooth(-1, .5, plate)
    height += on_plate * 1.0
    latch = np.maximum(np.abs(x - 199) - 12, np.abs(y - 434) - 74)
    grip = np.maximum(np.abs(x - 199) - 4.5, np.abs(y - 434) - 60)
    height += (1 - smooth(-1.5, .5, latch)) * -1.6 + (1 - smooth(-3, .5, grip)) * 3
    rgb = mix(rgb, colour((52, 66, 56)), 1 - smooth(-1.5, .5, latch))
    rgb = mix(rgb, colour((168, 166, 142)), 1 - smooth(-2, .5, grip))
    rgb = mix(rgb, colour((198, 188, 150)) * (1 + broad[..., None] * .06), on_plate)
    for sx in (92, 164):
        screw = np.hypot(x - sx, y - 77)
        rgb = mix(rgb, colour((92, 88, 70)), 1 - smooth(2, 3, screw))
    rust = np.clip(chips * (1 - on_plate) * (1 + (1 - smooth(0, 60, 768 - y)) * 1.5) + (1 - smooth(0, 5, edge + fine * 5)) * .55, 0, 1)
    rgb = mix(rgb, colour((98, 66, 42)) * (1 + fine[..., None] * .25), rust * .75)
    scratch = cracks(rng, (H, W), 4, 26, .9, wrap=False)
    rgb = mix(rgb, colour((158, 166, 148)), scratch * .45 * (1 - on_plate))
    diffuse, gloss = relief(height, 1.25, mode='nearest')
    lit = np.clip(.42 + .58 * diffuse, .25, 1.6) * occlusion(height, 5 * SS, .16, 'nearest')
    rgb = rgb * lit[..., None] + np.clip(gloss, 0, 1)[..., None] * 60
    rgb *= (1 - slots * .86)[..., None]
    rgb *= (1.06 - .30 * smooth(300, 768, y))[..., None]
    save('locker-door', rgb)


def door_view():
    """The view out through the door from inside: black steel close to the
    eye, softly out of focus, with open gaps between angled slats."""
    rng = np.random.default_rng(83)
    W, H = 1280 * SS, 720 * SS
    y, x = (np.mgrid[0:H, 0:W] + .5) / SS
    fine, broad = noise(rng, (H, W), 1.5, 3, mode='nearest'), noise(rng, (H, W), 60, 140, mode='nearest')
    left, right, top, bottom = 118, 1162, 62, 610
    pitch = (bottom - top) / 6
    local = ((y - top) % pitch) / pitch      # 0 at the top of each slat
    solid = .30                              # share of each step that is steel
    within = (y > top) & (y < bottom)
    edge_x = np.minimum(x - left, right - x)
    gap_y = np.minimum(local - solid, 1 - local) * pitch
    gap = np.where(within, np.minimum(gap_y, edge_x), -40)
    corner = 9
    gap = np.where((gap_y < corner) & (edge_x < corner) & within, corner - np.hypot(corner - gap_y, corner - edge_x), gap)
    alpha = 1 - smooth(-2.6, 3.4, gap)
    # A slat leans outward: its upper face is lost in the dark and its lower
    # lip catches the light leaking in from the station.
    slat = np.clip(local / solid, 0, 1)
    lip = np.exp(-((slat - .90) / .10) ** 2) * within * smooth(-14, 10, edge_x)
    bend = np.exp(-((slat - .30) / .16) ** 2) * within * smooth(-14, 10, edge_x) * .22
    centre = np.exp(-(((x - 640) / 460) ** 2))
    side = np.exp(-(np.clip(-edge_x, 0, None) / 9) ** 1.2) * within * (local > solid) * .55
    value = 5 + (lip * 104 + bend * 74 + side * 60) * (.35 + .65 * centre) * (1 + fine * .16 + broad * .25)
    rgb = colour((.80, 1.0, .88)) * value[..., None]
    rust = np.clip(fine * .8 + broad - .75, 0, 1) * lip
    rgb = mix(rgb, colour((54, 36, 22)), rust * .8)
    for sx, sy in ((74, 78), (74, 590), (1206, 78), (1206, 590)):
        d = np.hypot(x - sx, y - sy)
        rgb = mix(rgb, colour((18, 23, 20)) * (1.3 - (y - sy + 9) / 18)[..., None].clip(.4, 1.8), 1 - smooth(8, 10, d))
    # Darken the openings toward the frame so the eye settles on the centre.
    shade = np.clip((1 - smooth(0, 150, edge_x)) * .55 + (1 - smooth(0, 16, gap)) * .30, 0, .8)
    alpha = np.maximum(alpha, np.where(gap > -3, shade, 0))
    rgb = mix(rgb, colour((3, 5, 4)), smooth(0, 6, gap))
    save('locker-view', rgb, 82, UI, alpha)


PIECES = {
    'walls': lambda: [
        wall('wall-clean-a', 101),
        wall('wall-clean-b', 102, crack=1, streak=.55),
        wall('wall-clean-c', 103, streak=.2, tone=.97),
        wall('wall-cracked', 104, broken=[(3, 1), (4, 1), (11, 2)], crack=6, streak=.6),
        wall('wall-broken', 105, broken=[(2, 0), (2, 1), (3, 1), (3, 2), (4, 1), (4, 2), (5, 2), (10, 2), (11, 2), (11, 3), (12, 2)], crack=5, streak=.8, tone=.94),
        wall('wall-rust', 106, broken=[(1, 2)], crack=2, streak=.9, rust=.95),
    ],
    'tunnel': tunnel, 'floor': floor, 'ceiling': lambda: (ceiling(), lamp()), 'track': track,
    'door': door, 'view': door_view,
}

if __name__ == '__main__':
    for piece in sys.argv[1:] or PIECES:
        PIECES[piece]()
