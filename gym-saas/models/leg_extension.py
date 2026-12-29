"""Seated leg extension, measured from a photo of the one at a gym in Limerick. No maker's name or logo.

    blender/bin/python leg_extension.py OUT_DIR --accent '#facc15' [--still 0.5] [--light]
    blender/bin/python leg_extension.py OUT_DIR --still 0 --match      from the photographer's position, to lay over the photo

x is the way the user faces, y is to their left, z is up, in metres. The floor corner nearest the camera is 0, 0, 0.
"""
from common import *

BLACK = mat('black', '#0c0d0f', .22, .1, .6); STEEL = mat('steel', '#a9acb1', .33, .75); SHROUD = mat('shroud', '#9a9ca0', .42, .35); GREY = mat('grey', '#6f7276', .45, .3); PADG = mat('padgrey', '#3b3a3b', .5); RED = mat('red', '#c4141c', .3, .1, .5); GRIP = mat('grip', '#8d9094', .5, .6)
P = V((.10, 0, .755)); Y0 = .20               # the axis the arm turns on, level with the knee, and the middle of the seat
moves, plates = [], []                        # what turns with the arm, and what rises with the weight
def rod(a, b, r, m): return tube([a, b], r, m)
def bolt(x, y, z, r=.012): return disc((x, y, z), r, .012, STEEL, bevel=.004)
def knob(a, b): rod(a, V(a).lerp(V(b), .45), .009, STEEL); return rod(V(a).lerp(V(b), .4), b, .02, RED)

def machine():
    t = .06
    # Base
    for x, y, h in ((-.03, .03, .47), (-.77, .03, .44)): box((x, y, h / 2), (t, .07, h), BLACK)
    box((-.40, .03, .067), (.70, .06, .085), BLACK); box((-.03, .30, .067), (.06, .50, .085), BLACK)
    for x, y in ((-.03, .03), (-.77, .03), (.02, .60)): box((x, y, .004), (.10, .12, .008), STEEL, .003)
    for x in (-.30, -.42): bolt(x, -.003, .067)
    beam((-.76, .03, .20), (-.05, .03, .37), .045, .045, BLACK)
    # The rear post leans over to carry the seat
    tube([(-.77, .03, .40), (-.765, .03, .50), (-.72, .04, .56), (-.62, .06, .565), (-.50, .08, .55)], .035, BLACK, True)
    beam((-.62, Y0, .50), (-.06, Y0, .56), .10, .07, BLACK); beam((-.50, Y0, .42), (-.03, Y0, .47), .07, .06, BLACK); beam((-.03, .03, .44), (-.03, .50, .44), .06, .07, BLACK)
    beam((-.55, .47, .40), (-.05, .47, .42), .06, .08, BLACK)
    beam((-.20, .47, .41), (.115, .50, .685), .09, .10, BLACK)
    # Bearing at the top of the slanted arm
    beam((.075, .50, .68), (.15, .50, .73), .10, .03, BLACK); rod((P.x, .55, P.z), (P.x, .62, P.z), .038, BLACK); rod((P.x, .545, P.z), (P.x, .56, P.z), .024, STEEL); rod((P.x, .56, P.z), (P.x, .90, P.z), .018, STEEL)
    for dx in (-.045, .045): bolt(P.x + dx, .55, P.z - .025, .011)
    # Tower
    W, D = .55, .10; arch = [(-.56, 0), (-.56, 1.38)] + [(-.36 - .20 * math.cos(a), 1.38 + .235 * math.sin(a)) for a in [math.pi / 2 * i / 10 for i in range(1, 11)]] + [(.06, 1.615), (.06, 1.555)] + [(-.36 - .15 * math.cos(a), 1.37 + .185 * math.sin(a)) for a in [math.pi / 2 * i / 10 for i in range(10, -1, -1)]] + [(-.51, 0)]
    prism([(x, W, z) for x, z in arch], (0, D, 0), BLACK, .008); box((.03, W + D / 2, .80), (.06, D, 1.6), BLACK); box((-.25, W + D / 2, .05), (.56, D, .08), BLACK)
    prism([(x, W + .012, z) for x, z in ((-.515, 1.27), (-.515, 1.37), (-.47, 1.49), (-.36, 1.56), (.005, 1.56), (.005, 1.27))], (0, .01, 0), BLACK, .003)
    box((-.215, W + .008, 1.415), (.30, .006, .20), mat('sign', '#1d1f23', .35), .002); box((-.215, W + .004, 1.49), (.27, .004, .012), PIN, .001)
    for i, l in enumerate((.12, .10, .115, .08)): box((-.29 + l / 2 - .06, W + .004, 1.45 - i * .024), (l, .003, .006), SHROUD, 0)
    box((-.13, W + .004, 1.41), (.085, .003, .11), SHROUD, .002)
    for x0, x1 in ((-.535, -.325), (-.225, -.03)): box(((x0 + x1) / 2, W + .008, .72), (x1 - x0, .006, 1.11), SHROUD, .002)
    for x, z in ((-.527, 1.24), (-.059, 1.24), (-.527, .705), (-.059, .705), (-.527, .22), (-.059, .22)): rod((x, W + .01, z), (x, W - .012, z), .016, BLACK); bolt(x, W - .013, z, .009)
    for z in (1.46, .55, .40): bolt(.03, W - .002, z, .013)
    for x in (-.43, -.12): rod((x, W + .052, .10), (x, W + .052, 1.55), .011, STEEL)
    for i in range(7): box((-.275, W + .052, .115 + i * .026), (.40, .07, .022), PLATE, .003)
    for i in range(8): plates.append(box((-.275, W + .052, .115 + (7 + i) * .026), (.40, .07, .022), PLATE, .003))
    plates.append(box((-.275, W + .052, .345), (.05, .05, .03), STEEL, .004)); plates.append(rod((-.275, W + .025, .115 + 7 * .026), (-.275, W - .03, .115 + 7 * .026), .011, RED))
    rod((-.275, W + .052, .36), (-.275, W + .052, 1.56), .005, CABLE)
    # Seat: low at the back, with a thick roll under the knees
    prism([(x, Y0 - .23, z) for x, z in ((-.50, .535), (-.485, .565), (-.14, .672), (-.10, .678), (-.065, .665), (-.05, .635), (-.06, .60), (-.10, .585), (-.47, .49))], (0, .54, 0), PADG, .018)
    beam((-.47, Y0 + .02, .505), (-.10, Y0 + .02, .60), .44, .03, BLACK)
    # Backrest, wider at the bottom
    d = V((-.165, 0, .635)).normalized(); f = V((d.z, 0, -d.x)); o = V((-.50, Y0 - .035, .515)); hw = lambda s: .225 - .080 * s / .68
    out = [(s, w) for s, w in [(0, -hw(0)), (.61, -hw(.61)), (.665, -hw(.64) + .012), (.69, -hw(.69) + .045), (.69, hw(.69) - .045), (.665, hw(.64) - .012), (.61, hw(.61)), (0, hw(0))]]
    prism([o + d * s + V((0, w, 0)) - f * .01 for s, w in out], -f * .05, PADG, .016); prism([o + d * s * .985 + V((0, w * .97, 0)) - f * .06 for s, w in out], -f * .02, BLACK, .004)
    beam(o + d * .02 - f * .10, o + d * .5 - f * .10, .06, .05, BLACK)
    # Handles
    for s in (-1, 1):
        y = Y0 + s * .275; tube([(-.13, Y0 + s * .1, .43), (-.15, y - s * .03, .40), (-.24, y, .375), (-.32, y, .40), (-.53, y, .52)], .014, BLACK, True); rod((-.53, y, .52), (-.405, y, .605), .021, GRIP); rod((-.41, y, .6015), (-.40, y, .6085), .022, STEEL)
    tube([(-.78, .03, .345), (-.91, .02, .322), (-.965, .02, .335), (-1.0, .02, .37)], .014, BLACK, True); rod((-.99, .02, .355), (-1.07, .02, .445), .021, GRIP)
    g = o + d * .50 - f * .075; y = Y0 - .275; tube([g + V((0, -.02, 0)), (g.x + .02, y + .05, g.z + .015), (g.x + .03, y, g.z), (g.x + .028, y, g.z - .05)], .013, BLACK, True); rod((g.x + .028, y, g.z - .04), (g.x + .005, y, g.z - .175), .020, GRIP)
    knob((-.60, .02, .60), (-.735, -.02, .585))

def arm():
    y = .70; new = lambda o: moves.append(o) or o
    new(beam((.05, y, .985), (.15, y, .435), .055, .10, BLACK)); new(rod((.04, .672, 1.045), (.04, .80, 1.045), .075, GREY)); new(rod((.04, .664, 1.045), (.04, .68, 1.045), .062, GREY))
    # Plate with the starting positions
    cam = [(P.x + r * math.sin(a), .80, P.z + r * math.cos(a)) for a, r in [(math.radians(-60 + i * 7), .205 if i < 17 else .225) for i in range(37)]]
    new(prism(cam, (0, .022, 0), GREY, .003)); new(disc((P.x, .795, P.z), .072, .02, BLACK, bevel=.003))
    for i in range(6): a = math.radians(66 + i * 13); new(disc((P.x + .172 * math.sin(a), .797, P.z + .172 * math.cos(a)), .010, .012, BLACK, bevel=.002))
    for i in range(3): a = i * 2.1; new(disc((P.x + .048 * math.sin(a), .783, P.z + .048 * math.cos(a)), .009, .012, STEEL, bevel=.003))
    for g in (tube([(.11, y, .705), (.21, y - .02, .71), (.262, y - .02, .69), (.272, y - .02, .65)], .014, BLACK, True), rod((.270, y - .02, .665), (.30, y - .02, .55), .020, GRIP)): new(g)
    # The short arm to the ankle roller, with its own row of holes
    half = [(.165 + .115 * math.sin(a), .735, .345 + .115 * math.cos(a)) for a in [math.radians(i * 10) for i in range(19)]]
    new(prism(half, (0, .016, 0), BLACK, .003))
    for i in range(5): a = math.radians(30 + i * 30); new(disc((.165 + .095 * math.sin(a), .732, .345 + .095 * math.cos(a)), .008, .01, STEEL, bevel=.002))
    new(beam((.165, .715, .45), (.135, .60, .315), .075, .06, BLACK, side=V((1, 0, 0)))); new(rod((.13, Y0 - .39, .32), (.13, .63, .32), .016, STEEL))
    new(tube([(.13, Y0 - .385, .32), (.13, .525, .32)], .066, PAD)).data.bevel_resolution = 16; new(rod((.13, Y0 - .389, .32), (.13, Y0 - .38, .32), .040, RUBBER))
    for a, b in (((.13, .655, .575), (.10, .58, .57)), ((.165, .69, .40), (.17, .615, .39))): k = V(a).lerp(V(b), .4); new(rod(a, k, .009, STEEL)); new(rod(k, b, .019, RED))
machine(); arm()
hub = bpy.data.objects.new('hub', None); scene.collection.objects.link(hub); hub.location = P; bpy.context.view_layer.update()
for o in moves: o.parent = hub; o.matrix_parent_inverse = hub.matrix_world.inverted()
rest = {o: o.location.z for o in plates}

SWING = math.radians(98)
def figure(p):
    H = V((-.355, Y0, .665)); la = math.radians(13); u, f = V((-math.sin(la), 0, math.cos(la))), V((math.cos(la), 0, math.sin(la))); T = lambda a, y, w: H + u * a + f * w + V((0, y, 0))
    core = [(T(0, -.07, -.01), T(0, .07, -.01), .108, .108), (T(-.01, -.075, -.03), T(-.01, .075, -.03), .085, .085), (T(.10, -.05, 0), T(.24, -.055, .003), .092, .100), (T(.10, .05, 0), T(.24, .055, .003), .092, .100), (T(.30, -.065, .005), T(.30, .065, .005), .112, .112), (T(.40, -.085, 0), T(.40, .085, 0), .098, .098),
            (T(.46, 0, -.01), T(.60, 0, .02), .056, .05), (T(.68, 0, .03), T(.765, 0, .03), .068, .088), (T(.675, 0, .063), T(.69, 0, .08), .045, .034)]
    arms, legs = [], []; a = math.radians(-9) + SWING * p; sd, sf = V((math.sin(a), 0, -math.cos(a))), V((math.cos(a), 0, math.sin(a)))
    for s in (-1, 1):
        sh, g = T(.462, s * .180, -.012), V((-.475, Y0 + s * .275, .585)); e, w = None, None
        d = g - sh; L = min(d.length, .60); n = d.normalized(); up, fo = .29, .315; k = (up * up - fo * fo + L * L) / (2 * L); q = V((-1, s * .5, 0)); q = (q - n * q.dot(n)).normalized(); e = sh + n * k + q * math.sqrt(max(up * up - k * k, 0)); w = g + (e - g).normalized() * .06
        core += [(T(.40, s * .125, -.035), T(.17, s * .06, -.052), .066, .042), (T(.40, s * .06, .055), T(.415, s * .115, .035), .060, .052), (T(.56, s * .02, -.02), T(.485, s * .15, -.02), .04, .042)]
        arms += [(sh, sh, .064, .064), (sh, e, .05, .038), (sh.lerp(e, .38), sh.lerp(e, .72), .042, .038), (e, w, .037, .026), (e.lerp(w, .15), e.lerp(w, .45), .041, .036), (g + V((-.03, 0, -.02)), g + V((.03, 0, .02)), .034, .032), (w, g, .026, .03)]
        hip, kn = T(-.005, s * .085, .02), V((P.x - .01, Y0 + s * .115, P.z + .005)); an = kn + sd * .44; x = (kn - hip).normalized(); up_ = V((-x.z, 0, x.x))
        # The toes point down a little, so the feet stay clear of the roller
        core += [(hip, kn, .086, .054), (hip.lerp(kn, .28) + up_ * .016, hip.lerp(kn, .70) + up_ * .017, .070 + .006 * p, .054 + .008 * p), (hip.lerp(kn, .70) + up_ * .012 + V((0, -s * .022, 0)), hip.lerp(kn, .88) + up_ * .010 + V((0, -s * .024, 0)), .042 + .006 * p, .036 + .004 * p), (kn + (up_ + sf).normalized() * .018, kn + (up_ + sf).normalized() * .018, .042, .042),
                 (kn, an, .054, .034), (kn.lerp(an, .2) - sf * .02, kn.lerp(an, .48) - sf * .018, .046, .038), (an - sf * .025 + sd * .045, an + sf * .125 + sd * .14, .036, .027), (an, an + sf * .05 + sd * .075, .035, .03)]
        legs.append((hip, kn, up_))
    def glow(v):
        m = np.zeros(len(v), np.float32); off = S(melt(v, arms, .022) - .012, .012)
        for hip, kn, up_ in legs:
            d = kn - hip; L = d.length; d = np.array(d / L); r = v - np.array(hip); t = r @ d / L; c = r - (t * L)[:, None] * d; side = c @ np.array(up_); y = np.abs(c[:, 1])
            # The four heads: long down the middle, two teardrops above the knee, with thin lines between them
            band = S(t - .20 - 3.2 * np.maximum(0, .062 - side), .07) * S(.90 - t + .06 * S(y - .02, .02), .03) * S(side - .008 - .03 * np.maximum(0, t - .75) / .2, .012) * S(.112 - np.sqrt((c ** 2).sum(1)), .01)
            line = 1 - .75 * np.exp(-((y - (.040 - .012 * t)) / .0045) ** 2) * S(t - .38, .1); m = np.maximum(m, band * line)
        return m * off * (.62 + .38 * p)
    return skin(core, arms, (-.72, -.22, .10), (.75, .62, 1.62), glow)

body = [None]
def place(p):
    if body[0]: drop(body[0]); body[0] = None
    hub.rotation_euler = (0, -SWING * p, 0)
    for o in plates: o.location.z = rest[o] + .30 * p
    if not A.match: body[0] = figure(p)

if A.match:
    # Where the photographer stood, worked out from 16 points in the photo
    f, yaw, pitch, roll, *pos = (1104.2, 1.9788, -0.012914, 0.023039, 1.7693, -1.5684, 0.86891)
    from mathutils import Matrix
    cy, sy, cp, sp, cr, sr = math.cos(yaw), math.sin(yaw), math.cos(pitch), math.sin(pitch), math.cos(roll), math.sin(roll); F = V((cy * cp, sy * cp, sp)); r0 = V((sy, -cy, 0)); u0 = r0.cross(F); R_, U_ = r0 * cr + u0 * sr, u0 * cr - r0 * sr
    studio(pos, V(pos) + F, f / 1800 * 36, math.radians(75), (-.4, .92)); o = scene.camera; o.rotation_euler = Matrix((R_, U_, -F)).transposed().to_euler()
    r = scene.render; r.resolution_x, r.resolution_y = 1800, 1201; r.use_border = r.use_crop_to_border = True; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = 0, 1008 / 1800, 1 - 1056 / 1201, 1 - 240 / 1201
else:
    light = studio((2.62, -2.75, 1.42), (-.14, .22, .775), 67, math.radians(82), (-.68, .73)); light((3.2, -.4, 2.6), (.5, .1, .9), 1.6, 130, '#eaf0ff'); light((-2.6, 1.0, .9), (.2, 0, .8), 1.2, 60)
run(place)
