"""Run with Blender in background mode to rebuild the station wall texture."""
from pathlib import Path
import random

import bpy

bpy.ops.wm.read_factory_settings(use_empty=True)
rng = random.Random(1)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 12
scene.cycles.use_denoising = True
scene.world = bpy.data.worlds.new("Ambient fill")
scene.world.color = (.48, .48, .48)


def ceramic(name, color):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, link = mat.node_tree.nodes, mat.node_tree.links.new
    shader = nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value = .44
    noise = nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 4
    noise.inputs['Detail'].default_value = 4
    coords = nodes.new('ShaderNodeTexCoord')
    link(coords.outputs['Object'], noise.inputs['Vector'])
    ramp = nodes.new('ShaderNodeValToRGB')
    for element, pos, value in zip(ramp.color_ramp.elements, (.22, .78), (.53, 1.12)):
        element.position = pos
        element.color = (*[c * value for c in color], 1)
    link(noise.outputs['Fac'], ramp.inputs[0])
    link(ramp.outputs[0], shader.inputs['Base Color'])
    bump = nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = .14
    bump.inputs['Distance'].default_value = .012
    link(noise.outputs['Fac'], bump.inputs['Height'])
    link(bump.outputs[0], shader.inputs['Normal'])
    return mat


def slab(x, y, z, width, height, mat, bevel=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z))
    obj = bpy.context.object
    obj.dimensions = (width, height, .08)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    if bevel:
        edge = obj.modifiers.new("Ceramic edge", 'BEVEL')
        edge.width, edge.segments = bevel, 3
        obj.modifiers.new("Face normals", 'WEIGHTED_NORMAL')


cream = ceramic("Ivory enamel", (.49, .47, .37))
jade = ceramic("Bottle green", (.105, .19, .149))
trim = ceramic("Ochre liner", (.52, .335, .105))
base = ceramic("Basalt skirting", (.075, .089, .077))
slab(0, 0, -.07, 5, 5, ceramic("Mortar", (.13, .14, .115)))
for row in range(8):
    for col in range(-1, 5):
        x = -1.5 + col + .5 * (row % 2)
        slab(x, -1.75 + row * .5, rng.uniform(-.004, .004), .979, .478,
             base if row == 0 else jade if row < 4 else cream, .024)
for x in (-2, -1, 0, 1, 2):
    slab(x, 0, .021, .988, .102, trim, .012)

bpy.ops.object.camera_add(location=(0, 0, 6))
camera = bpy.context.object
camera.data.type, camera.data.ortho_scale = 'ORTHO', 4
scene.camera = camera
bpy.ops.object.light_add(type='SUN')
sun = bpy.context.object
sun.rotation_euler = (.8, -.48, .15)
sun.data.energy, sun.data.angle = 2.8, .18
scene.render.resolution_x = scene.render.resolution_y = 128
scene.render.resolution_percentage = 100
scene.render.image_settings.color_mode = 'RGB'
scene.render.filepath = str(Path(__file__).resolve().parents[1] / 'assets/station-tile.png')
bpy.ops.render.render(write_still=True)
