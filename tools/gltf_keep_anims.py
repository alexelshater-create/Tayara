"""Keep only some animations of a .gltf (+ .bin) and repack the binary without the dropped ones.
  python tools/gltf_keep_anims.py <scene.gltf> <name1,name2,...>
(The Sketchfab donkey carries 117 animations, 12 MB of them; the game uses three.)"""
import json, sys, os
p, keep = sys.argv[1], set(sys.argv[2].split(','))
g = json.load(open(p)); d = os.path.dirname(p)
g['animations'] = [a for a in g.get('animations', []) if a['name'] in keep]
# which accessors are still used
used = set()
def acc(i):
    if i is not None: used.add(i)
for m in g['meshes']:
    for pr in m['primitives']:
        for v in pr['attributes'].values(): acc(v)
        acc(pr.get('indices'))
        for t in pr.get('targets', []): [acc(v) for v in t.values()]
for s in g.get('skins', []): acc(s.get('inverseBindMatrices'))
for a in g['animations']:
    for s in a['samplers']: acc(s['input']); acc(s['output'])
# repack: one buffer, only the bufferViews of used accessors
old = open(os.path.join(d, g['buffers'][0]['uri']), 'rb').read()
# repack accessor by accessor (Sketchfab packs all the animations into a few shared bufferViews)
CS = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT2': 4, 'MAT3': 9, 'MAT4': 16}
amap, views, accs, out = {}, [], [], bytearray()
for i in sorted(used):
    a = dict(g['accessors'][i])
    if 'bufferView' in a:
        v = g['bufferViews'][a['bufferView']]; es = CS[a['componentType']] * NC[a['type']]; st = v.get('byteStride', 0)
        start = v.get('byteOffset', 0) + a.get('byteOffset', 0); n = (a['count'] - 1) * (st or es) + es
        while len(out) % 4: out.append(0)
        nv = {'buffer': 0, 'byteOffset': len(out), 'byteLength': n}
        if st: nv['byteStride'] = st
        if 'target' in v: nv['target'] = v['target']
        out += old[start: start + n]; a['bufferView'] = len(views); a.pop('byteOffset', None); views.append(nv)
    amap[i] = len(accs); accs.append(a)
def re(i): return amap[i] if i is not None else None
for m in g['meshes']:
    for pr in m['primitives']:
        pr['attributes'] = {k: re(v) for k, v in pr['attributes'].items()}
        if 'indices' in pr: pr['indices'] = re(pr['indices'])
        if 'targets' in pr: pr['targets'] = [{k: re(v) for k, v in t.items()} for t in pr['targets']]
for s in g.get('skins', []):
    if 'inverseBindMatrices' in s: s['inverseBindMatrices'] = re(s['inverseBindMatrices'])
for a in g['animations']:
    for s in a['samplers']: s['input'] = re(s['input']); s['output'] = re(s['output'])
# images stored in bufferViews would be lost: keep them as files (Sketchfab glTFs use files)
g['accessors'], g['bufferViews'] = accs, views
g['buffers'] = [{'uri': g['buffers'][0]['uri'], 'byteLength': len(out)}]
open(os.path.join(d, g['buffers'][0]['uri']), 'wb').write(out); json.dump(g, open(p, 'w'))
print('kept', [a['name'] for a in g['animations']], 'bin', len(old), '->', len(out))
