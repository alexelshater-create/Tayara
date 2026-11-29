// ================= stage 21: cars (2) — glass that breaks on the car itself =================
// The cars now have their own glass pieces (tools/cars_doors.py names them glass_front / glass_back / glass_side_L/R /
// the door windows). A crack is drawn ON that piece (its shape, its slope), not on a flat card floating next to it;
// a window that goes is gone: you see into the car, and little bits of glass fly and stay sparkling on the road.
const crackGlassTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  g.fillStyle = 'rgba(30,40,48,.42)'; g.fillRect(0, 0, 512, 512);
  const ox = 200 + Math.random() * 110, oy = 190 + Math.random() * 120;
  g.strokeStyle = 'rgba(240,248,255,.9)';
  for (let i = 0; i < 22; i++){ const a = i / 22 * Math.PI * 2 + Math.random() * .25; let x = ox, y = oy; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x, y);
    for (let s = 0; s < 9; s++){ x += Math.cos(a + (Math.random() - .5) * .6) * (26 + Math.random() * 20); y += Math.sin(a + (Math.random() - .5) * .6) * (26 + Math.random() * 20); g.lineTo(x, y); } g.stroke(); }
  g.lineWidth = 1.1; for (let r = 22; r < 330; r += 30 + Math.random() * 18){ g.beginPath(); for (let i = 0; i <= 22; i++){ const a = i / 22 * Math.PI * 2, rr = r * (.8 + Math.random() * .4), x = ox + Math.cos(a) * rr, y = oy + Math.sin(a) * rr; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
  g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(ox, oy, 13, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const crackedGlassMat = new THREE.MeshStandardMaterial({ map: crackGlassTex, transparent: true, roughness: .15, metalness: .3, depthWrite: false, side: THREE.DoubleSide });
// the car's own windows, by place: front / back / side (driver, the car's +x) / side2
function carGlassParts(v){
  if (v._glass !== undefined) return v._glass;
  const G = {}; v.mesh.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(v.mesh.matrixWorld).invert(), c = new THREE.Vector3(), M = new THREE.Matrix4();
  v.mesh.traverse(o => {
    if (!o.isMesh || !/glass|window/i.test(o.name)) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); o.geometry.boundingBox.getCenter(c); c.applyMatrix4(M.multiplyMatrices(inv, o.matrixWorld));
    const n = o.name.toLowerCase(), where = /front|wind/.test(n) ? 'front' : /back|rear/.test(n) ? 'back' : Math.abs(c.z) > 1.1 && Math.abs(c.x) < .45 ? (c.z > 0 ? 'front' : 'back') : c.x > 0 ? 'side' : 'side2';
    (G[where] || (G[where] = [])).push(o);
  });
  v._glass = Object.keys(G).length ? G : null; return v._glass;
}
// planar UVs over the piece so the crack picture sits on the glass whatever the model's own UVs are
function glassUV(geo){
  const g = geo.clone(); g.computeBoundingBox(); const b = g.boundingBox, e = new THREE.Vector3().subVectors(b.max, b.min);
  const ax = [[e.x, 'x'], [e.y, 'y'], [e.z, 'z']].sort((a, b2) => b2[0] - a[0]), A = ax[0][1], B = ax[1][1], P = g.attributes.position, uv = new Float32Array(P.count * 2);
  const get = { x: i => P.getX(i), y: i => P.getY(i), z: i => P.getZ(i) };
  for (let i = 0; i < P.count; i++){ uv[i * 2] = (get[A](i) - b.min[A]) / (e[A] || 1); uv[i * 2 + 1] = (get[B](i) - b.min[B]) / (e[B] || 1); }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
{ const _cg = crackGlass; crackGlass = function(v, where, out){
  const G = carGlassParts(v), L = G && (G[where] || ((where === 'side' || where === 'side2') ? G[where === 'side' ? 'side2' : 'side'] : null));
  if (!L){ _cg(v, where, out); return; }
  v.glass = v.glass || {}; if (v.glass[where] === 'out') return;
  if (!out){
    if (v.glass[where] === 'cracked') return; v.glass[where] = 'cracked';
    for (const m of L){ if (!m.userData.glass0) m.userData.glass0 = { geo: m.geometry, mat: m.material }; m.geometry = glassUV(m.userData.glass0.geo); m.material = crackedGlassMat; }
    playS('glass', .45, 1.4); return;
  }
  v.glass[where] = 'out';
  const p = new THREE.Vector3(), dir = where === 'front' ? carFwd(v) : where === 'back' ? carFwd(v).negate() : carLeft(v).multiplyScalar(where === 'side' ? 1 : -1);
  for (const m of L){ if (!m.userData.glass0) m.userData.glass0 = { geo: m.geometry, mat: m.material }; m.visible = false; m.getWorldPosition(p); glassShatter(p, dir, where === 'front' || where === 'back' ? 34 : 22); }
}; }
// a car that is repaired / respawned gets its windows back
function carGlassFix(v){ const G = v && v._glass; if (!G) return; for (const k in G) for (const m of G[k]){ const o = m.userData.glass0; if (o){ if (m.geometry !== o.geo) m.geometry.dispose(); m.geometry = o.geo; m.material = o.mat; } m.visible = true; } if (v.glass) v.glass = {}; }
// little bits of glass: fly out, bounce, and lie on the road glinting until they fade
const SHARDS = { n: 240, i: 0, list: [] };
SHARDS.mesh = (() => {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, .035, 0, .012, .012, 0, .04, -.02, 0, .02], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals();
  const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0xcfe6ee, roughness: .05, metalness: .6, transparent: true, opacity: .85, side: THREE.DoubleSide }), SHARDS.n);
  m.count = 0; m.frustumCulled = false; m.userData.fx = true; scene.add(m); return m;
})();
function glassShatter(p, dir, n){
  for (let k = 0; k < n; k++){
    const s = SHARDS.list[SHARDS.i] || (SHARDS.list[SHARDS.i] = { p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), s: 1, life: 0 });
    s.p.set(p.x + (Math.random() - .5) * .6, p.y + (Math.random() - .5) * .25, p.z + (Math.random() - .5) * .6);
    const sp = 1.2 + Math.random() * 2.6; s.v.set(dir.x * sp + (Math.random() - .5) * 1.6, .6 + Math.random() * 1.8, dir.z * sp + (Math.random() - .5) * 1.6);
    s.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); s.w.set((Math.random() - .5) * 20, (Math.random() - .5) * 20, (Math.random() - .5) * 20);
    s.s = .5 + Math.random() * 1.3; s.life = 25 + Math.random() * 10; s.rest = false;
    SHARDS.i = (SHARDS.i + 1) % SHARDS.n;
  }
  SHARDS.mesh.count = SHARDS.list.length;
}
const _shM = new THREE.Matrix4(), _shQ = new THREE.Quaternion(), _shS = new THREE.Vector3();
function shardsUpdate(dt){
  const L = SHARDS.list; if (!L.length) return; let any = false;
  for (let i = 0; i < L.length; i++){ const s = L[i];
    if (s.life > 0){ s.life -= dt; any = true;
      if (!s.rest){ s.v.y -= 9.8 * dt; s.p.addScaledVector(s.v, dt); s.r.x += s.w.x * dt; s.r.y += s.w.y * dt; s.r.z += s.w.z * dt;
        const gy = groundY(s.p.x, s.p.z) + .006; if (s.p.y < gy){ s.p.y = gy; if (Math.abs(s.v.y) > 1.2){ s.v.y *= -.25; s.v.x *= .4; s.v.z *= .4; } else { s.rest = true; s.r.x = 0; s.r.z = 0; } } }
    }
    const k = s.life > 0 ? Math.min(1, s.life / 3) * s.s : 0; _shS.set(k, k, k); _shQ.setFromEuler(s.r); _shM.compose(s.p, _shQ, _shS); SHARDS.mesh.setMatrixAt(i, _shM);
  }
  SHARDS.mesh.instanceMatrix.needsUpdate = true; if (!any){ SHARDS.list.length = 0; SHARDS.mesh.count = 0; SHARDS.i = 0; }
}
{ const _cu2 = carAnimUpdate; carAnimUpdate = function(dt){ _cu2(dt); shardsUpdate(dt); }; }
window.carGlassParts = carGlassParts; window.glassShatter = glassShatter;
