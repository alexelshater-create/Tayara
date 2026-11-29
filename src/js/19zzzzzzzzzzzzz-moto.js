// ================= stage 21: getting on and off the motorbike =================
// Mixamo has no move for it, so it is built here on the rig: the hero stands at the bike's left, takes the bars, swings
// his right leg back, up and over the seat while his body moves across onto it, and settles into the riding pose.
// Getting off is the same backwards. Pressing the gas during it simply waits until he is on.
const MOUNT = { on: false };
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
function motoSidePos(v){ return v.pos.clone().addScaledVector(carLeft(v), .62).addScaledVector(carFwd(v), -.2); }
function motoSeatRoot(v, hd){ return new THREE.Vector3(v.pos.x - Math.sin(v.yaw) * .25, v.pos.y + .86 - hd.hipY, v.pos.z - Math.cos(v.yaw) * .25); }   // as 24-main-update.js puts the rider
// u: 0 = standing by the bike, 1 = sitting on it
function mountPose(hd, v, u){
  const R = hd.R, B = R.bones, H = R.H;
  poseRig(R, 'moto', 0, {});   // arms on the bars, back bent: the riding pose, then the legs and the height by u
  const seatY = B.root.position.y;
  // right leg: back and out (0–.4), over the seat (.4–.75), down onto the peg (.75–1)
  const up = smooth(0, .4, u) * (1 - smooth(.62, .95, u)), over = smooth(.35, .75, u), sit = smooth(.7, 1, u);
  brot(B.upperLegR, .55 * up * (1 - over) + (-1.15) * sit - .35 * over * (1 - sit), 0, -1.25 * up - .18 * sit);
  brot(B.lowerLegR, .2 + .85 * up + (1.35 - .2) * sit, 0, 0);
  // left leg: stays on the ground until he is over, then onto its peg
  const ls = smooth(.55, 1, u); brot(B.upperLegL, -1.15 * ls, 0, .18 * ls); brot(B.lowerLegL, .1 + 1.25 * ls, 0, 0);
  // the body: leans over the bike a little while the leg goes over, the hips come down onto the seat
  brot(B.pelvis, .25 * ls + .12 * up, 0, -.18 * up); addRot(B.chest, 0, 0, .12 * up);
  B.root.position.y = seatY * smooth(.45, 1, u) + .05 * H * up;
  // where he is: by the side → over the seat
  const S = motoSidePos(v), T = motoSeatRoot(v, hd), m = smooth(.25, .85, u), y0 = groundY(S.x, S.z);
  hd.root.position.set(S.x + (T.x - S.x) * m, y0 + (T.y - y0) * smooth(.45, 1, u), S.z + (T.z - S.z) * m);
  hd.faceYaw = hd.yaw = v.yaw; hd.root.visible = true; hd.P.legL.visible = hd.P.legR.visible = false;
}
{ const _ev = enterVehicle; enterVehicle = function(v){
  const ok = v && v.type === 'moto' && !v.fallen && hero.d.is3D && CLIPS_READY && hero.d.R && !hero.veh && !MOUNT.on && state === 'play';
  _ev(v);
  if (ok && hero.veh === v){ Object.assign(MOUNT, { on: true, dir: 1, t: 0, dur: .95, v }); }
}; }
{ const _ex = exitVehicle; exitVehicle = function(force){
  const v = hero.veh, ok = v && v.type === 'moto' && !force && !v.fallen && Math.abs(v.speed) < 3 && hero.d.is3D && CLIPS_READY && hero.d.R && !MOUNT.on;
  _ex(force);
  if (ok && !hero.veh){
    const S = motoSidePos(v); if (!staticBlocked(S.x, S.z, .25)){ hero.pos.set(S.x, groundY(S.x, S.z), S.z); }
    hero.d.yaw = v.yaw; Object.assign(MOUNT, { on: true, dir: -1, t: 0, dur: .85, v }); hero.locked = true;
  }
}; }
{ const _uc = updateCamera; updateCamera = function(dt){
  const M = MOUNT;
  if (M.on){
    M.t += dt; const k = Math.min(1, M.t / M.dur), u = M.dir > 0 ? k : 1 - k, v = M.v;
    if ((M.dir > 0 && hero.veh !== v) || (M.dir < 0 && hero.veh) || state !== 'play'){ M.on = false; hero.locked = false; }
    else {
      if (M.dir > 0){ v.speed = 0; }   // he is not on yet
      mountPose(hero.d, v, u);
      if (k >= 1){ M.on = false; if (M.dir < 0){ hero.locked = false; hero.d.P.legL.visible = hero.d.P.legR.visible = true; } }
    }
  }
  _uc(dt);
}; }
window.MOUNT = MOUNT;
window.SFM = SFM;

// ---------- no more box bikes: every moto is a real motorbike or a Vespa, every tuk-tuk the real one ----------
// (both models were already loaded for the traffic; the parked / story / hero bikes still wore stage 1's boxes)
function realBike(g, kind){
  if (!g || g.userData.sf) return false;
  const model = kind === 'tuk' ? 'tuktuk' : (Math.random() < .55 ? 'motorcycle' : 'vespa');
  if (!SFM[model] || !sfSkin(g, model)) return false;
  for (const c of g.children) if (c.userData.wheelPivot && !c.visible) c.userData.wheelPivot = false;   // the old box wheels stay hidden and out of the list
  return true;
}
{ const _mm = makeMoto; makeMoto = function(color){ const g = _mm(color); realBike(g, 'moto'); return g; }; }
{ const _mt = makeTuktuk; makeTuktuk = function(color){ const g = _mt(color); realBike(g, 'tuk'); return g; }; }
for (const v of vehicles) if ((v.type === 'moto' || v.type === 'tuk') && realBike(v.mesh, v.type)){
  if (v.type === 'moto') v.wheels = v.mesh.children.filter(c => c.userData.wheelPivot && c.visible).map(pv => ({ pivot: pv, mesh: pv.children[0], front: pv.userData.front, r: .27 }));
}
// the sports car of the races: the newest car in the game, the Elantra, in its own colour
for (const v of vehicles) if (v.type === 'sport' && !v.mesh.userData.sf && SFM.elantra){ const col = v.mesh.children[0] && v.mesh.children[0].material && v.mesh.children[0].material.color ? '#' + v.mesh.children[0].material.color.getHexString() : '#c0392b'; sfSkin(v.mesh, 'elantra', col); }
