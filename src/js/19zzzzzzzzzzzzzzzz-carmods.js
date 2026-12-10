// ================= stage 22: the workshop does real cars now — paint, rims, window film, a musical horn =================
// The cars are real models since stage 18½, but the workshop still rebuilt a box car to repaint it (and its "gold rims"
// were made for the box car's wheels). Now: the paint goes on the model's own paint, the rims are the model's own wheels
// in chrome / black / gold, the window film darkens its own glass, and the horn can play a tune like the ones in town.
const RIMS = [null, { c: 0xd9dde2, m: 1, r: .18, name: 'كروم' }, { c: 0x1a1a1c, m: .6, r: .35, name: 'سودا' }, { c: 0xffc83a, m: 1, r: .2, name: 'دهب' }];
// the horn tunes: short, original, in the style of the musical horns on Alexandria's microbuses and wedding cars
const TUNES = [null,
  { name: 'زفة', notes: [[523, .12], [659, .12], [784, .12], [1047, .26], [784, .12], [1047, .32]] },
  { name: 'تلت نغمات', notes: [[392, .16], [494, .16], [587, .3], [494, .14], [587, .36]] },
  { name: 'شعبي', notes: [[440, .1], [440, .1], [523, .1], [494, .1], [440, .1], [392, .14], [440, .3]] } ];
Object.assign(UPG.find(u => u.id === 'gold') || {}, { id: 'gold', name: 'جنوط', max: 3, prices: [180, 220, 300], text: l => RIMS[l] ? RIMS[l].name : '', car: true });
UPG.push({ id: 'tint', name: 'فاميه على الإزاز', max: 1, prices: [120], text: () => 'إزاز غامق', car: true }, { id: 'horn', name: 'كلاكس مزيكا', max: 3, prices: [80, 80, 80], text: l => TUNES[l] ? TUNES[l].name : '' });
// repaint a real model in place (the box rebuild gave a different random car)
{ const _rp = repaint; repaint = function(v, color){
  const g = v.mesh; if (!g.userData.sf || g.userData.sf === 'repainted'){ _rp(v, color); return; }
  g.traverse(o => { if (!o.isMesh || !o.material) return; const mats = Array.isArray(o.material) ? o.material : [o.material];
    mats.forEach((m, i) => { if (!/paint/.test(m.name || '')) return; if (!m.userData.own){ m = m.clone(); m.userData.own = true; if (Array.isArray(o.material)) o.material[i] = m; else o.material = m; } m.color.set(color); }); });
}; }
// rims and window film on the real model
function carMods(v){
  const s = gSlot(v), g = v.mesh; if (!g || v.type === 'moto') return;
  const rim = RIMS[s.gold || 0];
  for (const pv of g.children) if (pv.userData.wheelPivot && pv.visible) pv.traverse(o => { if (!o.isMesh) return;
    if (!o.userData.rim0) o.userData.rim0 = o.material;
    if (!rim){ o.material = o.userData.rim0; return; }
    const m = o.userData.rim0.clone(); m.color = new THREE.Color(rim.c); m.metalness = rim.m; m.roughness = rim.r; o.material = m; });
  if (v.goldHubs){ v.goldHubs.visible = false; }   // the old box-car hubs
  g.traverse(o => { if (!o.isMesh || !/glass/i.test(o.name)) return; if (!o.userData.glass00) o.userData.glass00 = o.material;
    if (!s.tint){ o.material = o.userData.glass00; return; } const m = o.userData.glass00.clone(); m.color = new THREE.Color(0x0b0d10); m.opacity = Math.max(m.opacity || .4, .88); m.transparent = true; o.material = m; });
}
{ const _ag = applyGarage; applyGarage = function(v){ _ag(v); try { carMods(v); } catch (e){ console.warn('car mods', e); } }; }
// the horn: your car / moto plays its tune; everyone else keeps the plain horn
{ const _h = horn; let busy = 0;
  horn = function(){
    const v = hero.veh, s = v && (v === heroCar || v === heroMoto) ? gSlot(v) : null, T = s && TUNES[s.horn || 0];
    if (!T) return _h();
    const now = performance.now(); if (now < busy) return; let t = 0;
    for (const [f, d] of T.notes){ tone(f, f, d * .95, 'square', .06, t); tone(f * 1.5, f * 1.5, d * .95, 'square', .025, t); t += d; }
    busy = now + t * 1000;
  };
}
applyGarage(heroCar); applyGarage(heroMoto);
window.__mods = { heroCar, heroMoto, applyGarage, gSlot };   // for the tests
