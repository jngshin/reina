"""python terrace.py <painting.png> <out-far.npy>: works out from the finished cityscape painting itself what is near (plants, pots, table, lantern, railing) and what is far (sky, towers),
because the painter moves leaves away from where the Blender layout had them. lens.py takes the result in place of the layout's distance map."""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as N
im = Image.open(sys.argv[1]).convert('RGB'); W, H = im.size; P = N.gaussian_filter(np.asarray(im).astype('f4'), (1, 1, 0)); R, G, B = P[..., 0], P[..., 1], P[..., 2]
y, x = np.mgrid[:H, :W]; y = y/H; x = x/W; t = np.clip((y-.13)/.08, 0, 1)
big = lambda m, n: (np.bincount(N.label(m)[0].ravel()) > H*W*n)[N.label(m)[0]] & m
z = 1/((1-t)/12.5+t/150) # the light bulbs along the top are a little behind her, the city a long way off
rail = .592; sides = (x < .225) | (x > .795)
leaf = (G > B+3) & (G > R*.86) | (P.max(-1) < 46); leaf = big(N.binary_closing(leaf & (y > .36) & sides, iterations=2), .0004)
low = y > rail; z = np.where(low, 7.6, z)
warm = big(low & (R > B+16) & (y > .72), .003) | big(low & (G > B+3) & (G > R*.86) & (y > .6), .0008) | (low & (y < rail+.026))
near = N.binary_dilation(leaf | N.binary_closing(warm, iterations=2), iterations=max(1, H//700)); z = np.where(near, 4.7, z)
np.save(sys.argv[2], z.astype('f4'))
