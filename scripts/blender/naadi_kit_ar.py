"""NAADI: the motor at real size for Android's AR viewer, with where the kit goes marked on it.

Run headless:  blender -b --python scripts/blender/naadi_kit_ar.py -- public/models/ar

Reads the Blender motor (scripts/models-src/motor.glb: the frame only, 0.34 m long, radius 0.15,
shaft axis 0.2 m up) and adds what the engine draws procedurally: the drive-end bell, the fan cowl
and the shaft stub. Then the markers:
  motor-kit.glb    the clip-on kit on top of the drive-end bell, an ink ring round it, an arrow
                   pointing into the housing (the sensor faces the bearing), and a vermilion cross
                   on the fan cowl: not here, the fan hides the bearing.
  motor-phone.glb  the same, with a phone lying flat on the bell instead of the kit.
Exported uncompressed (no Meshopt, no Draco): Scene Viewer may not decode them, and the app loads
these files only on /kit, never on the shed.
"""
import math
import os
import sys

import bpy

OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else 'public/models/ar'
SRC = 'scripts/models-src/motor.glb'
LEN, R, AY = 0.34, 0.15, 0.2  # the engine's motor(): length, radius, axis height


def lin(c):
    return [((v / 255) ** 2.2) for v in c]


def material(name, hexrgb, rough=0.7, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    rgb = [(hexrgb >> 16) & 255, (hexrgb >> 8) & 255, hexrgb & 255]
    b.inputs['Base Color'].default_value = (*lin(rgb), 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    return m


def cyl_x(r, length, x, mat, verts=40):
    """A cylinder along the shaft (Blender x), centred at x on the axis."""
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=length, location=(x, 0, AY), rotation=(0, math.pi / 2, 0))
    o = bpy.context.active_object
    bpy.ops.object.shade_smooth()
    o.data.materials.append(mat)
    return o


def box(sx, sy, sz, at, mat, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at, rotation=rot)
    o = bpy.context.active_object
    o.scale = (sx, sy, sz)
    o.data.materials.append(mat)
    return o


def build(variant):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=SRC)
    MOTOR = material('motor', 0x46525C, 0.6, 0.2)
    COWL = material('cowl', 0x5A6670, 0.55, 0.2)
    STEEL = material('steel', 0xB8BEC3, 0.35, 0.7)
    KIT = material('kit', 0xF2F3EF, 0.4)
    INK = material('ink', 0x17191C, 0.5)
    ACT = material('act', 0xC8372A, 0.5)
    PHONE = material('phone', 0x2A3034, 0.3, 0.2)
    bell_x = -LEN / 2 - 0.02
    cyl_x(R * 0.86, 0.04, bell_x, MOTOR)                 # the drive-end bell: the bearing housing
    cyl_x(R * 0.96, 0.1, LEN / 2 + 0.05, COWL)           # the fan cowl
    cyl_x(0.02, 0.12, -LEN / 2 - 0.09, STEEL, 16)        # the shaft stub
    top = AY + R * 0.86                                  # the top of the bell
    if variant == 'kit':
        box(0.07, 0.055, 0.04, (bell_x, 0, top + 0.02), KIT)
        ring_r, ring_z = 0.07, top + 0.045
    else:
        # a phone lying flat on the bell, held with a rubber band, its microphone towards the bearing
        box(0.075, 0.155, 0.009, (bell_x, 0, top + 0.006), PHONE)
        box(0.078, 0.008, 0.012, (bell_x, 0.03, top + 0.007), INK)
        ring_r, ring_z = 0.11, top + 0.02
    # the target: an ink ring round the place, and an arrow pointing into the housing
    bpy.ops.mesh.primitive_torus_add(major_radius=ring_r, minor_radius=0.004, location=(bell_x, 0, ring_z))
    bpy.context.active_object.data.materials.append(INK)
    bpy.ops.mesh.primitive_cone_add(vertices=24, radius1=0.022, radius2=0, depth=0.045, location=(bell_x, 0, ring_z + 0.09), rotation=(math.pi, 0, 0))
    bpy.context.active_object.data.materials.append(INK)
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.006, depth=0.08, location=(bell_x, 0, ring_z + 0.15))
    bpy.context.active_object.data.materials.append(INK)
    # not here: a vermilion cross on the fan cowl's end
    end = LEN / 2 + 0.1 + 0.005
    for a in (math.pi / 4, -math.pi / 4):
        box(0.008, 0.16, 0.025, (end, 0, AY), ACT, rot=(a, 0, 0))
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, f'motor-{variant}.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_apply=True)
    print(f'NAADI exported {path}: {os.path.getsize(path) // 1024} KB')


for v in ('kit', 'phone'):
    build(v)
