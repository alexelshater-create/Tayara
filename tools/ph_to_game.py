"""Poly Haven models (CC0, glTF 1k) → small GLBs for the game's interiors (stage 19).

  blender -b --factory-startup --python tools/ph_to_game.py -- <folder of Poly Haven model folders> <out folder>

Each model: all its meshes joined into one, decimated when it has more than MAXT triangles, its base put on the ground at
the middle of its footprint (metres), textures shrunk (colour 512 px, normal / ARM 256 px; 256 / 128 for small things),
exported as one .glb with JPEG images. The model keeps Poly Haven's facing; the game turns each prop where it goes.
"""
import bpy, sys, os, glob, math
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:]
SRC, OUT = args[0], args[1]
MAXT = 6000
os.makedirs(OUT, exist_ok=True)

def tris(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)

for d in sorted(glob.glob(os.path.join(SRC, '*'))):
    g = glob.glob(os.path.join(d, '*.gltf'))
    if not g: continue
    name = os.path.basename(d)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=g[0])
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    if not meshes: print('no mesh', name); continue
    bpy.ops.object.select_all(action='DESELECT')
    for o in meshes: o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    # parents' transforms into the meshes, then one object
    for o in meshes:
        mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if len(meshes) > 1: bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    for o in list(bpy.context.scene.objects):
        if o != ob: bpy.data.objects.remove(o, do_unlink=True)
    t0 = tris(ob)
    if t0 > MAXT:
        m = ob.modifiers.new('dec', 'DECIMATE'); m.ratio = MAXT / t0
        bpy.ops.object.modifier_apply(modifier=m.name)
    # the base on the ground, centred
    bb = [ob.matrix_world @ Vector(c) for c in ob.bound_box]
    minz = min(v.z for v in bb); cx = (min(v.x for v in bb) + max(v.x for v in bb)) / 2; cy = (min(v.y for v in bb) + max(v.y for v in bb)) / 2
    size = max(max(v.x for v in bb) - min(v.x for v in bb), max(v.y for v in bb) - min(v.y for v in bb), max(v.z for v in bb) - minz)
    for v in ob.data.vertices: v.co.x -= cx; v.co.y -= cy; v.co.z -= minz
    # smaller textures
    small = size < .6
    for img in bpy.data.images:
        if not img.size[0]: continue
        n = img.name.lower(); colour = not ('nor' in n or 'arm' in n or 'rough' in n or 'metal' in n or 'ao' in n)
        target = (256 if small else 512) if colour else (128 if small else 256)
        if img.size[0] > target: img.scale(target, max(1, int(img.size[1] * target / img.size[0])))
    out = os.path.join(OUT, name.lower().replace('_', '-') + '.glb')
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_image_format='JPEG', export_jpeg_quality=80, use_selection=False, export_apply=True)
    print('OK', name, t0, '->', tris(ob), 'tris', round(size, 2), 'm', os.path.getsize(out) // 1024, 'KB')
