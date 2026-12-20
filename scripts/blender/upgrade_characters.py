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


def make_lathe(
    name,
    profile_rz,
    segments=28,
    mat=None,
    location=(0, 0, 0),
    rotation=(0, 0, 0),
    parent=None,
    scale_xy=(1.0, 1.0),
    deform_fn=None,
):
    """Create a smooth revolved solid with UV coordinates and optional anatomical deformation."""
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    rings = []
    n_rings = len(profile_rz)
    for j, (r, z) in enumerate(profile_rz):
        ring = []
        for i in range(segments):
            ang = (i / segments) * math.tau
            x = math.cos(ang) * r * scale_xy[0]
            y = math.sin(ang) * r * scale_xy[1]
            v_pos = Vector((x, y, z))
            if deform_fn:
                v_pos = deform_fn(v_pos, ang, j / max(1, n_rings - 1))
            ring.append(bm.verts.new(v_pos))
        rings.append(ring)

    for j in range(n_rings - 1):
        r0 = rings[j]
        r1 = rings[j + 1]
        v0 = j / max(1, n_rings - 1)
        v1 = (j + 1) / max(1, n_rings - 1)
        for i in range(segments):
            ni = (i + 1) % segments
            u0 = i / segments
            u1 = (i + 1) / segments
            f = bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
            f.loops[0][uv_layer].uv = (u0, v0)
            f.loops[1][uv_layer].uv = (u1, v0)
            f.loops[2][uv_layer].uv = (u1, v1)
            f.loops[3][uv_layer].uv = (u0, v1)

    if profile_rz[0][0] > 1e-4:
        bm.faces.new(list(reversed(rings[0])))
    if profile_rz[-1][0] > 1e-4:
        bm.faces.new(rings[-1])

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return create_mesh_obj(name, bm, mat, location, rotation, parent)


def make_ellipsoid(
    name,
    radii=(0.1, 0.1, 0.1),
    u_seg=24,
    v_seg=16,
    mat=None,
    location=(0, 0, 0),
    rotation=(0, 0, 0),
    parent=None,
):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u_seg, v_segments=v_seg, radius=1.0)
    uv_layer = bm.loops.layers.uv.new("UVMap")
    for v in bm.verts:
        v.co.x *= radii[0]
        v.co.y *= radii[1]
        v.co.z *= radii[2]
    for f in bm.faces:
        for loop in f.loops:
            p = loop.vert.co
            u = 0.5 + math.atan2(p.y, p.x) / math.tau
            vv = 0.5 + p.z / max(1e-4, 2.0 * radii[2])
            loop[uv_layer].uv = (u, vv)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return create_mesh_obj(name, bm, mat, location, rotation, parent)


def make_box(name, size=(1, 1, 1), mat=None, location=(0, 0, 0), rotation=(0, 0, 0), parent=None, bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    uv_layer = bm.loops.layers.uv.new("UVMap")
    for v in bm.verts:
        v.co.x *= size[0]
        v.co.y *= size[1]
        v.co.z *= size[2]
    for f in bm.faces:
        for loop in f.loops:
            p = loop.vert.co
            loop[uv_layer].uv = (p.x + p.y, p.z + p.y)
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
    uv_layer = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        for loop in f.loops:
            p = loop.vert.co
            loop[uv_layer].uv = (0.5 + math.atan2(p.y, p.x) / math.tau, 0.5 + p.z / max(1e-4, depth))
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
# ULTRA-DETAILED SCULPTED ANATOMICAL HUMAN HELPERS
# Facing -Y in Blender (becomes +Z forward in Three.js with export_yup=True)
# ==============================================================================
def build_sculpted_hand(parent, mat, side, z_wrist=-0.59, x_off=0.022):
    """5-finger anatomically sculpted hand with palm, thumb, and naturally curled fingers."""
    hand = create_empty(f"Hand_{side}", (x_off, -0.005, z_wrist), parent)
    # Sculpted palm (metatarsal arch)
    make_ellipsoid(f"Palm_{side}", (0.022, 0.042, 0.048), 16, 12, mat, (0, 0, -0.036), (0, 0, 0), hand)
    # 4 distinct curled fingers (index, middle, ring, pinky)
    finger_specs = [
        (-0.026, 0.056, 0.0095, 16),  # index
        (-0.009, 0.062, 0.0098, 20),  # middle
        (0.009,  0.057, 0.0092, 24),  # ring
        (0.025,  0.046, 0.0080, 28),  # pinky
    ]
    for idx, (fy, flen, frad, curl_deg) in enumerate(finger_specs):
        # Proximal phalanx
        make_cyl(
            f"FingerP_{side}_{idx}",
            frad * 0.9,
            frad,
            flen * 0.56,
            10,
            mat,
            (side * -0.002, fy, -0.075 - flen * 0.22),
            (0, side * math.radians(curl_deg), 0),
            hand,
        )
        # Distal phalanx curled inward slightly
        make_cyl(
            f"FingerD_{side}_{idx}",
            frad * 0.72,
            frad * 0.88,
            flen * 0.48,
            10,
            mat,
            (side * -0.011, fy, -0.088 - flen * 0.56),
            (0, side * math.radians(curl_deg + 24), 0),
            hand,
        )
    # Opposable thumb
    make_cyl(
        f"Thumb_{side}",
        0.009,
        0.0115,
        0.052,
        10,
        mat,
        (side * -0.016, -0.036, -0.052),
        (math.radians(34), side * math.radians(22), 0),
        hand,
    )
    return hand


def build_sculpted_head(
    parent,
    skin_mat,
    hair_mat,
    beard_mat=None,
    eye_color=(0.14, 0.22, 0.34),
    female=False,
    golf_cap=False,
    cap_mat=None,
    cap_brim_mat=None,
    hair_style="short_quiff",
):
    # High-density sculpted human cranium, brow, cheekbones, orbital sockets, philtrum & jaw!
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=44, v_segments=32, radius=1.0)
    uv_layer = bm.loops.layers.uv.new("UVMap")
    rx = 0.104 if not female else 0.094
    ry = 0.118 if not female else 0.108
    rz = 0.134 if not female else 0.123
    for v in bm.verts:
        nx, ny, nz = v.co.x, v.co.y, v.co.z
        x = nx * rx
        y = ny * ry
        z = nz * rz
        # Subtle cranial back fullness
        if ny > 0.2 and nz > 0.0:
            y *= 1.06
        # Anatomical jaw taper & defined chin
        if z < -0.015:
            t = min(1.0, (-z - 0.015) / (rz - 0.015))
            t_sq = t * t
            x *= 1.0 - t_sq * (0.34 if female else 0.22)
            if y < 0:
                # Subtle jawline angle & chin prominence
                y -= math.exp(-((x / 0.035) ** 2)) * 0.012 * t
        # Prominent zygomatic cheekbones
        if y < -0.025 and -0.02 < z < 0.025:
            cheek = math.exp(-(((abs(x) - 0.062) / 0.026) ** 2)) * math.exp(-((z / 0.024) ** 2))
            x += math.copysign(0.007 * cheek, x)
            y -= 0.008 * cheek
        # Brow ridge
        if y < -0.055 and 0.025 < z < 0.062:
            brow = math.exp(-(((z - 0.042) / 0.016) ** 2)) * math.cos(min(1.0, abs(x) / 0.085) * math.pi * 0.5)
            y -= (0.005 if female else 0.010) * brow
        # Deepened anatomical eye sockets
        if y < -0.05 and -0.002 < z < 0.036:
            sock = math.exp(-(((abs(x) - 0.036) / 0.019) ** 2)) * math.exp(-(((z - 0.017) / 0.015) ** 2))
            y += 0.014 * sock
        # Subtle mouth mound / muzzle curvature
        if y < -0.06 and -0.08 < z < -0.02:
            muzzle = math.exp(-((x / 0.042) ** 2)) * math.exp(-(((z + 0.05) / 0.028) ** 2))
            y -= 0.007 * muzzle
        v.co = Vector((x, y, z))

    for f in bm.faces:
        for loop in f.loops:
            p = loop.vert.co
            loop[uv_layer].uv = (0.5 + math.atan2(p.y, p.x) / math.tau, 0.5 + p.z / (2.0 * rz))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    create_mesh_obj("HeadMesh", bm, skin_mat, (0, 0, 0.092), (0, 0, 0), parent)

    # Sculpted Anatomical Nose (bridge, tip, alar nostrils!)
    make_ellipsoid("NoseBridge", (0.013, 0.025, 0.029), 18, 14, skin_mat, (0, -ry * 0.94, 0.098), (math.radians(-16), 0, 0), parent)
    make_ellipsoid("NoseTip", (0.015, 0.018, 0.013), 18, 14, skin_mat, (0, -ry * 1.07, 0.078), (0, 0, 0), parent)
    for side in (-1, 1):
        make_ellipsoid(f"Nostril_{side}", (0.010, 0.012, 0.0085), 14, 10, skin_mat, (side * 0.012, -ry * 0.99, 0.074), (0, 0, 0), parent)

    # Sculpted Ears with outer helix contour & lobe
    for side in (-1, 1):
        make_ellipsoid(
            f"EarHelix_{side}",
            (0.014, 0.022, 0.034),
            16,
            12,
            skin_mat,
            (side * rx * 0.98, 0.006, 0.094),
            (0, side * math.radians(14), side * math.radians(-12)),
            parent,
        )
        make_ellipsoid(
            f"EarLobe_{side}",
            (0.010, 0.012, 0.012),
            12,
            8,
            skin_mat,
            (side * rx * 0.95, 0.004, 0.064),
            (0, 0, 0),
            parent,
        )

    # Lifelike Glossy Eyes + Upper/Lower Sculpted Eyelids + Expressive Brows!
    sclera_mat = make_mat("EyeScleraMat", (0.96, 0.96, 0.97), roughness=0.08, coat=1.0)
    limbal_mat = make_mat("EyeLimbalMat", (eye_color[0] * 0.4, eye_color[1] * 0.4, eye_color[2] * 0.4), roughness=0.06, coat=1.0)
    iris_mat = make_mat("EyeIrisMat", eye_color, roughness=0.08, coat=1.0)
    pupil_mat = make_mat("EyePupilMat", (0.015, 0.015, 0.02), roughness=0.03, coat=1.0)
    lash_mat = make_mat("LashMat", (0.06, 0.045, 0.035), roughness=0.6)
    lip_mat = make_mat("LipMat", (0.68, 0.34, 0.34) if female else (0.58, 0.35, 0.32), roughness=0.38, coat=0.25 if female else 0.05)

    for side in (-1, 1):
        ex = side * (0.035 if not female else 0.032)
        ey = -ry * 0.85
        ez = 0.109
        # Eyeball sphere
        make_ellipsoid(f"EyeBall_{side}", (0.0145, 0.0145, 0.014), 20, 14, sclera_mat, (ex, ey, ez), (0, 0, 0), parent)
        make_ellipsoid(f"EyeLimbal_{side}", (0.0088, 0.005, 0.0088), 16, 10, limbal_mat, (ex, ey - 0.011, ez), (0, 0, 0), parent)
        make_ellipsoid(f"EyeIris_{side}", (0.0074, 0.005, 0.0074), 16, 10, iris_mat, (ex, ey - 0.012, ez), (0, 0, 0), parent)
        make_ellipsoid(f"EyePupil_{side}", (0.0038, 0.004, 0.0038), 12, 8, pupil_mat, (ex, ey - 0.0138, ez), (0, 0, 0), parent)
        # Sculpted upper & lower eyelids
        make_ellipsoid(f"UpperLid_{side}", (0.018, 0.015, 0.0068), 16, 10, skin_mat, (ex, ey - 0.003, ez + 0.0095), (math.radians(16), side * math.radians(-8), 0), parent)
        make_ellipsoid(f"LowerLid_{side}", (0.016, 0.012, 0.0050), 14, 8, skin_mat, (ex, ey - 0.004, ez - 0.0095), (math.radians(-10), 0, 0), parent)
        if female:
            make_ellipsoid(f"Lash_{side}", (0.016, 0.006, 0.0035), 14, 8, lash_mat, (ex, ey - 0.012, ez + 0.0075), (0, side * math.radians(-10), 0), parent)
        # Tapered sculpted eyebrow
        make_ellipsoid(
            f"Brow_{side}",
            (0.025, 0.008, 0.0052 if female else 0.0068),
            16,
            10,
            hair_mat,
            (ex, ey - 0.011, ez + 0.022),
            (0, side * math.radians(-10), side * math.radians(10)),
            parent,
        )

    # Sculpted Upper & Lower Lips with gentle friendly smile!
    make_ellipsoid("UpperLip", (0.025, 0.010, 0.0055), 18, 10, lip_mat, (0, -ry * 0.93, 0.044), (math.radians(-8), 0, 0), parent)
    make_ellipsoid("LowerLip", (0.022, 0.011, 0.0065), 18, 10, lip_mat, (0, -ry * 0.92, 0.036), (math.radians(10), 0, 0), parent)

    # Layered Sculpted Hairstyles
    if female:
        # Layered golden-blonde volume crown + parted bangs + wavy shoulder-length locks!
        bm_h = bmesh.new()
        bmesh.ops.create_uvsphere(bm_h, u_segments=34, v_segments=22, radius=1.0)
        for v in bm_h.verts:
            v.co.x *= rx * 1.15
            v.co.y *= ry * 1.14
            v.co.z *= rz * 0.96
            if v.co.y < -0.035 and v.co.z < 0.045:
                v.co.y += 0.06
        bmesh.ops.recalc_face_normals(bm_h, faces=bm_h.faces)
        create_mesh_obj("HairCrown", bm_h, hair_mat, (0, 0.012, 0.125), (0, 0, 0), parent)

        # Swept side-parted framing locks
        lock_specs = [
            (-0.088, -0.028, 0.035, (0.036, 0.042, 0.145), (math.radians(10), math.radians(12), 0)),
            (0.088,  -0.028, 0.035, (0.036, 0.042, 0.145), (math.radians(10), math.radians(-12), 0)),
            (-0.095,  0.035, -0.015, (0.042, 0.052, 0.185), (math.radians(14), math.radians(10), 0)),
            (0.095,   0.035, -0.015, (0.042, 0.052, 0.185), (math.radians(14), math.radians(-10), 0)),
            (-0.045,  0.082, -0.025, (0.055, 0.048, 0.195), (math.radians(16), math.radians(5), 0)),
            (0.045,   0.082, -0.025, (0.055, 0.048, 0.195), (math.radians(16), math.radians(-5), 0)),
            (0.0,     0.090, -0.030, (0.062, 0.045, 0.205), (math.radians(18), 0, 0)),
        ]
        for idx, (lx, ly, lz, lr, lrot) in enumerate(lock_specs):
            make_ellipsoid(f"HairLock_{idx}", lr, 18, 14, hair_mat, (lx, ly, lz), lrot, parent)
    else:
        # Layered textured men's haircut (tapered back/sides + sculpted top volume strands!)
        bm_h = bmesh.new()
        bmesh.ops.create_uvsphere(bm_h, u_segments=34, v_segments=22, radius=1.0)
        for v in bm_h.verts:
            x, y, z = v.co.x, v.co.y, v.co.z
            x *= rx * 1.07
            y *= ry * 1.07
            z *= rz * 0.68
            if z < -0.015 and y < -0.01:
                z = -0.015
            # Textured natural hair wave across top crown
            if z > 0.01:
                z += 0.008 * math.sin(x * 55.0 + y * 30.0)
            if y < -0.045 and z > 0.0:
                z += 0.018
            v.co = Vector((x, y, z))
        bmesh.ops.recalc_face_normals(bm_h, faces=bm_h.faces)
        create_mesh_obj("HairBase", bm_h, hair_mat, (0, 0.012, 0.158), (0, 0, 0), parent)

        # Back taper & sideburns
        make_ellipsoid("HairBack", (rx * 1.01, ry * 0.60, rz * 0.68), 24, 16, hair_mat, (0, 0.052, 0.105), (0, 0, 0), parent)
        for side in (-1, 1):
            make_ellipsoid(f"Sideburn_{side}", (0.012, 0.018, 0.036), 12, 8, hair_mat, (side * rx * 0.96, -0.025, 0.096), (0, 0, 0), parent)
        if not golf_cap:
            # Sculpted swept front hair locks for authentic silhouette
            for idx, (hx, hy, hz, hrx, hry, hrz, rotz) in enumerate([
                (-0.042, -0.055, 0.212, 0.045, 0.065, 0.028, 0.2),
                (0.015,  -0.062, 0.218, 0.052, 0.070, 0.030, -0.15),
                (0.055,  -0.045, 0.205, 0.038, 0.058, 0.025, -0.35),
            ]):
                make_ellipsoid(f"HairQuiff_{idx}", (hrx, hry, hrz), 16, 12, hair_mat, (hx, hy, hz), (math.radians(-12), 0, rotz), parent)

    if beard_mat is not None:
        # Multi-layered sculpted trimmed full beard hugging cheeks, jawline, chin & mustache!
        bm_b = bmesh.new()
        bmesh.ops.create_uvsphere(bm_b, u_segments=36, v_segments=22, radius=1.0)
        for v in bm_b.verts:
            x, y, z = v.co.x, v.co.y, v.co.z
            x *= rx * 1.04
            y *= ry * 1.04
            z *= 0.072
            if z > 0.018 and y < -0.01:
                z *= 0.42  # Clean trimmed cheek line
            if y > 0.022:
                y *= 0.45
            if z < -0.028:
                x *= 0.84
            # Subtle beard texture wave
            r_bump = 1.0 + 0.028 * math.sin(x * 80.0) * math.cos(z * 70.0)
            v.co = Vector((x * r_bump, y * r_bump, z))
        bmesh.ops.recalc_face_normals(bm_b, faces=bm_b.faces)
        create_mesh_obj("BeardMain", bm_b, beard_mat, (0, -0.013, 0.016), (0, 0, 0), parent)
        # Sculpted chin beard tuft + mustache + soul patch
        make_ellipsoid("BeardChin", (0.042, 0.036, 0.028), 18, 12, beard_mat, (0, -ry * 0.72, -0.022), (math.radians(15), 0, 0), parent)
        make_ellipsoid("MustacheL", (0.026, 0.016, 0.011), 16, 10, beard_mat, (-0.018, -ry * 0.93, 0.056), (math.radians(-10), math.radians(10), 0), parent)
        make_ellipsoid("MustacheR", (0.026, 0.016, 0.011), 16, 10, beard_mat, (0.018, -ry * 0.93, 0.056), (math.radians(-10), math.radians(-10), 0), parent)
        make_ellipsoid("SoulPatch", (0.011, 0.010, 0.010), 12, 8, beard_mat, (0, -ry * 0.93, 0.022), (0, 0, 0), parent)

    if golf_cap and cap_mat:
        # Structured 6-panel Pro Tour Golf Cap with embroidered emblem & curved bill!
        bm_c = bmesh.new()
        bmesh.ops.create_uvsphere(bm_c, u_segments=36, v_segments=20, radius=1.0)
        for v in bm_c.verts:
            if v.co.z < 0:
                v.co.z = 0
            v.co.x *= rx * 1.13
            v.co.y *= ry * 1.15
            v.co.z *= 0.098
        bmesh.ops.recalc_face_normals(bm_c, faces=bm_c.faces)
        create_mesh_obj("GolfCapCrown", bm_c, cap_mat, (0, 0.005, 0.146), (math.radians(-8), 0, 0), parent)
        # Gold emblem badge on front panel of cap
        emblem_mat = make_mat("CapEmblemGold", (0.90, 0.72, 0.18), roughness=0.25, metallic=0.8)
        make_ellipsoid("CapFrontBadge", (0.024, 0.008, 0.016), 16, 10, emblem_mat, (0, -ry * 1.13, 0.185), (math.radians(-15), 0, 0), parent)
        make_ellipsoid("CapButton", (0.012, 0.012, 0.007), 12, 8, cap_brim_mat or cap_mat, (0, 0.015, 0.242), (0, 0, 0), parent)
        # Curved cap visor bill
        bm_br = bmesh.new()
        segs_u = 24
        segs_v = 8
        grid = []
        for iv in range(segs_v):
            tv = iv / (segs_v - 1)
            row = []
            for iu in range(segs_u):
                tu = (iu / (segs_u - 1)) * 2.0 - 1.0
                ang = tu * math.pi * 0.48
                base_r = rx * 1.12
                reach = tv * 0.096 * math.cos(tu * math.pi * 0.38)
                x = math.sin(ang) * (base_r + reach * 0.18)
                y = -math.cos(ang) * base_r - reach
                z = -0.020 * (tu * tu) - tv * 0.013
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
    # Sculpted detailed athletic sneaker / golf shoe with tongue, laces, ankle collar, midsole & tread!
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=18, radius=1.0)
    for v in bm.verts:
        x, y, z = v.co.x, v.co.y, v.co.z
        x *= 0.062
        y *= 0.148
        z *= 0.058
        if z < -0.014:
            z = -0.014
        if y < -0.04 and z > 0.01:
            z *= 0.62
        if y > 0.045 and z > 0.01:
            z *= 1.18
        v.co = Vector((x, y, z))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    create_mesh_obj("ShoeUpper", bm, shoe_mat, (0, -0.036, z_foot + 0.050), (0, 0, 0), parent)

    # Foam midsole + lower rubber outsole
    midsole_mat = make_mat("MidsoleWhite", (0.95, 0.96, 0.97), roughness=0.55)
    make_ellipsoid("ShoeMidsole", (0.066, 0.154, 0.022), 26, 12, midsole_mat, (0, -0.036, z_foot + 0.028), (0, 0, 0), parent)
    make_ellipsoid("ShoeOutsole", (0.067, 0.155, 0.012), 26, 10, sole_mat, (0, -0.036, z_foot + 0.011), (0, 0, 0), parent)

    # Side saddle/stripe + tongue + criss-cross laces!
    make_ellipsoid("ShoeSaddle", (0.065, 0.056, 0.036), 18, 12, accent_mat, (0, -0.018, z_foot + 0.058), (math.radians(-18), 0, 0), parent)
    make_ellipsoid("ShoeTongue", (0.034, 0.036, 0.026), 14, 10, shoe_mat, (0, -0.028, z_foot + 0.090), (math.radians(-30), 0, 0), parent)
    lace_mat = make_mat("ShoeLaces", (0.96, 0.96, 0.98), roughness=0.75)
    for idx in range(4):
        ly = -0.045 - idx * 0.020
        lz = z_foot + 0.088 - idx * 0.008
        make_cyl(f"Lace_{idx}", 0.004, 0.004, 0.054, 8, lace_mat, (0, ly, lz), (0, math.radians(90), 0), parent)

    if golf_spikes:
        spike_mat = make_mat("GolfSpike", (0.14, 0.16, 0.20), roughness=0.4)
        for sx, sy in [(-0.035, -0.11), (0.035, -0.11), (-0.04, -0.04), (0.04, -0.04), (-0.03, 0.05), (0.03, 0.05)]:
            make_cyl("Spike", 0.008, 0.004, 0.012, 8, spike_mat, (sx, sy, z_foot + 0.006), (0, 0, 0), parent)


# ==============================================================================
# 1. JAMES SELPH (ULTRA HIGH-POLY SCULPTED PLAYABLE CHARACTER)
# ==============================================================================
def build_james():
    reset_scene()
    root = create_empty("BodyRoot", (0, 0, 0))

    skin_mat = make_mat("JamesSkin", (0.85, 0.63, 0.48), roughness=0.56, subsurface=0.22)
    hair_mat = make_mat("JamesHair", (0.085, 0.062, 0.048), roughness=0.68)
    beard_mat = make_mat("JamesBeard", (0.072, 0.052, 0.040), roughness=0.74)
    shirt_mat = make_mat("JamesShirtFabric", (0.42, 0.05, 0.14), roughness=0.84)
    collar_mat = make_mat("JamesCollarFabric", (0.36, 0.04, 0.12), roughness=0.86)
    shorts_mat = make_mat("JamesShortsFabric", (0.10, 0.13, 0.19), roughness=0.85)
    stripe_mat = make_mat("ShortsStripeFabric", (0.90, 0.92, 0.96), roughness=0.65)
    cord_mat = make_mat("DrawstringFabric", (0.92, 0.93, 0.95), roughness=0.75)
    shoe_mat = make_mat("SneakerWhite", (0.93, 0.94, 0.96), roughness=0.42)
    sole_mat = make_mat("SneakerSoleRed", (0.82, 0.14, 0.14), roughness=0.62)
    accent_mat = make_mat("SneakerAccent", (0.12, 0.15, 0.22), roughness=0.48)
    watch_band_mat = make_mat("WatchBand", (0.05, 0.06, 0.08), roughness=0.45)
    watch_case_mat = make_mat("WatchCase", (0.20, 0.22, 0.26), roughness=0.18, metallic=0.88, coat=0.6)
    watch_face_mat = make_mat("WatchFace", (0.06, 0.85, 0.35), roughness=0.08, emission=(0.12, 0.95, 0.42), emission_strength=2.2)

    # Sculpted athletic V-taper torso with chest/lat contour & subtle natural t-shirt folds!
    def torso_deform(v, ang, t):
        # Pectoral fullness on front (-Y) at upper chest (t ~ 0.65..0.82)
        if v.y < 0 and 0.55 < t < 0.85:
            pec = math.sin(((t - 0.55) / 0.30) * math.pi) * math.cos(min(1.0, abs(v.x) / 0.22) * math.pi * 0.5)
            v.y -= 0.024 * pec
        # Natural fabric drape ripple near waist hem (t < 0.25)
        if t < 0.3:
            fold = (1.0 - t / 0.3) * 0.008 * math.sin(ang * 5.0)
            v.x += math.cos(ang) * fold
            v.y += math.sin(ang) * fold
        return v

    torso_prof = [
        (0.156, 0.95),
        (0.164, 1.06),
        (0.180, 1.18),
        (0.202, 1.32),
        (0.214, 1.44),
        (0.206, 1.51),
        (0.165, 1.57),
        (0.084, 1.61),
    ]
    make_lathe("Torso", torso_prof, 38, shirt_mat, (0, 0, 0), (0, 0, 0), root, scale_xy=(1.15, 0.72), deform_fn=torso_deform)
    # Ribbed crew-neck collar ring
    make_lathe("CrewCollar", [(0.088, 1.595), (0.093, 1.615), (0.082, 1.630)], 28, collar_mat, (0, 0, 0), (0, 0, 0), root)
    # Sculpted neck with sternocleidomastoid taper
    make_lathe("Neck", [(0.072, 1.56), (0.061, 1.64), (0.064, 1.71)], 26, skin_mat, (0, 0, 0), (0, 0, 0), root, scale_xy=(0.95, 0.95))

    # Baggy gym shorts waistband + hanging white drawstrings!
    make_lathe("Waistband", [(0.168, 0.87), (0.176, 0.94), (0.169, 1.01)], 32, shorts_mat, (0, 0, 0), (0, 0, 0), root, scale_xy=(1.12, 0.76))
    for side in (-1, 1):
        make_cyl(f"Drawstring_{side}", 0.005, 0.005, 0.12, 8, cord_mat, (side * 0.022, -0.132, 0.91), (math.radians(-6), side * math.radians(8), 0), root)

    # Head Group
    head_grp = create_empty("HeadGroup", (0, 0, 1.69), root)
    build_sculpted_head(head_grp, skin_mat, hair_mat, beard_mat=beard_mat, eye_color=(0.18, 0.12, 0.08))

    # Sculpted Muscular Arms + 5-Finger Hands + Detailed Apple Watch
    for side, name, has_watch in [(-1, "LeftArmPivot", True), (1, "RightArmPivot", False)]:
        arm = create_empty(name, (side * 0.255, 0, 1.48), root)
        make_ellipsoid(f"{name}_Deltoid", (0.084, 0.084, 0.090), 24, 16, shirt_mat, (0, 0, -0.02), (0, 0, 0), arm)
        make_lathe(
            f"{name}_Sleeve",
            [(0.078, -0.23), (0.075, -0.21), (0.080, -0.11), (0.076, -0.01)],
            26,
            shirt_mat,
            (side * 0.015, 0, 0),
            (0, side * math.radians(-5), 0),
            arm,
        )
        # Anatomically tapered bicep -> elbow -> muscular forearm -> wrist
        make_lathe(
            f"{name}_Arm",
            [
                (0.036, -0.58),
                (0.044, -0.49),
                (0.056, -0.37),
                (0.051, -0.29),
                (0.065, -0.18),
                (0.062, -0.08),
            ],
            26,
            skin_mat,
            (side * 0.02, 0, 0),
            (0, side * math.radians(-4), 0),
            arm,
        )
        build_sculpted_hand(arm, skin_mat, side, z_wrist=-0.58, x_off=side * 0.026)

        if has_watch:
            make_cyl("AppleWatchBand", 0.045, 0.045, 0.036, 24, watch_band_mat, (side * 0.024, 0, -0.545), (0, 0, 0), arm)
            make_box("AppleWatchCase", (0.022, 0.044, 0.052), watch_case_mat, (side * 0.066, -0.006, -0.545), (0, 0, 0), arm, bevel=0.006)
            make_cyl("AppleWatchCrown", 0.0055, 0.0055, 0.010, 12, watch_case_mat, (side * 0.068, -0.032, -0.538), (math.radians(90), 0, 0), arm)
            make_box("AppleWatchScreen", (0.008, 0.034, 0.042), watch_face_mat, (side * 0.076, -0.006, -0.545), (0, 0, 0), arm, bevel=0.002)

    # Legs: Baggy gym shorts + anatomically sculpted scaleable calves + laced sneakers
    for side, leg_name, calf_name in [(-1, "LeftLegPivot", "LeftCalf"), (1, "RightLegPivot", "RightCalf")]:
        leg = create_empty(leg_name, (side * 0.115, 0, 0.92), root)
        make_lathe(
            f"{leg_name}_Short",
            [(0.114, -0.53), (0.110, -0.35), (0.116, -0.14), (0.113, 0.02)],
            28,
            shorts_mat,
            (0, 0, 0),
            (0, 0, 0),
            leg,
            scale_xy=(1.02, 1.08),
        )
        make_box(f"{leg_name}_Stripe", (0.016, 0.040, 0.49), stripe_mat, (side * 0.113, 0, -0.26), (0, 0, 0), leg, bevel=0.004)

        calf_grp = create_empty(calf_name, (0, 0, -0.66), leg)
        make_lathe(
            f"{calf_name}_Shin",
            [(0.034, -0.22), (0.038, -0.12), (0.044, 0.0), (0.049, 0.14), (0.048, 0.22)],
            26,
            skin_mat,
            (0, 0, 0),
            (0, 0, 0),
            calf_grp,
        )
        # Twin-head sculpted gastrocnemius calf bellies!
        muscle_grp = create_empty(f"{calf_name}_Muscle", (0, 0.022, 0.055), calf_grp)
        make_ellipsoid(f"{calf_name}_GastroL", (0.030, 0.034, 0.098), 18, 14, skin_mat, (-0.016, 0.004, 0.006), (math.radians(8), 0, 0), muscle_grp)
        make_ellipsoid(f"{calf_name}_GastroR", (0.030, 0.034, 0.094), 18, 14, skin_mat, (0.016, 0.004, -0.004), (math.radians(8), 0, 0), muscle_grp)

        build_realistic_shoe(leg, shoe_mat, accent_mat, sole_mat, z_foot=-0.92, golf_spikes=False)

    export_glb("james.glb")


# ==============================================================================
# 2. TYLER DURKEE (ULTRA HIGH-POLY COUNTRY CLUB GOLFER)
# ==============================================================================
def build_tyler_durkee():
    reset_scene()
    root = create_empty("BodyRoot", (0, 0, 0))

    skin_mat = make_mat("TylerSkin", (0.87, 0.67, 0.53), roughness=0.55, subsurface=0.22)
    hair_mat = make_mat("TylerHair", (0.32, 0.21, 0.12), roughness=0.66)
    polo_mat = make_mat("TylerPoloFabric", (0.035, 0.28, 0.185), roughness=0.78)
    collar_mat = make_mat("TylerCollarFabric", (0.95, 0.96, 0.97), roughness=0.74)
    button_mat = make_mat("PearlButton", (0.96, 0.96, 0.94), roughness=0.18, coat=0.7)
    shorts_mat = make_mat("TylerChinoFabric", (0.76, 0.68, 0.54), roughness=0.82)
    belt_mat = make_mat("TylerBeltLeather", (0.26, 0.13, 0.055), roughness=0.38, coat=0.2)
    buckle_mat = make_mat("TylerBuckle", (0.86, 0.88, 0.92), roughness=0.16, metallic=0.95)
    sock_mat = make_mat("GolfSockFabric", (0.96, 0.96, 0.97), roughness=0.86)
    shoe_mat = make_mat("GolfShoeWhite", (0.96, 0.96, 0.98), roughness=0.28, coat=0.35)
    shoe_saddle = make_mat("GolfShoeNavy", (0.05, 0.13, 0.29), roughness=0.35, coat=0.2)
    sole_mat = make_mat("GolfShoeSole", (0.16, 0.18, 0.22), roughness=0.6)
    glove_mat = make_mat("GolfGloveLeather", (0.96, 0.97, 0.98), roughness=0.48)
    cap_mat = make_mat("TylerCapFabric", (0.95, 0.96, 0.97), roughness=0.78)
    cap_brim = make_mat("TylerCapBrimFabric", (0.035, 0.28, 0.185), roughness=0.78)

    # Tailored Masters Emerald Golf Polo Torso
    torso_prof = [(0.148, 0.98), (0.156, 1.09), (0.172, 1.24), (0.192, 1.38), (0.203, 1.50), (0.162, 1.58), (0.078, 1.62)]
    make_lathe("TylerTorso", torso_prof, 36, polo_mat, (0, 0, 0), (0, 0, 0), root, scale_xy=(1.12, 0.70))
    # Crisp folded polo collar + placket + 3 pearl buttons + gold crest!
    make_lathe("PoloCollar", [(0.088, 1.582), (0.098, 1.615), (0.086, 1.638), (0.072, 1.632)], 28, collar_mat, (0, 0, 0), (0, 0, 0), root)
    make_box("PoloPlacket", (0.036, 0.014, 0.15), collar_mat, (0, -0.133, 1.495), (math.radians(-10), 0, 0), root, bevel=0.004)
    for bi in range(3):
        make_cyl(f"PoloButton_{bi}", 0.006, 0.006, 0.005, 12, button_mat, (0, -0.141 - bi * 0.003, 1.545 - bi * 0.042), (math.radians(82), 0, 0), root)
    crest_mat = make_mat("ClubCrestGold", (0.92, 0.74, 0.20), roughness=0.28, metallic=0.72)
    make_ellipsoid("PoloCrest", (0.022, 0.008, 0.026), 16, 12, crest_mat, (0.075, -0.132, 1.42), (0, 0, 0), root)

    make_lathe("TylerNeck", [(0.066, 1.58), (0.058, 1.66), (0.061, 1.72)], 24, skin_mat, (0, 0, 0), (0, 0, 0), root)

    # Tailored Khaki Waistband + Leather Belt + Belt Loops + Brushed Buckle
    make_lathe("ChinoWaist", [(0.155, 0.88), (0.160, 0.96), (0.154, 1.02)], 32, shorts_mat, (0, 0, 0), (0, 0, 0), root, scale_xy=(1.1, 0.74))
    make_lathe("LeatherBelt", [(0.164, 0.965), (0.166, 1.006)], 32, belt_mat, (0, 0, 0), (0, 0, 0), root, scale_xy=(1.11, 0.75))
    make_box("BeltBuckle", (0.052, 0.018, 0.044), buckle_mat, (0, -0.125, 0.985), (0, 0, 0), root, bevel=0.004)
    for ang_deg in (-65, -25, 25, 65, 150, 210):
        a = math.radians(ang_deg)
        make_box(f"BeltLoop_{ang_deg}", (0.014, 0.016, 0.048), shorts_mat, (math.sin(a) * 0.175, -math.cos(a) * 0.122, 0.985), (0, 0, a), root, bevel=0.002)

    head_grp = create_empty("HeadGroup", (0, 0, 1.71), root)
    build_sculpted_head(
        head_grp,
        skin_mat,
        hair_mat,
        beard_mat=None,
        eye_color=(0.12, 0.36, 0.58),
        golf_cap=True,
        cap_mat=cap_mat,
        cap_brim_mat=cap_brim,
    )

    for side, name in [(-1, "LeftArmPivot"), (1, "RightArmPivot")]:
        arm = create_empty(name, (side * 0.24, 0, 1.50), root)
        make_ellipsoid(f"{name}_Deltoid", (0.078, 0.078, 0.084), 22, 14, polo_mat, (0, 0, -0.02), (0, 0, 0), arm)
        make_lathe(f"{name}_Sleeve", [(0.070, -0.22), (0.074, -0.10), (0.070, 0.0)], 24, polo_mat, (side * 0.012, 0, 0), (0, side * math.radians(-5), 0), arm)
        make_lathe(f"{name}_Cuff", [(0.071, -0.228), (0.073, -0.212)], 24, collar_mat, (side * 0.013, 0, 0), (0, side * math.radians(-5), 0), arm)
        make_lathe(
            f"{name}_Arm",
            [(0.035, -0.58), (0.044, -0.45), (0.053, -0.34), (0.048, -0.28), (0.058, -0.18), (0.056, -0.08)],
            24,
            skin_mat,
            (side * 0.016, 0, 0),
            (0, side * math.radians(-4), 0),
            arm,
        )
        hand_mat = glove_mat if side == -1 else skin_mat
        build_sculpted_hand(arm, hand_mat, side, z_wrist=-0.58, x_off=side * 0.022)
        if side == -1:
            # Dark Velcro wrist strap tab on golf glove!
            make_box("GloveTab", (0.014, 0.032, 0.022), shoe_saddle, (side * 0.036, 0.0, -0.585), (0, 0, 0), arm, bevel=0.003)
        if side == 1:
            shaft_mat = make_mat("TylerShaft", (0.14, 0.16, 0.2), roughness=0.2, metallic=0.88)
            grip_mat = make_mat("TylerGrip", (0.06, 0.07, 0.09), roughness=0.82)
            head_mat = make_mat("TylerDriverHead", (0.09, 0.11, 0.15), roughness=0.12, metallic=0.88, coat=1.0)
            face_mat = make_mat("TylerDriverFace", (0.84, 0.87, 0.90), roughness=0.20, metallic=0.96)
            club_grp = create_empty("TylerClub", (0.045, -0.04, -0.63), arm)
            club_grp.rotation_euler = (math.radians(16), math.radians(8), 0)
            make_cyl("TC_Grip", 0.016, 0.014, 0.26, 18, grip_mat, (0, 0, 0.08), (0, 0, 0), club_grp)
            make_cyl("TC_Shaft", 0.007, 0.011, 0.84, 18, shaft_mat, (0, 0, -0.45), (0, 0, 0), club_grp)
            make_ellipsoid("TC_Head", (0.056, 0.074, 0.037), 22, 16, head_mat, (-0.042, -0.018, -0.88), (0, math.radians(-12), 0), club_grp)
            make_box("TC_Face", (0.088, 0.012, 0.054), face_mat, (-0.045, -0.075, -0.88), (math.radians(-10), 0, 0), club_grp, bevel=0.003)

    for side, leg_name in [(-1, "LeftLegPivot"), (1, "RightLegPivot")]:
        leg = create_empty(leg_name, (side * 0.108, 0, 0.92), root)
        make_lathe(f"{leg_name}_Chino", [(0.086, -0.36), (0.092, -0.18), (0.098, 0.02)], 26, shorts_mat, (0, 0, 0), (0, 0, 0), leg, scale_xy=(1.02, 1.05))
        make_lathe(
            f"{leg_name}_Lower",
            [(0.037, -0.82), (0.044, -0.72), (0.057, -0.56), (0.059, -0.46), (0.062, -0.34)],
            24,
            skin_mat,
            (0, 0, 0),
            (0, 0, 0),
            leg,
        )
        make_lathe(f"{leg_name}_Sock", [(0.044, -0.86), (0.043, -0.75)], 22, sock_mat, (0, 0, 0), (0, 0, 0), leg)
        build_realistic_shoe(leg, shoe_mat, shoe_saddle, sole_mat, z_foot=-0.92, golf_spikes=True)

    export_glb("tyler_durkee.glb")


# ==============================================================================
# 3. FAL (ULTRA HIGH-POLY FIANCEE NPC) & TOWNSPERSON NPC
# ==============================================================================
def build_npc_fal():
    reset_scene()
    root = create_empty("BodyRoot", (0, 0, 0))

    skin_mat = make_mat("FalSkin", (0.90, 0.71, 0.58), roughness=0.54, subsurface=0.22)
    hair_mat = make_mat("FalHair", (0.82, 0.59, 0.24), roughness=0.52)
    sweater_mat = make_mat("FalSweaterFabric", (0.045, 0.50, 0.46), roughness=0.88)
    jeans_mat = make_mat("FalJeansFabric", (0.11, 0.20, 0.42), roughness=0.84)
    belt_mat = make_mat("FalBelt", (0.22, 0.12, 0.06), roughness=0.4)
    gold_mat = make_mat("FalGold", (0.94, 0.76, 0.24), roughness=0.16, metallic=0.95)
    boot_mat = make_mat("FalBootsLeather", (0.24, 0.14, 0.08), roughness=0.38, coat=0.25)
    sole_mat = make_mat("FalBootSole", (0.10, 0.08, 0.07), roughness=0.7)

    torso_prof = [(0.126, 0.87), (0.132, 0.98), (0.120, 1.10), (0.150, 1.24), (0.156, 1.38), (0.124, 1.46), (0.070, 1.50)]
    make_lathe("FalTorso", torso_prof, 34, sweater_mat, (0, 0, 0), (0, 0, 0), root, scale_xy=(1.1, 0.72))
    # Ribbed turtleneck collar + delicate gold pendant necklace!
    make_lathe("SweaterCollar", [(0.072, 1.48), (0.076, 1.525), (0.068, 1.545)], 26, sweater_mat, (0, 0, 0), (0, 0, 0), root)
    make_lathe("GoldChain", [(0.088, 1.475), (0.092, 1.480), (0.088, 1.485)], 28, gold_mat, (0, -0.015, 0), (math.radians(-18), 0, 0), root)
    make_ellipsoid("GoldPendant", (0.012, 0.006, 0.015), 14, 10, gold_mat, (0, -0.105, 1.455), (0, 0, 0), root)
    make_lathe("FalNeck", [(0.054, 1.49), (0.047, 1.58)], 22, skin_mat, (0, 0, 0), (0, 0, 0), root)

    head_grp = create_empty("HeadGroup", (0, 0, 1.56), root)
    build_sculpted_head(head_grp, skin_mat, hair_mat, female=True, eye_color=(0.14, 0.44, 0.36))

    for side, name in [(-1, "LeftArmPivot"), (1, "RightArmPivot")]:
        arm = create_empty(name, (side * 0.195, 0, 1.38), root)
        make_lathe(f"{name}_Sleeve", [(0.042, -0.49), (0.048, -0.26), (0.057, -0.02)], 22, sweater_mat, (side * 0.01, 0, 0), (0, side * math.radians(-5), 0), arm)
        build_sculpted_hand(arm, skin_mat, side, z_wrist=-0.49, x_off=side * 0.016)

    make_lathe("FalHips", [(0.148, 0.78), (0.152, 0.86), (0.136, 0.94)], 30, jeans_mat, (0, 0, 0), (0, 0, 0), root, scale_xy=(1.08, 0.78))
    make_lathe("FalBelt", [(0.140, 0.90), (0.141, 0.93)], 28, belt_mat, (0, 0, 0), (0, 0, 0), root, scale_xy=(1.08, 0.78))
    for side in (-1, 1):
        leg = create_empty(f"Leg_{side}", (side * 0.095, 0, 0.84), root)
        make_lathe(f"LegMesh_{side}", [(0.042, -0.76), (0.056, -0.42), (0.072, -0.12), (0.076, 0.02)], 24, jeans_mat, (0, 0, 0), (0, 0, 0), leg)
        build_realistic_shoe(leg, boot_mat, boot_mat, sole_mat, z_foot=-0.84)

    export_glb("npc_fal.glb")


def build_npc_town():
    reset_scene()
    root = create_empty("BodyRoot", (0, 0, 0))

    skin_mat = make_mat("SkinMat", (0.86, 0.66, 0.52), roughness=0.56, subsurface=0.2)
    hair_mat = make_mat("HairMat", (0.20, 0.14, 0.09), roughness=0.70)
    shirt_mat = make_mat("ShirtMat", (0.22, 0.42, 0.82), roughness=0.82)
    pants_mat = make_mat("PantsMat", (0.16, 0.20, 0.28), roughness=0.84)
    belt_mat = make_mat("BeltMat", (0.18, 0.11, 0.06), roughness=0.45)
    shoe_mat = make_mat("ShoeMat", (0.18, 0.19, 0.22), roughness=0.48)
    sole_mat = make_mat("SoleMat", (0.88, 0.88, 0.90), roughness=0.58)

    torso_prof = [(0.15, 0.94), (0.162, 1.12), (0.182, 1.34), (0.194, 1.48), (0.156, 1.56), (0.078, 1.60)]
    make_lathe("Torso", torso_prof, 32, shirt_mat, (0, 0, 0), (0, 0, 0), root, scale_xy=(1.12, 0.72))
    make_lathe("Collar", [(0.084, 1.585), (0.092, 1.615), (0.078, 1.625)], 24, shirt_mat, (0, 0, 0), (0, 0, 0), root)
    make_lathe("Neck", [(0.062, 1.56), (0.058, 1.68)], 22, skin_mat, (0, 0, 0), (0, 0, 0), root)

    head_grp = create_empty("HeadGroup", (0, 0, 1.67), root)
    build_sculpted_head(head_grp, skin_mat, hair_mat, eye_color=(0.15, 0.24, 0.20))

    for side in (-1, 1):
        arm = create_empty(f"Arm_{side}", (side * 0.235, 0, 1.47), root)
        make_lathe(f"Sleeve_{side}", [(0.066, -0.22), (0.072, -0.02)], 22, shirt_mat, (side * 0.01, 0, 0), (0, side * math.radians(-5), 0), arm)
        make_lathe(f"Forearm_{side}", [(0.036, -0.58), (0.052, -0.28), (0.056, -0.14)], 22, skin_mat, (side * 0.015, 0, 0), (0, side * math.radians(-4), 0), arm)
        build_sculpted_hand(arm, skin_mat, side, z_wrist=-0.58, x_off=side * 0.022)

    make_lathe("Hips", [(0.158, 0.86), (0.162, 0.96)], 28, pants_mat, (0, 0, 0), (0, 0, 0), root, scale_xy=(1.1, 0.74))
    make_lathe("Belt", [(0.165, 0.935), (0.166, 0.975)], 28, belt_mat, (0, 0, 0), (0, 0, 0), root, scale_xy=(1.1, 0.74))
    for side in (-1, 1):
        leg = create_empty(f"Leg_{side}", (side * 0.105, 0, 0.88), root)
        make_lathe(f"Trouser_{side}", [(0.056, -0.78), (0.072, -0.40), (0.088, 0.02)], 24, pants_mat, (0, 0, 0), (0, 0, 0), leg)
        build_realistic_shoe(leg, shoe_mat, shoe_mat, sole_mat, z_foot=-0.88)

    export_glb("npc_town.glb")


# ==============================================================================
# 4. NEW HIGH-POLY REALISTIC ROVER DOG (RETAINABLE COAT/EAR MATERIALS!)
# Facing -Y in Blender (+Z forward in Three.js)
# ==============================================================================
def build_dog():
    reset_scene()
    root = create_empty("DogRoot", (0, 0, 0))

    coat_mat = make_mat("DogCoatMat", (0.82, 0.52, 0.18), roughness=0.84)
    ear_mat = make_mat("DogEarMat", (0.52, 0.28, 0.10), roughness=0.84)
    nose_mat = make_mat("DogNoseMat", (0.05, 0.05, 0.06), roughness=0.18, coat=0.9)
    eye_mat = make_mat("DogEyeMat", (0.04, 0.03, 0.02), roughness=0.05, coat=1.0)
    collar_mat = make_mat("DogCollarMat", (0.82, 0.12, 0.14), roughness=0.55)
    tag_mat = make_mat("DogTagGold", (0.95, 0.78, 0.22), roughness=0.2, metallic=0.9)
    tongue_mat = make_mat("DogTongueMat", (0.88, 0.36, 0.44), roughness=0.32, coat=0.5)

    # Sculpted organic dog chest/ribcage & tapered waist/hips
    make_ellipsoid("DogChest", (0.19, 0.26, 0.185), 26, 18, coat_mat, (0, -0.14, 0.43), (math.radians(-6), 0, 0), root)
    make_ellipsoid("DogAbdomen", (0.155, 0.24, 0.155), 24, 16, coat_mat, (0, 0.14, 0.42), (math.radians(8), 0, 0), root)
    # Neck + red collar + gold ID tag
    make_cyl("DogNeck", 0.12, 0.14, 0.22, 20, coat_mat, (0, -0.30, 0.54), (math.radians(34), 0, 0), root)
    make_cyl("DogCollar", 0.132, 0.138, 0.045, 22, collar_mat, (0, -0.29, 0.53), (math.radians(34), 0, 0), root)
    make_cyl("DogTag", 0.028, 0.028, 0.008, 14, tag_mat, (0, -0.37, 0.44), (math.radians(78), 0, 0), root)

    # Sculpted Dog Head, Snout, Wet Black Nose, Eyes, Happy Tongue & Floppy Ears!
    head = create_empty("DogHead", (0, -0.38, 0.64), root)
    make_ellipsoid("DogSkull", (0.145, 0.155, 0.135), 26, 18, coat_mat, (0, 0, 0), (0, 0, 0), head)
    make_ellipsoid("DogSnout", (0.088, 0.125, 0.072), 22, 14, coat_mat, (0, -0.155, -0.028), (math.radians(-6), 0, 0), head)
    make_ellipsoid("DogNose", (0.042, 0.032, 0.028), 16, 12, nose_mat, (0, -0.262, -0.010), (0, 0, 0), head)
    make_ellipsoid("DogTongue", (0.028, 0.038, 0.010), 14, 10, tongue_mat, (0, -0.205, -0.085), (math.radians(38), 0, 0), head)
    for side in (-1, 1):
        make_ellipsoid(f"DogEye_{side}", (0.024, 0.024, 0.024), 16, 12, eye_mat, (side * 0.072, -0.118, 0.036), (0, 0, 0), head)
        # Floppy sculpted ear!
        make_ellipsoid(
            f"DogEar_{side}",
            (0.038, 0.075, 0.115),
            18,
            12,
            ear_mat,
            (side * 0.142, 0.015, -0.015),
            (math.radians(12), side * math.radians(-18), side * math.radians(10)),
            head,
        )

    # 4 Articulated Legs & Rounded Paws
    leg_coords = [
        (-0.12, -0.24, "FL"),
        (0.12,  -0.24, "FR"),
        (-0.12,  0.24, "RL"),
        (0.12,   0.24, "RR"),
    ]
    for lx, ly, tag in leg_coords:
        make_lathe(f"DogLeg_{tag}", [(0.042, 0.04), (0.048, 0.20), (0.068, 0.38)], 18, coat_mat, (lx, ly, 0), (0, 0, 0), root)
        make_ellipsoid(f"DogPaw_{tag}", (0.052, 0.072, 0.034), 16, 10, coat_mat, (lx, ly - 0.025, 0.034), (0, 0, 0), root)

    # Wagging Tail Pivot (named DogTail so missions.js can wag it smoothly!)
    tail = create_empty("DogTail", (0, 0.34, 0.50), root)
    make_lathe("DogTailMesh", [(0.042, 0.0), (0.036, 0.16), (0.022, 0.32), (0.010, 0.38)], 16, ear_mat, (0, 0, 0), (math.radians(-48), 0, 0), tail)

    export_glb("dog.glb")


if __name__ == "__main__":
    print(f"Upgrading character & dog high-poly Blender 5.2 assets into: {OUTPUT_DIR}")
    build_james()
    build_tyler_durkee()
    build_npc_fal()
    build_npc_town()
    build_dog()
    print("ALL ENHANCED CHARACTER MODELS EXPORTED SUCCESSFULLY!")
