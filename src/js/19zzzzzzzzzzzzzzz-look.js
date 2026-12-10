// ================= stage 22: your look — the clothes you buy, the barber, the gym (on the hero's own model) =================
// The hero is one textured mesh, so the shops don't swap models: a shader on his own material re-dyes the shirt, the
// trousers and the shoes (the texture's folds and shading stay, only the cloth colour / pattern changes; skin stays skin),
// the barber shaves the head to zero or grows a beard (stubble on the jaw), and the gym makes the arms, shoulders and
// chest fuller (pushed out along the surface, weighted by the arm and chest bones). Kept in the save (ty_look, ty_fit).
const LOOK = { s: (() => { try { return JSON.parse(store.get('ty_look') || '{}'); } catch (e){ return {}; } })(), mesh: null, U: null };
const LOOK_SAVE = () => store.set('ty_look', JSON.stringify(LOOK.s));
const LOOK_COLS = { white: 0xeeeeea, black: 0x1c1c1e, navy: 0x1f2a44, blue: 0x2f5fa8, jeans: 0x3a5577, red: 0xa82424, beige: 0xc8b48c, brown: 0x6b4a2e, olive: 0x5a6238, grey: 0x7a7e84, wine: 0x6a1f2e };
// per-vertex: how much it belongs to the shirt / the trousers / the shoes / the head, from the rig's skin weights; and the muscle weight
function lookAttrs(R){
  const g = R.mesh.geometry; if (g.attributes.aLook) return;
  const names = R.mesh.skeleton.bones.map(b => b.name), si = g.attributes.skinIndex, sw = g.attributes.skinWeight, n = si.count;
  const TOP = new Set(['spine', 'chest', 'upperArmL', 'upperArmR', 'lowerArmL', 'lowerArmR']), BOT = new Set(['pelvis', 'upperLegL', 'upperLegR', 'lowerLegL', 'lowerLegR']), SHOE = new Set(['footL', 'footR']), HEAD = new Set(['head', 'neck']);
  const MUS = { upperArmL: 1, upperArmR: 1, lowerArmL: .7, lowerArmR: .7, chest: .8, spine: .35 };
  const look = new Float32Array(n * 4), mus = new Float32Array(n);
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++){ const b = names[si.getComponent(i, k)], w = sw.getComponent(i, k); if (!w) continue;
    if (TOP.has(b)) look[i * 4] += w; else if (BOT.has(b)) look[i * 4 + 1] += w; else if (SHOE.has(b)) look[i * 4 + 2] += w; else if (HEAD.has(b)) look[i * 4 + 3] += w; mus[i] += (MUS[b] || 0) * w; }
  g.setAttribute('aLook', new THREE.BufferAttribute(look, 4)); g.setAttribute('aMus', new THREE.BufferAttribute(mus, 1));
}
function lookMaterial(R){
  const m = R.mesh.material.clone(), J = R.J, H = R.H || (J.top ? J.top.y : 1.8);
  const U = LOOK.U = { uTop: { value: new THREE.Color() }, uTop2: { value: new THREE.Color() }, uTopOn: { value: 0 }, uPat: { value: 0 }, uBot: { value: new THREE.Color() }, uBotOn: { value: 0 },
    uShoe: { value: new THREE.Color() }, uShoeOn: { value: 0 }, uBeard: { value: 0 }, uZero: { value: 0 }, uMuscle: { value: 0 },
    uJaw: { value: new THREE.Vector4(J.neck.y + .012 * H, J.head.y + .022 * H, J.head.z, .95 * H) } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'attribute vec4 aLook;\nattribute float aMus;\nuniform float uMuscle;\nvarying vec4 vLook;\nvarying vec3 vObj;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed += objectNormal * aMus * uMuscle; vLook = aLook; vObj = position;');
    sh.fragmentShader = 'uniform vec3 uTop, uTop2, uBot, uShoe; uniform float uTopOn, uPat, uBotOn, uShoeOn, uBeard, uZero; uniform vec4 uJaw;\nvarying vec4 vLook;\nvarying vec3 vObj;\n'
      + 'float lkHash(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }\n'
      + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  { vec3 c = diffuseColor.rgb; float lum = dot(c, vec3(.299, .587, .114));
    float skin = step(.08, c.r - c.b) * step(c.b, c.g) * step(.12, c.r) * step(c.g, c.r * .92);
    float shade = .3 + lum * 2.1;
    if (uTopOn > .5){ float pat = uPat < .5 ? 0. : uPat < 1.5 ? step(.5, fract(vObj.y * 16.)) : step(.5, fract(vObj.y * 9.)) * .6 + step(.5, fract(vObj.x * 9.)) * .6;
      vec3 t = mix(uTop, uTop2, clamp(pat, 0., 1.)); c = mix(c, t * shade, clamp(vLook.x * 1.4 - .2, 0., 1.) * (1. - skin)); }
    if (uBotOn > .5) c = mix(c, uBot * shade, clamp(vLook.y * 1.4 - .2, 0., 1.) * (1. - skin));
    if (uShoeOn > .5) c = mix(c, uShoe * (.35 + lum * 1.6), clamp(vLook.z * 1.5 - .2, 0., 1.) * (1. - skin));
    // the jaw and the upper lip: stubble, or a full beard
    if (uBeard > 0.){ float jaw = vLook.w * step(uJaw.x, vObj.y) * (1. - smoothstep(uJaw.y - .012, uJaw.y + .004, vObj.y)) * smoothstep(uJaw.z - .01, uJaw.z + .03, vObj.z);
      float dots = step(.45 - uBeard * .3, lkHash(floor(vObj * 900.))); c = mix(c, vec3(.035, .028, .024), jaw * skin * mix(dots * .8, .92, uBeard * uBeard)); }
    // shaved to zero: the dark hair on the top of the head becomes skin with a blue-grey shadow of stubble
    if (uZero > .5){ float top = vLook.w * smoothstep(uJaw.w - .01, uJaw.w + .01, vObj.y) * step(lum, .16); c = mix(c, mix(vec3(.2, .14, .11), vec3(.05, .04, .04), step(.55, lkHash(floor(vObj * 800.)))), top); }
    diffuseColor.rgb = c; }`);
  };
  m.customProgramCacheKey = () => 'heroLook';
  return m;
}
function lookApply(){
  const R = hero.d && hero.d.R; if (!R || !R.mesh || !R.J) return;
  if (LOOK.mesh !== R.mesh){ lookAttrs(R); const m = lookMaterial(R); R.mesh.material = m; if (hero.d.mats) hero.d.mats[0] = m; LOOK.mesh = R.mesh; }
  const s = LOOK.s, U = LOOK.U, C = k => LOOK_COLS[k] ?? 0xffffff;
  U.uTopOn.value = s.top ? 1 : 0; if (s.top){ U.uTop.value.setHex(C(s.top)); U.uTop2.value.setHex(C(s.top2 || 'white')); U.uPat.value = s.pat || 0; }
  U.uBotOn.value = s.bot ? 1 : 0; if (s.bot) U.uBot.value.setHex(C(s.bot));
  U.uShoeOn.value = s.shoe ? 1 : 0; if (s.shoe) U.uShoe.value.setHex(C(s.shoe));
  U.uBeard.value = s.beard || 0; U.uZero.value = s.zero ? 1 : 0;
  U.uMuscle.value = (+store.get('ty_fit') || 0) / 5 * .018 * (R.H ? R.H / 1.8 : 1);
}
// the shops: the clothes shop, the barber
const LOOK_ITEMS = {
  clothes: [
    { label: 'تيشيرت أبيض', price: 80, look: { top: 'white', pat: 0 } }, { label: 'تيشيرت أسود', price: 80, look: { top: 'black', pat: 0 } },
    { label: 'قميص مقلّم أزرق', price: 120, look: { top: 'blue', top2: 'white', pat: 1 } }, { label: 'قميص كاروهات نبيتي', price: 130, look: { top: 'wine', top2: 'black', pat: 2 } },
    { label: 'تيشيرت زيتي', price: 90, look: { top: 'olive', pat: 0 } }, { label: 'بنطلون جينز', price: 150, look: { bot: 'jeans' } }, { label: 'بنطلون كحلي', price: 120, look: { bot: 'navy' } },
    { label: 'بنطلون بيج', price: 120, look: { bot: 'beige' } }, { label: 'كوتشي أبيض', price: 200, look: { shoe: 'white' } }, { label: 'جزمة سودا', price: 180, look: { shoe: 'black' } },
    { label: 'رجّع لبسك القديم', price: 0, look: { top: null, bot: null, shoe: null } } ],
  barber: [
    { label: 'حلاقة زيرو', price: 20, look: { zero: true } }, { label: 'سيب شعرك يطول', price: 0, look: { zero: false } },
    { label: 'دقن خفيفة (سكسوكة)', price: 15, look: { beard: .45 } }, { label: 'دقن كاملة', price: 25, look: { beard: 1 } }, { label: 'حلاقة دقن على الزيرو', price: 10, look: { beard: 0 } } ],
};
{ const add = (s, list) => { if (!s || s._look) return; s._look = true; s.items = [...list, ...(s.items || []).filter(it => !it.look)]; };
  for (const d of SHOP_DEFS) if (d.id === 'barber') d.items = [...LOOK_ITEMS.barber, ...d.items];
  for (const s of SHOPS) if (s.id === 'barber') add(s, LOOK_ITEMS.barber);
  if (typeof ROOMS2 !== 'undefined') for (const r of ROOMS2) if (r.id === 'clothes') r.items = LOOK_ITEMS.clothes.slice();   // the clothes shops had nothing to sell
}
{ const _ba = buyAt; buyAt = function(s, it){
  if (!it.look) return _ba(s, it);
  if (hero.money < it.price){ _ba(s, it); return; }
  hero.money -= it.price; closePanel(); if (it.price) coin(); else clink();
  for (const [k, v] of Object.entries(it.look)) if (v === null || v === false) delete LOOK.s[k]; else LOOK.s[k] = v;
  LOOK_SAVE(); lookApply(); banner(it.price ? 'شكلك اتغيّر… بقيت جامد' : 'رجعت زي ما كنت', 'ok', 2.2);
  if (s.keeperN) say(s.keeperN, rpick(['نعيماً يا معلم', 'لايق عليك', 'بقيت عريس']), 2.4);
}; }
// the gym: each level shows on the body, and the punches land heavier
{ const _mh = meleeHitNPC; meleeHitNPC = function(n, power, o){ return _mh(n, power * (1 + (+store.get('ty_fit') || 0) * .06), o); }; }
// applied whenever the hero's model is there (and again if it changes: playing another character)
{ let t = 0; const _mu2 = meleeUpdate; meleeUpdate = function(dt){ _mu2(dt); t -= dt; if (t <= 0){ t = 1; try { lookApply(); } catch (e){ if (!LOOK.err){ LOOK.err = e; console.warn('look', e); } } } }; }
window.LOOK = LOOK; window.lookApply = lookApply;
