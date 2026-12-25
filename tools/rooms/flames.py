"""Packs flame.py's light into the app's sheet. python flames.py <light.npy> <fire.webp>: colours it like a wood fire, makes it loop, and prints LIGHT for fire.js."""
import sys, numpy as np
from PIL import Image
E = np.load(sys.argv[1]).astype('f4'); N, COLS, W, H = 72, 9, 160, 240; X = len(E)-N; assert X >= 8, 'needs at least 80 pictures'
t = np.linspace(0, 1, X+2)[1:-1, None, None]; A = E[:N].copy(); A[:X] = E[N:]*(1-t)+E[:X]*t # the end melts into the start
A = A[:, -round(A.shape[2]*222/W):] # drawn a little taller than it is
k = np.array([1, 2, 3, 3, 3, 2, 1], 'f4'); k /= k.sum(); A = sum(w*np.roll(A, i-3, 1) for i, w in enumerate(k)); A = sum(w*np.roll(A, i, 2) for i, w in ((-1, .22), (0, .56), (1, .22))) # the smear of a real camera
e = A/np.percentile(A.max((1, 2)), 60)*1.35
rgb = np.stack([1-np.exp(-3.4*e**1.25), 1-np.exp(-1.5*e**1.7), 1-np.exp(-.42*e**2.4)], -1)**(1/1.5)
lum = e.sum((1, 2)); lum = np.convolve(np.r_[lum[-2:], lum, lum[:2]], np.ones(5)/5, 'valid'); print('LIGHT', [round(float(v)) for v in lum/lum.mean()*100])
S = Image.new('RGBA', (W*COLS, H*(N//COLS)))
for i in range(N):
    a = rgb[i].max(-1, keepdims=True); c = np.concatenate([rgb[i]/np.maximum(a, .02), a], -1); m = np.ones(c.shape[:2]); k = c.shape[0]//12; m[:k] = np.linspace(0, 1, k)[:, None]; c[..., 3] *= m # see-through where it is dark
    S.paste(Image.fromarray((c.clip(0, 1)*255).astype('u1'), 'RGBA').resize((W, H), Image.LANCZOS), (i % COLS*W, i//COLS*H))
S.save(sys.argv[2], quality=78, alpha_quality=70, method=6)
