# Sketchfab animals (glTF) -> game GLB: real size, standing on the ground at its middle, facing +Z (glTF -Z after export
# flip is handled by the game), textures at most 512 px, skin and all animations kept.
#   blender -b --factory-startup --python tools/animals_to_game.py -- <scene.gltf> <out.glb> <target length in m> [report.json]
import bpy, sys, os, json, mathutils

argv = sys.argv[sys.argv.index('--') + 1:]
src, out, target = argv[0], argv[1], float(argv[2])
report = argv[3] if len(argv) > 3 else None
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
scene = bpy.context.scene

meshes = [o for o in scene.objects if o.type == 'MESH']
arms = [o for o in scene.objects if o.type == 'ARMATURE']
# the size in the rest pose
scene.frame_set(0)
for a in arms: a.data.pose_position = 'REST'
bpy.context.view_layer.update()
mn = mathutils.Vector((1e9, 1e9, 1e9)); mx = -mn
for o in meshes:
    dg = bpy.context.evaluated_depsgraph_get(); ev = o.evaluated_get(dg)
    for v in ev.to_mesh().vertices:
        w = ev.matrix_world @ v.co
        mn = mathutils.Vector(map(min, mn, w)); mx = mathutils.Vector(map(max, mx, w))
    ev.to_mesh_clear()
for a in arms: a.data.pose_position = 'POSE'
size = mx - mn
length = max(size.x, size.y)   # Blender Z is up
k = target / length if target > 0 else 1.0   # 0: keep the size (skinned rest poses can measure wrong; the game sizes it from the posed bones)
# one root empty takes the scale and puts the animal on the ground at its middle
roots = [o for o in scene.objects if o.parent is None]
R = bpy.data.objects.new('animal_root', None); scene.collection.objects.link(R)
for o in roots: o.parent = R
R.scale = (k, k, k)
c = (mn + mx) / 2
if target > 0: R.location = (-c.x * k, -c.y * k, -mn.z * k)
# smaller textures
for im in bpy.data.images:
    if im.size[0] > 512 or im.size[1] > 512:
        s = 512 / max(im.size[0], im.size[1]); im.scale(max(1, int(im.size[0] * s)), max(1, int(im.size[1] * s)))
os.makedirs(os.path.dirname(out), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_animations=True, export_skins=True, export_image_format='AUTO', export_animation_mode='ACTIONS')
info = {'src': src, 'size_before': [round(x, 4) for x in size], 'scale': k, 'size_after': [round(x * k, 3) for x in size], 'actions': [a.name for a in bpy.data.actions], 'tris': sum(len(o.data.polygons) for o in meshes)}
print('ANIMAL', json.dumps(info))
if report: json.dump(info, open(report, 'w'), indent=1)
