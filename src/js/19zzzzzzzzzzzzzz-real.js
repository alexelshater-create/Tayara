// ================= the box sweep (after stage 21): real models where the city still had boxes =================
// New models: assets/props/sf4 (Sketchfab CC BY: container, launch, police helicopter, bus shelter, fridge, clothes rack,
// glass counter — credits in assets/props/sf4/CREDITS.md) and more Poly Haven props (CC0, assets/props/ph). Loaded here
// into SFM like the other real models; then every place that was still drawn from boxes gets them (the old pieces are
// tagged 'box:…' where they are made and hidden here, or their spots are collected and filled here).
const REAL = { ph: ['plastic-monobloc-chair-01', 'metal-trash-can', 'trashbag', 'plastic-crate-01', 'wooden-crate-01', 'wooden-crate-02', 'cardboard-box-01', 'old-tyre', 'barrel-01', 'barrel-02',
    'round-wooden-table-01', 'round-wooden-table-02', 'concrete-road-barrier', 'lifebuoy', 'wicker-basket-01', 'bananas', 'lemon', 'yellow-onion', 'food-apple-01', 'food-pomegranate-01',
    'television-02', 'brass-pot-01', 'tea-set-01', 'jug-01', 'electric-stove', 'pot-enamel-01', 'wooden-cutting-board', 'worn-metal-rack', 'painted-wooden-cabinet', 'drawer-cabinet', 'armchair-01'],
  sf4: ['container', 'launch', 'heli', 'shelter', 'fridge', 'clothesrack', 'glasscounter'],
  // the Sketchfab ones come in their makers' sizes: the real length of each (m, longest side)
  len: { launch: 6.2, fridge: 1.75, clothesrack: 1.6, glasscounter: 2.2 } };
await (async () => {
  try {
    const { GLTFLoader } = await import('three/addons/GLTFLoader.js'); const ld = new GLTFLoader();
    const list = [...REAL.ph.map(n => ['ph', n]), ...REAL.sf4.map(n => ['sf4', n])];
    // props that stand in dozens (crates, tyres, chairs…) use a light copy (tools/decimate_glb.py → <name>-lo.glb)
    const LO = new Set(['wooden-crate-01', 'wooden-crate-02', 'cardboard-box-01', 'old-tyre', 'plastic-crate-01', 'plastic-monobloc-chair-01', 'worn-metal-rack', 'barrel-01', 'barrel-02', 'round-wooden-table-02', 'bananas', 'metal-trash-can']);
    const got = await Promise.all(list.map(([d, n]) => ld.loadAsync(`assets/props/${d}/${n}${d === 'ph' && LO.has(n) ? '-lo' : ''}.glb`).catch(() => ld.loadAsync(`assets/props/${d}/${n}.glb`).catch(() => null))));
    got.forEach((g, i) => {
      if (!g) return; const [d, n] = list[i]; g.scene.updateMatrixWorld(true);
      const parts = []; g.scene.traverse(o => { if (!o.isMesh) return; const geo = o.geometry.clone(); geo.applyMatrix4(o.matrixWorld); for (const m of (Array.isArray(o.material) ? o.material : [o.material])){ if (m.map) m.map.anisotropy = 4; } parts.push({ name: o.name, geo, mat: o.material }); });
      const L = REAL.len[n]; if (L){ const b = new THREE.Box3(); for (const p of parts){ p.geo.computeBoundingBox(); b.union(p.geo.boundingBox); } const s = b.getSize(new THREE.Vector3()), k = L / Math.max(s.x, s.y, s.z); for (const p of parts){ p.geo.scale(k, k, k); } }
      SFM[(d === 'ph' ? 'ph:' : '') + n] = parts;
    });
  } catch (e){ console.warn('real models', e); }
})();
const realGroup = (name, s = 1) => { const g = sfGroup(name); if (g && s !== 1) g.scale.setScalar(s); return g; };
const hideBox = name => { let n = 0; scene.traverse(o => { if (o.name === name){ o.visible = false; n++; } }); return n; };

// ---------- the market round the «السوق» block: real fruit-and-veg carts, clothes racks for the clothes stalls ----------
if (typeof stallLists !== 'undefined' && SFM['fruit-veg-cart'] && SFM.clothesrack){
  const map = {};
  stallLists.forEach((list, i) => { for (const p of list) sfPush(map, i === 2 ? 'clothesrack' : 'fruit-veg-cart', p.x, .15, p.z, (p.ry || 0) + Math.PI); hideBox('box:stall' + i); });
  const g = new THREE.Group(); sfFlush(g, map); scene.add(g);
}
// ---------- Shams's workshop yard: real tyre stacks and oil drums ----------
if (typeof tireList !== 'undefined' && SFM['ph:old-tyre']){
  const map = {};
  for (const p of tireList){ const n = 3 + ((p.x * 7 + p.z * 3) & 1); for (let i = 0; i < n; i++) sfPush(map, 'ph:old-tyre', p.x + (i % 2) * .03, .15 + .3 + i * .16, p.z, i * .7); }
  // the tyre model stands on its edge: lay each one flat
  const g = new THREE.Group(); sfFlush(g, map); g.traverse(o => { if (o.isInstancedMesh){ const M = new THREE.Matrix4(), R = new THREE.Matrix4().makeRotationX(Math.PI / 2); for (let i = 0; i < o.count; i++){ o.getMatrixAt(i, M); M.multiply(R); o.setMatrixAt(i, M); } o.instanceMatrix.needsUpdate = true; o.computeBoundingSphere(); } }); scene.add(g);
  hideBox('box:tires');
}
if (typeof drumList !== 'undefined' && SFM['ph:barrel-01']){ const map = {}; drumList.forEach((p, i) => sfPush(map, i % 2 ? 'ph:barrel-01' : 'ph:barrel-02', p.x, .15, p.z, i)); const g = new THREE.Group(); sfFlush(g, map); scene.add(g); hideBox('box:drums'); }
// ---------- Azzouz's pavement tables: real round café tables ----------
if (typeof outTables !== 'undefined' && SFM['ph:round-wooden-table-02']){ const map = {}; outTables.forEach((p, i) => (map['ph:round-wooden-table-02'] = map['ph:round-wooden-table-02'] || []).push([p.x, .15, p.z, i, .62])); const g = new THREE.Group(); sfFlush(g, map); scene.add(g); hideBox('box:tables'); }
// ---------- the trees of the old blocks (the wedding square…): like the city's trees — the real model near you, a light one far ----------
if (typeof treeList !== 'undefined' && treeList.length && typeof TREES !== 'undefined'){
  const cells = new Map(); for (const t of treeList){ const k = Math.floor(t.x / 64) * 1000 + Math.floor(t.z / 64); (cells.get(k) || cells.set(k, []).get(k)).push(t); }
  const nearName = SFM['ficus-tree'] ? 'ficus-tree' : SFM.ficus ? 'ficus' : SFM['mediterranean-tree'] ? 'mediterranean-tree' : null;
  for (const list of cells.values()){
    const holder = new THREE.Group(); scene.add(holder);
    const far = sfInstGeo(TREES.far.tree, TREES.mat, list.map((t, i) => [t.x, .15, t.z, i * 2.1, t.s * .8])); holder.add(far);
    const near = new THREE.Group(); if (nearName){ const map = {}; list.forEach((t, i) => (map[nearName] = map[nearName] || []).push([t.x, .15, t.z, i * 2.1, t.s])); sfFlush(near, map); holder.add(near); }
    let cx = 0, cz = 0; for (const t of list){ cx += t.x; cz += t.z; } cx /= list.length; cz /= list.length;
    TREES.groups.push({ far, near: near.children.length ? near : null, c: [cx, cz], grp: holder });
  }
  hideBox('box:trunks'); hideBox('box:leaves');
}
function sfInstGeo(geo, mat, list){ const im = new THREE.InstancedMesh(geo, mat, list.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3();
  list.forEach(([x, y, z, r, s], i) => { Q.setFromAxisAngle(Y, r); M.compose(P.set(x, y, z), Q, S.set(s, s, s)); im.setMatrixAt(i, M); }); im.castShadow = !LOW; im.computeBoundingSphere(); return im; }
// ---------- the café: a real counter (النصبة), the real foul cart ----------
if (SFM['shop-counter'] && typeof SPOT !== 'undefined'){ const g = realGroup('shop-counter'); if (g){ g.position.set(SPOT.counter.x, .15, SPOT.counter.z); g.rotation.y = Math.PI; scene.add(g); hideBox('box:counter'); } }
if (SFM['foul-cart'] && typeof SPOT !== 'undefined'){ const g = realGroup('foul-cart'); if (g){ g.position.set(SPOT.cart.x, .15, SPOT.cart.z); g.rotation.y = Math.PI; scene.add(g); hideBox('box:foulcart'); hideBox('box:foulumb'); } }
// ---------- the harbour: real crates in the warehouse, real containers on the quay ----------
if (typeof PORT_BOX !== 'undefined'){
  const map = {}, boxes = [];
  const P = (n, x, y, z, r, s) => (map[n] = map[n] || []).push([x, y, z, r, s]);
  for (const [x, z, i] of PORT_BOX.crates){ if (SFM['ph:wooden-crate-01']){   // stacks of big crates (the model is a 0.6 m crate: shown at 1.1–1.3 m)
      const n1 = i % 2 ? 'ph:wooden-crate-01' : 'ph:wooden-crate-02', n2 = i % 2 ? 'ph:wooden-crate-02' : 'ph:wooden-crate-01', h = 1.25;
      P(n1, x - .6, .15, z - .6, i * .2, 2); P(n2, x + .6, .15, z - .5, i * .3 + .1, 2); P(n2, x - .5, .15, z + .65, i * .5, 2); if (i % 2) P(n1, x - .55, .15 + h, z - .55, i, 2); if (i % 3 === 0) P('ph:cardboard-box-01', x + .6, .15 + h, z - .4, i, 1.4); } else boxes.push(['crate', x, z, i]); }
  for (const [x, z, two] of PORT_BOX.cont){ if (SFM.container){ (map.container = map.container || []).push([x, .15, z, Math.PI / 2 * (x > 0 ? 1 : -1) + (two ? 0 : .02), 1]); if (two) map.container.push([x + .1, .15 + 2.95, z, Math.PI / 2, 1]); } else boxes.push(['cont', x, z, two]); }
  // the containers in the shipping lines' colours
  if (map.container && SFM.container){ const cols = [0xb03a2e, 0x1f5fa8, 0x2e7d32, 0xc68a17, 0x6d4c41]; map.container.forEach((c, i) => { const nm = 'container#' + (i % cols.length); if (!SFM[nm]) SFM[nm] = SFM.container.map(p => ({ ...p, mat: (() => { const m = p.mat.clone(); m.color = new THREE.Color(cols[i % cols.length]).lerp(new THREE.Color(0xffffff), .35); return m; })() })); (map[nm] = map[nm] || []).push(c); }); delete map.container; }
  const g = new THREE.Group(); sfFlush(g, map); scene.add(g);
  // (only if a model did not load: the old boxes, so the harbour is never empty)
  if (boxes.length){ const p = []; for (const [k, x, z, i] of boxes){ if (k === 'crate') box(p, 1.8, 1.2, 1.8, x, .75, z, '#8a6a3a'); else box(p, 6, 2.6, 2.5, x, 1.45, z, '#c0392b'); } scene.add(new THREE.Mesh(mergeGeometries(p), arMat)); }
}
// ---------- the launches at the pier (and Shams's): a real wooden motor launch ----------
function launchSkin(g, tint){
  if (!SFM.launch || !g || g.userData.real) return; for (const c of g.children) c.visible = false;
  const m = realGroup('launch'); m.position.y = .55; g.add(m); g.userData.real = true;
  if (tint) m.traverse(o => { if (o.isMesh){ o.material = o.material.clone(); o.material.color.lerp(new THREE.Color(tint), .25); } });
}
{ const _ml = makeLaunch; makeLaunch = function(color){ const g = _ml(color); launchSkin(g, color); return g; }; }
if (typeof launches !== 'undefined') for (const v of launches) launchSkin(v.mesh, null);
if (typeof shamsLaunch !== 'undefined') launchSkin(shamsLaunch, '#212121');
// ---------- the police helicopter ----------
{ const _hm = heliMake; heliMake = function(){ const g = _hm(); if (SFM.heli && g){ const body = g.children[0]; if (body && body.isMesh) body.visible = false; const m = realGroup('heli'); if (m){ m.position.y = -1.1; g.add(m); } } return g; }; }
// ---------- the «موقف» stops: a real bus shelter instead of the blue box roof and bench ----------
if (typeof STOPS !== 'undefined' && SFM.shelter) for (const s of STOPS){ if (!s.g) continue; const [pole, sg, roof, bench] = s.g.children; if (roof) roof.visible = false; if (bench) bench.visible = false; const m = realGroup('shelter'); if (m){ m.position.set(1.6, 0, -.1); m.rotation.y = Math.PI / 2; s.g.add(m); } }
// ---------- طيارة's room, level 3: the real split AC on the wall and an old fridge in the corner ----------
if (typeof lvlGroups !== 'undefined' && lvlGroups[3]){
  const L3 = lvlGroups[3], old = L3.children.find(c => c.name === 'box:room3');
  if (old && SFM['ac-unit'] && SFM.fridge){ old.visible = false;
    const ac = realGroup('ac-unit'); ac.position.set(-.5, 2.3, -2.85); L3.add(ac);
    const fr = realGroup('fridge'); fr.position.set(2.85, 0, 1.8); fr.rotation.y = -Math.PI / 2; L3.add(fr); }
}
// ---------- the corniche hantour (the ride): the real carriage and horse ----------
SF3_READY.then(() => { if (typeof HANTOUR !== 'undefined' && HANTOUR.g && SFM.hantour){ const m = sfGroup('hantour'); if (m){ for (const c of HANTOUR.g.children) c.visible = false; m.rotation.y = Math.PI; HANTOUR.g.add(m); } } });
// (the wedding and the gas depot are made in 20-story.js, after this file: done once everything has loaded)
const realLate = () => { try { WED_CHAIRS; GAS; } catch (e){ setTimeout(realLate, 300); return; }   // 20-story.js has not run yet: wait
// ---------- the wedding: real plastic chairs in rows (red and white) ----------
if (typeof WED_CHAIRS !== 'undefined' && typeof wedding !== 'undefined'){
  if (SFM['ph:plastic-monobloc-chair-01']){
    const red = SFM['ph:plastic-monobloc-chair-01'].map(p => ({ ...p, mat: (() => { const m = p.mat.clone(); m.color = new THREE.Color(0xc9302c); return m; })() }));
    SFM['ph:chair-red'] = red; const map = {}; for (const [x, z, w] of WED_CHAIRS) sfPush(map, w ? 'ph:plastic-monobloc-chair-01' : 'ph:chair-red', x, .15, z, Math.PI);
    const g = new THREE.Group(); sfFlush(g, map); wedding.add(g);
  } else { const p = []; for (const [x, z, w] of WED_CHAIRS) box(p, .44, .5, .44, x, .25, z, w ? '#f2f0ea' : '#c9302c'); wedding.add(new THREE.Mesh(mergeGeometries(p), arMat)); }
}
// ---------- the gas depot: real butane cylinders (the one you carry, too) ----------
if (typeof GAS !== 'undefined' && SFM['butane-cylinder']){
  if (GAS.depot){ let i = 0; for (const c of GAS.depot.children.slice()) if (c.name === 'box:gas'){ c.visible = false; const m = sfGroup('butane-cylinder', 0); m.position.copy(c.position); m.position.y = 0; m.rotation.y = i++ * 1.3; GAS.depot.add(m); } }
  if (GAS.carry){ for (const c of GAS.carry.children) c.visible = false; const m = sfGroup('butane-cylinder'); m.position.y = -.31; GAS.carry.add(m); }
}
};
setTimeout(realLate, 0);
window.REAL = REAL;

// ---------- what stands outside the shops (19zzzzz-shopfronts.js): real chairs, tables, crates, counters, racks ----------
{ const _sf = shopFront; const R = (n, x, y, z, ry = 0, s = 1) => { const m = realGroup(n, s); if (m){ m.position.set(x, y, z); m.rotation.y = ry; } return m; };
  shopFront = function(k){
    const real = n => !!SFM[n];
    if (k === 'cafe' && real('ph:plastic-monobloc-chair-01') && real('ph:round-wooden-table-02')){
      const g = new THREE.Group();
      for (let t = 0; t < 2; t++){ const tx = -1 + t * 2; g.add(R('ph:round-wooden-table-02', tx, 0, 1.3, t, .55)); for (const s of [-1, 1]) g.add(R('ph:plastic-monobloc-chair-01', tx + s * .62, 0, 1.3, -s * Math.PI / 2 + (Math.random() - .5) * .4)); }
      return g;
    }
    const g = _sf(k); if (!g) return g;
    // swap the drawn boxes of this front for real ones (the rest — meat, fish, bread, canes — stays: those are shapes, not boxes)
    const drop = o => { o.visible = false; };
    if ((k === 'fish' || k === 'market') && real('ph:plastic-crate-01')){
      for (const c of g.children) if (c.geometry === SFRG.crateG) drop(c);
      const n = k === 'fish' ? 2 : 4; for (let i = 0; i < n; i++){ const x = k === 'fish' ? 1.3 : -.9 + (i % 2) * .55, y = k === 'fish' ? i * .26 : Math.floor(i / 2) * .26, z = k === 'fish' ? .5 : .45; g.add(R('ph:plastic-crate-01', x, y, z, (i % 2) * .1, 1.25)); }
      if (k === 'market' && real('ph:bananas')){ g.add(R('ph:bananas', -.62, .55, .45, .3)); if (real('ph:wicker-basket-01')) g.add(R('ph:wicker-basket-01', .3, 0, 1.0, .2)); }
    }
    if (k === 'food' && real('shop-counter')){ for (const c of g.children) if (c.geometry && c.geometry.type === 'BoxGeometry') drop(c); g.add(R('shop-counter', 0, 0, .6, Math.PI)); }
    if ((k === 'bakery' || k === 'sweets') && real('ph:worn-metal-rack')){ for (const c of g.children) if (c.geometry && c.geometry.type === 'BoxGeometry') drop(c); for (const c of g.children) if (c.geometry === SFRG.leg) drop(c); g.add(R('ph:worn-metal-rack', 0, 0, .35, 0, .9)); }
    return g;
  };
}

// ---------- the things you can pick up and fight with: a real red plastic chair; a metal bin and a glass bottle turned on a lathe ----------
{ const _pm = propMesh; const V = THREE.Vector2;
  const binGeo = (() => { const g = new THREE.LatheGeometry([new V(0, 0), new V(.19, 0), new V(.2, .03), new V(.2, .2), new V(.215, .22), new V(.2, .24), new V(.21, .44), new V(.225, .46), new V(.21, .48), new V(.225, .6), new V(.235, .62), new V(.24, .64), new V(.2, .64), new V(.2, .05), new V(0, .05)], 18); return g; })();
  const binMat = new THREE.MeshStandardMaterial({ color: 0x8a949c, metalness: .7, roughness: .45, side: THREE.DoubleSide });
  const botGeo = (() => new THREE.LatheGeometry([new V(0, 0), new V(.042, 0), new V(.045, .01), new V(.045, .15), new V(.04, .19), new V(.017, .24), new V(.015, .3), new V(.018, .305), new V(.016, .31), new V(0, .31)], 14))();
  const botMat = new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: .08, metalness: .2, transparent: true, opacity: .82 });   // (no 'transmission': it draws the whole scene twice)
  propMesh = function(kind){
    if (kind === 'chair' && SFM['ph:plastic-monobloc-chair-01']){ if (!SFM['ph:chair-red']) SFM['ph:chair-red'] = SFM['ph:plastic-monobloc-chair-01'].map(p => ({ ...p, mat: (() => { const m = p.mat.clone(); m.color = new THREE.Color(0xc9302c); return m; })() })); return realGroup('ph:chair-red'); }
    if (kind === 'bin'){ const m = new THREE.Mesh(binGeo, binMat); m.castShadow = true; return m; }
    if (kind === 'bottle'){ const m = new THREE.Mesh(botGeo, botMat); m.castShadow = true; return m; }
    return _pm(kind);
  };
  // the ones already lying about
  if (typeof PROPS !== 'undefined') for (const pr of PROPS){ if (pr.kind === 'stick') continue; const n = propMesh(pr.kind); n.position.copy(pr.m.position); n.rotation.y = pr.m.rotation.y; n.visible = pr.m.visible; scene.remove(pr.m); scene.add(n); pr.m = n; }
}

// ---------- the pigeon loft's birds (19g-activities.js): the real pigeon, flapping, instead of a ball with two card wings ----------
{ let done = false; const mixers = [];
  const _up = updatePigeons; updatePigeons = function(dt, t){ _up(dt, t);
    if (!done && typeof ANML !== 'undefined' && ANML.ready && ANML.M.pigeon && typeof pigeons !== 'undefined'){ done = true;
      for (const p of pigeons){ const b = animalMake('pigeon'); if (!b) break; scene.remove(b.g); for (const c of p.g.children) c.visible = false; b.g.scale.setScalar(1 / (p.g.scale.x || 1)); p.g.add(b.g); animalPlay(b, 'fly', 0, .9 + Math.random() * .3); b.mixer.setTime(Math.random()); p.bird = b; mixers.push(b); } }
    for (const b of mixers){ const p = pigeons.find(q => q.bird === b); if (!p) continue; const flying = p.state === 'circle' || p.state === 'fly'; animalPlay(b, flying ? 'fly' : 'idle', .3); if (p.g.visible && p.g.position.distanceTo(hero.pos) < 60) b.mixer.update(dt); }
  };
}

// ---------- the clothes shop: shirts that are shirt-shaped (collar, sleeves, a hem), hung on their rails ----------
if (typeof IT !== 'undefined'){
  const s = new THREE.Shape(); s.moveTo(-.1, .37); s.lineTo(-.24, .33); s.lineTo(-.4, .18); s.lineTo(-.33, .08); s.lineTo(-.2, .17); s.lineTo(-.2, -.37); s.lineTo(.2, -.37); s.lineTo(.2, .17); s.lineTo(.33, .08); s.lineTo(.4, .18); s.lineTo(.24, .33); s.lineTo(.1, .37); s.quadraticCurveTo(0, .3, -.1, .37);
  const g = new THREE.ExtrudeGeometry(s, { depth: .025, bevelEnabled: true, bevelThickness: .008, bevelSize: .008, bevelSegments: 1, curveSegments: 4 }); g.translate(0, 0, -.0125); g.scale(1.05, 1, 1);
  IT.shirt = g;   // 19zzzzzzz-interiors2.js takes IT.shirt if it is already there
}

// ================= the sweep, part 2: fish, the villa, the Ramadan lanterns, flags, flower beds, the funeral tent's cloth =================
await (async () => {
  try {
    const { GLTFLoader } = await import('three/addons/GLTFLoader.js'); const ld = new GLTFLoader();
    const list = [['sf5', 'bream', .34], ['sf5', 'sardina', .2], ['sf5', 'lantern', .62], ['sf5', 'villa', 0], ['ph', 'flower-gazania', 0], ['ph', 'flower-ursinia', 0], ['ph', 'shrub-03', 0], ['ph', 'planter-box-01', 0]];
    const got = await Promise.all(list.map(([d, n]) => ld.loadAsync(`assets/props/${d}/${n}.glb`).catch(() => null)));
    got.forEach((g, i) => { if (!g) return; const [d, n, L] = list[i]; g.scene.updateMatrixWorld(true);
      const parts = []; g.scene.traverse(o => { if (!o.isMesh) return; const geo = o.geometry.clone(); geo.applyMatrix4(o.matrixWorld); parts.push({ name: o.name, geo, mat: o.material }); });
      if (L){ const b = new THREE.Box3(); for (const p of parts){ p.geo.computeBoundingBox(); b.union(p.geo.boundingBox); } const s = b.getSize(new THREE.Vector3()), k = L / Math.max(s.x, s.y, s.z); for (const p of parts) p.geo.scale(k, k, k); }
      SFM[(d === 'ph' ? 'ph:' : '') + n] = parts; });
  } catch (e){ console.warn('real models 2', e); }
})();
// several model pieces baked into one model (one InstancedMesh per material when placed)
function sfCompose(name, items){   // items: [modelName, x, y, z, ry, s]
  const byMat = new Map();
  for (const [n, x, y, z, ry, s] of items){ const P = SFM[n]; if (!P) continue; const M = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(s, s, s));
    for (const p of P){ const g = p.geo.clone().applyMatrix4(M); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); (byMat.get(p.mat) || byMat.set(p.mat, []).get(p.mat)).push(g.index ? g.toNonIndexed() : g); } }
  SFM[name] = [...byMat].map(([mat, gs]) => ({ name, geo: mergeGeometries(gs), mat }));
  return SFM[name];
}
// ---------- the fish market and the fish shops: real fish on the ice ----------
if (typeof FISH_SPOTS !== 'undefined' && FISH_SPOTS.length && SFM.bream && SFM.sardina){
  const map = {}; FISH_SPOTS.forEach(([x, y, z, r], i) => { if (i % 3) (map.sardina = map.sardina || []).push([x - .12, y, z - .08, r, 1], [x + .1, y, z + .06, r + .3, 1]); else (map.bream = map.bream || []).push([x, y, z, r, 1]); });
  const g = new THREE.Group(); sfFlush(g, map); scene.add(g);
}
{ const _sf2 = shopFront; shopFront = function(k){ const g = _sf2(k); if (g && k === 'fish' && SFM.sardina && SFM.bream){
    for (const c of g.children) if (c.geometry === SFRG.fish) c.visible = false;
    for (let i = 0; i < 16; i++){ const n = i % 4 === 1 ? 'bream' : 'sardina', m = realGroup(n); m.position.set(-.75 + (i % 8) * .21, .9 + Math.floor(i / 8) * .02, .55 + Math.floor(i / 8) * .35); m.rotation.set(-.18, Math.PI / 2 + (Math.random() - .5) * .5, 0); g.add(m); } }
  return g; }; }
// ---------- the villa of the Arabi: the real modern villa (its own paving, lawn and pool) inside the white walls ----------
if (typeof VILLA !== 'undefined' && SFM.villa){
  const m = realGroup('villa'), b = new THREE.Box3().setFromObject(m), s = b.getSize(new THREE.Vector3()), k = (BW - 5) / Math.max(s.x, s.z);
  m.scale.setScalar(k); m.position.set(VILLA.cx, .19, VILLA.cz - 1.5); m.rotation.y = Math.PI; scene.add(m); hideBox('box:villapool');
  buildings.push({ grp: m, mats: [], box: new THREE.Box3().setFromObject(m), opacity: 1 });
}
// ---------- Ramadan: real lanterns on the strings, a big one over the cafe ----------
if (typeof RAM_LANTERNS !== 'undefined' && SFM.lantern && typeof ramadan !== 'undefined'){
  const map = { lantern: RAM_LANTERNS.map((q, i) => [q.x, q.y - .3, q.z, i * .7, 1]) }; const g = new THREE.Group(); sfFlush(g, map); ramadan.add(g);
  const big = realGroup('lantern', 4.2); big.position.set(21, 5.9, 38.6); ramadan.add(big);
  hideBox('box:ramlan'); hideBox('box:rambig');
}
// ---------- flags (Ras el-Tin, the stadium): a turned steel pole and the Egyptian flag in a breeze ----------
{ const V = THREE.Vector2;
  const pole = new THREE.LatheGeometry([new V(0, 0), new V(.12, 0), new V(.12, .1), new V(.07, .2), new V(.055, 4), new V(.04, 9), new V(.07, 9.02), new V(.07, 9.12), new V(0, 9.15)], 10);
  const tex = makeTex(256, 172, (c, w, h) => { const t = h / 3; c.fillStyle = '#ce1126'; c.fillRect(0, 0, w, t); c.fillStyle = '#ffffff'; c.fillRect(0, t, w, t); c.fillStyle = '#000000'; c.fillRect(0, 2 * t, w, t);
    c.fillStyle = '#c09300'; c.beginPath(); c.moveTo(w / 2, t + 8); c.lineTo(w / 2 + 16, t + 22); c.lineTo(w / 2 + 12, 2 * t - 8); c.lineTo(w / 2 - 12, 2 * t - 8); c.lineTo(w / 2 - 16, t + 22); c.closePath(); c.fill(); });
  const cloth = new THREE.PlaneGeometry(1.8, 1.2, 12, 4), P = cloth.attributes.position; for (let i = 0; i < P.count; i++){ const x = P.getX(i) + .9; P.setZ(i, Math.sin(x * 3.2) * .09 * x); } cloth.computeVertexNormals(); cloth.translate(.9, 8.4, 0);
  SFM['flag-eg'] = [{ name: 'pole', geo: pole, mat: new THREE.MeshStandardMaterial({ color: 0xcfd3d6, metalness: .8, roughness: .3 }) }, { name: 'cloth', geo: cloth, mat: new THREE.MeshStandardMaterial({ map: tex, roughness: .85, side: THREE.DoubleSide }) }];
}
// ---------- the flower beds of the squares: a stone kerb, dark soil, real flowers and shrubs ----------
if (SFM['ph:flower-gazania'] && SFM['ph:shrub-03']){
  const V = THREE.Vector2, kerb = new THREE.LatheGeometry([new V(1.15, 0), new V(1.4, 0), new V(1.42, .32), new V(1.3, .36), new V(1.15, .3)], 24), soil = new THREE.CircleGeometry(1.18, 24); soil.rotateX(-Math.PI / 2); soil.translate(0, .26, 0);
  const items = []; for (let i = 0; i < 5; i++){ const a = i / 5 * 6.28; items.push([i % 2 ? 'ph:flower-gazania' : 'ph:flower-ursinia', Math.cos(a) * .55, .26, Math.sin(a) * .55, a, .8]); } items.push(['ph:shrub-03', 0, .26, 0, 0, 1.1]);
  const fl = sfCompose('flowerbed-plants', items);
  SFM.flowerbed = [{ name: 'kerb', geo: kerb, mat: new THREE.MeshStandardMaterial({ color: 0xbdb5a4, roughness: .85 }) }, { name: 'soil', geo: soil, mat: new THREE.MeshStandardMaterial({ color: 0x4a3626, roughness: 1 }) }, ...fl];
}
// the landmark squares use them (19zz-landmark-surroundings.js swaps by name when the model is there)
if (typeof AR_SWAP_EXTRA !== 'undefined'){ if (SFM['flag-eg']) AR_SWAP_EXTRA.flag = 'flag-eg'; if (SFM.flowerbed) AR_SWAP_EXTRA.flower = 'flowerbed'; }
// ---------- the funeral tent: khayamiya, the printed cloth of a real funeral tent (red, blue and green panels, geometric borders) ----------
let IT_KH = null;
function khayamiyaTex(){
  return IT_KH || (IT_KH = makeTex(512, 512, (c, w, h) => {
    const cols = ['#b71c1c', '#0d47a1', '#1b5e20', '#f9a825'];
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++){ c.fillStyle = cols[(x + y) % 4]; c.fillRect(x * 128, y * 128, 128, 128);
      c.save(); c.translate(x * 128 + 64, y * 128 + 64); c.fillStyle = cols[(x + y + 2) % 4]; for (let k = 0; k < 8; k++){ c.rotate(Math.PI / 4); c.beginPath(); c.moveTo(0, 0); c.lineTo(12, 40); c.lineTo(0, 52); c.lineTo(-12, 40); c.closePath(); c.fill(); }
      c.fillStyle = '#fafafa'; c.beginPath(); c.arc(0, 0, 10, 0, 7); c.fill(); c.restore(); c.strokeStyle = '#fafafa'; c.lineWidth = 4; c.strokeRect(x * 128 + 6, y * 128 + 6, 116, 116); }
  }));
}
window.__real = { CTRAM: typeof CTRAM !== 'undefined' ? CTRAM : null, CITY: typeof CITY !== 'undefined' ? CITY : null, VILLA: typeof VILLA !== 'undefined' ? VILLA : null, FISH: typeof FISH_SPOTS !== 'undefined' ? FISH_SPOTS : [], HANTOUR: typeof HANTOUR !== 'undefined' ? HANTOUR : null, LL: typeof cityLL === 'function' ? cityLL : null };   // for the tests
setTimeout(function expo(){ try { window.__real.more = { wedding, ramadan, lvlGroups, GAS, WHEEL, pigeons, COOP, heliMake, stallLists }; } catch (e){ setTimeout(expo, 500); } }, 0);   // for the tests
