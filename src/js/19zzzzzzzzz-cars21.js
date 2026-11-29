// ================= stage 21: cars (1) — jumping out of a moving car =================
// Getting out at speed: the hero throws himself out of the door, rolls on the road (it hurts a little, more when fast)
// and the empty car rolls on by itself until it slows down or hits something. A moto at speed: you let go and slide.
const ROLLOUT = { on: false, t: 0 }, COAST21 = new Set();
{ const _ax = animExit; animExit = function(){
  const v = hero.veh;
  if (!v || Math.abs(v.speed) <= 4 || v.type === 'boat' || CARANIM.on || ROLLOUT.on) return _ax();
  const sp = v.speed, F = carFwd(v), L = carLeft(v), moto = v.type === 'moto';
  let side = 1; const out = s => v.pos.clone().addScaledVector(L, (moto ? .9 : 1.45) * s);
  let P = out(1); if (staticBlocked(P.x, P.z, .3) || vehBlockedAt(P.x, P.z, .2, v)){ side = -1; P = out(-1); }
  exitVehicle(true);
  if (moto){ v.fallen = true; v.mesh.rotation.set(0, v.yaw, side * 1.35); }
  v.coast = { sp: sp * (moto ? .8 : 1), spin: moto ? (Math.random() - .5) * 1.2 : 0 }; COAST21.add(v);
  hero.pos.set(P.x, groundY(P.x, P.z), P.z);
  hero.knock.set(F.x * sp * .55 + L.x * side * 3.2, 0, F.z * sp * .55 + L.z * side * 3.2);
  hero.d.yaw = Math.atan2(F.x, F.z) + side * .5;
  Object.assign(ROLLOUT, { on: true, t: 0, sp: Math.abs(sp) });
  hero.d.downT = Math.abs(sp) > 9 ? 1.4 : .9; MOVE.land = hero.d.downT;
  heroDamage(clamp((Math.abs(sp) - 4) * 1.6, 2, 30) * DIFF.dmg, 'crash'); hero.inv = Math.max(hero.inv, .2);
  thud(.9); if (!moto) doorSfx(); shake = Math.max(shake, .35); buzz(40);
}; }
// the roll on the road, then the existing lying / getting up takes over
function rollOutUpdate(dt){
  const R = ROLLOUT; if (!R.on) return;
  R.t += dt; if (R.t > .75 || hero.veh){ R.on = false; return; }
  if (CLIPS_READY && CLIPS.roll) hero.d.strike = { clip: 'roll', t: .15 + R.t * 2.4 };
  if (Math.random() < dt * 14) burst('dust', hero.pos.clone().setY(hero.pos.y + .1), null, 1, .35);
}
// the empty car rolls on
function coastUpdate(dt){
  for (const v of COAST21){
    const C = v.coast; if (!C || hero.veh === v || v.wrecked){ v.coast = null; COAST21.delete(v); continue; }
    const F = carFwd(v), nx = v.pos.x + F.x * C.sp * dt, nz = v.pos.z + F.z * C.sp * dt, ny = v.yaw + C.spin * dt;
    const hit = (x, z, y) => vCircles(v, x, z, y).some(c => (staticBlocked(c.x, c.z, c.r) && (v.coastWhy = 'wall')) || (vehBlockedAt(c.x, c.z, c.r, v) && (v.coastWhy = 'car')) || (!inWorld(c.x, c.z) && (v.coastWhy = 'world')));
    const bad = hit(nx, nz, ny) && !hit(v.pos.x, v.pos.z, v.yaw);   // already touching (a parked spot by a wall): let it roll free
    if (bad){
      if (Math.abs(C.sp) > 3){ const imp = Math.abs(C.sp); if (v.type !== 'moto') dentCar(v, 0, Math.sign(C.sp) * 2, Math.min(1, imp * .06)); v.dmg = (v.dmg || 0) + imp * 2.5;
        if (v.pos.distanceTo(hero.pos) < 60){ if (typeof crashSfx === 'function') crashSfx(imp); else thud(1); } }
      v.coast = null; COAST21.delete(v); continue;
    }
    v.pos.x = nx; v.pos.z = nz; if (C.spin){ v.yaw = ny; v.mesh.rotation.y = ny; }
    // anyone in the way
    if (Math.abs(C.sp) > 2.5) for (const n of npcs){ if (n.state === 'hidden' || n.state === 'dead' || n.state === 'down' || !n.g.visible) continue;
      const q = n.g.position; if (Math.hypot(q.x - nx, q.z - nz) < 1.5){ npcHit(n, Math.abs(C.sp) > 8 ? 4 : 2); n.downT = Math.max(n.downT || 0, 3); n.fly = { vx: F.x * C.sp * .5, vz: F.z * C.sp * .5, vy: 2.5, y: q.y + .2 }; C.sp *= .8; } }
    C.sp *= Math.exp(-dt * (v.type === 'moto' ? 1.8 : .55)); C.spin *= Math.exp(-dt * 2);
    if (Math.abs(C.sp) < .25){ v.coast = null; COAST21.delete(v); }
  }
}
{ const _cu = carAnimUpdate; carAnimUpdate = function(dt){ _cu(dt); rollOutUpdate(dt); coastUpdate(dt); }; }
window.ROLLOUT = ROLLOUT;

// ---------- pulling a driver out: he really comes out of the seat, in step with the hero's pull ----------
// The two Mixamo moves («Removing Driver» / «Being Pulled Out») are a pair: started together they line up. The driver
// starts sitting at the wheel, is dragged out of the door and falls on the road; then he gets up and runs off, or
// chases the car shouting (19v-street-life.js).
const JACK_RATE = 1.9, JACK_S0 = .2;
// In the Mixamo move he is lifted straight up first and only then comes out sideways (their car is roomier): in our
// cars his head went through the roof. So he comes out of the door AS he is lifted (same end point, earlier travel).
function pulledOutEase(){
  const C = CLIPS.pulledOut; if (!C || !C.rm || C.rmEased) return; C.rmEased = true;
  const F = C.n, ex = C.rm[(F - 1) * 2], ez = C.rm[(F - 1) * 2 + 1];
  for (let f = 0; f < F; f++){ const t = f / C.fps, k = clamp((t - 1.8) / 1.1, 0, 1), e = Math.pow(k * k * (3 - 2 * k), .6); C.rm[f * 2] = ex * e; C.rm[f * 2 + 1] = ez * e; }
}
{ const _aj = animJack; animJack = function(c){
  _aj(c);
  const A = CARANIM; if (!A.on || A.kind !== 'jack' || A.c !== c || !CLIPS.pulledOut || !CLIPS.pulledOut.rm) return;
  const dr = npcs.find(n => n.state === 'hidden' && !n.role && !n.crowd && !n.thug && n.r3); if (!dr) return;
  pulledOutEase();
  const vy = c.rotation.y, L = new THREE.Vector3(Math.cos(vy), 0, -Math.sin(vy)), F = new THREE.Vector3(Math.sin(vy), 0, Math.cos(vy));
  const seat = c.position.clone().addScaledVector(L, .42).addScaledVector(F, -.15);
  const R = CLIPS.pulledOut.rm, lx = R[(CLIPS.pulledOut.n - 1) * 2], lz = R[(CLIPS.pulledOut.n - 1) * 2 + 1];
  dr.role = 'jacked'; dr.g.visible = true; dr.g.position.set(seat.x, groundY(seat.x, seat.z), seat.z);
  dr.yaw = vy + Math.PI / 2 - Math.atan2(lx, lz); dr.g.rotation.y = dr.yaw;   // so his travel in the move goes out of the door
  dr.state = 'down'; dr.prevState = 'goto'; dr.downClip = 'pulledOut'; dr.downRate = JACK_RATE; dr.downAt = JACK_S0 / JACK_RATE; dr.downT = (CLIPS.pulledOut.dur - JACK_S0) / JACK_RATE + .5; dr.fightT = 0; dr.rmClip = null;
  dr.jackWait = true; A.dr = dr;
}; }
// when the hero takes the car, the ordinary carjack would bring out a second driver: keep ours instead
{ const _cj = carjack; carjack = function(c){
  const A = CARANIM, ours = A.kind === 'jack' && A.c === c ? A.dr : null; if (A.kind === 'jack') A.dr = null;
  const before = new Set(npcs.filter(n => n.role === 'jacked'));
  _cj(c);
  if (!ours) return;
  const extra = npcs.find(n => n.role === 'jacked' && !before.has(n) && n !== ours);
  if (extra){ ours.tx = extra.tx; ours.tz = extra.tz; ours.speed = extra.speed; ours.onArrive = extra.onArrive; ours.chaseT = extra.chaseT || 0;
    extra.state = 'hidden'; extra.g.visible = false; extra.role = null; extra.chaseT = 0; extra.onArrive = null; }
  else { const s = sidewalkNear(ours.g.position, 6); ours.tx = s.x; ours.tz = s.z; ours.speed = 3.2; ours.onArrive = n => { n.state = 'hidden'; n.g.visible = false; n.role = null; }; }
  ours.jackWait = false;
}; }
// skipping the pull (pressing again): he is already out, lying by the door
{ const _ce = carAnimEnd; carAnimEnd = function(skip){ const A = CARANIM, dr = A.kind === 'jack' ? A.dr : null; _ce(skip); if (dr && skip && dr.state === 'down' && dr.downClip === 'pulledOut') dr.downAt = Math.max(dr.downAt, (CLIPS.pulledOut.dur * .8) / JACK_RATE); }; }
