"""The night study from the mock-up the user loved (room.py), same painting and same random numbers, split into view and room.
python study.py <outdir>. The canvas is wider than the mock-up so the picture can slide; the tall version moves lamp and window in."""
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops
out = sys.argv[1]
def paint(tall):
    W, H = (1152, 1440) if tall else (1800, 1440); ox = -330 if tall else 100; lx = -40 if tall else ox; wx = -290 if tall else ox # shelves, lamp, window
    r = np.random.default_rng(12); im = Image.new('RGB', (W, H)); d = ImageDraw.Draw(im); G = ImageFilter.GaussianBlur
    for y in range(H): k = min(1, y / 1360); d.line((0, y, W, y), fill=(int(46-14*k), int(31-9*k), int(32-6*k)))
    edge = 900 + (wx if tall else ox); cols = [(112,48,44),(58,66,96),(134,98,58),(66,84,70),(150,132,104),(84,54,72)]
    def row(rng, x, end, y):
        while x < end:
            w = int(rng.integers(20, 54)); h = int(rng.integers(150, 216)); c = cols[rng.integers(0, 6)]; f = .62 + .45*rng.random(); d.rectangle((x+ox, y+226-h, x+w+ox, y+226), fill=tuple(int(q*f) for q in c))
            if rng.random() < .6: d.rectangle((x+5+ox, y+226-h+26, x+w-5+ox, y+226-h+34), fill=(196,160,96))
            x += w + int(rng.integers(2, 7))
            if rng.random() < .08: x += 60
    more = np.random.default_rng(3)
    for k in range(5):
        y = 40 + k*262; row(r, -20, 900, y); row(more, -160, -40, y); d.rectangle((-10, y+226, edge, y+248), fill=(92,58,40))
    d.rectangle((edge, 0, W, H), fill=(38,26,28)); d.rectangle((edge-4, 0, edge+30, H), fill=(74,46,34))
    # the view: sky, buildings, city lights
    far = Image.new('RGB', (W, H), (26,40,84)); e = ImageDraw.Draw(far)
    for y in range(0, H): k = min(1, max(0, y/900)); e.line((0, y, W, y), fill=(int(26+50*k*k), int(40+40*k*k), int(84+52*k)))
    for i in range(26):
        x = int(r.integers(1010, 1520)); h = int(r.integers(120, 420)); w = int(r.integers(30, 80)); e.rectangle((x+wx, 900-h, x+w+wx, H), fill=(20,26,54))
    for i in range(14): x = int(more.integers(900, 1700)); h = int(more.integers(120, 330)); e.rectangle((x+wx, 900-h, x+70+wx, H), fill=(20,26,54)) if not 1000 < x < 1500 else None
    far = far.filter(G(11)); li = Image.new('RGB', (W, H)); e = ImageDraw.Draw(li)
    def dot(rng, x0, x1): x, y = int(rng.integers(x0, x1)), int(rng.integers(520, 890)); q = int(rng.integers(6, 15)); c = [(255,196,120),(255,170,100),(170,195,255),(255,226,180)][rng.integers(0, 4)]; e.ellipse((x-q+wx, y-q, x+q+wx, y+q), fill=tuple(int(z*(.35+.5*rng.random())) for z in c))
    for i in range(46): dot(r, 1025, 1525)
    for i in range(12): dot(more, 950, 1010); dot(more, 1540, 1620)
    far = ImageChops.add(far, li.filter(G(2.7))).filter(G(6))
    # window frame, desk
    hole = Image.new('L', (W, H), 0); h_ = ImageDraw.Draw(hole); h_.rectangle((1010+wx, 60, 1540+wx, 900), fill=255); im = im.filter(G(9)); d = ImageDraw.Draw(im); wood = (66,42,34)
    for box in [(x+wx, 50, x+18+wx, 910) for x in (1000, 1268, 1532)] + [(1000+wx, y, 1550+wx, y+18) for y in (50, 440, 900)]: d.rectangle(box, fill=wood); h_.rectangle(box, fill=0)
    d.rectangle((0, 1130, W, H), fill=(60,38,30))
    # lamp and its glow
    g = Image.new('RGB', (W, H)); ImageDraw.Draw(g).ellipse((-160+lx, 430, 640+lx, 1230), fill=(150,84,30)); im = ImageChops.add(im, g.filter(G(130))); d = ImageDraw.Draw(im)
    d.polygon([(170+lx, 690), (310+lx, 690), (362+lx, 880), (118+lx, 880)], fill=(255,206,130)); d.rectangle((230+lx, 880, 250+lx, 1130), fill=(130,92,52)); im = im.filter(G(7))
    g = Image.new('RGB', (W, H)); ImageDraw.Draw(g).ellipse((60+lx, 640, 420+lx, 940), fill=(120,76,34)); im = ImageChops.add(im, g.filter(G(60)))
    im = im.convert('RGBA'); im.putalpha(ImageChops.invert(hole.filter(G(7)))); n = 'study-tall' if tall else 'study'; far.save(f'{out}/{n}-far.png'); im.save(f'{out}/{n}-near.png')
    far = far.convert('RGBA'); far.alpha_composite(im); far.convert('RGB').save(f'{out}/{n}-flat.jpg', quality=90)
paint(False); paint(True)
