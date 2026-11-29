// ================= stage 21: the street's animals — real cats and pigeons (Sketchfab, CC BY: credits in assets/props/animals/CREDITS.md) =================
// The box cats of stage 9 are gone. Around the hero there are always a few street cats: they sit, wash, sleep, eat,
// stroll along the pavement, and bolt when you come too close or a car comes at them. Pigeons peck about in small
// flocks; a step too close, a car or a shot and the whole flock takes off and flies away over the roofs, and a while
// later a flock lands somewhere else. Only the ones near the hero exist (a pool), so the cost stays small.
const ANML = { ready: false, M: {}, cats: [], birds: [], flocks: [], scare: null };
const ANML_DEF = {
  catgrey:    { file: 'catgrey/scene.gltf', len: .46, yaw: -Math.PI / 2, clips: { idle: 'A_idle', walk: 'A_walk', run: 'A_run', toSit: 'AtoB', sit: 'B_idle', wash: 'B_wash', sleep: 'C_Sleep', eat: 'A_eat_no_loop' }, walkSp: .55, runSp: 3.6 },
  catbicolor: { len: .46, yaw: 0, clips: { walk: 'Animation' }, walkSp: .5, runSp: 3.2 },
  pigeon:     { file: 'pigeon/scene.gltf', len: .32, yaw: 0, clips: { idle: 'BirdRig|Standing Idle', takeoff: 'BirdRig|Takeoff', fly: 'BirdRig|Flapping', glide: 'BirdRig|Gliding', land: 'BirdRig|Landing' } },
};
// a skinned model copied with its own bones
function animalClone(src){
  const c = src.clone(true), map = new Map(), a = [], b = [];
  src.traverse(o => a.push(o)); c.traverse(o => b.push(o)); a.forEach((o, i) => map.set(o, b[i]));
  c.traverse(o => { if (o.isSkinnedMesh){ const sk = o.skeleton; o.bind(new THREE.Skeleton(sk.bones.map(x => map.get(x)), sk.boneInverses), o.bindMatrix); o.frustumCulled = false; o.castShadow = !LOW; } });
  return c;
}
(async () => {
  try {
    const { GLTFLoader } = await import('three/addons/GLTFLoader.js'); const ld = new GLTFLoader();
    await Promise.all(Object.keys(ANML_DEF).map(async name => {
      const g = await ld.loadAsync(`assets/props/animals/${ANML_DEF[name].file || name + '.glb'}`).catch(() => null); if (!g) return;
      const D = ANML_DEF[name], clips = {}; for (const k in D.clips){ const c = g.animations.find(a => a.name === D.clips[k]); if (c) clips[k] = c; }
      // size it from the posed body (skinned rest poses can be anything): first frame of its idle / walk
      const probe = animalClone(g.scene), mx = new THREE.AnimationMixer(probe), c0 = clips.idle || clips.walk; if (c0){ mx.clipAction(c0).play(); mx.update(0); }
      probe.updateMatrixWorld(true); const box = new THREE.Box3(), v = new THREE.Vector3();
      probe.traverse(o => { if (!o.isSkinnedMesh) return; const P = o.geometry.attributes.position; for (let i = 0; i < P.count; i += 2){ v.fromBufferAttribute(P, i); o.applyBoneTransform(i, v); v.applyMatrix4(o.matrixWorld); box.expandByPoint(v); } });
      const sz = box.getSize(new THREE.Vector3()), k = D.len / Math.max(sz.x, sz.z), ctr = box.getCenter(new THREE.Vector3());
      ANML.M[name] = { scene: g.scene, clips, k, off: new THREE.Vector3(-ctr.x * k, -box.min.y * k, -ctr.z * k), long: sz.z >= sz.x ? 'z' : 'x', size: sz.clone().multiplyScalar(k) };
    }));
    ANML.ready = !!(ANML.M.catgrey || ANML.M.pigeon);
  } catch (e){ console.warn('animals', e); }
})();
function animalMake(name){
  const M = ANML.M[name], D = ANML_DEF[name]; if (!M) return null;
  const inner = animalClone(M.scene); inner.scale.setScalar(M.k); inner.position.copy(M.off).applyAxisAngle(new THREE.Vector3(0, 1, 0), D.yaw || 0); inner.rotation.y = D.yaw || 0;
  const g = new THREE.Group(); g.add(inner); scene.add(g);
  const mixer = new THREE.AnimationMixer(inner), acts = {};
  for (const k in M.clips){ acts[k] = mixer.clipAction(M.clips[k]); }
  for (const k of ['takeoff', 'land', 'eat', 'toSit']) if (acts[k]){ acts[k].setLoop(THREE.LoopOnce); acts[k].clampWhenFinished = true; }
  return { name, g, inner, mixer, acts, cur: null, D, M };
}
function animalPlay(a, k, fade = .25, speed = 1){
  const act = a.acts[k] || a.acts.idle || a.acts.walk; if (!act) return; act.timeScale = speed;
  if (a.cur === act) return;
  act.reset().play(); if (a.cur) a.cur.crossFadeTo(act, fade, false); a.cur = act; a.curK = k;
}
// a free spot on the pavement around a point (outside buildings, not in the road if possible)
function animalSpot(cx, cz, r0, r1){
  for (let i = 0; i < 12; i++){
    const a = Math.random() * Math.PI * 2, r = r0 + Math.random() * (r1 - r0); let x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    if (typeof sidewalkNear === 'function'){ const s = sidewalkNear(new THREE.Vector3(x, 0, z), 8); if (s){ x = s.x; z = s.z; } }
    if (!inWorld(x, z) || staticBlocked(x, z, .25)) continue;
    if (Math.hypot(x - cx, z - cz) < r0 * .8) continue;
    return [x, z];
  }
  return null;
}
const CAT_N = () => LOW ? 4 : 6, FLOCK_N = () => LOW ? 1 : 2, FLOCK_SIZE = () => LOW ? 4 : 6;
function catSpawn(c, near){
  const h = hero.pos, s = animalSpot(h.x, h.z, near ? 8 : 18, near ? 22 : 36); if (!s){ c.g.visible = false; c.wait = 2; return; }
  c.g.position.set(s[0], groundY(s[0], s[1]), s[1]); c.g.rotation.y = Math.random() * 6.28; c.g.visible = true;
  c.state = 'idle'; c.t = 2 + Math.random() * 8; c.mood = pick(['idle', 'idle', 'sit', 'wash', 'sleep', 'eat']); animalPlay(c, c.acts[c.mood] ? c.mood : 'idle', 0, c.acts.idle ? 1 : 0);
  if (c.mood === 'sit' || c.mood === 'wash' || c.mood === 'sleep') c.t += 6;
}
function flockSpawn(F, near){
  const h = hero.pos, s = animalSpot(h.x, h.z, near ? 9 : 16, near ? 24 : 34); if (!s){ F.wait = 3; F.on = false; for (const b of F.birds) b.g.visible = false; return; }
  F.on = true; F.x = s[0]; F.z = s[1]; F.state = 'ground'; F.t = 0; F.landing = !near;
  for (const b of F.birds){
    let x = s[0] + (Math.random() - .5) * 2.4, z = s[1] + (Math.random() - .5) * 2.4; if (staticBlocked(x, z, .1)){ x = s[0]; z = s[1]; }
    const gy = groundY(x, z); b.g.visible = true; b.g.rotation.y = Math.random() * 6.28; b.vy = 0; b.fly = null; b.peck = Math.random() * 3;
    if (F.landing){ b.g.position.set(x - 6 + Math.random() * 2, gy + 7 + Math.random() * 2, z - 6); b.land = { x, z, gy, t: 0, dur: 1.6 + Math.random() * .6 }; animalPlay(b, 'glide', 0); }
    else { b.g.position.set(x, gy, z); b.land = null; animalPlay(b, 'idle', 0, .8 + Math.random() * .4); b.mixer.setTime(Math.random() * 4); }
  }
}
function animalsInit(){
  for (const c of cats){ c.g.visible = false; scene.remove(c.g); }   // the old box cats
  cats.length = 0;
  const names = ['catgrey', 'catgrey', 'catbicolor', 'catgrey', 'catbicolor', 'catgrey'].filter(n => ANML.M[n]);
  for (let i = 0; i < CAT_N() && names.length; i++){ const c = animalMake(names[i % names.length]); if (c){ ANML.cats.push(c); catSpawn(c, true); } }
  if (ANML.M.pigeon) for (let f = 0; f < FLOCK_N(); f++){ const F = { birds: [] }; for (let i = 0; i < FLOCK_SIZE(); i++){ const b = animalMake('pigeon'); if (b){ F.birds.push(b); ANML.birds.push(b); } } ANML.flocks.push(F); flockSpawn(F, true); }
  ANML.init = true;
}
// what frightens them: the hero on foot close by, a moving car, a shot
function animalThreat(p, rFoot, rCar){
  if (ANML.scare && ANML.scare.t > 0 && Math.hypot(ANML.scare.x - p.x, ANML.scare.z - p.z) < 18) return ANML.scare;
  const h = hero.pos;
  if (!hero.veh && Math.hypot(h.x - p.x, h.z - p.z) < rFoot && (hero.vel.lengthSq() > .3 || Math.hypot(h.x - p.x, h.z - p.z) < rFoot * .55)) return h;
  if (hero.veh && Math.abs(hero.veh.speed) > 2 && Math.hypot(h.x - p.x, h.z - p.z) < rCar) return h;
  if (typeof traffic !== 'undefined') for (const t of traffic){ if (t.userData.off || (t.userData.speed || 0) < 2) continue; if (Math.abs(t.position.x - p.x) < rCar && Math.abs(t.position.z - p.z) < rCar) return t.position; }
  return null;
}
function catUpdate(c, dt){
  const p = c.g.position, h = hero.pos, d = Math.hypot(p.x - h.x, p.z - h.z);
  if (d > 60){ catSpawn(c, false); return; }
  const th = c.state !== 'run' ? animalThreat(p, 3.4, 5) : null;
  if (th){ c.state = 'run'; c.t = 1.8 + Math.random(); const ax = p.x - th.x, az = p.z - th.z, l = Math.hypot(ax, az) || 1; c.dx = ax / l; c.dz = az / l; animalPlay(c, 'run', .12, 1); if (Math.random() < .5 && d < 20) tone(900, 560, .2, 'sawtooth', .02); }
  c.t -= dt;
  if (c.state === 'run' || c.state === 'walk'){
    const sp = c.state === 'run' ? c.D.runSp : c.D.walkSp, nx = p.x + c.dx * sp * dt, nz = p.z + c.dz * sp * dt;
    if (staticBlocked(nx, nz, .15) || !inWorld(nx, nz)){ // turn along the wall
      const tx = -c.dz, tz = c.dx; if (!staticBlocked(p.x + tx * .4, p.z + tz * .4, .15)){ c.dx = tx; c.dz = tz; } else { c.dx = -c.dx; c.dz = -c.dz; } }
    else { p.x = nx; p.z = nz; p.y = groundY(nx, nz); }
    c.g.rotation.y = lerpAngle(c.g.rotation.y, Math.atan2(c.dx, c.dz), damp(10, dt));
    if (c.state === 'walk') animalPlay(c, 'walk', .3, 1);
    if (c.t <= 0){ c.state = 'idle'; c.mood = pick(['idle', 'sit', 'wash', 'idle', 'eat', 'sleep']); c.t = 4 + Math.random() * 10; animalPlay(c, c.acts[c.mood] ? c.mood : (c.acts.idle ? 'idle' : 'walk'), .35, c.acts.idle ? 1 : 0); }
  } else if (c.t <= 0){
    c.state = 'walk'; c.t = 3 + Math.random() * 6; const a = Math.random() * 6.28; c.dx = Math.sin(a); c.dz = Math.cos(a);
  }
  if (c.cur && c.cur === c.acts.eat && !c.cur.isRunning()) animalPlay(c, 'idle', .4);
}
function flockUpdate(F, dt){
  if (!F.on){ F.wait = (F.wait || 0) - dt; if (F.wait <= 0) flockSpawn(F, false); return; }
  const h = hero.pos, d = Math.hypot(F.x - h.x, F.z - h.z);
  if (d > 65 && F.state === 'ground'){ flockSpawn(F, false); return; }
  if (F.state === 'ground'){
    const th = animalThreat({ x: F.x, z: F.z }, 5.5, 8);
    if (th){ F.state = 'away'; F.t = 0; const ax = F.x - th.x, az = F.z - th.z, l = Math.hypot(ax, az) || 1;
      for (const b of F.birds){ const s = .75 + Math.random() * .5; b.fly = { vx: (ax / l + (Math.random() - .5) * .8) * 6 * s, vz: (az / l + (Math.random() - .5) * .8) * 6 * s, vy: 2.4 + Math.random() * 1.5, delay: Math.random() * .25 }; b.land = null; }
      if (d < 25) noise(.5, 1800, .12);   // the clatter of wings
    }
  }
  for (const b of F.birds){
    const p = b.g.position;
    if (b.land){ const L = b.land; L.t += dt; const k = Math.min(1, L.t / L.dur), e = 1 - (1 - k) * (1 - k);
      p.set(p.x + (L.x - p.x) * Math.min(1, dt * 3), L.gy + (1 - e) * 7, p.z + (L.z - p.z) * Math.min(1, dt * 3)); b.g.rotation.y = Math.atan2(L.x - p.x, L.z - p.z) || b.g.rotation.y;
      if (k > .6 && b.curK !== 'land') animalPlay(b, 'land', .2);
      if (k >= 1){ b.land = null; p.y = L.gy; animalPlay(b, 'idle', .4, .8 + Math.random() * .4); } continue; }
    if (b.fly){ const f = b.fly; if (f.delay > 0){ f.delay -= dt; continue; }
      if (b.curK !== 'takeoff' && b.curK !== 'fly') animalPlay(b, 'takeoff', .1, 1.4);
      if (b.curK === 'takeoff' && b.cur.time > .55) animalPlay(b, 'fly', .2, 1);
      f.vy = Math.min(4.5, f.vy + dt * 2.5); p.x += f.vx * dt; p.z += f.vz * dt; p.y += f.vy * dt; b.g.rotation.y = Math.atan2(f.vx, f.vz); continue; }
    // on the ground: peck, take a few steps
    b.peck -= dt; if (b.peck <= 0){ b.peck = 1.5 + Math.random() * 4; if (Math.random() < .5){ b.step = .5 + Math.random() * .6; b.g.rotation.y += (Math.random() - .5) * 2.4; } }
    if (b.step > 0){ b.step -= dt; const nx = p.x + Math.sin(b.g.rotation.y) * .35 * dt, nz = p.z + Math.cos(b.g.rotation.y) * .35 * dt; if (!staticBlocked(nx, nz, .08)){ p.x = nx; p.z = nz; } }
  }
  if (F.state === 'away'){ F.t += dt; if (F.t > 5){ F.on = false; F.wait = 8 + Math.random() * 10; for (const b of F.birds){ b.g.visible = false; b.fly = null; } } }
}
function animalsUpdate(dt){
  if (!ANML.ready) return; if (!ANML.init) animalsInit();
  const inside = typeof HOUSE !== 'undefined' && HOUSE.inside;
  if (ANML.scare) ANML.scare.t -= dt;
  for (const c of ANML.cats){ if (c.wait > 0){ c.wait -= dt; if (c.wait <= 0) catSpawn(c, false); continue; } c.g.visible = !inside; if (inside) continue; catUpdate(c, dt);
    if (c.g.position.distanceTo(hero.pos) < 45) c.mixer.update(dt); }
  for (const F of ANML.flocks){ if (inside){ for (const b of F.birds) b.g.visible = false; continue; } if (F.on) for (const b of F.birds) b.g.visible = true; flockUpdate(F, dt);
    if (F.on) for (const b of F.birds) if (b.g.position.distanceTo(hero.pos) < 50) b.mixer.update(dt); }
}
updateCats = function(dt){ try { animalsUpdate(dt); } catch (e){ if (!ANML.err){ ANML.err = e; console.warn('animals', e); } } };   // never stops the game
// a shot scares every animal around
{ const _fg = fireGun; fireGun = function(...a){ const r = _fg.apply(this, a); ANML.scare = { x: hero.pos.x, z: hero.pos.z, t: .6 }; return r; }; }
window.ANML = ANML;
