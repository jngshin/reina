"""python soft.py <render dir> <out dir> <room>...: gives the rendered rooms the look of the night-study painting. Heavy soft focus, glowing lamps,
muted colour, and (for the rooms with a city outside) the same painted skyline with small round lights."""
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageEnhance
src, out, names = sys.argv[1], sys.argv[2], sys.argv[3:]; G = ImageFilter.GaussianBlur
def big(im, r): # wide blurs at quarter size
    w, h = im.size; return im.resize((w//4, h//4), Image.BILINEAR).filter(G(r/4)).resize((w, h), Image.BICUBIC)
def grade(im, sat, k): return ImageEnhance.Color(im).enhance(sat).point(lambda v: min(255, int(v*k)))
def city(W, H, base, top, sky, n, seed, unit=1.0, haze=(58,52,98)):
    r = np.random.default_rng(seed); im = Image.new('RGB', (W, H)); d = ImageDraw.Draw(im)
    for y in range(H):
        t = min(1, y/base); i = min(len(sky)-2, int(t*(len(sky)-1))); f = t*(len(sky)-1)-i; d.line((0, y, W, y), fill=tuple(int(a+(b-a)*f) for a, b in zip(sky[i], sky[i+1])))
    im = im.filter(G(3)); lights = Image.new('RGB', (W, H)); e = ImageDraw.Draw(lights)
    for lay in range(3):
        d = ImageDraw.Draw(im); k = lay/2; c = tuple(int(h+(q-h)*(.35+.65*k)) for h, q in zip(haze, (18, 22, 48))); x = -30
        while x < W:
            w = int(r.integers(46, 120)*unit); h = int((base-top)*r.uniform(.35, 1)*(1-.3*k)); d.rectangle((x, base-h, x+w, H), fill=c)
            for _ in range(int(r.poisson(n*w/100*(.5+k)))):
                q = r.uniform(3.5, 8.5)*unit*(.7+.4*k); X, Y = r.uniform(x+4, x+w-4), r.uniform(base-h+14, H); col = [(255,190,110),(255,160,92),(255,222,170),(255,190,110),(160,190,255),(255,130,150),(130,225,190)][r.integers(0, 7)]
                e.ellipse((X-q, Y-q, X+q, Y+q), fill=tuple(int(z*m) for z, m in zip(col, r.uniform(.35, .95, 3) if r.random() < .3 else [r.uniform(.4, .95)]*3)))
            x += int(w*r.uniform(.75, 1.15))
        im = im.filter(G(3.5))
    return ImageChops.add(im, ImageChops.add(lights.filter(G(1.6)), big(lights, 14).point(lambda v: int(v*.7)))).filter(G(2.2))
NIGHT = [(24,36,84), (40,48,110), (62,62,124)]; DUSK = [(38,42,98), (92,70,126), (176,100,122), (226,142,112)]
#          blur near, blur far, colour, brightness, bloom
STYLE = {'apartment': (7, 5, .95, 1, .6), 'kitchen': (7, 5, 1, 1.08, .6), 'beach': (6, 7, .95, 1, .6), 'cityscape': (6, 0, .9, 1, .7), 'park': (6.5, 7.5, .95, 1.12, .7)}
for n in names:
    base = n.replace('-tall', ''); bn, bf, sat, k, bloom = STYLE[base]; W, H = (960, 1200) if n.endswith('-tall') else (1200, 960)
    near = Image.open(f'{src}/{n}-near.png').convert('RGBA').resize((W, H), Image.LANCZOS); far = Image.open(f'{src}/{n}-far.png').convert('RGB').resize((W, H), Image.LANCZOS)
    hz = int(H*.5)
    if base in ('apartment', 'kitchen'): far = city(W, H, hz+int(H*.12), int(H*.2), NIGHT, 5, 4 if base == 'apartment' else 9, .8)
    elif base == 'cityscape': far = city(W, H, hz+int(H*.2), int(H*.12), DUSK, 7, 13, 1.45, (96,72,124))
    else: far = grade(far.filter(G(bf)), sat, k)
    soft = near.convert('RGBa').filter(G(bn)).convert('RGBA'); rgb = grade(soft.convert('RGB'), sat, k); a = soft.getchannel('A')
    # lamps burn amber like the one in the study, never white
    hot = near.convert('RGBa').filter(G(3)).convert('L').point(lambda v: max(0, min(255, (v-185)*5))).filter(G(3)) if base != 'beach' or 1 else None
    rgb = Image.composite(Image.new('RGB', (W, H), (255, 226, 138)), rgb, hot)
    if base in ('beach', 'park'): fh = far.convert('L').point(lambda v: max(0, min(255, (v-165)*6))).filter(G(2)); far = Image.composite(Image.new('RGB', (W, H), (255, 226, 138)), far, fh)
    whole = Image.composite(rgb, far, a); hot = ImageChops.multiply(whole, whole.convert('L').point(lambda v: max(0, min(255, (v-135)*3))).convert('RGB')); t = Image.new('RGB', (W, H), (255, 168, 84)); hot = ImageChops.multiply(hot, t); glow = ImageChops.add(big(hot, 26).point(lambda v: int(v*bloom)), big(hot, 90).point(lambda v: int(v*bloom*2.6)))
    rgb = ImageChops.screen(rgb, glow); far = ImageChops.screen(far, glow.point(lambda v: v//2)); rgb = rgb.convert('RGBA'); rgb.putalpha(a)
    far.save(f'{out}/{n}-far.png'); rgb.save(f'{out}/{n}-near.png'); f = far.convert('RGBA'); f.alpha_composite(rgb); f.convert('RGB').save(f'{out}/{n}-flat.jpg', quality=90)
