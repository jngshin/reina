"""python lens.py <painting.png> <room-far.npy> <out.png> [near=4.7] [big=1] [even=2.4] [deep=x,y,width,height,amount] [gain=1] [rich=0, more contrast and colour] [bloom=1, 0.2 for daylight] [boost=2.2, 0 for daylight] [least=.0009, smallest thing kept clear] [keep=x0,y0,x1,y1 ...] [clear=x0,y0,x1,y1 ...] [far=x0,y0,x1,y1 ...]: photographs the finished painting like a portrait lens would. Things near the room's own depth stay clear,
the view far behind goes softly out of focus, and bright lights bloom into round glows instead of staying crisp little squares."""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as N
src, far, out = sys.argv[1:4]
opt = dict(a.split('=') for a in sys.argv[4:] if '=' in a and not a.startswith('keep')); near = float(opt.get('near', 4.7)); big = float(opt.get('big', 1))
im = Image.open(src).convert('RGB'); W, H = im.size; A = (np.asarray(im).astype('f4')/255)**2.2*float(opt.get('gain', 1))
z = np.asarray(Image.fromarray(np.load(far)).resize((W, H), Image.NEAREST)).copy(); z[z <= 0] = 999
for x0, y0, x1, y1 in [[float(v) for v in a[5:].split(',')] for a in sys.argv if a.startswith('keep=')]: # keep=x0,y0,x1,y1 (shares of the picture): something painted a little beside its place, found by being lighter or warmer than what's behind it
    b = np.s_[int(y0*H):int(y1*H), int(x0*W):int(x1*W)]; P = np.asarray(im).astype('f4')[b]; m = N.binary_closing((P[..., 0] > P[..., 2]+14) | (P[..., 1] > P[..., 2]+4) | (P.max(-1) > 105), iterations=3); c, _ = N.label(m); m = (np.bincount(c.ravel()) > H*W*float(opt.get('least', .0009)))[c] & (c > 0); m = N.binary_dilation(m, iterations=max(2, H//500)); # small bright patches are far windows, not things z[b] = np.where(m, near, np.where((z[b] < 5.2), 100, z[b]))
for v in [[float(v) for v in a[4:].split(',')] for a in sys.argv if a.startswith('far=')]: z[int(v[1]*H):int(v[3]*H), int(v[0]*W):int(v[2]*W)] = 100 # far=x0,y0,x1,y1: a patch of the view that the layout had something in front of, but the painting doesn't
k = H/1344; r = np.clip(np.abs(1/near-1/z)*62*big, 0, 13.5*big)*k + 1.1*k # blur radius in pixels
if 'even' in opt: z[:] = 13; r[:] = float(opt['even'])*k # even=2.4: the same soft focus everywhere, for open air scenes where leaves and bulbs cross the sky
if 'deep' in opt: v = [float(a) for a in opt['deep'].split(',')]; Y, X = np.mgrid[:H, :W]; q = ((X/W-v[0])/v[2])**2+((Y/H-v[1])/v[3])**2; r += v[4]*k*np.exp(-q**1.5) # deep=x,y,width,height,amount: softer still around the end of a path, melting into the rest without an edge
boost = 1+float(opt.get('boost', 2.2))*np.clip((A.max(-1)-.45)/.4, 0, 1)*(z > 20) # far lights hold their strength when they spread
L = A*boost[..., None]; levels = [0, 1.1*k, 2.5*k, 5*k, 9*k, 14.6*k*big]
def disc(R, w, L=L):
    n = int(R)+2; Y, X = np.mgrid[-n:n+1, -n:n+1]; K = np.clip((R-np.hypot(X, Y))/max(1, R*.35)+.5, 0, 1).astype('f4'); K /= K.sum(); from scipy.signal import fftconvolve as f
    m = f(w, K, 'same').clip(1e-4); return np.stack([f(L[..., c]*w, K, 'same')/m for c in range(3)], -1)
stack = [L]
for R in levels[1:]: w = (z > (12 if R > 5.5*k else 0)).astype('f4')+1e-4; stack.append(disc(R, w)) # what is far never smears over the window bars, nor they over it
i = np.clip(np.searchsorted(levels, r)-1, 0, len(levels)-2); lv = np.array(levels, 'f4'); t = ((r-lv[i])/(lv[i+1]-lv[i])).clip(0, 1)[..., None]; st = np.stack(stack); y, x = np.mgrid[:H, :W]
B = st[i, y, x]*(1-t)+st[i+1, y, x]*t
for v in [[float(v) for v in a[6:].split(',')] for a in sys.argv if a.startswith('clear=')]: # clear=x0,y0,x1,y1: a whole patch left in focus with a soft edge, for leaves and thin things in front of a plain dark view
    m = np.zeros((H, W), 'f4'); m[int(v[1]*H):int(v[3]*H), int(v[0]*W):int(v[2]*W)] = 1; m = N.gaussian_filter(m, 7*k)[..., None]; B = B*(1-m)+disc(1.1*k, np.ones((H, W), 'f4'), A)*m
hot = np.clip(B-.42, 0, 2); q = hot[::4, ::4]; g = sum(a*N.gaussian_filter(q, (s*k/4, s*k/4, 0)) for s, a in ((10, .16), (34, .22), (110, .34)))*float(opt.get('bloom', 1)); B += N.zoom(g, (4, 4, 1), order=1)[:H, :W]
B = np.where(B > .72, .72+.28*np.tanh((B-.72)/.28), B); C = np.clip(B, 0, 1)**(1/2.2); q = float(opt.get('rich', 0)); C = C+(C*C*(3-2*C)-C)*q; g = C.mean(-1, keepdims=True); C = g+(C-g)*(1+.7*q); Image.fromarray(np.clip(C*255+np.random.default_rng(1).normal(0, .8, B.shape), 0, 255).astype('u1')).save(out)
