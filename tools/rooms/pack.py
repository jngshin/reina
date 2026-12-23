"""python pack.py <painted dir> <app rooms/ folder>: a touch of lens softness so she stands out, then the app's WebP pictures and square thumbnails."""
import sys, glob, os
from PIL import Image, ImageFilter
src, dst = sys.argv[1:3]; os.makedirs(dst, exist_ok=True)
for p in sorted(glob.glob(src + '/*.png')):
    n = os.path.basename(p)[:-4]; im = Image.open(p).convert('RGB').resize((1152, 928), Image.LANCZOS); im.filter(ImageFilter.GaussianBlur(1.3)).save(f'{dst}/{n}.webp', quality=88, method=6)
    im.crop((60, 0, 988, 928)).resize((240, 240), Image.LANCZOS).save(f'{dst}/{n}-small.webp', quality=82); print(n, os.path.getsize(f'{dst}/{n}.webp') // 1024, 'KB')
