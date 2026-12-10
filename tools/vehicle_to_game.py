"""Sketchfab vehicle (glTF) → the game's car format (like assets/props/sf2/*.glb):
real size (its length in metres), standing on the ground at its middle, front at glTF -Z, the body as one mesh
('body', its main colour material renamed '<name>_paint' so the game can repaint it), each wheel its own mesh
named wheel_FL / wheel_FR / wheel_RL / wheel_RR (the game turns them into spinning pivots), small textures.

  blender -b --factory-startup --python tools/vehicle_to_game.py -- <scene.gltf> <out.glb> <name> <length m> <wheel regex or -> <flip 0|1> [paint material substring] [max body tris]
"""
import bpy, sys, re, math, mathutils

a = sys.argv[sys.argv.index('--') + 1:]
src, out, name, length, wre, flip = a[0], a[1], a[2], float(a[3]), a[4], a[5] == '1'
paint = a[6] if len(a) > 6 and a[6] != '-' else None
maxt = int(a[7]) if len(a) > 7 else 9000
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
sc = bpy.context.scene
# static: bake any armature pose away, drop armatures and empties
for o in list(sc.objects):
    if o.type == 'MESH':
        for m in list(o.modifiers):
            if m.type == 'ARMATURE':
                bpy.context.view_layer.objects.active = o
                try: bpy.ops.object.modifier_apply(modifier=m.name)
                except Exception: o.modifiers.remove(m)
for o in list(sc.objects):
    if o.type == 'MESH':
        mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
for o in list(sc.objects):
    if o.type != 'MESH': bpy.data.objects.remove(o)
meshes = [o for o in sc.objects if o.type == 'MESH']
bpy.ops.object.select_all(action='DESELECT')
for o in meshes: o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
# wheels by node name (the regex names the wheel objects); everything else is the body
def ancestors_name(o): return o.name
wheels = [o for o in meshes if wre != '-' and re.search(wre, o.name)]
body = [o for o in meshes if o not in wheels]
# size and direction: the long side along Y (Blender) = glTF -Z forward after export
mn = mathutils.Vector((1e9,) * 3); mx = -mn
for o in meshes:
    for v in o.data.vertices: mn = mathutils.Vector(map(min, mn, v.co)); mx = mathutils.Vector(map(max, mx, v.co))
size = mx - mn
rot = 0.0
if size.x > size.y: rot = math.pi / 2
if flip: rot += math.pi
k = length / max(size.x, size.y)
c = (mn + mx) / 2
M = mathutils.Matrix.Rotation(rot, 4, 'Z') @ mathutils.Matrix.Scale(k, 4) @ mathutils.Matrix.Translation((-c.x, -c.y, -mn.z))
for o in meshes: o.data.transform(M)
for o in meshes: o.data.update()
# join the body
bpy.ops.object.select_all(action='DESELECT')
for o in body: o.select_set(True)
bpy.context.view_layer.objects.active = body[0]
if len(body) > 1: bpy.ops.object.join()
B = bpy.context.view_layer.objects.active; B.name = 'body'
tris = sum(len(p.vertices) - 2 for p in B.data.polygons)
if tris > maxt:
    d = B.modifiers.new('dec', 'DECIMATE'); d.ratio = maxt / tris; bpy.ops.object.modifier_apply(modifier='dec')
# the paint: the named material, or the one covering the most faces
mats = B.data.materials
if mats:
    if paint:
        pm = next((m for m in mats if m and paint.lower() in m.name.lower()), None)
    else:
        cnt = {}
        for p in B.data.polygons: cnt[p.material_index] = cnt.get(p.material_index, 0) + p.area
        pm = mats[max(cnt, key=cnt.get)] if cnt else None
    if pm: pm.name = name + '_paint'
# wheels: named by where they are (front = +Y in Blender = glTF -Z)
for w in wheels:
    cs = sum((v.co for v in w.data.vertices), mathutils.Vector()) / max(1, len(w.data.vertices))
    w.name = 'wheel_' + ('F' if cs.y > 0 else 'R') + ('L' if cs.x < 0 else 'R')
    for m in w.data.materials:
        if m and m.name.endswith('_paint'): m.name = m.name[:-6]
# small textures
for im in bpy.data.images:
    if im.size[0] > 1024 or im.size[1] > 1024:
        s = 1024 / max(im.size[0], im.size[1]); im.scale(max(1, int(im.size[0] * s)), max(1, int(im.size[1] * s)))
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_image_format='JPEG', export_jpeg_quality=85, export_animations=False, export_skins=False)
print('VEH', name, 'size', [round(x * k, 2) for x in size], 'body tris', sum(len(p.vertices) - 2 for p in B.data.polygons), 'wheels', [w.name for w in wheels], 'paint', mats[0].name if mats else None)
