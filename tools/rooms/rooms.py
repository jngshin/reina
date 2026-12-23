"""Reina's backgrounds: small Blender (bpy) sets rendered as two flat layers each, far (view) and near (room).
python rooms.py <room> <scale 0-1> <samples> <outdir> [tall]. She stands about 1.46 m from the camera; everything behind is out of focus."""
import bpy, sys, math, random, os
import numpy as np
from mathutils import Vector
room, scale, spp, out = sys.argv[1], float(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
TALL = len(sys.argv) > 5 and sys.argv[5] == 'tall' # upright version for a computer window: same room, more floor and ceiling
R = random.Random(7); N = np.random.default_rng(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; far = []; near = []; LAYER = near

# ---------- helpers ----------
def lin(c):
    if isinstance(c, str): c = [int(c[i:i+2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)
def mat(c, rough=.6, metal=0, emit=0, noise=0, nscale=6, stretch=(1, 1, 1), alpha=1, trans=0):
    m = bpy.data.materials.new('m'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; col = lin(c)
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    b.inputs['Alpha'].default_value = alpha; b.inputs['Transmission Weight'].default_value = trans
    if emit: b.inputs['Emission Color'].default_value = (*col, 1); b.inputs['Emission Strength'].default_value = emit
    if noise:
        tc = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch
        n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = nscale; n.inputs['Detail'].default_value = 6
        r = t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .3; r.color_ramp.elements[1].position = .7
        r.color_ramp.elements[0].color = (*[x * (1 - noise) for x in col], 1); r.color_ramp.elements[1].color = (*[min(1, x * (1 + noise)) for x in col], 1)
        t.links.new(tc.outputs['Object'], mp.inputs[0]); t.links.new(mp.outputs[0], n.inputs['Vector']); t.links.new(n.outputs[0], r.inputs[0]); t.links.new(r.outputs[0], b.inputs['Base Color'])
    return m
def put(o, m=None):
    if m: o.data.materials.append(m)
    LAYER.append(o); return o
def mesh(v, f, m, smooth=False):
    me = bpy.data.meshes.new('x'); me.from_pydata(v, [], f); me.update(); o = bpy.data.objects.new('x', me); S.collection.objects.link(o)
    if smooth: me.shade_smooth()
    return put(o, m)
def box(x0, x1, y0, y1, z0, z1, m, bev=0, rot=0):
    v = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    c = Vector(((x0+x1)/2, (y0+y1)/2, (z0+z1)/2)); v = [tuple(Vector(p) - c) for p in v]
    o = mesh(v, [(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)], m); o.location = c; o.rotation_euler[2] = rot
    if bev: b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = 3; o.data.shade_smooth()
    return o
def lathe(x, y, prof, m, n=40):
    v = [(x + r*math.cos(a*2*math.pi/n), y + r*math.sin(a*2*math.pi/n), z) for r, z in prof for a in range(n)]
    f = [(i*n+a, i*n+(a+1)%n, (i+1)*n+(a+1)%n, (i+1)*n+a) for i in range(len(prof)-1) for a in range(n)]
    return mesh(v, f, m, True)
def cyl(x, y, z0, z1, r, m): return lathe(x, y, [(0, z0), (r, z0), (r, z1), (0, z1)], m)
def ball(x, y, z, r, m, sx=1, sz=1):
    return lathe(x, y, [(r*math.sin(i*math.pi/16)*sx, z - r*math.cos(i*math.pi/16)*sz) for i in range(17)], m)
def rod(a, b, r, m, n=10):
    a, b = Vector(a), Vector(b); d = (b-a).normalized(); u = d.orthogonal().normalized(); w = d.cross(u)
    v = [tuple(p + (u*math.cos(k*2*math.pi/n) + w*math.sin(k*2*math.pi/n))*r) for p in (a, b) for k in range(n)]
    return mesh(v, [(k, (k+1) % n, n+(k+1) % n, n+k) for k in range(n)], m, True)
def curtain(x0, x1, y, z0, z1, m, folds=7, amp=.035):
    n = folds*12; v = []
    for i in range(n+1):
        x = x0 + (x1-x0)*i/n; yy = y + amp*math.sin(i/12*2*math.pi)
        v += [(x, yy*1, z0), (x, y + (yy-y)*.6, z1)]
    return mesh(v, [(2*i, 2*i+2, 2*i+3, 2*i+1) for i in range(n)], m, True)
def leaves(points, size, m, up=.3):
    """many small two-triangle leaves, one mesh"""
    P = np.asarray(points); n = len(P); d = N.normal(size=(n, 3)); d /= np.linalg.norm(d, axis=1)[:, None]
    e = np.cross(d, N.normal(size=(n, 3)) + [0, 0, up]); e /= np.linalg.norm(e, axis=1)[:, None]; s = size*N.uniform(.6, 1.3, (n, 1))
    V = np.stack([P - d*s, P + e*s*.5, P + d*s, P - e*s*.5], 1).reshape(-1, 3)
    return mesh(V.tolist(), [(4*i, 4*i+1, 4*i+2, 4*i+3) for i in range(n)], m)
def light(kind, loc, power, c, size=.3, look=None, spread=None):
    l = bpy.data.lights.new('l', kind); l.energy = power; l.color = lin(c)
    if kind == 'AREA': l.size = size
    elif kind == 'SUN': l.angle = size
    else: l.shadow_soft_size = size
    o = bpy.data.objects.new('l', l); o.location = loc; S.collection.objects.link(o)
    if look: o.rotation_euler = (Vector(look) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    o.visible_camera = False; return o
def world(top, bottom, k=1, clouds=0, sharp=.55, cscale=2.2, ccol='#ffffff'):
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; t = w.node_tree; bg = t.nodes['Background']; bg.inputs[1].default_value = k
    tc = t.nodes.new('ShaderNodeTexCoord'); sp = t.nodes.new('ShaderNodeSeparateXYZ'); r = t.nodes.new('ShaderNodeValToRGB'); t.links.new(tc.outputs['Generated'], sp.inputs[0])
    t.links.new(sp.outputs[2], r.inputs[0]); r.color_ramp.elements[0].color = (*lin(bottom), 1); r.color_ramp.elements[1].color = (*lin(top), 1); r.color_ramp.elements[1].position = .42
    last = r.outputs[0]
    if clouds:
        mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1, 1, 2.6); mp.inputs['Location'].default_value = (.3, .1, .35); t.links.new(tc.outputs['Generated'], mp.inputs[0])
        n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = cscale; n.inputs['Detail'].default_value = 9; n.inputs['Roughness'].default_value = .52; t.links.new(mp.outputs[0], n.inputs['Vector'])
        q = t.nodes.new('ShaderNodeValToRGB'); q.color_ramp.elements[0].position = sharp; q.color_ramp.elements[1].position = sharp + .13; t.links.new(n.outputs[0], q.inputs[0])
        mu = t.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = clouds; t.links.new(q.outputs[0], mu.inputs[0])
        mx = t.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; t.links.new(mu.outputs[0], mx.inputs['Factor']); t.links.new(last, mx.inputs[6]); mx.inputs[7].default_value = (*lin(ccol), 1); last = mx.outputs[2]
    t.links.new(last, bg.inputs[0])
def tower(x, y, w, d, z0, z1, wall, lit=.35, glow=3, cell=(.9, 1.1), tint=None):
    """a building whose windows are lit at random"""
    m = mat(wall, .7); t = m.node_tree; b = t.nodes['Principled BSDF']; g = t.nodes.new('ShaderNodeNewGeometry'); sp = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(g.outputs['Position'], sp.inputs[0])
    def ma(op, a, bb):
        q = t.nodes.new('ShaderNodeMath'); q.operation = op
        for i, k in enumerate((a, bb)):
            if k is None: continue
            if isinstance(k, (int, float)): q.inputs[i].default_value = k
            else: t.links.new(k, q.inputs[i])
        return q.outputs[0]
    h = ma('ADD', sp.outputs[0], sp.outputs[1]); u = ma('DIVIDE', h, cell[0]); v = ma('DIVIDE', sp.outputs[2], cell[1])
    fu, fv = ma('FRACT', u, None), ma('FRACT', v, None)
    inside = ma('MULTIPLY', ma('MULTIPLY', ma('GREATER_THAN', fu, .2), ma('LESS_THAN', fu, .8)), ma('MULTIPLY', ma('GREATER_THAN', fv, .3), ma('LESS_THAN', fv, .8)))
    cb = t.nodes.new('ShaderNodeCombineXYZ'); t.links.new(ma('FLOOR', u, None), cb.inputs[0]); t.links.new(ma('FLOOR', v, None), cb.inputs[1]); cb.inputs[2].default_value = x*3.1 + y
    wn = t.nodes.new('ShaderNodeTexWhiteNoise'); t.links.new(cb.outputs[0], wn.inputs['Vector']); on = ma('LESS_THAN', wn.outputs['Value'], lit)
    hue = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(wn.outputs['Color'], hue.inputs[0]); r = t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.interpolation = 'CONSTANT'; e = r.color_ramp.elements
    cs = tint or [(0, '#ffc47a'), (.45, '#ffe2b0'), (.72, '#ffa35c'), (.84, '#a9c8ff'), (.92, '#ff8fa8'), (.96, '#8fe8d0')]
    e[0].color = (*lin(cs[0][1]), 1); e[1].position = cs[1][0]; e[1].color = (*lin(cs[1][1]), 1)
    for p, c in cs[2:]: k = e.new(p); k.color = (*lin(c), 1)
    t.links.new(hue.outputs[1], r.inputs[0]); t.links.new(r.outputs[0], b.inputs['Emission Color'])
    t.links.new(ma('MULTIPLY', ma('MULTIPLY', inside, on), ma('MULTIPLY', ma('ADD', hue.outputs[2], .25), glow)), b.inputs['Emission Strength'])
    return box(x-w/2, x+w/2, y, y+d, z0, z1, m)
def city(ys, ground, tall, wall, lit, glow, spread=.75, cell=(1.5, 1.7), minw=4, maxw=9, tint=None):
    for y in ys:
        x = -y*spread
        while x < y*spread:
            w = R.uniform(minw, maxw); h = tall*R.uniform(.35, 1)*(y/ys[-1])**.55; tower(x+w/2, y + R.uniform(0, 5), w*.92, 6, ground, h, wall, lit, glow, cell, tint); x += w
def books(x0, x1, yb, z, hmax, cols, dep=.2):
    x = x0
    while x < x1 - .02:
        if R.random() < .07: x += R.uniform(.05, .14); continue
        if R.random() < .06 and x < x1 - .26: # a small stack lying flat
            zz = z
            for _ in range(R.randint(2, 4)): h = R.uniform(.025, .045); box(x+R.uniform(0, .02), x+R.uniform(.19, .23), yb-dep, yb, zz, zz+h, cols[R.randrange(len(cols))], .003); zz += h
            x += .25; continue
        w = R.uniform(.022, .052); h = hmax*R.uniform(.68, .97); m = cols[R.randrange(len(cols))]
        o = box(x, x+w, yb-dep*R.uniform(.82, 1), yb, z, z+h, m, .003)
        if R.random() < .5: box(x+.003, x+w-.003, yb-dep-.004, yb-dep, z+h*.72, z+h*.8, GOLD)
        x += w + .002
def window(x0, x1, z0, z1, y, m, cols=2, rows=2, t=.05):
    for i in range(cols+1): x = x0 + (x1-x0)*i/cols; k = t if i in (0, cols) else t*.55; box(x-k/2, x+k/2, y-.04, y+.04, z0, z1, m, .005)
    for i in range(rows+1): z = z0 + (z1-z0)*i/rows; k = t if i in (0, rows) else t*.55; box(x0-t/2, x1+t/2, y-.04, y+.04, z-k/2, z+k/2, m, .005)
def wall(x0, x1, z0, z1, y, m, hole=None, th=.12):
    if not hole: return box(x0, x1, y, y+th, z0, z1, m)
    a, b, c, d = hole; box(x0, a, y, y+th, z0, z1, m); box(b, x1, y, y+th, z0, z1, m); box(a, b, y, y+th, z0, c, m); box(a, b, y, y+th, d, z1, m)
def plant(x, y, z, pot, green, n=16, h=.6, w=.09, lean=.35, k=None):
    q = k or min(1, max(.5, h/.5)); lathe(x, y, [(0, z), (.085*q, z), (.11*q, z+.2*q), (.1*q, z+.2*q), (.09*q, z+.17*q), (0, z+.17*q)], pot); z0 = z; z = z - .17*(1-q)
    for i in range(n):
        a = R.uniform(0, 6.28); L = h*R.uniform(.6, 1); q = lean*R.uniform(.5, 1.3); v = []; k = 9
        for j in range(k+1):
            s = j/k; r = L*q*s**1.5; zz = z + .17 + L*(s - .35*q*s*s*1.6); wd = w*math.sin(min(1, s*1.05+.06)*math.pi)**.8*.5
            cx, cy = x + r*math.cos(a), y + r*math.sin(a); v += [(cx - wd*math.sin(a), cy + wd*math.cos(a), zz), (cx, cy, zz - wd*.35), (cx + wd*math.sin(a), cy - wd*math.cos(a), zz)]
        mesh(v, [f for j in range(k) for f in ((3*j, 3*j+1, 3*j+4, 3*j+3), (3*j+1, 3*j+2, 3*j+5, 3*j+4))], green, True)
def frame(x0, x1, z0, z1, y, fm, pic, t=.035):
    box(x0, x1, y-.03, y, z0, z1, fm, .006); box(x0+t, x1-t, y-.034, y-.03, z0+t, z1-t, mat('#efe7d8')); box(x0+t*2, x1-t*2, y-.037, y-.034, z0+t*2, z1-t*2, pic)
def tree(x, y, h, r, bark, lm, n=5000, leaf=.09, trunk=.16, clumps=9):
    rod((x, y, 0), (x + R.uniform(-.2, .2), y, h*.62), trunk, bark, 14); pts = []
    for _ in range(clumps):
        a = R.uniform(0, 6.28); q = r*R.uniform(.1, .75); c = np.array([x + q*math.cos(a), y + q*math.sin(a), h*R.uniform(.52, 1)]); rr = r*R.uniform(.38, .62)
        rod((x, y, h*.45), tuple(c), trunk*.3, bark, 8); d = N.normal(size=(n//clumps, 3)); d /= np.linalg.norm(d, axis=1)[:, None]; pts.append(c + d*rr*N.uniform(.55, 1, (len(d), 1))**.6*[1, 1, .75])
    leaves(np.concatenate(pts), leaf, lm)
GOLD = mat('#d9b56a', .35, .8)
BOOKS = [mat(c, .65) for c in ('#7c2f2c', '#33456f', '#8d6231', '#3f5a46', '#a8946f', '#5c3550', '#c9b98f', '#2c3540', '#9c4a2c', '#6d7f8c', '#b0803c', '#4a2a24')]
far_stop, far_sky = None, 1
cam_z, fov, stop, exposure, look, sat = 1.40, 34, 2.4, 0, 'AgX - Medium High Contrast', 1.12

# ---------- the sets ----------
def study():
    global LAYER, exposure, stop, far_stop, far_sky
    exposure = .7; stop = 1.45; far_stop = 2.0; far_sky = 1.7
    wood = mat('#6b3f28', .45, noise=.35, nscale=3, stretch=(1, 1, 9)); dark = mat('#4a2c20', .5, noise=.3, nscale=3, stretch=(9, 1, 1)); paint = mat('#4b3431', .8)
    world('#1c2f86', '#4a4aa0', .6); wx0, wx1, wz0, wz1 = .42, 1.42, 1.0, 2.42
    wall(-3.2, 3.2, 0, 3.4, 4, paint, (wx0, wx1, wz0, wz1)); window(wx0, wx1, wz0, wz1, 4.02, wood, 2, 2, .075)
    for a, b, c, d in ((wx0-.13, wx0-.03, wz0-.1, wz1+.12), (wx1+.03, wx1+.13, wz0-.1, wz1+.12), (wx0-.13, wx1+.13, wz1+.03, wz1+.14)): box(a, b, 3.96, 4.0, c, d, wood, .01)
    box(wx0-.18, wx1+.18, 3.82, 4.02, wz0-.09, wz0-.04, wood, .012)
    box(-4, 4, -1, 4.1, -.05, 0, dark)
    # bookcase
    box(-2.6, .27, 3.985, 4.0, 0, 3, dark)
    for x in (-2.6, -1.62, -.68, .25): box(x-.022, x+.022, 3.66, 4, 0, 3, wood, .004)
    for i in range(9):
        z = .12 + i*.345; box(-2.6, .27, 3.665, 4, z-.022, z, wood, .004)
        for a, b in ((-2.57, -1.65), (-1.59, -.71), (-.65, .22)): books(a, b, 3.97, z, .31, BOOKS)
    # desk, lamp, a few things of hers
    box(-2.4, 2.4, 2.55, 3.35, .68, .73, wood, .01)
    lx, ly = -.6 if TALL else -.74, 2.95; brass = mat('#b98a4a', .3, .9)
    lathe(lx, ly, [(0, .73), (.1, .73), (.1, .75), (.03, .775), (.014, .8), (.014, 1.12), (0, 1.12)], brass)
    sh = mat('#ffbe58', .9, emit=1.5); lathe(lx, ly, [(.19, 1.05), (.115, 1.33)], sh); light('POINT', (lx, ly, 1.2), 36, '#ffc478', .09); light('POINT', (lx, ly, 1.4), 11, '#ffbe6c', .08); light('POINT', (lx+.05, 3.4, 1.0), 9, '#ffb45c', .1)
    for i, c in enumerate((1, 0, 6)): box(.86+.01*i, 1.16-.015*i, 2.8, 3.02, .73+i*.04, .768+i*.04, BOOKS[c], .004)
    lathe(1.36, 2.9, [(0, .73), (.04, .73), (.045, .82), (.038, .82), (.034, .74), (0, .74)], mat('#7f93b8', .3))
    ck = mat('#f2e4c8', .5)
    for cx, cy, h in ((-.36, 3.05, .16), (-1.08, 3.1, .12), (-.27, 3.12, .1)): cyl(cx, cy, .73, .73+h, .022, ck); ball(cx, cy, .73+h+.025, .013, mat('#ffb45a', emit=60), 1, 1.8); light('POINT', (cx, cy, .73+h+.04), 1.5, '#ff9a40', .02)
    light('AREA', (1.1, 3.8, 1.8), 3, '#5a78ff', 1, (0, 1, 1.2)); light('AREA', (-.4, .4, 2.9), 30, '#ffc08c', 2, (-.2, 4, 1.3)); light('AREA', (1.2, 1.4, 2.9), 10, '#ffc49a', 1.4, (1.2, 4, 1.4))
    LAYER = far; city([40, 58, 85], -30, 8.5, '#141c48', .3, 7, .7, (1.05, 1.25), tint=[(0, '#ffbe70'), (.4, '#ffdca8'), (.6, '#ff9a5c'), (.72, '#8fb8ff'), (.82, '#ff86a4'), (.92, '#7fe0c0')])

def apartment():
    global LAYER, exposure, stop, far_stop
    exposure = .35; stop = 1.7; far_stop = 2.2
    world('#151c44', '#3a3560', .5); wl = mat('#9c8472', .9); white = mat('#8a705c', .6); oak = mat('#b98a5c', .5, noise=.25, nscale=3, stretch=(9, 1, 1)); fl = mat('#b48a62', .4, noise=.25, nscale=2, stretch=(1, 8, 1))
    box(-4, 4, -1, 4.2, -.05, 0, fl); wall(-3.4, 3.4, 0, 3.6, 4.2, wl, (.28, 1.85, .82, 2.42)); window(.28, 1.85, .82, 2.42, 4.24, white, 3, 1, .07); box(.18, 1.95, 4.05, 4.25, .75, .8, white, .01)
    rodm = mat('#40342c', .4, .6); rod((.0, 4.08, 2.56), (2.2, 4.08, 2.56), .013, rodm); sheer = mat('#a08c7c', .95)
    curtain(-.02, .42, 4.08, .1, 2.55, sheer, 5); curtain(1.62, 2.2, 4.08, .1, 2.55, sheer, 6)
    # sofa
    so = mat('#4f6486', .95, noise=.12, nscale=60); so2 = mat('#5a7092', .95, noise=.12, nscale=60)
    box(-2.1, .35, 3.05, 4.0, .12, .42, so, .06); box(-2.1, .35, 3.72, 4.05, .3, .95, so, .09); box(.2, .45, 3.0, 4.0, .12, .68, so, .08)
    for x in (-1.75, -.98, -.21): box(x-.37, x+.37, 3.0, 3.75, .4, .57, so2, .07); box(x-.36, x+.36, 3.55, 3.8, .5, 1.02, so2, .1)
    for x, c, r in ((-1.12, '#d9a441', .3), (-.72, '#c9b498', -.25), (.0, '#b3563f', .2)): o = box(x-.19, x+.19, 3.42, 3.56, .58, .96, mat(c, .95), .06); o.rotation_euler = (-.25, r*.4, r)
    # pictures: her taste runs to old European painting, so quiet landscapes in frames
    def land(a, b, c):
        m = mat(b); t = m.node_tree; tc = t.nodes.new('ShaderNodeTexCoord'); sp = t.nodes.new('ShaderNodeSeparateXYZ'); r = t.nodes.new('ShaderNodeValToRGB'); n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 7
        ad = t.nodes.new('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = .35; t.links.new(tc.outputs['Generated'], sp.inputs[0]); t.links.new(tc.outputs['Generated'], n.inputs['Vector']); t.links.new(n.outputs[0], ad.inputs[0]); t.links.new(sp.outputs[2], ad.inputs[2])
        e = r.color_ramp.elements; e[0].position = .35; e[0].color = (*lin(c), 1); e[1].position = .95; e[1].color = (*lin(a), 1); k = e.new(.6); k.color = (*lin(b), 1); t.links.new(ad.outputs[0], r.inputs[0]); t.links.new(r.outputs[0], t.nodes['Principled BSDF'].inputs['Base Color']); return m
    gf = mat('#a77b3c', .4, .6); frame(-2.3, -1.5, 1.42, 1.98, 4.19, gf, land('#e9c98f', '#8aa0a8', '#3d4a34')); frame(-.56, -.16, 1.6, 2.14, 4.19, mat('#4a3424', .5), land('#c4d2e2', '#a58a72', '#5c3a34')); frame(-.56, -.16, 1.26, 1.52, 4.19, mat('#4a3424', .5), land('#f0d8b0', '#c08068', '#42405c'))
    # floor lamp, plant, side table
    fx = -.82 if TALL else -1.08; cyl(fx, 3.98, 0, 1.55, .012, rodm); lathe(fx, 3.9, [(.2, 1.42), (.13, 1.74)], mat('#ffca78', .9, emit=2.2)); light('POINT', (fx, 3.84, 1.58), 30, '#ffc07a', .12); light('POINT', (fx, 3.5, 1.9), 14, '#ffbe7c', .15)
    plant(1.12, 3.45, .5, mat('#d8cfc0', .7), mat('#3f7a48', .45), 20, .85, .13, .45); box(.86, 1.38, 3.2, 3.7, .46, .5, oak, .01)
    for a in (.89, 1.35):
        for b in (3.23, 3.67): rod((a, b, 0), (a, b, .46), .014, oak)
    light('AREA', (1.1, 4.0, 1.8), 4, '#6a86ff', 1, (0, 1, .9)); light('AREA', (0, .3, 2.8), 9, '#ffc9a0', 2.5, (0, 4, 1)); light('POINT', (1.5, 3.2, .9), 3, '#ffb070', .1)
    LAYER = far; box(-900, 900, 900, 901, -1, 1, white)

def kitchen():
    global LAYER, exposure, stop, far_stop
    exposure = .3; stop = 1.8; far_stop = 2.2
    world('#151c44', '#3a3560', .5); wl = mat('#a08a76', .85); cab = mat('#3f5a56', .5); cab2 = mat('#48655f', .5); top = mat('#a89480', .3, noise=.08, nscale=12); oak = mat('#b5834f', .5, noise=.3, nscale=3, stretch=(9, 1, 1)); steel = mat('#c9ccd0', .25, 1); brass = mat('#c69a52', .3, .9)
    hx0, hx1, hz0, hz1 = .42, 1.6, 1.12, 2.25; Y = 4.0
    wall(-3.2, 3.2, 0, 3.6, Y, wl, (hx0, hx1, hz0, hz1)); window(hx0, hx1, hz0, hz1, Y+.03, mat('#7a6250', .6), 2, 2, .06); box(hx0-.08, hx1+.08, Y-.14, Y+.02, hz0-.05, hz0-.01, oak, .008)
    box(-4, 4, -1, 4.1, -.05, 0, mat('#c9a57c', .4, noise=.2, nscale=2, stretch=(1, 8, 1)))
    # tiles
    ti = [mat(c, .18) for c in ('#b8a892', '#ab9c88', '#bfae98', '#a59a88')]
    x = -2.4
    for r in range(7):
        z = .955 + r*.078; x = -2.4 - (r % 2)*.08
        while x < 2.4:
            if not (x+.156 > hx0-.05 and x < hx1+.05 and z+.075 > hz0-.05): box(x, x+.156, Y-.012, Y, z, z+.074, ti[R.randrange(4)], .003)
            x += .16
    # lower cabinets, counter
    box(-2.6, 2.6, 3.42, 4, .1, .9, cab)
    for i in range(9): a = -2.6 + i*.58; box(a+.012, a+.568, 3.395, 3.42, .14, .7, cab2, .01); box(a+.012, a+.568, 3.395, 3.42, .72, .88, cab2, .01); rod((a+.2, 3.375, .8), (a+.38, 3.375, .8), .007, brass)
    box(-2.65, 2.65, 3.37, 4, .9, .945, top, .008)
    # open shelves with mugs, bowls and tea tins
    mugs = [mat(c, .3) for c in ('#e8b9a6', '#7f9fc4', '#f3ead9', '#c96f4a', '#94ab8c', '#3f5f8a')]
    for z in (1.62, 2.02):
        box(-1.95, .12, 3.76, 4, z-.03, z, oak, .005); xx = -1.88
        for b in (-1.7, -.1): box(b-.01, b+.01, 3.8, 4, z-.12, z-.03, brass)
        while xx < .02:
            k = R.random(); m = mugs[R.randrange(6)]
            if k < .4: lathe(xx+.05, 3.87, [(0, z), (.038, z), (.043, z+.095), (.037, z+.095), (.034, z+.01), (0, z+.01)], m); xx += .115
            elif k < .62:
                for j in range(3): lathe(xx+.08, 3.88, [(0, z+j*.03), (.035, z+j*.03), (.08, z+j*.03+.05), (.074, z+j*.03+.05), (0, z+j*.03+.012)], m)
                xx += .18
            elif k < .85: cyl(xx+.05, 3.88, z, z+.17, .046, m); cyl(xx+.05, 3.88, z+.17, z+.195, .047, oak); xx += .115
            else: plant(xx+.09, 3.87, z-.02, mat('#d8cfc0', .7), mat('#5f9a55', .5), 14, .2, .05, .8); xx += .22
    # range hood side, kettle, board, fruit, plant on the sill
    lathe(-.95, 3.7, [(0, .945), (.09, .945), (.1, .99), (.075, 1.08), (.03, 1.12), (0, 1.12)], mat('#b8452f', .25)); rod((-.87, 3.7, 1.02), (-.79, 3.7, 1.1), .012, mat('#b8452f', .25)); rod((-1.02, 3.7, 1.17), (-.88, 3.7, 1.17), .011, oak); rod((-1.02, 3.7, 1.08), (-1.02, 3.7, 1.17), .006, steel); rod((-.88, 3.7, 1.08), (-.88, 3.7, 1.17), .006, steel)
    for x, h, m in ((-1.42, .36, oak), (-1.28, .29, mat('#8a5a34', .5))): o = box(x-.12, x+.12, 3.9, 3.92, .945, .945+h, m, .008); o.rotation_euler[0] = -.12
    lathe(.62, 3.62, [(0, .945), (.05, .945), (.13, 1.02), (.122, 1.02), (0, .965)], mat('#efe6d6', .4))
    for i in range(7): ball(.62 + .055*math.cos(i*1.05)*(i > 0), 3.62 + .055*math.sin(i*1.05)*(i > 0), 1.02 + (.045 if i == 0 else 0), .037, mat(('#e8892c', '#e9b23a', '#d8582f')[i % 3], .5))
    plant(1.42, 3.92, hz0-.02, mat('#c2714a', .8), mat('#5b9650', .5), 26, .24, .05, .8); plant(.62, 3.92, hz0-.02, mat('#e9dfcf', .8), mat('#6da25c', .5), 22, .19, .045, .9)
    # tap
    rod((1.02, 3.86, .945), (1.02, 3.86, 1.22), .012, brass); rod((1.02, 3.86, 1.22), (1.02, 3.68, 1.24), .012, brass); rod((1.02, 3.68, 1.24), (1.02, 3.68, 1.18), .012, brass)
    # pendant lamps
    for x in ((-.72, 1.5) if TALL else (-.88, 1.5)): rod((x, 3.0, 2.3), (x, 3.0, 3), .005, mat('#333333')); lathe(x, 3.0, [(.16, 1.88), (.13, 2.0), (.03, 2.06)], mat('#ffc878', .8, emit=1.8)); light('POINT', (x, 3.0, 1.86), 20, '#ffc07a', .1)
    light('AREA', (1.0, 3.9, 1.7), 3, '#6a86ff', .8, (0, 1, .9)); light('AREA', (0, .2, 2.8), 22, '#ffc9a0', 2.5, (0, 4, .8))
    for x in (-1.5, -.9, -.3): light('AREA', (x, 3.84, 1.58), 2.2, '#ffbe78', .3, (x, 3.8, .9))
    LAYER = far; box(-900, 900, 900, 901, -1, 1, wl)

def beach():
    global LAYER, exposure, cam_z, stop
    exposure = .3; stop = 2.0
    world('#26316f', '#e88a72', .75, .5, .5, 2.0, '#a86a92'); LAYER = far
    sand = mat('#a88468', .95, noise=.12, nscale=14); n = 90
    v = [(-14 + 28*i/n, 1.2 + 11*j/n, .035*math.sin(i*.55+j*.3)*math.cos(j*.45) + .02*R.random() - max(0, (j/n-.72))*1.1) for j in range(n+1) for i in range(n+1)]
    mesh(v, [(j*(n+1)+i, j*(n+1)+i+1, (j+1)*(n+1)+i+1, (j+1)*(n+1)+i) for j in range(n) for i in range(n)], sand, True)
    sea = mat('#2aa6bd', .12); t = sea.node_tree; b = t.nodes['Principled BSDF']; g = t.nodes.new('ShaderNodeNewGeometry'); sp = t.nodes.new('ShaderNodeSeparateXYZ'); mr = t.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value = 8.5; mr.inputs[2].default_value = 60; r = t.nodes.new('ShaderNodeValToRGB')
    t.links.new(g.outputs[0], sp.inputs[0]); t.links.new(sp.outputs[1], mr.inputs[0]); t.links.new(mr.outputs[0], r.inputs[0]); e = r.color_ramp.elements; e[0].color = (*lin('#8a88a8'), 1); e[1].color = (*lin('#27376e'), 1); k = e.new(.18); k.color = (*lin('#4d5f94'), 1); t.links.new(r.outputs[0], b.inputs['Base Color'])
    no = t.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 1.1; no.inputs['Detail'].default_value = 5; mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.6, 2.2, 1); bu = t.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = .5; t.links.new(g.outputs[0], mp.inputs[0]); t.links.new(mp.outputs[0], no.inputs['Vector']); t.links.new(no.outputs[0], bu.inputs['Height']); t.links.new(bu.outputs[0], b.inputs['Normal'])
    mesh([(-600, 8, -.06), (600, 8, -.06), (600, 1500, -.06), (-600, 1500, -.06)], [(0, 1, 2, 3)], sea)
    foam = mat('#d8c0c8', .9)
    for y0, w in ((9.5, .22), (10.9, .13), (14, .16), (19, .2)):
        p = R.random()*6; mesh([q for i in range(121) for q in ((-16+i*.27, y0 + .3*math.sin(i*.16+p) + .1*math.sin(i*.5+p), -.03), (-16+i*.27, y0 + w*(1+.6*math.sin(i*.33+p)) + .3*math.sin(i*.16+p) + .1*math.sin(i*.5+p), -.03))], [(2*i, 2*i+2, 2*i+3, 2*i+1) for i in range(120)], foam)
    hill = mat('#3f3f6a', .9, noise=.3); mesh([(20 + i*4, 300, -.1) for i in range(41)] + [(20 + i*4, 300, 13*math.sin(i/40*math.pi)**.7*(1+.25*math.sin(i*.6)) - .1) for i in range(41)], [(i, i+1, 42+i, 41+i) for i in range(40)], hill)
    # parasol, chair and towel
    LAYER = near; wd = mat('#b98a5c', .6); px, py = 1.32, 4.4
    rod((px, py, -.1), (px+.1, py, 2.1), .022, mat('#f3ead8', .5)); K = 16; A = [mat('#f7f1e4', .9), mat('#e8705a', .9)]
    for s in range(K):
        a0, a1 = s*2*math.pi/K, (s+1)*2*math.pi/K; v = []
        for q in range(7): rr = 1.0*q/6; zz = 2.12 - .42*(q/6)**1.8; v += [(px+.1+rr*math.cos(a), py+rr*math.sin(a), zz) for a in (a0, a1)]
        mesh(v, [(2*q, 2*q+1, 2*q+3, 2*q+2) for q in range(6)], A[s % 2], True)
    for x in (.98, 1.52): rod((x, 4.1, 0), (x, 5.0, .72), .02, wd); rod((x, 4.9, 0), (x, 4.0, .42), .02, wd)
    mesh([(.98, 4.05, .4), (1.52, 4.05, .4), (1.52, 4.45, .27), (.98, 4.45, .27), (1.52, 4.98, .72), (.98, 4.98, .72)], [(0, 1, 2, 3), (3, 2, 4, 5)], mat('#5f9fc4', .9), True)
    # palm on the left
    tr = mat('#8d6d4c', .9, noise=.3, nscale=20); pr = [(-2.0, 5.6, 0), (-1.95, 5.6, .8), (-1.8, 5.6, 1.6), (-1.55, 5.6, 2.45)]
    for a, b_ in zip(pr, pr[1:]): rod(a, b_, .085, tr, 14)
    pg = mat('#4f9a4a', .5); hx = Vector(pr[-1])
    for i in range(15):
        a = i*2*math.pi/15 + R.uniform(-.1, .1); L = R.uniform(1.2, 1.6); up = R.uniform(.15, .55); v = []; f = []
        for j in range(26):
            s = j/25; c = hx + Vector((math.cos(a)*L*s, math.sin(a)*L*s, up*s*1.6 - 1.25*s*s)); w = .3*math.sin((s*.93+.07)*math.pi)**.6
            for sd in (-1, 1): k = len(v); si = Vector((-math.sin(a), math.cos(a), 0))*sd; di = Vector((math.cos(a), math.sin(a), 0)); v += [tuple(c), tuple(c + di*.045), tuple(c + si*w + di*.12 + Vector((0, 0, -w*.55)))]; f.append((k, k+1, k+2))
        mesh(v, f, pg)
    light('SUN', (-3, 9, 2.2), .8, '#ff9a60', .1, (0, 4, 0)); light('AREA', (0, .3, 3), 12, '#e8b0b8', 3, (0, 5, 0))
    glow = mat('#ffc878', emit=7)
    for x, y, h in ((-.98 if not TALL else -.8, 4.0, .34), (-1.3, 4.5, .26), (1.0, 5.4, .3), (-.6, 6.6, .26), (.5, 7.0, .24)): cyl(x, y, .03, h, .085, glow); light('POINT', (x, y-.12, h+.1), 9, '#ffb060', .08)
    P = [(-1.55 + 2.85*s/12, 5.4 - .9*s/12, 2.2 - .1*s/12 - .8*(s/12)*(1-s/12)) for s in range(13)]
    for a, b_ in zip(P, P[1:]): rod(a, b_, .005, wd, 5)
    for p in P[1:-1]: ball(p[0], p[1], p[2]-.05, .03, glow); light('POINT', (p[0], p[1]-.05, p[2]-.08), 1, '#ffb060', .03)

def cityscape():
    global LAYER, exposure, stop, far_stop
    exposure = .35; stop = 1.8; far_stop = 2.4; world('#33459a', '#ff9d6e', 1, .6, .5, 2.4, '#ffb39a')
    LAYER = far; box(-900, 900, 900, 901, -1, 1, mat('#222222'))
    LAYER = near; deck = mat('#7a5a44', .6, noise=.3, nscale=3, stretch=(8, 1, 1)); iron = mat('#2a2830', .4, .7); 
    for i in range(14): box(-4, 4, 2+i*.2, 2.19+i*.2, -.04, 0, deck, .004)
    box(-4, 4, 4.55, 4.62, 1.0, 1.05, iron, .01); box(-4, 4, 4.57, 4.6, .1, .13, iron)
    for i in range(54): x = -4 + i*.15; rod((x, 4.585, .1), (x, 4.585, 1.0), .008, iron)
    # string lights across the terrace
    bulb = mat('#ffc27a', emit=9); wire = mat('#1c1a20')
    for (ax, ay, az), (bx, by, bz), sag in (((-2.6, 3.4, 2.62), (.4, 4.6, 2.5), .32), ((.4, 4.6, 2.5), (2.8, 3.4, 2.66), .28)):
        P = [(ax+(bx-ax)*s/13, ay+(by-ay)*s/13, az+(bz-az)*s/13 - sag*4*(s/13)*(1-s/13)) for s in range(14)]
        for a, b in zip(P, P[1:]): rod(a, b, .004, wire, 5)
        for p in P[1:]: ball(p[0], p[1], p[2]-.05, .026, bulb); light('POINT', (p[0], p[1], p[2]-.05), .7, '#ffb060', .03)
    # planter boxes and a low lantern table
    pb = mat('#6b4a38', .7); gm = mat('#4f7a4a', .7, noise=.3); fl = mat('#f0a8b8', .7)
    for x0, x1 in ((-2.3, -.75), (.95, 2.3)):
        box(x0, x1, 4.1, 4.42, 0, .5, pb, .012); q = N.uniform([x0+.05, 4.12, .48], [x1-.05, 4.42, .95], (2600, 3)); q[:, 2] = .48 + (q[:, 2]-.48)*N.uniform(.3, 1, 2600); leaves(q, .05, gm); leaves(q[:160]+[0, -.02, .05], .035, fl)
    box(-1.55, -.95, 3.1, 3.6, .55, .59, deck, .01); lathe(-1.18, 3.35, [(0, .59), (.075, .59), (.075, .61), (.07, .62), (.07, .8), (.075, .82), (0, .87)], mat('#ffcf8a', emit=3)); light('POINT', (-1.18, 3.2, .9), 6, '#ffa552', .06)
    light('AREA', (0, .3, 2.6), 9, '#ffb48a', 2.2, (0, 4, .8)); light('AREA', (3, 8, 3), 60, '#ff9a78', 4, (0, 3, 1))

def park():
    global LAYER, exposure, stop
    exposure = .45; stop = 1.9; world('#2a3a7c', '#d98a8a', .55, .5, .5, 2.2, '#b88aa8'); LAYER = far
    gr = mat('#4f7448', .95, noise=.3, nscale=3); mesh([(-60, 1, 0), (60, 1, 0), (60, 90, 0), (-60, 90, 0)], [(0, 1, 2, 3)], gr)
    P = [(2.6*math.sin(y*.17)*.55 - .1, y) for y in np.arange(1, 34, .8)]; mesh([q for x, y in P for q in ((x-.85, y, .012), (x+.85, y, .012))], [(2*i, 2*i+1, 2*i+3, 2*i+2) for i in range(len(P)-1)], mat('#a08c78', .95, noise=.12, nscale=9))
    q = N.uniform([-9, 2.5, 0], [9, 16, .09], (42000, 3)); q = q[np.abs(q[:, 0] - (2.6*np.sin(q[:, 1]*.17)*.55-.1)) > .85]; leaves(q, .05, mat('#5a8250', .8, noise=.3), 3)
    bark = mat('#6f5440', .9, noise=.3, nscale=14); gs = [mat(c, .7, noise=.35, nscale=2) for c in ('#3f6b48', '#4f7a4e', '#345c46', '#5f8854')]; pk = mat('#f3b6c6', .8, noise=.15, nscale=2)
    for x, y, h, r in ((-6.5, 15, 5.5, 2.4), (-3.6, 19, 6, 2.6), (3.2, 20, 5.6, 2.3), (7, 15, 5.8, 2.5), (-9.5, 22, 7, 3), (10, 24, 7, 3), (.4, 29, 7, 3.1), (-5.6, 31, 8, 3.4), (6.2, 32, 8, 3.4)): tree(x, y, h, r, bark, gs[R.randrange(4)], 7000, .16)
    for x in np.arange(-20, 21, 2.6): leaves(np.array([x, 42, 2.4]) + N.normal(size=(1600, 3))*[1.6, 1, 1.9], .32, gs[R.randrange(4)])
    LAYER = near; tree(-2.5, 6.3, 4.4, 1.9, bark, pk, 15000, .075, .17, 13)
    leaves(np.stack([N.uniform(-4, 1.4, 420), N.uniform(3.4, 8, 420), np.full(420, .025)], 1), .035, pk)
    # bench and lamp post
    wd = mat('#a8703f', .6, noise=.25, nscale=4, stretch=(8, 1, 1)); iron = mat('#2c3a36', .45, .6)
    for i in range(4): box(.72, 2.1, 4.5+i*.11, 4.59+i*.11, .44, .47, wd, .008)
    for i in range(4): box(.72, 2.1, 4.97+i*.025, 5.0+i*.025, .56+i*.11, .65+i*.11, wd, .008)
    for x in (.84, 1.98): rod((x, 4.52, 0), (x, 4.52, .44), .02, iron); rod((x, 4.95, 0), (x, 5.06, 1.0), .02, iron); rod((x, 4.5, .44), (x, 4.95, .44), .018, iron); rod((x, 4.5, .66), (x, 5.0, .68), .018, iron); rod((x, 4.52, .44), (x, 4.52, .66), .016, iron)
    lathe(1.75, 6.2, [(0, 0), (.1, 0), (.1, .1), (.05, .2), (.035, .3), (.03, 2.35), (.06, 2.4), (.09, 2.44)], iron); lathe(1.75, 6.2, [(.075, 2.44), (.13, 2.72), (0, 2.72)], mat('#ffd08a', .3, emit=6)); lathe(1.75, 6.2, [(.16, 2.72), (.05, 2.84), (0, 2.9)], iron)
    light('SUN', (-3, -6, 8), .55, '#9fb0ff', .1, (0, 6, 0)); light('POINT', (1.75, 6.0, 2.5), 70, '#ffbe78', .1); light('AREA', (0, .3, 3), 10, '#ffc098', 3, (0, 5, 0))
    glow = mat('#ffc878', emit=9)
    for k in range(26):
        a = R.uniform(0, 6.28); p = (-2.3 + R.uniform(0, 1.75), 4.9 + R.uniform(-.4, .6), R.uniform(1.75, 3.5)); ball(*p, .026, glow)
    for p in ((-1.7, 4.7, 2.2), (-1.4, 5.0, 2.9)): light('POINT', p, 14, '#ffb468', .2)
    LAYER = far
    for x, y in ((-1.6, 13), (2.4, 17), (-4.2, 21), (4.6, 26), (.6, 25)): cyl(x, y, 0, 2.3, .04, iron); ball(x, y, 2.5, .17, glow); light('POINT', (x, y-.3, 2.5), 160, '#ffb468', .15)

globals()[room]()

# ---------- camera and render ----------
cd = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', cd); S.collection.objects.link(cam); S.camera = cam; cam.location = (0, 0, cam_z); cam.rotation_euler = (math.pi/2, 0, 0)
cd.sensor_fit = 'VERTICAL'; cd.sensor_height = 24; cd.angle = 2*math.atan(math.tan(math.radians(fov/2))*(1.25 if TALL else 1)); cd.clip_end = 3000; cd.dof.use_dof = True; cd.dof.focus_distance = 1.5; cd.dof.aperture_fstop = stop
S.render.engine = 'CYCLES'; c = S.cycles; c.device = 'CPU'; c.samples = spp; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 6; c.sample_clamp_indirect = 6; c.caustics_reflective = c.caustics_refractive = False; c.use_adaptive_sampling = False; c.transparent_max_bounces = 12
S.render.resolution_x, S.render.resolution_y = (1280, 1600) if TALL else (1600, 1280); S.render.resolution_percentage = int(scale*100); S.view_settings.view_transform = 'AgX'; S.view_settings.look = look; S.view_settings.exposure = exposure
S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGBA'
for name, show, hide in (('far', far, near), ('near', near, far)):
    for o in show: o.visible_camera = True
    for o in hide: o.visible_camera = False
    cd.dof.aperture_fstop = (far_stop or stop) if name == 'far' else stop; S.world.node_tree.nodes['Background'].inputs[1].default_value *= far_sky if name == 'far' else 1/far_sky; S.render.film_transparent = name == 'near'; S.render.filepath = os.path.join(out, f'{room}{"-tall" if TALL else ""}-{name}.png'); bpy.ops.render.render(write_still=True)
