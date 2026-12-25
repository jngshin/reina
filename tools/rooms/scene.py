"""True-size rooms behind Reina. python scene.py <room> <out.png> <width> [ref] [samples]. Metres, camera at x=0, z=1.28, level, looking along +y.
She stands 1.9 m from the camera. An upright video shows the middle 0.24 x distance in width; the whole picture shows 0.565 x distance.
Beside her face only things about 1.3 m to 2.3 m high can be seen, so the lamp, window and best details belong there."""
import bpy, sys, math, random
EYE = 1.28; L, out, W = sys.argv[1], sys.argv[2], int(sys.argv[3]); ref = 'ref' in sys.argv; DAY = L.endswith('-day'); L = L.replace('-day', '') # apartment-day, kitchen-day and park-day: the same places in daylight, with no lamps
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; R = random.Random(5); mats = {}
def mat(c, rough=.6, em=0):
    k = (c, rough, em)
    if k not in mats:
        m = bpy.data.materials.new('m'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = rough
        if em: b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = em
        mats[k] = m
    return mats[k]
def box(x0, x1, y0, y1, z0, z1, m, bev=.004, par=None, rot=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=((x0+x1)/2, (y0+y1)/2, (z0+z1)/2)); o = bpy.context.object; o.scale = (x1-x0, y1-y0, z1-z0); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bev: b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = 2
    o.data.materials.append(m)
    if rot: o.rotation_euler = rot
    if par: o.parent = par
    return o
def cyl(x, y, z0, z1, r, m, r2=None, par=None):
    bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=r, radius2=r if r2 is None else r2, depth=z1-z0, location=(x, y, (z0+z1)/2)); o = bpy.context.object; o.data.materials.append(m); bpy.ops.object.shade_smooth()
    if par: o.parent = par
    return o
def light(x, y, z, w, r=.06, c=(1, .62, .3)):
    d = bpy.data.lights.new('l', 'POINT'); d.energy = w; d.color = c; d.shadow_soft_size = r; o = bpy.data.objects.new('l', d); o.location = (x, y, z); S.collection.objects.link(o)
WOOD = mat((.13, .055, .025), .45); DARK = mat((.05, .022, .012), .5); WALL = mat((.085, .085, .075), .9); BRASS = mat((.45, .27, .09), .3); PAPER = mat((.62, .53, .38), .8)
COL = [mat(c, .55) for c in [(.24, .045, .03), (.05, .09, .06), (.035, .055, .11), (.28, .15, .05), (.33, .26, .16), (.13, .035, .05), (.09, .05, .03), (.07, .11, .1), (.2, .07, .03)]]
def books(x, end, y, z, lim, par=None):
    "a row of real books: 19 to 29 cm tall, 2 to 5 cm thick"
    while x < end-.03:
        if R.random() < .07: # a gap with a flat stack
            w = R.uniform(.17, .23)
            if x+w > end: break
            q = z
            for _ in range(R.randint(2, 4)): t = R.uniform(.022, .04); box(x+R.uniform(0, .02), x+w-R.uniform(0, .02), y+.01, y+.17, q, q+t, R.choice(COL), .003, par); q += t
            x += w+.012; continue
        t = R.uniform(.018, .048); h = min(lim, R.uniform(.19, .29)); d = R.uniform(.14, .19); c = R.choice(COL); box(x, x+t, y+R.uniform(0, .015), y+d, z, z+h, c, .004, par)
        if R.random() < .6: box(x+.001, x+t-.001, y-.001, y+.01, z+h*.78, z+h*.8, BRASS, 0, par)
        x += t+R.uniform(.0005, .003)
def shelf(x0, x1, y, z0=0, z1=2.75, cols=2, par=None, gap=.335):
    "bookcase, front edge at y, 30 cm deep"
    box(x0, x1, y+.28, y+.3, z0, z1, DARK, 0, par); w = (x1-x0)/cols
    for i in range(cols+1): box(x0+i*w-.016, x0+i*w+.016, y, y+.3, z0, z1, WOOD, .004, par)
    z = z0+.1
    while z < z1:
        box(x0, x1, y, y+.3, z-.025, z, WOOD, .004, par)
        for i in range(cols): books(x0+i*w+.022, x0+(i+1)*w-.02-R.choice([0, 0, .1, .2]), y+.03, z, gap-.05, par)
        z += gap
def lamp(x, y, z, k=1, w=30):
    "table lamp: 52 cm tall, shade 32 cm across at the bottom"
    cyl(x, y, z, z+.025, .075, BRASS); cyl(x, y, z+.025, z+.30, .022, BRASS, .012); cyl(x, y, z+.05, z+.13, .045, BRASS, .02); sh = cyl(x, y, z+.29, z+.52, .16, mat((1, .55, .22), .9, 2.6), .1); sh.visible_shadow = False; light(x, y, z+.4, w)
def window(x0, x1, y, z0, z1, n, m, sky=True):
    f = mat((.045, .03, .022), .5); t = .045
    for i in range(n+1): q = x0+(x1-x0)*i/n; box(q-t/2, q+t/2, y-.03, y+.03, z0, z1, f)
    for i in range(m+1): q = z0+(z1-z0)*i/m; box(x0, x1, y-.03, y+.03, q-t/2, q+t/2, f)
    box(x0-.08, x1+.08, y-.14, y+.02, z0-.05, z0-.01, f)
def wall_with_hole(y, x0, x1, z0, z1): box(-5, x0, y, y+.1, 0, 3.2, WALL, 0); box(x1, 5, y, y+.1, 0, 3.2, WALL, 0); box(x0, x1, y, y+.1, 0, z0, WALL, 0); box(x0, x1, y, y+.1, z1, 3.2, WALL, 0)
def city(y=60, rise=(-6, 4.5)):
    "rise: how far the roofs sit below or above her eye level, in metres at that distance"
    bpy.ops.mesh.primitive_plane_add(size=400, location=(0, y+40, 0), rotation=(math.pi/2, 0, 0)); o = bpy.context.object; m = bpy.data.materials.new('sky'); m.use_nodes = True; n = m.node_tree.nodes; n.clear(); e = n.new('ShaderNodeEmission'); g = n.new('ShaderNodeValToRGB'); c = n.new('ShaderNodeTexCoord'); s = n.new('ShaderNodeSeparateXYZ'); u = n.new('ShaderNodeOutputMaterial'); ma = n.new('ShaderNodeMapRange'); ma.inputs[1].default_value = .47; ma.inputs[2].default_value = .58
    l = m.node_tree.links; l.new(c.outputs['Generated'], s.inputs[0]); l.new(s.outputs[1], ma.inputs[0]); l.new(ma.outputs[0], g.inputs[0]); l.new(g.outputs[0], e.inputs[0]); l.new(e.outputs[0], u.inputs[0]); g.color_ramp.elements[0].color = (.022, .034, .10, 1); g.color_ramp.elements[1].color = (.005, .009, .035, 1); o.data.materials.append(m); o.visible_shadow = False; o.visible_diffuse = False
    x = -45; b = mat((.006, .009, .024), 1)
    while x < 45:
        w = R.uniform(4, 9); t = 1.28+R.uniform(*rise); box(x, x+w, y+R.uniform(0, 6), y+12, -60, t, b, 0)
        for _ in range(int(w*2)): p, q = x+R.uniform(.4, w-.8), t-R.uniform(.8, 14); box(p, p+.35, y-.05, y-.01, q, q+.5, mat((1, .6, .25), 1, R.choice([.6, 1.2, 2.2])), 0)
        x += w*R.uniform(.9, 1.3)
def floor(): box(-5, 5, -1, 8, -.05, 0, DARK, 0)
def desk(x0, x1, y0, y1, z=.75):
    box(x0, x1, y0, y1, z-.035, z, WOOD, .006); box(x0+.04, x1-.04, y0+.04, y1-.02, z-.15, z-.035, WOOD); [box(a, a+.05, b, b+.05, 0, z-.15, WOOD) for a in (x0+.04, x1-.09) for b in (y0+.04, y1-.07)]
def frame(x0, x1, y, z0, z1): box(x0, x1, y-.025, y, z0, z1, BRASS, .006); box(x0+.03, x1-.03, y-.028, y-.02, z0+.03, z1-.03, mat((.06, .075, .06), .7), 0)
def curtain(x0, x1, y, z1, c=(.10, .035, .03)):
    n = int((x1-x0)/.055)
    for i in range(n): cyl(x0+(i+.5)*(x1-x0)/n, y+.012*(i%2), .02, z1, .036, mat(c, .95))

def person(): p = mat((.05, .06, .15), .9); cyl(0, 1.9, 0, 1.25, .2, p, .17); bpy.ops.mesh.primitive_uv_sphere_add(radius=.115, location=(0, 1.9, 1.46)); bpy.context.object.data.materials.append(p); box(-.13, .13, 1.92, 1.98, .95, 1.5, p)
def candle(x, y, z, h=.14, r=.013):
    cyl(x, y, z, z+h, r, mat((.75, .6, .4), .6, .25)); bpy.ops.mesh.primitive_uv_sphere_add(radius=.011, location=(x, y, z+h+.022)); o = bpy.context.object; o.scale = (.8, .8, 2.1); o.data.materials.append(mat((1, .6, .22), 1, 14)); o.visible_shadow = False; light(x, y, z+h+.04, 1.6, .02)
def floorlamp(x, y, top=1.62, w=30, r=.17):
    cyl(x, y, 0, .03, .14, BRASS); cyl(x, y, .03, top-.2, .012, BRASS); sh = cyl(x, y, top-.25, top, r, mat((1, .58, .26), .9, 2.2), r*.62); sh.visible_shadow = False; light(x, y, top-.13, w)
def ball(x, y, z, r, m, sq=1, shadow=True):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=(x, y, z), segments=40, ring_count=24); o = bpy.context.object; o.scale = (1, 1, sq); o.data.materials.append(m); bpy.ops.object.shade_smooth(); o.visible_shadow = shadow; return o
def tube(pts, r, m, r2=None):
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 4; q = c.splines.new('POLY'); q.points.add(len(pts)-1)
    for i, a in enumerate(pts): q.points[i].co = (*a, 1); q.points[i].radius = 1 if r2 is None else 1+(r2/r-1)*i/(len(pts)-1)
    o = bpy.data.objects.new('t', c); S.collection.objects.link(o); c.materials.append(m)
def leaves(x, y, z, rad, n, m, size=.05, sq=1):
    "a loose cloud of small leaves"
    V, F = [], []
    from mathutils import Vector, Euler
    for i in range(n):
        d = Vector((R.gauss(0, 1), R.gauss(0, 1), R.gauss(0, 1))).normalized()*rad*R.random()**.4; e = Euler([R.uniform(0, 6.3) for _ in range(3)]); a = size*R.uniform(.6, 1.3); k = len(V)
        for u, v in ((-1, 0), (0, -.45), (1, 0), (0, .45)): w = Vector((u*a, v*a, 0)); w.rotate(e); V.append((x+d.x+w.x, y+d.y+w.y, z+d.z*sq+w.z))
        F.append((k, k+1, k+2, k+3))
    me = bpy.data.meshes.new('l'); me.from_pydata(V, [], F); o = bpy.data.objects.new('l', me); S.collection.objects.link(o); me.materials.append(m)
def plant(x, y, z, h, r, m=None, pot=(.35, .14, .07)):
    cyl(x, y, z, z+h*.35, r*.42, mat(pot, .8), r*.55); leaves(x, y, z+h*.7, r, 90, m or mat((.05, .16, .05), .6), .07, h/r*.32)
def skyplane(stops, y=300):
    "sky seen past everything: stops are (height above eye level as a share of the distance, colour)"
    bpy.ops.mesh.primitive_plane_add(size=2*y, location=(0, y, EYE), rotation=(math.pi/2, 0, 0)); o = bpy.context.object; m = bpy.data.materials.new('sky'); m.use_nodes = True; n = m.node_tree.nodes; n.clear(); e = n.new('ShaderNodeEmission'); g = n.new('ShaderNodeValToRGB'); c = n.new('ShaderNodeTexCoord'); q = n.new('ShaderNodeSeparateXYZ'); u = n.new('ShaderNodeOutputMaterial'); ma = n.new('ShaderNodeMapRange'); lo, hi = stops[0][0], stops[-1][0]; ma.inputs[1].default_value = .5+lo/2; ma.inputs[2].default_value = .5+hi/2
    l = m.node_tree.links; l.new(c.outputs['Generated'], q.inputs[0]); l.new(q.outputs[1], ma.inputs[0]); l.new(ma.outputs[0], g.inputs[0]); l.new(g.outputs[0], e.inputs[0]); l.new(e.outputs[0], u.inputs[0]); el = g.color_ramp.elements; el[0].position = 0; el[0].color = (*stops[0][1], 1); el[1].position = 1; el[1].color = (*stops[-1][1], 1)
    for a, k in stops[1:-1]: t = el.new((a-lo)/(hi-lo)); t.color = (*k, 1)
    o.data.materials.append(m); o.visible_shadow = False
def towers(y, n, lo, hi, w, c, k=.5, spread=.33, pane=.011, em=0):
    "a row of buildings; k = how many windows are lit"
    b = mat(c, 1, em)
    for i in range(n):
        x = (i/(n-1)*2-1)*spread*y+R.uniform(-1, 1)*w*.4; ww = w*R.uniform(.7, 1.4); t = 1.28+R.uniform(lo, hi)*y; box(x-ww/2, x+ww/2, y, y+w, -80, t, b, 0); u = y*pane; q = t-u*1.5
        while q > t-.5*y and q > -.2*y:
            for j in range(int(ww/u/1.5)):
                if R.random() < k*.5: a = x-ww/2+u*(.7+j*1.5); box(a, a+u*.7, y-.2, y-.1, q, q+u*.8, mat((1, R.choice([.55, .66, .78]), R.choice([.2, .32, .5])), 1, R.choice([.5, 1.2, 2.4])), 0)
            q -= u*1.9
def bulbs(pts, n, r=.028):
    "string lights hung between points, with a sag"
    for (x0, y0, z0), (x1, y1, z1) in zip(pts, pts[1:]):
        P = [(x0+(x1-x0)*t, y0+(y1-y0)*t, z0+(z1-z0)*t-.5*t*(1-t)) for t in [i/24 for i in range(25)]]; tube(P, .004, DARK)
        for i in range(n): t = (i+.5)/n; x, y, z = x0+(x1-x0)*t, y0+(y1-y0)*t, z0+(z1-z0)*t-.5*t*(1-t); cyl(x, y, z-.035, z, .012, DARK); ball(x, y, z-.06, r, mat((1, .62, .28), 1, 9), 1.2, False); light(x, y, z-.06, 1.2, .03)
def sun(d, e, c, ang=.02):
    from mathutils import Vector
    a = bpy.data.lights.new('sun', 'SUN'); a.energy = e; a.color = c; a.angle = ang; o = bpy.data.objects.new('sun', a); o.rotation_euler = Vector(d).to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(o)
def daysky(top=(.16, .34, .72), low=(.72, .80, .86)): skyplane([(-.05, low), (.02, low), (.26, top)])
def sunpatch(x0, x1, z0, z1, Y, d, e, c, y=-.5, nx=2, nz=3):
    "sunlight falling on the back wall in the shape of a window that is behind the camera"
    k = Y-y; X0, X1 = x0-d[0]*k, x1-d[0]*k; Z0, Z1 = z0-d[2]*k, z1-d[2]*k; m = mat((.5, .5, .5)); bars = [(-30, X0, -9, 30), (X1, 30, -9, 30), (X0, X1, -9, Z0), (X0, X1, Z1, 30)]
    bars += [(X0+(X1-X0)*i/nx-.03, X0+(X1-X0)*i/nx+.03, Z0, Z1) for i in range(1, nx)]+[(X0, X1, Z0+(Z1-Z0)*i/nz-.03, Z0+(Z1-Z0)*i/nz+.03) for i in range(1, nz)]
    for a, b, q, w in bars: o = box(a, b, y-.02, y, q, w, m, 0); o.visible_diffuse = False; o.visible_glossy = False
    sun(d, e, c)
floor() if L in ('study', 'apartment', 'kitchen') else None
if L == 'apartment':
    WALL = mat((.30, .20, .13), .9); Y = 5.4; wall_with_hole(Y, .22, 1.7, .45, 2.5); window(.22, 1.7, Y+.03, .45, 2.5, 2, 1); (daysky((.20, .40, .74), (.86, .74, .60)), towers(260, 22, -.02, .075, 14, (.60, .52, .54), 0, em=.55), towers(120, 11, -.10, .02, 10, (.50, .38, .34), 0, em=.4)) if DAY else (skyplane([(-.05, (.03, .05, .14)), (.02, (.05, .06, .17)), (.25, (.008, .014, .05))]), towers(70, 15, -.03, .10, 5, (.010, .014, .035), .22)); curtain(.0, .3, Y-.1, 2.68, (.42, .33, .24)); curtain(1.62, 1.95, Y-.1, 2.68, (.42, .33, .24))
    if DAY: sunpatch(-1.45, -.12, .95, 2.35, Y, (-.62, 1, -.36), 7, (1, .74, .46)); light(1.0, 4.9, 2.2, 60, .5, (.75, .85, 1)); [box(a, b, Y-.03, Y, c, d, WOOD, .004) for a, b, c, d in ((-.46, -.30, 0, .01),)]
    else: paper = mat((1, .66, .36), .9, 1.7); ball(-.40, 4.2, 1.80, .19, paper, .92, False); light(-.40, 4.2, 1.80, 40, .1); cyl(-.40, 4.2, 1.96, 3.2, .003, DARK)
    for a, b, c, d in ((-.60, -.24, 1.62, 2.10), (-1.12, -.72, 1.74, 2.04)): box(a, b, Y-.03, Y, c, d, WOOD, .004); box(a+.025, b-.025, Y-.034, Y-.028, c+.025, d-.025, mat((.45, .36, .25), .8), 0); box(a+.08, b-.08, Y-.037, Y-.033, c+.08, d-.1, mat((.16, .20, .17), .8), 0)
    box(-1.55, -.02, Y-.22, Y, 1.27, 1.30, WOOD, .004); books(-1.5, -.95, Y-.2, 1.30, .24); plant(-.86, Y-.11, 1.30, .22, .09); books(-.7, -.34, Y-.2, 1.30, .24); plant(-.22, Y-.11, 1.30, .24, .10, None, (.62, .55, .45)); None if DAY else bulbs([(.02, 5.18, 2.46), (.75, 5.18, 2.42), (1.7, 5.18, 2.46)], 7, .016)
    so = mat((.10, .15, .17), .95); box(-1.7, .05, 4.5, 5.3, .15, .45, so, .06); box(-1.7, .05, 5.05, 5.35, .4, .86, so, .1); box(-.02, .18, 4.45, 5.3, .15, .62, so, .07); [box(a, a+.42, 4.95, 5.08, .46, .86, mat(c, .95), .06, None, (-.25, 0, q)) for a, c, q in ((-1.4, (.45, .22, .05), .1), (-.75, (.42, .36, .27), -.12), (-.42, (.35, .12, .07), .1))]
    plant(.50, 4.75, .55, .95, .24); box(.36, .64, 4.6, 4.9, 0, .55, WOOD); box(.8, 1.5, 4.5, 4.9, .02, .5, WOOD); [box(.85+i*.022, .868+i*.022, 4.55, 4.85, .12, .43, R.choice(COL), 0) for i in range(27)]; box(.92, 1.34, 4.54, 4.86, .5, .6, DARK, .01); cyl(1.12, 4.7, .6, .612, .14, mat((.01, .01, .01), .3))
if L == 'kitchen':
    WALL = mat((.42, .34, .24), .9); Y = 5.0; wall_with_hole(Y, .27, 1.25, 1.08, 2.25); window(.27, 1.25, Y+.03, 1.08, 2.25, 2, 1); 
    if DAY: daysky((.30, .52, .80), (.92, .93, .86)); [leaves(R.uniform(-2, 9), R.uniform(16, 26), R.uniform(-.5, 2.6), R.uniform(1.2, 2.2), 700, mat(R.choice([(.20, .34, .08), (.30, .44, .12), (.12, .26, .08), (.42, .50, .16)]), 1, .5), .2) for _ in range(22)]; sun((-.72, 1, -.62), 4.5, (1, .88, .70)); light(.76, 4.75, 2.0, 70, .4, (1, .93, .82)); light(-.8, 2.6, 2.6, 60, .8, (.95, .95, 1))
    else: skyplane([(-.05, (.03, .05, .14)), (.02, (.05, .06, .17)), (.25, (.008, .014, .05))]); towers(70, 13, -.03, .07, 5, (.010, .014, .035), .22)
    tl = mat((.52, .46, .36), .35); [box(-1.7+i*.102, -1.602+i*.102, Y-.012, Y, .9+j*.102, .998+j*.102, tl, .003) for i in range(18) for j in range(5)]; g = mat((.07, .115, .075), .6)
    box(-2, 2, Y-.62, Y, .86, .9, mat((.30, .14, .055), .4), .006); box(-2, 2, Y-.58, Y, .1, .86, g, 0); [box(-1.95+i*.5, -1.5+i*.5, Y-.6, Y-.58, .16, .82, g, .012) for i in range(8)]; [ball(-1.9+i*.5, Y-.62, .72, .013, BRASS) for i in range(8)]
    pots = [mat(c, .4) for c in ((.62, .55, .45), (.20, .27, .18), (.55, .25, .12), (.12, .17, .22), (.70, .64, .55))]
    for z in (1.47, 1.86):
        box(-1.6, .1, Y-.24, Y, z-.03, z, WOOD, .005); [box(a, a+.03, Y-.2, Y, z-.14, z-.03, BRASS, .003) for a in (-1.45, -.75, -.05)]; x = -1.55
        while x < .02:
            q = R.random()
            if q < .4: cyl(x+.045, Y-.12, z, z+.095, .042, R.choice(pots)); x += .115
            elif q < .6: [cyl(x+.08, Y-.12, z+i*.022, z+.03+i*.022, .05, pots[0], .078) for i in range(4)]; x += .19
            elif q < .8: cyl(x+.05, Y-.12, z, z+.17, .045, mat((.34, .17, .07), .25)); cyl(x+.05, Y-.12, z+.17, z+.19, .047, BRASS); x += .125
            else: plant(x+.07, Y-.12, z, .22, .08); x += .19
    if DAY: plant(-.36, Y-.14, 1.86, .34, .15)
    else: m = mat((.62, .40, .16), .35); sh = cyl(-.37, 3.9, 1.72, 1.90, .165, mat((1, .62, .28), .8, 1.1), .045); sh.visible_shadow = False; cyl(-.37, 3.9, 1.9, 3.2, .004, DARK); ball(-.37, 3.9, 1.735, .042, mat((1, .75, .42), 1, 12), 1, False); light(-.37, 3.9, 1.70, 34, .05); light(-1.2, 3.4, 2.4, 14, .3)
    red = mat((.42, .03, .02), .25); box(-1.05, -.45, Y-.58, Y-.06, .9, .912, DARK, .003); ball(-.62, 4.72, 1.0, .1, red, .8); tube([(-.72, 4.72, 1.05), (-.70, 4.72, 1.17), (-.62, 4.72, 1.2), (-.54, 4.72, 1.17), (-.52, 4.72, 1.05)], .009, DARK); [box(a, a+.17, Y-.04, Y-.015, .9, 1.25, mat((.36, .19, .08), .6), .012) for a in (-.3, -.12)]
    [plant(a, Y-.04, 1.08, b, .09) for a, b in ((.40, .26), (.58, .22), (1.1, .25))]; tube([(.78, Y-.12, .9), (.78, Y-.12, 1.12), (.78, Y-.17, 1.17), (.78, Y-.24, 1.15), (.78, Y-.25, 1.1)], .011, BRASS); cyl(.45, 4.6, .9, .94, .07, WOOD, .13); [ball(.45+a, 4.6+b, .98+c, .04, mat((.55, .17, .02), .5)) for a, b, c in ((-.04, 0, 0), (.04, .02, 0), (0, -.03, .01), (0, .01, .06))]
if L == 'beach':
    skyplane([(-.01, (.75, .26, .12)), (.012, (.95, .38, .14)), (.05, (.62, .22, .20)), (.12, (.25, .12, .24)), (.26, (.07, .06, .18))]); bpy.ops.mesh.primitive_plane_add(size=600, location=(0, 309, -.35)); o = bpy.context.object; m = mat((.03, .05, .09), .16); o.data.materials.append(m); t = bpy.data.textures.new('w', 'CLOUDS')
    b = m.node_tree; nz = b.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1400; mp = b.nodes.new('ShaderNodeMapping'); tc = b.nodes.new('ShaderNodeTexCoord'); mp.inputs[3].default_value = (.35, 1, 1); bu = b.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = .5; b.links.new(tc.outputs['Generated'], mp.inputs[0]); b.links.new(mp.outputs[0], nz.inputs[0]); b.links.new(nz.outputs[0], bu.inputs['Height']); b.links.new(bu.outputs[0], b.nodes['Principled BSDF'].inputs['Normal'])
    ball(-22, 298, 1.28+5.2, 5.2, mat((1, .55, .2), 1, 9), 1, False); light(-9, 60, 6, 60000, 1, (1, .5, .25)); bpy.context.scene.collection.objects[-1].visible_glossy = False; sand = mat((.42, .26, .16), 1); box(-20, 20, -1, 8.5, -.6, 0, sand, 0); box(-20, 20, 8.5, 10, -.6, -.2, sand, .1); [ball(R.uniform(-14, 14)*3-10, 290, 1.28+290*R.uniform(.035, .10), R.uniform(3, 8), mat((.9, .36, .25), 1, .55), .32, False) for _ in range(26)]
    hi = mat((.05, .035, .07), 1); [ball(60+i*16, 285, 0, 14+i*3, hi, .8) for i in range(4)]
    tk = mat((.10, .055, .035), .9); P = [(1.05-.35*(i/14)**2, 7.0, 3.4*i/14) for i in range(15)]; tube(P, .11, tk, .08); lf = mat((.025, .07, .03), .7); tx, ty, tz = P[-1]
    for i in range(11):
        a = i/11*6.283+.3; Q = [(tx+math.cos(a)*1.5*u, ty+math.sin(a)*1.5*u, tz+.35*u-1.35*u*u) for u in [j/10 for j in range(11)]]; tube(Q, .012, lf, .004)
        for (x, y, z), u in zip(Q[1:], range(1, 11)):
            for sd in (-1, 1): px, py = -math.sin(a)*sd, math.cos(a)*sd; ln = .42*(1-abs(u/10-.45)); tube([(x, y, z), (x+px*ln*.6+math.cos(a)*.1, y+py*ln*.6+math.sin(a)*.1, z-.07), (x+px*ln+math.cos(a)*.17, y+py*ln+math.sin(a)*.17, z-.26)], .017, lf, .003)
    [cyl(x, 4.6, 0, 2.3, .035, WOOD) for x in (-1.25, .72)]; bulbs([(-1.25, 4.6, 2.25), (.72, 4.6, 2.25), (2.2, 4.6, 2.3)], 8); la = mat((1, .6, .26), .9, 3)
    [(ball(x, y, z, .10, la, 1.25, False), light(x, y, z, 7, .08)) for x, y, z in ((.42, 4.6, 1.60), (.55, 4.9, .14), (-.9, 5.2, .14))]; tube([(.42, 4.6, 1.72), (.42, 4.6, 2.03)], .004, DARK)
if L == 'cityscape':
    skyplane([(-.05, (.42, .16, .14)), (.02, (.95, .36, .16)), (.07, (.50, .19, .26)), (.14, (.15, .11, .30)), (.26, (.03, .045, .16))], 700); towers(420, 30, .015, .10, 13, (.24, .13, .22), 0); towers(300, 24, .0, .15, 11, (.115, .075, .17), .16, .33, .0065); towers(190, 15, -.02, .125, 8, (.05, .04, .11), .16, .33, .007); towers(110, 9, -.16, -.03, 9, (.025, .024, .065), .2, .33, .008)
    box(-4, 4, -1, 4.9, -.1, 0, mat((.12, .07, .05), .9), 0); [box(-3, 3, 4.75, 4.8, z, z+.04, DARK, .004) for z in (.12, 1.04)]; [cyl(-2.9+i*.12, 4.775, .14, 1.05, .008, DARK) for i in range(49)]; [cyl(x, 4.2, 0, 2.5, .03, WOOD) for x in (-1.5, 1.5)]
    bulbs([(-1.5, 4.2, 2.45), (1.5, 4.2, 2.45)], 9, .03); bulbs([(-1.9, 4.9, 2.1), (.2, 4.9, 2.42), (1.9, 4.9, 2.15)], 7, .026); [plant(x, y, 0, h, r) for x, y, h, r in ((-1.05, 4.4, 1.5, .33), (-.62, 4.55, .8, .24), (.95, 4.45, 1.25, .33), (.62, 4.6, .7, .2))]
    box(-.60, -.25, 4.1, 4.45, .42, .45, WOOD); la = mat((1, .6, .26), .9, 4); box(-.49, -.37, 4.2, 4.32, .46, .66, la, .01); light(-.43, 4.1, .7, 8, .08); light(1.6, 2.6, 2.6, 6, .4)
if L == 'park':
    if DAY: daysky((.22, .44, .80), (.88, .90, .88)); sun((.55, .35, -.75), 6, (1, .90, .74), .05)
    else: skyplane([(-.03, (.42, .16, .22)), (.02, (.55, .20, .24)), (.09, (.20, .10, .26)), (.26, (.03, .035, .13))])
    gr = mat((.16, .30, .06) if DAY else (.035, .07, .025), 1); box(-60, 60, -1, 120, -.2, 0, gr, 0); st = mat((.17, .13, .12), .9); [box(-1.0+.02*i*i*.12, 1.0+.02*i*i*.12, i*1.0, i*1.0+.99, -.01, .012, st, .004) for i in range(1, 46)]
    [leaves(x+R.uniform(-1, 1), R.uniform(52, 70), R.uniform(2.6, 4.2), R.uniform(3.0, 4.6), 500, mat(R.choice([(.80, .58, .62), (.62, .70, .42), (.48, .62, .36), (.86, .66, .70)] if DAY else [(.36, .15, .24), (.26, .12, .24), (.12, .11, .17), (.42, .19, .26)]), 1, .25), .5, .75) for x in range(-34, 35, 3)]; [leaves(x, 34+abs(x)*.3, 1.0, 1.7, 260, mat((.30, .46, .16) if DAY else (.05, .06, .07), 1, .3), .3, .6) for x in range(-20, 21, 3) if abs(x-4) > 4]; bk = mat((.045, .025, .022), .95); bl = [mat(c, .9) for c in (((.86, .56, .62), (.92, .70, .74), (.80, .46, .54)) if DAY else ((.70, .30, .36), (.80, .42, .46), (.58, .22, .30)))]
    for x, y, h, l in ((-1.75, 6.2, 2.3, 1), (1.95, 7.2, 2.4, 1), (-2.6, 10, 2.8, 1), (3.1, 11.5, 3, 1), (-3.8, 16, 3.4, 1), (4.6, 18, 3.5, 1), (-5.5, 25, 4, 1), (6.5, 27, 4, 1), (-9, 36, 5, 1), (9, 38, 5, 1)):
        d = -1 if x > 0 else 1; tube([(x, y, 0), (x+.05*d, y, h*.35), (x+.22*d, y, h*.7), (x+.5*d, y, h)], .13+y*.004, bk, .06)
        for i in range(5): a = R.uniform(-1.4, 1.4); e = (x+.5*d+a+d*.3, y+R.uniform(-.8, .8), h+R.uniform(.1, .9)); tube([(x+.25*d, y, h*.72), ((x+e[0])/2+.1*d, y, h*.95), e], .045, bk, .012); leaves(*e, R.uniform(.6, .95), 900, R.choice(bl), .042+y*.0022, .6)
    for x, y in () if DAY else ((-.56, 5.6), (1.35, 9.5), (-1.45, 13.5), (1.75, 19), (-1.9, 27)): cyl(x, y, 0, .12, .07, DARK); cyl(x, y, .1, 2.0, .022, DARK); cyl(x, y, 2.0, 2.04, .07, DARK); g = cyl(x, y, 2.04, 2.24, .055, mat((1, .66, .32), .9, 5), .085); g.visible_shadow = False; cyl(x, y, 2.24, 2.33, .11, DARK, .01); light(x, y, 2.14, 26, .08)
    box(.95, 1.9, 6.0, 6.35, .40, .44, WOOD); box(.95, 1.9, 6.36, 6.4, .5, .86, WOOD); [box(a, a+.05, 6.0, 6.4, 0, .42, DARK) for a in (1.0, 1.8)]; V = [(R.uniform(-3, 3), R.uniform(3, 14)) for _ in range(900)]; pm = bl[1]; [leaves(a, b, .02, .02, 1, pm, .025) for a, b in V[:260]]; None if DAY else light(1.8, 2.8, 2.8, 14, .4, (1, .75, .6)); None if DAY else [light(a, b, 3.2, 60, .8, (1, .62, .42)) for a, b in ((-2.4, 9), (2.6, 13), (-3, 20), (3, 26))]
if L == 'study':
    Y = 5.5; wall_with_hole(Y, .26, 1.5, .92, 2.55); window(.26, 1.5, Y+.03, .92, 2.55, 3, 3); city(); shelf(-2.6, .06, Y-.3, z1=2.95, cols=4)
    curtain(.05, .3, Y-.1, 2.72); curtain(1.46, 1.8, Y-.1, 2.72); cyl(.9, Y-.1, 2.71, 2.72, .01, BRASS)
    floorlamp(-.385, 4.25, 1.66, 34, .155)
    g = mat((.10, .035, .02), .5); box(-1.35, -.62, 3.9, 4.6, .2, .46, g, .06); box(-1.35, -.62, 4.45, 4.68, .3, 1.12, g, .08); box(-1.42, -1.25, 3.85, 4.6, .15, .68, g, .06); box(-.72, -.55, 3.85, 4.6, .15, .68, g, .06)
    desk(.2, 1.5, 4.55, 5.2); [box(.72, .96, 4.8, 4.96, .75+i*.034, .783+i*.034, COL[i*2], .003) for i in range(4)]; box(1.05, 1.35, 4.7, 4.92, .75, .77, PAPER)
    cyl(.43, 4.8, .75, .77, .06, BRASS); cyl(.43, 4.8, .77, 1.1, .009, BRASS); box(.33, .53, 4.795, 4.805, 1.09, 1.105, BRASS, .003); [candle(.43+d, 4.8, z) for d, z in ((-.095, 1.1), (0, 1.13), (.095, 1.1))]
    light(-1.6, 3.0, 2.4, 10, .4)
if L == 'campfire': # seen from low down, as if sitting on the ground, so the flames stand beside her face
    EYE = .80; skyplane([(-.03, (.045, .07, .15)), (.03, (.035, .06, .15)), (.12, (.014, .026, .085)), (.26, (.006, .010, .038))])
    for _ in range(420): x, z = R.uniform(-150, 150), R.uniform(20, 78); ball(x, 296, z, R.choice([.12, .16, .2, .34]), mat((.75, .85, 1), 1, 3), 1, False)
    ro = mat((.018, .028, .055), 1); [cyl(x, 230, -5, h, w, ro, 1) for x, h, w in ((-62, 26, 50), (-20, 20, 44), (22, 33, 52), (64, 27, 50))] # far mountains
    gr = mat((.035, .045, .022), 1); box(-60, 60, -1, 30, -.3, 0, gr, 0); wa = mat((.02, .035, .07), .12); box(-90, 90, 30, 200, -.3, -.05, wa, 0)
    bk = mat((.075, .042, .024), .95); nd = [mat(c, 1) for c in ((.020, .040, .026), (.014, .030, .024), (.028, .048, .024))]
    def pine(x, y, h, w):
        tube([(x, y, 0), (x, y, h)], .035*h**.5+.02, bk, .01); n = 13
        for i in range(n): t = i/n; q = w*(1-t)**.85; cyl(x, y, h*(.16+.8*t), h*(.16+.8*t)+h*.13, q, R.choice(nd), q*.12); leaves(x, y, h*(.18+.8*t), q*.95, 260, R.choice(nd), .05+y*.003, .22)
    [pine(x, y, h, h*.19) for x, y, h in ((-2.9, 9, 5.2), (-4.3, 12, 7), (-2.6, 15, 6.4), (-6, 18, 8), (3.6, 11, 6), (4.8, 15, 7.5), (2.95, 19, 6), (-1.7, 24, 5.6), (6.5, 22, 8), (1.5, 27, 4.6), (-.2, 28, 4.2))]
    tube([(-1.75, 6.6, -.1), (-1.72, 6.6, 1.6), (-1.8, 6.6, 4)], .17, bk, .13); tube([(1.95, 7.6, -.1), (1.98, 7.6, 1.6), (1.9, 7.6, 4)], .15, bk, .12) # two big trunks catching the light
    X, Y = -.56, 5.5; [ball(X+math.cos(a)*.36, Y+math.sin(a)*.36, .05, R.uniform(.075, .11), mat((.15, .13, .12), .95), .75) for a in [i*6.283/12 for i in range(12)]]
    lg = mat((.09, .045, .02), .9); [tube([(X+math.cos(a)*.27, Y+math.sin(a)*.27, .06), (X-math.cos(a)*.03, Y-math.sin(a)*.03, .50)], .042, lg, .034) for a in [i*6.283/7+.3 for i in range(7)]]
    for i in range(30): # tongues of flame, pale inside and orange outside
        a, q = R.uniform(0, 6.283), R.uniform(0, .17); h = R.uniform(.45, 1.12)*(1-q*2.4); x, y = X+math.cos(a)*q, Y+math.sin(a)*q; w = R.uniform(-.05, .05); c = (1, .50, .10) if q < .07 else (1, .20, .015)
        tube([(x, y, .12), (x+w*.4, y, .12+h*.35), (x-w*.5, y, .12+h*.7), (x+w*.7, y, .12+h)], .062, mat(c, 1, 2.6 if q < .07 else 1.5), .003); bpy.context.scene.collection.objects[-1].visible_shadow = False
    [ball(X+R.gauss(0, .16)+z*.05, Y+R.uniform(-.2, .2), .9+z, .007, mat((1, .5, .14), 1, 14), 1, False) for z in [R.uniform(.1, 1.3) for _ in range(38)]]
    light(X, Y-.05, .62, 120, .16, (1, .47, .16)); light(X, Y-.5, .9, 45, .3, (1, .47, .16))
    cv = mat((.42, .33, .20), .95); V = [(.42, 7.0, 0), (2.0, 7.4, 0), (1.12, 7.1, 1.36), (.75, 9.2, 0), (2.4, 9.4, 0), (1.5, 9.3, 1.36)]; me = bpy.data.meshes.new('t'); me.from_pydata(V, [], [(0, 2, 5, 3), (1, 4, 5, 2), (3, 5, 4), (0, 1, 2)]); o = bpy.data.objects.new('t', me); S.collection.objects.link(o); me.materials.append(cv)
    dk = mat((.03, .02, .018), 1); me = bpy.data.meshes.new('d'); me.from_pydata([(.92, 6.98, 0), (1.42, 7.1, 0), (1.13, 7.02, 1.02)], [], [(0, 1, 2)]); o = bpy.data.objects.new('d', me); S.collection.objects.link(o); me.materials.append(dk) # its open door
    tube([(.35, 5.9, .17), (1.35, 6.2, .17)], .15, bk, .14); tube([(-1.55, 5.7, .16), (-1.1, 6.5, .16)], .14, bk, .13) # logs to sit on
    [leaves(R.uniform(-3, 3), R.uniform(4, 9), .03, .2, 30, R.choice(nd), .05, .5) for _ in range(90)]; box(.62, .92, 5.95, 6.25, .31, .36, mat((.30, .07, .05), 1), .02); cyl(.50, 5.93, .32, .41, .04, mat((.35, .40, .42), .4))
S.world = bpy.data.worlds.new('w'); S.world.use_nodes = True; S.world.node_tree.nodes['Background'].inputs[0].default_value = (.62, .72, .88, 1) if DAY else (.10, .11, .2, 1); S.world.node_tree.nodes['Background'].inputs[1].default_value = dict(park=1, kitchen=.6, apartment=.4)[L] if DAY else .9 if L == 'park' else .5 if L == 'campfire' else .22
if ref: person()
cd = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', cd); S.collection.objects.link(cam); S.camera = cam; cam.location = (0, 0, EYE); cam.rotation_euler = (math.pi/2, 0, 0); cd.sensor_fit = 'VERTICAL'; cd.angle = 2*math.atan(.2275); cd.clip_end = 900
S.render.engine = 'CYCLES'; S.cycles.samples = int(sys.argv[-1]) if sys.argv[-1].isdigit() and len(sys.argv) > 4 else 48; S.cycles.use_denoising = True; S.render.resolution_x = W; S.render.resolution_y = round(W*928/1152); S.view_settings.view_transform = 'AgX'; S.view_settings.exposure = .9; S.render.filepath = out; bpy.ops.render.render(write_still=True)
if not ref: # how far away everything is, so the finished painting can be put in and out of focus like a real lens would
    m = bpy.data.materials.new('far'); m.use_nodes = True; n = m.node_tree.nodes; n.clear(); g = n.new('ShaderNodeNewGeometry'); q = n.new('ShaderNodeSeparateXYZ'); e = n.new('ShaderNodeEmission'); u = n.new('ShaderNodeOutputMaterial'); l = m.node_tree.links; l.new(g.outputs['Position'], q.inputs[0]); l.new(q.outputs[1], e.inputs[0]); l.new(e.outputs[0], u.inputs[0])
    S.view_layers[0].material_override = m; S.world.node_tree.nodes['Background'].inputs[1].default_value = 0; S.cycles.samples = 4; S.cycles.use_denoising = False; S.cycles.max_bounces = 0; S.render.image_settings.file_format = 'OPEN_EXR'; S.render.image_settings.color_depth = '32'; S.render.filepath = out[:-4]+'-far.exr'
    bpy.ops.render.render(write_still=True); im = bpy.data.images.load(out[:-4]+'-far.exr'); import numpy as np; a = np.empty(im.size[0]*im.size[1]*4, 'f4'); im.pixels.foreach_get(a); np.save(out[:-4]+'-far.npy', a.reshape(im.size[1], im.size[0], 4)[::-1, :, 0].astype('f4'))
    if L == 'cityscape': # evening haze: the further a tower is, the more it takes on the colour of the sky behind it
        from PIL import Image
        z = np.load(out[:-4]+'-far.npy'); im = (np.asarray(Image.open(out).convert('RGB')).astype('f4')/255)**2.2; h, w = z.shape; v = np.linspace(0, 1, h)[:, None, None]; far = (z > 60) & (z < 650)
        haze = np.array([.10, .07, .22])*(1-v)+np.array([.42, .17, .21])*v; t = (np.clip((z-80)/420, 0, 1)**.8*.55+.04)[..., None]; low = np.exp(-((v-.56)/.10)**2)*.16; t = np.clip(t+low, 0, .8); Image.fromarray((np.where(far[..., None], im*(1-t)+haze*t, im)**(1/2.2)*255).clip(0, 255).astype('u1')).save(out)
