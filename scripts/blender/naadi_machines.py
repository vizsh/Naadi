"""NAADI's machines, modelled in Blender with baked ambient occlusion.

Run headless:  blender -b --python scripts/blender/naadi_machines.py -- scripts/models-src
then node scripts/compress-models.mjs to write the compressed files the app loads (public/models).

Each machine's static body (what does not move or get inspected) is rebuilt here to the same
dimensions as the procedural models in src/lib/twin/engine.ts, with bevelled edges so they catch
the light. Each machine is joined into one mesh, given a second UV set packed for baking, and its
ambient occlusion is baked by Cycles (with a floor plane, so the base darkens where it meets the
ground) into a texture wired to glTF's occlusion slot. Exported as one .glb per machine:
loom, motor, chakki, pump. Material names match the engine's colour names; the engine keeps its
own materials and takes the baked occlusion map from these files.

Coordinates: the engine is Y-up (three.js); Blender is Z-up. A three.js point (x, y, z) is placed
at Blender (x, -z, y); the glTF exporter turns it back.
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else 'scripts/models-src'
os.makedirs(OUT, exist_ok=True)

COL = {
    'frame': 0x59626A, 'body': 0x7B858D, 'steel': 0xB8BEC3, 'motor': 0x46525C, 'cloth': 0xECE9DF,
    'yarn': 0xD8D3C6, 'belt': 0x2A2C2E, 'chakki': 0x68717A, 'stone': 0xA39E94, 'grain': 0xBFAE86,
    'sack': 0xEEEDE6, 'enamel': 0x55635B, 'pipe': 0x9AA1A6, 'plinth': 0xD4D5CE,
}


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def P(x, y, z):
    """A three.js point, in Blender space."""
    return Vector((x, -z, y))


# ------------------------------------------------------------------ scene, materials
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = 96
    sc.render.bake.margin = 6


AO_IMG = None


def occlusion_group():
    ng = bpy.data.node_groups.get('glTF Material Output')
    if ng:
        return ng
    ng = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')
    ng.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
    ng.nodes.new('NodeGroupInput')
    return ng


def material(name):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get('Principled BSDF')
    h = COL[name]
    rgb = [srgb_to_linear(((h >> s) & 255) / 255) for s in (16, 8, 0)]
    bsdf.inputs['Base Color'].default_value = (*rgb, 1)
    bsdf.inputs['Roughness'].default_value = 0.4 if name == 'steel' else 0.8
    bsdf.inputs['Metallic'].default_value = 0.6 if name == 'steel' else 0.05
    return m


def wire_occlusion(mat, img):
    """Bake target and glTF occlusion: an image node on the AO UV set, active, feeding the group."""
    nt = mat.node_tree
    uv = nt.nodes.new('ShaderNodeUVMap')
    uv.uv_map = 'AO'
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = img
    tex.image.colorspace_settings.name = 'Non-Color'
    nt.links.new(uv.outputs['UV'], tex.inputs['Vector'])
    sep = nt.nodes.new('ShaderNodeSeparateColor')
    nt.links.new(tex.outputs['Color'], sep.inputs['Color'])
    grp = nt.nodes.new('ShaderNodeGroup')
    grp.node_tree = occlusion_group()
    nt.links.new(sep.outputs[0], grp.inputs['Occlusion'])
    nt.nodes.active = tex
    for n in nt.nodes:
        n.select = n == tex


# ------------------------------------------------------------------ primitives, in three.js terms
def finish(obj, mat, bevel=0.006):
    obj.data.materials.append(material(mat))
    if bevel:
        b = obj.modifiers.new('bevel', 'BEVEL')
        b.width = bevel
        b.segments = 2
        b.limit_method = 'ANGLE'
        b.angle_limit = math.radians(40)
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


def box(w, h, d, x, y, z, mat, rotx=0.0, bevel=0.006):
    bpy.ops.mesh.primitive_cube_add(size=1, location=P(x, y, z))
    o = bpy.context.object
    o.scale = (w, d, h)
    o.rotation_euler = (rotx, 0, 0)
    return finish(o, mat, min(bevel, w / 3, h / 3, d / 3))


def cylx(r, length, x, y, z, mat, seg=32, bevel=0.005):
    bpy.ops.mesh.primitive_cylinder_add(vertices=seg, radius=r, depth=length, location=P(x, y, z), rotation=(0, math.pi / 2, 0))
    return finish(bpy.context.object, mat, min(bevel, length / 3, r / 3))


def cone_y(r_top, r_bottom, h, x, y, z, mat, seg=24, rot_y=0.0, bevel=0.004):
    bpy.ops.mesh.primitive_cone_add(vertices=seg, radius1=r_bottom, radius2=r_top, depth=h, location=P(x, y, z), rotation=(0, 0, -rot_y))
    return finish(bpy.context.object, mat, bevel)


def torus(R, r, x, y, z, mat, axis='z'):
    rot = {'z': (math.pi / 2, 0, 0), 'x': (0, math.pi / 2, 0), 'y': (0, 0, 0)}[axis]
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=40, minor_segments=10, location=P(x, y, z), rotation=rot)
    return finish(bpy.context.object, mat, 0)


def tube(points, r, mat):
    cu = bpy.data.curves.new('tube', 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = r
    cu.bevel_resolution = 4
    cu.use_fill_caps = True
    sp = cu.splines.new('BEZIER')
    sp.bezier_points.add(len(points) - 1)
    for bp, p in zip(sp.bezier_points, points):
        bp.co = P(*p)
        bp.handle_left_type = bp.handle_right_type = 'AUTO'
    o = bpy.data.objects.new('tube', cu)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.object
    return finish(o, mat, 0)


def belt(group_x, p1, r1, p2, r2, width, mat='belt'):
    """The two straight runs of an open belt between pulleys, as the engine's beltBetween draws them."""
    dz, dy = p2[0] - p1[0], p2[1] - p1[1]
    d = math.hypot(dz, dy)
    phi, a = math.atan2(dy, dz), math.acos((r1 - r2) / d)
    for s in (1, -1):
        th = phi + s * a
        t1 = (p1[0] + r1 * math.cos(th), p1[1] + r1 * math.sin(th))
        t2 = (p2[0] + r2 * math.cos(th), p2[1] + r2 * math.sin(th))
        length = math.hypot(t2[0] - t1[0], t2[1] - t1[1])
        box(width, 0.012, length, group_x, (t1[1] + t2[1]) / 2, (t1[0] + t2[0]) / 2, mat, math.atan2(-(t2[1] - t1[1]), t2[0] - t1[0]), 0.002)


def loom_side(x):
    """The cast side frame: the engine's extruded profile with its oval window, 80 mm thick."""
    pts = [(-0.8, 0), (0.8, 0), (0.8, 0.1), (0.62, 0.1), (0.68, 0.96), (0.5, 1.02), (-0.52, 1.2), (-0.7, 1.16), (-0.64, 0.1), (-0.8, 0.1)]
    cu = bpy.data.curves.new('side', 'CURVE')
    cu.dimensions = '2D'
    cu.fill_mode = 'BOTH'
    cu.extrude = 0.04
    cu.bevel_depth = 0.006
    cu.bevel_resolution = 2
    outer = cu.splines.new('POLY')
    outer.points.add(len(pts) - 1)
    for p, (px, py) in zip(outer.points, pts):
        p.co = (px, py, 0, 1)
    outer.use_cyclic_u = True
    hole = cu.splines.new('POLY')
    n = 48
    hole.points.add(n - 1)
    for i, p in enumerate(hole.points):
        a = 2 * math.pi * i / n
        p.co = (0.34 * math.cos(a), 0.52 + 0.25 * math.sin(a), 0, 1)
    hole.use_cyclic_u = True
    o = bpy.data.objects.new('side', cu)
    bpy.context.collection.objects.link(o)
    # profile x -> three z (Blender -y), profile y -> three y (Blender z), thickness along x
    o.matrix_world = Matrix(((0, 0, -1, x), (-1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.object
    o.data.materials.append(material('frame'))
    for p in o.data.polygons:
        p.use_smooth = True
    return o


# ------------------------------------------------------------------ the machines
def build_loom():
    for sx in (-1.45, 1.45):
        loom_side(sx)
    box(2.84, 0.07, 0.12, 0, 0.99, 0.6, 'body')
    cylx(0.045, 2.84, 0, 1.18, -0.6, 'steel', 18)
    cylx(0.21, 2.6, 0, 0.52, -0.5, 'yarn', 40)
    for sx in (-1.32, 1.32):
        cylx(0.3, 0.03, sx, 0.52, -0.5, 'steel', 40)
    cylx(0.12, 2.6, 0, 0.44, 0.48, 'cloth', 32)
    box(2.6, 0.008, 0.27, 0, 0.985, 0.465, 'cloth', 0, 0.002)
    cylx(0.065, 0.05, 1.62, 0.2, -0.38, 'steel', 24)
    belt(1.62, (-0.38, 0.2), 0.065, (0.12, 0.58), 0.26, 0.02)


def build_motor(length=0.34, r=0.15):
    ay = r + 0.05
    box(length * 0.9, 0.04, r * 2.2, 0, 0.02, 0, 'frame')
    cylx(r, length, 0, ay, 0, 'motor', 40)
    for x in (-length * 0.3, 0, length * 0.3):
        cylx(r + 0.008, 0.012, x, ay, 0, 'motor', 40, 0.002)
    for i in range(14):
        a = i / 14 * math.pi * 2
        if abs(math.sin(a)) > 0.92 and math.cos(a) > 0:
            continue
        # a fin at radius r + 8 mm, turned about the shaft by a (three.js rotateX)
        f = box(length * 0.78, 0.02, 0.006, 0, 0, 0, 'motor', 0, 0.002)
        f.location = P(0, ay + (r + 0.008) * math.cos(a), (r + 0.008) * math.sin(a))
        f.rotation_euler = (a, 0, 0)


def build_chakki():
    box(1.3, 0.55, 0.8, 0, 0.275, 0, 'chakki', 0, 0.01)
    box(1.36, 0.04, 0.86, 0, 0.57, 0, 'frame')
    cylx(0.42, 0.38, 0, 0.98, 0, 'chakki', 48)
    cylx(0.37, 0.02, -0.2, 0.98, 0, 'stone', 48)
    cone_y(0.06, 0.06, 0.16, 0, 1.44, 0, 'frame', 16)
    cone_y(0.4, 0.08, 0.5, 0, 1.76, 0, 'body', 4, math.pi / 4)
    cone_y(0.33, 0.08, 0.36, 0, 1.7, 0, 'grain', 4, math.pi / 4)
    box(0.12, 0.07, 0.42, 0, 0.7, 0.52, 'frame', 0.55)
    cone_y(0.2, 0.22, 0.52, 0, 0.26, 0.86, 'sack', 24)
    cylx(0.08, 0.08, 0.72, 0.22, -0.95, 'steel', 24)
    belt(0.72, (-0.95, 0.22), 0.08, (0, 0.98), 0.3, 0.07)


def build_pump():
    ay = 0.16 + 0.2
    box(1.2, 0.16, 0.56, 0, 0.08, 0, 'plinth', 0, 0.012)
    box(1.06, 0.03, 0.42, 0, 0.175, 0, 'enamel')
    cylx(0.075, 0.08, 0.02, ay, 0, 'steel', 24)
    cylx(0.21, 0.16, 0.2, ay, 0, 'enamel', 40)
    torus(0.2, 0.035, 0.2, ay, 0, 'enamel', 'x')
    tube([(0.28, ay, 0), (0.5, ay, 0), (0.6, ay - 0.08, 0), (0.62, 0.12, 0), (0.62, -0.3, 0)], 0.06, 'pipe')
    tube([(0.2, ay + 0.2, 0), (0.2, 1.3, 0), (0.2, 1.62, -0.12), (0.2, 1.68, -0.5), (0.2, 1.68, -2.4)], 0.05, 'pipe')
    box(0.13, 0.13, 0.13, 0.2, 0.9, 0, 'enamel')
    st = cone_y(0.012, 0.012, 0.16, 0.2, 0.9, 0.14, 'steel', 8)
    st.rotation_euler = (math.pi / 2, 0, 0)
    torus(0.07, 0.01, 0.2, 0.9, 0.22, 'frame', 'z')


# ------------------------------------------------------------------ bake and export
def bake_and_export(name, build, size=1024):
    reset()
    build()
    parts = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    for o in parts:
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        for m in list(o.modifiers):
            bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    bpy.ops.object.join()
    obj = bpy.context.object
    obj.name = name
    # the base UV set every glTF expects, then the packed set the bake writes into
    if not obj.data.uv_layers:
        obj.data.uv_layers.new(name='UVMap')
    ao = obj.data.uv_layers.new(name='AO')
    obj.data.uv_layers.active = ao
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.01)
    bpy.ops.object.mode_set(mode='OBJECT')
    # a floor to be occluded by: the base darkens where it meets the ground
    bpy.ops.mesh.primitive_plane_add(size=12, location=(0, 0, 0))
    floor = bpy.context.object
    img = bpy.data.images.new(f'{name}_ao', size, size, alpha=False)
    for slot in obj.material_slots:
        wire_occlusion(slot.material, img)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.context.scene.render.bake.target = 'IMAGE_TEXTURES'
    bpy.ops.object.bake(type='AO')
    img.file_format = 'JPEG'
    bpy.data.objects.remove(floor)
    path = os.path.join(OUT, f'{name}.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_image_format='JPEG', export_yup=True, export_apply=True)
    print(f'NAADI exported {path}: {len(obj.data.vertices)} vertices, {os.path.getsize(path) // 1024} KB')


for name, build in (('loom', build_loom), ('motor', build_motor), ('chakki', build_chakki), ('pump', build_pump)):
    bake_and_export(name, build)
