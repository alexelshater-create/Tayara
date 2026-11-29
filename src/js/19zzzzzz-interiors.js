// ================= stage 19: inside — the café and the five shops, real rooms in two styles =================
// Every café / barber / koshari / cane-juice / pharmacy / supermarket you walk into is a real room furnished with
// Poly Haven models (CC0, assets/props/ph) and the Sketchfab shop racks (sf3): «بلدي» (Bahary, Manshiya, Attarin,
// Karmouz, Moharram Bey, Raml…) — terrazzo, plaster, wood, shutters, a bare bulb; «حديث» (Smouha, Stanley, Rushdy,
// Gleem, Sporting…) — white ceramic, a glass front, LED panels. Each copy is a little different (wall colour, how the
// tables stand, the pictures, its name and its owner). A room is built when you go in (behind the fade) and its
// furniture's solid boxes are only there while you are inside.
const PHM = {};
const PH_FIX = { 'steel-frame-shelves-01': .1 };   // came in 10× too big
const PH_NAMES = ['bar-chair-round-01', 'barbershopchair-01', 'brass-pot-01', 'caged-hanging-light', 'cardboard-box-01', 'cashregister-01', 'ceiling-fan', 'chandelier-01', 'coffee-table-round-01',
  'electric-stove', 'hanging-picture-frame-01', 'hanging-picture-frame-02', 'jug-01', 'lightbulb-01', 'long-life-food', 'medical-box', 'metal-stool-01', 'metal-stool-02', 'modern-ceiling-lamp-01',
  'mounted-fluorescent-lights', 'old-bed-frame', 'ornate-mirror-01', 'painted-wooden-cabinet', 'painted-wooden-chair-01', 'painted-wooden-nightstand', 'painted-wooden-shelves',
  'plastic-monobloc-chair-01', 'pot-enamel-01', 'potted-plant-01', 'round-wooden-table-01', 'round-wooden-table-02', 'russian-food-cans-01', 'shelf-01', 'sofa-02', 'steel-frame-shelves-01',
  'steel-frame-shelves-02', 'tea-set-01', 'television-01', 'television-02', 'vintage-radio-transceiver', 'wall-clock', 'wooden-display-shelves-01', 'woodenchair-01', 'woodentable-01'];
const PH_WAIT = {};   // name -> promise (loading or loaded)
let PH_LD = null;
function phNeed(names){
  return Promise.all(names.map(n => PH_WAIT[n] ||= (async () => {
    try {
      if (!PH_LD){ const { GLTFLoader } = await import('three/addons/GLTFLoader.js'); PH_LD = new GLTFLoader(); }
      const g = await PH_LD.loadAsync(n === 'hookah' ? 'assets/props/hookah.glb' : `assets/props/ph/${n}.glb`), k = PH_FIX[n] || 1; g.scene.updateMatrixWorld(true);
      const parts = []; g.scene.traverse(o => { if (!o.isMesh) return; const geo = o.geometry.clone(); geo.applyMatrix4(o.matrixWorld); if (k !== 1) geo.scale(k, k, k); geo.computeBoundingBox();
        for (const m of (Array.isArray(o.material) ? o.material : [o.material])){ if (m.map) m.map.anisotropy = 4; } parts.push({ geo, mat: o.material }); });
      const bb = new THREE.Box3(); for (const p of parts) bb.union(p.geo.boundingBox); PHM[n] = { parts, bb };
    } catch (e){ console.warn('interior model', n, e); }
  })()));
}
// the stage 19 set (the café, the five shops and طيارة's room) comes in the background after the start; the rest when a room needs it
const phLoad = () => phNeed(PH_NAMES.concat(['hookah']));
setTimeout(phLoad, 7000);
const FURN = {}, ROOM_NEEDS = {};   // more kinds of rooms (stage 20): FURN[kind](ctx) furnishes, ROOM_NEEDS[kind] lists its models   // after the start, in the background (they are only needed indoors)

// ---------- the rooms' own surfaces (drawn, so nothing more to download) ----------
const IT = (() => {
  const T = {};
  const tex = (w, h, fn) => makeTex(w, h, fn);
  T.terrazzo = tex(256, 256, (g, w, h) => { g.fillStyle = '#cbbfa8'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++){ g.fillStyle = ['#8a7a64', '#e8e0d0', '#6a5f52', '#b5a58c', '#9a2f2f'][i % 5]; const s = Math.random() * 3 + .6; g.fillRect(Math.random() * w, Math.random() * h, s, s); }
    g.strokeStyle = 'rgba(60,50,40,.35)'; g.lineWidth = 2; for (let i = 0; i <= 2; i++){ g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 128); g.lineTo(w, i * 128); g.stroke(); } });
  T.ceramic = tex(256, 256, (g, w, h) => { g.fillStyle = '#eceae6'; g.fillRect(0, 0, w, h); grain(g, w, h, 900, .04); g.strokeStyle = 'rgba(150,150,150,.55)'; g.lineWidth = 2; for (let i = 0; i <= 2; i++){ g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 128); g.lineTo(w, i * 128); g.stroke(); } });
  T.checker = tex(256, 256, (g, w, h) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++){ g.fillStyle = (x + y) % 2 ? '#2a2826' : '#e6e0d4'; g.fillRect(x * 64, y * 64, 64, 64); } grain(g, w, h, 3000, .08); });
  T.wood = tex(256, 256, (g, w, h) => { for (let i = 0; i < 8; i++){ g.fillStyle = ['#7a5232', '#6e4a2c', '#835a38'][i % 3]; g.fillRect(0, i * 32, w, 32); g.strokeStyle = 'rgba(30,18,8,.35)'; g.beginPath(); g.moveTo(0, i * 32); g.lineTo(w, i * 32); g.stroke(); } for (let i = 0; i < 160; i++){ g.strokeStyle = 'rgba(40,24,10,.12)'; g.beginPath(); const y = Math.random() * h; g.moveTo(0, y); g.bezierCurveTo(w / 3, y + 4, w * 2 / 3, y - 4, w, y + 2); g.stroke(); } });
  T.wtiles = tex(256, 256, (g, w, h) => { g.fillStyle = '#f2f2ee'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(140,150,150,.6)'; g.lineWidth = 2; for (let i = 0; i <= 8; i++){ g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 32); g.lineTo(w, i * 32); g.stroke(); } grain(g, w, h, 600, .05); });
  T.ceiling = tex(128, 128, (g, w, h) => { g.fillStyle = '#e9e5dc'; g.fillRect(0, 0, w, h); grain(g, w, h, 900, .05); });
  const PC = {}; T.plaster = c => PC['p' + c] ||= tex(256, 256, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); grain(g, w, h, 5000, .07);
    for (let i = 0; i < 6; i++){ const x = Math.random() * w, y = Math.random() * h, r = 20 + Math.random() * 40, gr = g.createRadialGradient(x, y, 2, x, y, r); gr.addColorStop(0, 'rgba(90,70,40,.18)'); gr.addColorStop(1, 'rgba(90,70,40,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
    g.strokeStyle = 'rgba(60,45,30,.25)'; for (let i = 0; i < 3; i++){ g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); for (let k = 0; k < 5; k++){ x += Math.random() * 20 - 10; y += Math.random() * 18; g.lineTo(x, y); } g.stroke(); } });
  T.paint = c => PC['c' + c] ||= tex(128, 128, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); grain(g, w, h, 700, .025); });
  return T;
})();
const IMAT = {};
const imat = (k, map, o = {}) => IMAT[k] ||= new THREE.MeshStandardMaterial({ map, roughness: o.r ?? .85, metalness: o.m ?? 0, color: o.c ?? 0xffffff, emissive: o.e ?? 0, emissiveIntensity: o.ei ?? 0, transparent: !!o.t, opacity: o.op ?? 1 });
// a flat piece with its texture repeated per metre (tile = metres per texture)
function iQuad(grp, mat, w, h, x, y, z, rx, ry, tile){ const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / tile, uv.getY(i) * h / tile); const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); grp.add(m); return m; }
function iBox(grp, mat, w, h, d, x, y, z, ry = 0){ const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.y = ry; grp.add(m); return m; }
// put a model in the room; returns its footprint box (for the solid parts)
function phPut(grp, n, x, y, z, ry = 0, s = 1, solid = true){
  const M = PHM[n]; if (!M) return null; const g = new THREE.Group(); for (const p of M.parts){ const m = new THREE.Mesh(p.geo, p.mat); m.userData.shared = true; g.add(m); } g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(s); grp.add(g);
  if (solid){ g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g); if (b.max.y - y > .35 && b.min.y - y < 1.6) INT.solids.push({ minX: b.min.x, maxX: b.max.x, minZ: b.min.z, maxZ: b.max.z, h: b.max.y - y < .9 ? b.max.y - y : undefined, intr: true }); }
  return g;
}
const sfPut = (grp, n, x, y, z, ry = 0, s = 1) => { const P = SFM[n]; if (!P) return null; const g = new THREE.Group(); for (const p of P){ const m = new THREE.Mesh(p.geo, p.mat); m.userData.shared = true; g.add(m); } g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(s); grp.add(g); g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g); INT.solids.push({ minX: b.min.x, maxX: b.max.x, minZ: b.min.z, maxZ: b.max.z, intr: true }); return g; };

// ---------- which style a place is: by its district ----------
const OLD_H = new Set(['bahary', 'manshiya', 'attarin', 'karmouz', 'moharram', 'raml']);
function styleAt(x, z){ const d = typeof cityDistrict === 'function' ? cityDistrict(x, z) : null; if (!d) return 'old'; return OLD_H.has(d.h) ? 'old' : 'modern'; }
const seedRng = s => { let a = (Math.abs(Math.floor(s)) % 2147483646) + 1; return () => (a = (a * 16807) % 2147483647) / 2147483647; };
const WALLS = { old: ['#c9d6c0', '#e2cfa3', '#b9cbd6', '#d8b9a0', '#cfc6a8', '#a9c4b5'], modern: ['#f3f1ec', '#e9eef0', '#f1ebe2', '#e6ece6'] };

// ---------- one room: shell, light, furniture by trade ----------
const INT = { grp: null, key: '', solids: [], kinds: new Set(['cafe', 'barber', 'koshari', 'juice', 'pharmacy', 'market']) };
function intShell(g, W, D, H, st, rnd, kind){
  const wallC = WALLS[st][Math.floor(rnd() * WALLS[st].length)];
  const floor = st === 'old' ? (kind === 'barber' && rnd() < .5 ? imat('chk', IT.checker) : imat('terr', IT.terrazzo)) : imat('cer', IT.ceramic, { r: .35 });
  const wall = imat('wall' + st + wallC, st === 'old' ? IT.plaster(wallC) : IT.paint(wallC), { r: st === 'old' ? .95 : .8 });   // one per colour, kept (no new texture each visit)
  iQuad(g, floor, W, D, 0, .001, 0, -Math.PI / 2, 0, st === 'old' ? 1.2 : 1.2);
  iQuad(g, imat('ceil', IT.ceiling, { r: 1 }), W, D, 0, H, 0, Math.PI / 2, 0, 2);
  iQuad(g, wall, W, H, 0, H / 2, -D / 2, 0, 0, 3); iQuad(g, wall, D, H, -W / 2, H / 2, 0, 0, Math.PI / 2, 3); iQuad(g, wall, D, H, W / 2, H / 2, 0, 0, -Math.PI / 2, 3);
  // the front: the door in the middle; old = wall with two shuttered windows, modern = a glass shop front
  for (const sx of [-1, 1]){ const w = W / 2 - .9, cx = sx * (W / 4 + .45);
    if (st === 'old'){ iQuad(g, wall, w, H, cx, H / 2, D / 2, 0, Math.PI, 3);
      const win = iQuad(g, imat('winO', null, { c: 0xbfd8e8, e: 0x9fc4e0, ei: .9 }), 1.3, 1.3, cx, 1.7, D / 2 - .02, 0, Math.PI, 1); void win;
      for (const s2 of [-1, 1]){ const sh = iBox(g, imat('shut', IT.wood, { c: 0x5e7f4a }), .65, 1.45, .05, cx + s2 * 1.05, 1.7, D / 2 - .06); sh.rotation.y = s2 * .25; } }
    else { iQuad(g, imat('glass', null, { c: 0xcfe6f0, e: 0xa8d4ea, ei: .7, r: .05, m: .2 }), w, H - .5, cx, (H - .5) / 2 + .25, D / 2, 0, Math.PI, 1);
      iBox(g, imat('alu', null, { c: 0x9aa3a8, m: .8, r: .3 }), w, .1, .1, cx, .25, D / 2 - .05); iBox(g, imat('alu', null), w, .1, .1, cx, H - .25, D / 2 - .05); } }
  iQuad(g, wall, 1.8, H - 2.5, 0, 2.5 + (H - 2.5) / 2, D / 2, 0, Math.PI, 3);
  // the lower part of the walls: wood (old) or white tiles (food and juice, both styles)
  const lowerM = kind === 'koshari' || kind === 'juice' || (st === 'modern' && kind === 'pharmacy') ? imat('wt', IT.wtiles, { r: .3 }) : st === 'old' ? imat('wood', IT.wood) : null;
  if (lowerM){ const LH = 1.2; iQuad(g, lowerM, W, LH, 0, LH / 2, -D / 2 + .01, 0, 0, 1); iQuad(g, lowerM, D, LH, -W / 2 + .01, LH / 2, 0, 0, Math.PI / 2, 1); iQuad(g, lowerM, D, LH, W / 2 - .01, LH / 2, 0, 0, -Math.PI / 2, 1); }
  // the light fittings: bulbs / caged light (old), fluorescent panels or pendants (modern)
  const lights = st === 'old' ? (kind === 'cafe' ? [['ceiling-fan', -2.2, 0], ['ceiling-fan', 2.2, 0], ['lightbulb-01', 0, -1.5]] : [['caged-hanging-light', 0, -.5], ['lightbulb-01', 2.8, 1.5]])
    : [['mounted-fluorescent-lights', -2.4, -1], ['mounted-fluorescent-lights', 2.4, -1], ['mounted-fluorescent-lights', 0, 1.6]];
  for (const [n, x, z] of lights){ const M = PHM[n]; if (!M) continue; const hgt = M.bb.max.y - M.bb.min.y; phPut(g, n, x, H - hgt, z, 0, 1, false); }
  if (st === 'old') iBox(g, imat('bulbG', null, { c: 0xffffff, e: 0xfff2c8, ei: 3 }), .09, .12, .09, 0, H - .55, -1.5);
  return { wallC };
}
function intFurnish(g, W, D, H, kind, st, rnd, s){
  const back = -D / 2 + .45, R = (a, b) => a + rnd() * (b - a);
  const frames = () => { for (const [x, n] of [[-3.2, 'hanging-picture-frame-01'], [3.2, 'hanging-picture-frame-02']]) if (rnd() < .8) phPut(g, n, x, 1.6, -D / 2 + .03, 0, .9, false); };
  const clock = (x, y, z, ry = 0) => phPut(g, 'wall-clock', x, y, z, ry, 1, false);
  let counter = [0, back + .9], keeper = [0, back + .3];
  switch (kind){
    case 'cafe': {
      // the نصبة (tea station) at the back left: a counter, the brass pot and kettle, the tea set, glasses on a shelf
      const cx = -3, cz = back + .55; iBox(g, imat('ctr' + st, st === 'old' ? IT.wood : IT.paint('#3a3f44'), { r: .6 }), 2.6, 1, .8, cx, .5, cz); iBox(g, imat('marb', IT.ceramic, { c: 0xe8e2d6, r: .25 }), 2.7, .05, .9, cx, 1.02, cz);
      INT.solids.push({ minX: s.room.x + cx - 1.35, maxX: s.room.x + cx + 1.35, minZ: s.room.z + cz - .45, maxZ: s.room.z + cz + .45, intr: true });
      phPut(g, 'tea-set-01', cx + .4, 1.05, cz, 0, 1, false); phPut(g, 'brass-pot-01', cx - .7, 1.05, cz, 0, 1, false); phPut(g, 'jug-01', cx + 1, 1.05, cz - .1, 0, 1, false);
      phPut(g, st === 'old' ? 'painted-wooden-shelves' : 'steel-frame-shelves-02', cx, 0, -D / 2 + .25, 0, 1);
      // the TV high on the back wall (the match), the clock, the pictures
      phPut(g, st === 'old' ? 'television-01' : 'television-02', 2.6, 2.1, -D / 2 + .35, 0, st === 'old' ? 1 : 1.6, false); iBox(g, imat('brk', null, { c: 0x333333 }), .7, .05, .4, 2.6, 2.08, -D / 2 + .25);
      clock(-.2, 2.5, -D / 2 + .03); frames();
      // tables and chairs (a little different every time), a shisha by some of them
      const T = st === 'old' ? ['round-wooden-table-02', 'painted-wooden-chair-01'] : ['coffee-table-round-01', 'metal-stool-02'];
      const spots = [[-2.6, .6], [0, 1.2], [2.6, .4], [-.8, -1.4], [1.8, -1.6], [-2.8, 2.4], [2.6, 2.6]];
      for (const [x0, z0] of spots){ if (rnd() < .18) continue; const x = x0 + R(-.3, .3), z = z0 + R(-.2, .2);
        phPut(g, T[0], x, 0, z, R(0, 6.28), st === 'old' ? 1 : .55);
        for (const a of [0, Math.PI, ...(rnd() < .4 ? [Math.PI / 2] : [])]){ const ax = x + Math.sin(a) * .75, az = z + Math.cos(a) * .75; phPut(g, T[1], ax, 0, az, a + Math.PI + R(-.2, .2), 1); }
        if (st === 'old' && rnd() < .45) phPut(g, 'hookah', x + .55, 0, z - .45, R(0, 6.28), 1, false); }
      counter = [cx, cz + .7]; keeper = [cx, cz - .05 - .3]; break; }
    case 'barber': {
      // two (or three) barber chairs facing the mirror wall, the waiting chairs by the window, the radio
      const n = rnd() < .5 ? 2 : 3;
      for (let i = 0; i < n; i++){ const x = -3 + i * 2.2; phPut(g, 'barbershopchair-01', x, 0, back + 1.2, Math.PI, 1);
        if (st === 'old') phPut(g, 'ornate-mirror-01', x, 1.1, -D / 2 + .03, 0, 1.3, false);
        else { iBox(g, imat('mirror', null, { c: 0xe8f2f6, e: 0x9fb8c4, ei: .55, m: 1, r: .02 }), 1.6, 1.3, .03, x, 1.7, -D / 2 + .04); iBox(g, imat('mframe', null, { c: 0x222222, m: .6, r: .3 }), 1.7, 1.4, .02, x, 1.7, -D / 2 + .025); }
        iBox(g, imat('ledge', st === 'old' ? IT.wood : null, { c: st === 'old' ? 0xffffff : 0xf4f4f4 }), 1.6, .05, .35, x, 1.0, -D / 2 + .2); phPut(g, 'jug-01', x + .5, 1.03, -D / 2 + .2, 0, .6, false); }
      for (let i = 0; i < 3; i++) phPut(g, st === 'old' ? 'painted-wooden-chair-01' : 'metal-stool-02', 2.9 + (i % 2) * .1, 0, 1.6 - i * .75, -Math.PI / 2, 1);
      phPut(g, 'vintage-radio-transceiver', 3.9, 1.03, back + .2, 0, .8, false); iBox(g, imat('ledge', null), 1.2, .05, .4, 3.9, 1.0, back + .2);
      if (st === 'modern') phPut(g, 'potted-plant-01', 4.3, 0, 3.2, 0, .9);
      clock(0, 2.6, -D / 2 + .03); frames();
      counter = [3.9, back + .9]; keeper = [-3, back + 1.9]; break; }
    case 'koshari': {
      // the counter with the big pots (rice, macaroni, lentils, sauce), the menu board, tables
      const cz = back + .7; iBox(g, imat('steel', null, { c: 0xb8bec2, m: .7, r: .35 }), 5.2, 1, .9, 0, .5, cz); INT.solids.push({ minX: s.room.x - 2.6, maxX: s.room.x + 2.6, minZ: s.room.z + cz - .45, maxZ: s.room.z + cz + .45, intr: true });
      for (let i = 0; i < 4; i++) phPut(g, 'pot-enamel-01', -1.8 + i * 1.2, 1.0, cz - .1, R(0, 6), 2.6, false);
      phPut(g, 'cashregister-01', 2.3, 1.0, cz + .1, 0, .8, false);
      const mb = IT.menu ||= makeTex(512, 256, (c, w, h) => { c.fillStyle = '#7a1f12'; c.fillRect(0, 0, w, h); arText(c, 'كشري', w / 2, 46, 52, '#ffd54f'); const L = [['صغير', '١٥'], ['وسط', '٢٠'], ['كبير', '٣٠'], ['أرز بلبن', '٨']]; L.forEach(([a, b], i) => { arText(c, a, w * .7, 100 + i * 38, 30, '#fff8e0'); arText(c, b + ' ج', w * .25, 100 + i * 38, 30, '#fff8e0'); }); });
      iQuad(g, IMAT.menu ||= new THREE.MeshStandardMaterial({ map: mb, emissive: 0xffffff, emissiveMap: mb, emissiveIntensity: .35 }), 2.4, 1.2, 0, 2.4, -D / 2 + .03, 0, 0, 2.4);
      for (const [x, z] of [[-2.6, 1.2], [0, 1.6], [2.6, 1.2]]){ if (rnd() < .15) continue; phPut(g, 'woodentable-01', x, 0, z, Math.PI / 2, .7);
        for (const sx of [-1, 1]) phPut(g, st === 'old' ? 'plastic-monobloc-chair-01' : 'metal-stool-02', x + sx * .8, 0, z, sx > 0 ? -Math.PI / 2 : Math.PI / 2, 1); }
      counter = [0, cz + .8]; keeper = [0, cz - .75]; break; }
    case 'juice': {
      // the cane press, cane standing in a corner, the glasses, the fridge, the fruit
      const cz = back + .7; iBox(g, imat('steel', null), 4.2, 1, .9, .6, .5, cz); INT.solids.push({ minX: s.room.x - 1.5, maxX: s.room.x + 2.7, minZ: s.room.z + cz - .45, maxZ: s.room.z + cz + .45, intr: true });
      iBox(g, imat('press', null, { c: 0x8c969c, m: .8, r: .3 }), .9, .9, .6, -.8, 1.45, cz); iBox(g, imat('pressW', null, { c: 0x2a2a2a, m: .6, r: .4 }), .5, .5, .65, -.8, 1.55, cz);
      for (let i = 0; i < 26; i++){ const c = new THREE.Mesh(new THREE.CylinderGeometry(.02, .025, 2.2, 6), imat('cane', null, { c: i % 3 ? 0x6f9a32 : 0x86ad45 })); c.position.set(-4.3 + (i % 6) * .08, 1.1, back + .2 + Math.floor(i / 6) * .08); c.rotation.z = (i % 5 - 2) * .03; g.add(c); }
      for (let i = 0; i < 8; i++){ const gl = new THREE.Mesh(new THREE.CylinderGeometry(.04, .035, .13, 10), imat('jglass', null, { c: i % 2 ? 0xb5c96a : 0xd8e0a0, t: true, op: .8, r: .1 })); gl.position.set(1 + i * .16, 1.07, cz + .2); g.add(gl); }
      iBox(g, imat('fridge', null, { c: 0xeef2f4, r: .3 }), 1.1, 2, .8, 3.8, 1, back + .3); iBox(g, imat('fglass', null, { c: 0xbfe0ee, e: 0x9ad0ea, ei: .6, r: .1 }), .9, 1.6, .02, 3.8, 1.1, back + .71);
      INT.solids.push({ minX: s.room.x + 3.25, maxX: s.room.x + 4.35, minZ: s.room.z + back - .1, maxZ: s.room.z + back + .7, intr: true });
      for (let i = 0; i < 2; i++) phPut(g, st === 'old' ? 'painted-wooden-chair-01' : 'bar-chair-round-01', -2.5 + i * 1.2, 0, 2.2, Math.PI, 1);
      counter = [.6, cz + .8]; keeper = [.6, cz - .75]; break; }
    case 'pharmacy': {
      // shelves of medicine all along the back and sides, the counter, the green cross
      const sh = st === 'old' ? 'wooden-display-shelves-01' : 'steel-frame-shelves-02';
      for (let i = 0; i < 4; i++){ const x = -3.6 + i * 2.4; phPut(g, sh, x, 0, -D / 2 + .3, st === 'old' ? -Math.PI / 2 : 0, 1);   // the wooden one stands sideways in its file
        for (let r = 0; r < 4; r++) for (let k = 0; k < 3; k++) phPut(g, k % 2 ? 'medical-box' : 'long-life-food', x - .35 + k * .35, .35 + r * .45, -D / 2 + .3, 0, .55, false); }
      for (const z of [-1.2, 1]) phPut(g, sh, -W / 2 + .3, 0, z, st === 'old' ? 0 : Math.PI / 2, 1);
      const cz = back + 1.6; iBox(g, imat('pctr', null, { c: st === 'old' ? 0x7a5232 : 0xf4f4f0, r: .5 }), 4, 1, .7, 1, .5, cz); INT.solids.push({ minX: s.room.x - 1, maxX: s.room.x + 3, minZ: s.room.z + cz - .35, maxZ: s.room.z + cz + .35, intr: true });
      phPut(g, 'cashregister-01', 2.2, 1, cz, 0, .8, false); phPut(g, 'medical-box', .4, 1, cz, .3, .7, false);
      const cr = IT.cross ||= makeTex(128, 128, (c) => { c.fillStyle = '#18a65a'; c.fillRect(44, 8, 40, 112); c.fillRect(8, 44, 112, 40); });
      iQuad(g, imat('cross', cr, { t: true, e: 0x1faa59, ei: 1.2 }), .8, .8, 0, 2.75, -D / 2 + .03, 0, 0, .8);
      if (st === 'modern') phPut(g, 'potted-plant-01', 4.3, 0, 3.2, 0, .9);
      counter = [1, cz + .75]; keeper = [1, cz - .7]; break; }
    case 'market': {
      // rows of shelves (the real mini-market racks), the fridge wall, the till by the door, boxes
      for (const x of [-2.2, .4]) for (const z of [-1.2, .4]) sfPut(g, 'shop-shelf', x, 0, z, Math.PI / 2, 1);
      sfPut(g, 'grocery-rack', 3.2, 0, -D / 2 + .3, 0, 1); sfPut(g, 'grocery-rack', -3.6, 0, -D / 2 + .3, 0, 1);
      iBox(g, imat('fridge', null), 3, 2.1, .8, -.2, 1.05, -D / 2 + .45); iBox(g, imat('fglass', null), 2.8, 1.7, .02, -.2, 1.15, -D / 2 + .86);
      INT.solids.push({ minX: s.room.x - 1.7, maxX: s.room.x + 1.3, minZ: s.room.z - D / 2, maxZ: s.room.z - D / 2 + .85, intr: true });
      const cx = 3.2, cz = 2.2; if (!sfPut(g, 'shop-counter', cx, 0, cz, -Math.PI / 2, 1)) iBox(g, imat('pctr', null), 1.6, 1, .7, cx, .5, cz);
      phPut(g, 'cashregister-01', cx, 1.05, cz, -Math.PI / 2, .7, false);
      for (let i = 0; i < 4; i++) phPut(g, 'cardboard-box-01', -4.2 + (i % 2) * .55, Math.floor(i / 2) * .34, 2.9, R(0, 1), 1);
      counter = [cx - 1, cz]; keeper = [cx + .7, cz]; break; }
    default: if (FURN[kind]){ const r = FURN[kind]({ g, W, D, H, st, rnd, s, R, back, frames, clock }) || {}; if (r.counter) counter = r.counter; if (r.keeper) keeper = r.keeper; }
  }
  return { counter, keeper };
}
// build (or rebuild) the room of a shop for this visit
function intBuild(s){
  const st = s.style || 'old', key = s.room.x + ':' + s.id + ':' + st + ':' + (s.seed || 0);
  if (INT.key === key && INT.grp) return;
  intClear();
  const W = s.W || ROOM.W, D = s.D || ROOM.D, H = s.H || 3.4, rnd = seedRng((s.seed || 1) + s.room.x);
  const g = new THREE.Group(); g.position.set(s.room.x, 0, s.room.z); scene.add(g);
  INT.solids = [];
  if (!s.ownShell) intShell(g, W, D, H, st, rnd, s.id);
  const r = intFurnish(g, W, D, H, s.id, st, rnd, s);
  g.updateMatrixWorld(true);
  // the furniture added with phPut has world boxes already; the ones made from local numbers too
  INT.grp = g; INT.key = key;
  s.counter = new THREE.Vector3(s.room.x + r.counter[0], 0, s.room.z + r.counter[1]); s.keeperAt = new THREE.Vector3(s.room.x + r.keeper[0], .15, s.room.z + r.keeper[1]);
  for (const o of INT.solids) obstacles.push(o); OG.n = -1;
  if (s.roomGrp) s.roomGrp.visible = false;   // the old drawn room, and its solid boxes, for good
  for (let i = obstacles.length - 1; i >= 0; i--) if (obstacles[i].shopRoom === s.room.x) obstacles.splice(i, 1);
}
function intClear(){
  if (INT.grp){ scene.remove(INT.grp); INT.grp.traverse(o => { if (o.isMesh && o.geometry && !o.userData.shared) o.geometry.dispose(); }); INT.grp = null; INT.key = ''; }
  if (INT.solids.length){ for (let i = obstacles.length - 1; i >= 0; i--) if (obstacles[i].intr) obstacles.splice(i, 1); INT.solids = []; OG.n = -1; }
}

// the person behind the counter looks like their name: «أم…», «داده…», «دكتورة…» a woman, the rest a man (the same one every time)
const KEEP_W = ['p-woman-hijab-abaya', 'p-woman-hijab-suit', 'p-woman-headscarf-dress'], KEEP_M = ['p-man-galabeya', 'p-old-man-cap', 'p-casual-man-polo', 'p-young-man-jacket'];
function keeperDress(n, name){ if (!name) return; const woman = /^(أم|داده|دكتورة|مدام|الحاجة|ست)/.test(name), L = (woman ? KEEP_W : KEEP_M).filter(m => MODELS3D[m]); if (!L.length) return;
  let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) | 0; npcWear3D(n, L[Math.abs(h) % L.length]); if (n.r3){ n.r3.mesh.visible = true; n.body.visible = false; } }
// ---------- going in and out (the room is built while the screen is dark) ----------
const KEEPERS = { cafe: ['المعلم حسن', 'الحاج سيد', 'المعلم عبده الصغير', 'عم فتحي'], barber: ['الأسطى حمو', 'الأسطى رجب', 'كابتن تامر', 'الأسطى ميدو'], koshari: ['أبو طارق', 'الحاج زكي', 'عم صبحي'],
  juice: ['عم سيد العصّار', 'الحاج مرسي', 'عم عويس'], pharmacy: ['دكتور مجدي', 'دكتورة منى', 'دكتور هاني', 'دكتور شريف'], market: ['الحاج رمضان', 'عم جمال', 'الحاج مصطفى'] };
const keeperName = (kind, seed) => { const L = KEEPERS[kind]; return L ? L[Math.abs(seed) % L.length] : null; };
{ const _es = enterShop, _xs = exitShop;
  enterShop = function(s){
    if (hero.veh) return;
    if (!INT.kinds.has(s.id) && !FURN[s.id]) return _es(s);
    const need = FURN[s.id] ? (ROOM_NEEDS[s.id] || []) : PH_NAMES;
    if (need.some(n => !PHM[n])){ if (!s.loadingT){ s.loadingT = 1; banner('لحظة…', 'info', 1); phNeed(need.concat(['hookah'])).then(() => { s.loadingT = 0; if (!SHOPIN.s && Math.hypot(hero.pos.x - s.out.x, hero.pos.z - s.out.z) < 3) enterShop(s); }); } return; }
    if (!s.style) s.style = styleAt(s.out.x, s.out.z); if (!s.seed) s.seed = Math.round(s.out.x * 7 + s.out.z * 13) || 1;
    fadeTo(() => {
      intBuild(s);
      SHOPIN.s = s; HOUSE.inside = true; HOUSE.shop = s; HOUSE.homeRoom ||= HOUSE.room;
      const RW = s.W || ROOM.W, RD = s.D || ROOM.D; HOUSE.room = { x0: s.room.x - RW / 2, x1: s.room.x + RW / 2, z0: s.room.z - RD / 2, z1: s.room.z + RD / 2 + .2 };
      HOUSE.prevCam = camTarget; camTarget = Math.min(camTarget, s.cam || 3.8); camDist = camTarget;
      hero.pos.set(s.doorIn.x, 0, s.room.z + RD / 2 - 1); hero.vel.set(0, 0, 0); CAM.orbit = CAM.orbitSm = 0; CAM.tilt = .5; lookAt.copy(hero.pos);
      shopLight.position.set(s.room.x, 3.0, s.room.z - .5); shopLight.intensity = s.style === 'modern' ? 4.2 : 5; shopLight.color.set(s.style === 'modern' ? 0xf4f8ff : 0xffdcae); shopLight.distance = 16;
      if (s.keeper === null){ shopLight.intensity *= s.lightK || 1; } else {
      if (!s.keeperN) s.keeperN = makeNPC();
      const n = s.keeperN; n.role = 'keeper'; n.name = s.keeper; n.state = 'idle'; n.g.visible = true; n.g.position.copy(s.keeperAt); n.yaw = 0; n.g.rotation.set(0, 0, 0); n.downT = 0; n.fall = 0; keeperDress(n, s.keeper); }
      if (s.onEnter) s.onEnter(s);
      banner(s.name.replace(/\s*\(جوه\)/, ''), 'info', 1.8);
    }, .25).then(() => { if (SHOPIN.s === s && s.keeperN) say(s.keeperN, rpick(['أهلاً يا ' + heroName, 'نورت يا جامد', 'اتفضل يا معلم', 'أؤمر', 'منوّر المحل']), 2.2); });
  };
  exitShop = function(){ const s = SHOPIN.s; if (!s) return; _xs(); if (INT.grp) setTimeout(() => { if (!SHOPIN.s) intClear(); }, 900); };
}
// the city's own shops: their style and look come from where they are; each gets its owner's name
if (typeof enterCityShop === 'function'){ const _ecs = enterCityShop; enterCityShop = function(s){
  const kind = CSHOP_KIND[s.k] || 'market'; if (kind === 'clothes') return _ecs(s);
  const base = SHOPS.find(b => b.id === kind); if (!base || !INT.kinds.has(kind)) return _ecs(s);
  const px = CSHOP_PROXY[kind] ||= Object.create(base);
  px.name = s.name; px.out = new THREE.Vector3(s.door.x, .15, s.door.z); px.outYaw = s.door.yaw; px.style = styleAt(s.x, s.z); px.seed = Math.round(s.x * 7 + s.z * 13) || 1; px.keeper = s.keeper || keeperName(kind, px.seed) || base.keeper;
  enterShop(px);
}; }

// ---------- every district has its café and the five shops (a real one of the city if it has it, otherwise one is opened) ----------
const FEAT = { done: new Set(), list: [], t: 0 };
const FEAT_KINDS = [['cafe', 'قهوة', 'coffee'], ['barber', 'حلاق', 'scissors'], ['food', 'كشري', 'soup'], ['juice', 'عصير قصب', 'glass-full'], ['pharmacy', 'صيدلية', 'pill'], ['market', 'سوبر ماركت', 'basket']];
const FEAT_COL = { cafe: '#5a3a1e', barber: '#7a1f2b', food: '#a33a12', juice: '#2d7a1f', pharmacy: '#1e7a4a', market: '#1f6f43' };
const featDoorMat = new THREE.MeshStandardMaterial({ color: 0x2a3540, emissive: 0xffd9a0, emissiveIntensity: .35, roughness: .2, metalness: .3 });
// from the pavement spot back to the building's wall
function featWall(dr){ const bx = -Math.sin(dr.yaw), bz = -Math.cos(dr.yaw); for (let k = 0; k < 30; k++){ const x = dr.x + bx * k * .3, z = dr.z + bz * k * .3; if (cityR(x, z) >= 10) return [x - bx * .06, z - bz * .06]; } return null; }
function featShow(f, color){
  const w = featWall(f.door); if (!w) return; const [wx, wz] = w, ry = f.door.yaw;   // no wall right behind: the shop's own front (the city's) is its door
  const dm = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.4), featDoorMat); dm.position.set(wx, 1.35, wz); dm.rotation.y = ry; scene.add(dm);
  glowSigns.push(signBoard(bigSign(f.name, color, '#fff8e0', 768, 140, 62), wx + Math.sin(ry) * .03, 3.15, wz + Math.cos(ry) * .03, 3.9, .72, ry, .45));
}
// a shop of this trade the district hasn't got: on a real building's front near the district's middle
function featNewShop(d, k, nm){
  const taken = CSHOPS.filter(s => Math.hypot(s.x - d.x, s.z - d.z) < 500);
  for (let r = 8; r < 260; r += 3) for (let a = 0; a < 6.28; a += 2.4 / r){ const x = d.x + Math.sin(a) * r, z = d.z + Math.cos(a) * r, v = cityR(x, z);
    if (v !== 2 && v !== 4) continue; if (taken.some(s => Math.hypot(s.x - x, s.z - z) < 6) || FEAT.list.some(f => Math.hypot(f.door.x - x, f.door.z - z) < 30)) continue;
    for (let b = 0; b < 6.28; b += .785){ const bx = x - Math.sin(b) * 1.6, bz = z - Math.cos(b) * 1.6;
      if (cityR(bx, bz) >= 10 && cityR(bx + Math.cos(b) * 1.2, bz - Math.sin(b) * 1.2) >= 10 && cityR(bx - Math.cos(b) * 1.2, bz + Math.sin(b) * 1.2) >= 10)
        return { k, x: bx, z: bz, name: `${nm} ${d.name}`, door: { x, z, yaw: b }, made: true }; } }
  return null;
}
function featDistrict(d){
  if (FEAT.done.has(d.k) || !cityReady(d.x, d.z, 200)) return;
  FEAT.done.add(d.k);
  for (const [k, nm] of FEAT_KINDS){
    let best = null, bd = 320;
    for (const s of CSHOPS){ if (s.k !== k || s.feat) continue; const dd = Math.hypot(s.x - d.x, s.z - d.z); if (dd < bd && cshopDoor(s)){ bd = dd; best = s; } }   // one that isn't already a neighbouring district's
    if (!best){ best = featNewShop(d, k, nm); if (!best) continue; CSHOPS.push(best); const key = Math.floor(best.x / 64) * 1000 + Math.floor(best.z / 64); let l = CSHOP_GRID.get(key); if (!l) CSHOP_GRID.set(key, l = []); l.push(best); }
    if (!/[؀-ۿ]/.test(best.name) || best.name === CSHOP_NAME[k] || (k === 'food' && !/كشري/.test(best.name)) || (k === 'juice' && !/عصير|قصب/.test(best.name))) best.name = `${nm} ${d.name}`;   // the trade must read in its name
    best.feat = true; best.keeper = keeperName(CSHOP_KIND[k] || k, Math.round(best.x * 7 + best.z * 13));
    FEAT.list.push(best); featShow(best, FEAT_COL[k] || '#333');
  }
}
{ const _ua3 = updateAround; updateAround = function(f){ _ua3(f); FEAT.t -= 1 / 60; if (FEAT.t > 0 || !CITY || !CITY.districts) return; FEAT.t = 1.5;
  for (const d of CITY.districts) if (!FEAT.done.has(d.k) && Math.hypot(d.x - f.x, d.z - f.z) < 380){ try { featDistrict(d); } catch (e){ console.warn('district shops', d.k, e); } break; } }; }
// on the phone's map: the district shops you have come across
if (typeof gpsPlaces === 'function'){ const _gp = gpsPlaces; gpsPlaces = function(){ const L = _gp(); for (const f of FEAT.list){ const ic = (FEAT_KINDS.find(q => q[0] === f.k) || [])[2] || 'building-store'; L.push({ cat: 'shops', g: 'المحلات', name: f.name, ic, pos: new THREE.Vector3(f.door.x, 0, f.door.z) }); } return L; }; }

// ---------- طيارة's room: the real furniture (the levels of the renovation stay the same) ----------
// level 0: a mattress on the floor, a crate, a battered cabinet; 1: an iron bed, a wardrobe, a little table and a chair;
// 2: the sofa, the TV on a stand, a plant; 3 keeps its AC, fridge and the PS2 (sf3), plus a second TV set.
(async () => {
  await phLoad(); if (!PHM['old-bed-frame'] || typeof lvlGroups === 'undefined') return;
  const add = (lv, n, x, y, z, ry = 0, s = 1) => { const M = PHM[n]; if (!M) return; const g = new THREE.Group(); for (const p of M.parts) g.add(new THREE.Mesh(p.geo, p.mat)); g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(s); g.traverse(o => { if (o.isMesh){ o.castShadow = true; o.receiveShadow = true; } }); lvlGroups[lv].add(g); return g; };
  const hideBoxes = lv => { const m = lvlGroups[lv].children.find(c => c.isMesh && c.material && c.material.vertexColors); if (m) m.visible = false; };
  // 0
  hideBoxes(0); { const p = []; box(p, 1.1, .22, 2, -2.6, .11, -1.7, '#9c9a8c'); box(p, .55, .08, .38, -2.6, .26, -2.45, '#d8d4c4'); const mt = mergedMesh(p); lvlGroups[0].add(mt); }
  add(0, 'cardboard-box-01', -.2, 0, -1.5, .3); add(0, 'painted-wooden-cabinet', 2.75, 0, -2.6, 0, 1); add(0, 'jug-01', -.2, .34, -1.5, 0, .9);
  // 1
  hideBoxes(1); add(1, 'old-bed-frame', -2.6, 0, -1.8, 0, 1); { const p = []; box(p, .88, .16, 1.9, -2.6, .52, -1.8, '#e8e4f4'); box(p, .5, .1, .32, -2.6, .64, -2.5, '#f4f0e0'); box(p, 1.7, 1.3, .04, 1.6, 1.85, -2.86, '#b3121f'); lvlGroups[1].add(mergedMesh(p)); }
  add(1, 'painted-wooden-cabinet', 2.75, 0, -2.6, 0, 1.15); add(1, 'woodentable-01', -.2, 0, -1.5, 0, .55); add(1, 'painted-wooden-chair-01', -.2, 0, -.8, Math.PI); add(1, 'painted-wooden-nightstand', -1.7, 0, -2.6, 0, .9);
  add(1, 'wall-clock', 0, 2.2, -2.94); add(1, 'hanging-picture-frame-02', -1.2, 1.7, -2.94, 0, .8);
  // 2
  hideBoxes(2); { const p = []; box(p, 3, .02, 2.2, .2, .012, -.2, '#8e2a2a'); lvlGroups[2].add(mergedMesh(p)); }
  add(2, 'sofa-02', 2.85, 0, .3, -Math.PI / 2, 1); add(2, 'painted-wooden-nightstand', .2, 0, -2.65, 0, 1.1); add(2, 'television-01', .2, .67, -2.62, 0, 1);
  add(2, 'potted-plant-01', -1.6, 0, -2.5, 0, .9); add(2, 'coffee-table-round-01', .9, 0, .2, 0, .55);
  const scr = room.userData.screen; if (scr){ scr.visible = false; }
  // 3
  add(3, 'modern-ceiling-lamp-01', 0, 3 - .95, -.2, 0, 1); add(3, 'potted-plant-01', 3, 0, 2.4, 0, .7);
  // (the models can arrive before the save is read: then try again a moment later)
  const tryHV = () => { if (typeof houseVisual !== 'function') return; try { houseVisual(); } catch (e){ setTimeout(tryHV, 200); } }; tryHV();
})();
