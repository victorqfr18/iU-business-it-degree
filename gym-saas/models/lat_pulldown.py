"""Lat pulldown: our own model, not any manufacturer's. Renders a loop for the machine page.

    python3.13 -m venv blender && blender/bin/pip install bpy==5.3.1 numpy scikit-image
    blender/bin/python lat_pulldown.py OUT_DIR --accent '#facc15' [--still 0.5] [--light]

Without --still it writes frame_000.png... from bar down to bar up. loop.sh turns them into the video.
"""
from common import *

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

def body(p):
    bar, core, arms, info, (H, u, f) = pose(p)
    def glow(v):
        # Which skin lies over the lats and the biceps
        q = v - np.array(H); a, y, w = q @ np.array(u), np.abs(q[:, 1]), q @ np.array(f)
        onarm = S(melt(v, core, .035) - melt(v, arms, .022) + .006, .02); lift = .055 * (1 - p)
        lat = S(y - .016, .012) * S(.335 + (.62 + lift) * y - a, .014) * S(a - .115 - .85 * y, .014) * S(.012 - w, .03) * (1 - onarm); m = lat * (.62 + .38 * p)
        for sh, e, bi in info:
            d = e - sh; L = d.length; d = np.array(d / L); r = v - np.array(sh); t = r @ d / L; side = (r - (t * L)[:, None] * d) @ np.array(bi); near = np.sqrt(((r - (t * L)[:, None] * d) ** 2).sum(1)) < .08
            m = np.maximum(m, S(t - .27, .06) * S(.9 - t, .06) * S(side - .012, .02) * near * onarm * (.16 + .3 * p))
        return m
    return skin(core, arms, (-.42, -.72, 0), (.70, .72, 1.80), glow), bar

moving = []
def place(p):
    global moving
    for o in moving: drop(o)
    o, bar = body(p); moving = [o]; up = 1.735 - bar.z; z = bar.z
    moving.append(tube([(bar.x, -.60, z - .135), (bar.x, -.56, z - .115), (bar.x, -.34, z - .01), (bar.x, -.28, z), (bar.x, .28, z), (bar.x, .34, z - .01), (bar.x, .56, z - .115), (bar.x, .60, z - .135)], .0135, CHROME))
    for s in (-1, 1): moving.append(tube([(bar.x, s * .37, z - .024), (bar.x, s * .57, z - .12)], .0175, RUBBER))
    moving += [tube([(bar.x, 0, z), (bar.x, 0, z + .06)], .011, CHROME), tube([(bar.x, 0, z + .06), (BX + .005, 0, TOP - .02)], .0045, CABLE), tube([(BX + .06, 0, TOP + .038), (SX, 0, TOP + .038)], .0045, CABLE)]
    for i in range(6): moving.append(box((SX, 0, .095 + (8 + i) * .031 + up), (.12, .36, .027), PLATE, .004))
    top = .095 + 13 * .031 + up; moving += [tube([(SX, 0, top), (SX, 0, TOP - .02)], .0045, CABLE), box((SX, 0, top + .03), (.05, .06, .04), CHROME, .006), disc((SX - .075, 0, .095 + 8 * .031 + up), .017, .05, PIN)]
    moving[-1].rotation_euler = (0, math.pi / 2, 0)

studio((-3.3, -2.85, 1.72), (.36, 0, 1.055), 60)
run(place)
