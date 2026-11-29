"""A lighter copy of a model for things drawn hundreds of times (rooftop dishes…): same look, fewer triangles.
  blender -b --factory-startup --python tools/decimate_glb.py -- <in.glb> <out.glb> <max triangles>
"""
import bpy, sys
a = sys.argv[sys.argv.index('--') + 1:]
src, out, maxt = a[0], a[1], int(a[2])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
ms = [o for o in bpy.context.scene.objects if o.type == 'MESH']
tot = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in ms)
r = min(1.0, maxt / max(1, tot))
for o in ms:
    m = o.modifiers.new('dec', 'DECIMATE'); m.ratio = r
    bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='dec')
after = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in ms)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_image_format='AUTO')
print('DEC', src, tot, '->', after)
