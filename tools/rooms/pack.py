"""python pack.py <dir with room-far.png / room-near.png> <app rooms/ folder>: writes the app's WebP pictures and square thumbnails."""
import sys, glob, os
from PIL import Image
src, dst = sys.argv[1:3]; os.makedirs(dst, exist_ok=True); 
def fit(im): return im.resize((960, 1200) if im.width < im.height else (1200, 960), Image.LANCZOS)
for p in sorted(glob.glob(src + '/*-near.png')):
    n = os.path.basename(p)[:-9]
    far = fit(Image.open(f'{src}/{n}-far.png').convert('RGB')); near = fit(Image.open(p).convert('RGBA'))
    far.save(f'{dst}/{n}-far.webp', quality=84, method=6); near.save(f'{dst}/{n}-near.webp', quality=84, method=6)
    if n.endswith('-tall'): print(n); continue
    al = far.convert('RGBA'); al.alpha_composite(near.convert('RGBA')); al = al.convert('RGB'); x = 60
    al.crop((x, 0, x + 960, 960)).resize((240, 240), Image.LANCZOS).save(f'{dst}/{n}-small.webp', quality=80)
    print(n, [os.path.getsize(f'{dst}/{n}-{k}.webp') // 1024 for k in ('far', 'near', 'small')], 'KB')
