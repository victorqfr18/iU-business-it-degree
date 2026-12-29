"""Lat pulldown: our own model, not any manufacturer's. Renders a loop for the machine page.

    python3.13 -m venv blender && blender/bin/pip install bpy==5.3.1 numpy scikit-image
    blender/bin/python lat_pulldown.py OUT_DIR --accent '#facc15' [--still 0.5] [--size 960] [--light]

Without --still it writes frame_000.png... from bar down (0) to bar up. loop.sh turns them into the video.
"""
import argparse, math, os, sys
import bpy, numpy as np
from mathutils import Vector as V
from skimage.measure import marching_cubes

ap = argparse.ArgumentParser(); ap.add_argument('out'); ap.add_argument('--accent', default='#facc15'); ap.add_argument('--still', type=float)
ap.add_argument('--size', type=int, default=960); ap.add_argument('--samples', type=int, default=48); ap.add_argument('--frames', type=int, default=60)
ap.add_argument('--light', action='store_true'); ap.add_argument('--part', default='0/1')
A = ap.parse_args(); os.makedirs(A.out, exist_ok=True)

# ---------- materials ----------
def rgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1,)
bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene
def mat(name, colour, rough=.5, metal=0., coat=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = rgb(colour); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat
    return m
FRAME = mat('frame', '#d9dbdf', .32, .15, .4); PAD = mat('pad', '#1b1c1f', .55); CHROME = mat('chrome', '#d8dade', .14, 1.); PLATE = mat('plate', '#33353a', .38, .6)
RUBBER = mat('rubber', '#111214', .7); CABLE = mat('cable', '#0a0a0b', .35); PIN = mat('pin', A.accent, .35, 0, .5); FLOOR = mat('floor', '#eceef0' if A.light else '#232428', .42)
SKIN = mat('body', '#8d9199', .5)
def paint():
    n, l = SKIN.node_tree.nodes, SKIN.node_tree.links; b = n['Principled BSDF']; at = n.new('ShaderNodeAttribute'); at.attribute_name = 'muscle'
    mix = n.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.inputs['A'].default_value = rgb('#8d9199'); mix.inputs['B'].default_value = rgb(A.accent)
    l.new(at.outputs['Fac'], mix.inputs['Factor']); l.new(mix.outputs['Result'], b.inputs['Base Color'])
    glow = n.new('ShaderNodeMath'); glow.operation = 'MULTIPLY'; glow.inputs[1].default_value = .35; l.new(at.outputs['Fac'], glow.inputs[0]); b.inputs['Emission Color'].default_value = rgb(A.accent); l.new(glow.outputs[0], b.inputs['Emission Strength'])
paint()

# ---------- shapes ----------
def add(mesh_or_curve, m, name='part'):
    o = bpy.data.objects.new(name, mesh_or_curve); scene.collection.objects.link(o); o.data.materials.append(m); return o
def box(c, size, m, bevel=.008, rot=None):
    x, y, z = (s / 2 for s in size); v = [(sx * x, sy * y, sz * z) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
    me = bpy.data.meshes.new('box'); me.from_pydata(v, [], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
    o = add(me, m); o.location = c; o.rotation_euler = rot or (0, 0, 0)
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 4; me.shade_smooth(); b.harden_normals = True
    return o
def tube(points, r, m, smooth=False):
    c = bpy.data.curves.new('tube', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 8; c.use_fill_caps = True
    s = c.splines.new('NURBS' if smooth else 'POLY'); s.points.add(len(points) - 1)
    for p, q in zip(s.points, points): p.co = (*q, 1)
    if smooth: s.use_endpoint_u = True; s.order_u = 3; s.resolution_u = 12
    o = add(c, m); return o
def disc(c, r, w, m, axis='Y', bevel=.006):
    bpy.ops.mesh.primitive_cylinder_add(vertices=72, radius=r, depth=w, location=c, rotation=(math.pi / 2, 0, 0) if axis == 'Y' else (0, 0, 0))
    o = bpy.context.object; o.data.materials.append(m); o.data.shade_smooth(); b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 4; b.harden_normals = True; return o

SX, BX, TOP = 1.0, .10, 2.16            # where the stack and the bar hang, and the height of the boom
def machine():
    box((.42, 0, .045), (1.5, .09, .07), FRAME); box((-.28, 0, .04), (.09, .62, .06), FRAME); box((SX, 0, .04), (.34, .72, .06), FRAME)
    for y in (-.27, .27): box((SX, y, 1.13), (.09, .06, 2.14), FRAME)
    box((SX, 0, TOP + .06), (.11, .62, .09), FRAME); box((.52, 0, TOP + .06), (1.06, .07, .09), FRAME)
    for x, z in ((-.28, .01), (SX, .01)):
        for y in (-.26, .26): box((x, y, z), (.1, .08, .02), RUBBER, .004)
    for x in (SX, BX + .06): disc((x, 0, TOP - .02), .055, .028, RUBBER); disc((x, 0, TOP - .02), .018, .05, CHROME); [box((x, y, TOP), (.05, .008, .12), FRAME, .003) for y in (-.026, .026)]
    for y in (-.13, .13): tube([(SX, y, .08), (SX, y, 2.14)], .0125, CHROME)
    box((-.07, 0, .27), (.07, .07, .4), FRAME); box((-.07, 0, .475), (.36, .30, .055), PAD, .024); box((-.07, 0, .443), (.24, .2, .014), FRAME, .004)
    box((.22, 0, .42), (.06, .06, .7), FRAME); tube([(.22, -.27, .75), (.22, .27, .75)], .014, CHROME); disc((.255, 0, .55), .022, .07, PIN)
    for y in (-.155, .155): disc((.22, y, .75), .058, .2, PAD, bevel=.018)
    for i in range(8): box((SX, 0, .095 + i * .031), (.12, .36, .027), PLATE, .004)
machine()

# ---------- the figure: rounded shapes melted together, then turned into one skin ----------
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def limb(P, a, b, ra, rb):
    a, b = np.array(a, np.float32), np.array(b, np.float32); d = b - a; q = P - a; t = np.clip((q @ d) / max(d @ d, 1e-9), 0, 1)
    return np.sqrt(((q - t[..., None] * d) ** 2).sum(-1)) - (ra + (rb - ra) * t)
def melt(P, parts, k):
    r = None
    for p in parts: d = limb(P, *p); r = d if r is None else smin(r, d, k)
    return r
def elbow(s, g, up, fore, pole):
    d = g - s; L = min(d.length, (up + fore) * .998); n = d.normalized(); a = (up * up - fore * fore + L * L) / (2 * L); h = math.sqrt(max(up * up - a * a, 0)); q = (pole - n * pole.dot(n)).normalized(); return s + n * a + q * h
ease = lambda x: x * x * (3 - 2 * x)

def pose(p):                              # p: 0 with the arms long, 1 with the bar at the chest
    lean = math.radians(3 + 11 * p); u, f, H = V((-math.sin(lean), 0, math.cos(lean))), V((math.cos(lean), 0, math.sin(lean))), V((-.07, 0, .615))
    T = lambda a, y, w: H + u * a + f * w + V((0, y, 0))
    bar = V((BX + .015 + .02 * p, 0, 1.735 - .53 * p)); core, arms, info = [], [], []
    core += [(T(.0, -.07, -.01), T(.0, .07, -.01), .108, .108), (T(-.01, -.075, -.05), T(-.01, .075, -.05), .085, .085), (T(.16, -.05, 0), T(.16, .05, 0), .092, .092), (T(.30, -.065, .005), T(.30, .065, .005), .112, .112), (T(.40, -.085, 0), T(.40, .085, 0), .098, .098),
             (T(.46, 0, -.01), T(.60, 0, .012), .056, .05), (T(.68, 0, .012), T(.765, 0, .01), .068, .088), (T(.675, 0, .045), T(.69, 0, .062), .045, .034)]
    for s in (-1, 1):
        lift = .055 * (1 - p); sh = T(.462 + lift, s * (.182 - .012 * p), -.012 - .012 * p); g = bar + V((0, s * .43, -.052)); e = elbow(sh, g, .29, .315, V((-.28, s * .35, -1))); wr = g + (e - g).normalized() * .065
        core += [(T(.40 + lift * .5, s * .125, -.035), T(.17, s * .06, -.052), .066 + .008 * p, .042), (T(.40, s * .06, .055), T(.415, s * .115, .035), .058, .05), (T(.56, s * .02, -.02), T(.485 + lift, s * .15, -.02), .04, .042)]
        d = (e - sh).normalized(); bi = ((g - e).normalized() - d * (g - e).normalized().dot(d)).normalized()          # the side the elbow closes on
        arms += [(sh, sh, .064, .064), (sh, e, .05, .038), (sh.lerp(e, .38) + bi * .014, sh.lerp(e, .72) + bi * .015, .036 + .007 * p, .034 + .006 * p), (sh.lerp(e, .3) - bi * .014, sh.lerp(e, .65) - bi * .012, .036, .032), (e, wr, .037, .026), (e.lerp(wr, .15), e.lerp(wr, .45), .041, .036),
                 (g + V((-.004, -s * .032, .012)), g + V((-.004, s * .032, -.012)), .034, .032), (wr, g, .026, .03)]
        info.append((sh, e, bi))
        hip, kn, an = T(-.005, s * .09, .02), V((.40, s * .135, .60)), V((.43, s * .135, .105))
        core += [(hip, kn, .088, .056), (kn, an, .054, .034), (kn.lerp(an, .2) + V((-.02, 0, 0)), kn.lerp(an, .48) + V((-.018, 0, 0)), .046, .038), (an + V((-.03, 0, -.05)), an + V((.15, s * .02, -.066)), .037, .028), (an, an + V((.09, s * .01, -.04)), .036, .03)]
    return bar, core, arms, info, (H, u, f)

STEP = .0065
def body(p):
    bar, core, arms, info, (H, u, f) = pose(p); lo, hi = np.array([-.42, -.72, .0]), np.array([.70, .72, 1.80]); n = np.ceil((hi - lo) / STEP).astype(int); D = np.full(n, .1, np.float32)
    # Only the blocks the skin runs through are worked out in full. The rest is simply inside or outside
    ax = [lo[i] + STEP * np.arange(n[i], dtype=np.float32) for i in range(3)]; B = 12; f_ = lambda P: smin(melt(P, core, .035), melt(P, arms, .022), .03)
    at = np.stack(np.meshgrid(*[np.arange(0, k, B) for k in n], indexing='ij'), -1).reshape(-1, 3); mid = f_((lo + STEP * (at + (B - 1) / 2)).astype(np.float32)); reach = STEP * B * .87 + .03
    for (x, y, z), d in zip(at, mid):
        c = (slice(x, x + B), slice(y, y + B), slice(z, z + B))
        if d < -reach: D[c] = -.1
        elif d < reach: D[c] = f_(np.stack(np.meshgrid(ax[0][c[0]], ax[1][c[1]], ax[2][c[2]], indexing='ij'), -1).astype(np.float32))
    v, fc, _, _ = marching_cubes(D, 0, spacing=(STEP,) * 3); v = (v + lo).astype(np.float32)
    # Which skin lies over the lats and the biceps
    q = v - np.array(H); a, y, w = q @ np.array(u), np.abs(q[:, 1]), q @ np.array(f); S = lambda x, e=.010: np.clip(x / e + .5, 0, 1)
    onarm = S(melt(v, core, .035) - melt(v, arms, .022) + .006, .02); lift = .055 * (1 - p)
    lat = S(y - .016, .012) * S(.335 + (.62 + lift) * y - a, .014) * S(a - .115 - .85 * y, .014) * S(.012 - w, .03) * (1 - onarm); m = lat * (.62 + .38 * p)
    for sh, e, bi in info:
        d = e - sh; L = d.length; d = np.array(d / L); r = v - np.array(sh); t = r @ d / L; side = (r - (t * L)[:, None] * d) @ np.array(bi); near = np.sqrt(((r - (t * L)[:, None] * d) ** 2).sum(1)) < .08
        m = np.maximum(m, S(t - .27, .06) * S(.9 - t, .06) * S(side - .012, .02) * near * onarm * (.16 + .3 * p))
    me = bpy.data.meshes.new('body'); me.from_pydata(v.tolist(), [], fc[:, ::-1].tolist()); me.attributes.new('muscle', 'FLOAT', 'POINT').data.foreach_set('value', m.astype(np.float32)); me.shade_smooth()
    o = add(me, SKIN, 'body'); k = o.modifiers.new('s', 'SMOOTH'); k.factor = .5; k.iterations = 4; return o, bar

moving = []
def place(p):
    global moving
    for o in moving: d = o.data; bpy.data.objects.remove(o); (bpy.data.meshes if isinstance(d, bpy.types.Mesh) else bpy.data.curves).remove(d)
    o, bar = body(p); moving = [o]; up = 1.735 - bar.z; z = bar.z
    moving.append(tube([(bar.x, -.60, z - .135), (bar.x, -.56, z - .115), (bar.x, -.34, z - .01), (bar.x, -.28, z), (bar.x, .28, z), (bar.x, .34, z - .01), (bar.x, .56, z - .115), (bar.x, .60, z - .135)], .0135, CHROME))
    for s in (-1, 1): moving.append(tube([(bar.x, s * .37, z - .024), (bar.x, s * .57, z - .12)], .0175, RUBBER))
    moving += [tube([(bar.x, 0, z), (bar.x, 0, z + .06)], .011, CHROME), tube([(bar.x, 0, z + .06), (BX + .005, 0, TOP - .02)], .0045, CABLE), tube([(BX + .06, 0, TOP + .038), (SX, 0, TOP + .038)], .0045, CABLE)]
    for i in range(6): moving.append(box((SX, 0, .095 + (8 + i) * .031 + up), (.12, .36, .027), PLATE, .004))
    top = .095 + 13 * .031 + up; moving += [tube([(SX, 0, top), (SX, 0, TOP - .02)], .0045, CABLE), box((SX, 0, top + .03), (.05, .06, .04), CHROME, .006), disc((SX - .075, 0, .095 + 8 * .031 + up), .017, .05, PIN)]
    moving[-1].rotation_euler = (0, math.pi / 2, 0)

# ---------- studio ----------
def studio():
    n = 24; pts = [(-6, 0)] + [(3.0 + 1.6 * math.sin(i / n * math.pi / 2), 1.6 - 1.6 * math.cos(i / n * math.pi / 2)) for i in range(n + 1)] + [(4.6, 8)]
    d = V((.76, .65)); s = V((-.65, .76)); v = [(d.x * r + s.x * k, d.y * r + s.y * k, z) for r, z in pts for k in (-12, 12)]
    me = bpy.data.meshes.new('floor'); me.from_pydata(v, [], [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(len(pts) - 1)]); me.shade_smooth(); add(me, FLOOR)
    def light(at, to, size, power, col='#ffffff'):
        l = bpy.data.lights.new('l', 'AREA'); l.size = size; l.energy = power; l.color = rgb(col)[:3]; o = bpy.data.objects.new('l', l); scene.collection.objects.link(o); o.location = at; o.rotation_euler = (V(to) - V(at)).to_track_quat('-Z', 'Y').to_euler()
    light((-3.4, -.6, 3.0), (0, 0, 1.0), 1.8, 150); light((-1.2, -3.6, 1.8), (.3, 0, 1), 2.2, 60); light((2.4, 2.6, 3.0), (.1, 0, 1.2), 1.4, 190, '#eaf0ff'); light((.6, -2.2, 3.6), (.8, 0, 1.0), 1.4, 70)
    w = bpy.data.worlds.new('w'); scene.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = rgb('#ffffff' if A.light else '#5a5e68'); w.node_tree.nodes['Background'].inputs[1].default_value = .7 if A.light else .25
    c = bpy.data.cameras.new('c'); c.lens = 60; o = bpy.data.objects.new('c', c); scene.collection.objects.link(o); o.location = (-3.3, -2.85, 1.72); o.rotation_euler = (V((.36, 0, 1.055)) - o.location).to_track_quat('-Z', 'Y').to_euler(); scene.camera = o
studio()
r = scene.render; r.engine = 'CYCLES'; r.resolution_x = r.resolution_y = A.size; c = scene.cycles; c.samples = A.samples; c.use_adaptive_sampling = True; c.adaptive_threshold = .03; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 5
scene.view_settings.view_transform = 'Standard'; r.use_persistent_data = True; r.image_settings.file_format = 'PNG'
def shoot(p, name): place(p); r.filepath = os.path.join(os.path.abspath(A.out), name); bpy.ops.render.render(write_still=True); print('done', name, flush=True)
if A.still is not None: shoot(A.still, f'still_{A.still:g}.png')
else:
    i0, of = map(int, A.part.split('/'))
    for i in range(i0, A.frames, of):
        if not os.path.exists(os.path.join(A.out, f'frame_{i:03}.png')): shoot(1 - ease(i / (A.frames - 1)), f'frame_{i:03}.png')
