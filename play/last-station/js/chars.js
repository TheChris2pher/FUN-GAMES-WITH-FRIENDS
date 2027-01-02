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
export const PEOPLE = ['Conductor', 'Nurse', 'Banker', 'Student', 'Traveller', 'Teacher', 'Chef', 'Mechanic', 'Writer', 'Engineer'];
export const SCARF = ['Scarf', 'No scarf'];
// A look keeps six numbers so older rooms still understand it. Options with a single choice are not shown.
export const LOOK_OPTS = [
  ['Passenger', PEOPLE.length, 'name', PEOPLE], ['Hair', 1, 'name', ['']], ['Hair colour', 1, 'name', ['']],
  ['Scarf', TOP.length, 'color', TOP], ['Trousers', 1, 'name', ['']], ['Extra', 1, 'name', ['']],
];
export const randomLook = () => LOOK_OPTS.map(o => Math.floor(Math.random() * o[1]));
export const cleanLook = lk => LOOK_OPTS.map((o, i) => { const v = Array.isArray(lk) ? lk[i] | 0 : 0; return v >= 0 && v < o[1] ? v : 0; });
const SKIN_N = SKIN.length;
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
  look = cleanLook(look); look = [look[0] % SKIN_N, look[0] % HAIR.length, look[0] % HAIRC.length, look[3], look[0] % BOTTOM.length, look[0] % HAT.length];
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
// Realistic people: Microsoft Rocketbox Avatar Library (MIT, see models/people/CREDITS.txt).
// Ten passengers share one skeleton and one set of motion-captured animations.
// Falls back to the hand-built rig above if the files cannot load.
// =====================================================================
let BASE = null;
export const peopleReady = () => !!BASE;
export async function loadPeople(dir, onProgress) {
  const files = ['anims_ls', ...PEOPLE.map((_, i) => 'p' + i)], got = {}; let bytes = 0; const seen = {};
  const loader = new GLTFLoader();
  await Promise.all(files.map(f => loader.loadAsync(dir + f + '.glb', e => { bytes += e.loaded - (seen[f] || 0); seen[f] = e.loaded; onProgress?.(bytes, 4130000); }).then(g => { got[f] = g; })));
  const clips = {}; for (const c of got.anims_ls.animations) clips[c.name] = c;
  for (const i of PEOPLE.keys()) got['p' + i].scene.traverse(o => {
    if (!o.isMesh) return; const m = o.material; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; m.envMapIntensity = .55; m.metalness = 0;
    if (m.transparent) { m.transparent = false; m.alphaTest = .4; m.side = THREE.DoubleSide; m.roughness = .9; m.envMapIntensity = .1; }
  });
  return BASE = { got, clips };
}
const WOMEN = new Set([1, 4, 6, 8]);
const CLIPS = { idle: 'Idle', look: 'Look', run: 'Run', walk: 'Walk', task: 'Use', fix: 'Crouch', push: 'Push', talk: 'Talk', dance: 'Cheer', cheer: 'Cheer', wave: 'Wave', cry: 'Sad' };
let knit = null;
function scarf(color) {
  if (!knit) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#d8d8d8'; x.fillRect(0, 0, 128, 128);
    for (let r = 0; r < 8; r++) for (let q = 0; q < 8; q++) for (const s of [-1, 1]) { x.save(); x.translate(q * 16 + 8 + s * 3.6, r * 16 + 8); x.rotate(s * .5); x.fillStyle = '#fff'; x.beginPath(); x.ellipse(0, 0, 3.6, 8.5, 0, 0, 7); x.fill(); x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 1.6; x.stroke(); x.restore(); }
    knit = new THREE.CanvasTexture(c); knit.colorSpace = THREE.SRGBColorSpace; knit.wrapS = knit.wrapT = THREE.RepeatWrapping;
  }
  const g = new THREE.Group(), t1 = knit.clone(), t2 = knit.clone(); t1.repeat.set(14, 3); t2.repeat.set(3, 9); t1.needsUpdate = t2.needsUpdate = true;
  const m1 = new THREE.MeshStandardMaterial({ color, map: t1, bumpMap: t1, bumpScale: 1.5, roughness: .95, envMapIntensity: .25 }), m2 = m1.clone(); m2.map = m2.bumpMap = t2;
  const ring = new THREE.TorusGeometry(.083, .031, 14, 44), P = ring.attributes.position;
  for (let i = 0; i < P.count; i++) { const a = Math.atan2(P.getY(i), P.getX(i)); P.setXYZ(i, P.getX(i) * 1.02, P.getY(i) * 1.06, P.getZ(i) * 1.35 + Math.sin(a * 2) * .008 - Math.max(0, -Math.sin(a)) * .018); }
  ring.computeVertexNormals(); const r = new THREE.Mesh(ring, m1); r.rotation.x = -Math.PI / 2 + .22; g.add(r);
  const r2 = new THREE.Mesh(ring, m1); r2.rotation.set(-Math.PI / 2 + .12, 0, 2.2); r2.position.y = -.022; r2.scale.setScalar(1.07); g.add(r2);
  for (const [dx, len, rz] of [[-.028, .30, .07], [.024, .23, -.10]]) {
    const b = new RoundedBoxGeometry(.082, len, .02, 3, .009), q = b.attributes.position;
    const end = new THREE.Mesh(b, m2); end.position.set(dx, -.05 - len / 2, .124); end.rotation.set(-.10, 0, rz); g.add(end);
    for (let k = 0; k < 7; k++) { const f = new THREE.Mesh(geo('fringe', () => new THREE.CylinderGeometry(.0035, .0025, .035, 5)), m2); f.position.set(-.034 + k * .0113, -len / 2 - .015, 0); end.add(f); }
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.userData.free = () => { m1.dispose(); m2.dispose(); t1.dispose(); t2.dispose(); };
  return g;
}

function makeModelChar(look) {
  look = cleanLook(look);
  const root = new THREE.Group(), lay = new THREE.Group(); root.add(lay);
  const model = SkeletonUtils.clone(BASE.got['p' + look[0]].scene); lay.add(model);
  const mats = [], own = [];
  model.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); mats.push(o.material); } });
  model.updateMatrixWorld(true);
  const bone = n => model.getObjectByName(n), ride = (obj, b, x, y, z) => { const p = new THREE.Vector3(); b.getWorldPosition(p); const m = new THREE.Matrix4().makeTranslation(p.x + x, p.y + y, p.z + z).premultiply(b.matrixWorld.clone().invert()); m.decompose(obj.position, obj.quaternion, obj.scale); b.add(obj); };
  const sc = scarf(TOP[look[3]]); ride(sc, bone('Bip01_Neck'), 0, .03, .012); sc.traverse(o => { if (o.isMesh && !mats.includes(o.material)) mats.push(o.material); });
  const holder = new THREE.Group(); ride(holder, bone('Bip01_Head'), 0, .08, 0);
  const mixer = new THREE.AnimationMixer(model), acts = {}, fem = WOMEN.has(look[0]);
  for (const [k, n] of Object.entries(CLIPS)) { const c = BASE.clips[fem && (n === 'Walk' || n === 'Run') ? n + 'F' : n]; if (c) acts[k] = mixer.clipAction(k === 'dance' || k === 'cheer' ? c : c); }
  if (acts.wave) { acts.wave.setLoop(THREE.LoopOnce); acts.wave.clampWhenFinished = true; acts.wave.timeScale = 1.3; }
  let cur = null, oneShot = 0, idleT = 6 + Math.random() * 6, lx = null, lz = null, sp = 0;
  const play = (k, fade = .25) => { const a = acts[k]; if (!a || cur === a) return; a.reset().setEffectiveWeight(1).fadeIn(fade).play(); if (cur) cur.fadeOut(fade); cur = a; };
  play('idle', 0); mixer.update(Math.random() * 8);
  // a jab: the right arm is pushed forward on top of the running animation
  let jab = 0; const arm = bone('Bip01_R_UpperArm'), fore = bone('Bip01_R_Forearm'), wq = new THREE.Quaternion(), pq = new THREE.Quaternion(), aim = new THREE.Quaternion(), dir = new THREE.Vector3(), a0 = new THREE.Vector3(), a1 = new THREE.Vector3();
  const point = (b, tip, w) => { b.updateWorldMatrix(true, true); b.getWorldPosition(a0); tip.getWorldPosition(a1); dir.set(0, -.04, 1).applyQuaternion(root.getWorldQuaternion(wq)).normalize(); aim.setFromUnitVectors(a1.sub(a0).normalize(), dir); aim.slerp(pq.identity(), 1 - w); b.parent.getWorldQuaternion(pq); b.quaternion.premultiply(pq.clone().invert().multiply(aim).multiply(pq)); };
  const api = {
    root, look, head: holder,
    update(dt, moving, speed = 1, opts = {}) {
      // real ground speed, so the feet do not slide
      const x = root.position.x, z = root.position.z; if (lx != null && dt > 0) { const v = Math.min(9, Math.hypot(x - lx, z - lz) / dt); sp += (v - sp) * Math.min(1, dt * 9); } lx = x; lz = z;
      if (oneShot > 0 && !moving) oneShot -= dt;
      else if (moving) { oneShot = 0; const run = sp > 2.2 || (sp < .2 && speed > .6); play(run ? 'run' : 'walk', .18); const a = acts[run ? 'run' : 'walk']; if (a) a.timeScale = run ? clamp(sp / 3.1, .75, 1.7) : clamp(sp / 1.4, .7, 1.7); }
      else if (opts.lever) play('push');
      else if (opts.reach) play('task');
      else if (opts.anim && acts[opts.anim]) play(opts.anim);
      else { idleT -= dt; if (idleT <= 0) { idleT = 8 + Math.random() * 8; play('look'); oneShot = 4; } else play('idle'); }
      mixer.update(dt);
      if (jab > 0) { jab -= dt; const w = Math.sin(clamp(1 - jab / .42, 0, 1) * Math.PI); point(arm, fore, w); point(fore, bone('Bip01_R_Hand'), w); }
    },
    wave() { play('wave', .15); oneShot = 2.0; },
    punch() { jab = .42; },
    setGhost(on) {
      for (const mt of mats) { mt.transparent = on; mt.opacity = on ? .38 : 1; mt.depthWrite = !on; if (mt.emissive) { mt.emissive.set(on ? '#5f8bff' : '#000000'); mt.emissiveIntensity = on ? .35 : 0; } mt.needsUpdate = true; }
      root.traverse(o => { if (o.isMesh) o.castShadow = !on; });
    },
    pose(kind) {
      if (kind !== 'down') return;
      if (cur) cur.stop(); cur = null; acts.idle.reset().play(); mixer.update(1);
      const turn = (n, x, y, z) => { const b = bone(n); if (b) b.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z))); };
      turn('Bip01_L_Thigh', 0, .1, -.35); turn('Bip01_L_Calf', 0, 0, -.75); turn('Bip01_R_Thigh', 0, -.22, -.05); turn('Bip01_L_UpperArm', 0, -.9, .2); turn('Bip01_L_Forearm', 0, 0, -.7); turn('Bip01_R_UpperArm', 0, .7, .1); turn('Bip01_Head', .5, 0, 0);
      lay.rotation.x = -Math.PI / 2; lay.position.set(0, .13, .85); api.update = function () { };
    },
    dispose() { mixer.stopAllAction(); mixer.uncacheRoot(model); sc.userData.free(); mats.forEach(mt => mt.dispose()); },
  };
  return api;
}

export function makeChar(look) { return BASE ? makeModelChar(look) : makeProcChar(look); }
