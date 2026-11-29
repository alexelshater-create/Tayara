// ================= stage 21: cars (3) — doors that open =================
// tools/cars_doors.py cut the two front doors (and their windows) off every street car and wrote assets/props/cars.json:
// where each door's hinge is, which way it opens, the driver's seat, the handles. Here the doors become hinged parts:
// they open as the hero reaches the handle and close behind him (getting in, getting out, pulling a driver out); a door
// you jump out of at speed stays open. Inside, the hero is seen sitting at the wheel.
const CJ = await fetch('assets/props/cars.json').then(r => r.json()).catch(() => ({}));
const DOOR_MAX = 1.15;   // how far a door opens (rad)
const DOORS_MOVING = new Set();
// sfSkin adds one child per model piece, in order: give them their names back
function sfNameParts(g, model, from){ const P = SFM[model]; if (!P) return; let i = 0; for (const c of g.children.slice(from)){ if (!c.visible || c.userData.fx || c.isLight || c.userData.keep) continue; if (i < P.length) c.name = P[i++].name; } }
function carDoors(g, model){
  const J = CJ[model]; if (!J || g.userData.doors) return;
  const D = {};
  for (const [side, key] of [['L', 'doorL'], ['R', 'doorR']]){
    const d = J[key]; if (!d) continue;
    const H = new THREE.Vector3(-d.hinge[0], d.hinge[1], -d.hinge[2]);   // the game turns the models round (they face +z)
    const piv = new THREE.Object3D(); piv.position.copy(H); piv.userData.doorPivot = true;
    for (const c of g.children.slice()) if (c.isMesh && (c.name === d.node || c.name.startsWith(d.node + '_'))){ c.geometry.translate(-H.x, -H.y, -H.z); c.position.set(0, 0, 0); g.remove(c); piv.add(c); }
    if (!piv.children.length) continue;
    g.add(piv); D[side] = { piv, open: d.open || (side === 'L' ? -1 : 1), a: 0, to: 0, sp: 6, g };
  }
  // the windows are seen from both sides (from inside the car, too); the dark cabin stays one-sided
  g.traverse(o => { if (o.isMesh && /glass/i.test(o.name) && o.material && o.material.side !== THREE.DoubleSide){ o.material.side = THREE.DoubleSide; o.material.depthWrite = false; o.material.opacity = Math.min(o.material.opacity, .4); o.material.roughness = .05; o.material.metalness = .5; } });
  g.userData.doors = D; g.userData.cj = J;
}
{ const _sk = sfSkin; sfSkin = function(g, model, tint){
  const from = g ? g.children.length : 0, r = _sk(g, model, tint);
  if (r){ g.userData.doors = null; sfNameParts(g, model, from); carDoors(g, model); }
  return r;
}; }
// the cars already in the street (skinned before this file): find their pieces again
for (const g of [...traffic, ...vehicles.map(v => v.mesh)]){
  const m = g && g.userData.sf; if (!m || !CJ[m] || g.userData.doors) continue;
  const first = g.children.findIndex(c => c.visible && !c.userData.fx && !c.isLight && !c.userData.keep); if (first < 0) continue;
  sfNameParts(g, m, first); carDoors(g, m);
}
// ---------- moving a door ----------
function doorOf(v, side){ const g = v && (v.mesh || v), D = g && g.userData.doors; return D ? D[side === -1 || side === 'R' ? 'R' : 'L'] : null; }
function doorTo(v, side, to, sp = 6, delay = 0){ const d = doorOf(v, side); if (!d) return; if (d.to === to && !delay) return; d.to = to; d.sp = sp; d.delay = delay; DOORS_MOVING.add(d); }
function doorsUpdate(dt){
  for (const d of DOORS_MOVING){
    if (d.delay > 0){ d.delay -= dt; continue; }
    const was = d.a; d.a += (d.to - d.a) * (1 - Math.exp(-dt * d.sp));
    if (Math.abs(d.to - d.a) < .01){ d.a = d.to; DOORS_MOVING.delete(d); if (d.to === 0 && was > .02 && d.g.position.distanceTo(hero.pos) < 40) playS('door', .55) || doorSfx(); }
    d.piv.rotation.y = d.open * d.a * DOOR_MAX;
  }
}
// ---------- the seat from the model ----------
{ const _sp = seatPos; seatPos = function(v, side = 1){
  const J = v && v.mesh && v.mesh.userData.cj; if (!J || !J.seat) return _sp(v, side);
  return v.pos.clone().addScaledVector(carLeft(v), Math.abs(J.seat[0]) * side).addScaledVector(carFwd(v), -J.seat[2]);
}; }
// ---------- the door follows the hero's hands (clip times in the Mixamo moves) ----------
// carEnter: reaches the handle ≈0.95 s, the door is wide by ≈1.7 s, he sits by ≈3 s, pulls it shut ≈3.6–4.2 s
// carExit: pushes it open ≈0.45 s, out by ≈3.5 s, shuts it ≈4.2 s · pullDriver: yanks it open at once
{ const _au = carAnimUpdate; carAnimUpdate = function(dt){
  const A = CARANIM;
  if (A.on && (A.atDoor || A.kind === 'exit')){
    const P = CA_PART[A.kind], ct = P ? P[1] + (A.t + dt) * P[3] : 0;
    if (A.kind === 'enter') doorTo(A.v, A.side, ct < .95 ? 0 : ct < 3.55 ? 1 : 0, ct < 3.55 ? 4.5 : 7.5);
    else if (A.kind === 'exit') doorTo(A.v, A.side, ct < .45 ? 0 : ct < 4.2 ? 1 : 0, ct < 4.2 ? 4 : 7.5);
    else if (A.kind === 'jack') doorTo(A.c, 1, ct < .3 ? 0 : 1, 9);
  }
  _au(dt); doorsUpdate(dt);
}; }
{ const _ae = carAnimEnd; carAnimEnd = function(skip){
  const A = CARANIM, kind = A.kind, v = A.v, c = A.c, side = A.side, on = A.on; _ae(skip);
  if (!on) return;
  if (kind === 'jack') doorTo(c, 1, 0, 7.5, .35);   // he is in: the door slams behind him
  else if (skip && (kind === 'enter' || kind === 'exit')) doorTo(v, side, 0, 7.5);
}; }
// jumping out at speed: the door is flung open and stays open
{ const _ax2 = animExit; animExit = function(){ const v = hero.veh, sp = v ? Math.abs(v.speed) : 0, wasRoll = ROLLOUT.on; _ax2(); if (v && !hero.veh && sp > 4 && !wasRoll && ROLLOUT.on){ const L = carLeft(v), side = hero.pos.clone().sub(v.pos).dot(L) >= 0 ? 1 : -1; doorTo(v, side, .85 + Math.random() * .15, 10); } }; }
// getting in by any other way (a skipped / instant entry) closes what was left open on that car
{ const _ev = enterVehicle; enterVehicle = function(v){ _ev(v); if (hero.veh === v && !CARANIM.on){ for (const s of ['L', 'R']){ const d = doorOf(v, s); if (d && d.to > 0) doorTo(v, s, 0, 7.5, .25); } } }; }

// ---------- the hero sitting at the wheel ----------
const _seatV = new THREE.Vector3();
{ const _uc = updateCamera; updateCamera = function(dt){
  const v = hero.veh, hd = hero.d, J = v && v.mesh && v.mesh.userData.cj;
  if (J && J.seat && hd.is3D && CLIPS_READY && CLIPS.driving && v.type !== 'moto' && !ST.kind && !SCENE.hideHero){
    const C = CLIPS.driving, R = hd.R, hp = (R && R.J && R.J.pelvis ? R.J.pelvis.y : .9) * (R && R.mesh ? R.mesh.scale.y || 1 : 1);
    _seatV.set(-J.seat[0], J.seat[1], -J.seat[2]); v.mesh.localToWorld(_seatV);
    hd.root.visible = true; hd.doll.visible = true; hd.blob.visible = false;
    hd.root.position.set(_seatV.x, _seatV.y - C.T.hipsP[1] * hp, _seatV.z);
    hd.faceYaw = hd.yaw = v.yaw; hd.roll = 0;
    hd.driveT = ((hd.driveT || 0) + dt) % C.dur;
    hd.strike = { clip: 'driving', t: hd.driveT }; animDoll(hd, 0, 0, dt, performance.now() / 1000);
  }
  _uc(dt);
}; }
window.CJ = CJ; window.doorTo = doorTo;
// the hero goes to the door on HIS side of the car (the other one only if his is blocked)
animEnter = function(v){
  if (v.wrecked){ banner('العربية دي اتحرقت… خلاص', 'bad', 1.6); return; }
  if (!animatedCar(v) || CARANIM.on){ enterVehicle(v); return; }
  const mine = hero.pos.clone().sub(v.pos).dot(carLeft(v)) >= 0 ? 1 : -1;
  let side = mine, S = doorStand(v, side); if (!doorFree(v, S)){ side = -mine; S = doorStand(v, side); if (!doorFree(v, S)){ enterVehicle(v); return; } }
  const locked = !!v.locked && !v.broke && !v.glassOut && isTheft(v);
  Object.assign(CARANIM, { on: true, kind: locked ? 'smash' : 'enter', v, t: 0, from: hero.pos.clone(), S, side, yaw: v.yaw - side * Math.PI / 2, doorDone: false, hitDone: false, atDoor: false, walkT: 0 });
  hero.locked = true; hero.vel.set(0, 0, 0);
};
