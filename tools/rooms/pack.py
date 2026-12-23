"""python pack.py <dir with room-far.png / room-near.png> <app rooms/ folder>: cleans the soft cut-out edges, then writes the app's WebP pictures and square thumbnails."""
import sys, glob, os
from PIL import Image, ImageFilter, ImageEnhance
src, dst = sys.argv[1:3]; os.makedirs(dst, exist_ok=True); 
def clean(im):
    im = im.convert('RGBA').resize((960, 1200) if im.width < im.height else (1200, 960), Image.LANCZOS); a = im.getchannel('A')
    if a.getextrema()[0] >= 254: return im.convert('RGB')
    soft = im.convert('RGBa').filter(ImageFilter.BoxBlur(2)).filter(ImageFilter.BoxBlur(1)).convert('RGBA') # blurred with colour weighted by opacity, so no dark fringe
    solid = a.point(lambda v: 255 if v >= 251 else 0).filter(ImageFilter.MinFilter(7)); return Image.composite(im, soft, solid)
for p in sorted(glob.glob(src + '/*-near.png')):
    n = os.path.basename(p)[:-9]
    far = ImageEnhance.Color(clean(Image.open(f'{src}/{n}-far.png')).convert('RGB')).enhance(1.12); near = ImageEnhance.Color(clean(Image.open(p))).enhance(1.12)
    far.save(f'{dst}/{n}-far.webp', quality=84, method=6); near.save(f'{dst}/{n}-near.webp', quality=84, method=6)
    if n.endswith('-tall'): print(n); continue
    al = far.convert('RGBA'); al.alpha_composite(near.convert('RGBA')); al = al.convert('RGB'); x = 0 if n in ('study',) else 120
    al.crop((x, 0, x + 960, 960)).resize((240, 240), Image.LANCZOS).save(f'{dst}/{n}-small.webp', quality=80)
    print(n, [os.path.getsize(f'{dst}/{n}-{k}.webp') // 1024 for k in ('far', 'near', 'small')], 'KB')
