// Stylized human characters with a jointed rig (hips, knees, ankles, shoulders, elbows, neck).
// Look = [skin, hair, hairColor, top, bottom, extra]
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

export const SKIN = ['#f7d7bf', '#eab993', '#c99066', '#9c6846', '#6a432b'];
export const HAIR = ['Short', 'Spiky', 'Long', 'Bun', 'Curly', 'Mohawk', 'Ponytail', 'Bald'];
export const HAIRC = ['#1d1a19', '#4a2e1f', '#8a5a2b', '#d9a441', '#b8b8b8', '#c0392b', '#3a6fd8'];
export const TOP = ['#d94841', '#2f7de1', '#f2b134', '#3aa66b', '#8e5bd6', '#f07fb0', '#f4f1ea', '#2b2b2b', '#e67e22', '#16a6b6'];
export const BOTTOM = ['#2c3e66', '#3b3b3b', '#6b4f3a', '#7f8c8d', '#1f5130', '#c9b48a'];
export const HAT = ['None', 'Cap', 'Beanie', 'Conductor', 'Headband', 'Glasses'];
export const LOOK_OPTS = [
  ['Skin', SKIN.length, 'color', SKIN], ['Hair', HAIR.length, 'name', HAIR], ['Hair colour', HAIRC.length, 'color', HAIRC],
  ['Shirt', TOP.length, 'color', TOP], ['Trousers', BOTTOM.length, 'color', BOTTOM], ['Extra', HAT.length, 'name', HAT],
];
export const randomLook = () => LOOK_OPTS.map(o => Math.floor(Math.random() * o[1]));
export const cleanLook = lk => LOOK_OPTS.map((o, i) => { const v = Array.isArray(lk) ? lk[i] | 0 : 0; return v >= 0 && v < o[1] ? v : 0; });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---- shared geometry ----
const G = {};
const geo = (k, f) => G[k] || (G[k] = f());
const lathe = (k, pts, seg = 28) => geo(k, () => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg));
const sph = (r, a = 1, k = '') => geo('s' + r + a + k, () => new THREE.SphereGeometry(r, 28, 18, 0, Math.PI * 2, 0, Math.PI * a));
const cylG = (rt, rb, h) => geo('c' + rt + rb + h, () => { const g = new THREE.CylinderGeometry(rt, rb, h, 18); g.translate(0, -h / 2, 0); return g; });
const rbx = (w, h, d, r) => geo('b' + w + h + d + r, () => new RoundedBoxGeometry(w, h, d, 3, r));

function mergeGroup(g) {
  const by = new Map();
  for (const o of g.children.slice()) { if (!o.isMesh || o.userData.dyn) continue; if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(o); }
  for (const [m, list] of by) {
    if (list.length < 2) continue;
    const geos = list.map(o => { o.updateMatrix(); const gg = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); gg.applyMatrix4(o.matrix); for (const k of Object.keys(gg.attributes)) if (!['position', 'normal', 'uv'].includes(k)) gg.deleteAttribute(k); return gg; });
    const merged = mergeGeometries(geos, false); if (!merged) continue;
    const mm = new THREE.Mesh(merged, m); mm.castShadow = mm.receiveShadow = true; mm.userData.own = 1;
    list.forEach(o => g.remove(o)); g.add(mm);
  }
}

function makeProcChar(look) {
  look = cleanLook(look);
  const mats = [];
  const M = (c, r = .65, extra = {}) => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: r, envMapIntensity: .5, ...extra }); mats.push(m); return m; };
  const skinC = new THREE.Color(SKIN[look[0]]);
  const skin = M(skinC, .55), lip = M(skinC.clone().multiplyScalar(.72).lerp(new THREE.Color('#b0475a'), .35), .5);
  const hair = M(HAIRC[look[2]], .5), top = M(TOP[look[3]], .78), topDark = M(new THREE.Color(TOP[look[3]]).multiplyScalar(.72), .8);
  const bot = M(BOTTOM[look[4]], .82), shoe = M('#2a201a', .45), sole = M('#efe8dc', .7), white = M('#ffffff', .25);
  const iris = M(['#3b2414', '#2b4f7a', '#3b5d2e', '#5a3a1e', '#1f1f1f'][(look[0] + look[3]) % 5], .3), black = M('#0b0b0b', .2);
  const acc = M(TOP[(look[3] + 3) % TOP.length], .6), belt = M('#3b2a1e', .45);
  const add = (g, m, parent, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  const grp = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

  const root = new THREE.Group(), pose = grp(root), hips = grp(pose, 0, .9, 0);
  // pelvis + belt
  add(lathe('pelvis', [[0, -.1], [.13, -.1], [.17, -.04], [.18, .04], [.17, .1], [0, .1]]), bot, hips).scale.z = .78;
  add(geo('belt', () => new THREE.CylinderGeometry(.178, .178, .045, 24)), belt, hips, 0, .08, 0).scale.z = .8;
  add(rbx(.06, .04, .02, .01), M('#d4a84b', .3, { metalness: .8 }), hips, 0, .08, .145);
  // legs: hip -> knee -> ankle
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = grp(hips, s * .095, -.04, 0);
    add(sph(.085), bot, hip);
    add(cylG(.085, .068, .4), bot, hip);
    const knee = grp(hip, 0, -.4, 0);
    add(sph(.068), bot, knee);
    add(cylG(.068, .055, .38), bot, knee);
    const ankle = grp(knee, 0, -.4, 0);
    add(rbx(.12, .09, .26, .04), shoe, ankle, 0, -.02, .045);
    add(rbx(.125, .025, .27, .01), sole, ankle, 0, -.065, .045);
    add(rbx(.1, .03, .08, .015), white, ankle, 0, .02, .12);
    legs.push({ hip, knee, ankle });
  }
  // torso
  const spine = grp(hips, 0, .1, 0);
  add(lathe('torso', [[0, 0], [.16, 0], [.165, .06], [.175, .16], [.205, .3], [.225, .4], [.215, .46], [.17, .5], [.07, .53], [0, .53]]), top, spine).scale.z = .72;
  add(geo('hem', () => new THREE.TorusGeometry(.162, .018, 8, 28)), topDark, spine, 0, .015, 0).rotation.x = Math.PI / 2;
  add(geo('collar', () => new THREE.TorusGeometry(.075, .022, 8, 20)), topDark, spine, 0, .51, 0).rotation.x = Math.PI / 2;
  add(rbx(.035, .035, .01, .01), white, spine, 0, .33, .162); add(rbx(.035, .035, .01, .01), white, spine, 0, .2, .148);
  // arms: shoulder -> elbow -> wrist
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = grp(spine, s * .225, .44, 0);
    add(sph(.075), top, sh);
    add(cylG(.07, .058, .26), top, sh);
    add(geo('cuff', () => new THREE.TorusGeometry(.058, .012, 6, 16)), topDark, sh, 0, -.25, 0).rotation.x = Math.PI / 2;
    const el = grp(sh, 0, -.27, 0);
    add(sph(.048), skin, el);
    add(cylG(.048, .038, .23), skin, el);
    const wr = grp(el, 0, -.24, 0);
    add(rbx(.06, .1, .085, .025), skin, wr, 0, -.04, .005).rotation.x = .1;
    const th = add(geo('thumb', () => new THREE.CapsuleGeometry(.016, .045, 4, 8)), skin, wr, s * -.035, -.03, .035); th.rotation.z = s * .5;
    arms.push({ sh, el, wr, s });
  }
  // neck + head
  const neck = grp(spine, 0, .52, 0);
  add(cylG(.058, .065, .12), skin, neck, 0, .1, 0);
  const head = grp(neck, 0, .2, 0);
  add(sph(.2), skin, head).scale.set(1, 1.07, 1.02);
  add(sph(.13, 1, 'jaw'), skin, head, 0, -.075, .045).scale.set(1.15, .8, 1);
  for (const s of [-1, 1]) {
    add(sph(.045), skin, head, s * .198, -.005, -.01).scale.set(.55, 1, .85);
    add(sph(.042), white, head, s * .072, .02, .168).scale.set(1, 1.05, .55);
    add(sph(.025), iris, head, s * .072, .018, .186).scale.z = .5;
    add(sph(.013), black, head, s * .072, .018, .193);
    add(sph(.006), white, head, s * .066, .027, .197);
    add(rbx(.075, .018, .025, .009), hair, head, s * .072, .085, .18).rotation.z = s * -.1;
  }
  // blinking eyelids (kept separate so they can move)
  const lids = [-1, 1].map(s => { const l = add(sph(.046, .5, 'lid'), skin, head, s * .072, .02, .166); l.rotation.x = -.15; l.scale.set(1, .05, .62); l.userData.dyn = 1; return l; });
  add(geo('nose', () => new THREE.CapsuleGeometry(.022, .03, 4, 10)), skin, head, 0, -.025, .2).rotation.x = .4;
  const mouth = add(geo('mouth', () => new THREE.TorusGeometry(.04, .01, 6, 16, Math.PI)), lip, head, 0, -.09, .175); mouth.rotation.set(-.15, 0, Math.PI);
  // hair
  const hcap = (r = .214, a = .55) => { const c = add(sph(r, a, 'h'), hair, head, 0, .015, -.012); c.rotation.x = -.3; c.scale.set(1.02, 1.08, 1.05); return c; };
  const st = look[1];
  if (st === 0) { hcap(); for (let k = 0; k < 5; k++) add(sph(.06), hair, head, -.1 + k * .05, .15, .13).scale.set(1, .6, .7); }
  if (st === 1) { hcap(); for (let k = 0; k < 11; k++) { const a = k / 11 * Math.PI * 2, rr = k % 2 ? .1 : .15; const c = add(geo('spk', () => new THREE.ConeGeometry(.05, .17, 8)), hair, head, Math.cos(a) * rr, .2, Math.sin(a) * rr - .02); c.rotation.set(Math.sin(a) * .7, 0, -Math.cos(a) * .7); } }
  if (st === 2) { hcap(); add(rbx(.4, .42, .12, .06), hair, head, 0, -.12, -.13); for (const s of [-1, 1]) add(rbx(.07, .36, .12, .035), hair, head, s * .195, -.08, .02); }
  if (st === 3) { hcap(); add(sph(.095), hair, head, 0, .2, -.14); add(geo('bnd', () => new THREE.TorusGeometry(.06, .015, 6, 16)), acc, head, 0, .16, -.11).rotation.x = .8; }
  if (st === 4) { for (let k = 0; k < 18; k++) { const a = k / 18 * Math.PI * 2, y = .06 + (k % 3) * .06; add(sph(.075), hair, head, Math.cos(a) * .17, y, Math.sin(a) * .17 - .03); } add(sph(.13), hair, head, 0, .17, -.03); }
  if (st === 5) { for (let k = 0; k < 7; k++) add(rbx(.05, .12, .07, .02), hair, head, 0, .24 - Math.abs(k - 3) * .025, .15 - k * .06); }
  if (st === 6) { hcap(); add(sph(.07), hair, head, 0, .08, -.21); add(geo('pt', () => new THREE.CapsuleGeometry(.05, .2, 4, 10)), hair, head, 0, -.06, -.25).rotation.x = .35; }
  // extras
  const x = look[5];
  if (x === 1) { add(sph(.222, .5, 'cap'), acc, head, 0, .03, 0).rotation.x = -.12; const b = add(geo('brim', () => new THREE.CylinderGeometry(.14, .14, .02, 24)), acc, head, 0, .07, .19); b.scale.set(1.1, 1, .9); b.rotation.x = .15; }
  if (x === 2) { add(sph(.226, .56, 'bn'), acc, head, 0, .015, 0); add(geo('bb', () => new THREE.TorusGeometry(.215, .03, 8, 28)), acc, head, 0, .06, 0).rotation.x = Math.PI / 2; add(sph(.06), white, head, 0, .27, 0); }
  if (x === 3) { add(geo('ch', () => new THREE.CylinderGeometry(.2, .2, .15, 24)), M('#1c2a4a', .5), head, 0, .21, 0); add(geo('cb', () => new THREE.CylinderGeometry(.23, .23, .018, 24)), M('#151f38', .5), head, 0, .14, .05); add(sph(.03), M('#e2b34a', .3, { metalness: .8 }), head, 0, .23, .2); }
  if (x === 4) add(geo('hb', () => new THREE.TorusGeometry(.212, .025, 8, 28)), acc, head, 0, .1, 0).rotation.x = Math.PI / 2 - .2;
  if (x === 5) { for (const s of [-1, 1]) add(geo('gl', () => new THREE.TorusGeometry(.05, .01, 8, 20)), black, head, s * .072, .02, .2); add(rbx(.05, .01, .01, .004), black, head, 0, .03, .205); }

  [head, spine, hips, neck, ...legs.flatMap(l => [l.hip, l.knee, l.ankle]), ...arms.flatMap(a => [a.sh, a.el, a.wr])].forEach(mergeGroup);

  // ---- animation ----
  let t = Math.random() * 10, ph = 0, w = 0, blinkT = 2 + Math.random() * 3, lookT = 2, lookY = 0, lookTarget = 0, waveT = 0, lastRot = null, lean = 0, reach = 0;
  const api = {
    root, look, head,
    update(dt, moving, speed = 1, opts = {}) {
      t += dt;
      w += ((moving ? 1 : 0) - w) * Math.min(1, dt * 8);
      ph += dt * 7.5 * speed * (w > .05 ? 1 : 0);
      const s = Math.sin(ph);
      // lean into turns
      if (lastRot != null && dt > 0) { let d = root.rotation.y - lastRot; d = Math.atan2(Math.sin(d), Math.cos(d)); lean += (clamp(-d / dt * .03, -.16, .16) * w - lean) * Math.min(1, dt * 6); }
      lastRot = root.rotation.y;
      // legs: swing, knee bend, keep feet flat
      for (let i = 0; i < 2; i++) {
        const p = i ? s : -s, q = Math.sin(ph + (i ? 0 : Math.PI) + 1.3), Lg = legs[i];
        Lg.hip.rotation.x = -p * .55 * w;
        Lg.knee.rotation.x = Math.max(0, q) * 1.05 * w + .04;
        Lg.ankle.rotation.x = (-Lg.hip.rotation.x - Lg.knee.rotation.x) * .55 + Math.max(0, -p) * .25 * w;
      }
      // hips, spine, breathing
      const breath = Math.sin(t * 1.9);
      hips.position.y = .9 + (Math.cos(ph * 2) * .025 - .01) * w + breath * .003 * (1 - w);
      hips.position.x = Math.sin(t * .6) * .012 * (1 - w);
      hips.rotation.y = s * .12 * w;
      hips.rotation.z = s * .035 * w + Math.sin(t * .6) * .015 * (1 - w);
      spine.rotation.y = -s * .2 * w;
      spine.rotation.x = .07 * w * speed;
      spine.rotation.z = lean - hips.rotation.z * .8;
      spine.scale.set(1 + breath * .01 * (1 - w), 1 + breath * .012, 1 + breath * .018 * (1 - w));
      reach += ((opts.reach ? 1 : 0) - reach) * Math.min(1, dt * 6);
      // arms swing opposite to legs, elbows bend
      for (const a of arms) {
        const fw = a.s < 0 ? s : -s;
        a.sh.rotation.x = -fw * .55 * w + Math.sin(t * 1.9 + a.s) * .03 * (1 - w) - reach * 1.15;
        a.sh.rotation.z = a.s * (.1 + .05 * w) - a.s * reach * .25;
        a.el.rotation.x = -(.25 + Math.max(0, fw) * .45 * w) - reach * .45;
        a.el.rotation.z = 0;
        a.wr.rotation.x = -.1;
      }
      // wave hello
      if (waveT > 0) {
        waveT -= dt; const r = arms[1], k = clamp(Math.min(waveT * 3, (1.8 - waveT) * 4), 0, 1);
        r.sh.rotation.z = THREE.MathUtils.lerp(r.sh.rotation.z, 2.75, k); r.sh.rotation.x *= 1 - k;
        r.el.rotation.x = THREE.MathUtils.lerp(r.el.rotation.x, -.3, k); r.el.rotation.z = Math.sin(t * 13) * .55 * k;
      }
      // head: look around when idle, follow body, blink
      lookT -= dt; if (lookT <= 0) { lookT = 2 + Math.random() * 4; lookTarget = (Math.random() - .5) * 1.1; }
      lookY += (lookTarget * (1 - w * .8) - lookY) * Math.min(1, dt * 3);
      neck.rotation.y = lookY * .4; head.rotation.y = lookY * .6 - spine.rotation.y * .5;
      head.rotation.x = -spine.rotation.x * .8 + Math.sin(t * .9) * .02;
      blinkT -= dt; let lid = .05;
      if (blinkT < .14) lid = 1 - Math.abs(blinkT - .07) / .07 * .95;
      if (blinkT <= 0) blinkT = 2 + Math.random() * 4;
      for (const l of lids) l.scale.y = Math.max(.05, lid);
    },
    wave() { waveT = 1.8; },
    setGhost(on) {
      for (const m of mats) { m.transparent = on; m.opacity = on ? .4 : 1; m.depthWrite = !on; m.emissive.set(on ? '#5f8bff' : '#000000'); m.emissiveIntensity = on ? .4 : 0; m.needsUpdate = true; }
      root.traverse(o => { if (o.isMesh) o.castShadow = !on; });
    },
    pose(kind) {
      if (kind === 'down') {
        pose.rotation.x = -Math.PI / 2; pose.position.set(0, .16, .85);
        api.update = function () { };
        legs[0].hip.rotation.set(.1, 0, -.15); legs[1].hip.rotation.set(-.05, 0, .2); legs[1].knee.rotation.x = .5;
        arms[0].sh.rotation.set(0, 0, -1.3); arms[1].sh.rotation.set(-.4, 0, 1.1); arms[1].el.rotation.x = -.6;
        head.rotation.y = .5; for (const l of lids) l.scale.y = 1;
      }
    },
    dispose() { root.traverse(o => { if (o.isMesh && o.userData.own) o.geometry.dispose(); }); mats.forEach(m => m.dispose()); },
  };
  return api;
}

// Knocked-out marker: a character lying down with spinning stars.
export function makeDowned(look) {
  const c = makeChar(look); c.pose('down');
  const stars = new THREE.Group(); c.root.add(stars);
  c.root.updateMatrixWorld(true); const hp = new THREE.Vector3(); c.head.getWorldPosition(hp); stars.position.set(hp.x, Math.max(.3, hp.y + .22), hp.z);
  const sm = new THREE.MeshStandardMaterial({ color: '#ffd23f', emissive: '#ffb000', emissiveIntensity: 1.2 });
  for (let k = 0; k < 3; k++) { const s = new THREE.Mesh(new THREE.OctahedronGeometry(.07), sm); const a = k / 3 * Math.PI * 2; s.position.set(Math.cos(a) * .22, 0, Math.sin(a) * .22); stars.add(s); }
  c.stars = stars;
  return c;
}

// =====================================================================
// Animated people from a free CC0 model (Quaternius "Universal Animation Library").
// The body is one smooth skinned mesh; clothes are painted on by which bone moves each vertex.
// Face, hair and hats are added on the head bone. Falls back to the hand-built rig if it can't load.
// =====================================================================
let BASE = null;
export const peopleReady = () => !!BASE;
export async function loadPeople(url, onProgress) {
  const gltf = await new GLTFLoader().loadAsync(url, e => onProgress?.(e.loaded, e.total));
  const clips = {}; for (const c of gltf.animations) clips[c.name] = c;
  const scene = gltf.scene;
  scene.updateMatrixWorld(true);
  const meshes = []; scene.traverse(o => { if (o.isSkinnedMesh) meshes.push(o); });
  // per-vertex clothing region from the strongest bone weight
  const REG = { skin: 0, shirt: 1, pants: 2, shoe: 3, sole: 4, belt: 5 };
  let headBox = new THREE.Box3();
  for (const m of meshes) {
    const g = m.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, pos = g.attributes.position, n = pos.count;
    const reg = new Uint8Array(n), bones = m.skeleton.bones.map(b => b.name), v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const ws = [sw.getX(i), sw.getY(i), sw.getZ(i), sw.getW(i)], is = [si.getX(i), si.getY(i), si.getZ(i), si.getW(i)];
      let best = 0, bw = -1; for (let k = 0; k < 4; k++) if (ws[k] > bw) { bw = ws[k]; best = is[k]; }
      const b = bones[best] || '', y = pos.getY(i);
      let r = REG.skin;
      if (/spine|clavicle|upperarm/.test(b)) r = REG.shirt;
      else if (/pelvis|thigh|calf/.test(b)) r = y > .99 ? REG.shirt : REG.pants;
      else if (/foot|ball/.test(b)) r = REG.shoe;
      if ((r === REG.pants || r === REG.shirt) && y > .94 && y < .99 && /pelvis|spine_01/.test(b)) r = REG.belt;
      if (/calf/.test(b) && y < .15) r = REG.shoe;
      if ((r === REG.shoe) && y < .028) r = REG.sole;
      reg[i] = r;
      if (/Head/.test(b) && y > 1.55) { v.fromBufferAttribute(pos, i); headBox.expandByPoint(v); }
    }
    g.userData.reg = reg;
  }
  const headBone = scene.getObjectByName('Head');
  const hb = new THREE.Vector3(); headBone.getWorldPosition(hb);
  const size = new THREE.Vector3(), center = new THREE.Vector3(); headBox.getSize(size); headBox.getCenter(center);
  BASE = { scene, clips, center, size, height: 1.83 };
  return BASE;
}

const CLIPS = { idle: 'Idle_Loop', look: 'Idle_LookAround_Loop', run: 'Jog_Fwd_Loop', walk: 'Walk_Loop', task: 'Interact', fix: 'Fixing_Kneeling', push: 'Push_Loop', talk: 'Idle_Talking_Loop', dance: 'Dance_Loop', cheer: 'Celebration', cry: 'Crying', punch: 'Punch_Jab', down: 'Death01' };

function makeModelChar(look) {
  look = cleanLook(look);
  const root = new THREE.Group();
  const model = SkeletonUtils.clone(BASE.scene); root.add(model);
  const mats = [];
  const regCols = [SKIN[look[0]], TOP[look[3]], BOTTOM[look[4]], '#2a201a', '#efe8dc', '#3b2a1e'].map(c => new THREE.Color(c));
  model.traverse(o => {
    if (!o.isSkinnedMesh) return;
    const src = o.geometry, reg = src.userData.reg, g = new THREE.BufferGeometry();
    for (const k in src.attributes) g.setAttribute(k, src.attributes[k]);
    g.index = src.index; g.boundingSphere = src.boundingSphere; g.boundingBox = src.boundingBox;
    const joints = /joint/i.test(o.material?.name || ''), col = new Float32Array(reg.length * 3);
    for (let i = 0; i < reg.length; i++) { const c = regCols[reg[i]], k = joints ? .82 : 1; col[i * 3] = c.r * k; col[i * 3 + 1] = c.g * k; col[i * 3 + 2] = c.b * k; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    o.geometry = g;
    o.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, envMapIntensity: .5 }); mats.push(o.material);
    o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
  });
  // face, hair and extras ride on the head bone
  const head = model.getObjectByName('Head');
  model.updateMatrixWorld(true);
  const holder = new THREE.Group(), inv = new THREE.Matrix4().copy(head.matrixWorld).invert();
  const m = new THREE.Matrix4().makeTranslation(BASE.center.x, BASE.center.y, BASE.center.z);
  holder.applyMatrix4(inv.multiply(m));
  head.add(holder);
  const deco = new THREE.Group(); holder.add(deco);
  deco.scale.set(BASE.size.x / .4, BASE.size.y / .43, BASE.size.z / .41);
  const lids = buildHeadDeco(deco, look, mats);
  // animation
  const mixer = new THREE.AnimationMixer(model), acts = {};
  for (const [k, n] of Object.entries(CLIPS)) if (BASE.clips[n]) acts[k] = mixer.clipAction(BASE.clips[n]);
  for (const k of ['cheer', 'punch', 'task']) if (acts[k]) { acts[k].setLoop(k === 'task' ? THREE.LoopRepeat : THREE.LoopOnce); acts[k].clampWhenFinished = true; }
  if (acts.down) { acts.down.setLoop(THREE.LoopOnce); acts.down.clampWhenFinished = true; }
  let cur = null, oneShot = 0, blinkT = 2 + Math.random() * 3, idleT = 6 + Math.random() * 6;
  const play = (k, fade = .22) => {
    const a = acts[k]; if (!a || cur === a) return;
    a.reset().setEffectiveWeight(1).fadeIn(fade).play();
    if (cur) cur.fadeOut(fade);
    cur = a;
  };
  play('idle', 0);
  mixer.update(Math.random() * 2);
  const api = {
    root, look, head: holder,
    update(dt, moving, speed = 1, opts = {}) {
      if (oneShot > 0) oneShot -= dt;
      else if (moving) { play(speed > .6 ? 'run' : 'walk'); acts.run && (acts.run.timeScale = Math.max(.6, speed)); }
      else if (opts.lever) play('push');
      else if (opts.reach) play('task');
      else if (opts.anim && acts[opts.anim]) play(opts.anim);
      else { idleT -= dt; if (idleT <= 0) { idleT = 8 + Math.random() * 8; play('look'); oneShot = 3.5; } else play('idle'); }
      mixer.update(dt);
      blinkT -= dt; let lid = .05;
      if (blinkT < .14) lid = 1 - Math.abs(blinkT - .07) / .07 * .95;
      if (blinkT <= 0) blinkT = 2 + Math.random() * 4;
      for (const l of lids) l.scale.y = Math.max(.05, lid);
    },
    wave() { play('cheer', .15); oneShot = 1.8; },
    punch() { play('punch', .08); oneShot = .7; },
    setGhost(on) {
      for (const mt of mats) { mt.transparent = on; mt.opacity = on ? .4 : 1; mt.depthWrite = !on; mt.emissive.set(on ? '#5f8bff' : '#000000'); mt.emissiveIntensity = on ? .4 : 0; mt.needsUpdate = true; }
      root.traverse(o => { if (o.isMesh) o.castShadow = !on; });
    },
    pose(kind) {
      if (kind === 'down' && acts.down) {
        if (cur) cur.stop(); cur = acts.down; acts.down.reset().play(); mixer.update(acts.down.getClip().duration - .01);
        for (const l of lids) l.scale.y = 1;
        api.update = function () { };
      }
    },
    dispose() { mixer.stopAllAction(); root.traverse(o => { if (o.isMesh && o.userData.own) o.geometry.dispose(); }); mats.forEach(mt => mt.dispose()); },
  };
  return api;
}

// Face, eyes (with lids), brows, nose, mouth, hair styles and extras, sized for a head of radius ~0.2 centred at the origin.
function buildHeadDeco(head, look, mats) {
  const M = (c, r = .6, extra = {}) => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: r, envMapIntensity: .5, ...extra }); mats.push(m); return m; };
  const add = (g, m, parent, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  const skinC = new THREE.Color(SKIN[look[0]]);
  const skin = M(skinC, .55), lip = M(skinC.clone().multiplyScalar(.72).lerp(new THREE.Color('#b0475a'), .35), .5);
  const hair = M(HAIRC[look[2]], .5), white = M('#ffffff', .25), black = M('#0b0b0b', .2), acc = M(TOP[(look[3] + 3) % TOP.length], .6);
  const iris = M(['#3b2414', '#2b4f7a', '#3b5d2e', '#5a3a1e', '#1f1f1f'][(look[0] + look[3]) % 5], .3);
  for (const s of [-1, 1]) {
    add(sph(.042), white, head, s * .07, .02, .17).scale.set(1, 1.05, .5);
    add(sph(.025), iris, head, s * .07, .018, .186).scale.z = .45;
    add(sph(.013), black, head, s * .07, .018, .193);
    add(sph(.006), white, head, s * .064, .027, .197);
    add(rbx(.075, .018, .025, .009), hair, head, s * .07, .085, .18).rotation.z = s * -.1;
  }
  const lids = [-1, 1].map(s => { const l = add(sph(.046, .5, 'lid'), skin, head, s * .07, .02, .168); l.rotation.x = -.15; l.scale.set(1, .05, .6); l.userData.dyn = 1; return l; });
  add(geo('nose', () => new THREE.CapsuleGeometry(.022, .03, 4, 10)), skin, head, 0, -.025, .2).rotation.x = .4;
  const mouth = add(geo('mouth', () => new THREE.TorusGeometry(.04, .01, 6, 16, Math.PI)), lip, head, 0, -.09, .18); mouth.rotation.set(-.15, 0, Math.PI);
  const hcap = (r = .214, a = .55) => { const c = add(sph(r, a, 'h'), hair, head, 0, .015, -.012); c.rotation.x = -.3; c.scale.set(1.04, 1.08, 1.06); return c; };
  const st = look[1];
  if (st === 0) { hcap(); for (let k = 0; k < 5; k++) add(sph(.06), hair, head, -.1 + k * .05, .15, .13).scale.set(1, .6, .7); }
  if (st === 1) { hcap(); for (let k = 0; k < 11; k++) { const a = k / 11 * Math.PI * 2, rr = k % 2 ? .1 : .15; const c = add(geo('spk', () => new THREE.ConeGeometry(.05, .17, 8)), hair, head, Math.cos(a) * rr, .2, Math.sin(a) * rr - .02); c.rotation.set(Math.sin(a) * .7, 0, -Math.cos(a) * .7); } }
  if (st === 2) { hcap(); add(rbx(.4, .42, .12, .06), hair, head, 0, -.12, -.13); for (const s of [-1, 1]) add(rbx(.07, .36, .12, .035), hair, head, s * .198, -.08, .02); }
  if (st === 3) { hcap(); add(sph(.095), hair, head, 0, .2, -.14); add(geo('bnd', () => new THREE.TorusGeometry(.06, .015, 6, 16)), acc, head, 0, .16, -.11).rotation.x = .8; }
  if (st === 4) { for (let k = 0; k < 18; k++) { const a = k / 18 * Math.PI * 2, y = .06 + (k % 3) * .06; add(sph(.075), hair, head, Math.cos(a) * .17, y, Math.sin(a) * .17 - .03); } add(sph(.13), hair, head, 0, .17, -.03); }
  if (st === 5) { for (let k = 0; k < 7; k++) add(rbx(.05, .12, .07, .02), hair, head, 0, .24 - Math.abs(k - 3) * .025, .15 - k * .06); }
  if (st === 6) { hcap(); add(sph(.07), hair, head, 0, .08, -.21); add(geo('pt', () => new THREE.CapsuleGeometry(.05, .2, 4, 10)), hair, head, 0, -.06, -.25).rotation.x = .35; }
  const x = look[5];
  if (x === 1) { add(sph(.222, .5, 'cap'), acc, head, 0, .03, 0).rotation.x = -.12; const b = add(geo('brim', () => new THREE.CylinderGeometry(.14, .14, .02, 24)), acc, head, 0, .07, .19); b.scale.set(1.1, 1, .9); b.rotation.x = .15; }
  if (x === 2) { add(sph(.226, .56, 'bn'), acc, head, 0, .015, 0); add(geo('bb', () => new THREE.TorusGeometry(.215, .03, 8, 28)), acc, head, 0, .06, 0).rotation.x = Math.PI / 2; add(sph(.06), white, head, 0, .27, 0); }
  if (x === 3) { add(geo('ch', () => new THREE.CylinderGeometry(.2, .2, .15, 24)), M('#1c2a4a', .5), head, 0, .21, 0); add(geo('cb', () => new THREE.CylinderGeometry(.23, .23, .018, 24)), M('#151f38', .5), head, 0, .14, .05); add(sph(.03), M('#e2b34a', .3, { metalness: .8 }), head, 0, .23, .2); }
  if (x === 4) add(geo('hb', () => new THREE.TorusGeometry(.212, .025, 8, 28)), acc, head, 0, .1, 0).rotation.x = Math.PI / 2 - .2;
  if (x === 5) { for (const s of [-1, 1]) add(geo('gl', () => new THREE.TorusGeometry(.05, .01, 8, 20)), black, head, s * .07, .02, .2); add(rbx(.05, .01, .01, .004), black, head, 0, .03, .205); }
  mergeGroup(head);
  return lids;
}

export function makeChar(look) { return BASE ? makeModelChar(look) : makeProcChar(look); }
