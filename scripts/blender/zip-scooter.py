"""
Zip One electric scooter (Blender 5.x, bpy; tested on 5.2.2).

Builds the scooter procedurally (real scale, metres; X = forward, Y = left/right, Z = up; origin on the ground
under the middle of the wheelbase) and renders the B1 references from site/DESIGN.md.

RUN (from the repo root):
  blender -b -P scripts/blender/zip-scooter.py -- --render              B1: raw/b1-ref-34.png + raw/b1-side.png (dark studio)
  ... -- --quick         64 samples, for checking light and framing fast
  ... -- --only 34       just one view (34 · side)
  ... -- --cut           also transparent cut-outs: raw/b1-34-cut.png, raw/b1-side-cut.png
  ... -- --paint chalk   body paint: graphite (default) · chalk · cyan · sodium
  ... -- --blend         also saves raw/blender/zip-scooter.blend

How it is built
- Body panels are side profiles (smoothed with Chaikin) extruded across Y, tapered, then softened with a Bevel modifier
  (harden normals) so flat sides stay clean and every edge carries a soft highlight, like a moulded panel.
- Panels are separate pieces with real 2–3 mm gaps (shut lines) over a dark inner core.
- Tyres are lathed and the tread is real geometry: a directional V groove pattern pushed into the crown.
- Rims: barrel + machined lip + five split spokes; front disc with drilled holes (boolean) and a cyan caliper.
- Single-sided brushed swingarm with the hub motor on the left; telescopic fork; seat with two-level cushion,
  leather grain and real stitches placed along the top.
"""

import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.geometry import delaunay_2d_cdt

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "raw"
ARGS = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []


def arg(name, default=None):
    return ARGS[ARGS.index(name) + 1] if name in ARGS else default


PAINTS = {"graphite": "#2A2F35", "chalk": "#E6E4DE", "cyan": "#00C8E0", "sodium": "#E8843A"}
PAINT = arg("--paint", "graphite")
MODEL = arg("--model", "v2")  # v2 = restyled to M1 + M2 (default) · v1 = the first procedural B1
STUDIO = arg("--studio", "dark")  # dark (B1 rig) · grey (seamless mid-grey, to compare with M1/M2)

# ---------------------------------------------------------------- helpers


def srgb(hex_str, alpha=1.0):
    h = hex_str.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(h[i : i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, alpha)


def new_obj(name, bm, mat=None, smooth=True):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    if mat:
        me.materials.append(mat)
    return ob


def bevel(ob, width, segs=5, angle=30, harden=True):
    m = ob.modifiers.new("bevel", "BEVEL")
    m.width = width
    m.segments = segs
    m.limit_method = "ANGLE"
    m.angle_limit = math.radians(angle)
    m.harden_normals = harden
    m.use_clamp_overlap = True
    m.profile = 0.5
    return m


def spline(pts, corners=(), step=0.005):
    """Closed centripetal Catmull-Rom through the points; indices in `corners` stay sharp. Resampled ~step apart."""
    P = [Vector((x, z)) for x, z in pts]
    n = len(P)
    out = []
    for i in range(n):
        p1, p2 = P[i], P[(i + 1) % n]
        p0 = p1 if i in corners else P[i - 1]
        p3 = p2 if (i + 1) % n in corners else P[(i + 2) % n]
        if (p0 - p1).length < 1e-9:
            p0 = p1 - (p2 - p1) * 0.01
        if (p3 - p2).length < 1e-9:
            p3 = p2 + (p2 - p1) * 0.01
        t0 = 0.0
        t1 = t0 + (p1 - p0).length ** 0.5
        t2 = t1 + (p2 - p1).length ** 0.5
        t3 = t2 + (p3 - p2).length ** 0.5
        steps = max(2, int((p2 - p1).length / step))
        for k in range(steps):
            t = t1 + (t2 - t1) * k / steps
            a1 = p0 * ((t1 - t) / (t1 - t0)) + p1 * ((t - t0) / (t1 - t0))
            a2 = p1 * ((t2 - t) / (t2 - t1)) + p2 * ((t - t1) / (t2 - t1))
            a3 = p2 * ((t3 - t) / (t3 - t2)) + p3 * ((t - t2) / (t3 - t2))
            b1 = a1 * ((t2 - t) / (t2 - t0)) + a2 * ((t - t0) / (t2 - t0))
            b2 = a2 * ((t3 - t) / (t3 - t1)) + a3 * ((t - t1) / (t3 - t1))
            out.append(b1 * ((t2 - t) / (t2 - t1)) + b2 * ((t - t1) / (t2 - t1)))
    return [(v.x, v.y) for v in out]


def _point_in_poly(x, z, poly):
    inside = False
    n = len(poly)
    j = n - 1
    for i in range(n):
        xi, zi = poly[i]
        xj, zj = poly[j]
        if (zi > z) != (zj > z) and x < (xj - xi) * (z - zi) / (zj - zi + 1e-12) + xi:
            inside = not inside
        j = i
    return inside


def _dist_to_poly(x, z, poly):
    best = 1e9
    n = len(poly)
    for i in range(n):
        ax, az = poly[i]
        bx, bz = poly[(i + 1) % n]
        dx, dz = bx - ax, bz - az
        L = dx * dx + dz * dz
        t = 0.0 if L == 0 else max(0.0, min(1.0, ((x - ax) * dx + (z - az) * dz) / L))
        px, pz = ax + t * dx - x, az + t * dz - z
        best = min(best, px * px + pz * pz)
    return best ** 0.5


def profile_prism(name, pts_xz, half_w, mat, bev=0.02, segs=6, taper=None, y0=0.0, corners=(), bulge=0.0,
                  bulge_d=0.07, bow=0.0, crown_up=0.0, grid=0.009, rim_cuts=10, smooth=True, crease=0.0, offset=0.0, crease_fwd=False, side_fn=None):
    """A moulded panel: a closed XZ outline (Catmull-Rom) extruded across Y around y0.
    bulge   side faces swell outward by this much (eased in over bulge_d from the edge)
    bow     the rim (the panel's thickness surface) bows outward across Y like a barrel
    crown_up extra bow on upward-facing rim (seat cushion crown)
    taper(x, z) → Y scale."""
    poly = spline(pts_xz, corners) if smooth else list(pts_xz)
    if offset:
        a2 = sum(poly[i][0] * poly[(i + 1) % len(poly)][1] - poly[(i + 1) % len(poly)][0] * poly[i][1] for i in range(len(poly)))
        sg = 1 if a2 > 0 else -1
        nn = len(poly)
        moved = []
        for i in range(nn):
            ax, az = poly[i - 1]
            bx, bz = poly[(i + 1) % nn]
            tx, tz = bx - ax, bz - az
            L = (tx * tx + tz * tz) ** 0.5 or 1.0
            moved.append((poly[i][0] + sg * tz / L * offset, poly[i][1] - sg * tx / L * offset))
        poly = moved
    area = sum(poly[i][0] * poly[(i + 1) % len(poly)][1] - poly[(i + 1) % len(poly)][0] * poly[i][1]
               for i in range(len(poly)))
    if area < 0:
        poly = poly[::-1]
    n = len(poly)
    # interior grid points for a smooth bulge
    xs = [p[0] for p in poly]
    zs = [p[1] for p in poly]
    pts2 = [Vector(p) for p in poly]
    if bulge > 0 or side_fn:
        x = min(xs) + grid / 2
        while x < max(xs):
            z = min(zs) + grid / 2
            while z < max(zs):
                if _point_in_poly(x, z, poly) and _dist_to_poly(x, z, poly) > grid * 0.45:
                    pts2.append(Vector((x, z)))
                z += grid
            x += grid
    vco, _e, faces, orig_v, _oe, _of = delaunay_2d_cdt(pts2, [], [list(range(n))], 1, 1e-7)
    out_of = {}
    for oi, origs in enumerate(orig_v):
        for k in origs:
            if k < n:
                out_of[k] = oi

    def bul(d):
        if bulge <= 0:
            return 0.0
        t = min(1.0, d / bulge_d)
        return bulge * (1 - (1 - t) ** 2)

    bm = bmesh.new()
    sides = {}
    for side in (-1, 1):
        vs = []
        for co in vco:
            d = 0.0 if bulge <= 0 else _dist_to_poly(co.x, co.y, poly)
            sf = side_fn(co.x, co.y) if side_fn else 0.0
            vs.append(bm.verts.new((co.x, y0 + side * (half_w + bul(d) + sf), co.y)))
        sides[side] = vs
        for f in faces:
            fv = [vs[i] for i in f]
            if len(set(fv)) >= 3:
                bm.faces.new(fv if side > 0 else fv[::-1])
    # rim with columns across Y, bowed outward along the outline normal
    rim = []
    for i in range(n):
        ax, az = poly[i - 1]
        bx, bz = poly[(i + 1) % n]
        tx, tz = bx - ax, bz - az
        L = (tx * tx + tz * tz) ** 0.5 or 1.0
        nx, nz = tz / L, -tx / L  # outward for CCW
        col = [sides[-1][out_of[i]]]
        for c in range(1, rim_cuts):
            yn = -1 + 2 * c / rim_cuts
            amt = (bow + crown_up * max(0.0, nz)) * (1 - yn * yn) + crease * (1 - abs(yn)) * (min(1.0, max(0.0, nx * 1.6)) if crease_fwd else 1.0)
            px, pz = poly[i]
            hw_i = half_w + (side_fn(px, pz) if side_fn else 0.0)
            col.append(bm.verts.new((px + nx * amt, y0 + yn * hw_i, pz + nz * amt)))
        col.append(sides[1][out_of[i]])
        rim.append(col)
    for i in range(n):
        a, b = rim[i], rim[(i + 1) % n]
        for c in range(rim_cuts):
            q = (a[c], b[c], b[c + 1], a[c + 1])
            if len(set(q)) == 4:
                try:
                    bm.faces.new(q)
                except ValueError:
                    pass
    if taper:
        for v in bm.verts:
            s_ = taper(v.co.x, v.co.z)
            v.co.y = y0 + (v.co.y - y0) * s_
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-7)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = new_obj(name, bm, mat)
    if bev:
        bevel(ob, bev, segs)
    return ob


def lathe(name, prof_ry, mat, seg=128, closed=True, center=(0, 0, 0), deform=None):
    """Revolve (r, y) profile around the Y axis. deform(theta, r, y, idx) → (r, y)."""
    bm = bmesh.new()
    rings = []
    n = len(prof_ry)
    for s in range(seg):
        th = 2 * math.pi * s / seg
        ring = []
        for k, (r, y) in enumerate(prof_ry):
            if deform:
                r, y = deform(th, r, y, k)
            ring.append(bm.verts.new((center[0] + r * math.cos(th), center[1] + y, center[2] + r * math.sin(th))))
        rings.append(ring)
    for s in range(seg):
        a, b = rings[s], rings[(s + 1) % seg]
        last = n if closed else n - 1
        for k in range(last):
            k2 = (k + 1) % n
            bm.faces.new((a[k], a[k2], b[k2], b[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return new_obj(name, bm, mat)


def box(name, size, mat, loc=(0, 0, 0), rot=(0, 0, 0), bev=0.004, segs=3):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    ob = new_obj(name, bm, mat)
    ob.location = loc
    ob.rotation_euler = rot
    if bev:
        bevel(ob, bev, segs)
    return ob


def cyl_between(name, p0, p1, r, mat, seg=48, bev=0.0015):
    p0, p1 = Vector(p0), Vector(p1)
    d = p1 - p0
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=d.length)
    ob = new_obj(name, bm, mat)
    ob.location = (p0 + p1) / 2
    ob.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    if bev:
        bevel(ob, bev, 2)
    return ob


# ---------------------------------------------------------------- scene + materials


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.unit_settings.system = "METRIC"
    return sc


def principled(name, base, rough=0.5, metal=0.0, coat=0.0, coat_rough=0.03, emit=None, emit_str=0.0, aniso=0.0,
               spec=0.5, transmission=0.0, ior=1.45, alpha=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = srgb(base)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Specular IOR Level"].default_value = spec
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = coat_rough
    b.inputs["Anisotropic"].default_value = aniso
    b.inputs["Transmission Weight"].default_value = transmission
    b.inputs["IOR"].default_value = ior
    b.inputs["Alpha"].default_value = alpha
    if emit:
        b.inputs["Emission Color"].default_value = srgb(emit)
        b.inputs["Emission Strength"].default_value = emit_str
    return m


def add_bump(m, kind="noise", scale=300.0, strength=0.1, detail=4.0, wave_axis=None):
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    co = nt.nodes.new("ShaderNodeTexCoord")
    if kind == "noise":
        tex = nt.nodes.new("ShaderNodeTexNoise")
        tex.inputs["Scale"].default_value = scale
        tex.inputs["Detail"].default_value = detail
        nt.links.new(co.outputs["Object"], tex.inputs["Vector"])
        out = tex.outputs["Fac"]
    elif kind == "brushed":  # stretched noise along X → brushed metal
        mp = nt.nodes.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = (2.0, 400.0, 400.0)
        nt.links.new(co.outputs["Object"], mp.inputs["Vector"])
        tex = nt.nodes.new("ShaderNodeTexNoise")
        tex.inputs["Scale"].default_value = scale
        tex.inputs["Detail"].default_value = 8.0
        nt.links.new(mp.outputs["Vector"], tex.inputs["Vector"])
        out = tex.outputs["Fac"]
    else:  # ribbed grips
        tex = nt.nodes.new("ShaderNodeTexWave")
        tex.inputs["Scale"].default_value = scale
        tex.bands_direction = wave_axis or "Y"
        nt.links.new(co.outputs["Object"], tex.inputs["Vector"])
        out = tex.outputs["Fac"]
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = strength
    bump.inputs["Distance"].default_value = 0.0005
    nt.links.new(out, bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    return m


def materials():
    paint_hex = PAINTS[PAINT]
    light_paint = PAINT == "chalk"
    M = {}
    M["paint"] = principled("paint", paint_hex, rough=0.32, metal=0.0 if light_paint else 0.35, coat=1.0, coat_rough=0.04)
    M["trim"] = add_bump(principled("trim_black", "#050607", rough=0.28, spec=0.35, coat=0.6, coat_rough=0.08), scale=900, strength=0.02)
    M["gloss_black"] = principled("gloss_black", "#08090B", rough=0.12, coat=1.0, coat_rough=0.02)
    M["core"] = principled("core", "#050607", rough=0.8)
    M["brushed"] = add_bump(principled("brushed_alu", "#B9BEC4", rough=0.28, metal=1.0, aniso=0.8), "brushed", 6.0, 0.08)
    M["rim"] = principled("rim", "#1A1D21", rough=0.25, metal=0.9, coat=0.6, coat_rough=0.05)
    M["machined"] = add_bump(principled("machined", "#D3D7DB", rough=0.18, metal=1.0, aniso=0.6), "brushed", 6.0, 0.05)
    M["tyre"] = add_bump(principled("tyre", "#0D0E0F", rough=0.8, spec=0.25), scale=1500, strength=0.08)
    M["disc"] = add_bump(principled("disc", "#6E7378", rough=0.35, metal=1.0, aniso=0.4), "brushed", 10.0, 0.05)
    M["caliper"] = principled("caliper", "#00C8E0", rough=0.3, coat=1.0, coat_rough=0.05)
    M["led_ring"] = principled("led_ring", "#00D8FF", rough=0.1, emit="#00D8FF", emit_str=7.0)
    M["led_line"] = principled("led_line", "#00E5FF", rough=0.2, emit="#00E5FF", emit_str=25.0)
    M["tail"] = principled("tail", "#FF3B2A", rough=0.15, emit="#FF4A2E", emit_str=10.0, coat=1.0)
    M["reflector"] = principled("reflector", "#C9CED3", rough=0.08, metal=1.0)
    M["lens"] = principled("lens", "#FFFFFF", rough=0.02, transmission=1.0, ior=1.5)
    M["lens_glow"] = principled("lens_glow", "#E8FDFF", rough=0.05, emit="#C8FBFF", emit_str=6.0)
    M["seat"] = add_bump(principled("seat_leather", "#0B0C0D", rough=0.62, spec=0.10),
                         scale=420, strength=0.18)
    M["stitch"] = add_bump(principled("stitch", "#7C8893", rough=0.85), scale=4000, strength=0.3)
    M["grip"] = add_bump(principled("grip", "#0E0F10", rough=0.72, spec=0.2), "wave", 160.0, 0.35, wave_axis="Y")
    M["mirror"] = principled("mirror", "#E0E4E8", rough=0.02, metal=1.0)
    M["floor"] = principled("floor", "#0B0D10", rough=0.32, spec=0.5)
    M["floor_grey"] = principled("floor_grey", "#8E9093", rough=0.7, spec=0.3)
    if MODEL == "v2" and PAINT == "graphite":  # M1's satin graphite: lighter, metallic, soft coat
        M["paint"] = principled("paint_v2", "#52575D", rough=0.36, metal=0.45, coat=0.45, coat_rough=0.12)
    M["screen"] = principled("screen", "#050608", rough=0.05, coat=1.0)
    M["rim_black"] = principled("rim_black", "#0A0B0C", rough=0.22, coat=0.8, coat_rough=0.05)
    M["lens_dark"] = principled("lens_dark", "#07090B", rough=0.06, coat=1.0, emit="#00D8FF", emit_str=0.35)
    M["screen_glow"] = principled("screen_glow", "#0A1A20", rough=0.05, emit="#00B8D8", emit_str=0.8)
    return M


# ---------------------------------------------------------------- geometry

AXLE_R, AXLE_F = (-0.68, 0.23), (0.62, 0.23)
TYRE_R = 0.23


def wheel(prefix, cx, M, front):
    cz = AXLE_F[1]
    seg = 1440
    # tyre cross-section (r, y): bead → sidewall bulge → crown → back
    prof = [(0.150, -0.042)]
    for i in range(61):
        phi = math.radians(-90 + 180 * i / 60)
        c, s = math.cos(phi), math.sin(phi)
        r = 0.188 + 0.042 * (abs(c) ** (2 / 2.6))
        y = 0.056 * math.copysign(abs(s) ** (2 / 2.6), s)
        prof.append((r, y))
    prof.append((0.150, 0.042))
    prof = prof[::-1]  # outward normals

    pitch = 52

    def smooth(e0, e1, x):
        t = min(1.0, max(0.0, (x - e0) / (e1 - e0)))
        return t * t * (3 - 2 * t)

    def tread(th, r, y, k):
        yn = y / 0.056
        if r < 0.205 or abs(yn) > 0.9:
            return r, y
        u = th * pitch / (2 * math.pi) + 0.55 * abs(yn) * (1 if front else -1)
        g = u - math.floor(u)
        groove = smooth(0.0, 0.04, g) * (1 - smooth(0.18, 0.22, g))  # 1 inside the groove
        groove *= 1 - smooth(0.78, 0.9, abs(yn))
        groove *= smooth(0.10, 0.16, abs(yn))  # keep a solid centre rib
        centre = 1 - smooth(0.02, 0.05, abs(yn))  # thin centre channel
        d = 0.0042 * max(groove, centre * 0.7)
        return r - d, y

    t = lathe(f"{prefix}_tyre", prof, M["tyre"], seg=seg, closed=False, center=(cx, 0, cz), deform=tread)

    # rim barrel (closed profile) + machined outer lip
    barrel = [(0.150, -0.040), (0.157, -0.040), (0.157, -0.034), (0.147, -0.030), (0.143, -0.018), (0.143, 0.018),
              (0.147, 0.030), (0.157, 0.034), (0.157, 0.040), (0.150, 0.040), (0.140, 0.032), (0.137, 0.0), (0.140, -0.032)]
    lathe(f"{prefix}_rim", barrel, M["rim"], seg=160, center=(cx, 0, cz))
    lip = [(0.1505, -0.0415), (0.1575, -0.0415), (0.1578, -0.0395), (0.1505, -0.0395)]
    lathe(f"{prefix}_lip", lip, M["machined"], seg=160, center=(cx, 0, cz))
    # hub
    hub = [(0.0, -0.034), (0.040, -0.034), (0.046, -0.026), (0.046, 0.026), (0.040, 0.034), (0.0, 0.034)]
    lathe(f"{prefix}_hub", hub, M["rim"], seg=96, closed=False, center=(cx, 0, cz))
    cap = [(0.0, -0.0352), (0.018, -0.0352), (0.020, -0.0335), (0.0, -0.0335)]
    lathe(f"{prefix}_cap", cap, M["machined"], seg=64, center=(cx, 0, cz))
    # five split spokes (Y shape), slightly dished toward the outer (−Y) face
    for k in range(5):
        base = 2 * math.pi * k / 5 + (0.3 if front else 0.0)
        for side in (-1, 1):
            ang = base + side * math.radians(7)
            bm = bmesh.new()
            r0, r1 = 0.040, 0.142
            w0, w1 = 0.020, 0.011
            d0, d1 = 0.026, 0.016
            pts = []
            for r, w, d, yoff in ((r0, w0, d0, 0.0), (r1, w1, d1, -0.014)):
                for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    pts.append((r, sx * w / 2, yoff + sy * d / 2))
            vs = []
            for r, tw, yy in pts:
                # spokes fan: the inner end sits at the base angle, the outer end at ang
                a = base if r == r0 else ang
                ca, sa = math.cos(a), math.sin(a)
                x = r * ca - tw * sa
                z = r * sa + tw * ca
                vs.append(bm.verts.new((cx + x, yy, cz + z)))
            for f in ((0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)):
                bm.faces.new([vs[i] for i in f])
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            sp = new_obj(f"{prefix}_spoke{k}{side}", bm, M["rim"])
            bevel(sp, 0.0035, 3, angle=25)
    return t


def brake_disc(cx, cz, y, M):
    prof = [(0.062, y - 0.0022), (0.112, y - 0.0022), (0.112, y + 0.0022), (0.062, y + 0.0022)]
    d = lathe("front_disc", prof, M["disc"], seg=160, center=(cx, 0, cz))
    # drilled holes: boolean with a ring of small cylinders
    bm = bmesh.new()
    for ring_r, n, off in ((0.080, 18, 0.0), (0.096, 18, 0.5)):
        for i in range(n):
            a = 2 * math.pi * (i + off) / n
            mat = Matrix.Translation((cx + ring_r * math.cos(a), y, cz + ring_r * math.sin(a))) @ Matrix.Rotation(
                math.pi / 2, 4, "X")
            bmesh.ops.create_cone(bm, cap_ends=True, segments=16, radius1=0.0038, radius2=0.0038, depth=0.02,
                                  matrix=mat)
    holes = new_obj("disc_holes", bm, None, smooth=False)
    b = d.modifiers.new("holes", "BOOLEAN")
    b.object = holes
    b.operation = "DIFFERENCE"
    b.solver = "EXACT"
    holes.hide_render = True
    holes.hide_viewport = True
    # carrier spider to the hub
    carrier = [(0.040, y - 0.003), (0.064, y - 0.003), (0.064, y + 0.003), (0.040, y + 0.003)]
    lathe("disc_carrier", carrier, M["rim"], seg=96, center=(cx, 0, cz))
    # caliper at the back-top of the disc
    a = math.radians(125)
    box("caliper", (0.075, 0.034, 0.042), M["caliper"],
        loc=(cx + 0.098 * math.cos(a), y - 0.004, cz + 0.098 * math.sin(a)), rot=(0, -(a - math.pi / 2), 0),
        bev=0.008, segs=4)


def arch_band(name, cx, cz, r_in, r_out, half_w, a0, a1, mat, steps=48, bev=0.003):
    bm = bmesh.new()
    rings = []
    for i in range(steps + 1):
        a = math.radians(a0 + (a1 - a0) * i / steps)
        ring_v = []
        for r, y in ((r_out, -half_w), (r_out, half_w), (r_in, half_w), (r_in, -half_w)):
            ring_v.append(bm.verts.new((cx + r * math.cos(a), y, cz + r * math.sin(a))))
        rings.append(ring_v)
    for i in range(steps):
        a, b = rings[i], rings[i + 1]
        for k in range(4):
            bm.faces.new((a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = new_obj(name, bm, mat)
    bevel(ob, bev, 3)
    return ob


FORK_TOP = (0.455, 0.60)  # where the fork enters the apron
HEAD = (0.245, 1.095)     # handlebar centre (on the steering axis)


def build(M):
    paint, trim = M["paint"], M["trim"]

    # dark filler behind the shut lines between deck, apron and rear body
    box("core_deck", (0.44, 0.28, 0.08), M["core"], loc=(0.05, 0, 0.255), bev=0)

    # ---- floorboard: thin painted deck over a black skirt, ribbed mat, cyan LED line underneath
    profile_prism("deck", [(-0.215, 0.300), (0.305, 0.300), (0.315, 0.285), (0.300, 0.262), (-0.215, 0.262)],
                  0.180, paint, bev=0.010, segs=5, corners=(0, 4), bow=0.004)
    profile_prism("deck_skirt", [(-0.25, 0.258), (0.31, 0.258), (0.27, 0.190), (-0.14, 0.190), (-0.26, 0.225)],
                  0.168, trim, bev=0.012, segs=4, bulge=0.004, bow=0.006)
    profile_prism("deck_mat", [(-0.14, 0.3045), (0.235, 0.3045), (0.235, 0.2995), (-0.14, 0.2995)], 0.142,
                  M["grip"], bev=0.002, segs=2, smooth=False, rim_cuts=1)
    for s_ in (-1, 1):
        box(f"led_line{s_}", (0.36, 0.006, 0.005), M["led_line"], loc=(0.03, s_ * 0.166, 0.195), bev=0.0015, segs=2)

    # ---- front apron: nose over the front wheel, leans back to the handlebar, narrows toward the top
    apron_pts = [(0.175, 0.300), (0.395, 0.300), (0.428, 0.420), (0.470, 0.555), (0.452, 0.700), (0.412, 0.860),
                 (0.358, 1.000), (0.318, 1.050), (0.220, 1.058), (0.160, 1.010), (0.150, 0.800), (0.170, 0.560),
                 (0.150, 0.380)]
    profile_prism("apron", apron_pts, 0.172, paint, bev=0.018, segs=7, bulge=0.016, bulge_d=0.09, bow=0.012,
                  taper=lambda x, z: 1.0 - 0.36 * min(1.0, max(0.0, (z - 0.32) / 0.74)))

    # ---- round LED ring headlight on the apron's front face
    n = Vector((0.968, 0.0, 0.25)).normalized()
    centre = Vector((0.436, 0.0, 0.785))

    def at(ob, offset=0.0):
        ob.location = centre + n * offset
        ob.rotation_euler = n.to_track_quat("Z", "Y").to_euler()

    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=128, radius1=0.081, radius2=0.079, depth=0.014)
    bezel = new_obj("lamp_bezel", bm, M["gloss_black"])
    bevel(bezel, 0.004, 4)
    at(bezel, 0.004)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=96, radius1=0.061, radius2=0.061, depth=0.004)
    at(new_obj("lamp_reflector", bm, M["reflector"]), 0.0115)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=64, radius1=0.024, radius2=0.021, depth=0.018)
    at(new_obj("lamp_projector", bm, M["gloss_black"]), 0.016)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=64, radius1=0.016, radius2=0.016, depth=0.002)
    at(new_obj("lamp_projector_lens", bm, M["lens_glow"]), 0.0255)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.066, minor_radius=0.0062, major_segments=160, minor_segments=24)
    ring = bpy.context.active_object
    ring.name = "lamp_ring"
    ring.data.materials.append(M["led_ring"])
    for p in ring.data.polygons:
        p.use_smooth = True
    at(ring, 0.0150)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=128, radius1=0.0765, radius2=0.0765, depth=0.003)
    bm.free()

    # ---- handlebar pod (with a dark screen on top), bars, grips, levers, mirrors
    hx, hz = HEAD
    profile_prism("pod", [(hx - 0.120, hz - 0.045), (hx + 0.095, hz - 0.050), (hx + 0.128, hz - 0.012),
                          (hx + 0.100, hz + 0.030), (hx - 0.100, hz + 0.040), (hx - 0.140, hz + 0.000)],
                  0.105, paint, bev=0.016, segs=6, bulge=0.012, bulge_d=0.05, bow=0.01,
                  taper=lambda x, z: 1.0 - 0.30 * max(0.0, (x - hx) / 0.13))
    profile_prism("pod_screen", [(hx - 0.105, hz + 0.0385), (hx + 0.020, hz + 0.0335), (hx + 0.020, hz + 0.0365),
                                 (hx - 0.105, hz + 0.0415)], 0.068, M["screen"], bev=0.002, segs=2, smooth=False,
                  rim_cuts=1)
    bar_x, bar_z = hx - 0.012, hz - 0.002
    cyl_between("bar", (bar_x, -0.33, bar_z), (bar_x, 0.33, bar_z), 0.011, M["trim"])
    for s_ in (-1, 1):
        cyl_between(f"grip{s_}", (bar_x, s_ * 0.232, bar_z), (bar_x, s_ * 0.352, bar_z), 0.0175, M["grip"], bev=0.004)
        cyl_between(f"barend{s_}", (bar_x, s_ * 0.352, bar_z), (bar_x, s_ * 0.364, bar_z), 0.0185, M["machined"])
        cyl_between(f"lever{s_}", (bar_x + 0.022, s_ * 0.205, bar_z + 0.006), (bar_x + 0.040, s_ * 0.335, bar_z),
                    0.0045, M["machined"])
        box(f"switch{s_}", (0.040, 0.030, 0.034), M["trim"], loc=(bar_x, s_ * 0.212, bar_z), bev=0.008, segs=3)
        cyl_between(f"mirror_stalk{s_}", (bar_x - 0.005, s_ * 0.215, bar_z + 0.02),
                    (bar_x - 0.03, s_ * 0.262, bar_z + 0.150), 0.0055, M["trim"])
        head = profile_prism(f"mirror_head{s_}", [(-0.060, -0.030), (0.060, -0.026), (0.064, 0.026), (-0.056, 0.032)],
                             0.011, M["gloss_black"], bev=0.007, segs=4, bulge=0.004, bulge_d=0.02)
        head.location = (bar_x - 0.038, s_ * 0.282, bar_z + 0.172)
        head.rotation_euler = (0, 0, s_ * math.radians(10))

    # ---- telescopic fork from the apron nose down to the axle (brushed upper, gloss black lower)
    fx, fz = FORK_TOP
    for s_ in (-1, 1):
        y = s_ * 0.080
        mid = (AXLE_F[0] - (AXLE_F[0] - fx) * 0.45, y, AXLE_F[1] + (fz - AXLE_F[1]) * 0.45)
        cyl_between(f"fork_upper{s_}", (fx, y, fz), mid, 0.016, M["brushed"])
        cyl_between(f"fork_lower{s_}", mid, (AXLE_F[0] + 0.006, y, AXLE_F[1] - 0.018), 0.021, M["gloss_black"])
        cyl_between(f"fork_seal{s_}", (mid[0] + 0.004, y, mid[2] - 0.008), (mid[0] - 0.003, y, mid[2] + 0.008), 0.0225,
                    M["trim"])
    cyl_between("axle_front", (AXLE_F[0], -0.098, AXLE_F[1]), (AXLE_F[0], 0.098, AXLE_F[1]), 0.0085, M["machined"])
    # front fender hugging the wheel, painted, with a black inner liner
    arch_band("front_fender", AXLE_F[0], AXLE_F[1], 0.247, 0.253, 0.064, 18, 128, paint, bev=0.0025)

    # ---- rear body: one sweeping panel from the floorboard, over the rear wheel, upswept tail
    rear_taper = lambda x, z: 1.0 - 0.34 * min(1.0, max(0.0, (-x - 0.25) / 0.66))
    # painted upper panel (seat base → tail), split from a black lower panel along a rising sweep line
    upper = [(-0.098, 0.528), (-0.500, 0.572), (-0.893, 0.640), (-0.905, 0.668), (-0.890, 0.712), (-0.700, 0.738),
             (-0.300, 0.745), (-0.110, 0.742), (-0.072, 0.705), (-0.070, 0.600)]
    profile_prism("rear_body", upper, 0.165, paint, bev=0.016, segs=7, corners=(0, 1, 2), bulge=0.009,
                  bulge_d=0.07, bow=0.012, taper=rear_taper)
    lower = [(-0.200, 0.300), (-0.330, 0.330), (-0.500, 0.420), (-0.680, 0.505), (-0.850, 0.596), (-0.884, 0.630),
             (-0.500, 0.564), (-0.102, 0.521), (-0.096, 0.460), (-0.120, 0.380)]
    profile_prism("rear_lower", lower, 0.156, trim, bev=0.012, segs=5, corners=(5, 6, 7), bulge=0.006,
                  bulge_d=0.06, bow=0.008, taper=rear_taper)
    # a thin cyan light line in the shut line between the two panels
    for s_ in (-1, 1):
        pts = [(-0.11, 0.5245), (-0.50, 0.5675), (-0.86, 0.6315)]
        for i in range(len(pts) - 1):
            (x0, z0), (x1, z1) = pts[i], pts[i + 1]
            ym = 0.165 * rear_taper((x0 + x1) / 2, 0.55) - 0.004
            cyl_between(f"rear_led{s_}{i}", (x0, s_ * (0.165 * rear_taper(x0, z0) - 0.004), z0),
                        (x1, s_ * (0.165 * rear_taper(x1, z1) - 0.004), z1), 0.0018, M["led_line"], seg=12, bev=0)
    # tail light: a thin glowing strip set into the tail face
    profile_prism("tail_light", [(-0.893, 0.660), (-0.880, 0.700), (-0.874, 0.698), (-0.887, 0.658)], 0.085,
                  M["tail"], bev=0.002, segs=2, smooth=False, rim_cuts=4, bow=0.003)
    # ---- seat: two-level cushion, crowned top, leather grain
    seat_pts = [(-0.085, 0.748), (-0.062, 0.792), (-0.095, 0.828), (-0.420, 0.820), (-0.480, 0.842),
                (-0.800, 0.856), (-0.880, 0.825), (-0.878, 0.748)]
    seat_half = 0.152
    seat_taper = lambda x, z: 1.0 - 0.30 * min(1.0, max(0.0, (-x - 0.30) / 0.58))
    profile_prism("seat", seat_pts, seat_half, M["seat"], bev=0.030, segs=9, corners=(0, 7), bulge=0.006,
                  bulge_d=0.03, bow=0.010, crown_up=0.016, taper=seat_taper, rim_cuts=14)
    # seat base (thin black pan under the cushion)
    profile_prism("seat_pan", [(-0.080, 0.738), (-0.885, 0.738), (-0.885, 0.752), (-0.080, 0.752)], seat_half + 0.002,
                  trim, bev=0.004, segs=2, smooth=False, rim_cuts=1, taper=seat_taper)
    # stitches: two rows along the top + one across the rider/pillion step
    top = spline(seat_pts, corners=(0, 7), step=0.004)
    top = [p for p in top if p[1] > 0.808 and -0.85 < p[0] < -0.10]
    top.sort(key=lambda p: p[0])
    bm = bmesh.new()

    def surf_z(x, z, yn):
        # rim surface height at lateral position yn (matches the crown in profile_prism)
        return z + (0.010 + 0.016) * (1 - yn * yn)

    def stitch_run(points3d, step=0.0095, length=0.0058):
        acc = 0.0
        for i in range(len(points3d) - 1):
            a, b = Vector(points3d[i]), Vector(points3d[i + 1])
            seg_len = (b - a).length
            if seg_len < 1e-9:
                continue
            t = 0.0
            while acc + seg_len - t >= step:
                t += step - acc
                acc = 0.0
                p = a + (b - a) * (t / seg_len)
                d = (b - a).normalized()
                mat = Matrix.Translation(p) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4()
                bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=0.00115, radius2=0.00115, depth=length,
                                      matrix=mat)
            acc += seg_len - t

    for s_ in (-1, 1):
        run = []
        for x, z in top:
            hw = seat_half * seat_taper(x, z)
            yn = (hw - 0.046) / hw
            run.append((x, s_ * yn * hw, surf_z(x, z, yn) + 0.0004))
        stitch_run(run)
    x0, z0 = -0.452, 0.832
    hw = seat_half * seat_taper(x0, z0)
    cross = []
    for i in range(41):
        yn = -0.70 + 1.40 * i / 40
        cross.append((x0, yn * hw, surf_z(x0, z0, yn) + 0.003))
    stitch_run(cross)
    new_obj("seat_stitches", bm, M["stitch"])

    # ---- single-sided brushed swingarm on the left (−Y) + hub motor, rear hugger, shock
    sw_y = -0.100
    profile_prism("swingarm", [(-0.165, 0.330), (-0.250, 0.352), (-0.600, 0.282), (-0.715, 0.262), (-0.745, 0.215),
                               (-0.690, 0.188), (-0.600, 0.200), (-0.250, 0.282), (-0.160, 0.292)], 0.020,
                  M["brushed"], bev=0.009, segs=5, y0=sw_y, bulge=0.004, bulge_d=0.02, bow=0.004)
    hubmotor = [(0.0, sw_y + 0.022), (0.078, sw_y + 0.022), (0.086, sw_y + 0.012), (0.086, sw_y - 0.016),
                (0.078, sw_y - 0.026), (0.0, sw_y - 0.026)]
    lathe("hub_motor", hubmotor, M["trim"], seg=128, closed=False, center=(AXLE_R[0], 0, AXLE_R[1]))
    ring_m = [(0.052, sw_y - 0.0262), (0.070, sw_y - 0.0262), (0.070, sw_y - 0.0280), (0.052, sw_y - 0.0280)]
    lathe("hub_motor_ring", ring_m, M["machined"], seg=128, center=(AXLE_R[0], 0, AXLE_R[1]))
    arch_band("rear_hugger", AXLE_R[0], AXLE_R[1], 0.246, 0.252, 0.060, 45, 135, trim)
    cyl_between("shock_body", (-0.26, 0.098, 0.335), (-0.52, 0.098, 0.470), 0.015, M["gloss_black"])
    cyl_between("shock_spring", (-0.38, 0.098, 0.398), (-0.50, 0.098, 0.460), 0.020, M["caliper"])

    # ---- wheels, front disc + cyan caliper
    wheel("front", AXLE_F[0], M, True)
    wheel("rear", AXLE_R[0], M, False)
    brake_disc(AXLE_F[0], AXLE_F[1], -0.052, M)


# ---------------------------------------------------------------- Zip One v2: restyled to the Flow master shots M1 + M2
# Every outline below is measured on raw/m2-master-side.jpg (exact left profile, front pointing left), on a grid of the
# crop (100, 400)–(2000, 1700) scaled to 1520×1040 ("G" units). Scale from the tyres: outer radius 197 G = 0.28 m.

GK = 0.28 / 197.0
G_MID, G_GROUND = 744.5, 1000.0


def G(gx, gy):
    """M2 grid point → (x forward, z up) in metres; origin on the ground at mid-wheelbase."""
    return ((G_MID - gx) * GK, (G_GROUND - gy) * GK)


def GL(pts):
    return [G(*p) for p in pts]


R_TYRE = 0.28
AX_F2 = (G(246, 806)[0], R_TYRE)
AX_R2 = (G(1243, 800)[0], R_TYRE)


def body_hw(x, z):
    """Half width of the body at (x, z): the shield narrows upward, the tail narrows rearward."""
    s = 1.0 - 0.30 * min(1.0, max(0.0, (z - 0.40) / 0.75))
    s *= 1.0 - 0.28 * min(1.0, max(0.0, (-x - 0.05) / 0.80))
    return s


BODY_HW = 0.165

# facet folds along the cyan lines (M1/M2): the nose angles inward in front of the front line,
# the rear body folds inward below the seat line, behind the Z line
_L_FRONT = [(487, 178), (505, 276), (470, 340), (426, 430), (410, 500), (416, 562), (440, 622), (470, 682), (496, 722)]
_L_SEAT = [(836, 498), (980, 462), (1125, 412), (1290, 372)]


def _interp(pts, key, val, out):
    pts = sorted(pts, key=lambda p: p[key])
    if val <= pts[0][key]:
        return pts[0][out]
    for a, b in zip(pts, pts[1:]):
        if a[key] <= val <= b[key]:
            t = (val - a[key]) / ((b[key] - a[key]) or 1e-9)
            return a[out] + (b[out] - a[out]) * t
    return pts[-1][out]


def body_side(x, z):
    """Extra half width (negative = inset) at (x, z) for the faceted v2 body."""
    dy = 0.0
    lf = [G(*p) for p in _L_FRONT]
    if z > lf[-1][1] - 0.02:
        xl = _interp(lf, 1, z, 0)
        dx = x - xl
        if dx > 0:
            w = min(1.0, (z - (lf[-1][1] - 0.02)) / 0.06)
            dy -= w * min(0.065, 0.36 * dx)
    ls = [G(*p) for p in _L_SEAT]
    xz = G(830, 0)[0]
    if x < xz:
        zl = _interp(ls, 0, x, 1)
        dz = zl - z
        if dz > 0:
            w = min(1.0, (xz - x) / 0.06)
            dy -= w * min(0.018, 0.09 * dz)
    return dy


def wheel2(prefix, cx, cz, M, front, width):
    seg = 1440
    hw = width / 2
    bead, R = 0.192, R_TYRE
    prof = [(bead - 0.002, -hw * 0.78)]
    for i in range(61):
        phi = math.radians(-90 + 180 * i / 60)
        c, s_ = math.cos(phi), math.sin(phi)
        r = (R - 0.050) + 0.050 * (abs(c) ** (2 / 2.4))
        y = hw * math.copysign(abs(s_) ** (2 / 2.4), s_)
        prof.append((r, y))
    prof.append((bead - 0.002, hw * 0.78))
    prof = prof[::-1]
    pitch = 60

    def sm(e0, e1, x):
        t = min(1.0, max(0.0, (x - e0) / (e1 - e0)))
        return t * t * (3 - 2 * t)

    def tread(th, r, y, k):
        yn = y / hw
        if r < R - 0.02 or abs(yn) > 0.92:
            return r, y
        u = th * pitch / (2 * math.pi) + 0.6 * abs(yn) * (1 if front else -1)
        g = u - math.floor(u)
        groove = sm(0.0, 0.035, g) * (1 - sm(0.15, 0.19, g))
        groove *= (1 - sm(0.80, 0.92, abs(yn))) * sm(0.14, 0.22, abs(yn))
        return r - 0.0035 * groove, y

    lathe(f"{prefix}_tyre", prof, M["tyre"], seg=seg, closed=False, center=(cx, 0, cz), deform=tread)
    rb = bead
    barrel = [(rb - 0.004, -hw * 0.80), (rb + 0.004, -hw * 0.80), (rb + 0.004, -hw * 0.72), (rb - 0.010, -hw * 0.60),
              (rb - 0.014, 0.0), (rb - 0.010, hw * 0.60), (rb + 0.004, hw * 0.72), (rb + 0.004, hw * 0.80),
              (rb - 0.004, hw * 0.80), (rb - 0.018, hw * 0.55), (rb - 0.020, 0.0), (rb - 0.018, -hw * 0.55)]
    lathe(f"{prefix}_rim", barrel, M["rim_black"], seg=180, center=(cx, 0, cz))
    hub = [(0.0, -0.040), (0.050, -0.040), (0.056, -0.030), (0.056, 0.030), (0.050, 0.040), (0.0, 0.040)]
    lathe(f"{prefix}_hub", hub, M["rim"], seg=96, closed=False, center=(cx, 0, cz))
    cap = [(0.0, 0.0412), (0.020, 0.0412), (0.022, 0.0395), (0.0, 0.0395)]
    lathe(f"{prefix}_cap", cap, M["machined"], seg=64, center=(cx, 0, cz))
    # ten slim straight spokes, dished toward the visible (+Y) face
    for k in range(10):
        a = 2 * math.pi * k / 10 + (0.15 if front else 0.0)
        bm = bmesh.new()
        r0, r1 = 0.052, rb - 0.016
        w0, w1 = 0.016, 0.010
        d0, d1 = 0.020, 0.012
        vs = []
        for r, w, d, yoff in ((r0, w0, d0, 0.004), (r1, w1, d1, 0.012)):
            for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                tw, yy = sx * w / 2, yoff + sy * d / 2
                ca, sa = math.cos(a), math.sin(a)
                vs.append(bm.verts.new((cx + r * ca - tw * sa, yy, cz + r * sa + tw * ca)))
        for f in ((0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)):
            bm.faces.new([vs[i] for i in f])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        sp = new_obj(f"{prefix}_spoke{k}", bm, M["rim_black"])
        bevel(sp, 0.003, 3, angle=25)


def disc2(name, cx, cz, y, r0, r1, M, holes=True):
    prof = [(r0, y - 0.0022), (r1, y - 0.0022), (r1, y + 0.0022), (r0, y + 0.0022)]
    d = lathe(name, prof, M["disc"], seg=180, center=(cx, 0, cz))
    if holes:
        bm = bmesh.new()
        for ring_r, n, off in ((r0 + (r1 - r0) * 0.35, 20, 0.0), (r0 + (r1 - r0) * 0.68, 20, 0.5)):
            for i in range(n):
                a = 2 * math.pi * (i + off) / n
                mat = Matrix.Translation((cx + ring_r * math.cos(a), y, cz + ring_r * math.sin(a))) @ Matrix.Rotation(
                    math.pi / 2, 4, "X")
                bmesh.ops.create_cone(bm, cap_ends=True, segments=16, radius1=0.0036, radius2=0.0036, depth=0.02,
                                      matrix=mat)
        hob = new_obj(name + "_holes", bm, None, smooth=False)
        b = d.modifiers.new("holes", "BOOLEAN")
        b.object = hob
        b.operation = "DIFFERENCE"
        b.solver = "EXACT"
        hob.hide_render = hob.hide_viewport = True
    carrier = [(0.050, y - 0.003), (r0 + 0.002, y - 0.003), (r0 + 0.002, y + 0.003), (0.050, y + 0.003)]
    lathe(name + "_carrier", carrier, M["rim"], seg=96, center=(cx, 0, cz))
    return d


def side_line(name, gpts, M, hw_extra=0.0015, r=0.0022, sides=(1, -1)):
    """A glowing cyan line on the body side: an M2 polyline, laid on both sides at the body half width."""
    for sd in sides:
        bm = bmesh.new()
        pp = []
        for gx, gy in gpts if len(gpts) <= 2 else _open_spline(gpts):
            x, z = G(gx, gy)
            pp.append(Vector((x, sd * ((BODY_HW + body_side(x, z)) * body_hw(x, z) + hw_extra), z)))
        for i in range(len(pp) - 1):
            a, b = pp[i], pp[i + 1]
            d = b - a
            if d.length < 1e-6:
                continue
            mat = Matrix.Translation((a + b) / 2) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4()
            bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=r, radius2=r, depth=d.length + r, matrix=mat)
        new_obj(f"{name}{sd}", bm, M["led_line"])


def _open_spline(gpts, step=3.0):
    """Open Catmull-Rom through grid points (ends clamped)."""
    P = [Vector(p) for p in gpts]
    out = []
    for i in range(len(P) - 1):
        p0 = P[i - 1] if i > 0 else P[i]
        p1, p2 = P[i], P[i + 1]
        p3 = P[i + 2] if i + 2 < len(P) else P[i + 1]
        n = max(2, int((p2 - p1).length / step))
        for k in range(n):
            t = k / n
            t2, t3 = t * t, t * t * t
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    out.append(P[-1])
    return [(v.x, v.y) for v in out]


def build_v2(M):
    paint, black = M["paint"], M["gloss_black"]
    taper = lambda x, z: body_hw(x, z)

    # main graphite body: shield (front panel) + floor + rear body in one faceted shell, crease down the front
    body = GL([(487, 178), (548, 182), (578, 222), (592, 340), (590, 470), (598, 610), (614, 738), (700, 735),
               (772, 728), (766, 650), (742, 575), (738, 540), (760, 515), (900, 482), (1100, 440), (1275, 405),
               (1292, 432), (1268, 470), (1150, 505), (1030, 570), (960, 650), (935, 722), (930, 850), (700, 880),
               (560, 880), (500, 850), (452, 770), (412, 690), (362, 622), (330, 560), (290, 505), (268, 445),
               (300, 398), (340, 350), (440, 240)])
    profile_prism("body", body, BODY_HW, paint, bev=0.007, segs=5, taper=taper, crease=0.045, crease_fwd=True, bow=0.006, side_fn=body_side, grid=0.007,
                  corners=(0, 1, 6, 7, 8, 11, 12, 15, 16, 21, 22, 24, 31), rim_cuts=12)
    # gloss black lower body under the floor line, sitting just proud of the graphite
    lower = GL([(505, 852), (520, 828), (595, 812), (700, 797), (832, 768), (928, 742), (934, 860), (700, 886),
                (560, 884)])
    profile_prism("lower_black", lower, BODY_HW + 0.002, black, side_fn=body_side, bev=0.006, segs=4, taper=taper, crease=0.006,
                  corners=(1, 5, 6), rim_cuts=8)
    # black cavity under the seat front, bounded by the cyan Z line (as in M2)
    cavity = GL([(742, 540), (830, 556), (872, 600), (905, 636), (914, 722), (930, 740), (772, 728), (766, 650)])
    profile_prism("seat_cavity", cavity, BODY_HW + 0.002, black, side_fn=body_side, bev=0.004, segs=3, taper=taper, corners=(0, 4, 5, 6),
                  rim_cuts=6)
    # rider floor mat
    profile_prism("floor_mat", GL([(618, 732), (768, 724), (768, 727), (618, 735)]), 0.125, M["grip"], bev=0.002,
                  segs=2, smooth=False, rim_cuts=1)
    # headlight: a dark lens wrapping the nose (V shape on each side), faint cyan glow, cyan outline on both sides
    lens = GL([(268, 445), (352, 420), (330, 452), (302, 482), (284, 470)])
    profile_prism("head_lens", lens, BODY_HW + 0.003, M["lens_dark"], bev=0.003, segs=3, taper=taper, crease=0.047, crease_fwd=True, side_fn=body_side,
                  corners=(0, 1, 3), rim_cuts=12, offset=0.002)
    side_line("head_outline", [(268, 445), (352, 420), (330, 452), (302, 482), (276, 462)], M, hw_extra=0.0045, r=0.003)
    # front LED V across the nose: from each side's tip in to the crease, just above the lens
    x_tip, z_tip = G(272, 440)
    hw_tip = (BODY_HW + body_side(x_tip, z_tip)) * body_hw(x_tip, z_tip)
    for sd in (1, -1):
        cyl_between(f"nose_v{sd}", (x_tip + 0.004, sd * hw_tip, z_tip + 0.006), (x_tip + 0.050, 0.0, z_tip - 0.036),
                    0.0028, M["led_line"], seg=10, bev=0)
    # cyan lines (as in M2): down the front panel, along the floor edge, the Z under the seat
    side_line("line_front", [(505, 276), (470, 340), (426, 430), (410, 500), (416, 562), (440, 622), (470, 682),
                             (496, 722)], M)
    side_line("line_floor", [(596, 806), (700, 792), (832, 762)], M, hw_extra=0.0055)
    side_line("line_seat", [(836, 498), (980, 462), (1125, 412)], M)
    side_line("line_z", [(830, 556), (872, 600), (905, 636), (914, 722)], M)

    # seat: long, black stitched leather, slight step, ends in a black tail tray
    seat = GL([(738, 538), (742, 470), (772, 392), (900, 360), (1040, 336), (1190, 314), (1262, 314), (1272, 340),
               (1210, 380), (1100, 438), (900, 480), (762, 512)])
    seat_taper = lambda x, z: body_hw(x, z) * 0.95
    profile_prism("seat", seat, BODY_HW, M["seat"], bev=0.022, segs=8, corners=(0, 11), bulge=0.004, bulge_d=0.03,
                  bow=0.008, crown_up=0.012, taper=seat_taper, rim_cuts=14)
    top = [p for p in spline(seat, corners=(0, 11), step=0.004) if p[1] > G(0, 445)[1] and p[0] < G(760, 0)[0]]
    top.sort(key=lambda p: p[0])
    bm = bmesh.new()
    for sd in (-1, 1):
        prev = None
        acc = 0.0
        for x, z in top:
            hw = BODY_HW * seat_taper(x, z)
            yn = (hw - 0.040) / hw
            pt = Vector((x, sd * yn * hw, z + 0.020 * (1 - yn * yn) + 0.0004))
            if prev is not None:
                seg_len = (pt - prev).length
                acc += seg_len
                if acc >= 0.0095:
                    acc = 0.0
                    d = (pt - prev).normalized()
                    mat = Matrix.Translation(pt) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4()
                    bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=0.0011, radius2=0.0011, depth=0.0058,
                                          matrix=mat)
            prev = pt
    new_obj("seat_stitches", bm, M["stitch"])
    profile_prism("tail_tray", GL([(1262, 318), (1312, 330), (1308, 342), (1270, 346)]), 0.10, black, bev=0.003,
                  segs=2, smooth=False, rim_cuts=2)
    profile_prism("tail_light", GL([(1286, 372), (1298, 380), (1296, 432), (1284, 436)]), 0.075, M["tail"],
                  bev=0.002, segs=2, smooth=False, rim_cuts=4, bow=0.004)
    profile_prism("tail_under", GL([(1268, 448), (1300, 446), (1296, 462), (1262, 470)]), 0.07, black, bev=0.003,
                  segs=2, smooth=False, rim_cuts=2)

    # steering: column out of the shield, small display, bar, grips, levers, mirrors-free (as in M2)
    col_a, col_b = G(560, 200), G(600, 120)
    cyl_between("steer_col", (col_a[0], 0, col_a[1]), (col_b[0], 0, col_b[1]), 0.022, M["machined"])
    hx, hz = G(596, 118)
    disp = box("display", (0.075, 0.12, 0.016), black, loc=(G(530, 98)[0], 0, G(530, 98)[1]),
               rot=(0, math.radians(-28), 0), bev=0.004)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * 0.066, v.co.y * 0.108, v.co.z * 0.002))
    scr = new_obj("display_glow", bm, M["screen_glow"])
    scr.location = (G(530, 98)[0], 0, G(530, 98)[1] + 0.009)
    scr.rotation_euler = (0, math.radians(-28), 0)
    cyl_between("bar", (hx, -0.33, hz), (hx, 0.33, hz), 0.011, M["trim"])
    for sd in (-1, 1):
        cyl_between(f"grip{sd}", (hx, sd * 0.225, hz), (hx, sd * 0.345, hz), 0.017, M["grip"], bev=0.004)
        cyl_between(f"barend{sd}", (hx, sd * 0.345, hz), (hx, sd * 0.357, hz), 0.018, M["machined"])
        cyl_between(f"lever{sd}", (hx + 0.022, sd * 0.20, hz + 0.004), (hx + 0.05, sd * 0.33, hz - 0.004), 0.0045,
                    M["machined"])
        box(f"switch{sd}", (0.040, 0.030, 0.032), M["trim"], loc=(hx, sd * 0.205, hz), bev=0.008)

    # front: fork, fender, disc + caliper
    fx, fz = AX_F2
    top_f = G(345, 520)
    mid_f = G(290, 680)
    for sd in (-1, 1):
        y = sd * 0.088
        cyl_between(f"fork_upper{sd}", (top_f[0], y, top_f[1]), (mid_f[0], y, mid_f[1]), 0.019, M["gloss_black"])
        cyl_between(f"fork_lower{sd}", (mid_f[0], y, mid_f[1]), (fx + 0.004, y, fz - 0.02), 0.026, black)
    cyl_between("axle_front", (fx, -0.10, fz), (fx, 0.10, fz), 0.009, M["machined"])
    arch_band("front_fender", fx, fz, 0.300, 0.306, 0.072, 52, 128, paint, bev=0.0025)
    disc2("front_disc", fx, fz, 0.066, 0.070, 0.128, M)
    a = math.radians(115)
    box("caliper", (0.075, 0.034, 0.045), black, loc=(fx + 0.118 * math.cos(a), 0.060, fz + 0.118 * math.sin(a)),
        rot=(0, -(a - math.pi / 2), 0), bev=0.008, segs=4)

    # rear: brushed single-sided swingarm on the visible LEFT (+Y) side, belt, disc
    sw_y = 0.105
    arm = GL([(930, 722), (1000, 712), (1150, 742), (1268, 788), (1288, 826), (1240, 838), (1150, 806), (1000, 800),
              (936, 792)])
    profile_prism("swingarm", arm, 0.022, M["brushed"], bev=0.008, segs=5, y0=sw_y, bulge=0.004, bulge_d=0.02,
                  bow=0.004, corners=(0, 8))
    rx, rz = AX_R2
    box("axle_block", (0.05, 0.012, 0.03), M["machined"], loc=(G(1255, 812)[0], sw_y + 0.025, G(1255, 812)[1]), bev=0.003)
    belt_a, belt_b = G(960, 790), G(1243, 806)
    cyl_between("belt", (belt_a[0], sw_y - 0.03, belt_a[1] - 0.01), (belt_b[0], sw_y - 0.03, belt_b[1] - 0.05), 0.006,
                M["trim"], bev=0)
    disc2("rear_disc", rx, rz, 0.072, 0.072, 0.112, M)
    cyl_between("axle_rear", (rx, -0.09, rz), (rx, 0.13, rz), 0.010, M["machined"])
    # side stand + footrest bracket (as in M2)
    sa, sb = G(772, 852), G(910, 840)
    cyl_between("stand", (sa[0], 0.12, sa[1]), (sb[0], 0.12, sb[1]), 0.008, M["machined"])
    box("peg_bracket", (0.07, 0.03, 0.03), M["machined"], loc=(G(955, 735)[0], 0.15, G(955, 735)[1]), bev=0.006)

    wheel2("front", fx, fz, M, True, 0.130)
    wheel2("rear", rx, rz, M, False, 0.150)


# ---------------------------------------------------------------- studio, cameras, render


def studio(sc, M, transparent=False):
    world = bpy.data.worlds.new("world")
    sc.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    grey = STUDIO == "grey"
    bg.inputs["Color"].default_value = srgb("#9A9C9F" if grey else "#06070A")
    bg.inputs["Strength"].default_value = 0.35 if grey else 1.0

    if not transparent and grey:
        # seamless sweep: floor → quarter-circle cove → wall, behind the scooter (away from both cameras)
        bm = bmesh.new()
        cove_r = 2.5
        prof = []
        for d in (-40.0, -12.0, -6.0, -3.0, 0.0, 3.0):
            prof.append((d, 0.0))
        for i in range(1, 25):
            a = math.radians(90 * i / 24)
            prof.append((3.0 + cove_r * math.sin(a), cove_r * (1 - math.cos(a))))
        prof.append((3.0 + cove_r, 12.0))
        rows = []
        for (u, z) in prof:
            rows.append([bm.verts.new((-u * 0.70710678 + w * 0.70710678, -u * 0.70710678 - w * 0.70710678, z))
                         for w in (-30.0, 30.0)])
        for i in range(len(rows) - 1):
            bm.faces.new((rows[i][0], rows[i][1], rows[i + 1][1], rows[i + 1][0]))
        cyc = new_obj("floor", bm, M["floor_grey"])
    elif not transparent:
        bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, 0))
        floor = bpy.context.active_object
        floor.name = "floor"
        floor.data.materials.append(M["floor"])
    fy = -1 if MODEL == "v2" else 1  # v2 shows its LEFT (+Y) side: mirror the rig

    def area(name, loc, size, power, color, target=(0, 0, 0.55), shape="RECTANGLE", sy=None):
        ld = bpy.data.lights.new(name, "AREA")
        ld.shape = shape
        ld.size = size
        if sy:
            ld.size_y = sy
        ld.energy = power
        ld.color = srgb(color)[:3]
        ob = bpy.data.objects.new(name, ld)
        sc.collection.objects.link(ob)
        loc = (loc[0], loc[1] * fy, loc[2])
        ob.location = loc
        d = Vector(target) - Vector(loc)
        ob.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
        return ob

    if grey:  # neutral soft product light, like the Flow master shots
        area("soft_top", (0.4, 0.6, 3.0), 2.6, 420, "#FFFFFF", sy=2.0)
        area("soft_front_left", (3.2, 3.0, 1.6), 2.2, 260, "#FFFFFF", target=(0, 0, 0.6), sy=1.6)
        area("soft_back", (-2.6, -1.2, 2.0), 2.0, 120, "#FFFFFF", target=(0, 0, 0.7))
        return
    # car-studio strips: a long top strip draws one clean highlight along the panels
    area("key_strip", (0.0, -0.35, 2.5), 0.55, 230, "#F2F6FA", sy=3.0)
    # vertical strip front-left → highlight lines down the apron and the rear body side
    area("side_strip", (2.4, -2.6, 1.1), 0.30, 120, "#EEF3F8", target=(0, 0, 0.6), sy=1.8)
    # sodium amber rim from behind right, narrowed so it lights the scooter, not the floor
    rim = area("rim_amber", (-1.9, 1.7, 1.75), 0.9, 260, "#FF9A3C", target=(0, 0, 0.8), sy=0.5)
    rim.data.spread = math.radians(55)
    # cool strip from behind left → edge line on the left side
    area("rim_cool", (-1.8, -2.0, 1.0), 0.25, 220, "#BFEFFF", sy=2.0)
    # faint front fill so the dark side never goes fully black
    area("fill", (3.0, -2.6, 0.7), 2.0, 22, "#DCE6EE")


def camera(sc, name, loc, target, lens):
    cd = bpy.data.cameras.new(name)
    cd.lens = lens
    cd.sensor_width = 36
    ob = bpy.data.objects.new(name, cd)
    sc.collection.objects.link(ob)
    ob.location = loc
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return ob


def setup_render(sc, quick, res=(1920, 1080)):
    sc.render.engine = "CYCLES"
    sc.cycles.samples = 64 if quick else 384
    sc.cycles.use_denoising = True
    prefs = bpy.context.preferences.addons["cycles"].preferences
    try:
        prefs.compute_device_type = "METAL"
        prefs.get_devices()
        for d in prefs.devices:
            d.use = True
        sc.cycles.device = "GPU"
    except Exception:
        sc.cycles.device = "CPU"
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.resolution_percentage = 100
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    sc.view_settings.exposure = -0.75
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.cycles.max_bounces = 10
    sc.cycles.transmission_bounces = 8


VIEWS = {
    # name: (camera location, target, lens, file stem)
    "34": ((2.85, -2.62, 0.98), (-0.02, 0.0, 0.60), 50, "b1-ref-34"),
    "side": ((-0.05, -7.6, 0.62), (-0.05, 0.0, 0.62), 105, "b1-side"),
}
# v2: the same two views as the master shots (front-left 3/4 like M1, exact left profile like M2), square
VIEWS_V2 = {
    "m1": ((1.95, 2.40, 1.08), (0.0, 0.0, 0.56), 35, "zip-v2-34"),
    "m2": ((0.0, 7.4, 0.66), (0.0, 0.0, 0.66), 102, "zip-v2-side"),
}


def main():
    sc = reset()
    M = materials()
    build_v2(M) if MODEL == "v2" else build(M)
    if "--blend" in ARGS:
        (RAW / "blender").mkdir(parents=True, exist_ok=True)
    if "--render" not in ARGS:
        if "--blend" in ARGS:
            bpy.ops.wm.save_as_mainfile(filepath=str(RAW / "blender" / f"zip-scooter-{MODEL}.blend"))
        return
    quick = "--quick" in ARGS
    only = arg("--only")
    v2 = MODEL == "v2"
    setup_render(sc, quick, (1600, 1600) if v2 else (1920, 1080))
    if STUDIO == "grey":
        sc.view_settings.exposure = -0.2
    views = VIEWS_V2 if v2 else VIEWS
    outdir = (RAW / "blender") if v2 else RAW
    outdir.mkdir(parents=True, exist_ok=True)
    suffix = ("" if PAINT == "graphite" else f"-{PAINT}") + ("-grey" if STUDIO == "grey" else "")
    passes = [False] + ([True] if "--cut" in ARGS else [])
    for transparent in passes:
        for o in list(sc.objects):
            if o.type in ("LIGHT",) or o.name == "floor":
                bpy.data.objects.remove(o)
        if sc.world:
            sc.world = None
        studio(sc, M, transparent)
        sc.render.film_transparent = transparent
        for name, (loc, tgt, lens, stem) in views.items():
            if only and only != name:
                continue
            cam = camera(sc, f"cam_{name}", loc, tgt, lens)
            sc.camera = cam
            out = outdir / (f"{stem.replace('-ref', '')}-cut{suffix}.png" if transparent else f"{stem}{suffix}.png")
            sc.render.filepath = str(out)
            bpy.ops.render.render(write_still=True)
            print("wrote", out)
    if "--blend" in ARGS:
        bpy.ops.wm.save_as_mainfile(filepath=str(RAW / "blender" / "zip-scooter.blend"))


main()
