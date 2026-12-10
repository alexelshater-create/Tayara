// ================= stage 22: more of Alexandria's own vehicles — the city bus, the Datsun pickup (ربع نقل), the Isuzu van, the كارو =================
// (Sketchfab CC BY, credits in assets/props/sf6/CREDITS.md.) They join the traffic: the white bus and the vans on the
// big roads, the pickups everywhere, and in the old quarters' side streets a wooden cart pulled by a real, walking donkey.
// The parked cars get a few pickups and vans too. Any of them can be taken, like the cars (not the كارو: you'd steal a donkey).
const V22 = { donkey: null, karos: [] };
await (async () => {
  try {
    const { GLTFLoader } = await import('three/addons/GLTFLoader.js'); const ld = new GLTFLoader();
    const names = ['bus', 'pickup', 'elf', 'cart'];
    const got = await Promise.all(names.map(n => ld.loadAsync(`assets/props/sf6/${n}.glb`).catch(() => null)));
    got.forEach((g, i) => { if (!g) return; g.scene.updateMatrixWorld(true); const parts = [];
      g.scene.traverse(o => { if (!o.isMesh) return; const geo = o.geometry.clone(); geo.applyMatrix4(o.matrixWorld); for (const m of (Array.isArray(o.material) ? o.material : [o.material])){ m.side = THREE.FrontSide; if (m.map) m.map.anisotropy = 4; } parts.push({ name: o.name, geo, mat: o.material }); });
      SFM[names[i]] = parts; });
    const d = await ld.loadAsync('assets/props/animals/donkey/scene.gltf').catch(() => null);
    if (d){ const clips = {}; for (const a of d.animations){ if (a.name === 'H_Walk') clips.walk = a; if (a.name === 'H_Idle_01') clips.idle = a; if (a.name === 'H_Trot') clips.trot = a; if (a.name === 'H_Idle_02_HeadShake') clips.shake = a; }
      // its size from the posed body
      const probe = animalClone(d.scene), mx = new THREE.AnimationMixer(probe); if (clips.idle){ mx.clipAction(clips.idle).play(); mx.update(0); } probe.updateMatrixWorld(true);
      const box = new THREE.Box3(), v = new THREE.Vector3(); probe.traverse(o => { if (!o.isSkinnedMesh) return; const P = o.geometry.attributes.position; for (let i = 0; i < P.count; i += 3){ v.fromBufferAttribute(P, i); o.applyBoneTransform(i, v); v.applyMatrix4(o.matrixWorld); box.expandByPoint(v); } });
      const sz = box.getSize(new THREE.Vector3()), k = 1.25 / sz.y, c = box.getCenter(new THREE.Vector3());   // a donkey stands about 1.25 m at the ears
      V22.donkey = { scene: d.scene, clips, k, off: new THREE.Vector3(-c.x * k, -box.min.y * k, -c.z * k), long: sz.z >= sz.x ? 'z' : 'x' }; }
  } catch (e){ console.warn('vehicles22', e); }
})();
// ---------- the traffic: some of the cars become buses, pickups and vans ----------
const V22_PAINT = ['#b3121f', '#1f4fa8', '#e8e4da', '#2e7d32', '#c9b48a', '#5a5f66'];
function v22Skin(c, model){
  if (!SFM[model] || typeof sfReskin !== 'function') return false;
  if (!sfReskin({ mesh: c }, model, model === 'pickup' ? pick(V22_PAINT) : null)) return false;
  const u = c.userData; u.kind = model === 'bus' ? 'bus' : 'car'; u.model22 = model;
  if (model === 'bus'){ u.base = 7 + Math.random() * 2; u.len = 5.6; } else if (model === 'elf'){ u.base = Math.min(u.base || 10, 10); u.len = 2.8; }
  return true;
}
// a كارو: the cart and the donkey in its shafts
function makeKaro(c){
  if (!SFM.cart || !V22.donkey) return false;
  for (const ch of c.children) ch.visible = false;
  const cart = sfGroup('cart'); c.add(cart);   // (its shafts point forward, +z)
  const D = V22.donkey, inner = animalClone(D.scene); inner.scale.setScalar(D.k); inner.position.copy(D.off);
  if (D.long === 'x') inner.rotation.y = -Math.PI / 2;
  const dg = new THREE.Group(); dg.add(inner); dg.position.set(0, 0, 1.8); c.add(dg);
  const mixer = new THREE.AnimationMixer(inner), walk = D.clips.walk && mixer.clipAction(D.clips.walk), idle = D.clips.idle && mixer.clipAction(D.clips.idle);
  if (walk) walk.play();
  const K = { c, mixer, walk, idle, cur: walk }; V22.karos.push(K);
  const u = c.userData; u.kind = 'karo'; u.base = 1.6 + Math.random() * .5; u.len = 2.4; c.userData.sf = 'karo';
  return true;
}
function v22Traffic(){
  if (V22.done || typeof traffic === 'undefined' || !traffic.length) return; V22.done = true;
  let nb = 0, np = 0, ne = 0, nk = 0;
  traffic.forEach((c, i) => { const u = c.userData; if (!u || c.userData.model22) return;
    if (u.kind === 'tuk' && nk < (LOW ? 1 : 3) && i % 2 === 0){ if (makeKaro(c)) nk++; return; }
    if (u.kind !== 'car') return;
    if (nb < 1 && i % 9 === 4){ if (v22Skin(c, 'bus')) nb++; return; }
    if (np < 4 && i % 4 === 1){ if (v22Skin(c, 'pickup')) np++; return; }
    if (ne < 3 && i % 5 === 3){ if (v22Skin(c, 'elf')) ne++; return; }
  });
  // parked: a few pickups and vans among the cars
  let k = 0; for (const v of vehicles) if (v.cityParked && v.type === 'car' && v.mesh.userData.sf && k < 10){ if ((k++ % 3) === 0) continue; if (sfReskin(v, k % 2 ? 'pickup' : 'elf', k % 2 ? pick(V22_PAINT) : null)) v.model22 = true; }
  V22.counts = { bus: nb, pickup: np, elf: ne, karo: nk };
}
// the كارو keeps to the old quarters' side streets, like the tuk-tuks
{ const _ts = trafficSpawn; trafficSpawn = function(c, ...a){ const u = c.userData, was = u.kind; if (was === 'karo') u.kind = 'tuk'; const r = _ts(c, ...a); u.kind = was; return r; }; }
{ const _ct = typeof carjackTarget === 'function' ? carjackTarget : null; if (_ct) carjackTarget = function(p){ const c = _ct(p); return c && c.userData.kind === 'karo' ? null : c; }; }
// a taken bus is long: its collision circles follow it
{ const _cj3 = carjack; carjack = function(c){ const was = c.userData.model22; _cj3(c); const v = hero.veh; if (v && was === 'bus'){ v.circles = [[4.2, 1.4], [1.4, 1.4], [-1.4, 1.4], [-4.2, 1.4]]; v.max = 16; v.turn = 1.2; } }; }
// the donkeys walk (and stand when the cart stops)
{ const _ucv = updateCamera; updateCamera = function(dt){
    if (!V22.done && V22.donkey && SFM.bus) v22Traffic();
    for (const K of V22.karos){ const c = K.c; if (!c.visible || c.position.distanceTo(hero.pos) > 70) continue; const sp = c.userData.speed || 0;
      if (sp < .2 && K.cur !== K.idle && K.idle){ K.idle.reset().play(); K.cur.crossFadeTo(K.idle, .4, false); K.cur = K.idle; }
      else if (sp >= .2 && K.cur !== K.walk && K.walk){ K.walk.reset().play(); K.cur.crossFadeTo(K.walk, .4, false); K.cur = K.walk; }
      if (K.walk) K.walk.timeScale = clamp(sp / 1.5, .6, 1.6); K.mixer.update(dt); }
    _ucv(dt); }; }
window.V22 = V22;
window.__v22 = { traffic: typeof traffic !== 'undefined' ? traffic : [] };
