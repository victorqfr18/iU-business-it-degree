"""What every machine model shares: materials, shapes, the figure's skin, the studio and the command line."""
import argparse, math, os
import bpy, numpy as np
from mathutils import Vector as V
from skimage.measure import marching_cubes

ap = argparse.ArgumentParser(); ap.add_argument('out'); ap.add_argument('--accent', default='#facc15'); ap.add_argument('--still', type=float)
ap.add_argument('--size', type=int, default=800); ap.add_argument('--samples', type=int, default=16); ap.add_argument('--frames', type=int, default=48)
ap.add_argument('--light', action='store_true'); ap.add_argument('--part', default='0/1'); ap.add_argument('--match', action='store_true', help='only for models measured from a photo: render from where the photographer stood')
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
def beam(a, b, w, h, m, bevel=.006, side=V((0, 1, 0))):
    """A square tube from a to b: w across, along side, and h the other way."""
    a, b = V(a), V(b); x = (b - a).normalized(); z = x.cross(side).normalized(); y = z.cross(x); o = box((a + b) / 2, ((b - a).length, w, h), m, bevel)
    from mathutils import Matrix
    o.rotation_euler = Matrix((x, y, z)).transposed().to_euler(); return o
def prism(points, along, m, bevel=.006):
    """A flat outline pushed along a vector."""
    n = len(points); p = [V(q) for q in points]; q = [a + V(along) for a in p]; me = bpy.data.meshes.new('prism')
    me.from_pydata(p + q, [], [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)])
    import bmesh; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    o = add(me, m); me.shade_smooth(); b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 4; b.limit_method = 'ANGLE'; b.angle_limit = .5; b.harden_normals = True; return o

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

S = lambda x, e=.010: np.clip(x / e + .5, 0, 1)
STEP = .0065
def skin(core, arms, lo, hi, glow):
    lo, hi = np.array(lo), np.array(hi); n = np.ceil((hi - lo) / STEP).astype(int); D = np.full(n, .1, np.float32)
    # Only the blocks the skin runs through are worked out in full. The rest is simply inside or outside
    ax = [lo[i] + STEP * np.arange(n[i], dtype=np.float32) for i in range(3)]; B = 12; f = lambda P: smin(melt(P, core, .035), melt(P, arms, .022), .03)
    at = np.stack(np.meshgrid(*[np.arange(0, k, B) for k in n], indexing='ij'), -1).reshape(-1, 3); mid = f((lo + STEP * (at + (B - 1) / 2)).astype(np.float32)); reach = STEP * B * .87 + .03
    for (x, y, z), d in zip(at, mid):
        c = (slice(x, x + B), slice(y, y + B), slice(z, z + B))
        if d < -reach: D[c] = -.1
        elif d < reach: D[c] = f(np.stack(np.meshgrid(ax[0][c[0]], ax[1][c[1]], ax[2][c[2]], indexing='ij'), -1).astype(np.float32))
    v, fc, _, _ = marching_cubes(D, 0, spacing=(STEP,) * 3); v = (v + lo).astype(np.float32); m = glow(v)
    me = bpy.data.meshes.new('body'); me.from_pydata(v.tolist(), [], fc[:, ::-1].tolist()); me.attributes.new('muscle', 'FLOAT', 'POINT').data.foreach_set('value', m.astype(np.float32)); me.shade_smooth()
    o = add(me, SKIN, 'body'); k = o.modifiers.new('s', 'SMOOTH'); k.factor = .5; k.iterations = 4; return o
def drop(o): d = o.data; bpy.data.objects.remove(o); (bpy.data.meshes if isinstance(d, bpy.types.Mesh) else bpy.data.curves).remove(d)

# ---------- studio ----------
def studio(cam, target, lens, turn=0, away=(.76, .65)):
    """turn swings the lights round with the camera. They were set for the lat pulldown."""
    n = 24; pts = [(-6, 0)] + [(3.0 + 1.6 * math.sin(i / n * math.pi / 2), 1.6 - 1.6 * math.cos(i / n * math.pi / 2)) for i in range(n + 1)] + [(4.6, 8)]
    d = V(away); s = V((-d.y, d.x)); v = [(d.x * r + s.x * k, d.y * r + s.y * k, z) for r, z in pts for k in (-12, 12)]
    me = bpy.data.meshes.new('floor'); me.from_pydata(v, [], [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(len(pts) - 1)]); me.shade_smooth(); add(me, FLOOR)
    R = lambda p: (p[0] * math.cos(turn) - p[1] * math.sin(turn), p[0] * math.sin(turn) + p[1] * math.cos(turn), p[2])
    def light(at, to, size, power, col='#ffffff'):
        at, to = R(at), R(to); l = bpy.data.lights.new('l', 'AREA'); l.size = size; l.energy = power; l.color = rgb(col)[:3]; o = bpy.data.objects.new('l', l); scene.collection.objects.link(o); o.location = at; o.rotation_euler = (V(to) - V(at)).to_track_quat('-Z', 'Y').to_euler()
    light((-3.4, -.6, 3.0), (0, 0, 1.0), 1.8, 150); light((-1.2, -3.6, 1.8), (.3, 0, 1), 2.2, 60); light((2.4, 2.6, 3.0), (.1, 0, 1.2), 1.4, 190, '#eaf0ff'); light((.6, -2.2, 3.6), (.8, 0, 1.0), 1.4, 70)
    w = bpy.data.worlds.new('w'); scene.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = rgb('#ffffff' if A.light else '#5a5e68'); w.node_tree.nodes['Background'].inputs[1].default_value = .7 if A.light else .25
    c = bpy.data.cameras.new('c'); c.lens = lens; o = bpy.data.objects.new('c', c); scene.collection.objects.link(o); o.location = cam; o.rotation_euler = (V(target) - o.location).to_track_quat('-Z', 'Y').to_euler(); scene.camera = o
    return light

ease = lambda x: x * x * (3 - 2 * x)
def run(place):
    """place(p) puts everything where it belongs: p is 1 with the muscle short and 0 with it long."""
    r = scene.render; r.engine = 'CYCLES'; c = scene.cycles; c.samples = A.samples; c.use_adaptive_sampling = True; c.adaptive_threshold = .03; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 5
    if not A.match: r.resolution_x = r.resolution_y = A.size
    scene.view_settings.view_transform = 'Standard'; r.use_persistent_data = True; r.image_settings.file_format = 'PNG'
    def shoot(p, name): place(p); r.filepath = os.path.join(os.path.abspath(A.out), name); bpy.ops.render.render(write_still=True); print('done', name, flush=True)
    if A.still is not None: return shoot(A.still, f'still_{A.still:g}.png')
    i0, of = map(int, A.part.split('/'))
    for i in range(i0, A.frames, of):
        if not os.path.exists(os.path.join(A.out, f'frame_{i:03}.png')): shoot(1 - ease(i / (A.frames - 1)), f'frame_{i:03}.png')
