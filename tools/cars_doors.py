"""Street cars: cut opening front doors and separate the window glass (headless Blender).

Usage (one Blender at a time, from the project root):
  "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup --python tools/cars_doors.py -- [options] [car ...]
    car ...           only these cars (keys of CARS below); default: all of them
    --diag DIR        write quick check renders (workbench, glass in magenta, doors open) to DIR, and the GLBs to DIR too
                      (nothing in assets/ is touched)
    --no-preview      skip the EEVEE previews

Always starts from the untouched originals in tools/models/cars_orig/<sf|sf2|sf3>/<name>.glb (copied there from
assets/props on the first run), so it can be re-run as often as needed. Writes:
  assets/props/<dir>/<name>.glb   the processed car (same textures, same wheels, same paint materials)
  assets/props/cars.json          hinge / door length / seat / handle / glass list per car (glTF coordinates)
  previews/cars_doors/<name>.png  3/4 front view, doors closed (left) and both front doors open 60 deg (right)

What each car gets (Blender works Z-up with the car's front at +Y; the glTF export turns that into Y-up, front at -Z):
  door_FL / door_FR   the front doors, cut out of the body along a door outline measured off a side view (sill, belt,
                      slanted A-pillar, roof line, B-pillar). Origin on the hinge line (front edge, outer skin), so a
                      rotation about the node's local Y opens it: door_FL (car's left = glTF -X) opens with a NEGATIVE
                      angle, door_FR with a POSITIVE one. Each carries a flat dark inner door card (material car_interior).
  door_FL_glass ...   the door's window, a child of the door (moves with it), material glass_door_FL / glass_door_FR
  glass_front / glass_back / glass_side_L / glass_side_R   windscreen, rear window, rear side windows, own glass_* material
  body                still ONE mesh; it also gets a dark inward-facing cabin box and two seat silhouettes (car_interior)
                      so an open door or a broken window shows a dark interior instead of a hollow shell
  seat_driver, door_handle_FL, door_handle_FR   empties (driver's hip point, outside handles)
The glass is the model's own glass faces above the belt line (picked by their palette colour), removed from the body.
Cars whose windows are only painted on big faces (corolla, sunny, police-box) get their windows cut out of the skin
along measured window outlines instead (windscreen / rear window: the sloped faces in a y range). All glass gets a
plain tinted see-through material and fresh 0..1 UVs (planar), so a crack texture can go on it; a broken (hidden)
pane leaves a hole that shows the dark cabin box behind it.
sf/lada-taxi only: its roof, bonnet and boot were inside-out (the game draws front faces only); normals recalculated.
Big faces are only bisected where they reach more than `cutmin` (3 cm) past a cut line, so on dense meshes the seam
follows existing edges (a slightly jagged seam, far fewer extra triangles).
The game's loaders (19zs-sf-props.js / 19zzzzz-sf3.js) bake every mesh with its world matrix, so until the game code
knows about these nodes the cars simply look closed, as before.
"""
import bpy, bmesh, sys, os, json, math, struct, shutil
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ORIG = os.path.join(ROOT, 'tools', 'models', 'cars_orig')
PROPS = os.path.join(ROOT, 'assets', 'props')
PREV = os.path.join(ROOT, 'previews', 'cars_doors')

# ---------------------------------------------------------------------------------------------------------------
# Per car (Blender coordinates, metres; y = along the car, +y front; z up; the left side is -x).
# door: the front door outline in the side view (y, z):
#   yF  front edge below the belt (just behind the front wheel arch)   yAb  A-pillar foot at the belt (<= yF)
#   yFt A-pillar top (where the door frame meets the roof line)        yR   rear edge (B-pillar)
#   zS  door bottom   zB  belt line (window bottom)   zT  top of the door frame (just under the roof edge)
# glass: how to find the window faces. colors=[...] palette colours (texture x factor), tol = max channel difference;
#   dark=L  mean of 5 texture samples darker than L. gz = lowest face centre z counted as glass
#   (default zB - 0.06), gy = (ymin, ymax) range, maxnz = faces flatter than this stay body (roof / sunroof)
#   Cars whose windows are only painted on big faces: side=[outline, ...] window outlines in the side view, cut out
#   of the skin on both sides; front / back = (ymin, ymax): the windscreen / rear window are the sloped faces there;
#   tint = their glass colour
# cab: interior box: rear top / rear bottom y; floor z (default zS + 0.03); hip: driver hip (y, z); handle: (y, z)
# cutmin: see the docstring (door cuts; glass outlines have their own glass.cutmin, default 0.03)
# backdark=(y0, y1, L): upright rear window (pickup cab) = faces there facing back, texture darker than L
# ---------------------------------------------------------------------------------------------------------------
CARS = {
    'lada-taxi': dict(dir='sf', fix_normals=True,
        door=dict(yF=0.97, yAb=0.97, yFt=0.62, yR=-0.13, zS=0.30, zB=0.95, zT=1.37),
        glass=dict(colors=[(0.39, 0.45, 0.66)], tol=0.06), cab=dict(rt=-1.00, rb=-1.20), handle=(0.02, 0.82)),
    'peugeot-504-break': dict(dir='sf',
        door=dict(yF=0.98, yAb=0.86, yFt=0.55, yR=0.00, zS=0.47, zB=1.04, zT=1.45),
        glass=dict(colors=[(0.25, 0.29, 0.33)], tol=0.04), cab=dict(rt=-1.70, rb=-1.70), handle=(0.18, 0.97)),
    'old-car-saratoga': dict(dir='sf',
        door=dict(yF=1.10, yAb=0.97, yFt=0.70, yR=-0.09, zS=0.26, zB=0.92, zT=1.22),
        glass=dict(dark=0.12), cab=dict(rt=-0.75, rb=-1.05), handle=(0.03, 0.78)),
    'lanos': dict(dir='sf2', cutmin=0.05,
        door=dict(yF=0.66, yAb=0.66, yFt=0.20, yR=-0.33, zS=0.27, zB=0.95, zT=1.37),
        glass=dict(colors=[(0.21, 0.24, 0.26)], tol=0.05), cab=dict(rt=-1.10, rb=-1.30), handle=(-0.09, 0.82)),
    'corolla': dict(dir='sf2',
        door=dict(yF=0.94, yAb=0.70, yFt=0.33, yR=-0.16, zS=0.24, zB=0.875, zT=1.26),
        # window outlines share the door's lines (belt, A-pillar, top, rear edge): fewer cuts on this low-poly body
        glass=dict(side=[[(0.70, 0.875), (0.33, 1.26), (-0.16, 1.26), (-0.16, 0.875)],
                         [(-0.29, 0.875), (-0.29, 1.26), (-0.90, 1.26), (-0.90, 0.875)],
                         [(-0.93, 0.875), (-0.93, 1.24), (-1.17, 0.875)]],
                   front=(0.25, 1.05), back=(-1.5, -0.9)),
        cab=dict(rt=-0.95, rb=-1.15), handle=(0.0, 0.72)),
    'elantra': dict(dir='sf2',
        door=dict(yF=0.90, yAb=0.90, yFt=0.30, yR=-0.30, zS=0.26, zB=0.95, zT=1.36),
        glass=dict(colors=[(0.0, 0.0, 0.0)], tol=0.06, gy=(-1.85, 2.0)), cab=dict(rt=-1.00, rb=-1.25), handle=(-0.12, 0.85)),
    'lada2107': dict(dir='sf2',
        door=dict(yF=0.96, yAb=0.85, yFt=0.64, yR=-0.04, zS=0.26, zB=0.96, zT=1.46),
        glass=dict(colors=[(0.21, 0.24, 0.28)], tol=0.05), cab=dict(rt=-1.05, rb=-1.25), handle=(0.15, 0.83)),
    'sunny': dict(dir='sf2',
        door=dict(yF=0.85, yAb=0.70, yFt=0.15, yR=-0.16, zS=0.27, zB=0.835, zT=1.22),
        glass=dict(side=[[(0.70, 0.835), (0.15, 1.22), (-0.16, 1.22), (-0.16, 0.835)],
                         [(-0.225, 0.835), (-0.225, 1.22), (-0.80, 1.22), (-1.0, 0.835)]],
                   front=(0.2, 1.0), back=(-1.55, -0.95)),
        cab=dict(rt=-0.95, rb=-1.15), handle=(0.0, 0.76)),
    'microbus': dict(dir='sf2',
        door=dict(yF=1.93, yAb=1.93, yFt=1.38, yR=0.67, zS=0.80, zB=1.28, zT=1.83),
        glass=dict(colors=[(0.21, 0.24, 0.26)], tol=0.05), cab=dict(rt=-2.05, rb=-2.05, floor=0.55), handle=(0.95, 1.20),
        hip=(0.95, 1.00)),
    'taxi': dict(dir='sf3',
        door=dict(yF=0.96, yAb=0.85, yFt=0.64, yR=-0.04, zS=0.26, zB=0.96, zT=1.46),
        glass=dict(colors=[(0.21, 0.24, 0.28)], tol=0.05), cab=dict(rt=-1.05, rb=-1.25), handle=(0.15, 0.83)),
    'lada-car': dict(dir='sf3',
        door=dict(yF=0.97, yAb=0.97, yFt=0.62, yR=-0.13, zS=0.30, zB=0.95, zT=1.37),
        glass=dict(colors=[(0.32, 0.45, 0.6)], tol=0.06), cab=dict(rt=-1.00, rb=-1.20), handle=(0.02, 0.82)),
    'police-elantra': dict(dir='sf3',
        door=dict(yF=0.90, yAb=0.90, yFt=0.30, yR=-0.30, zS=0.26, zB=0.95, zT=1.36),
        glass=dict(colors=[(0.0, 0.0, 0.0)], tol=0.06, gy=(-1.85, 2.0)), cab=dict(rt=-1.00, rb=-1.25), handle=(-0.12, 0.85)),
    'police-box': dict(dir='sf3', cutmin=0.05,
        door=dict(yF=1.26, yAb=1.18, yFt=0.70, yR=0.13, zS=0.53, zB=1.20, zT=1.67),
        glass=dict(side=[[(1.0, 1.215), (0.70, 1.63), (0.2, 1.63), (0.2, 1.215)],
                         [(0.06, 1.215), (0.06, 1.64), (-0.29, 1.64), (-0.29, 1.215)]],
                   front=(0.6, 1.4), backdark=(-0.6, -0.2, 0.2)), cab=dict(rt=-0.40, rb=-0.40, floor=0.62), handle=(0.25, 1.09),
        hip=(0.30, 0.95)),
}
DEPTH = 0.12          # a face belongs to the door if it lies within this distance inside the outer skin
INTERIOR_RGB = (0.035, 0.035, 0.04)


# --------------------------------------------------------------------------------------------- small helpers
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def tri_count(objs):
    n = 0
    for o in objs:
        if o.type == 'MESH':
            o.data.calc_loop_triangles(); n += len(o.data.loop_triangles)
    return n


def point_in_poly(p, poly):
    """p = (y, z); poly = [(y, z), ...] (any winding)"""
    y, z = p; inside = False; n = len(poly)
    for i in range(n):
        y1, z1 = poly[i]; y2, z2 = poly[(i + 1) % n]
        if (z1 > z) != (z2 > z):
            yc = y1 + (z - z1) * (y2 - y1) / (z2 - z1)
            if y < yc: inside = not inside
    return inside


def door_poly(d):
    pts = [(d['yF'], d['zS']), (d['yF'], d['zB'])]
    if d['yAb'] < d['yF'] - 1e-3: pts.append((d['yAb'], d['zB']))
    pts += [(d['yFt'], d['zT']), (d['yR'], d['zT']), (d['yR'], d['zS'])]
    return pts


def img_array(im, cache):
    if im.name not in cache:
        cache[im.name] = np.array(im.pixels[:], dtype=np.float32).reshape(im.size[1], im.size[0], 4)[:, :, :3]
    return cache[im.name]


def mat_source(m):
    """(image or None, constant rgb) of a glTF-imported material"""
    bsdf = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if m and m.use_nodes else None
    if not bsdf: return None, np.array([0.8, 0.8, 0.8])
    inp = bsdf.inputs['Base Color']
    tex = next((n for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image), None)
    if inp.is_linked and tex: return tex.image, np.ones(3)
    return None, np.array(inp.default_value[:3])


def face_colours(bm, mats):
    """mean and darkest-sample colour of every face: 5 texture samples (centre + 4 points 40% toward the corners)"""
    uvl = bm.loops.layers.uv.active; cache = {}; src = [mat_source(m) for m in mats]
    mean, mx = {}, {}
    for f in bm.faces:
        im, k = src[f.material_index] if f.material_index < len(src) else (None, np.array([.8, .8, .8]))
        if im is None or uvl is None:
            mean[f.index] = mx[f.index] = k; continue
        A = img_array(im, cache); H, W = A.shape[:2]
        uvs = [Vector(l[uvl].uv) for l in f.loops]; c = sum(uvs, Vector((0, 0))) / len(uvs)
        pts = [c] + [c + (u - c) * 0.4 for u in uvs[:4]]
        cols = []
        for p in pts:
            x = int((p.x % 1.0) * W) % W; y = int((p.y % 1.0) * H) % H; cols.append(A[y, x] * k)
        cols = np.array(cols); mean[f.index] = cols[0]; mx[f.index] = cols.max(0)
    return mean, mx


# ----------------------------------------------------------------------------------------------- the work
def skin_profile(bvh, poly, side, zlo, zhi):
    """outer skin |x| as a function of z inside the door outline (median over the door's width; mirrors and handles
    don't move a median)"""
    rows = []
    for z in np.linspace(zlo + 0.02, zhi - 0.02, 14):
        ys = []
        for i in range(len(poly)):
            (y1, z1), (y2, z2) = poly[i], poly[(i + 1) % len(poly)]
            if (z1 > z) != (z2 > z): ys.append(y1 + (z - z1) * (y2 - y1) / (z2 - z1))
        if len(ys) < 2: continue
        xs = []
        for y in np.linspace(min(ys) + 0.03, max(ys) - 0.03, 9):
            hit = bvh.ray_cast(Vector((side * 4.0, y, z)), Vector((-side, 0, 0)), 8.0)
            if hit[0] is not None: xs.append(abs(hit[0].x))
        if xs: rows.append((z, float(np.median(xs))))
    zs = np.array([r[0] for r in rows]); xs = np.array([r[1] for r in rows])
    return lambda z: float(np.interp(z, zs, xs))


def cut_region(bm, poly, filt, layer, code, cutmin):
    """bisect the faces that pass filt() along the outline poly (side view, (y, z)) and tag the ones inside with code.
    A face is only cut where it reaches more than cutmin past the line on both sides: a small face goes whole to the
    side its centre is on (a slightly jagged seam on dense meshes, far fewer extra triangles)."""
    for i in range(len(poly)):
        (y1, z1), (y2, z2) = poly[i], poly[(i + 1) % len(poly)]
        sy0, sy1 = min(y1, y2) - 0.01, max(y1, y2) + 0.01; sz0, sz1 = min(z1, z2) - 0.01, max(z1, z2) + 0.01
        no = Vector((0, -(z2 - z1), (y2 - y1))).normalized()
        faces = []
        for f in bm.faces:
            if f[layer] != 0: continue
            ys = [v.co.y for v in f.verts]; zs_ = [v.co.z for v in f.verts]
            if not (max(ys) >= sy0 and min(ys) <= sy1 and max(zs_) >= sz0 and min(zs_) <= sz1): continue
            ds = [no.y * (v.co.y - y1) + no.z * (v.co.z - z1) for v in f.verts]
            if min(ds) < -cutmin and max(ds) > cutmin and filt(f): faces.append(f)
        if not faces: continue
        edges = {e for f in faces for e in f.edges}; verts = {v for f in faces for v in f.verts}
        bmesh.ops.bisect_plane(bm, geom=list(verts) + list(edges) + faces, dist=1e-5,
                               plane_co=Vector((0, y1, z1)), plane_no=no)
    n = 0
    for f in bm.faces:
        if f[layer] != 0: continue
        c = f.calc_center_median()
        if point_in_poly((c.y, c.z), poly) and filt(f): f[layer] = code; n += 1
    return n


def outer_filter(side, xs):
    """faces of the outer skin on one side: within DEPTH of the skin (a vertex on the skin is enough for big faces)"""
    def filt(f):
        c = f.calc_center_median()
        if side * c.x <= 0: return False
        if abs(c.x) > xs(c.z) - DEPTH: return True
        return max(abs(v.co.x) - xs(v.co.z) for v in f.verts) > -0.02 and all(side * v.co.x > 0 for v in f.verts)
    return filt


def skins(bm, d):
    bvh = BVHTree.FromBMesh(bm); poly = door_poly(d)
    return {s: skin_profile(bvh, poly, s, d['zS'], d['zT']) for s in (-1, 1)}


def classify_glass(bm, cfg, mean, mx, layer_glass, xs):
    """tag the window faces: by colour (colors / dark), and/or by outlines measured in the side view
    (side: window outlines, cut out of the outer skin of both sides; front / back: (ymin, ymax), the faces there that
    slope forward / backward and up)"""
    g = cfg['glass']; d = cfg['door']
    gz = g.get('gz', d['zB'] - 0.06); gy = g.get('gy', (-9, 9)); maxnz = g.get('maxnz', 0.95)
    if 'colors' in g or 'dark' in g:
        for f in bm.faces:
            c = f.calc_center_median(); n = f.normal
            if c.z < gz or not (gy[0] < c.y < gy[1]) or abs(n.z) > maxnz: continue
            col = mean[f.index]
            if 'colors' in g:
                ok = any(np.abs(col - np.array(rc)).max() <= g['tol'] for rc in g['colors'])
            else:
                ok = float(mx[f.index].mean()) < g['dark']
            if ok: f[layer_glass] = 1
    if 'backdark' in g:                    # an upright rear window painted dark (the pickup's cab)
        y0, y1, thr = g['backdark']
        for f in bm.faces:
            c = f.calc_center_median(); n = f.normal
            if f[layer_glass] or not (y0 < c.y < y1) or c.z < d['zB'] or n.y > -0.7: continue
            if float(mx[f.index].mean()) < thr: f[layer_glass] = 1
    # glass colour per pane group = mean colour of its faces (keeps each car's own tint); painted windows: a dark tint
    ymid = 0.5 * (d['yFt'] + cfg['cab']['rt']); gcol = {}
    for f in bm.faces:
        if f[layer_glass]: gcol.setdefault(glass_group(f, ymid), []).append(mean[f.index])
    for poly in g.get('side', []):
        bvh = BVHTree.FromBMesh(bm); zz = [p[1] for p in poly]
        for s in (-1, 1):
            sk = skin_profile(bvh, poly, s, min(zz), max(zz))       # the skin under this very window
            of = outer_filter(s, sk)
            # ...but not what sticks out of the skin (the mirror)
            filt = lambda f, of=of, sk=sk: of(f) and abs(f.calc_center_median().x) < sk(f.calc_center_median().z) + 0.03
            cut_region(bm, poly, filt, layer_glass, 1, g.get('cutmin', 0.03))
    for k, sy in (('front', 1), ('back', -1)):
        if k not in g: continue
        y0, y1 = g[k]
        for f in bm.faces:
            c = f.calc_center_median(); n = f.normal
            # sloped glass facing forward (backward) and up, above the belt, in the given y range
            if f[layer_glass] or not (y0 < c.y < y1) or c.z < d['zB'] - 0.03: continue
            if abs(c.x) > xs[-1 if c.x < 0 else 1](c.z) - 0.06: continue          # mirrors, pillars' outer edges
            if abs(n.x) < 0.4 and sy * n.y > 0.25 and 0.3 < n.z < g.get("conenz", 0.91): f[layer_glass] = 1
    return gcol


def glass_group(f, ymid):
    c = f.calc_center_median(); n = f.normal
    if abs(n.x) > 0.55: return 'glass_side_L' if c.x < 0 else 'glass_side_R'
    return 'glass_front' if c.y > ymid else 'glass_back'


def extract(src, name, keep):
    """new object with only the faces where keep(face) is True"""
    me = src.data.copy(); me.name = name
    bm = bmesh.new(); bm.from_mesh(me)
    lg = bm.faces.layers.int.get('glass'); ld = bm.faces.layers.int.get('door'); lgg = bm.faces.layers.int.get('ggrp')
    bad = [f for f in bm.faces if not keep(f, lg, ld, lgg)]
    bmesh.ops.delete(bm, geom=bad, context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    return ob


def drop_unused_slots(ob):
    me = ob.data; idx = [p.material_index for p in me.polygons]; used = sorted(set(idx))
    mats = [me.materials[i] for i in used]; remap = {o: n for n, o in enumerate(used)}
    me.materials.clear()                      # (clearing the slots also zeroes every face's material index)
    for m in mats: me.materials.append(m)
    for p, i in zip(me.polygons, idx): p.material_index = remap[i]


def glass_material(name, rgb):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    rgb = [min(1.0, max(0.0, c)) for c in rgb]
    b.inputs['Base Color'].default_value = (*rgb, 1.0); b.inputs['Alpha'].default_value = 0.72
    b.inputs['Roughness'].default_value = 0.12; b.inputs['Metallic'].default_value = 0.0
    try: m.surface_render_method = 'BLENDED'
    except Exception: m.blend_method = 'BLEND'
    m.use_backface_culling = False; m.diffuse_color = (*rgb, 0.72)
    return m


def interior_material():
    m = bpy.data.materials.get('car_interior')
    if m: return m
    m = bpy.data.materials.new('car_interior'); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*INTERIOR_RGB, 1); b.inputs['Roughness'].default_value = 0.9
    m.use_backface_culling = True; m.diffuse_color = (*INTERIOR_RGB, 1)
    return m


def planar_uv(ob):
    """fresh 0..1 UVs, projected on the pane's own plane (for a crack texture)"""
    me = ob.data
    if not me.polygons: return
    n = Vector((0, 0, 0))
    for p in me.polygons:
        pn = p.normal.copy()
        if n.length > 0 and pn.dot(n) < 0: pn = -pn
        n += pn * p.area
    n.normalize()
    up = Vector((0, 0, 1)) if abs(n.z) < 0.9 else Vector((0, 1, 0))
    u = up.cross(n).normalized(); v = n.cross(u)
    co = [(u.dot(vx.co), v.dot(vx.co)) for vx in me.vertices]
    u0, u1 = min(c[0] for c in co), max(c[0] for c in co); v0, v1 = min(c[1] for c in co), max(c[1] for c in co)
    if not me.uv_layers: me.uv_layers.new(name='UVMap')
    uvl = me.uv_layers.active.data
    for l in me.loops:
        a, b = co[l.vertex_index]; uvl[l.index].uv = ((a - u0) / max(1e-6, u1 - u0), (b - v0) / max(1e-6, v1 - v0))


def add_boxes(ob, boxes, mat):
    """append boxes (8 corner points each, inward or outward) to a mesh, with their own material slot"""
    me = ob.data
    if mat.name not in [m.name for m in me.materials if m]: me.materials.append(mat)
    mi = [m.name for m in me.materials].index(mat.name)
    bm = bmesh.new(); bm.from_mesh(me)
    uvl = bm.loops.layers.uv.active
    for corners, inward, skip in boxes:
        vs = [bm.verts.new(c) for c in corners]
        # corners: 0..3 bottom (front-left, front-right, rear-right, rear-left as seen from above), 4..7 the top ones
        quads = {'bottom': (0, 3, 2, 1), 'top': (4, 5, 6, 7), 'front': (0, 1, 5, 4), 'right': (1, 2, 6, 5),
                 'rear': (2, 3, 7, 6), 'left': (3, 0, 4, 7)}
        for k, q in quads.items():
            if k in skip: continue
            f = bm.faces.new([vs[i] for i in (q if not inward else q[::-1])]); f.material_index = mi
            if uvl:
                for l in f.loops: l[uvl].uv = (0.5, 0.5)
    bm.to_mesh(me); bm.free()


def hexa(x0b, x1b, x0t, x1t, yfb, yrb, yft, yrt, zb, zt):
    """8 corners: bottom ring at zb (front y = yfb, rear y = yrb, x from x0b to x1b), top ring at zt"""
    return [Vector((x0b, yfb, zb)), Vector((x1b, yfb, zb)), Vector((x1b, yrb, zb)), Vector((x0b, yrb, zb)),
            Vector((x0t, yft, zt)), Vector((x1t, yft, zt)), Vector((x1t, yrt, zt)), Vector((x0t, yrt, zt))]


def process(key, cfg, out_glb):
    reset()
    src = os.path.join(ORIG, cfg['dir'], key + '.glb')
    bpy.ops.import_scene.gltf(filepath=src)
    sc = bpy.context.scene
    before = tri_count(sc.objects)
    wheels_before = {o.name: tuple(round(v, 4) for v in o.matrix_world.translation) for o in sc.objects if o.name.startswith('wheel')}
    body = bpy.data.objects['body']; d = cfg['door']
    mats = list(body.data.materials)

    bm = bmesh.new(); bm.from_mesh(body.data)
    if cfg.get('fix_normals'):
        # this old Lada's roof, bonnet and boot are inside-out (the game draws front faces only)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.faces.ensure_lookup_table()
    lg = bm.faces.layers.int.new('glass'); ld = bm.faces.layers.int.new('door'); lgg = bm.faces.layers.int.new('ggrp')
    mean, mx = face_colours(bm, mats)
    xs = skins(bm, d); xsL, xsR = xs[-1], xs[1]
    gcol = classify_glass(bm, cfg, mean, mx, lg, xs)
    ymid = 0.5 * (d['yFt'] + cfg['cab']['rt'])
    cm = cfg.get('cutmin', 0.03)
    nL = cut_region(bm, door_poly(d), outer_filter(-1, xsL), ld, 1, cm)
    nR = cut_region(bm, door_poly(d), outer_filter(+1, xsR), ld, 2, cm)
    bm.to_mesh(body.data); bm.free()
    info = dict(door_faces=(nL, nR))

    # ---- split: doors (+ their glass), the four glass groups, the body
    grp_of = lambda f: glass_group(f, ymid)
    objs = {}
    for code, nm in ((1, 'door_FL'), (2, 'door_FR')):
        objs[nm] = extract(body, nm, lambda f, lg, ld, lgg, code=code: f[ld] == code and not f[lg])
        objs[nm + '_glass'] = extract(body, nm + '_glass', lambda f, lg, ld, lgg, code=code: f[ld] == code and f[lg])
    for gname in ('glass_front', 'glass_back', 'glass_side_L', 'glass_side_R'):
        objs[gname] = extract(body, gname, lambda f, lg, ld, lgg, g=gname: f[ld] == 0 and f[lg] and grp_of(f) == g)
    # what stays body
    bm = bmesh.new(); bm.from_mesh(body.data)
    lg = bm.faces.layers.int.get('glass'); ld = bm.faces.layers.int.get('door')
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f[ld] or f[lg]], context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    for name in ('glass', 'door', 'ggrp'):
        l = bm.faces.layers.int.get(name)
        if l: bm.faces.layers.int.remove(l)
    bm.to_mesh(body.data); bm.free()
    for o in list(objs.values()):
        me = o.data
        for name in ('glass', 'door', 'ggrp'):
            if name in me.attributes: me.attributes.remove(me.attributes[name])

    # ---- glass materials, UVs
    glass_names = []
    for nm, o in list(objs.items()):
        if 'glass' not in nm: continue
        if not o.data.polygons:
            bpy.data.objects.remove(o); del objs[nm]; continue
        mname = 'glass_door_' + nm[5:7] if nm.startswith('door_') else nm
        side_grp = 'glass_side_L' if 'FL' in nm else 'glass_side_R'
        cl = gcol.get(nm if not nm.startswith('door_') else side_grp) or [np.array(cfg['glass'].get('tint', (0.07, 0.09, 0.11)))]
        rgb = np.mean(cl, 0)
        o.data.materials.clear(); o.data.materials.append(glass_material(mname, rgb))
        for p in o.data.polygons: p.material_index = 0
        planar_uv(o)
        if not nm.startswith('door_'): glass_names.append(nm)
    for nm in ('door_FL', 'door_FR', 'body'):
        drop_unused_slots(objs[nm] if nm != 'body' else body)

    # ---- hinge, inner door card, origin on the hinge
    imat = interior_material(); out = dict(glass=glass_names)
    for nm, side, xs in (('door_FL', -1, xsL), ('door_FR', 1, xsR)):
        door = objs[nm]
        vs = [v.co for v in door.data.vertices]
        if not vs: raise RuntimeError(f'{key}: {nm} is empty')
        front = [v for v in vs if v.y > d['yF'] - 0.15 and v.z < d['zB'] + 0.02] or vs
        hx = side * max(abs(v.x) for v in front)
        hinge = Vector((hx, max(v.y for v in vs), 0.5 * (d['zS'] + d['zB'])))
        xin = side * (xs(0.5 * (d['zS'] + d['zB'])) - 0.07)
        yf, yr = d['yF'] - 0.03, d['yR'] + 0.03; z0, z1 = d['zS'] + 0.03, d['zB'] - 0.01
        card = [Vector((xin, yf, z0)), Vector((xin, yr, z0)), Vector((xin, yr, z1)), Vector((xin, yf, z1))]
        if side > 0: card = card[::-1]          # face the car's middle
        me = door.data
        if imat.name not in [m.name for m in me.materials]: me.materials.append(imat)
        bm = bmesh.new(); bm.from_mesh(me); uvl = bm.loops.layers.uv.active
        f = bm.faces.new([bm.verts.new(c) for c in card]); f.material_index = len(me.materials) - 1
        if uvl:
            for l in f.loops: l[uvl].uv = (0.5, 0.5)
        bm.to_mesh(me); bm.free()
        T = Matrix.Translation(-hinge)
        door.data.transform(T); door.location = hinge
        g = objs.get(nm + '_glass')
        if g:
            g.data.transform(T); g.parent = door; g.matrix_parent_inverse = Matrix.Identity(4); g.location = (0, 0, 0)
        out['doorL' if side < 0 else 'doorR'] = dict(node=nm, hinge=hinge, len=hinge.y - d['yR'], open=side)

    # ---- the cabin: an inward-facing dark box (so nothing shows through) and two seats
    zc = d['zT'] - 0.04; zf = cfg['cab'].get('floor', d['zS'] + 0.03)
    wb = min(xsL(zf + 0.25), xsR(zf + 0.25)) - 0.07; wt = min(xsL(zc - 0.04), xsR(zc - 0.04)) - 0.08
    wt = min(wt, wb)
    yfb = d['yF'] - 0.02; yft = d['yFt'] - 0.06
    boxes = [(hexa(-wb, wb, -wt, wt, yfb, cfg['cab']['rb'], yft, cfg['cab']['rt'], zf, zc), True, ())]
    W = min(xsL(d['zB']), xsR(d['zB']))
    xseat = 0.44 * W
    hy, hz = cfg.get('hip', (d['yR'] + 0.12, zf + 0.25))
    for sx in (-1, 1):
        cx = sx * xseat; x0, x1 = cx - 0.23, cx + 0.23
        boxes.append((hexa(x0, x1, x0, x1, hy + 0.36, hy - 0.08, hy + 0.36, hy - 0.08, zf, hz - 0.04), False, ('bottom', 'rear')))
        boxes.append((hexa(x0, x1, x0, x1, hy - 0.08, hy - 0.22, hy - 0.16, hy - 0.30, zf, hz + 0.55), False, ('bottom',)))
    add_boxes(body, boxes, imat)

    # ---- empties
    def empty(name, co):
        e = bpy.data.objects.new(name, None); e.empty_display_size = 0.1; e.location = co
        sc.collection.objects.link(e); return e
    out['seat'] = Vector((-xseat, hy, hz)); empty('seat_driver', out['seat'])
    for side, nm, xs in ((-1, 'door_handle_FL', xsL), (1, 'door_handle_FR', xsR)):
        hy_, hz_ = cfg['handle']
        p = Vector((side * (xs(hz_) + 0.015), hy_, hz_)); empty(nm, p)
        out['handleL' if side < 0 else 'handleR'] = p

    after = tri_count(sc.objects)
    os.makedirs(os.path.dirname(out_glb), exist_ok=True)
    for o in sc.objects: o.select_set(False)
    bpy.ops.export_scene.gltf(filepath=out_glb, export_format='GLB', use_selection=False, export_yup=True,
                              export_apply=False, export_image_format='AUTO', export_cameras=False, export_lights=False,
                              export_animations=False, export_extras=False)
    restore_images(src, out_glb)
    info.update(before=before, after=after, wheels=wheels_before)
    return out, info


# ---------------------------------------------------------------------------------------------- GLB plumbing
def read_glb(path):
    b = open(path, 'rb').read()
    jl = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + jl])
    off = 20 + jl; bl = struct.unpack('<I', b[off:off + 4])[0]; binc = b[off + 8: off + 8 + bl]
    return j, binc


def write_glb(path, j, views):
    """views: list of bytes, one per bufferView (re-packed in order, 4-byte aligned)"""
    blob = bytearray()
    for i, v in enumerate(views):
        while len(blob) % 4: blob.append(0)
        j['bufferViews'][i]['byteOffset'] = len(blob); j['bufferViews'][i]['byteLength'] = len(v); blob += v
    while len(blob) % 4: blob.append(0)
    j['buffers'] = [dict(byteLength=len(blob))]
    js = json.dumps(j, separators=(',', ':')).encode()
    while len(js) % 4: js += b' '
    out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob))
    out += struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob)
    open(path, 'wb').write(out)


def restore_images(orig, out):
    """put the original texture bytes back (the exporter may re-encode the JPEGs): textures stay exactly as they were"""
    jo, bo = read_glb(orig); jn, bn = read_glb(out)
    orig_imgs = {}
    for im in jo.get('images', []):
        v = jo['bufferViews'][im['bufferView']]; s = v.get('byteOffset', 0)
        orig_imgs[im.get('name')] = (bo[s:s + v['byteLength']], im.get('mimeType'))
    views = []
    for v in jn['bufferViews']:
        s = v.get('byteOffset', 0); views.append(bn[s:s + v['byteLength']])
    changed = 0
    for im in jn.get('images', []):
        o = orig_imgs.get(im.get('name'))
        if o and views[im['bufferView']] != o[0]:
            views[im['bufferView']] = o[0]; im['mimeType'] = o[1]; changed += 1
    if changed: write_glb(out, jn, views)
    return changed


# -------------------------------------------------------------------------------------------- checks + pictures
def verify(key, out_glb, info):
    reset(); bpy.ops.import_scene.gltf(filepath=out_glb)
    sc = bpy.context.scene; names = {o.name for o in sc.objects}
    need = {'body', 'door_FL', 'door_FR', 'seat_driver', 'door_handle_FL', 'door_handle_FR'} | set(info['wheels'])
    missing = need - names
    wheels = {o.name: tuple(round(v, 4) for v in o.matrix_world.translation) for o in sc.objects if o.name.startswith('wheel')}
    moved = [n for n in info['wheels'] if wheels.get(n) != info['wheels'][n]]
    paint = sorted({m.name for o in sc.objects if o.type == 'MESH' for m in o.data.materials if m and 'paint' in m.name})
    glass = sorted(o.name for o in sc.objects if 'glass' in o.name)
    return dict(missing=sorted(missing), wheels_moved=moved, tris=tri_count(sc.objects), paint=paint, glass=glass,
                bodies=[o.name for o in sc.objects if o.type == 'MESH' and o.name.startswith('body')])


def look_at(cam, target, direction, dist):
    d = Vector(direction).normalized(); cam.location = target + d * dist
    z = d; x = Vector((0, 0, 1)).cross(z).normalized(); y = z.cross(x)
    cam.rotation_euler = Matrix((x, y, z)).transposed().to_euler()


def render_pair(out_png, engine='EEVEE', diag=False):
    """the imported (processed) car: doors closed | both front doors open 60 deg, 3/4 front-left view"""
    sc = bpy.context.scene
    if engine == 'EEVEE':
        for e in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT'):
            try: sc.render.engine = e; break
            except TypeError: pass
        try: sc.eevee.taa_render_samples = 24
        except Exception: pass
        w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
        bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND')
        bg.inputs[0].default_value = (0.55, 0.6, 0.68, 1); bg.inputs[1].default_value = 0.9
        sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sc.collection.objects.link(sun)
        sun.data.energy = 3.5; sun.rotation_euler = (math.radians(50), math.radians(10), math.radians(-35))
        g = bpy.data.meshes.new('ground'); g.from_pydata([(-6, -6, 0), (6, -6, 0), (6, 6, 0), (-6, 6, 0)], [], [(0, 1, 2, 3)])
        gm = bpy.data.materials.new('ground'); gm.use_nodes = True
        next(n for n in gm.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = (0.32, 0.32, 0.3, 1)
        g.materials.append(gm); go = bpy.data.objects.new('ground', g); sc.collection.objects.link(go)
        for m in bpy.data.materials:            # the game draws front faces only: show the same
            m.use_backface_culling = not m.name.startswith('glass')
    else:
        sc.render.engine = 'BLENDER_WORKBENCH'; sh = sc.display.shading
        sh.light = 'STUDIO'; sh.color_type = 'TEXTURE'; sh.show_backface_culling = True
        if diag:
            for m in bpy.data.materials:
                if m.name.startswith('glass'): m.diffuse_color = (1, 0, 1, 1)
    sc.render.resolution_x, sc.render.resolution_y = 900, 600
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.lens = 50
    mn = Vector((1e9,) * 3); mx = Vector((-1e9,) * 3)
    for o in sc.objects:
        if o.type == 'MESH' and o.name != 'ground':
            for v in o.data.vertices:
                w_ = o.matrix_world @ v.co; mn = Vector(map(min, mn, w_)); mx = Vector(map(max, mx, w_))
    c = (mn + mx) / 2; L = (mx - mn).length
    look_at(cam, c + Vector((0, 0, -0.15)), (-1.0, 1.05, 0.55), L * 1.25)
    tiles = []
    for ang in (0, 60):
        for nm, s in (('door_FL', -1), ('door_FR', 1)):
            o = bpy.data.objects.get(nm)
            if o: o.rotation_mode = 'XYZ'; o.rotation_euler = (0, 0, math.radians(s * ang))
        fp = out_png + '_tmp.png'; sc.render.filepath = fp
        bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(fp); a = np.array(im.pixels[:]).reshape(im.size[1], im.size[0], 4)
        tiles.append(a); bpy.data.images.remove(im); os.remove(fp)
    g = np.concatenate(tiles, 1); img = bpy.data.images.new('pair', g.shape[1], g.shape[0])
    img.pixels = g.ravel(); img.filepath_raw = out_png; img.file_format = 'PNG'; img.save()


def diag_grid(out_png):
    """check picture (workbench): top row = parts in flat colours, doors closed (left side | right-rear 3/4);
    bottom row = textures, glass magenta, doors open 60 deg (left side | front-left 3/4)"""
    sc = bpy.context.scene; sc.render.engine = 'BLENDER_WORKBENCH'; sh = sc.display.shading
    sh.light = 'STUDIO'; sh.show_backface_culling = True
    for m in bpy.data.materials:
        if m.name.startswith('glass'):
            m.diffuse_color = (1, 0, 1, 1)
            if m.use_nodes:
                b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (1, 0, 1, 1)
    cols = {'body': (0.7, 0.7, 0.7, 1), 'door_FL': (0.2, 0.8, 0.2, 1), 'door_FR': (0.2, 0.6, 1, 1)}
    for o in sc.objects:
        o.color = cols.get(o.name, (1, 0, 1, 1) if 'glass' in o.name else (0.15, 0.15, 0.15, 1))
    sc.render.resolution_x, sc.render.resolution_y = 900, 560
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = 5.4
    tiles = []
    for d, ang, ct in (((-1, 0, 0.05), 60, 'TEXTURE'), ((-0.8, 1, 0.6), 60, 'TEXTURE'), ((-1, 0, 0.05), 0, 'OBJECT'), ((0.9, -0.7, 0.5), 0, 'OBJECT')):
        sh.color_type = ct
        for nm, s in (('door_FL', -1), ('door_FR', 1)):
            o = bpy.data.objects.get(nm)
            if o: o.rotation_mode = 'XYZ'; o.rotation_euler = (0, 0, math.radians(s * ang))
        look_at(cam, Vector((0, 0, 0.8)), d, 10)
        fp = out_png + '_tmp.png'; sc.render.filepath = fp; bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(fp); tiles.append(np.array(im.pixels[:]).reshape(im.size[1], im.size[0], 4))
        bpy.data.images.remove(im); os.remove(fp)
    g = np.concatenate([np.concatenate(tiles[:2], 1), np.concatenate(tiles[2:], 1)], 0)
    img = bpy.data.images.new('grid', g.shape[1], g.shape[0]); img.pixels = g.ravel()
    img.filepath_raw = out_png; img.file_format = 'PNG'; img.save()


def to_gltf(v):
    return [round(v.x, 4), round(v.z, 4), round(-v.y, 4)]


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    diag = None; preview = True; names = []
    i = 0
    while i < len(argv):
        a = argv[i]
        if a == '--diag': diag = argv[i + 1]; i += 2; continue
        if a == '--no-preview': preview = False
        else: names.append(a)
        i += 1
    names = names or list(CARS)
    report = {}
    jpath = os.path.join(PROPS, 'cars.json') if not diag else os.path.join(diag, 'cars.json')
    data = json.load(open(jpath)) if os.path.exists(jpath) else {}
    for key in names:
        cfg = CARS[key]
        orig = os.path.join(ORIG, cfg['dir'], key + '.glb')
        if not os.path.exists(orig):                      # first run: keep the untouched original
            os.makedirs(os.path.dirname(orig), exist_ok=True)
            shutil.copy2(os.path.join(PROPS, cfg['dir'], key + '.glb'), orig)
        out_glb = os.path.join(diag, key + '.glb') if diag else os.path.join(PROPS, cfg['dir'], key + '.glb')
        out, info = process(key, cfg, out_glb)
        chk = verify(key, out_glb, info)
        if diag:
            diag_grid(os.path.join(diag, f'diag_{key}.png'))
        elif preview:
            os.makedirs(PREV, exist_ok=True)
            reset(); bpy.ops.import_scene.gltf(filepath=out_glb); render_pair(os.path.join(PREV, key + '.png'))
        entry = dict(file=f"{cfg['dir']}/{key}.glb")
        for k in ('doorL', 'doorR'):
            dd = out[k]; entry[k] = dict(node=dd['node'], hinge=to_gltf(dd['hinge']), len=round(dd['len'], 3), open=dd['open'])
        entry['seat'] = to_gltf(out['seat']); entry['handleL'] = to_gltf(out['handleL']); entry['handleR'] = to_gltf(out['handleR'])
        entry['glass'] = out['glass']; entry['doorGlass'] = [g for g in chk['glass'] if g.startswith('door_')]
        data[key] = entry
        report[key] = dict(tris_before=info['before'], tris_after=chk['tris'], door_faces=info['door_faces'],
                           missing=chk['missing'], wheels_moved=chk['wheels_moved'], paint=chk['paint'], glass=chk['glass'],
                           bodies=chk['bodies'])
        print('CARDONE', key, json.dumps(report[key]))
    data = {k: data[k] for k in sorted(data)}
    with open(jpath, 'w') as f:
        f.write('{\n' + ',\n'.join(f'  {json.dumps(k)}: {json.dumps(v)}' for k, v in data.items()) + '\n}\n')
    rp = os.path.join(diag or os.path.join(ROOT, 'tools', 'models', 'cars_orig'), 'cars_doors_report.json')
    json.dump(report, open(rp, 'w'), indent=1)


if __name__ == '__main__':
    main()
