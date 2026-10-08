"""
B4 · battery-swap close-up for Features tab 3 (Blender 5.x, bpy; tested on 5.2.2).

Reuses the v2 Zip One body from scripts/blender/zip-scooter.py (loaded without running its main()), cuts a battery bay
into the floorboard, adds a hinged floor mat and a battery pack, animates 48 frames and renders a close, low 3/4 detail
shot of the floorboard on a dark stage (B1 strip rig + amber rim, AgX), transparent background.

Motion: 0–12 the floor mat hinges up ~70° on its rear edge, cyan light spills out of the bay · 12–30 the battery rises
~14 cm and holds while its charge strip fills 0 → 100 % · 30–48 it sinks back, the mat closes, the light fades.
Frame 47 → 0 loops (both closed, light off).

RUN (from the repo root):
  blender -b -P scripts/blender/zip-swap.py -- --stills [--quick]     frames 0, 22, 47 → raw/blender/swap/still-NN.png
  blender -b -P scripts/blender/zip-swap.py -- --frames [--quick]     all 48 → raw/blender/swap/frames/NN.png
  ... -- --frame 22                                                    one frame
"""

import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "raw" / "blender" / "swap"
ARGS = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []

# load the scooter module without running its main()
_src = (ROOT / "scripts" / "blender" / "zip-scooter.py").read_text()
_src = _src[: _src.rstrip().rfind("main()")]
Z = {"__file__": str(ROOT / "scripts" / "blender" / "zip-scooter.py"), "__name__": "zip_scooter"}
sys_argv = sys.argv
sys.argv = [sys.argv[0], "--", "--model", "v2"]
exec(compile(_src, "zip-scooter.py", "exec"), Z)
sys.argv = sys_argv

G, GK = Z["G"], Z["GK"]
N = 48

# floor region (M2 grid): floor top between the shield (x≈614) and the rear body (x≈772), z ≈ 0.377
FX0, FX1 = G(618, 0)[0], G(766, 0)[0]          # front / rear edge of the bay (x forward)
FZ = G(0, 732)[1]                               # floor top
BAY_W = 0.115                                   # bay half width
BAY_D = 0.15                                    # bay depth


def smooth(t):
    t = min(1.0, max(0.0, t))
    return t * t * (3 - 2 * t)


def state(f):
    """(mat angle 0..1, battery lift 0..1, light 0..1, charge 0..1) at frame f (0..47)."""
    if f <= 12:
        a = smooth(f / 12)
        return a, 0.0, a, 0.0
    if f <= 30:
        lift = smooth((f - 12) / 8)          # rises 12→20, holds to 30
        charge = smooth((f - 14) / 14)
        return 1.0, lift, 1.0, charge
    t = (f - 30) / 17                        # 30→47 down and closed
    lift = 1 - smooth(t / 0.55)
    mat = 1 - smooth((t - 0.45) / 0.55)
    light = 1 - smooth((t - 0.3) / 0.7)
    return mat, lift, light, 1.0


def materials(M):
    from_ = Z["principled"]
    M["bay"] = from_("bay_black", "#060708", rough=0.6, spec=0.3)
    M["batt_case"] = from_("batt_case", "#3A3F45", rough=0.42, metal=0.6, coat=0.3, coat_rough=0.2)
    M["batt_top"] = Z["add_bump"](from_("batt_top", "#16181B", rough=0.5, spec=0.35), "wave", 90.0, 0.4, wave_axis="X")
    M["batt_handle"] = from_("batt_handle", "#0B0C0D", rough=0.35, coat=0.6)
    M["bay_glow"] = from_("bay_glow", "#00E5FF", rough=0.3, emit="#00E5FF", emit_str=0.0)
    # charge strip: emission mask driven by a value node (0..1 filled length along the strip's local X)
    m = bpy.data.materials.new("charge_strip")
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = Z["srgb"]("#0A1A1E")
    b.inputs["Roughness"].default_value = 0.2
    b.inputs["Emission Color"].default_value = Z["srgb"]("#00E5FF")
    co = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(co.outputs["Generated"], sep.inputs["Vector"])
    val = nt.nodes.new("ShaderNodeValue")
    val.name = "fill"
    val.outputs[0].default_value = 0.0
    lt = nt.nodes.new("ShaderNodeMath")
    lt.operation = "LESS_THAN"
    nt.links.new(sep.outputs["X"], lt.inputs[0])
    nt.links.new(val.outputs[0], lt.inputs[1])
    mul = nt.nodes.new("ShaderNodeMath")
    mul.operation = "MULTIPLY"
    mul.inputs[1].default_value = 9.0
    nt.links.new(lt.outputs[0], mul.inputs[0])
    nt.links.new(mul.outputs[0], b.inputs["Emission Strength"])
    M["charge"] = m
    return M


def build_swap(M):
    Z["build_v2"](M)
    # remove the full-length floor mat of the v2 body; we add a hinged one
    for name in ("floor_mat",):
        ob = bpy.data.objects.get(name)
        if ob:
            bpy.data.objects.remove(ob)
    bx = (FX0 + FX1) / 2
    # bay opening: a flush, deep-black panel laid on the floor surface (the body itself stays uncut), framed by a
    # thin gloss-black lip; the battery starts hidden inside the solid body and rises out through this opening
    hole = Z["box"]("bay_hole", (FX0 - FX1 - 0.016, BAY_W * 2 - 0.004, 0.0016), M["bay"], loc=(bx, 0, FZ + 0.0011),
                    bev=0)
    lip = Z["box"]("bay_lip", (FX0 - FX1 - 0.006, BAY_W * 2 + 0.006, 0.0012), M["gloss_black"],
                   loc=(bx, 0, FZ + 0.0004), bev=0.0006, segs=2)
    for sd in (-1, 1):
        Z["box"](f"bay_glow{sd}", (FX0 - FX1 - 0.03, 0.003, 0.0022), M["bay_glow"],
                 loc=(bx, sd * (BAY_W - 0.008), FZ + 0.0022), bev=0.0008, segs=2)
    # floor mat: ribbed black panel, hinged on its rear edge (pivot = empty at the rear edge)
    piv = bpy.data.objects.new("mat_pivot", None)
    bpy.context.scene.collection.objects.link(piv)
    piv.location = (FX1 + 0.004, 0, FZ + 0.0062)
    mat = Z["box"]("floor_mat_hinged", (FX0 - FX1 - 0.010, BAY_W * 2 + 0.006, 0.008), M["grip"],
                   loc=(bx - piv.location.x, 0, 0), bev=0.0025)
    mat.parent = piv
    # battery pack: graphite case with bevels, ribbed top, handle, cyan charge strip; parented to a lift empty
    lift = bpy.data.objects.new("batt_lift", None)
    bpy.context.scene.collection.objects.link(lift)
    lift.location = (bx, 0, FZ - BAY_D + 0.015)
    L, Wd, H = FX0 - FX1 - 0.030, BAY_W * 2 - 0.022, BAY_D - 0.022
    case = Z["box"]("batt_case", (L, Wd, H), M["batt_case"], loc=(0, 0, H / 2), bev=0.008, segs=5)
    case.parent = lift
    top = Z["box"]("batt_top", (L - 0.012, Wd - 0.012, 0.006), M["batt_top"], loc=(0, 0, H + 0.002), bev=0.002)
    top.parent = lift
    handle = Z["box"]("batt_handle", (0.075, 0.026, 0.018), M["batt_handle"], loc=(0, 0, H + 0.014), bev=0.006, segs=4)
    handle.parent = lift
    strip = Z["box"]("batt_charge", (L - 0.03, 0.004, 0.010), M["charge"], loc=(0, Wd / 2 + 0.0015, H * 0.62),
                     bev=0.0015, segs=2)
    strip.parent = lift
    return piv, lift


def apply(f, piv, lift, M):
    a, up, light, charge = state(f)
    piv.rotation_euler = (0, math.radians(-70 * a), 0)   # rear-edge hinge: front edge swings up
    lift.location.z = FZ - BAY_D + 0.015 + 0.14 * up
    M["bay_glow"].node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 14.0 * light
    M["charge"].node_tree.nodes["fill"].outputs[0].default_value = charge


def main():
    sc = Z["reset"]()
    M = Z["materials"]()
    M = materials(M)
    # A5's night graphite: darker satin paint with a soft coat (the studio v2 paint reads silver this close)
    M["paint"] = Z["principled"]("paint_swap", "#2C3035", rough=0.38, metal=0.35, coat=0.45, coat_rough=0.10)
    piv, lift = build_swap(M)
    quick = "--quick" in ARGS
    Z["setup_render"](sc, quick, (1600, 900))
    sc.view_settings.exposure = -0.9
    Z["studio"](sc, M, True)
    sc.render.film_transparent = True
    # darker, A5-like night product light: dim the side strip next to this camera, keep the top strip + amber rim
    for o in sc.objects:
        if o.type == "LIGHT":
            o.data.energy *= {"side_strip": 0.15, "key_strip": 0.55, "fill": 0.3, "rim_amber": 1.2, "rim_cool": 0.8}.get(o.name, 1.0)
    # contact shadow catcher under the scooter
    bpy.ops.mesh.primitive_plane_add(size=6, location=(0, 0, 0))
    catcher = bpy.context.active_object
    catcher.is_shadow_catcher = True
    # extra cool fill into the bay from the camera side so the open bay reads
    ld = bpy.data.lights.new("bay_fill", "AREA")
    ld.size = 0.6
    ld.energy = 12
    lo = bpy.data.objects.new("bay_fill", ld)
    sc.collection.objects.link(lo)
    lo.location = (0.9, 1.4, 1.3)
    lo.rotation_euler = (Vector((0.08, 0, 0.38)) - lo.location).to_track_quat("-Z", "Y").to_euler()
    # close, low 3/4 on the floorboard from the scooter's left side, front toward the left of frame
    cam = Z["camera"](sc, "cam_swap", (0.40, 0.92, 1.02), (0.07, 0.0, 0.37), 38)
    sc.camera = cam
    OUT.mkdir(parents=True, exist_ok=True)
    if "--frame" in ARGS:
        frames = [int(ARGS[ARGS.index("--frame") + 1])]
        sub = OUT
    elif "--frames" in ARGS:
        frames = list(range(N))
        sub = OUT / "frames"
    else:
        frames = [0, 22, 47]
        sub = OUT
    sub.mkdir(parents=True, exist_ok=True)
    for f in frames:
        apply(f, piv, lift, M)
        bpy.context.view_layer.update()
        sc.render.filepath = str(sub / (f"{f:02d}.png" if sub.name == "frames" else f"still-{f:02d}.png"))
        bpy.ops.render.render(write_still=True)
        print("wrote", sc.render.filepath, flush=True)


main()
