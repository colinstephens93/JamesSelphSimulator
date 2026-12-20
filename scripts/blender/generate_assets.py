import bpy
import bmesh
import math
import os
from mathutils import Vector, Matrix, Euler

OUTPUT_DIR = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "..", "public", "models")
)
os.makedirs(OUTPUT_DIR, exist_ok=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    if scene.world is None:
        scene.world = bpy.data.worlds.new("World")


def make_mat(
    name,
    color,
    roughness=0.55,
    metallic=0.0,
    coat=0.0,
    coat_roughness=0.08,
    emission=None,
    emission_strength=0.0,
    subsurface=0.0,
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*color, 1.0)
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
        if "Coat Weight" in bsdf.inputs:
            bsdf.inputs["Coat Weight"].default_value = coat
        if "Coat Roughness" in bsdf.inputs:
            bsdf.inputs["Coat Roughness"].default_value = coat_roughness
        if "Subsurface Weight" in bsdf.inputs and subsurface > 0:
            bsdf.inputs["Subsurface Weight"].default_value = subsurface
        if emission is not None and "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def set_smooth(obj):
    if obj.type != "MESH" or not obj.data:
        return
    mesh = obj.data
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.update()


def add_subsurf(obj, levels=2):
    mod = obj.modifiers.new("Subsurf", "SUBSURF")
    mod.levels = levels
    mod.render_levels = levels
    set_smooth(obj)
    return mod


def add_bevel(obj, width=0.015, segments=3):
    mod = obj.modifiers.new("Bevel", "BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(30)
    set_smooth(obj)
    return mod


def create_empty(name, location=(0, 0, 0), parent=None):
    emp = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(emp)
    emp.location = location
    if parent:
        emp.parent = parent
    return emp


def create_mesh_obj(name, bm, mat=None, location=(0, 0, 0), rotation=(0, 0, 0), parent=None):
    mesh = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = location
    obj.rotation_euler = rotation
    if mat:
        obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    set_smooth(obj)
    return obj


def make_lathe(name, profile_rz, segments=24, mat=None, location=(0, 0, 0), rotation=(0, 0, 0), parent=None, scale_xy=(1.0, 1.0)):
    """Create a smooth revolved solid from list of (radius, z) tuples."""
    bm = bmesh.new()
    rings = []
    for r, z in profile_rz:
        ring = []
        for i in range(segments):
            ang = (i / segments) * math.tau
            x = math.cos(ang) * r * scale_xy[0]
            y = math.sin(ang) * r * scale_xy[1]
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)

    for j in range(len(rings) - 1):
        r0 = rings[j]
        r1 = rings[j + 1]
        for i in range(segments):
            ni = (i + 1) % segments
            bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))

    # Cap bottom and top
    if profile_rz[0][0] > 1e-4:
        bm.faces.new(list(reversed(rings[0])))
    if profile_rz[-1][0] > 1e-4:
        bm.faces.new(rings[-1])

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return create_mesh_obj(name, bm, mat, location, rotation, parent)


def make_ellipsoid(name, radii=(0.1, 0.1, 0.1), u_seg=24, v_seg=16, mat=None, location=(0, 0, 0), rotation=(0, 0, 0), parent=None):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u_seg, v_segments=v_seg, radius=1.0)
    for v in bm.verts:
        v.co.x *= radii[0]
        v.co.y *= radii[1]
        v.co.z *= radii[2]
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return create_mesh_obj(name, bm, mat, location, rotation, parent)


def make_box(name, size=(1, 1, 1), mat=None, location=(0, 0, 0), rotation=(0, 0, 0), parent=None, bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= size[0]
        v.co.y *= size[1]
        v.co.z *= size[2]
    obj = create_mesh_obj(name, bm, mat, location, rotation, parent)
    if bevel > 0:
        add_bevel(obj, bevel, 3)
    return obj


def make_cyl(name, r1, r2, depth, segs=24, mat=None, location=(0, 0, 0), rotation=(0, 0, 0), parent=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segs,
        radius1=r1,
        radius2=r2,
        depth=depth,
    )
    return create_mesh_obj(name, bm, mat, location, rotation, parent)


def export_glb(filename):
    path = os.path.join(OUTPUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_apply=True,
        export_yup=True,
        export_materials="EXPORT",
        export_normals=True,
        export_texcoords=True,
    )
    # Count triangles in scene for logging
    deps = bpy.context.evaluated_depsgraph_get()
    total_tris = 0
    for obj in bpy.context.scene.objects:
        if obj.type == "MESH":
            ev = obj.evaluated_get(deps)
            m = ev.to_mesh()
            m.calc_loop_triangles()
            total_tris += len(m.loop_triangles)
            ev.to_mesh_clear()
    size_kb = os.path.getsize(path) / 1024.0
    print(f"[EXPORTED] {filename}: {total_tris:,} tris ({size_kb:.1f} KB)")


# ==============================================================================
# SHARED REALISTIC ANATOMICAL HUMAN BUILDER
# Facing -Y in Blender (which becomes +Z forward in Three.js with export_yup=True)
# ==============================================================================
def build_sculpted_head(
    parent,
    skin_mat,
    hair_mat,
    beard_mat=None,
    eye_color=(0.08, 0.14, 0.22),
    female=False,
    golf_cap=False,
    cap_mat=None,
    cap_brim_mat=None,
):
    # Cranium & sculpted jaw
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=22, radius=1.0)
    rx = 0.105 if not female else 0.095
    ry = 0.118 if not female else 0.108
    rz = 0.132 if not female else 0.122
    for v in bm.verts:
        x, y, z = v.co.x, v.co.y, v.co.z
        # Elongate slightly into anatomical head proportions
        x *= rx
        y *= ry
        z *= rz
        # Taper jawline on lower face
        if z < -0.02:
            t = min(1.0, (-z - 0.02) / (rz - 0.02))
            x *= 1.0 - t * (0.28 if female else 0.18)
            if y < 0:
                y *= 1.0 + t * 0.05  # subtle chin projection forward (-Y)
        # Cheekbone fullness & slight brow ridge
        if y < -0.03 and -0.02 < z < 0.04:
            x *= 1.04
        if y < -0.06 and 0.03 < z < 0.065:
            y -= 0.008 * math.cos(min(1.0, abs(x) / 0.08) * math.pi * 0.5)
        # Eye socket subtle indentation
        if y < -0.06 and 0.005 < z < 0.04 and 0.018 < abs(x) < 0.062:
            y += 0.009
        v.co = Vector((x, y, z))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    create_mesh_obj("HeadMesh", bm, skin_mat, (0, 0, 0.09), (0, 0, 0), parent)

    # Sculpted nose
    make_ellipsoid("NoseBridge", (0.016, 0.026, 0.028), 16, 12, skin_mat, (0, -ry * 0.96, 0.098), (math.radians(-14), 0, 0), parent)
    make_ellipsoid("NoseTip", (0.018, 0.019, 0.014), 16, 12, skin_mat, (0, -ry * 1.06, 0.078), (0, 0, 0), parent)

    # Ears
    for side in (-1, 1):
        make_ellipsoid(
            f"Ear_{side}",
            (0.015, 0.022, 0.034),
            14,
            10,
            skin_mat,
            (side * rx * 0.98, 0.005, 0.095),
            (0, side * math.radians(12), side * math.radians(-10)),
            parent,
        )

    # Realistic Eyes (sclera + colored iris + pupil)
    sclera_mat = make_mat("Sclera", (0.95, 0.96, 0.98), roughness=0.12, coat=0.8)
    iris_mat = make_mat("Iris", eye_color, roughness=0.1, coat=0.9)
    pupil_mat = make_mat("Pupil", (0.02, 0.02, 0.03), roughness=0.05, coat=1.0)
    brow_mat = hair_mat
    lip_mat = make_mat("Lips", (0.68, 0.36, 0.34) if female else (0.62, 0.38, 0.34), roughness=0.45)

    for side in (-1, 1):
        ex = side * (0.036 if not female else 0.033)
        ey = -ry * 0.87
        ez = 0.112
        make_ellipsoid(f"EyeSclera_{side}", (0.015, 0.013, 0.011), 16, 12, sclera_mat, (ex, ey, ez), (0, 0, 0), parent)
        make_ellipsoid(f"EyeIris_{side}", (0.0085, 0.006, 0.0085), 14, 10, iris_mat, (ex, ey - 0.009, ez), (0, 0, 0), parent)
        make_ellipsoid(f"EyePupil_{side}", (0.0045, 0.004, 0.0045), 12, 8, pupil_mat, (ex, ey - 0.013, ez), (0, 0, 0), parent)
        # Eyebrow arch
        make_ellipsoid(
            f"Brow_{side}",
            (0.024, 0.009, 0.0065),
            14,
            8,
            brow_mat,
            (ex, ey - 0.007, ez + 0.022),
            (0, side * math.radians(-8), side * math.radians(8)),
            parent,
        )

    # Lips / subtle smile
    make_ellipsoid("Mouth", (0.027, 0.011, 0.008), 16, 10, lip_mat, (0, -ry * 0.91, 0.038), (0, 0, 0), parent)

    # Hair styles
    if female:
        # Flowing layered golden-blonde hair
        bm_h = bmesh.new()
        bmesh.ops.create_uvsphere(bm_h, u_segments=28, v_segments=18, radius=1.0)
        for v in bm_h.verts:
            v.co.x *= rx * 1.15
            v.co.y *= ry * 1.12
            v.co.z *= rz * 1.02
            if v.co.y < -0.04 and v.co.z < 0.04:
                v.co.y += 0.055  # Keep face open
        create_mesh_obj("HairCrown", bm_h, hair_mat, (0, 0.01, 0.115), (0, 0, 0), parent)
        # Long flowing side & back locks
        for side in (-1, 1):
            make_ellipsoid(
                f"HairSide_{side}",
                (0.048, 0.068, 0.175),
                18,
                14,
                hair_mat,
                (side * 0.088, 0.018, -0.01),
                (math.radians(8), side * math.radians(-12), 0),
                parent,
            )
        make_ellipsoid("HairBack", (0.105, 0.065, 0.185), 20, 14, hair_mat, (0, 0.072, -0.015), (math.radians(12), 0, 0), parent)
    else:
        # Sculpted realistic short styled men's hair
        bm_h = bmesh.new()
        bmesh.ops.create_uvsphere(bm_h, u_segments=28, v_segments=18, radius=1.0)
        for v in bm_h.verts:
            x, y, z = v.co.x, v.co.y, v.co.z
            x *= rx * 1.06
            y *= ry * 1.06
            z *= rz * 0.72
            if z < -0.02 and y < -0.01:
                z = -0.02  # Clean hairline on forehead
            if y < -0.05 and z > 0.01:
                z += 0.016  # Subtle textured quiff volume at front
            v.co = Vector((x, y, z))
        bmesh.ops.recalc_face_normals(bm_h, faces=bm_h.faces)
        create_mesh_obj("HairTop", bm_h, hair_mat, (0, 0.012, 0.155), (0, 0, 0), parent)

        # Side fade & back hair contour
        make_ellipsoid("HairBack", (rx * 1.01, ry * 0.62, rz * 0.68), 22, 14, hair_mat, (0, 0.048, 0.105), (0, 0, 0), parent)

    if beard_mat is not None:
        # Sculpted full trimmed dark beard hugging jaw, chin & cheeks
        bm_b = bmesh.new()
        bmesh.ops.create_uvsphere(bm_b, u_segments=28, v_segments=18, radius=1.0)
        for v in bm_b.verts:
            x, y, z = v.co.x, v.co.y, v.co.z
            x *= rx * 1.05
            y *= ry * 1.05
            z *= 0.075
            if z > 0.02:
                # Carve cheeks down toward jaw
                if y < -0.02:
                    z *= 0.45
            if y > 0.02:
                y *= 0.45
            if z < -0.03:
                x *= 0.85
            v.co = Vector((x, y, z))
        bmesh.ops.recalc_face_normals(bm_b, faces=bm_b.faces)
        create_mesh_obj("Beard", bm_b, beard_mat, (0, -0.012, 0.018), (0, 0, 0), parent)
        # Mustache
        make_ellipsoid("Mustache", (0.044, 0.02, 0.013), 18, 12, beard_mat, (0, -ry * 0.94, 0.055), (math.radians(-10), 0, 0), parent)

    if golf_cap and cap_mat:
        # Classic structured 6-panel golf cap with curved brim!
        bm_c = bmesh.new()
        bmesh.ops.create_uvsphere(bm_c, u_segments=32, v_segments=18, radius=1.0)
        for v in bm_c.verts:
            if v.co.z < 0:
                v.co.z = 0
            v.co.x *= rx * 1.14
            v.co.y *= ry * 1.15
            v.co.z *= 0.095
        bmesh.ops.recalc_face_normals(bm_c, faces=bm_c.faces)
        create_mesh_obj("GolfCapCrown", bm_c, cap_mat, (0, 0.005, 0.145), (math.radians(-8), 0, 0), parent)
        # Top button
        make_ellipsoid("CapButton", (0.012, 0.012, 0.007), 12, 8, cap_brim_mat or cap_mat, (0, 0.015, 0.24), (0, 0, 0), parent)
        # Curved cap brim projecting forward (-Y)
        bm_br = bmesh.new()
        segs_u = 20
        segs_v = 8
        grid = []
        for iv in range(segs_v):
            tv = iv / (segs_v - 1)  # 0 at forehead -> 1 at tip
            row = []
            for iu in range(segs_u):
                tu = (iu / (segs_u - 1)) * 2.0 - 1.0  # -1..1 left to right
                ang = tu * math.pi * 0.48
                base_r = rx * 1.12
                reach = tv * 0.095 * math.cos(tu * math.pi * 0.38)
                x = math.sin(ang) * (base_r + reach * 0.18)
                y = -math.cos(ang) * base_r - reach
                z = -0.018 * (tu * tu) - tv * 0.012  # Authentic curved visor bill!
                row.append(bm_br.verts.new((x, y, z)))
            grid.append(row)
        for iv in range(segs_v - 1):
            for iu in range(segs_u - 1):
                bm_br.faces.new((grid[iv][iu], grid[iv][iu + 1], grid[iv + 1][iu + 1], grid[iv + 1][iu]))
        bmesh.ops.recalc_face_normals(bm_br, faces=bm_br.faces)
        brim_obj = create_mesh_obj("GolfCapBrim", bm_br, cap_brim_mat or cap_mat, (0, 0.005, 0.148), (math.radians(-6), 0, 0), parent)
        sol = brim_obj.modifiers.new("Solidify", "SOLIDIFY")
        sol.thickness = 0.007


def build_realistic_shoe(parent, shoe_mat, accent_mat, sole_mat, z_foot=0.0, golf_spikes=False):
    # Sculpted athletic sneaker / golf shoe resting at z_foot
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=16, radius=1.0)
    for v in bm.verts:
        x, y, z = v.co.x, v.co.y, v.co.z
        x *= 0.062
        y *= 0.145
        z *= 0.058
        if z < -0.015:
            z = -0.015  # Flat bottom sole contact
        if y < -0.04 and z > 0.01:
            z *= 0.65  # Tapered toe box forward (-Y)
        if y > 0.04 and z > 0.01:
            z *= 1.15  # Raised heel counter
        v.co = Vector((x, y, z))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    create_mesh_obj("ShoeUpper", bm, shoe_mat, (0, -0.035, z_foot + 0.048), (0, 0, 0), parent)

    # Sculpted midsole & outsole
    make_ellipsoid("ShoeSole", (0.066, 0.152, 0.022), 24, 10, sole_mat, (0, -0.035, z_foot + 0.02), (0, 0, 0), parent)
    # Saddle stripe / tongue accent
    make_ellipsoid("ShoeAccent", (0.064, 0.055, 0.038), 16, 10, accent_mat, (0, -0.02, z_foot + 0.058), (math.radians(-18), 0, 0), parent)

    if golf_spikes:
        spike_mat = make_mat("GolfSpike", (0.15, 0.17, 0.2), roughness=0.4)
        for sx, sy in [(-0.035, -0.11), (0.035, -0.11), (-0.04, -0.04), (0.04, -0.04), (-0.03, 0.05), (0.03, 0.05)]:
            make_cyl("Spike", 0.008, 0.004, 0.012, 8, spike_mat, (sx, sy, z_foot + 0.006), (0, 0, 0), parent)


# ==============================================================================
# 1. JAMES SELPH (HIGH-POLY PLAYABLE CHARACTER)
# ==============================================================================
def build_james():
    reset_scene()
    root = create_empty("BodyRoot", (0, 0, 0))

    skin_mat = make_mat("JamesSkin", (0.86, 0.64, 0.49), roughness=0.58, subsurface=0.18)
    hair_mat = make_mat("JamesHair", (0.09, 0.065, 0.05), roughness=0.72)
    beard_mat = make_mat("JamesBeard", (0.075, 0.055, 0.042), roughness=0.78)
    shirt_mat = make_mat("JamesMaroonShirt", (0.42, 0.05, 0.14), roughness=0.82)
    shorts_mat = make_mat("JamesBaggyShorts", (0.10, 0.13, 0.19), roughness=0.84)
    stripe_mat = make_mat("ShortsStripe", (0.88, 0.91, 0.95), roughness=0.6)
    shoe_mat = make_mat("SneakerWhite", (0.93, 0.94, 0.96), roughness=0.45)
    sole_mat = make_mat("SneakerSoleRed", (0.82, 0.14, 0.14), roughness=0.65)
    accent_mat = make_mat("SneakerAccent", (0.12, 0.15, 0.22), roughness=0.5)
    watch_band_mat = make_mat("WatchBand", (0.05, 0.06, 0.08), roughness=0.48)
    watch_case_mat = make_mat("WatchCase", (0.18, 0.2, 0.24), roughness=0.2, metallic=0.85)
    watch_face_mat = make_mat("WatchFace", (0.06, 0.85, 0.35), roughness=0.1, emission=(0.12, 0.95, 0.42), emission_strength=2.2)

    # Athletic broad-shouldered torso (lathe with V-taper + elliptical cross section)
    torso_prof = [
        (0.155, 0.96),   # waist hem
        (0.165, 1.06),
        (0.182, 1.20),
        (0.205, 1.36),   # broad athletic chest
        (0.215, 1.48),   # shoulders
        (0.175, 1.56),   # trapezius slope
        (0.082, 1.60),   # collar
    ]
    make_lathe("Torso", torso_prof, 32, shirt_mat, (0, 0, 0), (0, 0, 0), root, scale_xy=(1.15, 0.72))
    # Subtle chest pectoral contour & collar ring
    make_ellipsoid("ChestContour", (0.195, 0.128, 0.115), 24, 16, shirt_mat, (0, -0.032, 1.38), (0, 0, 0), root)
    make_lathe("Neck", [(0.068, 1.56), (0.062, 1.63), (0.064, 1.70)], 22, skin_mat, (0, 0, 0), (0, 0, 0), root, scale_xy=(0.95, 0.95))

    # Waistband of baggy gym shorts
    make_lathe("Waistband", [(0.168, 0.88), (0.174, 0.96), (0.166, 1.02)], 28, shorts_mat, (0, 0, 0), (0, 0, 0), root, scale_xy=(1.12, 0.76))

    # Head Group
    head_grp = create_empty("HeadGroup", (0, 0, 1.69), root)
    build_sculpted_head(head_grp, skin_mat, hair_mat, beard_mat=beard_mat, eye_color=(0.18, 0.12, 0.08))

    # Arms + Muscular Forearms + Apple Watch on Left Wrist
    for side, name, has_watch in [(-1, "LeftArmPivot", True), (1, "RightArmPivot", False)]:
        arm = create_empty(name, (side * 0.255, 0, 1.48), root)
        # Shoulder deltoid & short sleeve
        make_ellipsoid(f"{name}_Deltoid", (0.082, 0.082, 0.088), 20, 14, shirt_mat, (0, 0, -0.02), (0, 0, 0), arm)
        make_lathe(
            f"{name}_Sleeve",
            [(0.074, -0.22), (0.078, -0.11), (0.075, -0.01)],
            22,
            shirt_mat,
            (side * 0.015, 0, 0),
            (0, side * math.radians(-5), 0),
            arm,
        )
        # Muscular Bicep & Forearm
        make_lathe(
            f"{name}_Arm",
            [
                (0.038, -0.58),  # wrist
                (0.048, -0.46),  # forearm taper
                (0.058, -0.35),  # muscular forearm
                (0.052, -0.29),  # elbow
                (0.064, -0.18),  # bicep peak
                (0.062, -0.08),
            ],
            22,
            skin_mat,
            (side * 0.02, 0, 0),
            (0, side * math.radians(-4), 0),
            arm,
        )
        # Sculpted Hand with thumb
        make_ellipsoid(f"{name}_Hand", (0.042, 0.052, 0.062), 18, 12, skin_mat, (side * 0.028, -0.005, -0.63), (0, 0, 0), arm)
        make_ellipsoid(f"{name}_Thumb", (0.018, 0.022, 0.032), 12, 8, skin_mat, (side * -0.008, -0.032, -0.61), (math.radians(25), 0, 0), arm)

        if has_watch:
            make_cyl("AppleWatchBand", 0.046, 0.046, 0.038, 22, watch_band_mat, (side * 0.024, 0, -0.545), (0, 0, 0), arm)
            make_box("AppleWatchCase", (0.022, 0.044, 0.052), watch_case_mat, (side * 0.066, -0.006, -0.545), (0, 0, 0), arm, bevel=0.006)
            make_box("AppleWatchScreen", (0.008, 0.034, 0.042), watch_face_mat, (side * 0.076, -0.006, -0.545), (0, 0, 0), arm, bevel=0.002)

    # Legs: Signature absurdly long baggy gym shorts + scaleable toothpick->diamond calves + realistic sneakers
    for side, leg_name, calf_name in [(-1, "LeftLegPivot", "LeftCalf"), (1, "RightLegPivot", "RightCalf")]:
        leg = create_empty(leg_name, (side * 0.115, 0, 0.92), root)
        # Long baggy gym short leg going past the knee
        make_lathe(
            f"{leg_name}_Short",
            [
                (0.112, -0.52),  # wide hem below knee
                (0.108, -0.34),
                (0.115, -0.14),
                (0.112, 0.02),
            ],
            24,
            shorts_mat,
            (0, 0, 0),
            (0, 0, 0),
            leg,
            scale_xy=(1.02, 1.08),
        )
        # White athletic side stripe
        make_box(
            f"{leg_name}_Stripe",
            (0.016, 0.038, 0.48),
            stripe_mat,
            (side * 0.112, 0, -0.26),
            (0, 0, 0),
            leg,
            bevel=0.004,
        )

        # Calf Pivot (scales smoothly on XZ in Three.js during Gym calf raise mission!)
        calf_grp = create_empty(calf_name, (0, 0, -0.66), leg)
        # Lean shin bone / lower leg
        make_lathe(
            f"{calf_name}_Shin",
            [
                (0.036, -0.22),  # ankle
                (0.039, -0.12),
                (0.044, 0.0),
                (0.048, 0.14),
                (0.046, 0.22),
            ],
            22,
            skin_mat,
            (0, 0, 0),
            (0, 0, 0),
            calf_grp,
        )
        # Sculpted gastrocnemius muscle bulge on back of calf (+Y is back in Blender!)
        make_ellipsoid(
            f"{calf_name}_Muscle",
            (0.044, 0.042, 0.105),
            20,
            14,
            skin_mat,
            (0, 0.024, 0.055),
            (math.radians(8), 0, 0),
            calf_grp,
        )

        # Realistic running sneaker resting cleanly at Z = 0 in world space (leg pivot is at 0.92, so shoe base = -0.92)
        build_realistic_shoe(leg, shoe_mat, accent_mat, sole_mat, z_foot=-0.92, golf_spikes=False)

    export_glb("james.glb")


# ==============================================================================
# 2. TYLER DURKEE (HIGH-POLY NEW CHARACTER — COUNTRY CLUB GOLFER)
# ==============================================================================
def build_tyler_durkee():
    reset_scene()
    root = create_empty("BodyRoot", (0, 0, 0))

    skin_mat = make_mat("TylerSkin", (0.88, 0.68, 0.54), roughness=0.56, subsurface=0.18)
    hair_mat = make_mat("TylerHair", (0.34, 0.23, 0.13), roughness=0.68)  # Warm chestnut/sandy brown
    polo_mat = make_mat("TylerPolo", (0.04, 0.28, 0.19), roughness=0.76)  # Masters country-club emerald polo
    collar_mat = make_mat("TylerCollar", (0.94, 0.95, 0.96), roughness=0.72)  # Crisp white collar trim
    shorts_mat = make_mat("TylerChinos", (0.76, 0.68, 0.54), roughness=0.8)  # Tailored khaki golf shorts
    belt_mat = make_mat("TylerBelt", (0.28, 0.14, 0.06), roughness=0.42)
    buckle_mat = make_mat("TylerBuckle", (0.85, 0.87, 0.9), roughness=0.2, metallic=0.9)
    sock_mat = make_mat("GolfSock", (0.96, 0.96, 0.97), roughness=0.85)
    shoe_mat = make_mat("GolfShoeWhite", (0.96, 0.96, 0.98), roughness=0.32, coat=0.25)
    shoe_saddle = make_mat("GolfShoeNavy", (0.06, 0.14, 0.30), roughness=0.38)
    sole_mat = make_mat("GolfShoeSole", (0.18, 0.20, 0.24), roughness=0.6)
    glove_mat = make_mat("GolfGlove", (0.96, 0.97, 0.98), roughness=0.55)
    cap_mat = make_mat("TylerCapWhite", (0.95, 0.96, 0.97), roughness=0.75)
    cap_brim = make_mat("TylerCapEmerald", (0.04, 0.28, 0.19), roughness=0.75)

    # Tailored Golf Polo Torso
    torso_prof = [
        (0.148, 0.98),
        (0.156, 1.08),
        (0.172, 1.24),
        (0.192, 1.38),
        (0.202, 1.50),
        (0.162, 1.58),
        (0.078, 1.62),
    ]
    make_lathe("TylerTorso", torso_prof, 32, polo_mat, (0, 0, 0), (0, 0, 0), root, scale_xy=(1.12, 0.70))
    # Folded polo collar & front button placket
    make_lathe("PoloCollar", [(0.088, 1.585), (0.095, 1.62), (0.075, 1.635)], 24, collar_mat, (0, 0, 0), (0, 0, 0), root)
    make_box("PoloPlacket", (0.036, 0.014, 0.14), collar_mat, (0, -0.132, 1.50), (math.radians(-10), 0, 0), root, bevel=0.004)
    # Embroidered gold country club crest on left chest
    crest_mat = make_mat("ClubCrest", (0.92, 0.74, 0.20), roughness=0.35, metallic=0.6)
    make_ellipsoid("PoloCrest", (0.022, 0.008, 0.026), 14, 10, crest_mat, (0.075, -0.132, 1.42), (0, 0, 0), root)

    # Neck
    make_lathe("TylerNeck", [(0.065, 1.58), (0.059, 1.66), (0.061, 1.72)], 22, skin_mat, (0, 0, 0), (0, 0, 0), root)

    # Khaki waistband + Leather Belt + Silver Buckle
    make_lathe("ChinoWaist", [(0.155, 0.88), (0.160, 0.96), (0.154, 1.02)], 28, shorts_mat, (0, 0, 0), (0, 0, 0), root, scale_xy=(1.1, 0.74))
    make_lathe("LeatherBelt", [(0.164, 0.965), (0.165, 1.005)], 28, belt_mat, (0, 0, 0), (0, 0, 0), root, scale_xy=(1.11, 0.75))
    make_box("BeltBuckle", (0.052, 0.018, 0.044), buckle_mat, (0, -0.125, 0.985), (0, 0, 0), root, bevel=0.004)

    # Head with friendly smile & stylish golf cap
    head_grp = create_empty("HeadGroup", (0, 0, 1.71), root)
    build_sculpted_head(
        head_grp,
        skin_mat,
        hair_mat,
        beard_mat=None,
        eye_color=(0.12, 0.34, 0.56),
        golf_cap=True,
        cap_mat=cap_mat,
        cap_brim_mat=cap_brim,
    )

    # Arms (left hand has white golf glove; right arm holds a resting titanium driver!)
    for side, name in [(-1, "LeftArmPivot"), (1, "RightArmPivot")]:
        arm = create_empty(name, (side * 0.24, 0, 1.50), root)
        make_ellipsoid(f"{name}_Deltoid", (0.076, 0.076, 0.082), 20, 14, polo_mat, (0, 0, -0.02), (0, 0, 0), arm)
        make_lathe(f"{name}_Sleeve", [(0.068, -0.21), (0.072, -0.10), (0.070, 0.0)], 22, polo_mat, (side * 0.012, 0, 0), (0, side * math.radians(-5), 0), arm)
        make_lathe(
            f"{name}_Arm",
            [(0.036, -0.58), (0.045, -0.45), (0.053, -0.34), (0.048, -0.28), (0.058, -0.18), (0.056, -0.08)],
            22,
            skin_mat,
            (side * 0.016, 0, 0),
            (0, side * math.radians(-4), 0),
            arm,
        )
        hand_mat = glove_mat if side == -1 else skin_mat
        make_ellipsoid(f"{name}_Hand", (0.040, 0.048, 0.058), 18, 12, hand_mat, (side * 0.024, -0.008, -0.63), (0, 0, 0), arm)
        if side == 1:
            # Attach a realistic driver club resting in Tyler's right hand!
            shaft_mat = make_mat("TylerShaft", (0.14, 0.16, 0.2), roughness=0.22, metallic=0.85)
            grip_mat = make_mat("TylerGrip", (0.06, 0.07, 0.09), roughness=0.82)
            head_mat = make_mat("TylerDriverHead", (0.10, 0.12, 0.16), roughness=0.14, metallic=0.88, coat=0.9)
            face_mat = make_mat("TylerDriverFace", (0.82, 0.85, 0.88), roughness=0.22, metallic=0.95)
            club_grp = create_empty("TylerClub", (0.045, -0.04, -0.63), arm)
            club_grp.rotation_euler = (math.radians(16), math.radians(8), 0)
            make_cyl("TC_Grip", 0.016, 0.014, 0.26, 16, grip_mat, (0, 0, 0.08), (0, 0, 0), club_grp)
            make_cyl("TC_Shaft", 0.007, 0.011, 0.84, 16, shaft_mat, (0, 0, -0.45), (0, 0, 0), club_grp)
            make_ellipsoid("TC_Head", (0.055, 0.072, 0.036), 20, 14, head_mat, (-0.042, -0.018, -0.88), (0, math.radians(-12), 0), club_grp)
            make_box("TC_Face", (0.088, 0.012, 0.054), face_mat, (-0.045, -0.075, -0.88), (math.radians(-10), 0, 0), club_grp, bevel=0.003)

    # Legs (Tailored Khaki Golf Shorts + Athletic Calves + Spiked Golf Shoes)
    for side, leg_name in [(-1, "LeftLegPivot"), (1, "RightLegPivot")]:
        leg = create_empty(leg_name, (side * 0.108, 0, 0.92), root)
        make_lathe(f"{leg_name}_Chino", [(0.086, -0.36), (0.092, -0.18), (0.098, 0.02)], 24, shorts_mat, (0, 0, 0), (0, 0, 0), leg, scale_xy=(1.02, 1.05))
        make_lathe(
            f"{leg_name}_Lower",
            [(0.038, -0.82), (0.044, -0.72), (0.056, -0.56), (0.058, -0.46), (0.062, -0.34)],
            22,
            skin_mat,
            (0, 0, 0),
            (0, 0, 0),
            leg,
        )
        make_lathe(f"{leg_name}_Sock", [(0.043, -0.86), (0.042, -0.76)], 20, sock_mat, (0, 0, 0), (0, 0, 0), leg)
        build_realistic_shoe(leg, shoe_mat, shoe_saddle, sole_mat, z_foot=-0.92, golf_spikes=True)

    export_glb("tyler_durkee.glb")


# ==============================================================================
# 3. FAL (HIGH-POLY FIANCEE NPC) & GENERIC TOWNSPERSON NPC
# ==============================================================================
def build_npc_fal():
    reset_scene()
    root = create_empty("BodyRoot", (0, 0, 0))

    skin_mat = make_mat("FalSkin", (0.91, 0.72, 0.59), roughness=0.55, subsurface=0.2)
    hair_mat = make_mat("FalHair", (0.82, 0.58, 0.22), roughness=0.55)
    sweater_mat = make_mat("FalSweater", (0.05, 0.52, 0.48), roughness=0.85)
    jeans_mat = make_mat("FalJeans", (0.11, 0.20, 0.42), roughness=0.82)
    boot_mat = make_mat("FalBoots", (0.24, 0.14, 0.08), roughness=0.45)
    sole_mat = make_mat("FalBootSole", (0.10, 0.08, 0.07), roughness=0.7)

    # Sweater torso (graceful proportions)
    torso_prof = [(0.125, 0.88), (0.132, 0.98), (0.122, 1.10), (0.148, 1.24), (0.155, 1.38), (0.125, 1.46), (0.068, 1.50)]
    make_lathe("FalTorso", torso_prof, 28, sweater_mat, (0, 0, 0), (0, 0, 0), root, scale_xy=(1.1, 0.72))
    make_lathe("FalNeck", [(0.054, 1.48), (0.048, 1.57)], 20, skin_mat, (0, 0, 0), (0, 0, 0), root)

    head_grp = create_empty("HeadGroup", (0, 0, 1.56), root)
    build_sculpted_head(head_grp, skin_mat, hair_mat, female=True, eye_color=(0.14, 0.42, 0.36))

    for side, name in [(-1, "LeftArmPivot"), (1, "RightArmPivot")]:
        arm = create_empty(name, (side * 0.195, 0, 1.38), root)
        make_lathe(f"{name}_Sleeve", [(0.036, -0.48), (0.048, -0.26), (0.056, -0.02)], 20, sweater_mat, (side * 0.01, 0, 0), (0, side * math.radians(-5), 0), arm)
        make_ellipsoid(f"{name}_Hand", (0.032, 0.04, 0.048), 16, 10, skin_mat, (side * 0.018, 0, -0.53), (0, 0, 0), arm)

    make_lathe("FalHips", [(0.148, 0.78), (0.152, 0.86), (0.136, 0.94)], 26, jeans_mat, (0, 0, 0), (0, 0, 0), root, scale_xy=(1.08, 0.78))
    for side in (-1, 1):
        leg = create_empty(f"Leg_{side}", (side * 0.095, 0, 0.84), root)
        make_lathe(f"LegMesh_{side}", [(0.042, -0.76), (0.056, -0.42), (0.072, -0.12), (0.076, 0.02)], 22, jeans_mat, (0, 0, 0), (0, 0, 0), leg)
        build_realistic_shoe(leg, boot_mat, boot_mat, sole_mat, z_foot=-0.84)

    export_glb("npc_fal.glb")


def build_npc_town():
    reset_scene()
    root = create_empty("BodyRoot", (0, 0, 0))

    skin_mat = make_mat("SkinMat", (0.87, 0.67, 0.53), roughness=0.58, subsurface=0.15)
    hair_mat = make_mat("HairMat", (0.20, 0.14, 0.09), roughness=0.72)
    shirt_mat = make_mat("ShirtMat", (0.22, 0.42, 0.82), roughness=0.78)
    pants_mat = make_mat("PantsMat", (0.16, 0.20, 0.28), roughness=0.82)
    shoe_mat = make_mat("ShoeMat", (0.18, 0.19, 0.22), roughness=0.5)
    sole_mat = make_mat("SoleMat", (0.88, 0.88, 0.90), roughness=0.6)

    torso_prof = [(0.15, 0.94), (0.162, 1.12), (0.182, 1.34), (0.192, 1.48), (0.155, 1.56), (0.078, 1.60)]
    make_lathe("Torso", torso_prof, 26, shirt_mat, (0, 0, 0), (0, 0, 0), root, scale_xy=(1.12, 0.72))
    make_lathe("Neck", [(0.062, 1.56), (0.058, 1.68)], 18, skin_mat, (0, 0, 0), (0, 0, 0), root)

    head_grp = create_empty("HeadGroup", (0, 0, 1.67), root)
    build_sculpted_head(head_grp, skin_mat, hair_mat, eye_color=(0.15, 0.22, 0.18))

    for side in (-1, 1):
        arm = create_empty(f"Arm_{side}", (side * 0.235, 0, 1.47), root)
        make_lathe(f"Sleeve_{side}", [(0.064, -0.22), (0.070, -0.02)], 18, shirt_mat, (side * 0.01, 0, 0), (0, side * math.radians(-5), 0), arm)
        make_lathe(f"Forearm_{side}", [(0.036, -0.58), (0.052, -0.28), (0.056, -0.14)], 18, skin_mat, (side * 0.015, 0, 0), (0, side * math.radians(-4), 0), arm)
        make_ellipsoid(f"Hand_{side}", (0.038, 0.046, 0.056), 14, 10, skin_mat, (side * 0.022, 0, -0.62), (0, 0, 0), arm)

    make_lathe("Hips", [(0.158, 0.86), (0.162, 0.96)], 24, pants_mat, (0, 0, 0), (0, 0, 0), root, scale_xy=(1.1, 0.74))
    for side in (-1, 1):
        leg = create_empty(f"Leg_{side}", (side * 0.105, 0, 0.88), root)
        make_lathe(f"Trouser_{side}", [(0.056, -0.78), (0.072, -0.40), (0.088, 0.02)], 20, pants_mat, (0, 0, 0), (0, 0, 0), leg)
        build_realistic_shoe(leg, shoe_mat, shoe_mat, sole_mat, z_foot=-0.88)

    export_glb("npc_town.glb")


# ==============================================================================
# 4. HIGH-POLY BLACK TOYOTA CAMRY & ALLOY WHEEL (SEPARATE FOR RAYCASTVEHICLE)
# Facing -Y in Blender (+Z forward in Three.js)
# ==============================================================================
def build_sedan_body(filename, paint_color, is_camry=True):
    reset_scene()
    root = create_empty("CarChassis", (0, 0, 0))

    paint_mat = make_mat("PaintMat", paint_color, roughness=0.14, metallic=0.68, coat=1.0, coat_roughness=0.05)
    trim_mat = make_mat("TrimMat", (0.04, 0.05, 0.07), roughness=0.45, metallic=0.2)
    grille_mat = make_mat("GrilleMat", (0.03, 0.035, 0.045), roughness=0.35, metallic=0.35)
    chrome_mat = make_mat("ChromeMat", (0.92, 0.94, 0.96), roughness=0.08, metallic=1.0)
    glass_mat = make_mat("GlassMat", (0.06, 0.14, 0.22), roughness=0.04, metallic=0.35, coat=1.0, coat_roughness=0.02)
    hl_mat = make_mat("HeadlightMat", (0.98, 0.98, 0.92), roughness=0.08, emission=(1.0, 0.97, 0.85), emission_strength=1.8)
    tl_mat = make_mat("TaillightMat", (0.85, 0.04, 0.04), roughness=0.12, emission=(0.95, 0.08, 0.08), emission_strength=1.3)

    # Sculpted modern sedan body built from smooth lengthwise cross-section stations!
    # In Blender: -Y is FRONT (+Z in Three.js), +Y is REAR (-Z in Three.js), +Z is UP
    # Origin aligned to Camry chassis center (wheel axle around Z=0.0)
    stations = [
        # (y, half_w_bot, half_w_belt, half_w_top, z_bot, z_belt, z_top)
        (-2.28, 0.72, 0.76, 0.62, 0.06, 0.34, 0.36),   # Front bumper nose
        (-2.12, 0.88, 0.93, 0.78, 0.02, 0.44, 0.49),   # Front fascia / headlights
        (-1.72, 0.94, 0.97, 0.84, 0.01, 0.50, 0.56),   # Front wheel arch
        (-1.12, 0.95, 0.98, 0.86, 0.00, 0.52, 0.60),   # Hood base / cowl
        (-0.55, 0.96, 0.98, 0.76, 0.00, 0.54, 1.00),   # A-pillar / front roof
        (0.18,  0.96, 0.98, 0.74, 0.00, 0.56, 1.04),   # Roof apex
        (0.95,  0.95, 0.97, 0.73, 0.01, 0.58, 0.96),   # C-pillar fastback slope
        (1.55,  0.93, 0.96, 0.82, 0.03, 0.58, 0.66),   # Rear wheel arch / decklid
        (2.08,  0.88, 0.92, 0.78, 0.08, 0.56, 0.62),   # Rear quarter / spoiler zone
        (2.26,  0.74, 0.78, 0.66, 0.14, 0.48, 0.54),   # Rear bumper face
    ]

    bm = bmesh.new()
    rings = []
    for y, wb, wm, wt, zb, zm, zt in stations:
        # 12-point symmetric loop around cross-section (bottom -> sides -> shoulder -> roof -> other side)
        pts = [
            (-wb * 0.72, y, zb),
            (-wb,        y, zb + 0.10),
            (-wm,        y, zm),
            (-wt * 1.02, y, (zm + zt) * 0.55),
            (-wt * 0.78, y, zt),
            (0.0,        y, zt + 0.025),
            (wt * 0.78,  y, zt),
            (wt * 1.02,  y, (zm + zt) * 0.55),
            (wm,         y, zm),
            (wb,         y, zb + 0.10),
            (wb * 0.72,  y, zb),
            (0.0,        y, zb - 0.01),
        ]
        rings.append([bm.verts.new(p) for p in pts])

    n = len(rings[0])
    for j in range(len(rings) - 1):
        r0 = rings[j]
        r1 = rings[j + 1]
        for i in range(n):
            ni = (i + 1) % n
            bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))

    # Close front & rear caps cleanly
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    body_obj = create_mesh_obj("SedanBody", bm, paint_mat, (0, 0, 0), (0, 0, 0), root)
    add_subsurf(body_obj, 2)

    # Tinted Wrap-Around Cabin Glass Shell (slightly inset/proud over pillars)
    glass_stations = [
        (-1.02, 0.76, 0.66, 0.58, 0.62),
        (-0.52, 0.79, 0.70, 0.57, 0.99),
        (0.18,  0.80, 0.70, 0.58, 1.02),
        (0.92,  0.78, 0.69, 0.60, 0.94),
        (1.42,  0.74, 0.64, 0.63, 0.67),
    ]
    bm_g = bmesh.new()
    grings = []
    for y, wm, wt, zb, zt in glass_stations:
        pts = [
            (-wm, y, zb),
            (-wt, y, zt),
            (0.0, y, zt + 0.015),
            (wt,  y, zt),
            (wm,  y, zb),
        ]
        grings.append([bm_g.verts.new(p) for p in pts])
    for j in range(len(grings) - 1):
        for i in range(len(grings[0]) - 1):
            bm_g.faces.new((grings[j][i], grings[j][i + 1], grings[j + 1][i + 1], grings[j + 1][i]))
    bmesh.ops.recalc_face_normals(bm_g, faces=bm_g.faces)
    glass_obj = create_mesh_obj("CabinGlass", bm_g, glass_mat, (0, 0, 0.01), (0, 0, 0), root)
    add_subsurf(glass_obj, 2)
    sol = glass_obj.modifiers.new("Solidify", "SOLIDIFY")
    sol.thickness = 0.02

    # Aggressive Camry XSE Front Grille & Lower Splitter
    make_box("FrontGrille", (1.36, 0.12, 0.24), grille_mat, (0, -2.23, 0.22), (math.radians(-10), 0, 0), root, bevel=0.025)
    make_box("FrontUpperGrille", (0.98, 0.09, 0.09), trim_mat, (0, -2.20, 0.39), (math.radians(-14), 0, 0), root, bevel=0.015)
    # Chrome Toyota Emblem Front & Rear
    make_cyl("FrontEmblem", 0.095, 0.095, 0.03, 24, chrome_mat, (0, -2.24, 0.39), (math.radians(82), 0, 0), root)
    make_cyl("RearEmblem", 0.075, 0.075, 0.03, 24, chrome_mat, (0, 2.24, 0.50), (math.radians(90), 0, 0), root)

    # Sharp Recessed LED Headlights & Taillights
    for side in (-1, 1):
        make_ellipsoid(f"Headlight_{side}", (0.24, 0.12, 0.068), 20, 12, hl_mat, (side * 0.64, -2.14, 0.42), (0, 0, side * math.radians(-18)), root)
        make_ellipsoid(f"Taillight_{side}", (0.28, 0.11, 0.072), 20, 12, tl_mat, (side * 0.64, 2.18, 0.50), (0, 0, side * math.radians(14)), root)
        # Side Mirrors
        make_box(f"MirrorStalk_{side}", (0.14, 0.06, 0.045), paint_mat, (side * 0.94, -0.68, 0.64), (0, 0, side * math.radians(-15)), root, bevel=0.01)
        make_ellipsoid(f"MirrorCap_{side}", (0.11, 0.075, 0.062), 18, 12, paint_mat, (side * 1.03, -0.64, 0.66), (0, 0, side * math.radians(-12)), root)
        # Door Handles (front + rear)
        make_box(f"HandleF_{side}", (0.04, 0.16, 0.035), chrome_mat if not is_camry else paint_mat, (side * 0.97, -0.12, 0.50), (0, 0, 0), root, bevel=0.008)
        make_box(f"HandleR_{side}", (0.04, 0.16, 0.035), chrome_mat if not is_camry else paint_mat, (side * 0.96, 0.66, 0.52), (0, 0, 0), root, bevel=0.008)
        # Dual Chrome Exhaust Tips
        make_cyl(f"Exhaust_{side}", 0.048, 0.048, 0.18, 18, chrome_mat, (side * 0.54, 2.22, 0.14), (math.radians(90), 0, 0), root)

    # Sport Rear Lip Spoiler & Rear Diffuser
    make_box("RearSpoiler", (1.62, 0.18, 0.055), trim_mat, (0, 2.15, 0.62), (math.radians(8), 0, 0), root, bevel=0.016)
    make_box("RearDiffuser", (1.44, 0.12, 0.16), trim_mat, (0, 2.21, 0.16), (0, 0, 0), root, bevel=0.02)

    # Dark Wheel Arch Liners (so body looks solid behind wheels)
    for sx in (-0.82, 0.82):
        for sy in (-1.40, 1.36):
            make_cyl("WheelWell", 0.42, 0.42, 0.34, 20, trim_mat, (sx, sy, 0.10), (0, math.radians(90), 0), root)

    export_glb(filename)


def build_wheel():
    reset_scene()
    root = create_empty("WheelRoot", (0, 0, 0))

    tire_mat = make_mat("TireRubber", (0.05, 0.055, 0.065), roughness=0.82)
    rim_mat = make_mat("AlloyRim", (0.82, 0.85, 0.90), roughness=0.16, metallic=0.95)
    rim_dark = make_mat("RimBarrel", (0.12, 0.14, 0.18), roughness=0.28, metallic=0.8)
    rotor_mat = make_mat("BrakeRotor", (0.62, 0.64, 0.68), roughness=0.32, metallic=0.9)
    caliper_mat = make_mat("BrakeCaliper", (0.78, 0.08, 0.08), roughness=0.25, metallic=0.4, coat=0.7)

    # Sculpted rounded-profile tire (outer radius = 0.37m, width = 0.27m along X axis)
    # Lathe around Z then rotate 90° around Y so axle is X!
    tire_prof = [
        (0.24, -0.135),
        (0.32, -0.138),
        (0.365, -0.118),
        (0.37, -0.06),
        (0.37, 0.06),
        (0.365, 0.118),
        (0.32, 0.138),
        (0.24, 0.135),
    ]
    make_lathe("Tire", tire_prof, 36, tire_mat, (0, 0, 0), (0, math.radians(90), 0), root)

    # Inner rim barrel + brake rotor
    make_cyl("RimBarrel", 0.245, 0.245, 0.24, 32, rim_dark, (0, 0, 0), (0, math.radians(90), 0), root)
    make_cyl("BrakeRotor", 0.185, 0.185, 0.03, 28, rotor_mat, (0, 0, 0), (0, math.radians(90), 0), root)
    make_box("BrakeCaliper", (0.08, 0.09, 0.14), caliper_mat, (0, -0.15, 0.05), (0, 0, 0), root, bevel=0.012)

    # Machined Outer Lip Rings & Center Hub (both sides so FL/FR/RL/RR all look sharp!)
    for side in (-1, 1):
        make_cyl(f"Hub_{side}", 0.062, 0.055, 0.03, 20, rim_mat, (side * 0.11, 0, 0), (0, math.radians(90), 0), root)
        # 5 twin-spokes (10 sculpted spokes total!)
        for k in range(5):
            ang = (k / 5.0) * math.tau
            for split in (-0.12, 0.12):
                a = ang + split
                sy = math.cos(a) * 0.145
                sz = math.sin(a) * 0.145
                make_box(
                    f"Spoke_{side}_{k}_{split:.2f}",
                    (0.028, 0.175, 0.024),
                    rim_mat,
                    (side * 0.105, sy, sz),
                    (a, 0, 0),
                    root,
                    bevel=0.005,
                )

    export_glb("wheel.glb")


# ==============================================================================
# 5. HIGH-POLY GOLF ASSETS: CLUBS, BALL, STAND BAG, GOLF CART
# ==============================================================================
def build_golf_clubs():
    # --- DRIVER (Origin at top of grip so Three.js swings cleanly from hands!) ---
    reset_scene()
    root = create_empty("GolfDriver", (0, 0, 0))
    grip_mat = make_mat("GripMat", (0.06, 0.07, 0.08), roughness=0.85)
    grip_ring = make_mat("GripAccent", (0.88, 0.72, 0.16), roughness=0.3, metallic=0.8)
    shaft_mat = make_mat("GraphiteShaft", (0.12, 0.15, 0.20), roughness=0.22, metallic=0.75, coat=0.6)
    crown_mat = make_mat("TitaniumCrown", (0.07, 0.09, 0.13), roughness=0.14, metallic=0.82, coat=1.0)
    face_mat = make_mat("TitaniumFace", (0.84, 0.87, 0.90), roughness=0.22, metallic=0.96)
    sole_accent = make_mat("DriverWeight", (0.85, 0.15, 0.15), roughness=0.25, metallic=0.7)

    make_cyl("Grip", 0.014, 0.017, 0.27, 20, grip_mat, (0, 0, -0.135), (0, 0, 0), root)
    make_cyl("GripRing", 0.015, 0.015, 0.014, 20, grip_ring, (0, 0, -0.272), (0, 0, 0), root)
    make_cyl("Shaft", 0.0065, 0.0115, 0.88, 20, shaft_mat, (0, 0, -0.71), (0, 0, 0), root)
    make_cyl("Hosel", 0.011, 0.0085, 0.07, 16, crown_mat, (0, 0, -1.14), (0, 0, 0), root)
    # 460cc sculpted driver head extending along +X (toe) & +Y (back)
    make_ellipsoid("DriverHead", (0.062, 0.068, 0.036), 28, 18, crown_mat, (0.052, 0.034, -1.165), (math.radians(8), math.radians(-14), 0), root)
    make_box("DriverFace", (0.105, 0.012, 0.056), face_mat, (0.052, -0.025, -1.165), (math.radians(-10.5), 0, 0), root, bevel=0.004)
    make_ellipsoid("SoleWeight", (0.018, 0.018, 0.008), 14, 10, sole_accent, (0.055, 0.068, -1.195), (0, 0, 0), root)
    export_glb("golf_driver.glb")

    # --- IRON ---
    reset_scene()
    root = create_empty("GolfIron", (0, 0, 0))
    grip_mat = make_mat("GripMat", (0.06, 0.07, 0.08), roughness=0.85)
    steel_mat = make_mat("ChromeSteel", (0.86, 0.89, 0.92), roughness=0.14, metallic=0.98)
    cavity_mat = make_mat("IronCavity", (0.12, 0.14, 0.18), roughness=0.35, metallic=0.8)
    make_cyl("Grip", 0.014, 0.016, 0.26, 20, grip_mat, (0, 0, -0.13), (0, 0, 0), root)
    make_cyl("Shaft", 0.006, 0.010, 0.74, 20, steel_mat, (0, 0, -0.62), (0, 0, 0), root)
    make_cyl("Hosel", 0.009, 0.007, 0.06, 16, steel_mat, (0, 0, -0.99), (0, 0, 0), root)
    make_box("IronBlade", (0.085, 0.018, 0.052), steel_mat, (0.042, 0.008, -1.015), (math.radians(-28), 0, 0), root, bevel=0.005)
    make_box("IronCavityBadge", (0.058, 0.008, 0.026), cavity_mat, (0.045, 0.018, -1.015), (math.radians(-28), 0, 0), root, bevel=0.003)
    export_glb("golf_iron.glb")

    # --- PUTTER ---
    reset_scene()
    root = create_empty("GolfPutter", (0, 0, 0))
    grip_mat = make_mat("PutterGrip", (0.05, 0.24, 0.16), roughness=0.82)
    steel_mat = make_mat("PutterSteel", (0.80, 0.83, 0.87), roughness=0.18, metallic=0.95)
    dark_mat = make_mat("PutterHead", (0.14, 0.16, 0.20), roughness=0.2, metallic=0.9)
    sight_mat = make_mat("SightLine", (0.98, 0.98, 0.98), roughness=0.3)
    make_cyl("Grip", 0.016, 0.018, 0.27, 20, grip_mat, (0, 0, -0.135), (0, 0, 0), root)
    make_cyl("Shaft", 0.006, 0.009, 0.66, 20, steel_mat, (0, 0, -0.59), (0, 0, 0), root)
    make_box("PutterBlade", (0.11, 0.032, 0.026), dark_mat, (0.048, 0.012, -0.93), (0, 0, 0), root, bevel=0.006)
    make_box("SightLine", (0.005, 0.028, 0.004), sight_mat, (0.048, 0.014, -0.916), (0, 0, 0), root)
    export_glb("golf_putter.glb")


def build_golf_ball():
    reset_scene()
    # High-poly dimpled golf ball (radius 0.02135m scaled up 2.4x for crisp screen visibility, or unit radius 1 scaled in Three.js!)
    # Let's build at radius 1.0 so Three.js can set exact physical or visual scale!
    ball_mat = make_mat("GolfBallWhite", (0.97, 0.975, 0.985), roughness=0.18, coat=1.0, coat_roughness=0.06)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1.0)
    # Create authentic dimple indentations at every icosphere vertex ring!
    for i, v in enumerate(bm.verts):
        if i % 2 == 0:
            v.co *= 0.965
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = create_mesh_obj("GolfBall", bm, ball_mat)
    add_subsurf(obj, 1)
    export_glb("golf_ball.glb")


def build_golf_bag():
    reset_scene()
    root = create_empty("GolfBag", (0, 0, 0))
    bag_green = make_mat("BagEmerald", (0.04, 0.30, 0.18), roughness=0.52, coat=0.2)
    bag_white = make_mat("BagWhite", (0.94, 0.94, 0.95), roughness=0.45, coat=0.25)
    bag_gold = make_mat("BagGold", (0.88, 0.68, 0.16), roughness=0.25, metallic=0.85)
    bag_dark = make_mat("BagDark", (0.08, 0.09, 0.11), roughness=0.72)
    metal_mat = make_mat("BagMetal", (0.78, 0.80, 0.84), roughness=0.22, metallic=0.92)
    hc_red = make_mat("HeadcoverRed", (0.72, 0.10, 0.12), roughness=0.75)

    # Angled stand bag body resting on turf + dual metal stand legs
    bag_body = create_empty("BagTilted", (0, 0, 0), root)
    bag_body.rotation_euler = (math.radians(-16), 0, 0)

    make_lathe("BagBase", [(0.15, 0.0), (0.16, 0.09), (0.155, 0.14)], 28, bag_dark, (0, 0, 0), (0, 0, 0), bag_body)
    make_lathe("BagMain", [(0.15, 0.12), (0.162, 0.45), (0.168, 0.78), (0.16, 0.88)], 32, bag_green, (0, 0, 0), (0, 0, 0), bag_body, scale_xy=(0.95, 1.12))
    # White side panels & front belly pocket
    make_ellipsoid("FrontPocket", (0.11, 0.075, 0.24), 22, 14, bag_white, (0, -0.17, 0.36), (0, 0, 0), bag_body)
    make_ellipsoid("UpperPocket", (0.095, 0.055, 0.11), 18, 12, bag_white, (0, -0.165, 0.68), (0, 0, 0), bag_body)
    make_lathe("TopCollar", [(0.172, 0.85), (0.178, 0.90), (0.168, 0.93)], 28, bag_gold, (0, 0, 0), (0, 0, 0), bag_body, scale_xy=(0.96, 1.13))
    # Carry strap
    make_ellipsoid("CarryStrap", (0.045, 0.06, 0.28), 16, 12, bag_dark, (0, 0.21, 0.55), (math.radians(8), 0, 0), bag_body)

    # Deployable dual stand legs
    for side in (-1, 1):
        make_cyl(f"StandLeg_{side}", 0.012, 0.012, 0.88, 12, metal_mat, (side * 0.14, 0.34, 0.42), (math.radians(-26), side * math.radians(-10), 0), root)

    # Full set of clubs sticking out of the bag!
    club_offsets = [
        (-0.06, 0.05, 0.34, True, hc_red),
        (0.05, 0.06, 0.30, True, bag_white),
        (-0.08, -0.02, 0.24, False, metal_mat),
        (0.0, -0.04, 0.22, False, metal_mat),
        (0.08, -0.02, 0.20, False, metal_mat),
        (-0.03, -0.09, 0.17, False, metal_mat),
        (0.04, -0.09, 0.16, False, metal_mat),
    ]
    for idx, (cx, cy, h, is_wood, hmat) in enumerate(club_offsets):
        make_cyl(f"ClubShaft_{idx}", 0.007, 0.007, h, 12, metal_mat, (cx, cy, 0.90 + h * 0.5), (0, 0, 0), bag_body)
        if is_wood:
            make_ellipsoid(f"WoodHead_{idx}", (0.055, 0.072, 0.046), 18, 12, hmat, (cx, cy - 0.02, 0.90 + h + 0.03), (0, 0, 0), bag_body)
        else:
            make_box(f"IronHead_{idx}", (0.072, 0.018, 0.042), hmat, (cx + 0.02, cy, 0.90 + h + 0.02), (0, 0, math.radians(20 * idx)), bag_body, bevel=0.004)

    export_glb("golf_bag.glb")


def build_golf_cart():
    reset_scene()
    root = create_empty("GolfCart", (0, 0, 0))

    body_cream = make_mat("CartBody", (0.95, 0.94, 0.90), roughness=0.2, coat=0.85)
    emerald = make_mat("CartEmerald", (0.04, 0.28, 0.17), roughness=0.25, coat=0.7)
    seat_tan = make_mat("SeatLeather", (0.76, 0.63, 0.45), roughness=0.62)
    dark_mat = make_mat("CartFrame", (0.07, 0.08, 0.10), roughness=0.55, metallic=0.3)
    chrome_mat = make_mat("CartChrome", (0.86, 0.88, 0.92), roughness=0.14, metallic=0.95)
    glass_mat = make_mat("Windshield", (0.72, 0.88, 0.96), roughness=0.06, metallic=0.15, coat=1.0)
    hl_mat = make_mat("CartLight", (1.0, 0.98, 0.86), roughness=0.1, emission=(1.0, 0.96, 0.8), emission_strength=1.4)

    # Chassis floorboard & sculpted front cowl (-Y is front)
    make_box("ChassisFloor", (1.22, 2.35, 0.14), dark_mat, (0, 0, 0.34), (0, 0, 0), root, bevel=0.02)
    make_box("FrontCowl", (1.20, 0.78, 0.56), emerald, (0, -0.82, 0.64), (math.radians(-6), 0, 0), root, bevel=0.08)
    make_box("FrontBumper", (1.24, 0.16, 0.16), dark_mat, (0, -1.24, 0.36), (0, 0, 0), root, bevel=0.03)
    make_box("RearBody", (1.22, 0.96, 0.52), emerald, (0, 0.68, 0.62), (0, 0, 0), root, bevel=0.07)

    # Tufted Tan Leather Bench Seat & Backrest
    make_box("SeatBase", (1.14, 0.54, 0.16), seat_tan, (0, 0.22, 0.88), (0, 0, 0), root, bevel=0.05)
    make_box("SeatBack", (1.12, 0.14, 0.42), seat_tan, (0, 0.48, 1.18), (math.radians(10), 0, 0), root, bevel=0.045)

    # Steering column & wheel
    make_cyl("SteerCol", 0.03, 0.035, 0.58, 14, dark_mat, (-0.32, -0.42, 0.92), (math.radians(38), 0, 0), root)
    bm_st = bmesh.new()
    bmesh.ops.create_circle(bm_st, cap_ends=False, radius=0.16, segments=24)
    # Use torus-like ring via bevel/lathe
    bm_st.free()
    make_lathe("SteerWheel", [(0.15, -0.015), (0.17, 0.0), (0.15, 0.015), (0.13, 0.0)], 24, dark_mat, (-0.32, -0.22, 1.12), (math.radians(52), 0, 0), root)

    # Clear Windshield + Roof Canopy + Tubular Struts
    make_box("Windshield", (1.10, 0.03, 0.72), glass_mat, (0, -0.58, 1.32), (math.radians(-14), 0, 0), root, bevel=0.008)
    make_box("CanopyRoof", (1.28, 1.78, 0.09), body_cream, (0, 0.12, 1.84), (0, 0, 0), root, bevel=0.035)
    for sx in (-0.54, 0.54):
        make_cyl(f"FrontStrut_{sx}", 0.018, 0.018, 1.05, 12, dark_mat, (sx, -0.60, 1.36), (math.radians(-12), 0, 0), root)
        make_cyl(f"RearStrut_{sx}", 0.018, 0.018, 1.02, 12, dark_mat, (sx, 0.84, 1.35), (0, 0, 0), root)
        make_ellipsoid(f"CartHL_{sx}", (0.11, 0.05, 0.06), 16, 10, hl_mat, (sx * 0.82, -1.20, 0.66), (0, 0, 0), root)

    # 4 Turf Wheels
    for sx in (-0.62, 0.62):
        for sy in (-0.82, 0.82):
            make_lathe(f"CartTire_{sx}_{sy}", [(0.14, -0.09), (0.24, -0.085), (0.25, 0.0), (0.24, 0.085), (0.14, 0.09)], 28, dark_mat, (sx, sy, 0.25), (0, math.radians(90), 0), root)
            make_cyl(f"CartRim_{sx}_{sy}", 0.145, 0.145, 0.16, 20, chrome_mat, (sx, sy, 0.25), (0, math.radians(90), 0), root)

    export_glb("golf_cart.glb")


# ==============================================================================
# 6. HIGH-POLY REALISTIC VIRGINIA TREES (OAK & PINE)
# ==============================================================================
def build_tree_oak():
    reset_scene()
    root = create_empty("OakTree", (0, 0, 0))
    bark_mat = make_mat("OakBark", (0.26, 0.17, 0.10), roughness=0.92)
    leaf1 = make_mat("OakLeafDark", (0.11, 0.34, 0.10), roughness=0.76)
    leaf2 = make_mat("OakLeafMid", (0.16, 0.44, 0.13), roughness=0.74)
    leaf3 = make_mat("OakLeafLight", (0.24, 0.54, 0.16), roughness=0.72)

    # Tapered organic trunk with root flare
    trunk_prof = [(0.52, 0.0), (0.36, 0.55), (0.29, 1.5), (0.25, 2.5), (0.20, 3.3)]
    make_lathe("OakTrunk", trunk_prof, 18, bark_mat, (0, 0, 0), (0, 0, 0), root)

    # Main sculptural limbs
    limbs = [
        ((0.0, 0.0, 2.5), (math.radians(34), math.radians(15), 0.3), 1.6),
        ((0.0, 0.0, 2.7), (math.radians(-30), math.radians(-22), 2.2), 1.5),
        ((0.0, 0.0, 2.4), (math.radians(26), math.radians(-28), 4.1), 1.4),
    ]
    for idx, (pos, rot, length) in enumerate(limbs):
        make_cyl(f"Limb_{idx}", 0.16, 0.08, length, 12, bark_mat, pos, rot, root)

    # Rich layered organic sculpted canopy puffs (smooth icospheres with gentle noise displacement)
    clusters = [
        ((0.0, 0.0, 4.4), 1.65, leaf2),
        ((-1.25, 0.45, 3.75), 1.28, leaf1),
        ((1.22, -0.35, 3.85), 1.32, leaf3),
        ((0.25, 1.25, 3.70), 1.22, leaf1),
        ((-0.45, -1.18, 3.90), 1.25, leaf2),
        ((0.85, 0.85, 4.55), 1.15, leaf3),
        ((-0.90, -0.65, 4.65), 1.12, leaf3),
        ((0.0, 0.15, 5.45), 1.18, leaf3),
    ]
    for idx, (pos, rad, mat) in enumerate(clusters):
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=2, radius=rad)
        for v in bm.verts:
            # Organic leafy undulation
            n = (
                math.sin(v.co.x * 3.1 + idx)
                * math.cos(v.co.y * 2.7 - idx)
                * math.sin(v.co.z * 3.3 + idx * 1.7)
            )
            v.co *= 1.0 + n * 0.14
            v.co.z *= 0.84
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        create_mesh_obj(f"OakCanopy_{idx}", bm, mat, pos, (0, 0, 0), root)

    export_glb("tree_oak.glb")


def build_tree_pine():
    reset_scene()
    root = create_empty("PineTree", (0, 0, 0))
    bark_mat = make_mat("PineBark", (0.24, 0.14, 0.08), roughness=0.92)
    pine_dark = make_mat("PineDark", (0.06, 0.24, 0.10), roughness=0.78)
    pine_mid = make_mat("PineMid", (0.09, 0.32, 0.13), roughness=0.75)
    pine_light = make_mat("PineLight", (0.14, 0.40, 0.16), roughness=0.72)

    make_lathe("PineTrunk", [(0.34, 0.0), (0.24, 1.2), (0.16, 3.6), (0.06, 6.2)], 16, bark_mat, (0, 0, 0), (0, 0, 0), root)

    tiers = [
        (1.65, 2.15, 1.65, pine_dark),
        (2.55, 1.85, 1.55, pine_dark),
        (3.45, 1.55, 1.45, pine_mid),
        (4.30, 1.25, 1.35, pine_mid),
        (5.05, 0.95, 1.20, pine_light),
        (5.72, 0.65, 1.05, pine_light),
        (6.28, 0.35, 0.85, pine_light),
    ]
    for idx, (z_base, r_bot, h, mat) in enumerate(tiers):
        bm = bmesh.new()
        segs = 22
        rings_n = 4
        rings = []
        for ir in range(rings_n):
            t = ir / (rings_n - 1)
            r = r_bot * (1.0 - t * 0.88)
            z = z_base + t * h
            ring = []
            for iseg in range(segs):
                ang = (iseg / segs) * math.tau + idx * 0.4
                # Scalloped pine bough tips!
                scallop = 1.0 + (1.0 - t) * 0.18 * math.sin(ang * 7.0 + idx)
                droop = -(1.0 - t) * 0.14 * (0.5 + 0.5 * math.sin(ang * 7.0 + idx))
                ring.append(bm.verts.new((math.cos(ang) * r * scallop, math.sin(ang) * r * scallop, z + droop)))
            rings.append(ring)
        tip = bm.verts.new((0, 0, z_base + h + 0.15))
        for ir in range(rings_n - 1):
            for i in range(segs):
                ni = (i + 1) % segs
                bm.faces.new((rings[ir][i], rings[ir][ni], rings[ir + 1][ni], rings[ir + 1][i]))
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((rings[-1][i], rings[-1][ni], tip))
        bm.faces.new(list(reversed(rings[0])))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        create_mesh_obj(f"PineTier_{idx}", bm, mat, (0, 0, 0), (0, 0, 0), root)

    export_glb("tree_pine.glb")


if __name__ == "__main__":
    print(f"Generating high-poly Blender 5.2 simulator assets into: {OUTPUT_DIR}")
    build_james()
    build_tyler_durkee()
    build_npc_fal()
    build_npc_town()
    build_sedan_body("camry.glb", (0.025, 0.03, 0.042), is_camry=True)
    build_sedan_body("parked_car.glb", (0.35, 0.42, 0.52), is_camry=False)
    build_wheel()
    build_golf_clubs()
    build_golf_ball()
    build_golf_bag()
    build_golf_cart()
    build_tree_oak()
    build_tree_pine()
    print("ALL HIGH-POLY BLENDER ASSETS GENERATED SUCCESSFULLY!")
