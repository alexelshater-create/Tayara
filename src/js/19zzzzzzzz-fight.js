// ================= stage 21: fighting that looks like fighting, and the street's own ways of moving =================
// - Real punches (Mixamo): jab → cross → hook to the head → uppercut, a body jab / elbow / knee up close, the kick.
//   The hero steps in to the distance the punch reaches, never into the other man's body.
// - The man who is hit reacts to WHERE he was hit: a light or heavy hit to the head, the stomach (he folds), the side,
//   the uppercut that throws him back; a big hit knocks him out backwards (or onto his face from behind). The body
//   travels with the clip (root motion) instead of sliding standing up.
// - The hero reacts the same way when he is hit.
// - People in the street walk differently (women, old men, the boy on his phone, a drunk now and then) and do things
//   while they stand (smoke, look around, the phone), and some sit with a drink.
const FX21 = {};

// ---------- the body moves with a clip that travels ----------
// ent keeps the last clip time per key; the travel since then (in the clip's own frame, facing +z) is turned to the yaw
const _rmA = new THREE.Vector2(), _rmB = new THREE.Vector2();
function rmAt(C, t, out){ const rm = C.rm, F = C.n, f = clamp(t * C.fps, 0, F - 1), i0 = Math.floor(f), i1 = Math.min(F - 1, i0 + 1), k = f - i0; out.set(rm[i0 * 2] + (rm[i1 * 2] - rm[i0 * 2]) * k, rm[i0 * 2 + 1] + (rm[i1 * 2 + 1] - rm[i0 * 2 + 1]) * k); return out; }
function rmStep(ent, clip, ct, yaw, pos, hp){
  const C = CLIPS[clip]; if (!C || !C.rm){ ent.rmClip = null; return; }
  if (ent.rmClip !== clip || ct < (ent.rmT ?? 0)){ ent.rmClip = clip; ent.rmT = ct; return; }
  rmAt(C, ent.rmT, _rmA); rmAt(C, ct, _rmB); ent.rmT = ct;
  const lx = (_rmB.x - _rmA.x) * hp, lz = (_rmB.y - _rmA.y) * hp; if (!lx && !lz) return;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  moveWithSlide(pos, lx * c + lz * s, -lx * s + lz * c, .3);
}
const hipOf = R => (R.J && R.J.pelvis ? R.J.pelvis.y : .9) * (R.mesh.scale.y || 1);

// ---------- the punches ----------
Object.assign(STRIKES, {
  hookHead: { clip: 'hookHead', s0: .22, tc: .5,  te: .92, rate: 1.45, dmg: 1.5, push: 1.6, big: true, react: 'side' },
  uppercut: { clip: 'uppercut', s0: .18, tc: .47, te: .85, rate: 1.4,  dmg: 1.8, push: 1.2, big: true, react: 'upper' },
  bodyJab:  { clip: 'bodyJab',  s0: .18, tc: .43, te: .8,  rate: 1.5,  dmg: 1.1, push: 1,   react: 'body' },
  elbow:    { clip: 'elbow',    s0: .5,  tc: .77, te: 1.1, rate: 1.5,  dmg: 1.4, push: 1.2, react: 'head', range: -.25 },
  knee:     { clip: 'knee',     s0: .3,  tc: .62, te: 1.15, rate: 1.4, dmg: 2,   push: 1.4, big: true, heavy: true, react: 'stomach', range: -.25 },
});
STRIKES.jab.react = 'headL'; STRIKES.cross.react = 'head'; STRIKES.hook.react = 'side'; STRIKES.kick.react = 'stomach';
for (const k of ['jab', 'cross', 'hook', 'kick']) STRIKES[k].push *= .35;   // the old pushes slid the man 1 m standing
STRIKES.kick.push = 2;
const COMBO4 = ['jab', 'cross', 'hookHead', 'uppercut'];
// how close each punch lands (centre to centre): the hero steps to this, no closer
const REACH = { jab: .95, cross: .95, hook: .85, hookHead: .85, uppercut: .75, bodyJab: .85, elbow: .7, knee: .7, kick: 1.05, swing: 1.1, stab: .8 };
{ const _pu = punch; punch = function(kind){
  if (!isGun(WEAP.cur) && WEAP.cur === 'none' && !kind && !hero.veh && !hero.locked && !MEL.atk && !MEL.grab && !MEL.dodge && CLIPS_READY && CLIPS.hookHead){
    const tg = fightTargets(weaponRange() + .9);
    MEL.combo = MEL.comboT > 0 ? MEL.combo % 4 + 1 : 1;
    kind = COMBO4[MEL.combo - 1];
    if (tg && tg.d < .8) kind = MEL.combo % 2 ? 'elbow' : 'bodyJab';   // in close: short ones
    if (!CLIPS[STRIKES[kind].clip]) kind = ['jab', 'cross', 'hook', 'hook'][MEL.combo - 1];
    const r = _pu(kind); MEL.combo = COMBO4.indexOf(kind) + 1 || MEL.combo; return r;
  }
  if (kind === 'kick' && !hero.veh && CLIPS.knee){ const tg = fightTargets(weaponRange() + .9); if (tg && tg.d < .85) kind = 'knee'; }
  return _pu(kind);
}; }
// keep the right distance while a punch goes (in, but not into him)
function fightSpacing(dt){
  const A = MEL.atk; if (!A || !A.tg) return;
  const t = A.tg, o = t.n ? t.n.g.position : t.enemy ? enemy.pos : t.cop ? t.cop.pos : null; if (!o) return;
  const p = hero.pos, dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz) || 1, want = REACH[A.kind] || .9;
  if (A.t < (A.st.tc - A.st.s0) / A.st.rate){   // before the hit lands: close in / back off smoothly
    const err = d - want, k = Math.min(1, dt * 10), step = clamp(err * k, -.06, .12);
    if (Math.abs(err) > .04) moveWithSlide(p, dx / d * step, dz / d * step, PR);
    hero.d.yaw = Math.atan2(dx, dz);
  }
}
// nobody stands inside anybody: fighters keep their bodies apart
function fightBodies(){
  const p = hero.pos;
  for (const n of npcs){ if (!n.g.visible || (n.state !== 'fight' && n.state !== 'stagger')) continue;
    const q = n.g.position, dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
    if (d < .62 && d > .001) moveWithSlide(q, dx / d * (.62 - d), dz / d * (.62 - d), .3);
    for (const m of npcs){ if (m === n || !m.g.visible || (m.state !== 'fight' && m.state !== 'stagger')) continue; const r = m.g.position, ex = q.x - r.x, ez = q.z - r.z, e = Math.hypot(ex, ez); if (e < .6 && e > .001){ q.x += ex / e * (.6 - e) * .5; q.z += ez / e * (.6 - e) * .5; } }
  }
}

// ---------- where the hit lands → how he reacts ----------
const REACT = {
  headL: ['hitHeadL', 'hitHeadM'], head: ['hitHeadM', 'hitHeadM', 'hitHeadBig'], side: ['hitSide', 'hitSideBig'], upper: ['hitUppercut'],
  body: ['hitBody', 'hitStomach'], stomach: ['hitStomach', 'hitStomachBig'],
};
function reactClip(kind, big, fromBehind){
  if (fromBehind) return big ? 'fallFlat' : 'hitSide';
  const L = REACT[kind] || REACT.head; let c = big ? L[L.length - 1] : L[Math.floor(Math.random() * L.length)];
  if (!CLIPS[c]) c = 'hit2'; return c;
}
// the man's own reaction (and a much smaller slide: the clip moves him)
{ const _mh = meleeHitNPC; meleeHitNPC = function(n, power, o = {}){
  const before = n.state, r = _mh(n, power, o); if (r === 'blocked' || !n.r3 || !CLIPS_READY) return r;
  const from = o.from || hero.pos, dx = n.g.position.x - from.x, dz = n.g.position.z - from.z, dl = Math.hypot(dx, dz) || 1;
  const behind = (Math.sin(n.yaw) * dx + Math.cos(n.yaw) * dz) / dl > .35;   // he was facing away
  const kind = (MEL.atk && MEL.atk.st && MEL.atk.st.react) || (o.heavy ? 'stomach' : 'head');
  if (n.kb){ n.kb.x *= .3; n.kb.z *= .3; }
  if (n.state === 'stagger'){
    const c = reactClip(kind, o.big, behind), C = CLIPS[c]; n.react = { clip: c, t: 0, rate: 1.25, dur: C ? C.dur : 1 };
    n.stagT = Math.max(n.stagT || 0, Math.min(1.1, (C ? C.dur : 1) * .6 / 1.25));
    if (!behind) n.yaw = Math.atan2(-dx, -dz);
  } else if (n.state === 'down' && before !== 'down'){
    n.react = null; n.downClip = behind ? 'fallFlat' : (kind === 'upper' || o.heavy || o.thrown) ? 'koBack' : (Math.random() < .5 ? 'koBack' : 'knocked'); n.downRate = 1.35; n.downAt = 0;
    if (!behind) n.yaw = Math.atan2(-dx, -dz); else n.yaw = Math.atan2(dx, dz);
    n.downT = Math.max(n.downT, n.thug ? n.downT : 3.4); if (n.kb){ n.kb.x *= .2; n.kb.z *= .2; }
  }
  return r;
}; }
// a man knocked down by an ordinary blow (not the fight system): fall backwards with the real clip
{ const _nh = npcHit; npcHit = function(n, power = 1){ const was = n.state; _nh(n, power); if (n.state === 'down' && was !== 'down' && !n.downClip0){ n.downClip = power >= 3 ? 'koBack' : (Math.random() < .5 ? 'koBack' : 'knocked'); n.downRate = 1.4; n.downAt = 0; } }; }
// dying when already lying: keep lying (no standing up to fall again)
{ const _nd = npcDie; npcDie = function(n, why){ const lying = n.state === 'down' && n.downClip && CLIPS[n.downClip]; const prog = (n.downAt || 0) * (n.downRate || 1), clip = n.downClip; _nd(n, why);
    if (n.state !== 'dead') return;
    if (lying){ n.deathClip = clip; n.dieClipT = prog; }
    else if (why === 'shot' && CLIPS.deathBack && Math.random() < .5){ n.deathClip = 'deathBack'; n.dieClipT = 0; }
    else n.deathClip = null; }; }

// the reaction pose, and the body carried by falls
{ const _a3 = animNPC3D; animNPC3D = function(n, moving, sitting, dt){
  if (!n.r3.mesh.visible) return _a3(n, moving, sitting, dt);
  if (n.react && n.state === 'stagger' && CLIPS[n.react.clip]){
    const R = n.react; R.t += dt * R.rate; if (R.t >= R.dur){ n.react = null; } else {
      poseRig(n.r3, 'strike', dt, { clip: R.clip, ct: R.t });
      rmStep(n, R.clip, R.t, n.yaw, n.g.position, hipOf(n.r3)); return; }
  }
  if (n.state !== 'stagger') n.react = null;
  _a3(n, moving, sitting, dt);
  // falls that travel (koBack / fallFlat / deathBack): move the body as the clip does
  if (n.state === 'down' && n.downClip && CLIPS[n.downClip] && CLIPS[n.downClip].rm) rmStep(n, n.downClip, Math.min((n.downAt || 0) * (n.downRate || 1), CLIPS[n.downClip].dur), n.yaw, n.g.position, hipOf(n.r3));
  else if (n.state === 'dead' && n.deathClip && CLIPS[n.deathClip] && CLIPS[n.deathClip].rm) rmStep(n, n.deathClip, Math.min(n.dieClipT || 0, CLIPS[n.deathClip].dur), n.yaw, n.g.position, hipOf(n.r3));
}; }

// ---------- the hero is hit ----------
{ const _hh = meleeHitHero; meleeHitHero = function(src, dmg, S, from){
  const hp0 = hero.hp, kx = hero.knock.x, kz = hero.knock.z; _hh(src, dmg, S, from);
  if (hero.hp >= hp0 || !hero.d.is3D || !CLIPS_READY) return;
  hero.knock.x = kx + (hero.knock.x - kx) * .35; hero.knock.z = kz + (hero.knock.z - kz) * .35;   // the clip shows the hit
  const kind = S.clip === 'hookHead' || S.clip === 'hook' ? 'side' : S.heavy ? 'stomach' : 'head';
  const c = reactClip(kind, !!S.heavy, false); FX21.heroReact = { clip: c, t: 0, rate: 1.3, dur: CLIPS[c] ? CLIPS[c].dur : 1 }; hero.d.hitT = 0;
}; }
function heroReactUpdate(dt){
  const R = FX21.heroReact; if (!R) return;
  if (MEL.atk || MEL.dodge || hero.d.downT > 0 || hero.veh){ FX21.heroReact = null; return; }
  R.t += dt * R.rate; if (R.t >= R.dur * .8){ FX21.heroReact = null; return; }
  hero.d.strike = { clip: R.clip, t: R.t };
}

// ---------- the street: walks and idles of their own ----------
Object.assign(CLIP_SPEED, { femWalk: 1.7, oldWalk: .95, textWalk: 1.25, drunkWalk: 1.15, injuredWalk: .95 });
const WALK_OF = { 'p-woman-hijab-abaya': ['femWalk'], 'p-woman-hijab-suit': ['femWalk'], 'p-woman-headscarf-dress': ['femWalk'], 'p-teen-girl-hijab': ['femWalk', 'textWalk'],
  'p-old-man-cap': ['oldWalk'], 'p-man-galabeya': ['oldWalk', null], 'p-young-man-jacket': ['textWalk', null, null], 'p-casual-man-polo': [null, null, 'textWalk'], npc: [null, 'oldWalk'] };
// standing about: most just stand, some look around, the phone, a cigarette (men only), a few can't keep still
const IDLE_MAN = [null, null, null, 'lookAround', 'lookAround', 'standIdle', 'standIdle', 'smoking', 'smoking', 'phone', 'phone', 'nervous'];
const IDLE_WOMAN = [null, null, null, 'lookAround', 'lookAround', 'standIdle', 'standIdle', 'phone', 'phone', 'nervous'];
const STORY_FACES = new Set(['tayara', 'arabi', 'islam', 'youssef', 'shams', 'kamel', 'shadia', 'haidy', 'ahmed', 'ali-almany', 'ali-eslam', 'ataallah', 'monzer', 'shater', 'police-white', 'police-black', 'soldier', 'thug']);
function streetStyle(n){
  if (n.styled || !n.r3) return; n.styled = true;
  if (n.role === 'friend' || n.role === 'keeper' || n.role === 'story' || STORY_FACES.has(n.r3Model)) return;
  const p = n.g.position, h = (Math.imul(Math.round(p.x * 10) | 0, 73856093) ^ Math.imul(Math.round(p.z * 10) | 0, 19349663) ^ Math.imul(npcs.indexOf(n) + 1, 83492791)) >>> 0, L = WALK_OF[n.r3Model] || [null];
  n.r3.walkVar = L[h % L.length] || (h % 31 === 0 ? 'drunkWalk' : null);
  const IL = /woman|girl/.test(n.r3Model || '') ? IDLE_WOMAN : IDLE_MAN; n.r3.idleVar = IL[(h >>> 5) % IL.length];
  if (n.r3.walkVar === 'oldWalk') n.speed = Math.min(n.speed, 1.0);
  n.r3.sitVar = (h >>> 9) % 3 === 0 ? 'sitDrink' : null;
}
window.FX21 = FX21;   // for the tests
{ const _cp = clipPose; clipPose = function(R, move, dt, o){
  if (CLIPS_READY && !R.noClips){
    let name = null, rate = 1;
    if (move === 'walk' && R.walkVar && CLIPS[R.walkVar]){ const sp = (o && o.sp) ?? 1.4; if (sp > .1 && sp < 2.7){ name = R.walkVar; rate = clamp(sp / (CLIP_SPEED[name] * (R.J.pelvis.y || .9)), .6, 1.7); } }
    else if (move === 'idle' && R.idleVar && CLIPS[R.idleVar] && !R.isHero) name = R.idleVar;
    else if (move === 'sit' && R.sitVar && CLIPS[R.sitVar]) name = R.sitVar;
    if (name){ const C = CLIPS[name], A = R.anim || (R.anim = {}); if (A.name !== name || A.move !== move){ A.name = name; A.move = move; A.t = Math.random() * C.dur; } A.t += dt * rate; applyClip(R, C, A.t % C.dur); return true; }
  }
  return _cp(R, move, dt, o);
}; }
if (hero.d.R) hero.d.R.isHero = true;
// a beaten man limps away
{ const _un2 = updateNPC; updateNPC = function(n, dt){
  if (n.r3 && !n.styled) streetStyle(n);
  if (n.r3 && n.mhp !== undefined && n.mhp <= 1 && n.state === 'walk' && !n.limp && CLIPS.injuredWalk){ n.limp = true; n.r3.walkVar = 'injuredWalk'; n.speed = Math.min(n.speed, .9); }
  _un2(n, dt);
}; }

// ---------- every frame ----------
{ const _mu = meleeUpdate; meleeUpdate = function(dt){ _mu(dt); if (state !== 'play') return; fightSpacing(dt); fightBodies(); heroReactUpdate(dt); }; }
