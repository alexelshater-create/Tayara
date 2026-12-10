// ================= stage 22: carrying the tea tray in your hand, and your hands on the motorbike's bars =================
// The tray used to float beside the hero at shoulder height. Now he carries it like the café boys do: right forearm
// forward, palm up under it, elbow at his side; the glasses ride on it and it rocks a little when he runs.
// On the motorbike his hands go to the real handlebar grips of the bike he is on (worked out from the model), not to a
// fixed pose that missed the bars.
const _tyQ = new THREE.Vector3(), _tyP = new THREE.Vector3(), _tyF = new THREE.Vector3(), _tyPole = new THREE.Vector3();
const TRAY = { sway: 0, sv: 0, lastYaw: 0 };
function trayCarry(dt){
  const d = hero.d, R = d.R; if (!R || !trayGroup.visible || hero.veh || !d.root.visible) return;
  const yaw = d.root.rotation.y || d.yaw || 0, F = _tyF.set(Math.sin(yaw), 0, Math.cos(yaw)), Rt = _tyQ.set(-Math.cos(yaw), 0, Math.sin(yaw));   // forward, his right
  R.mesh.updateMatrixWorld(true);
  const chest = R.bones.chest.getWorldPosition(_tyP).clone(), H = (R.J.pelvis.y || .9) * (R.mesh.scale.y || 1) / .52;
  const target = chest.clone().addScaledVector(F, .3 * H / 1.8).addScaledVector(Rt, .17 * H / 1.8); target.y -= .2 * H / 1.8;
  _tyPole.copy(target).addScaledVector(F, -.5).addScaledVector(Rt, .3); _tyPole.y -= .6;   // the elbow down, back and out
  ikArm(R, -1, target, _tyPole.sub(target).normalize(), 1);
  R.mesh.updateMatrixWorld(true);
  const hand = R.bones.handR.getWorldPosition(new THREE.Vector3());
  // it rocks with his steps and turns (a damped spring), and when he runs it tilts more
  const sp = Math.hypot(hero.vel.x, hero.vel.z), turn = ((yaw - TRAY.lastYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; TRAY.lastYaw = yaw;
  TRAY.sv += (-TRAY.sway * 60 - TRAY.sv * 9 + turn * 40 + Math.sin(performance.now() / 120) * sp * .25) * dt; TRAY.sway += TRAY.sv * dt; TRAY.sway = clamp(TRAY.sway, -.2, .2);
  trayGroup.position.copy(hand).addScaledVector(F, .06).addScaledVector(Rt, -.04); trayGroup.position.y += .045;
  trayGroup.rotation.set(sp > 4 ? .06 : .02, yaw, TRAY.sway);
}
// the grips of the bike under him (from its model: above and behind its front wheel)
function motoGrips(v){
  if (v.grips) return v.grips;
  const g = v.mesh, fw = g.children.find(c => c.userData.wheelPivot && c.visible && c.userData.front);
  const b = new THREE.Box3(); g.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(g.matrixWorld).invert();
  g.traverse(o => { if (o.isMesh && o.visible){ if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); b.union(o.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld))); } });
  const top = b.max.y, zf = fw ? fw.position.z : b.max.z - .45, half = Math.min(.36, (b.max.x - b.min.x) / 2 * .9);
  v.grips = { L: new THREE.Vector3(half, top * .9, zf - .3), R: new THREE.Vector3(-half, top * .9, zf - .3) };
  return v.grips;
}
function motoHands(){
  const v = hero.veh, d = hero.d, R = d.R; if (!v || v.type !== 'moto' || !R || (typeof MOUNT !== 'undefined' && MOUNT.on) || !d.root.visible || !v.mesh.userData.sf) return;
  const G = motoGrips(v); v.mesh.updateMatrixWorld(true);
  for (const [side, p] of [[1, G.L], [-1, G.R]]){
    const t = p.clone().applyMatrix4(v.mesh.matrixWorld), pole = new THREE.Vector3(side * Math.cos(v.yaw), -.6, -side * Math.sin(v.yaw)).addScaledVector(new THREE.Vector3(Math.sin(v.yaw), 0, Math.cos(v.yaw)), -.6).normalize();
    ikArm(R, side, t, pole, 1);
  }
}
{ const _uc3 = updateCamera; let last = performance.now(); updateCamera = function(dt){ try { trayCarry(dt); motoHands(); } catch (e){ if (!TRAY.err){ TRAY.err = e; console.warn('poses', e); } } _uc3(dt); }; }
window.__poses = { trayGroup, makeGlass };   // for the tests
