// ================= stage 20: inside 2 — the rest of the shops, the story's houses, the villa, the warehouse, the workshop =================
// Same system as stage 19 (19zzzzzz-interiors.js): each room is built behind the fade with real models (Poly Haven CC0),
// its own furniture is loaded the first time you go in, its solid parts only exist while you are inside.
// Shops: phones, bakery, sweets, the police station, Azzouz's pizza, butcher, fish, books, gold, clothes.
// Places: شادية's and إسلام's family flats, الحاج العربي's villa, Shams's workshop; the port's warehouse gets real stock.
const N2 = {
  phones: ['classic-laptop', 'metal-stool-02', 'bar-chair-round-01', 'mounted-fluorescent-lights', 'cardboard-box-01', 'wall-clock', 'potted-plant-01'],
  bakery: ['worn-metal-rack', 'hamburger-buns', 'croissant', 'cardboard-box-01', 'cashregister-01', 'caged-hanging-light', 'lightbulb-01', 'wall-clock'],
  sweets: ['carrot-cake', 'strawberry-chocolate-cake', 'croissant', 'cashregister-01', 'steel-frame-shelves-02', 'mounted-fluorescent-lights', 'chandelier-01', 'potted-plant-01'],
  police: ['metal-office-desk', 'modern-arm-chair-01', 'drawer-cabinet', 'dining-chair-02', 'classic-laptop', 'wall-clock', 'mounted-fluorescent-lights', 'hanging-picture-frame-02', 'caged-hanging-light'],
  azzouz: ['woodentable-01', 'plastic-monobloc-chair-01', 'cashregister-01', 'caged-hanging-light', 'lightbulb-01', 'hanging-picture-frame-01', 'wall-clock', 'potted-plant-01'],
  butcher: ['wooden-cutting-board', 'barrel-01', 'cashregister-01', 'caged-hanging-light', 'lightbulb-01', 'wall-clock'],
  fish: ['wooden-crate-01', 'wooden-crate-02', 'cashregister-01', 'caged-hanging-light', 'lightbulb-01'],
  books: ['wooden-bookshelf-worn', 'book-encyclopedia-set-01', 'woodentable-03', 'painted-wooden-chair-01', 'chandelier-01', 'lightbulb-01', 'wall-clock'],
  gold: ['ornate-mirror-01', 'chandelier-03', 'chandelier-01', 'classicconsole-01', 'antique-ceramic-vase-01', 'fancy-picture-frame-01', 'greenchair-01'],
  clothes: ['ornate-mirror-01', 'worn-metal-rack', 'cardboard-box-01', 'mounted-fluorescent-lights', 'caged-hanging-light', 'lightbulb-01', 'ottoman-01', 'potted-plant-01'],
  home: ['sofa-01', 'armchair-01', 'coffeetable-01', 'television-01', 'side-table-01', 'vintage-cabinet-01', 'ceiling-fan', 'hanging-picture-frame-01', 'fancy-picture-frame-01', 'potted-plant-01', 'dining-table', 'dining-chair-02', 'wall-clock', 'lightbulb-01'],
  villa: ['sofa-01', 'armchair-01', 'ottoman-01', 'coffeetable-01', 'classicconsole-01', 'antique-ceramic-vase-01', 'vintage-grandfather-clock-01', 'dining-table', 'dining-chair-02', 'vintage-cabinet-01', 'chandelier-03', 'fancy-picture-frame-01', 'potted-plant-01', 'television-02', 'side-table-01', 'greenchair-01'],
  workshop: ['covered-car', 'tool-cart', 'metal-tool-chest', 'woodentable-03', 'bench-vice-01', 'worn-metal-rack', 'metal-jerrycan', 'old-tyre', 'barrel-01', 'barrel-02', 'ladder-sectioned-01', 'hanging-industrial-lamp', 'hand-truck', 'cardboard-box-01', 'vintage-radio-transceiver'],
};
Object.assign(ROOM_NEEDS, N2);
const M2 = (k, o) => imat('i2' + k, o.map || null, o);   // the rooms' own materials, made once

// ---------- small helpers for the drawn bits ----------
function glassCounter(g, s, x, z, w, d = .6, h = .95, wood = 0x5a3a22){
  iBox(g, M2('gcb' + wood, { c: wood, r: .5 }), w, h - .35, d, x, (h - .35) / 2, z);
  iBox(g, M2('gc', { c: 0xd8eef6, e: 0x9fd0e6, ei: .35, t: true, op: .45, r: .05 }), w, .34, d, x, h - .17, z);
  iBox(g, M2('gct', { c: 0xeef6fa, t: true, op: .5, r: .05 }), w + .04, .02, d + .04, x, h, z);
  INT.solids.push({ minX: s.room.x + x - w / 2, maxX: s.room.x + x + w / 2, minZ: s.room.z + z - d / 2, maxZ: s.room.z + z + d / 2, intr: true });
}
const solidBox = (s, x, z, w, d, h) => INT.solids.push({ minX: s.room.x + x - w / 2, maxX: s.room.x + x + w / 2, minZ: s.room.z + z - d / 2, maxZ: s.room.z + z + d / 2, h, intr: true });
function wallTex(key, w, h, draw){ return IT[key] ||= makeTex(w, h, draw); }
function wallPic(g, tex, w, h, x, y, z, ry = 0, glow = 0){ const m = iQuad(g, M2('wp' + tex.uuid, { map: tex, e: glow ? 0xffffff : 0, ei: glow }), w, h, x, y, z, 0, ry, Math.max(w, h)); if (glow) m.material.emissiveMap = tex; return m; }
// rows of little coloured packs on a shelf (phones in their boxes, sweets boxes, perfume, books…)
function packs(g, key, cols, x, y, z, w, n, ph = .22, pw = .14){ const geo = IT['pk' + ph + pw] ||= new THREE.BoxGeometry(pw, ph, .12); for (let i = 0; i < n; i++){ const m = new THREE.Mesh(geo, M2('pk' + cols[i % cols.length], { c: cols[i % cols.length], r: .6 })); m.userData.shared = true; m.position.set(x - w / 2 + (i + .5) * w / n, y + ph / 2, z); g.add(m); } }

// a brick oven with a glowing arched mouth (the bakery's and Azzouz's)
function oven(g, s, x, z, w, h, d){
  iBox(g, M2('brick', { map: wallTex('brick', 256, 256, (c, W2, H2) => { c.fillStyle = '#7a3a22'; c.fillRect(0, 0, W2, H2); c.strokeStyle = '#3a1a10'; c.lineWidth = 3; for (let y = 0; y < H2; y += 32){ c.beginPath(); c.moveTo(0, y); c.lineTo(W2, y); c.stroke(); for (let xx = (y / 32) % 2 ? 0 : 32; xx < W2; xx += 64){ c.beginPath(); c.moveTo(xx, y); c.lineTo(xx, y + 32); c.stroke(); } } grain(c, W2, H2, 3000, .15); }), r: .95 }), w, h, d, x, h / 2, z);
  solidBox(s, x, z, w, d);
  const mouth = wallTex('ovenM', 256, 160, (c, W2, H2) => { c.fillStyle = '#2a1208'; c.fillRect(0, 0, W2, H2); const gr = c.createRadialGradient(W2 / 2, H2 * .75, 6, W2 / 2, H2 * .75, W2 * .45); gr.addColorStop(0, '#fff2a0'); gr.addColorStop(.35, '#ff9a2a'); gr.addColorStop(.75, '#b8320a'); gr.addColorStop(1, '#2a1208');
    c.fillStyle = gr; c.beginPath(); c.moveTo(W2 * .12, H2); c.lineTo(W2 * .12, H2 * .45); c.quadraticCurveTo(W2 / 2, -H2 * .2, W2 * .88, H2 * .45); c.lineTo(W2 * .88, H2); c.closePath(); c.fill(); });
  const m = iQuad(g, M2('ovenMouth', { map: mouth, e: 0xffffff, ei: 1.1 }), w * .55, w * .55 * .62, x, .55 + w * .17, z + d / 2 + .01, 0, 0, w); m.material.emissiveMap = mouth;
}
// meat: red with white fat marbling
const meatMat = () => IMAT.meatT ||= new THREE.MeshStandardMaterial({ roughness: .5, map: makeTex(256, 256, (c, w, h) => { c.fillStyle = '#9c2a24'; c.fillRect(0, 0, w, h); for (let i = 0; i < 30; i++){ c.strokeStyle = 'rgba(240,225,205,' + (.4 + Math.random() * .4) + ')'; c.lineWidth = 2 + Math.random() * 7; c.beginPath(); let x = Math.random() * w, y = Math.random() * h; c.moveTo(x, y); for (let k = 0; k < 4; k++){ x += Math.random() * 60 - 30; y += Math.random() * 30 - 5; c.lineTo(x, y); } c.stroke(); } for (let i = 0; i < 400; i++){ c.fillStyle = 'rgba(' + (90 + Math.random() * 60 | 0) + ',20,20,.35)'; c.fillRect(Math.random() * w, Math.random() * h, 3, 3); } }) });
// ---------- the shops ----------
Object.assign(FURN, {
  phones({ g, W, D, st, s, back }){
    const wallPh = wallTex('phw', 512, 256, (c, w, h) => { c.fillStyle = '#1d2333'; c.fillRect(0, 0, w, h); for (let r = 0; r < 4; r++) for (let i = 0; i < 12; i++){ const x = 14 + i * 41, y = 16 + r * 60; c.fillStyle = '#0b0f18'; c.fillRect(x, y, 30, 52); c.fillStyle = `hsl(${(i * 47 + r * 90) % 360},55%,${40 + (i % 3) * 12}%)`; c.fillRect(x + 2, y + 3, 26, 44); } });
    wallPic(g, wallPh, W - 1.2, 2, 0, 1.75, -D / 2 + .03, 0, .5);
    glassCounter(g, s, -1.6, back + 1.3, 3, .6, .95, 0xf2f2f2); glassCounter(g, s, 1.9, back + 1.3, 2.6, .6, .95, 0xf2f2f2);
    phPut(g, 'classic-laptop', -1.4, .95, back + 1.3, Math.PI, .8, false);
    packs(g, 'ph', ['#111', '#e8e8e8', '#2e7dd1', '#c9a227'], -1.6, .3, back + 1.3, 2.6, 10, .14, .08);
    for (let i = 0; i < 3; i++) phPut(g, 'metal-stool-02', -2.4 + i * 1.6, 0, back + 2.3, 0, 1);
    for (let i = 0; i < 4; i++) phPut(g, 'cardboard-box-01', 4.2, i * .34, back + .4, 0, .8);
    if (st === 'modern') phPut(g, 'potted-plant-01', -4.3, 0, 3.1, 0, .9);
    return { counter: [0, back + 2.1], keeper: [0, back + .55] }; },
  bakery({ g, W, D, st, s, back, R }){
    // the oven (brick, a glowing mouth), the racks of bread, the counter with the till
    oven(g, s, -2.6, -D / 2 + .8, 4, 2.6, 1.6);
    for (let r = 0; r < 2; r++){ const x = 1.2 + r * 1.8; phPut(g, 'worn-metal-rack', x, 0, -D / 2 + .35, 0, 1); for (let k = 0; k < 4; k++) for (let i = 0; i < 2; i++) phPut(g, k % 2 ? 'hamburger-buns' : 'croissant', x - .22 + i * .44, .2 + k * .45, -D / 2 + .35, R(-.2, .2), k % 2 ? 1 : 1.6, false); }
    iBox(g, M2('bctr', { map: st === 'old' ? IT.wood : null, c: st === 'old' ? 0xffffff : 0xe8e2d6, r: .6 }), 3.4, 1, .8, 1.6, .5, back + 2); solidBox(s, 1.6, back + 2, 3.4, .8);
    for (let i = 0; i < 6; i++) phPut(g, 'hamburger-buns', .4 + i * .45, 1.0, back + 2, R(-.3, .3), 1, false);
    phPut(g, 'cashregister-01', 3, 1.0, back + 2.05, Math.PI, .7, false);
    for (let i = 0; i < 3; i++) phPut(g, 'cardboard-box-01', -4.3, i * .34, 1.5, 0, 1);   // flour
    return { counter: [1.6, back + 2.9], keeper: [1.6, back + 1.3] }; },
  sweets({ g, W, D, st, s, back }){
    for (let i = 0; i < 3; i++){ const x = -3 + i * 3; glassCounter(g, s, x, back + 1.6, 2.6, .8, 1, 0xf4efe6);
      for (let k = 0; k < 4; k++) phPut(g, k % 2 ? 'carrot-cake' : 'strawberry-chocolate-cake', x - .9 + k * .6, .68, back + 1.6, 0, 1.1, false); }
    for (let i = 0; i < 4; i++){ const x = -3.6 + i * 2.4; phPut(g, 'steel-frame-shelves-02', x, 0, -D / 2 + .3, 0, 1); for (let r = 0; r < 4; r++) packs(g, 'sw', ['#c2185b', '#f2c94c', '#ffffff', '#8e24aa', '#e57373'], x, .42 + r * .5, -D / 2 + .3, .5, 3, .18, .14); }
    phPut(g, 'cashregister-01', 3.8, 0, 2.6, -Math.PI / 2, 1); phPut(g, 'potted-plant-01', -4.3, 0, 3.1, 0, .9);
    return { counter: [0, back + 2.5], keeper: [0, back + .7] }; },
  police({ g, W, D, s, back }){
    // two desks with officers' chairs, the filing cabinets, the waiting bench, the holding cell, the flag
    for (const x of [-2.4, 2.2]){ phPut(g, 'metal-office-desk', x, 0, back + 1.4, 0, 1); phPut(g, 'modern-arm-chair-01', x, 0, back + .55, 0, 1, false); phPut(g, 'classic-laptop', x - .4, .79, back + 1.4, Math.PI, .7, false); }
    for (let i = 0; i < 3; i++) phPut(g, 'drawer-cabinet', -4.3 + i * 1.2, 0, -D / 2 + .3, 0, 1);
    for (let i = 0; i < 4; i++) phPut(g, 'dining-chair-02', -4.4, 0, .6 + i * .65, Math.PI / 2, 1);
    // the cell: bars in the corner
    for (let i = 0; i < 12; i++) iBox(g, M2('bar', { c: 0x333333, m: .8, r: .4 }), .04, 2.6, .04, 2.4 + i * .2, 1.3, 1.6);
    iBox(g, M2('bar', {}), 2.4, .06, .06, 3.5, 2.6, 1.6); solidBox(s, 3.5, 1.6, 2.4, .2);
    const flag = wallTex('flag', 96, 64, (c, w, h) => { c.fillStyle = '#ce1126'; c.fillRect(0, 0, w, h / 3); c.fillStyle = '#ffffff'; c.fillRect(0, h / 3, w, h / 3); c.fillStyle = '#111'; c.fillRect(0, h * 2 / 3, w, h / 3); c.fillStyle = '#c9a227'; c.fillRect(w / 2 - 6, h / 2 - 7, 12, 14); });
    wallPic(g, flag, 1.2, .8, .2, 2.4, -D / 2 + .03);
    phPut(g, 'hanging-picture-frame-02', -1.4, 1.6, -D / 2 + .03, 0, 1, false); phPut(g, 'wall-clock', 3.6, 2.5, -D / 2 + .03, 0, 1, false);
    return { counter: [-2.4, back + 2.3], keeper: [-2.4, back + .6] }; },
  azzouz({ g, W, D, st, s, back }){
    oven(g, s, 3.2, -D / 2 + .8, 2.6, 2.2, 1.6);
    iBox(g, M2('azc', { c: 0xb3121f, r: .5 }), 4.2, 1, .8, -1.4, .5, back + 1.4); iBox(g, M2('marb', { map: IT.ceramic, c: 0xe8e2d6, r: .25 }), 4.3, .05, .9, -1.4, 1.02, back + 1.4); solidBox(s, -1.4, back + 1.4, 4.2, .8);
    phPut(g, 'cashregister-01', -3, 1.05, back + 1.4, Math.PI, .7, false);
    const menu = wallTex('azm', 512, 256, (c, w, h) => { c.fillStyle = '#b3121f'; c.fillRect(0, 0, w, h); arText(c, 'عزوز للبيتزا', w / 2, 44, 46, '#fff3c4'); [['سوبر سوبريم', '٤٠'], ['مارجريتا', '٢٥'], ['خضار', '٣٠'], ['سجق', '٣٥']].forEach(([a, b], i) => { arText(c, a, w * .66, 100 + i * 38, 28, '#fff'); arText(c, b + ' ج', w * .22, 100 + i * 38, 28, '#ffd54f'); }); });
    wallPic(g, menu, 2.2, 1.1, -1.4, 2.4, -D / 2 + .03, 0, .3);
    for (const [x, z] of [[-2.8, 1.6], [.2, 1.8], [2.6, 1.6]]){ phPut(g, 'woodentable-01', x, 0, z, Math.PI / 2, .7); for (const sx of [-1, 1]) phPut(g, 'plastic-monobloc-chair-01', x + sx * .8, 0, z, sx > 0 ? -Math.PI / 2 : Math.PI / 2, 1); }
    return { counter: [-1.4, back + 2.3], keeper: [-1.4, back + .6] }; },
  butcher({ g, W, D, s, back, R }){
    // white tiles to the ceiling, the rail with the meat, the chopping block, the fridge
    iQuad(g, M2('wtile', { map: IT.wtiles, r: .3 }), W, 2.6, 0, 1.6, -D / 2 + .02, 0, 0, 1);
    iBox(g, M2('rail', { c: 0x9aa0a6, m: .8, r: .3 }), W - 2, .05, .05, 0, 2.6, back + .3);
    for (let i = 0; i < 6; i++){ const x = -3.6 + i * 1.4 + R(-.2, .2); iBox(g, M2('hook', { c: 0x666666, m: .8 }), .02, .3, .02, x, 2.45, back + .3);
      const m = new THREE.Mesh(SFRG.lump, meatMat()); m.userData.shared = true; m.position.set(x, 1.85, back + .3); m.rotation.y = R(0, 6); m.scale.set(1.25, 1.2, .9); g.add(m); }
    iBox(g, M2('bctr2', { c: 0xeef2f4, r: .3 }), 4, 1, .8, .6, .5, back + 1.6); iBox(g, M2('bglass', { c: 0xd8eef6, t: true, op: .4 }), 4, .4, .05, .6, 1.2, back + 1.98); solidBox(s, .6, back + 1.6, 4, .8);
    for (let i = 0; i < 6; i++){ const m = new THREE.Mesh(SFRG.lump, meatMat()); m.userData.shared = true; m.position.set(-.9 + i * .6, 1.05, back + 1.6); m.rotation.set(Math.PI / 2, 0, R(0, 6)); m.scale.set(.8, .5, .8); g.add(m); }
    { const blk = new THREE.Mesh(new THREE.CylinderGeometry(.42, .46, .85, 16), M2('qorma', { map: IT.wood, r: .9 })); blk.position.set(-3.4, .43, back + 1.8); g.add(blk); solidBox(s, -3.4, back + 1.8, .9, .9); }
    phPut(g, 'wooden-cutting-board', -3.4, .86, back + 1.8, .3, 1.2, false);   // the قرمة
    phPut(g, 'cashregister-01', 2.4, 1.0, back + 1.6, Math.PI, .7, false);
    return { counter: [.6, back + 2.5], keeper: [.6, back + .9] }; },
  fish({ g, W, D, s, back, R }){
    iQuad(g, M2('wtile', { map: IT.wtiles, r: .3 }), W, 2.6, 0, 1.6, -D / 2 + .02, 0, 0, 1);
    // the slanted ice counter with the catch, crates of fish on the floor
    const ice = iBox(g, M2('ice', { c: 0xe8f4f8, r: .15 }), 5, .1, 1.2, 0, .95, back + 1.6); ice.rotation.x = -.2; solidBox(s, 0, back + 1.6, 5, 1.2);
    iBox(g, M2('fstand', { c: 0x9aa0a6, m: .7, r: .35 }), 5, .9, 1.1, 0, .45, back + 1.6);
    for (let i = 0; i < 24; i++){ const m = new THREE.Mesh(SFRG.fish, i % 6 === 2 ? SFRM.red : SFRM.fish); m.userData.shared = true; m.position.set(-2.3 + (i % 8) * .62, 1.05 + Math.floor(i / 8) * .05, back + 1.25 + Math.floor(i / 8) * .3); m.rotation.y = R(-.6, .6); m.scale.setScalar(1.6); g.add(m); }
    for (let i = 0; i < 6; i++) phPut(g, i % 2 ? 'wooden-crate-01' : 'wooden-crate-02', -4 + (i % 3) * .9, Math.floor(i / 3) * .46, 2.6, 0, 1);
    phPut(g, 'cashregister-01', 3.6, 0, 2.4, -Math.PI / 2, 1);
    return { counter: [0, back + 2.6], keeper: [0, back + .6] }; },
  books({ g, W, D, s, back }){
    for (let i = 0; i < 4; i++){ const x = -3.6 + i * 2.4; phPut(g, 'wooden-bookshelf-worn', x, 0, -D / 2 + .35, 0, 1); for (let r = 0; r < 4; r++) phPut(g, 'book-encyclopedia-set-01', x - .3, .15 + r * .45, -D / 2 + .35, 0, 1, false), phPut(g, 'book-encyclopedia-set-01', x + .35, .15 + r * .45, -D / 2 + .35, 0, 1, false); }
    for (const z of [-1.4, .8]) phPut(g, 'wooden-bookshelf-worn', -W / 2 + .35, 0, z, Math.PI / 2, 1);
    phPut(g, 'woodentable-03', 1.6, 0, back + 2, 0, 1); phPut(g, 'painted-wooden-chair-01', 1.6, 0, back + 1.4, 0, 1, false);
    for (let i = 0; i < 3; i++) phPut(g, 'book-encyclopedia-set-01', 1.2 + i * .1, .83 + i * .02, back + 2, .2 * i, .8, false);
    return { counter: [1.6, back + 2.8], keeper: [1.6, back + 1.3] }; },
  gold({ g, W, D, s, back }){
    // dark red walls, glass counters lit inside with the gold, the mirror and the chandeliers
    const red = M2('goldW', { map: IT.paint('#5a1418'), r: .7 }); iQuad(g, red, W, 3.4, 0, 1.7, -D / 2 + .02, 0, 0, 3);
    for (const [x, w] of [[-2.6, 3], [1.6, 3.4]]){ glassCounter(g, s, x, back + 1.6, w, .7, 1, 0x2a1a12);
      const n = Math.floor(w * 5); for (let i = 0; i < n; i++){ const r = new THREE.Mesh(IT.ring ||= new THREE.TorusGeometry(.05, .012, 6, 14), M2('gold', { c: 0xf2c94c, m: 1, r: .2, e: 0x5a4010, ei: .5 })); r.userData.shared = true; r.position.set(x - w / 2 + .15 + i * (w - .3) / n, .78, back + 1.6 + (i % 2 ? .12 : -.12)); r.rotation.x = -1.2; g.add(r); } }
    phPut(g, 'ornate-mirror-01', 3.8, 1.2, -D / 2 + .03, 0, 1.4, false); phPut(g, 'chandelier-03', -1.6, 3.4 - 1.04, 0, 0, 1, false); phPut(g, 'chandelier-03', 2, 3.4 - 1.04, 0, 0, 1, false);
    phPut(g, 'greenchair-01', -2.6, 0, back + 2.5, Math.PI, 1); phPut(g, 'greenchair-01', 1.6, 0, back + 2.5, Math.PI, 1);
    phPut(g, 'classicconsole-01', -3.3, 0, 3.2, Math.PI, 1); phPut(g, 'antique-ceramic-vase-01', -3.3, .95, 3.2, 0, 1, false);
    return { counter: [0, back + 2.6], keeper: [0, back + .7] }; },
  clothes({ g, W, D, s, back, R }){
    // rails of clothes on the walls, folded piles on a table, the mirror and the fitting curtain
    const shirtGeo = IT.shirt ||= new THREE.BoxGeometry(.5, .75, .05);
    for (const [x, z, ry] of [[-2.4, -D / 2 + .5, 0], [1.6, -D / 2 + .5, 0], [-W / 2 + .5, -.6, Math.PI / 2]]){
      const rail = iBox(g, M2('rail', { c: 0x9aa0a6, m: .8 }), 3.2, .04, .04, x, 1.95, z); rail.rotation.y = ry;
      for (let i = 0; i < 12; i++){ const sh = new THREE.Mesh(shirtGeo, M2('cl' + i % 7, { c: ['#c62828', '#1f4fa8', '#2e7d32', '#f5f5f5', '#6a1b4d', '#e0a21a', '#263238'][i % 7], r: .9 })); sh.userData.shared = true;
        const t = -1.45 + i * .26; sh.position.set(x + Math.cos(ry) * t, 1.55, z - Math.sin(ry) * t); sh.rotation.y = ry + Math.PI / 2 + R(-.1, .1); g.add(sh); }
      solidBox(s, x, z, ry ? .6 : 3.3, ry ? 3.3 : .6); }
    phPut(g, 'ottoman-01', .4, 0, .6, 0, 1); for (let i = 0; i < 5; i++) iBox(g, M2('fold' + i, { c: ['#1f4fa8', '#e8e8e8', '#263238', '#8a1f3a', '#2e7d32'][i], r: .9 }), .4, .07, .3, .2 + (i % 2) * .4, .62 + Math.floor(i / 2) * .07, .6);
    phPut(g, 'ornate-mirror-01', 4.6, 1, 1, -Math.PI / 2, 1.6, false);
    iBox(g, M2('curt', { c: 0x8a1f3a, r: 1 }), 1.2, 2.2, .05, 3.6, 1.2, -D / 2 + 1.4);
    iBox(g, M2('cctr', { map: IT.wood, r: .6 }), 2, 1, .7, 2.6, .5, 2.4); solidBox(s, 2.6, 2.4, 2, .7);
    if (s.style === 'modern') phPut(g, 'potted-plant-01', -4.3, 0, 3.1, 0, .9);
    return { counter: [2.6, 1.6], keeper: [2.6, 3.1] }; },
});

// ---------- the homes: شادية's and إسلام's flats (old Alexandrian), الحاج العربي's villa ----------
Object.assign(FURN, {
  home({ g, W, D, s, R }){
    const carpet = iQuad(g, M2('carpet', { map: wallTex('carpet', 256, 256, (c, w, h) => { c.fillStyle = '#7a1f22'; c.fillRect(0, 0, w, h); c.strokeStyle = '#d9b35a'; c.lineWidth = 6; c.strokeRect(14, 14, w - 28, h - 28); c.lineWidth = 2; c.strokeRect(30, 30, w - 60, h - 60); c.fillStyle = '#1f3a5a'; c.beginPath(); c.arc(w / 2, h / 2, 50, 0, 7); c.fill(); c.fillStyle = '#d9b35a'; c.beginPath(); c.arc(w / 2, h / 2, 20, 0, 7); c.fill(); grain(c, w, h, 3000, .1); }), r: 1 }), 3.4, 2.6, -.4, .012, .4, -Math.PI / 2, 0, 3.4); void carpet;
    phPut(g, 'sofa-01', -.4, 0, -1.6, 0, 1.1); phPut(g, 'armchair-01', -2.5, 0, .4, Math.PI / 2, 1); phPut(g, 'armchair-01', 1.7, 0, .4, -Math.PI / 2, 1);
    phPut(g, 'coffeetable-01', -.4, 0, .4, 0, .8);
    phPut(g, 'side-table-01', -.4, 0, D / 2 - .6, Math.PI, 1); phPut(g, 'television-01', -.4, .55, D / 2 - .6, Math.PI, 1, false);
    phPut(g, 'vintage-cabinet-01', 2.9, 0, -D / 2 + .4, 0, .9);   // the نيش
    phPut(g, 'dining-table', 2.6, 0, 1.4, Math.PI / 2, .7); for (const dz of [-.7, .1, .9]) phPut(g, 'dining-chair-02', 3.3, 0, 1.4 + dz - .1, -Math.PI / 2, 1);
    phPut(g, 'ceiling-fan', -.4, (s.H || 3.2) - .52, .2, 0, 1, false);
    phPut(g, 'hanging-picture-frame-01', -2.2, 1.7, -D / 2 + .03, 0, .8, false); phPut(g, 'fancy-picture-frame-01', 1, 1.8, -D / 2 + .03, 0, 1, false); phPut(g, 'wall-clock', -.4, 2.6, -D / 2 + .03, 0, 1, false);
    phPut(g, 'potted-plant-01', -3.8, 0, -2.6, 0, .8);
    return { counter: [99, 99], keeper: [-.4, -1.1] }; },
  villa({ g, W, D, H, s }){
    // marble, two chandeliers, the salon (sofas, armchairs, the coffee table), the dining room, the نيش, the grandfather clock
    iQuad(g, M2('marble', { map: wallTex('marble', 512, 512, (c, w, h) => { c.fillStyle = '#ebe6dc'; c.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++){ c.strokeStyle = `rgba(120,110,100,${.08 + Math.random() * .15})`; c.lineWidth = 1 + Math.random() * 2; c.beginPath(); let x = Math.random() * w, y = Math.random() * h; c.moveTo(x, y); for (let k = 0; k < 6; k++){ x += Math.random() * 80 - 40; y += Math.random() * 80 - 40; c.lineTo(x, y); } c.stroke(); } c.strokeStyle = 'rgba(90,80,70,.4)'; c.lineWidth = 2; c.strokeRect(0, 0, w, h); }), r: .15, m: .05 }), W, D, 0, .004, 0, -Math.PI / 2, 0, 2);
    phPut(g, 'chandelier-03', -3.5, H - 1.04, -.5, 0, 1.3, false); phPut(g, 'chandelier-03', 4, H - 1.04, -.5, 0, 1.3, false);
    // salon (left)
    phPut(g, 'sofa-01', -3.5, 0, -3.6, 0, 1.2); phPut(g, 'sofa-01', -6.3, 0, -1, Math.PI / 2, 1.2); phPut(g, 'armchair-01', -1, 0, -1.4, -Math.PI / 2, 1); phPut(g, 'armchair-01', -1, 0, .2, -Math.PI / 2, 1);
    phPut(g, 'coffeetable-01', -3.5, 0, -1.2, 0, 1); phPut(g, 'ottoman-01', -3.5, 0, 1.2, 0, 1);
    iBox(g, M2('tvst', { c: 0x2a2a2a, r: .4 }), 2.4, .5, .5, -3.5, .25, -D / 2 + .35); iBox(g, M2('flat', { c: 0x0a0a0c, r: .2, m: .3 }), 2.2, 1.25, .06, -3.5, 1.55, -D / 2 + .08); iQuad(g, M2('flatS', { c: 0x1a3a6a, e: 0x2a5aa0, ei: .6, r: .1 }), 2.1, 1.15, -3.5, 1.55, -D / 2 + .115, 0, 0, 2.1);
    // dining (right)
    phPut(g, 'dining-table', 4, 0, -.5, 0, 1.1); for (const sx of [-1, 1]) for (const dx of [-.8, 0, .8]) phPut(g, 'dining-chair-02', 4 + dx, 0, -.5 + sx * 1, sx > 0 ? Math.PI : 0, 1);
    phPut(g, 'vintage-cabinet-01', 4, 0, -D / 2 + .4, 0, 1);
    phPut(g, 'vintage-grandfather-clock-01', 7.4, 0, -D / 2 + .3, 0, 1);
    phPut(g, 'classicconsole-01', 0, 0, D / 2 - .5, Math.PI, 1); phPut(g, 'antique-ceramic-vase-01', -.4, .95, D / 2 - .5, 0, 1, false); phPut(g, 'antique-ceramic-vase-01', .4, .95, D / 2 - .5, 0, 1, false);
    for (const x of [-6.6, 7]) phPut(g, 'potted-plant-01', x, 0, D / 2 - .7, 0, 1.1);
    phPut(g, 'fancy-picture-frame-01', 1, 2, -D / 2 + .03, 0, 2, false); phPut(g, 'fancy-picture-frame-01', 7.9, 2, 1, -Math.PI / 2, 1.6, false);
    phPut(g, 'greenchair-01', 6.6, 0, 2.6, -2.4, 1);
    return { counter: [99, 99], keeper: [-1.6, 1.6] }; },
  workshop({ g, W, D, H, s, R }){
    // its own shell: concrete floor with oil stains, block walls, the half-open roller shutter, strip lamps
    const conc = M2('conc', { map: wallTex('conc', 256, 256, (c, w, h) => { c.fillStyle = '#6a6762'; c.fillRect(0, 0, w, h); grain(c, w, h, 9000, .18); for (let i = 0; i < 2; i++){ const x = Math.random() * w, y = Math.random() * h, r = 18 + Math.random() * 30, gr = c.createRadialGradient(x, y, 2, x, y, r); gr.addColorStop(0, 'rgba(15,12,10,.45)'); gr.addColorStop(1, 'rgba(15,12,10,0)'); c.fillStyle = gr; c.fillRect(x - r, y - r, 2 * r, 2 * r); } }), r: .9 });
    const block = M2('block', { map: wallTex('blockw', 256, 256, (c, w, h) => { c.fillStyle = '#8f8a80'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(40,38,34,.6)'; c.lineWidth = 3; for (let y = 0; y < h; y += 42){ c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); for (let x = (y / 42) % 2 ? 0 : 64; x < w; x += 128){ c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 42); c.stroke(); } } grain(c, w, h, 5000, .12); }), r: .95 });
    iQuad(g, conc, W, D, 0, .002, 0, -Math.PI / 2, 0, 4); iQuad(g, M2('roofW', { c: 0x4a4844, r: 1 }), W, D, 0, H, 0, Math.PI / 2, 0, 4);
    iQuad(g, block, W, H, 0, H / 2, -D / 2, 0, 0, 3); iQuad(g, block, D, H, -W / 2, H / 2, 0, 0, Math.PI / 2, 3); iQuad(g, block, D, H, W / 2, H / 2, 0, 0, -Math.PI / 2, 3);
    for (const sx of [-1, 1]) iQuad(g, block, W / 2 - 2.5, H, sx * (W / 4 + 1.25), H / 2, D / 2, 0, Math.PI, 3);
    const shut = iQuad(g, M2('shutter', { map: wallTex('shut', 128, 256, (c, w, h) => { for (let y = 0; y < h; y += 8){ c.fillStyle = y % 16 ? '#7d8a96' : '#6b7783'; c.fillRect(0, y, w, 8); } grain(c, w, h, 1500, .1); }), r: .5, m: .4 }), 5, H - 2.6, 0, 2.6 + (H - 2.6) / 2, D / 2, 0, Math.PI, 2); void shut;
    for (const x of [-3.5, 3.5]) phPut(g, 'hanging-industrial-lamp', x, H - 1.36, -.5, 0, 1, false);
    iBox(g, M2('lampG', { c: 0xffffff, e: 0xfff0d0, ei: 2.5 }), .3, .05, .3, -3.5, H - 1.4, -.5); iBox(g, M2('lampG', {}), .3, .05, .3, 3.5, H - 1.4, -.5);
    // the car under its cover, the tools, the workbench and vice, the tyres, the drums, the ladder
    phPut(g, 'covered-car', -1.8, 0, -.4, .08, 1);
    phPut(g, 'woodentable-03', 3.8, 0, -D / 2 + .5, 0, 1.3); phPut(g, 'bench-vice-01', 3.2, 1.08, -D / 2 + .5, 0, 1.3, false); phPut(g, 'vintage-radio-transceiver', 4.4, 1.08, -D / 2 + .5, 0, .7, false);
    phPut(g, 'metal-tool-chest', 5.9, 0, -D / 2 + .4, 0, 1.3); phPut(g, 'tool-cart', 2.2, 0, .8, -.4, 1);
    phPut(g, 'worn-metal-rack', -W / 2 + .4, 0, -3.2, Math.PI / 2, 1.1); phPut(g, 'worn-metal-rack', -W / 2 + .4, 0, -2, Math.PI / 2, 1.1);
    for (let i = 0; i < 4; i++) phPut(g, 'metal-jerrycan', -W / 2 + .4, .02 + (i % 2) * .65, -3.4 + Math.floor(i / 2) * 1.2, Math.PI / 2, 1, false);
    for (let i = 0; i < 5; i++) phPut(g, 'old-tyre', W / 2 - .3 - (i % 2) * .05, 0, 1.2 + i * .2, -Math.PI / 2 + R(-.15, .15), 1, i === 0);
    for (const [x, z, n] of [[5.6, 3.6, 'barrel-01'], [6.2, 3.2, 'barrel-02'], [5.9, 2.6, 'barrel-01']]) phPut(g, n, x, 0, z, R(0, 6), 1);
    phPut(g, 'ladder-sectioned-01', -W / 2 + .25, 0, 2.2, Math.PI / 2, 1); phPut(g, 'hand-truck', -4.6, 0, 3.4, .6, 1);
    for (let i = 0; i < 3; i++) phPut(g, 'cardboard-box-01', -5.8 + (i % 2) * .5, Math.floor(i / 2) * .34, 3.6, R(0, 1), 1);
    return { counter: [99, 99], keeper: [3.8, -D / 2 + 1.4] }; },
});

// ---------- the new rooms, their doors outside ----------
const ROOMS2 = [];
let r2i = 0;
function room2(o){
  const k = r2i++, W = o.W || ROOM.W, D = o.D || ROOM.D;
  const s = { items: [], keeper: null, ...o, room: { x: 5440 + k * 40, z: 5520 }, keeperN: null };
  s.doorIn = new THREE.Vector3(s.room.x, 0, s.room.z + D / 2 - .6);
  s.counter = new THREE.Vector3(1e6, 0, 1e6); s.keeperAt = new THREE.Vector3(s.room.x, .15, s.room.z);
  SHOPS.push(s); ROOMS2.push(s); return s;
}
const doorMat2 = new THREE.MeshStandardMaterial({ map: doorTex, roughness: .8, color: 0xb8a48c });
function door2(x, z, ry, w = 1.4, h = 2.3){ const d = new THREE.Mesh(new THREE.PlaneGeometry(w, h), doorMat2); d.position.set(x, h / 2 + .15, z); d.rotation.y = ry; scene.add(d); }
// the city kinds without a stage-19 room: a base room each (the city's shops of that kind open it)
const KIND2 = {
  butcher: { name: 'جزارة', keeper: 'المعلم سيد الجزار', items: [{ label: 'كيلو لحمة', price: 35, hp: 0, say: 'لحمة بلدي من الآخر' }, { label: 'سندوتش كبدة', price: 10, hp: 35, say: 'كبدة إسكندراني' }] },
  fish: { name: 'أسماك', keeper: 'الريس حمدي', items: [{ label: 'سمك بوري مشوي', price: 30, hp: 70, say: 'من البحر للطاسة' }, { label: 'جمبري', price: 45, hp: 90, say: 'جمبري أنفوشي' }] },
  books: { name: 'مكتبة', keeper: 'عم حسين', items: [{ label: 'جرنال النهارده', price: 3, say: 'اقرا الحوادث', fx: 'talk' }, { label: 'كتاب', price: 20, say: 'كتاب حلو هيعجبك', fx: 'talk' }] },
  sweets: { name: 'حلواني', keeper: 'الحاج ماجد', items: [{ label: 'بسبوسة', price: 8, hp: 25, say: 'بالسمنة البلدي' }, { label: 'جاتوه', price: 12, hp: 30, say: 'ألف هنا' }] },
  gold: { name: 'جواهرجي', keeper: 'الحاج بطرس', items: [{ label: 'خاتم فضة (هدية)', price: 150, say: 'هتفرّحها' }, { label: 'سلسلة دهب (هدية)', price: 900, say: 'دهب عيار ٢١… مبروك' }] },
  clothes: { name: 'هدوم', keeper: 'كابتن وليد', items: [] },
};
for (const [id, d] of Object.entries(KIND2)) room2({ id, ...d, out: new THREE.Vector3(1e6, 0, 1e6), outYaw: 0, color: '#333', base2: true });
// the city's shops of these trades go into their own rooms now
Object.assign(CSHOP_KIND, { butcher: 'butcher', fish: 'fish', books: 'books', sweets: 'sweets', gold: 'gold', clothes: 'clothes' });
{ const _ecs2 = enterCityShop; enterCityShop = function(s){
  const kind = CSHOP_KIND[s.k]; const base = ROOMS2.find(b => b.base2 && b.id === kind);
  if (!base) return _ecs2(s);
  const px = CSHOP_PROXY[kind] ||= Object.create(base);
  px.name = s.name; px.out = new THREE.Vector3(s.door.x, .15, s.door.z); px.outYaw = s.door.yaw; px.style = styleAt(s.x, s.z); px.seed = Math.round(s.x * 7 + s.z * 13) || 1; px.keeper = s.keeper || base.keeper;
  enterShop(px);
}; }
// the story's places
if (typeof STORY_HOUSES !== 'undefined'){
  for (const [k, h] of Object.entries(STORY_HOUSES)){ const d = h.door;
    room2({ id: 'home', name: h.name, out: new THREE.Vector3(d.x, .15, d.z + 1), outYaw: 0, W: 9, D: 7, H: 3.2, style: 'old', seed: k === 'shadia' ? 5 : 11, lightK: .9, color: '#5a2a14' }); }
}
if (typeof VILLA !== 'undefined' && VILLA.cx !== undefined){
  room2({ id: 'villa', name: 'فيلا الحاج العربي', out: new THREE.Vector3(VILLA.cx + 6.5, .15, VILLA.cz + .9), outYaw: 0, W: 16, D: 12, H: 3.8, style: 'modern', seed: 3, cam: 4.6, lightK: 1.3, color: '#8a6a1a' });
}
{ const f = RLV(269, .15, 86.25);   // Shams's workshop: a small door in the front of the garage (the story's scenes stay in front of it)
  door2(f.x, f.z, 0, 1.2, 2.2);
  room2({ id: 'workshop', name: 'ورشة الأسطى شمس', out: new THREE.Vector3(f.x, .15, f.z + 1.1), outYaw: 0, W: 14, D: 11, H: 5, ownShell: true, style: 'old', seed: 7, cam: 4.4, lightK: 1.2, color: '#20262c' }); }

// what you can do inside the places without a counter (and the clothes shop's counter opens the clothes)
{ const _sa = shopAction; shopAction = function(){
  const s = SHOPIN.s; if (!s || !ROOMS2.includes(s) && !(s.base2 || Object.getPrototypeOf(s) && Object.getPrototypeOf(s).base2)) return _sa();
  const p = hero.pos;
  if (Math.hypot(p.x - s.doorIn.x, p.z - s.doorIn.z) < 1.4) return { text: `اخرج من ${s.name}`, fn: exitShop };
  if (s.id === 'clothes' && Math.hypot(p.x - s.counter.x, p.z - s.counter.z) < 2.4) return { text: 'اتفرج على الهدوم', fn: () => { if (typeof openShop === 'function') openShop(); } };
  if (s.items && s.items.length && Math.hypot(p.x - s.counter.x, p.z - s.counter.z) < 2.4) return { text: `اشتري من ${s.keeper}`, fn: () => openShopMenu(s) };
  return null;
}; }
// in the homes: the family; at the villa: the maid; in the workshop: the apprentice (only outside the story's own scenes there)
const HOMEFOLK = { home: ['أم شادية', 'أم إسلام'], villa: ['داده سعاد'], workshop: ['صبي الورشة'] };
for (const s of ROOMS2) if (HOMEFOLK[s.id]) s.keeper = s.id === 'home' ? HOMEFOLK.home[s.seed === 5 ? 0 : 1] : HOMEFOLK[s.id][0];
{ const LINES = { home: ['اتفضل يا ابني… البيت بيتك', 'تشرب شاي؟', 'سلّم على أمك'], villa: ['الحاج مش هنا دلوقتي', 'اتفضل استنى في الصالون', 'متلمسش حاجة يا ابني'], workshop: ['الأسطى مش موجود', 'محتاج حاجة؟', 'خلي بالك من الزيت'] };
  for (const s of ROOMS2) if (LINES[s.id]) s.onEnter = r => setTimeout(() => { if (SHOPIN.s === r && r.keeperN) say(r.keeperN, rpick(LINES[r.id]), 2.4); }, 900); }

// ---------- the port warehouse: real stock (racks, crates, drums, lamps, a hand truck) ----------
(async () => {
  if (typeof PORT === 'undefined' || !PORT.shed) return;
  const need = ['worn-metal-rack', 'wooden-crate-01', 'wooden-crate-02', 'barrel-01', 'barrel-02', 'hanging-industrial-lamp', 'hand-truck', 'industrial-storage-cart', 'cardboard-box-01'];
  for (let i = 0; i < 120 && !(PH_WAIT['cashregister-01']); i++) await new Promise(r => setTimeout(r, 1000));   // after the stage 19 set
  await phNeed(need);
  const { x0, x1, z0, z1 } = PORT.shed, g = new THREE.Group(); scene.add(g);
  const put = (n, x, y, z, ry = 0, s = 1, solid = true) => { const M = PHM[n]; if (!M) return; const o = new THREE.Group(); for (const p of M.parts){ const m = new THREE.Mesh(p.geo, p.mat); m.castShadow = !LOW; m.receiveShadow = true; o.add(m); } o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s); g.add(o);
    if (solid){ o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o); ogAdd({ minX: b.min.x, maxX: b.max.x, minZ: b.min.z, maxZ: b.max.z }); } };
  for (let i = 0; i < 5; i++) put('worn-metal-rack', x0 + 13.5 + i * 1.6, .17, z0 + .7, 0, 1.1);
  for (let i = 0; i < 5; i++) for (let k = 0; k < 2; k++) put(k ? 'wooden-crate-02' : 'cardboard-box-01', x0 + 13.4 + i * 1.6, .17 + .03 + (k ? 1.15 : .02), z0 + .7, 0, k ? .8 : 1, false);
  for (const [x, z, n] of [[x1 - 1.2, z0 + 9.5, 'barrel-01'], [x1 - 1.9, z0 + 10.2, 'barrel-02'], [x1 - 1.2, z0 + 10.9, 'barrel-01'], [x1 - 2, z0 + 11.6, 'barrel-02']]) put(n, x, .17, z, Math.random() * 6, 1);
  put('industrial-storage-cart', x1 - 2.2, .17, z0 + 4, Math.PI / 2, 1); put('hand-truck', x0 + 12.4, .17, z1 - 2.4, .5, 1);
  for (let i = 0; i < 4; i++) put('wooden-crate-01', x1 - 1.4, .17 + i * .36, z0 + 2.2, 0, 1, i === 0);
  for (const x of [x0 + 5, (x0 + x1) / 2, x1 - 5]) put('hanging-industrial-lamp', x, 8 - 1.36, (z0 + z1) / 2, 0, 1, false);
})();
