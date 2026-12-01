"""The people on NAADI's shed floor, modelled in Blender: a weaver at the loom and a mechanic.

Each body is built from skin-modifier skeletons (so limbs, joints and torso flow into one another),
smoothed with subdivision, dressed in separate garment meshes (kurta or work shirt, trousers,
sandals) over a skin layer, with a modelled head: skull, jaw, nose, ears and hair. Real proportions
(about 1.68 m), two poses. Run headless:

    blender -b --python scripts/blender/naadi_people.py -- scripts/models-src   (then node scripts/compress-models.mjs)

Writes worker_weaver.glb and worker_mechanic.glb. Blender is Z-up; glTF export turns it Y-up.
The figures face Blender -Y, which is three.js +Z.
"""
import math
import os
import sys

import bpy
from mathutils import Vector

OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else 'scripts/models-src'


def lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def material(name, rgb, rough=0.8, sheen=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*[lin(c) for c in rgb], 1)
    b.inputs['Roughness'].default_value = rough
    if sheen and 'Sheen Weight' in b.inputs:
        b.inputs['Sheen Weight'].default_value = sheen
    return m


def skin_body(name, verts, edges, radii, mat, levels=2):
    """A skin-modifier mesh: `verts` joined by `edges`, each vertex with an (x, y) radius."""
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, edges, [])
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    sk = ob.modifiers.new('skin', 'SKIN')
    sk.use_smooth_shade = True
    sk.branch_smoothing = 0.6
    for i, r in enumerate(radii):
        ob.data.skin_vertices[0].data[i].radius = r if isinstance(r, tuple) else (r, r)
    # one root per connected piece
    seen, roots = set(), []
    adj = {i: set() for i in range(len(verts))}
    for a, b in edges:
        adj[a].add(b)
        adj[b].add(a)
    for i in range(len(verts)):
        if i in seen:
            continue
        roots.append(i)
        stack = [i]
        while stack:
            v = stack.pop()
            if v in seen:
                continue
            seen.add(v)
            stack.extend(adj[v] - seen)
    for i in range(len(verts)):
        ob.data.skin_vertices[0].data[i].use_root = i in roots
    sub = ob.modifiers.new('smooth', 'SUBSURF')
    sub.levels = levels
    sub.render_levels = levels
    ob.data.materials.append(mat)
    return ob


def ellipsoid(name, at, scale, mat, seg=32):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=1, location=at)
    ob = bpy.context.active_object
    ob.name = name
    ob.scale = scale
    bpy.ops.object.shade_smooth()
    ob.data.materials.append(mat)
    return ob


def tube(name, rings, mat, seg=40):
    """A garment as a stack of elliptical rings, open at the bottom: (z, rx, ry, y) per ring, top last.
    Smoother and straighter than a skin modifier for cloth that hangs from the shoulders."""
    import bmesh
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    loops = []
    for (z, rx, ry, y) in rings:
        loops.append([bm.verts.new((rx * math.cos(2 * math.pi * k / seg), y + ry * math.sin(2 * math.pi * k / seg), z)) for k in range(seg)])
    for a, b in zip(loops, loops[1:]):
        for k in range(seg):
            bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    bm.faces.new(list(reversed(loops[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    sol = ob.modifiers.new('cloth', 'SOLIDIFY')
    sol.thickness = 0.008
    sub = ob.modifiers.new('smooth', 'SUBSURF')
    sub.levels = 1
    sub.render_levels = 1
    bpy.ops.object.shade_smooth()
    ob.select_set(False)
    me.materials.append(mat)
    return ob


def lerp(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def mirror(p):
    return (-p[0], p[1], p[2])


def person(kind):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    weaver = kind == 'weaver'
    SKIN = material('skin', (0.47, 0.32, 0.22), 0.55, 0.2)
    HAIR = material('hair', (0.06, 0.05, 0.05), 0.5)
    TOP = material('top', (0.80, 0.78, 0.70) if weaver else (0.17, 0.26, 0.38), 0.9, 0.35)
    TRIM = material('trim', (0.62, 0.58, 0.49), 0.85, 0.2)
    BOTTOM = material('bottom', (0.30, 0.29, 0.27) if weaver else (0.33, 0.34, 0.33), 0.85, 0.3)
    SANDAL = material('sandal', (0.22, 0.14, 0.09), 0.7)

    # ---- the pose: shoulder, elbow, wrist, fingertips (left side; the right is mirrored)
    sh = (0.18, 0.0, 1.42)
    if weaver:  # both hands forward on the sley, a slight lean into the loom
        el, wr, tip = (0.23, -0.17, 1.18), (0.2, -0.4, 1.03), (0.18, -0.49, 0.99)
        lean = -0.035
    else:       # standing, arms easy, a mechanic listening to a motor
        el, wr, tip = (0.225, 0.02, 1.13), (0.245, -0.03, 0.87), (0.25, -0.04, 0.78)
        lean = 0.0
    sleeve_end = lerp(el, wr, 0.8) if weaver else lerp(sh, el, 1.0)

    parts = []
    # trousers: waist, hips, knees, ankles
    hipL, kneeL, ankleL = (0.095, 0.0, 0.9), (0.1, -0.015, 0.5), (0.1, 0.0, 0.11)
    waist, wr_ = (0, 0, 1.02), (0.145, 0.1)
    if weaver:  # kept inside the kurta, so nothing pokes through it at the waist or hips
        hipL, waist, wr_ = (0.08, 0.0, 0.86), (0, 0, 0.94), (0.11, 0.075)
    tv = [waist, hipL, kneeL, ankleL, mirror(hipL), mirror(kneeL), mirror(ankleL)]
    hr = 0.07 if weaver else 0.088
    parts.append(skin_body('trousers', tv, [(0, 1), (1, 2), (2, 3), (0, 4), (4, 5), (5, 6)],
                           [wr_, hr, 0.062, 0.05, hr, 0.062, 0.05], BOTTOM))
    # the top: a straight-cut kurta to the knee with full sleeves, or a tucked work shirt
    if weaver:
        # the body of the kurta on its own, so it hangs straight instead of ballooning into the arms
        # hem just below the knee, a slight A-line over the hips, close at the waist and chest,
        # sloping in to the shoulders and the collar
        rings = [(0.58, 0.178, 0.13, 0.0), (0.72, 0.17, 0.124, 0.0), (0.9, 0.162, 0.116, 0.0), (1.02, 0.152, 0.104, lean * 0.4),
                 (1.18, 0.16, 0.108, lean * 0.7), (1.32, 0.168, 0.11, lean), (1.4, 0.16, 0.098, lean), (1.45, 0.1, 0.07, lean), (1.47, 0.06, 0.055, lean)]
        parts.append(tube('kurta', rings, TOP))
        # each sleeve: a shoulder cap, the elbow, ending just above the wrist
        for side in (lambda q: q, mirror):
            v = [side((0.1, lean, 1.43)), side(sh), side(el), side(sleeve_end)]
            parts.append(skin_body('sleeve', v, [(0, 1), (1, 2), (2, 3)], [0.07, 0.058, 0.048, 0.04], TOP))
        # a band collar and a short button placket, in a darker thread
        bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.056, depth=0.034, location=(0, lean * 0.9, 1.47))
        col = bpy.context.active_object
        bpy.ops.object.shade_smooth()
        col.data.materials.append(TRIM)
        parts.append(col)
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, lean - 0.106, 1.36))
        pl = bpy.context.active_object
        pl.scale = (0.022, 0.006, 0.17)
        pl.rotation_euler = (math.radians(-6), 0, 0)
        pl.data.materials.append(TRIM)
        parts.append(pl)
        for bz in (1.42, 1.36, 1.3):
            parts.append(ellipsoid('button', (0, lean - 0.111, bz), (0.006, 0.004, 0.006), HAIR, 12))
    else:
        hem = (0.0, 0.0, 0.96)
        top_v = [hem, (0, 0, 1.0), (0, lean, 1.3), (0, lean, 1.44), sh, sleeve_end, mirror(sh), mirror(sleeve_end)]
        top_r = [(0.15, 0.1), (0.155, 0.105), (0.18, 0.115), (0.16, 0.09), 0.064, 0.05, 0.064, 0.05]
        parts.append(skin_body('top', top_v, [(0, 1), (1, 2), (2, 3), (3, 4), (4, 5), (3, 6), (6, 7)], top_r, TOP))
    # skin: neck, forearms and hands, feet
    fore_start = sleeve_end
    sv = [(0, lean, 1.42), (0, lean * 0.6, 1.58),
          fore_start, wr, tip, mirror(fore_start), mirror(wr), mirror(tip),
          ankleL, (0.1, -0.13, 0.035), mirror(ankleL), (-0.1, -0.13, 0.035)]
    se = [(0, 1), (2, 3), (3, 4), (5, 6), (6, 7), (8, 9), (10, 11)]
    sr = [0.052, 0.048, 0.044, 0.031, (0.036, 0.016), 0.044, 0.031, (0.036, 0.016), 0.042, (0.04, 0.022), 0.042, (0.04, 0.022)]
    if not weaver:  # the upper arm shows below a short sleeve
        sv[2] = lerp(sh, el, 0.55)
        sv[5] = mirror(sv[2])
        sv.insert(3, el)
        sv.insert(7, mirror(el))
        se = [(0, 1), (2, 3), (3, 4), (4, 5), (6, 7), (7, 8), (8, 9), (10, 11), (12, 13)]
        sr = [0.052, 0.048, 0.046, 0.042, 0.031, (0.036, 0.016), 0.046, 0.042, 0.031, (0.036, 0.016), 0.042, (0.04, 0.022), 0.042, (0.04, 0.022)]
    parts.append(skin_body('skin', sv, se, sr, SKIN))
    # sandals
    for sx in (1, -1):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0.1 * sx, -0.05, 0.012))
        s = bpy.context.active_object
        s.scale = (0.085, 0.26, 0.022)
        bpy.ops.object.modifier_add(type='BEVEL')
        s.modifiers['Bevel'].width = 0.008
        s.modifiers['Bevel'].segments = 2
        s.data.materials.append(SANDAL)
        parts.append(s)

    # ---- the head: skull, jaw, nose, ears, hair (a cap of hair, close-cropped at the back)
    hz = 1.68
    hy = lean * 0.4
    parts.append(ellipsoid('skull', (0, hy, hz), (0.088, 0.1, 0.11), SKIN))
    parts.append(ellipsoid('jaw', (0, hy - 0.025, hz - 0.06), (0.066, 0.07, 0.06), SKIN))
    bpy.ops.mesh.primitive_cone_add(vertices=16, radius1=0.016, radius2=0.004, depth=0.04, location=(0, hy - 0.103, hz - 0.012), rotation=(math.radians(-80), 0, 0))
    n = bpy.context.active_object
    bpy.ops.object.shade_smooth()
    n.data.materials.append(SKIN)
    parts.append(n)
    for sx in (1, -1):
        parts.append(ellipsoid('ear', (0.088 * sx, hy + 0.005, hz - 0.005), (0.012, 0.022, 0.03), SKIN, 16))
    hair = ellipsoid('hair', (0, hy + 0.012, hz + 0.022), (0.093, 0.104, 0.098), HAIR)
    # trim the hair cap so the face shows: a boolean against a box over the face
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, hy - 0.13, hz - 0.045))
    cut = bpy.context.active_object
    cut.scale = (0.3, 0.16, 0.13)
    cut.rotation_euler = (math.radians(-14), 0, 0)
    bo = hair.modifiers.new('trim', 'BOOLEAN')
    bo.object = cut
    bo.operation = 'DIFFERENCE'
    bpy.context.view_layer.objects.active = hair
    bpy.ops.object.modifier_apply(modifier='trim')
    bpy.data.objects.remove(cut, do_unlink=True)
    parts.append(hair)
    if not weaver:  # a mechanic's mustache
        parts.append(ellipsoid('mustache', (0, hy - 0.094, hz - 0.04), (0.03, 0.01, 0.008), HAIR, 16))

    # ---- one mesh, materials kept; apply every modifier on the way
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts:
        p.select_set(True)
        bpy.context.view_layer.objects.active = p
        bpy.ops.object.convert(target='MESH')
        p.select_set(False)
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    body = bpy.context.active_object
    body.name = f'worker_{kind}'
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    bpy.ops.object.shade_smooth()
    # a little weight decimation keeps the file small without losing the silhouette
    dec = body.modifiers.new('lighter', 'DECIMATE')
    dec.ratio = 0.55
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, f'worker_{kind}.glb')
    bpy.ops.object.select_all(action='DESELECT')
    body.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=True)
    print(f'NAADI exported {path}: {len(body.data.vertices)} vertices before decimation, {os.path.getsize(path) // 1024} KB')


# the mechanic stood in front of the hero machine from every camera angle; the shed keeps the weaver only
for kind in ('weaver',):
    person(kind)
