"""python lights.py <painted dir> <out dir>: makes painted lights behave like real ones. Distant windows become round, out-of-focus points;
nearer windows and lamp shades get a bright heart that falls away to a deeper amber edge; everything lit spills a halo around it."""
import sys, os, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as N
src, dst = sys.argv[1:3]; os.makedirs(dst, exist_ok=True)
# skip: boxes to leave alone. bulbs: boxes of bare bulbs
# far: boxes (x0,y0,x1,y1) holding distant lights, blur: how far out of focus they are. block: window bars and plants in front. lamps: outline, then heart x,y,reach. soft: distant area to defocus
S = {
 'study': dict(far=[(696,330,1152,640)], blur=6, block=[(868,0,888,928),(696,441,1152,463),(1047,0,1098,928)], lamps=[([(160,381),(303,381),(342,567),(118,567)],231,490,125)]),
 'apartment': dict(far=[(748,270,1152,612)], blur=6, block=[(927,0,966,928),(748,508,1152,518)], lamps=[([(131,284),(258,284),(282,430),(100,430)],190,372,110)]),
 'kitchen': dict(far=[(738,232,1152,468),(738,468,850,515)], blur=7, block=[(925,0,966,928),(700,440,785,560)], lamps=[([(135,112),(195,112),(262,165),(286,222),(190,226),(185,248),(145,248),(140,226),(44,222),(70,165)],165,222,125)]),
 'beach': dict(bulbs=[(0,300,140,520)], lamps=[([(118,818),(202,818),(208,928),(112,928)],160,885,66),([(845,795),(897,795),(900,878),(844,878)],872,842,48)]),
 'cityscape': dict(far=[(0,365,1152,820)], blur=8, skip=[(0,560,215,928),(960,790,1152,928),(355,690,392,820)], block=[(0,548,1152,572)]+[(int(233+55.4*i),560,int(244+55.4*i),820) for i in range(17)], bulbs=[(60,110,1100,215)], lamps=[([(18,790),(78,790),(80,882),(16,882)],48,842,58)], soft=[(150,225,1152,548),(0,225,150,420),(400,572,960,742),(225,572,400,650)]),
 'park': dict(far=[(150,365,1152,540)], blur=3.5, bulbs=[(80,60,420,380)], lamps=[([(952,146),(1048,146),(1030,236),(975,236)],1002,196,62)]),
}
lin = lambda a: (a / 255.) ** 2.2
G = lambda a, s: N.gaussian_filter(a, (s, s, 0) if a.ndim == 3 else s)
def boxes(shape, bs):
    m = np.zeros(shape, bool)
    for x0, y0, x1, y1 in bs: m[y0:y1, x0:x1] = True
    return m
for n, o in S.items():
    im = np.asarray(Image.open(f'{src}/{n}.png').convert('RGB')).astype(np.float32); A = lin(im); H, W = im.shape[:2]; yy, xx = np.mgrid[:H, :W].astype(np.float32)
    l = im @ np.array([.3, .59, .11], np.float32); warm = im[..., 0] - im[..., 2]; bg = N.median_filter(l[::4, ::4], 15).repeat(4, 0).repeat(4, 1)[:H, :W]
    add = np.zeros_like(A) # light laid over the picture at the end
    # 1. distant lights
    far = boxes(l.shape, o.get('far', [])) & ~boxes(l.shape, o.get('skip', []))
    lit = far & (l > bg + 26) & (warm > (38 if n == 'park' else 12)) & (l > 72)
    L, k = N.label(N.binary_closing(lit, np.ones((3, 3)), iterations=2) & far, np.ones((3, 3)))
    hole = N.binary_dilation(lit, iterations=4) & far
    w = (~hole).astype(np.float32); fill = G(A * w[..., None], 7) / (G(w, 7)[..., None] + 1e-3); hs = N.gaussian_filter(hole.astype(np.float32), 1.2)[..., None]
    A = A * (1 - hs) + fill * hs
    if 'soft' in o:
        m = N.gaussian_filter(boxes(l.shape, o['soft']).astype(np.float32), 5)[..., None]; v = (~boxes(l.shape, o['block'])).astype(np.float32); m = m * v[..., None]; A = A * (1 - m) + G(A * v[..., None], 3) / (G(v, 3)[..., None] + 1e-3) * m
    # every window gets its own strength and warmth and some are switched off, then all go through one round, soft-edged lens blur
    rng = np.random.default_rng(4); src_l = np.zeros_like(A); R = o.get('blur', 0)
    for i, b in enumerate(N.find_objects(L)):
        c = (L[b] == i + 1) & lit[b]
        if c.sum() < 5: continue
        big = c.sum() > 350; k1 = rng.uniform(.7, 1.0) if big else rng.choice([0, .3, .6, 1.0, 1.7], p=[.2, .22, .26, .2, .12]); t = rng.uniform(0, 1)
        if n == 'park': k1 = 1
        yb, xb = np.mgrid[:c.shape[0], :c.shape[1]]; q = np.hypot((xb / c.shape[1] - rng.uniform(.3, .7)) , (yb / c.shape[0] - rng.uniform(.4, .8))); f = 1.5 * np.exp(-q ** 2 * 4) + .2 if big else np.ones(c.shape)
        src_l[b] += (c * f * k1)[..., None] * lin(im[b]).clip(.12) * np.array([1.1, .78 + .2 * t, .42 + .4 * t])
    if R:
        r = int(R) + 2; Y, X = np.mgrid[-r:r + 1, -r:r + 1]; K = np.clip((R - np.hypot(X, Y)) / 2.5 + .5, 0, 1); K /= K.sum()
        add = np.stack([N.convolve(src_l[..., j], K, mode='constant') for j in range(3)], -1); add = .75 * add + .25 * G(add, R * .6); add *= {'park': 1.6, 'cityscape': 1.7}.get(n, 1.8)
        see = N.gaussian_filter((boxes(l.shape, o['far']) & ~boxes(l.shape, o.get('block', []))).astype(np.float32), .9)[..., None]; add = add * see
    A = A + add; glow = add.copy()
    # 2. bare bulbs: a white-hot heart in a soft amber ball
    m = boxes(l.shape, o.get('bulbs', [])) & (l > 165) & (warm > 45); L, k = N.label(N.binary_opening(m) if n == 'cityscape' else m, np.ones((3, 3)))
    for i, b in enumerate(N.find_objects(L)):
        c = L[b] == i + 1; area = c.sum()
        if area < (60 if n == 'cityscape' else 4): continue
        cy, cx = b[0].start + c.shape[0] / 2, b[1].start + c.shape[1] / 2; r = (area / 3.14) ** .5; d = np.hypot(yy - cy, xx - cx) / r
        if n == 'cityscape': k1 = N.gaussian_filter((L == i + 1).astype(np.float32), 1.6)[..., None]; A = A * (1 - k1) + k1 * np.array([.95, .5, .16])
        g = np.exp(-d ** 2 * 2.2)[..., None] * np.array([.75, .62, .38]) + np.exp(-d / 1.5)[..., None] * np.array([.30, .14, .035]); A = A + g; 
    # 3. shades and lanterns
    for shape, hx, hy, R in o.get('lamps', []):
        p = Image.new('L', (W, H)); ImageDraw.Draw(p).polygon(shape, fill=255); m = (np.asarray(p) > 0) & (l > 105) & (warm > 40)
        m = N.gaussian_filter(N.binary_opening(m, iterations=2).astype(np.float32), 1.6)[..., None]; q = np.hypot((xx - hx), (yy - hy) * 1.1) / R
        t = np.stack([np.ones_like(q), 1 - .15 * np.clip(q, 0, 1.2), 1 - .38 * np.clip(q, 0, 1.2)], -1); A = A * (1 - m) + (A * (.6 + .45 * np.exp(-q ** 2 * 2.2))[..., None] * t + np.exp(-q ** 2 * 5)[..., None] * np.array([.12, .16, .16])) * m
        glow += A * m * .8
    # 4. spill: light scattering in the air, wide and gentle
    q4 = glow[::4, ::4]; bl = sum(a * N.gaussian_filter(q4, (s / 4, s / 4, 0)) for s, a in ((8, .20), (24, .28), (70, .35))); bl = N.zoom(bl, (4, 4, 1), order=1)[:H, :W]
    A = A + bl
    A = np.where(A > .7, .7 + .3 * np.tanh((A - .7) / .3), A) # roll off instead of clipping flat
    out = A ** (1 / 2.2) * 255 + np.random.default_rng(1).normal(0, .8, A.shape); Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(f'{dst}/{n}.png')
