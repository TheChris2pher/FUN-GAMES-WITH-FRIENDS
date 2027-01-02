// The train, its carriages, props and the night scenery. All models are built here in code.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/meshopt.js';

export const L = 10, W = 4, H = 3.1, G = 1.4, WALL = 0.12, R = 0.26;
export const CARS = [
  { key: 'engine', name: 'Engine', wall: '#8a3326', low: '#4a1c16', paper: '#9c4434' },
  { key: 'boiler', name: 'Boiler', wall: '#3d5166', low: '#1f2a36', paper: '#4a6178' },
  { key: 'dining', name: 'Dining', wall: '#1f6b5c', low: '#5a2a1e', paper: '#24806d' },
  { key: 'sleeper', name: 'Sleeper', wall: '#2c437c', low: '#1a2549', paper: '#34508f' },
  { key: 'cargo', name: 'Cargo', wall: '#8b5e36', low: '#4a3019', paper: '#9a6a3e' },
  { key: 'guard', name: 'Guard', wall: '#b9812a', low: '#5b3a10', paper: '#c99236' },
];
export const carX = i => -i * (L + G);
export const jointX = k => carX(k) - L / 2 - G / 2;

// Interaction points. car = carriage index, type = mini-game.
export const STATIONS = [
  { car: 0, lx: 2.2, lz: -0.95, type: 'wires', label: 'Fix the brake wires' },
  { car: 0, lx: 3.55, lz: 0.0, type: 'coal', label: 'Shovel coal into the engine' },
  { car: 1, lx: 3.95, lz: -1.15, type: 'pressure', label: 'Balance boiler pressure' },
  { car: 1, lx: 0.0, lz: -0.05, type: 'order', label: 'Open the valves in order', theme: 'valve' },
  { car: 2, lx: 3.4, lz: -0.55, type: 'order', label: 'Sort the tickets', theme: 'ticket' },
  { car: 3, lx: 2.4, lz: -0.6, type: 'bags', label: 'Find the lost toolbox' },
  { car: 3, lx: -4.35, lz: -0.75, type: 'code', label: 'Open the locker' },
  { car: 4, lx: 0.8, lz: -0.55, type: 'code', label: 'Unlock the spare-parts crate' },
  { car: 4, lx: -3.95, lz: -1.2, type: 'wires', label: 'Fix the light wiring' },
  { car: 5, lx: -2.2, lz: -0.6, type: 'radio', label: 'Radio the station' },
  { car: 5, lx: 2.2, lz: -1.2, type: 'pressure', label: 'Set brake air pressure' },
  { car: 0, lx: 0, lz: -1.3, type: 'gauges', label: 'Tune the steam gauges', prop: 'far' },
  { car: 1, lx: -1.9, lz: -.05, type: 'timing', label: 'Release steam at the right moment' },
  { car: 1, lx: 3.3, lz: 1.3, type: 'wires', label: 'Rewire the boiler breakers', prop: 'near' },
  { car: 2, lx: -3.4, lz: -.55, type: 'memory', label: 'Match the lost luggage tags' },
  { car: 2, lx: -1.6, lz: 1.3, type: 'order', label: 'Screw in the dining car bulbs', prop: 'near' },
  { car: 3, lx: -2.4, lz: -.6, type: 'memory', label: 'Return the passengers\' keys' },
  { car: 3, lx: 0, lz: -1.3, type: 'timing', label: 'Wind the carriage clock', prop: 'clock' },
  { car: 4, lx: 3.6, lz: -1.25, type: 'gauges', label: 'Balance the cargo load', prop: 'far' },
  { car: 4, lx: -3.9, lz: 1.3, type: 'simon', label: 'Arm the alarm panel', prop: 'near' },
  { car: 5, lx: 4.2, lz: -1.25, type: 'code', label: 'Unlock the tail-lamp box', prop: 'far' },
  { car: 5, lx: -4.2, lz: 1.3, type: 'timing', label: 'Fire the signal flare', prop: 'near' },
  { car: 0, lx: 3.0, lz: 1.0, type: 'simon', label: 'Test the whistle signals', prop: 'none' },
  // carry missions: pick up here, then deliver to "to"
  { car: 4, lx: 3.6, lz: 1.3, type: 'grab', label: 'Fuel run: Cargo to Engine', prop: 'cans', to: { car: 0, lx: -3.0, lz: -1.3, type: 'order', label: 'Fill the engine fuel tank', prop: 'tank' } },
  { car: 3, lx: 3.6, lz: 1.3, type: 'grab', label: 'First aid: Sleeper to Guard', prop: 'aid', to: { car: 5, lx: 3.4, lz: 1.3, type: 'memory', label: 'Treat the injured guard', prop: 'none' } },
  { car: 5, lx: -4.3, lz: -1.25, type: 'grab', label: 'Tool run: Guard to Boiler', prop: 'tools', to: { car: 1, lx: .4, lz: 1.3, type: 'wires', label: 'Repair the boiler pump', prop: 'near' } },
].map((s, i) => ({ ...s, i, x: carX(s.car) + s.lx, z: s.lz, to: s.to && { ...s.to, x: carX(s.to.car) + s.to.lx, z: s.to.lz } }));
// two-person missions: both spots held at the same time
export const TEAM = [
  { label: 'Brake test: Engine + Guard', a: { car: 0, lx: -4.3, lz: -1.3 }, b: { car: 5, lx: 1.0, lz: -1.3 } },
  { label: 'Signal check: Dining + Sleeper', a: { car: 2, lx: 1.4, lz: -1.3 }, b: { car: 3, lx: 4.3, lz: -1.3 } },
  { label: 'Steam balance: Boiler + Cargo', a: { car: 1, lx: -3.9, lz: 1.3 }, b: { car: 4, lx: -.5, lz: 1.3 } },
].map(t => ({ ...t, a: { ...t.a, x: carX(t.a.car) + t.a.lx, z: t.a.lz }, b: { ...t.b, x: carX(t.b.car) + t.b.lx, z: t.b.lz } }));
export const FIRE_SPOTS = [{ lx: -2.6, lz: .3 }, { lx: 2.6, lz: .3 }];

export const BELL = { car: 2, x: carX(2), z: -1.0 };
export const VALVE = { car: 1, x: carX(1) - 3.95, z: -1.15 };
export const VENTS = [
  { car: 0, x: carX(0) - 3, z: 1.2 }, { car: 1, x: carX(1) + 1.8, z: 1.25 },
  { car: 3, x: carX(3) - 0.2, z: 1.25 }, { car: 4, x: carX(4) + 2.4, z: 1.25 },
];
export const leverPos = (j, side) => side === 'A'
  ? { x: carX(j) - L / 2 + 0.5, z: 1.25 } : { x: carX(j + 1) + L / 2 - 0.5, z: 1.25 };

// ---------- textures ----------
function canvasTex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry); t.anisotropy = 8;
  return t;
}
const rnd = (a, b) => a + Math.random() * (b - a);
function planks(ctx, w, h, base = [120, 72, 40]) {
  const n = 8, ph = h / n;
  for (let i = 0; i < n; i++) {
    const k = rnd(-18, 18);
    ctx.fillStyle = `rgb(${base[0] + k},${base[1] + k * .7},${base[2] + k * .5})`;
    ctx.fillRect(0, i * ph, w, ph);
    ctx.strokeStyle = 'rgba(0,0,0,.08)';
    for (let g = 0; g < 14; g++) { ctx.beginPath(); const y = i * ph + rnd(2, ph - 2); ctx.moveTo(0, y); ctx.bezierCurveTo(w * .3, y + rnd(-3, 3), w * .6, y + rnd(-3, 3), w, y); ctx.stroke(); }
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, i * ph, w, 2);
    const cut = rnd(.2, .8) * w; ctx.fillRect(cut, i * ph, 2, ph);
  }
}
function noise(ctx, w, h, col, amt, n = 9000) {
  ctx.fillStyle = col; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { const v = Math.random(); ctx.fillStyle = v > .5 ? `rgba(255,255,255,${amt * v})` : `rgba(0,0,0,${amt * (1 - v)})`; ctx.fillRect(Math.random() * w, Math.random() * h, rnd(1, 3), rnd(1, 3)); }
}
function wallpaper(col) {
  return canvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = col; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,.07)';
    for (let x = 0; x < w; x += 32) ctx.fillRect(x, 0, 12, h);
    ctx.fillStyle = 'rgba(255,230,180,.10)';
    for (let y = 16; y < h; y += 64) for (let x = 22; x < w; x += 32) { ctx.beginPath(); ctx.ellipse(x - 6, y + ((x / 32) % 2) * 32, 5, 8, 0, 0, 7); ctx.fill(); }
  }, 4, 1.2);
}

// ---------- material + mesh helpers ----------
const TL = new THREE.TextureLoader();
export function tex(name, rx = 1, ry = 1, srgb = true) {
  const t = TL.load('tex/' + name + '.webp'); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t;
}
// Fine surface detail (scuffs, grain) projected from three sides in object space, so every painted, cloth or metal part
// has a real surface at the same scale whatever its size.
const DT = { value: null }, DN = { value: null };
function detail(m, scale = 1.4, amt = .22, bump = .35) {
  DT.value ||= tex('scuff', 1, 1, false); DN.value ||= tex('scuff_n', 1, 1, false);
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uDT: DT, uDN: DN });
    sh.vertexShader = 'varying vec3 vDP,vDNm;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvDP=position;vDNm=normal;');
    sh.fragmentShader = 'varying vec3 vDP,vDNm;uniform sampler2D uDT,uDN;float dtl;vec3 dtn;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        { vec3 w=pow(abs(normalize(vDNm)),vec3(4.));w/=w.x+w.y+w.z;vec3 q=vDP*${scale.toFixed(2)};
          dtl=(texture2D(uDT,q.zy).g*w.x+texture2D(uDT,q.xz).g*w.y+texture2D(uDT,q.xy).g*w.z-.5)*2.;
          dtn=(texture2D(uDN,q.zy).xyz*w.x+texture2D(uDN,q.xz).xyz*w.y+texture2D(uDN,q.xy).xyz*w.z)*2.-1.;
          diffuseColor.rgb*=1.+dtl*${amt.toFixed(2)}; }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*(1.-dtl*${(amt * 1.6).toFixed(2)}),.05,1.);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nnormal=normalize(normal+vec3(dtn.xy,0.)*${bump.toFixed(2)});`);
  };
  m.customProgramCacheKey = () => 'dt' + scale + amt + bump; return m;
}
const matCache = new Map();
export function mat(color, rough = .7, metal = 0, extra = {}) {
  const key = color + rough + metal + JSON.stringify(extra);
  if (!matCache.has(key)) { const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra }); if (!extra.transparent && !extra.emissive) detail(m, metal > .5 ? 2.2 : 1.3, metal > .5 ? .16 : .2, metal > .5 ? .12 : .3); matCache.set(key, m); }
  return matCache.get(key);
}
function add(parent, geo, m, x, y, z, shadow = true) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z);
  o.castShadow = shadow; o.receiveShadow = true; parent.add(o); return o;
}
const box = (p, w, h, d, m, x, y, z, s) => add(p, new THREE.BoxGeometry(w, h, d), m, x, y, z, s);
const rbox = (p, w, h, d, r, m, x, y, z) => add(p, new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2)), m, x, y, z);
const cyl = (p, rt, rb, h, m, x, y, z, seg = 24) => add(p, new THREE.CylinderGeometry(rt, rb, h, seg), m, x, y, z);
const sph = (p, r, m, x, y, z, seg = 20) => add(p, new THREE.SphereGeometry(r, seg, Math.round(seg * .75)), m, x, y, z);

// Single-mesh parts of a small model, with their transform baked in, ready for instancing.
const parts = (file, cb) => new GLTFLoader().loadAsync('models/env/' + file + '.glb').then(g => {
  const out = []; g.scene.updateMatrixWorld(true);
  g.scene.traverse(o => { if (!o.isMesh) return; const geo = o.geometry.clone().applyMatrix4(o.matrixWorld), m = o.material; if (m.transparent || m.alphaTest) { m.transparent = false; m.alphaTest = .42; m.side = THREE.DoubleSide; m.envMapIntensity = .25; } out.push({ geo, m, name: m.name }); });
  cb(out);
}).catch(() => { });
// ---------- detailed train models (made for this game) ----------
let KIT = null;
export async function loadKit() {
  try {
    const ld = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), files = await Promise.all(['train', 'train2'].map(f => ld.loadAsync('models/env/' + f + '.glb'))), kit = {};
    for (const g of files) g.scene.updateMatrixWorld(true);
    for (const top of files.flatMap(g => g.scene.children)) {
      const list = kit[top.name] = [];
      top.traverse(o => {
        if (!o.isMesh) return; const src = o.geometry, geo = new THREE.BufferGeometry(); geo.setIndex(src.index);
        for (const k of ['position', 'normal', 'uv', 'color']) { const a = src.attributes[k]; if (!a) continue; const n = k === 'color' ? 3 : a.itemSize, f = new Float32Array(a.count * n); for (let i = 0; i < a.count; i++) for (let c = 0; c < n; c++) f[i * n + c] = a[G4[c]](i); geo.setAttribute(k, new THREE.BufferAttribute(f, n)); }
        // the baked shading also darkens the gaps between parts
        const c = geo.attributes.color; if (c) for (let i = 0; i < c.count * 3; i++) c.array[i] = .18 + .82 * Math.pow(c.array[i], 1.25);
        geo.applyMatrix4(o.matrixWorld); list.push({ geo, m: o.material.name });
      });
    }
    KIT = kit;
  } catch (e) { console.warn('Detailed train models could not load, using simple ones', e); }
}
const G4 = ['getX', 'getY', 'getZ', 'getW'];
const WIND = { value: 0 };
const kitMats = new Map();
function kitMat(name, tint) {
  const key = name + (tint || ''); if (kitMats.has(key)) return kitMats.get(key);
  const S = (c, r, m = 0, x = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...x }), P = (c, r, x) => new THREE.MeshPhysicalMaterial({ color: c, roughness: r, ...x });
  const grain = () => ({ map: tex('grain', 1.1, 1.1), normalMap: tex('grain_n', 1.1, 1.1, false), normalScale: new THREE.Vector2(.5, .5) }), cloth = (k, n = .7) => ({ normalMap: tex('weave_n', k, k, false), normalScale: new THREE.Vector2(n, n) });
  const make = {
    wood_d: () => S('#6e3519', .34, 0, { ...grain(), envMapIntensity: .9 }), wood: () => S('#b98a55', .78, 0, grain()), panel: () => S(tint || '#5a2a1e', .38, 0, { ...grain(), envMapIntensity: .8 }),
    velvet: () => P(tint || '#8c1626', .78, { ...cloth(5, .25), sheen: 1, sheenRoughness: .35, sheenColor: new THREE.Color('#ff6a6a'), envMapIntensity: .5 }), velvet_d: () => S('#4d0b14', .8),
    linen: () => S('#f3eee2', .92, 0, cloth(5)), blanket_r: () => S('#9c2f2a', .95, 0, cloth(2.2, 1.3)), blanket_b: () => S('#2d5f93', .95, 0, cloth(2.2, 1.3)), burlap: () => S('#a98d5c', .97, 0, cloth(2, 1.8)),
    curtain: () => P(tint || '#8e1a24', .85, { ...cloth(4, .5), side: THREE.DoubleSide, sheen: .8, sheenRoughness: .4, sheenColor: new THREE.Color('#ff8a7a') }), rope: () => S('#d9b25a', .6, .35),
    brass: () => S('#d9a441', .24, 1, { envMapIntensity: 1.3 }), copper: () => S('#c8744a', .28, 1, { envMapIntensity: 1.2 }), steel: () => S('#a3adb8', .32, 1, { envMapIntensity: 1.1 }), silver: () => S('#e8ebf0', .16, 1, { envMapIntensity: 1.4 }), iron: () => S('#2a2d33', .5, .85),
    china: () => P('#fbfaf6', .16, { clearcoat: 1, clearcoatRoughness: .05 }), china_g: () => P('#1f6b5c', .16, { clearcoat: 1, clearcoatRoughness: .05 }), tea: () => S('#6b2c0c', .08), glass: () => P('#dcefff', .03, { transparent: true, opacity: .32, envMapIntensity: 2 }),
    stem: () => S('#2f5a2c', .7), rose: () => P('#c2182f', .6, { sheen: 1, sheenColor: new THREE.Color('#ff8fa0') }), shade: () => S('#ffdf9f', .9, 0, { emissive: '#ffa53a', emissiveIntensity: .85, side: THREE.DoubleSide }),
    lampglass: () => S('#fff0cf', .3, 0, { emissive: '#ffb65c', emissiveIntensity: .95, side: THREE.DoubleSide, transparent: true, opacity: .86 }), leather: () => S(tint || '#7a3f1f', .46, 0, { normalMap: tex('scuff_n', 3, 3, false), envMapIntensity: .8 }), leather_d: () => S('#3a1d10', .42),
    boiler: () => S('#22382f', .36, .55, { envMapIntensity: .9 }), coal: () => S('#17171a', .34, .15, { envMapIntensity: 1.2, flatShading: true }), terracotta: () => S('#b9633a', .85), soil: () => S('#2b1c12', 1), paint: () => S(tint || '#3f4a58', .42, .35, { envMapIntensity: .9 }), red: () => S('#a3211b', .36, .3, { envMapIntensity: .9 }), green: () => S('#1f4a36', .9), cream: () => S('#efe6d0', .6), loco: () => P('#12291f', .28, { metalness: .35, clearcoat: .8, clearcoatRoughness: .2, envMapIntensity: 1 }),
    screen: () => S(tint || '#ffc24a', .3, 0, { emissive: tint || '#ffc24a', emissiveIntensity: .8 }), ember: () => S('#ff8a2a', .6, 0, { emissive: '#ff5a08', emissiveIntensity: 2.6 }), headl: () => S('#fff6dc', .2, 0, { emissive: '#fff0c4', emissiveIntensity: 3 }),
    btn_r: () => S('#ff4a3e', .3, 0, { emissive: '#ff2a1a', emissiveIntensity: .55 }), btn_y: () => S('#ffcf3a', .3, 0, { emissive: '#ffae00', emissiveIntensity: .5 }), btn_c: () => S('#3fd0c0', .3, 0, { emissive: '#1fb0a0', emissiveIntensity: .55 }), btn_g: () => S('#7ee08a', .3, 0, { emissive: '#3fd06a', emissiveIntensity: .55 }),
    bulb: () => S('#fff2cc', .4, 0, { emissive: '#ffcc77', emissiveIntensity: 2.6 }),
  }[name];
  const m = make ? make() : S('#888', .7); m.vertexColors = true; m.name = name;
  if (name === 'curtain') {
    m.onBeforeCompile = sh => { sh.uniforms.uT = WIND; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{float k=max(0.,2.27-position.y);transformed.x+=sin(uT*1.9+position.x*3.)*.018*k;transformed.z+=(sin(uT*2.7+position.x*9.+position.y*2.)*.5+.5)*.022*k;}'); };
  } else if (/iron|steel|boiler|velvet|leather|terracotta|brass|copper|paint|red$/.test(name)) detail(m, /velvet|leather/.test(name) ? 2.6 : 1.7, /brass|copper/.test(name) ? .10 : .16, .1);
  kitMats.set(key, m); return m;
}
// A printed gauge face
let dialT;
function dialFace(g, r, x, y, z) {
  dialT ||= canvasTex(256, 256, (c, w) => {
    c.fillStyle = '#f5eedb'; c.fillRect(0, 0, w, w); c.translate(w / 2, w / 2); c.strokeStyle = '#1d1a16'; c.fillStyle = '#1d1a16'; c.font = '600 24px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let k = 0; k <= 50; k++) { const a = (-225 + k * 5.4) * Math.PI / 180, big = k % 5 === 0; c.lineWidth = big ? 4 : 1.6; c.beginPath(); c.moveTo(Math.cos(a) * 112, Math.sin(a) * 112); c.lineTo(Math.cos(a) * (big ? 94 : 102), Math.sin(a) * (big ? 94 : 102)); c.stroke(); if (k % 10 === 0) c.fillText(k * 4, Math.cos(a) * 74, Math.sin(a) * 74); }
    c.strokeStyle = '#c22a1e'; c.lineWidth = 9; c.beginPath(); c.arc(0, 0, 107, -15 * Math.PI / 180, 45 * Math.PI / 180); c.stroke(); c.fillStyle = '#6a5a40'; c.font = '600 15px Georgia, serif'; c.fillText('STEAM', 0, 34); c.fillText('lb / sq in', 0, 54);
  });
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 36), new THREE.MeshStandardMaterial({ map: dialT, roughness: .35 })); m.position.set(x, y, z); g.add(m); return m;
}
// Puts a model into a carriage. Returns its meshes.
function kit(g, name, x, y, z, o = {}) {
  return KIT[name].map(p => { const m = new THREE.Mesh(p.geo, kitMat(p.m, o.tint?.[p.m])); m.position.set(x, y, z); m.rotation.y = o.ry || 0; m.scale.setScalar(o.s || 1); if (o.sy) m.scale.y *= o.sy; m.castShadow = o.shadow !== false && !/bulb|lampglass|shade|glass/.test(p.m); m.receiveShadow = true; if (o.dyn) m.userData.dyn = 1; g.add(m); return m; });
}

// A mountain with ridges, gullies and snow that settles on the flatter, higher ground.
function mountain(r, h, seed) {
  const g = new THREE.ConeGeometry(r, h, 72, 26, true), P = g.attributes.position, c = new Float32Array(P.count * 3), n = (x, y) => { const s = Math.sin(x * 12.9898 + y * 78.233 + seed) * 43758.5453; return s - Math.floor(s); };
  const vn = (x, y) => { const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, f = t => t * t * (3 - 2 * t), m = (p, q, t) => p + (q - p) * t, w = k => ((k % 24) + 24) % 24; return m(m(n(w(a), b), n(w(a + 1), b), f(u)), m(n(w(a), b + 1), n(w(a + 1), b + 1), f(u)), f(v)); };
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Math.atan2(z, x) / Math.PI * 12 + 12, t = y / h + .5; let d = 0, am = 1; for (let o = 0, f = .5; o < 4; o++, f *= 2, am *= .5) d += (1 - Math.abs(vn(a * f * (o ? 1 : 2), t * 7 * f + o * 9) * 2 - 1)) * am;
    const k = 1 + (d - 1.1) * .34 * (1 - t * .55); P.setXYZ(i, x * k, y + (d - 1) * h * .07 * (1 - t), z * k);
    const snow = Math.max(0, Math.min(1, (t - .52 + (d - 1) * .32) * 6)), rock = .55 + d * .25; c.set([(.10 * rock) * (1 - snow) + .78 * snow, (.13 * rock) * (1 - snow) + .85 * snow, (.21 * rock) * (1 - snow) + snow], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}

const BRASS = () => mat('#d4a84b', .35, .85);
const IRON = () => mat('#2b2f36', .5, .7);
const STEEL = () => mat('#7c8794', .35, .8);

// ---------- build ----------
export function buildWorld(scene) {
  const obstacles = [];  // {x0,x1,z0,z1,car}
  const train = new THREE.Group(); scene.add(train);
  const cars = [], gangways = [], doors = [], lights = [], levers = {}, sconces = [];
  const anim = []; // per-frame animators (t, dt, ctx)
  const ob = (car, lx0, lx1, lz0, lz1) => obstacles.push({ car, x0: carX(car) + lx0, x1: carX(car) + lx1, z0: lz0, z1: lz1 });

  const nmap = (n, like) => { const t = tex(n, like.repeat.x, like.repeat.y, false); t.offset = like.offset; return t; };
  const plants = []; parts('fern', ps => plants.forEach(([g, px], k) => { const bb = new THREE.Box3(); ps.forEach(p => { p.geo.computeBoundingBox(); bb.union(p.geo.boundingBox); }); const sz = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3()), q = .95 / Math.max(sz.x, sz.z); ps.forEach(p => { const o = new THREE.Mesh(p.geo, p.m), h = new THREE.Group(); o.scale.setScalar(q); o.position.set(-c.x * q, -bb.min.y * q, -c.z * q); h.position.set(px, .33, 1.5); h.rotation.y = k * 2.1; o.castShadow = o.receiveShadow = true; h.add(o); g.add(h); }); }));
  const floorTex = tex('wood', 3.2, 1.3);
  const crateTex = tex('wood', .7, .7);
  const metalTex = canvasTex(256, 256, (c, w, h) => { noise(c, w, h, '#4a5058', .25, 4000); c.strokeStyle = 'rgba(255,255,255,.12)'; for (let i = 0; i < w; i += 32) for (let j = 0; j < h; j += 32) { c.beginPath(); c.moveTo(i + 6, j + 10); c.lineTo(i + 16, j + 6); c.moveTo(i + 20, j + 26); c.lineTo(i + 28, j + 20); c.stroke(); } }, 2, 1);

  const floorM = new THREE.MeshStandardMaterial({ map: floorTex, normalMap: nmap('wood_n', floorTex), normalScale: new THREE.Vector2(.8, .8), roughness: .42, envMapIntensity: .7 });
  const trimM = BRASS();
  const glassM = new THREE.MeshStandardMaterial({ color: '#9fc3ff', transparent: true, opacity: .14, roughness: .05, metalness: .2, depthWrite: false });
  const curtainM = mat('#a8232b', .9);
  const lampM = new THREE.MeshStandardMaterial({ color: '#fff2cc', emissive: '#ffcc77', emissiveIntensity: 2.2 });
  const darkM = mat('#15171c', .8, .3);

  for (let i = 0; i < 6; i++) {
    const d = CARS[i];
    const g = new THREE.Group(); g.position.x = carX(i); train.add(g); cars.push(g);
    const wallM = new THREE.MeshStandardMaterial({ map: wallpaper(d.paper), color: '#fff', roughness: .85 });
    const lowM = mat(d.low, .6);
    const outM = mat('#5a1f1a', .55, .2);
    // floor + carpet runner
    box(g, L, .14, W, floorM, 0, -.07, 0, false);
    if (i === 2 || i === 3) box(g, L - 1.2, .02, 1.3, mat(i === 2 ? '#7a1f28' : '#3b2a6a', .95), 0, .01, .55, false);
    // far wall with three windows
    const fz = -W / 2 + WALL / 2;
    box(g, L, .95, WALL, lowM, 0, .475, fz);
    if (KIT) for (let k = 0; k < 10; k++) kit(g, 'wains', -4.5 + k, 0, -W / 2 + WALL + .022, { tint: { panel: d.low }, shadow: false });
    box(g, L, H - 2.15, WALL, wallM, 0, 2.15 + (H - 2.15) / 2, fz);
    for (const [a, b] of [[-5, -4.05], [-2.35, -.85], [.85, 2.35], [4.05, 5]]) box(g, b - a, 1.2, WALL, wallM, (a + b) / 2, 1.55, fz);
    box(g, L, .06, .1, trimM, 0, .97, fz + .08, false);
    if (!KIT) box(g, L, .06, .1, trimM, 0, 2.15, fz + .08, false);
    else { box(g, L, .05, .07, lowM, 0, 2.44, fz + .08, false); box(g, L, .09, .11, lowM, 0, H - .05, fz + .09, false); }
    for (const wx of [-3.2, 0, 3.2]) {
      box(g, 1.7, 1.2, .02, glassM, wx, 1.55, fz, false);
      if (KIT) { kit(g, 'window', wx, 1.55, -W / 2 + WALL + .012, { shadow: false }); if (i === 2 || i === 3 || (i === 5 && wx < 3)) for (const s of [-1, 1]) kit(g, 'curtain', wx + s * .80, 2.28, fz + .16, { tint: { curtain: ['#7a2a1e', '#31475e', '#8e1a24', '#27407c', '#6f4420', '#8a5a14'][i] } }); }
      else for (const s of [-1, 1]) {
        const c = rbox(g, .34, 1.45, .1, .05, curtainM, wx + s * 1.0, 1.5, fz + .14);
        c.rotation.y = s * .08;
        box(g, .38, .07, .12, mat('#e0b450', .4, .6), wx + s * 1.0, 1.25, fz + .16, false);
      }
      if (!KIT || i === 2 || i === 3 || (i === 5 && wx < 3)) cyl(g, .025, .025, 2.3, trimM, wx, 2.28, fz + .16, 8).rotation.z = Math.PI / 2;
    }
    // sconces between windows (warm lamps)
    for (const sx of [-4.5, -1.6, 1.6, 4.5]) {
      if (i === 1 && Math.abs(sx) < 3.5) continue;
      if (KIT) { kit(g, 'sconce', sx, 2.5, -W / 2 + WALL + .005); continue; }
      box(g, .14, .22, .08, trimM, sx, 2.45, fz + .06, false);
      const b = sph(g, .1, lampM, sx, 2.55, fz + .17, 12); b.castShadow = false; sconces.push(b);
    }
    // near wall (low, cut away for the camera) + brass rail
    const nz = W / 2 - WALL / 2;
    box(g, L, .85, WALL, lowM, 0, .425, nz);
    cyl(g, .045, .045, L, trimM, 0, .9, nz, 10).rotation.z = Math.PI / 2;
    if (KIT) { for (let k = 0; k < 10; k++) kit(g, 'wains', -4.5 + k, -.02, W / 2 + .03, { sy: .92, tint: { panel: '#6a1d18' } }); box(g, L, .03, .05, trimM, 0, .13, W / 2 + .07, false); }
    else box(g, L, .5, WALL + .04, outM, 0, .55, nz + .08);
    // end walls
    for (const s of [1, -1]) {
      const ex = s * (L / 2 - WALL / 2);
      const hasDoor = (s === 1 && i > 0) || (s === -1 && i < 5);
      if (hasDoor) {
        box(g, WALL, H, W / 2 - .7, wallM, ex, H / 2, -(W / 4 + .35));
        box(g, WALL, 1.4, W / 2 - .7, wallM, ex, .7, W / 4 + .35);
        box(g, WALL, H - 2.3, 1.4, wallM, ex, 2.3 + (H - 2.3) / 2, 0);
        for (const zz of [-.72, .72]) box(g, .16, 2.3, .06, trimM, ex - s * .02, 1.15, zz, false);
        box(g, .16, .06, 1.5, trimM, ex - s * .02, 2.3, 0, false);
      } else {
        box(g, WALL, 1.0, W, wallM, ex, .5, 0);
        box(g, WALL, H - 2.2, W, wallM, ex, 2.2 + (H - 2.2) / 2, 0);
        box(g, WALL, 1.2, 1.2, wallM, ex, 1.6, -1.4); box(g, WALL, 1.2, 1.2, wallM, ex, 1.6, 1.4);
        box(g, .02, 1.2, 1.6, glassM, ex, 1.6, 0, false);
        box(g, .14, .06, 1.7, trimM, ex - s * .03, 1.0, 0, false);
        box(g, .14, .06, 1.7, trimM, ex - s * .03, 2.2, 0, false);
      }
    }
    // undercarriage and wheels
    box(g, L - .4, .5, W - .4, darkM, 0, -.4, 0, false);
    for (const bx of [-(L / 2 - 1.6), L / 2 - 1.6]) {
      box(g, 2.2, .3, W - .2, IRON(), bx, -.58, 0, false);
      if (KIT) kit(g, 'bogie', bx, -.56, W / 2 - .02, { shadow: false });
      for (const wx of [-.6, .6]) for (const wz of [-(W / 2 - .2), W / 2 - .2]) {
        if (KIT && wz > 0) { const ms = kit(g, 'wheel', bx + wx, -.56, wz - .02, { dyn: 1, shadow: false }); anim.push((t, dt, ctx) => { for (const m of ms) m.rotation.z -= dt * ctx.speed * 9; }); continue; }
        const wh = cyl(g, .42, .42, .14, IRON(), bx + wx, -.56, wz, 22); wh.rotation.x = Math.PI / 2; wh.castShadow = false; wh.userData.dyn = 1;
        const hub = cyl(g, .14, .14, .16, STEEL(), bx + wx, -.56, wz, 12); hub.rotation.x = Math.PI / 2;
        anim.push((t, dt, ctx) => { wh.rotation.y -= dt * ctx.speed * 2.4; });
      }
    }
    // the carriage's own warm light
    const pl = new THREE.PointLight('#ffc98a', 7, 11, 1.4); pl.position.set(0, 2.6, -.2); g.add(pl);
    lights.push({ l: pl, base: 7 });
  }

  // ---------- the steam engine in front ----------
  const puffs = [];
  if (KIT) {
    const lo = new THREE.Group(); lo.position.set(carX(0) + L / 2, 0, 0); train.add(lo);
    kit(lo, 'loco', 0, 0, 0);
    const RW = .82, CR = .32, AX = [1.15, 3.05, 4.95], drives = [], cy = -.98 + RW;
    for (const x of AX) for (const s of [1, -1]) drives.push(...kit(lo, 'drive', x, cy, s * 1.78, { dyn: 1 }).map(m => { if (s < 0) m.rotation.y = Math.PI; m.userData.s = s; return m; }));
    for (const x of [6.95, 8.15]) for (const s of [1, -1]) for (const m of kit(lo, 'wheel', x, -.56, s * 1.7, { dyn: 1 })) anim.push((t, dt, ctx) => { m.rotation.z -= dt * ctx.speed * 38; });
    const sides = [1, -1].map(s => ({ s, rod: kit(lo, 'rodc', 0, 0, s * 1.96, { dyn: 1 }), main: kit(lo, 'rodm', 0, 0, s * 2.04, { dyn: 1 }), cross: kit(lo, 'cross', 0, -.12, s * 2.02, { dyn: 1 }) }));
    const sc = Math.PI; let ang = 0;
    anim.push((t, dt, ctx) => {
      ang -= dt * ctx.speed * 9; // slower than true speed, so the rods stay readable
      for (const m of drives) { m.rotation.order = 'YXZ'; m.rotation.z = m.userData.s > 0 ? ang : sc - (ang + Math.PI / 2); }
      for (const d of sides) {
        const a = d.s > 0 ? ang : ang + Math.PI / 2, cx = Math.cos(a) * CR, sy = Math.sin(a) * CR, LN = 3, px = AX[1] + cx, py = cy + sy, q = Math.asin((-.12 - py) / LN), hx = px + Math.cos(q) * LN;
        for (const m of d.rod) m.position.set(px, py, d.s * 1.96); for (const m of d.main) { m.position.set(px, py, d.s * 2.04); m.rotation.z = q; } for (const m of d.cross) m.position.x = hx;
      }
    });
    // headlight beam
    const beam = new THREE.SpotLight('#ffe9b8', 260, 70, .34, .6, 1.5); beam.position.set(8.9, 2.9, 0); beam.target.position.set(40, -2, 0); lo.add(beam, beam.target);
    const coneM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying float k;varying vec3 n,e;void main(){k=uv.y;vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);e=normalize(-p.xyz);gl_Position=projectionMatrix*p;}', fragmentShader: 'varying float k;varying vec3 n,e;void main(){gl_FragColor=vec4(1.,.88,.62,pow(k,2.2)*.20*pow(abs(dot(n,e)),1.6));}' });
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(.2, 4.2, 24, 40, 1, true), coneM); cone.rotation.z = Math.PI / 2 - .06; cone.position.set(8.9 + 12, 2.2, 0); lo.add(cone);
    // chimney smoke and cylinder steam
    const puffT = canvasTex(128, 128, (c, w) => { for (let k = 0; k < 26; k++) { const a = Math.random() * 7, r = Math.random() * w * .24, x = w / 2 + Math.cos(a) * r, y = w / 2 + Math.sin(a) * r, q = w * (.10 + Math.random() * .14), gr = c.createRadialGradient(x, y, 0, x, y, q); gr.addColorStop(0, 'rgba(255,255,255,.30)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, w); } });
    for (let k = 0; k < 46; k++) { const st = k > 33, m = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: st ? '#c9d4ea' : '#77809a', transparent: true, depthWrite: false, rotation: Math.random() * 6 })); lo.add(m); puffs.push({ m, st, ph: st ? (k - 34) / 12 : k / 34, r: Math.random(), q: Math.random() }); }
    anim.push((t, dt, ctx) => {
      for (const p of puffs) {
        const l = (t * (p.st ? .7 : .19) + p.ph) % 1, v = ctx.speed;
        if (p.st) { p.m.position.set(8.2 - l * 5 * v, -.25 + l * .9, (p.q > .5 ? 1 : -1) * (2.3 + l * 1.4)); p.m.scale.setScalar(.35 + l * 1.9); p.m.material.opacity = .42 * (1 - l) * Math.min(1, l * 8) * (.25 + v); }
        else { p.m.position.set(7.75 - l * l * 22 * v - l * 6 * v, 3.7 + Math.pow(l, .6) * 5.5 + p.r * l * 1.5, (p.q - .5) * l * 4 - l * 3.5); p.m.scale.setScalar(.7 + l * 6.5); p.m.material.opacity = .62 * Math.pow(1 - l, 1.5) * Math.min(1, l * 14) * (.3 + .7 * v); }
      }
    });
  }

  // gangways between carriages
  for (let k = 0; k < 5; k++) {
    const gx = jointX(k), g = new THREE.Group(); g.position.x = gx; train.add(g); gangways.push(g);
    box(g, G + .2, .1, 1.5, new THREE.MeshStandardMaterial({ map: metalTex, roughness: .5, metalness: .6 }), 0, -.05, 0, false);
    for (const s of [-1, 1]) for (let f = 0; f < 6; f++) { const hh = s > 0 ? .85 : 2.3; box(g, .16, hh, .1, mat(f % 2 ? '#1b1b1f' : '#2a2a30', .95), -G / 2 + .15 + f * .22, hh / 2, s * .78, false); }
    // coupling under the floor
    box(g, G + .6, .18, .3, IRON(), 0, -.45, 0, false);
    // door used by the "door lock" sabotage
    const door = rbox(scene, .14, 2.25, 1.42, .04, mat('#b3261e', .45, .5), 0, 1.13, 0);
    door.visible = false; doors.push(door);
    const stripe = box(door, .16, .2, 1.3, mat('#ffd23f', .5), 0, .3, 0, false); stripe.castShadow = false;
    // couple levers on both sides
    levers[k] = {};
    for (const side of ['A', 'B']) {
      const p = leverPos(k, side), lg = new THREE.Group();
      lg.position.set(p.x, 0, p.z + .45); train.add(lg);
      rbox(lg, .34, .5, .26, .05, IRON(), 0, .25, 0);
      const arm = new THREE.Group(); arm.position.y = .5; lg.add(arm);
      cyl(arm, .035, .035, .6, STEEL(), 0, .3, 0, 8);
      const knob = sph(arm, .08, mat('#ffcf3a', .4, .2, { emissive: '#000000' }), 0, .62, 0, 12);
      arm.rotation.z = side === 'A' ? .4 : -.4;
      levers[k][side] = { group: lg, arm, knob, cold: knob.material, hot: new THREE.MeshStandardMaterial({ color: '#ff3b30', emissive: '#ff2a1a' }) };
    }
  }

  // ---------- props per carriage ----------
  function props() {}
  Object.assign(props, {
    engine(g, i) {
      // control desk
      if (KIT) kit(g, 'desk', 2.2, 0, -1.55, { tint: { panel: '#3c2013' } });
      else {
      rbox(g, 2.6, .95, .7, .08, mat('#2e3440', .5, .5), 2.2, .48, -1.55);
      const top = rbox(g, 2.6, .08, .7, .03, mat('#3b4252', .4, .6), 2.2, 1.0, -1.45); top.rotation.x = .35;
      for (const [x, c] of [[1.3, '#ff5a4e'], [1.6, '#ffd23f'], [1.9, '#3fd0c0'], [2.5, '#ff5a4e'], [2.8, '#7ee08a'], [3.1, '#ffd23f']]) {
        const b = cyl(g, .05, .05, .05, mat(c, .4, 0, { emissive: c, emissiveIntensity: .7 }), x, 1.06, -1.38, 12); b.rotation.x = .35;
      }
      }
      for (const x of [1.5, 2.2, 2.9]) {
        if (KIT) { kit(g, 'gauge', x, 1.65, -1.88); dialFace(g, .176, x, 1.65, -1.832); }
        else { const gz = cyl(g, .2, .2, .06, BRASS(), x, 1.65, -1.88, 24); gz.rotation.x = Math.PI / 2;
        const face = cyl(g, .17, .17, .02, mat('#f6efe0', .6), x, 1.65, -1.84, 24); face.rotation.x = Math.PI / 2; }
        const nd = box(g, .02, .13, .01, mat('#c0392b', .5), x, 1.65, -1.82, false); nd.userData.dyn = 1;
        nd.geometry.translate(0, .06, 0);
        anim.push((t, dt, ctx) => { nd.rotation.z = Math.sin(t * (1.5 + x) + x) * .6 - ctx.speed * .02; });
      }
      ob(i, .85, 3.55, -2, -1.15);
      // firebox at the front
      if (KIT) kit(g, 'firebox', 4.45, 0, 0); else rbox(g, .9, 1.4, 1.5, .1, IRON(), 4.45, .7, 0);
      const fire = box(g, .02, .5, .7, new THREE.MeshStandardMaterial({ color: '#ff7a1a', emissive: '#ff6a00', emissiveIntensity: 3 }), KIT ? 4.6 : 3.99, .7, 0, false);
      const fl = new THREE.PointLight('#ff7a2a', 5, 5, 1.6); fl.position.set(3.6, .8, 0); g.add(fl);
      anim.push((t) => { fl.intensity = 4 + Math.sin(t * 13) * .8 + Math.sin(t * 7.3) * .6; fire.material.emissiveIntensity = 2.5 + Math.sin(t * 11) * .6; });
      if (!KIT) { box(g, .05, .1, .8, BRASS(), 3.98, 1.05, 0, false); cyl(g, .18, .18, 1.6, IRON(), 4.5, 2.2, 0, 16); }
      if (KIT) anim.push(t => { kitMat('ember').emissiveIntensity = 2.3 + Math.sin(t * 11) * .5 + Math.sin(t * 5.3) * .4; });
      ob(i, 3.95, 5, -.8, .8);
      // coal heap + shovel
      if (KIT) { kit(g, 'coal', 3.95, 0, 1.5); } else for (let k = 0; k < 26; k++) sph(g, rnd(.1, .18), mat('#1a1a1c', .85, .1), 3.9 + rnd(-.5, .5), rnd(.05, .35), 1.45 + rnd(-.35, .35), 8);
      if (KIT) { for (const m of kit(g, 'shovel', 3.05, .02, 1.72)) m.rotation.set(-.16, .5, .2); } else { const sh = cyl(g, .025, .025, 1.1, mat('#7a5230', .7), 3.2, .6, 1.6, 8); sh.rotation.z = .5; }
      ob(i, 3.3, 4.6, 1.0, 2);
      // brake wheel
      if (KIT) kit(g, 'hwheel', -1.2, 1.5, -1.86); else {
      const bw = new THREE.Mesh(new THREE.TorusGeometry(.32, .04, 10, 28), mat('#b3261e', .4, .4)); bw.position.set(-1.2, 1.5, -1.85); g.add(bw);
      for (let s = 0; s < 4; s++) { const sp = box(g, .64, .03, .03, STEEL(), -1.2, 1.5, -1.85, false); sp.rotation.z = s * Math.PI / 4; } }
      for (const y of [2.6, 2.75]) { const p = cyl(g, .05, .05, L - .4, STEEL(), 0, y, -1.85, 10); p.rotation.z = Math.PI / 2; }
      vent(g, -3, 1.2);
    },
    boiler(g, i) {
      if (KIT) kit(g, 'boiler', 0, 1.05, -1.15);
      else {
      const bm = new THREE.MeshStandardMaterial({ color: '#7d8c9e', roughness: .5, metalness: .25, envMapIntensity: .2 });
      const b = cyl(g, .78, .78, 6.2, bm, 0, 1.05, -1.15, 32); b.rotation.z = Math.PI / 2;
      for (const x of [-2.7, -1.3, 0, 1.3, 2.7]) { const r = new THREE.Mesh(new THREE.TorusGeometry(.79, .04, 8, 32), BRASS()); r.rotation.y = Math.PI / 2; r.position.set(x, 1.05, -1.15); g.add(r); }
      for (const s of [-1, 1]) { const cap = sph(g, .78, bm, s * 3.1, 1.05, -1.15, 24); cap.scale.x = .3; }
      for (const x of [-2.2, 2.2]) rbox(g, .3, .4, 1.1, .05, IRON(), x, .2, -1.25);
      for (const x of [-2, -.6, 1.4]) cyl(g, .09, .09, 1.4, STEEL(), x, 2.4, -1.4, 12);
      }
      ob(i, -3.4, 3.4, -2, -.33);
      // valve row (task)
      for (let k = 0; k < 6; k++) {
        const v = new THREE.Mesh(new THREE.TorusGeometry(.07, .018, 8, 16), mat(['#ff5a4e', '#ffd23f', '#3fd0c0', '#7ee08a', '#8e5bd6', '#f07fb0'][k], .4, .3));
        v.position.set(-.6 + k * .24, .95, -.35); g.add(v);
      }
      // pressure gauge (task)
      if (KIT) kit(g, 'console', 3.95, 0, -1.8, { tint: { paint: '#33414c', screen: '#3fd0c0' } }); else rbox(g, .5, 1.0, .25, .05, IRON(), 3.95, .5, -1.82);
      if (KIT) { kit(g, 'gauge', 3.95, 1.55, -1.88, { s: 1.5 }); dialFace(g, .264, 3.95, 1.55, -1.808); }
      const gz = cyl(g, KIT ? .01 : .3, KIT ? .01 : .3, .08, BRASS(), 3.95, 1.55, -1.86, 28); gz.rotation.x = Math.PI / 2;
      const face = cyl(g, KIT ? .01 : .26, KIT ? .01 : .26, .02, mat('#f6efe0', .6), 3.95, 1.55, -1.81, 28); face.rotation.x = Math.PI / 2;
      const nd = box(g, .025, .2, .01, mat('#c0392b', .5), 3.95, 1.55, -1.79, false); nd.userData.dyn = 1; nd.geometry.translate(0, .09, 0);
      anim.push((t, dt, ctx) => { nd.rotation.z = ctx.boil ? Math.sin(t * 20) * .2 - 2 : Math.sin(t * .8) * .3 + .4; });
      ob(i, 3.65, 4.25, -2, -1.62);
      // emergency valve wheel (fix)
      const vw = new THREE.Group(); vw.position.set(-3.95, 1.25, -1.78); g.add(vw);
      const tor = new THREE.Mesh(new THREE.TorusGeometry(.3, .05, 14, 48), mat('#c0392b', .4, .4)); vw.add(tor);
      for (let s = 0; s < 3; s++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(.6, .04, .04), STEEL()); sp.rotation.z = s * Math.PI / 3; vw.add(sp); }
      cyl(g, .07, .07, 1.2, STEEL(), -3.95, .6, -1.85, 10);
      anim.push((t, dt, ctx) => { vw.rotation.z += dt * (ctx.boil ? 4 : .1); tor.material.emissive.set(ctx.boil ? '#ff2a1a' : '#000000'); tor.material.emissiveIntensity = ctx.boil ? 1 + Math.sin(t * 10) : 0; });
      // coal sacks
      if (KIT) { kit(g, 'sack', -2.5, 0, 1.5, { ry: .4, s: 1.05 }); kit(g, 'sack', -1.88, 0, 1.55, { ry: 2, s: .98 }); } else for (const [x, z] of [[-2.5, 1.45], [-1.9, 1.5]]) { const s = sph(g, .32, mat('#8a7550', .95), x, .3, z, 14); s.scale.set(1, .9, .8); }
      ob(i, -2.85, -1.55, 1.15, 2);
      vent(g, 1.8, 1.25);
    },
    dining(g, i) {
      for (const tx of [-3.4, 3.4]) {
        if (KIT) { kit(g, 'dining', tx, 0, -1.36); ob(i, tx - 1.3, tx + 1.3, -2, -.85); continue; }
        cyl(g, .07, .1, .72, IRON(), tx, .36, -1.35, 12);
        rbox(g, 1.15, .07, .95, .03, mat('#6b3e22', .5), tx, .74, -1.35);
        box(g, 1.2, .02, 1.0, mat('#f4efe6', .9), tx, .785, -1.35, false);
        for (const s of [-1, 1]) {
          rbox(g, .5, .45, .95, .08, mat('#8c1c2a', .85), tx + s * .9, .23, -1.35);
          rbox(g, .14, .75, .95, .06, mat('#8c1c2a', .85), tx + s * 1.18, .75, -1.35);
        }
        // cups, teapot, lamp
        cyl(g, .05, .04, .08, mat('#fff', .3), tx - .25, .84, -1.2, 12);
        cyl(g, .05, .04, .08, mat('#fff', .3), tx + .25, .84, -1.5, 12);
        const tp = sph(g, .12, mat('#2e7d6b', .3, .2), tx, .9, -1.55, 16); tp.scale.y = .8;
        cyl(g, .02, .03, .14, mat('#2e7d6b', .3, .2), tx + .14, .93, -1.55, 8).rotation.z = -.9;
        cyl(g, .03, .05, .25, BRASS(), tx + .4, .92, -1.7, 10);
        const sh = cyl(g, .06, .14, .14, new THREE.MeshStandardMaterial({ color: '#ffe2a8', emissive: '#ffb347', emissiveIntensity: 1.2 }), tx + .4, 1.08, -1.7, 14); sh.castShadow = false;
        ob(i, tx - 1.3, tx + 1.3, -2, -.85);
      }
      // emergency bell
      if (KIT) kit(g, 'bellstand', 0, 0, -1.55); else { cyl(g, .05, .07, 1.25, BRASS(), 0, .62, -1.55, 12); cyl(g, .25, .25, .06, IRON(), 0, .03, -1.55, 20); }
      const bell = new THREE.Group(); bell.position.set(0, 1.78, -1.55); g.add(bell);
      if (KIT) for (const q of KIT.bell) { const m = new THREE.Mesh(q.geo, kitMat(q.m)); m.castShadow = true; m.scale.setScalar(.92); bell.add(m); }
      else { const m = new THREE.Mesh(new THREE.SphereGeometry(.22, 22, 14, 0, Math.PI * 2, 0, Math.PI * .55), mat('#e2b34a', .25, .9, { side: THREE.DoubleSide })); m.position.y = -.28; bell.add(m); }
      const bl = cyl(g, .3, .3, .02, new THREE.MeshStandardMaterial({ color: '#ff5a4e', emissive: '#ff3322', emissiveIntensity: .6 }), 0, .07, -1.0, 24); bl.castShadow = false;
      anim.push((t, dt, ctx) => { bell.rotation.z = ctx.ring > 0 ? Math.sin(t * 16) * .6 : Math.sin(t * 2.1) * .05 * ctx.speed; bl.material.emissiveIntensity = .4 + Math.sin(t * 3) * .25; });
      ob(i, -.3, .3, -1.85, -1.25);
      // plants
      for (const px of [-3.4, 3.4]) {
        if (KIT) kit(g, 'pot', px, 0, 1.5); else cyl(g, .2, .15, .4, mat('#c8683a', .8), px, .2, 1.5, 14);
        plants.push([g, px]);
        ob(i, px - .25, px + .25, 1.25, 2);
      }
    },
    sleeper(g, i) {
      for (const bx of [-2.4, 2.4]) {
        if (KIT) { kit(g, 'bunk', bx, 0, -1.44); ob(i, bx - 1.12, bx + 1.12, -2, -.92); continue; }
        const frame = mat('#5a3a22', .6);
        for (const px of [-1.05, 1.05]) for (const pz of [-1.9, -1.0]) box(g, .08, 2.2, .08, frame, bx + px, 1.1, pz);
        for (const y of [.45, 1.5]) {
          rbox(g, 2.2, .1, .95, .03, frame, bx, y - .08, -1.45);
          rbox(g, 2.05, .16, .85, .07, mat('#e9e4d8', .95), bx, y + .04, -1.45);
          rbox(g, 1.4, .07, .9, .05, mat(y < 1 ? '#c0392b' : '#2e86de', .95), bx + .3, y + .14, -1.43);
          rbox(g, .4, .14, .6, .07, mat('#ffffff', .95), bx - .75, y + .16, -1.5);
        }
        for (let r = 0; r < 4; r++) box(g, .3, .04, .04, STEEL(), bx + 1.12, .4 + r * .3, -.96, false);
        ob(i, bx - 1.12, bx + 1.12, -2, -.92);
      }
      // suitcases (task)
      for (const [x, c, w] of [[1.9, '#a0522d', .5], [2.45, '#2c3e50', .42], [2.95, '#8e44ad', .38]]) if (KIT) kit(g, 'suitcase', x, 0, -.75, { s: w / .5, ry: (x - 2.4) * .5, tint: { leather: { '#a0522d': '#8a4a22', '#2c3e50': '#27394a', '#8e44ad': '#5c2430' }[c] } }); else rbox(g, w, .32, .22, .04, mat(c, .6), x, .16, -.75);
      // lockers (task)
      for (const lz of [-1.7, -1.3]) {
        if (KIT) { kit(g, 'locker', -4.55, 0, lz, { tint: { paint: '#2b6a68' } }); continue; }
        rbox(g, .6, 1.9, .38, .03, mat('#2c8c8c', .45, .4), -4.55, .95, lz);
        box(g, .02, .9, .02, mat('#1b4f4f', .5), -4.24, 1.2, lz, false);
      }
      rbox(g, .1, .22, .16, .02, mat('#111', .4), -4.24, 1.3, -1.1);
      ob(i, -4.9, -4.15, -2, -1.05);
      // round rug
      const rug = new THREE.Mesh(new THREE.CircleGeometry(1.1, 32), mat('#d9a441', .95)); rug.rotation.x = -Math.PI / 2; rug.position.set(0, .025, .5); rug.receiveShadow = true; g.add(rug);
      vent(g, -.2, 1.25);
    },
    cargo(g, i) {
      const cm = new THREE.MeshStandardMaterial({ map: crateTex, color: '#e8c79a', normalMap: nmap('wood_n', crateTex), roughness: .8 });
      for (const [x, y, z, s] of [[.4, .45, -1.45, .9], [1.3, .45, -1.45, .9], [.85, 1.33, -1.45, .85], [1.3, .35, -.75, .7]]) {
        if (KIT) kit(g, 'crate', x, y - s / 2, z, { s: s / .9, ry: s === .85 ? .18 : s === .7 ? -.1 : 0 }); else rbox(g, s, s, s, .04, cm, x, y, z);
      }
      // padlocked crate (task)
      box(g, .14, .18, .05, BRASS(), 1.3, .38, -.38, false);
      ob(i, -.1, 1.8, -2, -.38);
      for (const bx of [-1.6, -2.35]) {
        if (KIT) { kit(g, 'barrel', bx, 0, -1.52, { ry: bx }); continue; }
        cyl(g, .32, .32, .85, mat('#6b4423', .7), bx, .43, -1.55, 20);
        for (const y of [.15, .7]) { const r = new THREE.Mesh(new THREE.TorusGeometry(.325, .02, 6, 24), IRON()); r.rotation.x = Math.PI / 2; r.position.set(bx, y, -1.55); g.add(r); }
      }
      ob(i, -2.75, -1.25, -2, -1.2);
      // electric box (task)
      if (KIT) kit(g, 'ebox', -3.95, 1.45, -1.84, { tint: { paint: '#5b6873' } }); else rbox(g, .7, .8, .2, .04, mat('#556270', .45, .6), -3.95, 1.4, -1.85);
      if (!KIT) box(g, .5, .08, .02, mat('#ffd23f', .5), -3.95, 1.65, -1.74, false);
      for (const [c, x] of [['#ff5a4e', -4.15], ['#2f7de1', -4.0], ['#ffd23f', -3.85], ['#7ee08a', -3.7]]) {
        const w = cyl(g, .015, .015, .5, mat(c, .5), x, .85, -1.82, 6); w.userData.dyn = 1;
        anim.push((t) => { w.rotation.z = Math.sin(t * 2 + x * 9) * .15; });
      }
      // sacks + hanging lamp
      if (KIT) { kit(g, 'sack', -1.75, 0, 1.45, { ry: 1 }); kit(g, 'sack', -2.45, 0, 1.42, { ry: 3, s: 1.06 }); kit(g, 'sack', -2.1, .34, 1.52, { ry: 5, s: .92 }); } else for (const [x, z] of [[-1.8, 1.45], [-2.45, 1.4], [-2.1, 1.55]]) { const s = sph(g, .34, mat('#b39b6b', .95), x, .3, z, 14); s.scale.set(1, .85, .85); }
      ob(i, -2.85, -1.4, 1.0, 2);
      vent(g, 2.4, 1.25);
    },
    guard(g, i) {
      if (KIT) { kit(g, 'desk2', -2.2, 0, -1.5); kit(g, 'radio', -2.45, .8, -1.66, { s: 1.1 }); kit(g, 'lantern', -1.62, .8, -1.72, { s: 1.15 }); }
      else {
      for (const [px, pz] of [[-2.9, -1.85], [-1.5, -1.85], [-2.9, -1.15], [-1.5, -1.15]]) box(g, .06, .74, .06, mat('#4a2e1a', .6), px, .37, pz);
      rbox(g, 1.7, .08, .9, .03, mat('#6b3e22', .5), -2.2, .76, -1.5);
      // radio
      rbox(g, .6, .38, .32, .05, mat('#3a4a3f', .5, .3), -2.3, 1.0, -1.7);
      const dial = cyl(g, .07, .07, .04, BRASS(), -2.15, 1.02, -1.53, 16); dial.rotation.x = Math.PI / 2;
      box(g, .22, .14, .02, new THREE.MeshStandardMaterial({ color: '#7ee08a', emissive: '#3fd06a', emissiveIntensity: .8 }), -2.42, 1.04, -1.53, false);
      cyl(g, .01, .01, .6, STEEL(), -2.05, 1.45, -1.78, 6).rotation.z = -.3;
      // lantern
      cyl(g, .07, .09, .22, mat('#b3261e', .4, .4), -1.7, .92, -1.4, 10);
      const lan = sph(g, .06, new THREE.MeshStandardMaterial({ color: '#ffd9a0', emissive: '#ffaa44', emissiveIntensity: 2 }), -1.7, .94, -1.4, 10); lan.castShadow = false;
      }
      ob(i, -3.05, -1.35, -2, -1.05);
      // route map on the wall
      const mapTex = canvasTex(256, 160, (c, w, h) => {
        c.fillStyle = '#efe3c2'; c.fillRect(0, 0, w, h); c.strokeStyle = '#7a5a2a'; c.lineWidth = 3; c.strokeRect(4, 4, w - 8, h - 8);
        c.fillStyle = '#9fb7a0'; for (let k = 0; k < 6; k++) { c.beginPath(); c.moveTo(20 + k * 40, 130); c.lineTo(40 + k * 40, 60 + Math.random() * 30); c.lineTo(60 + k * 40, 130); c.fill(); }
        c.strokeStyle = '#333'; c.setLineDash([8, 6]); c.beginPath(); c.moveTo(16, 110); c.bezierCurveTo(80, 70, 150, 140, 236, 80); c.stroke();
        c.setLineDash([]); c.fillStyle = '#c0392b'; c.beginPath(); c.arc(236, 80, 7, 0, 7); c.fill();
      });
      const map = box(g, 1.2, .75, .02, new THREE.MeshStandardMaterial({ map: mapTex, roughness: .9 }), 0, 1.8, -1.92, false);
      map.castShadow = false;
      // brake air gauges (task)
      if (KIT) { rbox(g, 1.0, .62, .06, .02, mat('#4a2414', .4), 2.2, 1.53, -1.9); for (const x of [1.97, 2.43]) { kit(g, 'gauge', x, 1.53, -1.88, { s: 1.02 }); dialFace(g, .179, x, 1.53, -1.83); const nd = box(g, .018, .13, .008, mat('#c0392b', .5), x, 1.53, -1.822, false); nd.geometry = nd.geometry.clone(); nd.geometry.translate(0, .055, 0); nd.userData.dyn = 1; anim.push(t => { nd.rotation.z = Math.sin(t * 1.3 + x * 4) * .35 + .5; }); } }
      else rbox(g, .9, .6, .14, .04, IRON(), 2.2, 1.5, -1.88);
      if (!KIT) for (const x of [1.98, 2.42]) { const gz = cyl(g, .16, .16, .04, mat('#f6efe0', .6), x, 1.52, -1.8, 20); gz.rotation.x = Math.PI / 2; }
      cyl(g, .05, .05, 1.2, STEEL(), 2.2, .6, -1.9, 10);
      // bench + red tail lamp
      if (KIT) kit(g, 'bench', 1.0, 0, 1.55, { ry: Math.PI, tint: { velvet: '#2f4a5f' } }); else rbox(g, 1.4, .45, .55, .06, mat('#6b3e22', .6), 1.0, .23, 1.55);
      ob(i, .25, 1.75, 1.25, 2);
      const tail = sph(g, .12, new THREE.MeshStandardMaterial({ color: '#ff3b30', emissive: '#ff2a1a', emissiveIntensity: 2 }), -4.85, 2.6, 0, 12); tail.castShadow = false;
    },
  });
  for (let i = 0; i < 6; i++) props[CARS[i].key](cars[i], i);
  // consoles for the newer missions
  const screenM = (c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .9 });
  function consoleAt(car, lx, lz, kind) {
    const g = cars[car];
    if (kind === 'none') return;
    if (kind === 'far') { if (KIT) kit(g, 'console', lx, 0, -1.8, { tint: { paint: '#33414c', screen: '#3fd0c0' } }); else { rbox(g, .6, .9, .3, .05, mat('#3a4250', .45, .5), lx, .45, -1.82); box(g, .42, .26, .02, screenM('#3fd0c0'), lx, .78, -1.66, false); } ob(car, lx - .32, lx + .32, -2, -1.62); }
    if (kind === 'near') { if (KIT) kit(g, 'console', lx, 0, 1.8, { ry: Math.PI, tint: { paint: '#33414c', screen: '#ffc24a' } }); else { rbox(g, .6, .8, .3, .05, mat('#3a4250', .45, .5), lx, .4, 1.8); box(g, .42, .22, .02, screenM('#ffc24a'), lx, .72, 1.64, false); } ob(car, lx - .32, lx + .32, 1.62, 2); }
    if (kind === 'clock') { const c = cyl(g, .3, .3, .06, BRASS(), lx, 1.8, -1.88, 28); c.rotation.x = Math.PI / 2; const f = cyl(g, .26, .26, .02, mat('#f6efe0', .6), lx, 1.8, -1.84, 28); f.rotation.x = Math.PI / 2; const h = box(g, .02, .18, .01, mat('#222', .5), lx, 1.8, -1.82, false); h.geometry.translate(0, .08, 0); h.userData.dyn = 1; anim.push(t => { h.rotation.z = -t * .5; }); }
    if (kind === 'cans') { if (KIT) [[3.3, '#a8261c', .1], [3.6, '#a8261c', -.06], [3.92, '#2f5136', .2]].forEach(([x, c, r]) => kit(g, 'can', x, 0, 1.7, { ry: Math.PI / 2 * 0 + r, tint: { paint: c } })); else for (const [x, c] of [[3.3, '#c0392b'], [3.6, '#c0392b'], [3.9, '#d35400']]) rbox(g, .26, .42, .18, .04, mat(c, .5, .3), x, .21, 1.7); ob(car, 3.1, 4.1, 1.55, 2); }
    if (kind === 'aid') { if (KIT) kit(g, 'aid', lx, 0, 1.75, { ry: Math.PI }); else { rbox(g, .5, .35, .3, .05, mat('#f4f1ea', .5), lx, .18, 1.75); box(g, .2, .06, .02, mat('#e74c3c', .5), lx, .25, 1.59, false); box(g, .06, .2, .02, mat('#e74c3c', .5), lx, .25, 1.59, false); } ob(car, lx - .3, lx + .3, 1.55, 2); }
    if (kind === 'tools') { if (KIT) kit(g, 'tools', lx, 0, -1.75); else { rbox(g, .6, .3, .3, .04, mat('#b3261e', .45, .3), lx, .9, -1.8); box(g, .7, .06, .4, mat('#6b3e22', .6), lx, .72, -1.8); box(g, .06, .72, .06, mat('#4a2e1a', .6), lx - .3, .36, -1.75); box(g, .06, .72, .06, mat('#4a2e1a', .6), lx + .3, .36, -1.75); } ob(car, lx - .38, lx + .38, -2, -1.58); }
    if (kind === 'tank') { if (KIT) kit(g, 'tank', lx, 0, -1.62, { tint: { paint: '#4a6172' } }); else { const t = cyl(g, .35, .35, 1.2, mat('#556270', .4, .6), lx, .7, -1.65, 22); box(g, .3, .1, .02, mat('#ffd23f', .5), lx, 1.1, -1.29, false); } ob(car, lx - .4, lx + .4, -2, -1.28); }
  }
  for (const st of STATIONS) { consoleAt(st.car, st.lx, st.lz, st.prop); if (st.to) consoleAt(st.to.car, st.to.lx, st.to.lz, st.to.prop); }
  const teamM = new THREE.MeshStandardMaterial({ color: '#2f7de1', emissive: '#2f7de1', emissiveIntensity: .8 });
  for (const t of TEAM) for (const sp of [t.a, t.b]) {
    const g = cars[sp.car], far = sp.lz < 0;
    if (KIT) kit(g, 'post', sp.lx, 0, far ? -1.8 : 1.8, { ry: far ? 0 : Math.PI, tint: { paint: '#22365c' } }); else rbox(g, .5, 1.0, .28, .05, mat('#1f2a44', .45, .5), sp.lx, .5, far ? -1.83 : 1.83);
    const btn = cyl(g, .1, .1, .06, teamM, sp.lx, 1.02, far ? (KIT ? -1.8 : -1.75) : (KIT ? 1.8 : 1.75), 28); btn.castShadow = false;
    ob(sp.car, sp.lx - .3, sp.lx + .3, far ? -2 : 1.65, far ? -1.65 : 2);
  }
  function vent(g, x, z) {
    if (KIT) { kit(g, 'grate', x, .005, z, { shadow: false }); return; }
    const v = rbox(g, .8, .04, .6, .02, mat('#3a3f48', .4, .7), x, .03, z); v.castShadow = false;
    for (let k = 0; k < 4; k++) box(g, .7, .02, .04, mat('#111', .5), x, .055, z - .2 + k * .13, false);
  }

  // Join the still meshes of a carriage into one mesh per material: far fewer draw calls.
  function mergeStatic(g) {
    const groups = new Map();
    for (const o of g.children.slice()) {
      if (!o.isMesh || o.userData.dyn || !o.geometry.attributes.uv) continue;
      const key = o.material.uuid + (o.castShadow ? 's' : 'n');
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(o);
    }
    for (const list of groups.values()) {
      if (list.length < 2) continue;
      const allIdx = list.every(o => o.geometry.index);
      const geos = list.map(o => { o.updateMatrix(); const gg = (o.geometry.index && !allIdx ? o.geometry.toNonIndexed() : o.geometry.clone()); gg.applyMatrix4(o.matrix); for (const k of Object.keys(gg.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) gg.deleteAttribute(k); return gg; });
      const merged = mergeGeometries(geos, false);
      if (!merged) continue;
      const m = new THREE.Mesh(merged, list[0].material); m.castShadow = list[0].castShadow; m.receiveShadow = true;
      for (const o of list) g.remove(o);
      g.add(m);
    }
  }

  // ---------- scenery ----------
  const scenery = new THREE.Group(); scene.add(scenery);
  const skyM = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color('#040816') }, mid: { value: new THREE.Color('#0f1f4a') }, hor: { value: new THREE.Color('#2b4277') } },
    vertexShader: 'varying vec3 vp; void main(){ vp=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top,mid,hor; varying vec3 vp; void main(){ float h=vp.y; vec3 c=h>0.15?mix(mid,top,smoothstep(.15,.8,h)):mix(hor,mid,smoothstep(-.05,.15,h)); gl_FragColor=vec4(c,1.); }',
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 16), skyM); scene.add(sky);
  const starG = new THREE.BufferGeometry(), sp = [];
  for (let k = 0; k < 900; k++) { const th = Math.random() * Math.PI * 2, ph = Math.random() * 1.2 + .1; sp.push(Math.cos(th) * Math.cos(ph) * 400, Math.sin(ph) * 400, Math.sin(th) * Math.cos(ph) * 400); }
  starG.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const stars = new THREE.Points(starG, new THREE.PointsMaterial({ color: '#ffffff', size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: .85 }));
  scene.add(stars);
  const moonTex = canvasTex(256, 256, (c, w) => {
    const gr = c.createRadialGradient(w / 2, w / 2, 20, w / 2, w / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,250,230,1)'); gr.addColorStop(.32, 'rgba(255,245,215,1)'); gr.addColorStop(.36, 'rgba(200,215,255,.35)'); gr.addColorStop(1, 'rgba(120,150,255,0)');
    c.fillStyle = gr; c.fillRect(0, 0, w, w);
    c.fillStyle = 'rgba(200,190,160,.35)'; for (const [x, y, r] of [[110, 100, 14], [150, 140, 10], [120, 150, 7]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
  });
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, fog: false, depthWrite: false })); moon.scale.set(70, 70, 1); moon.position.set(-60, 110, -330); scene.add(moon);

  const grassTex = tex('grass', 60, 30);
  const SPAN = 180, X0 = -120;
  // Hills repeat every SPAN metres, so the land can roll past for ever. Flat beside the rails.
  const hill = (x, z) => { const a = x / SPAN * Math.PI * 2, d = Math.abs(z), up = Math.max(0, Math.min(1, (d - 7) / 34)), h = 3.2 + 2.6 * Math.sin(a * 2 + z * .045) + 2.0 * Math.sin(a * 5 - z * .08 + 1) + 1.1 * Math.sin(a * 9 + z * .17) + .5 * Math.sin(a * 17 - z * .33); return up * up * (3 - 2 * up) * (z < 0 ? Math.max(0, h) * (1 + d * .018) : -Math.max(0, h) * .5) + .10 * Math.sin(a * 31 + z * 1.3) * Math.min(1, Math.max(0, (d - 3) / 3)); };
  const landG = new THREE.PlaneGeometry(SPAN, 240, 150, 110); { const P = landG.attributes.position, c = new Float32Array(P.count * 3), U = landG.attributes.uv; for (let k = 0; k < P.count; k++) { const x = P.getX(k), z = -P.getY(k); P.setXYZ(k, x, hill(x, z), z); U.setXY(k, x / 5, z / 5); const q = .5 + .5 * Math.sin(x / SPAN * Math.PI * 14 + z * .11) * Math.sin(z * .07 + 2); c.set([.62 + q * .5, .78 + q * .3, .62 + q * .18], k * 3); } landG.setAttribute('color', new THREE.BufferAttribute(c, 3)); landG.computeVertexNormals(); }
  grassTex.repeat.set(1, 1); const landN = nmap('grass_n', grassTex); landN.repeat.set(1, 1);
  const landM = new THREE.MeshStandardMaterial({ map: grassTex, normalMap: landN, normalScale: new THREE.Vector2(1.2, 1.2), vertexColors: true, color: '#a9b8a4', roughness: 1, envMapIntensity: .35 });
  const lands = [-1, 0, 1].map(k => { const m = new THREE.Mesh(landG, landM); m.position.set(k * SPAN, -1.15, 0); m.receiveShadow = true; scenery.add(m); return m; });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: grassTex, normalMap: nmap('grass_n', grassTex), color: '#8fa79a', roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -1.15; ground.receiveShadow = true; scenery.add(ground);
  const gravTex = tex('gravel', 200, 1.6);
  const bed = new THREE.Mesh(new THREE.BoxGeometry(600, .2, 4.6), new THREE.MeshStandardMaterial({ map: gravTex, normalMap: nmap('gravel_n', gravTex), normalScale: new THREE.Vector2(1.3, 1.3), roughness: .95 }));
  bed.position.y = -1.08; bed.receiveShadow = true; scenery.add(bed);
  for (const z of [-(W / 2 - .2), W / 2 - .2]) { const r = new THREE.Mesh(new THREE.BoxGeometry(600, .08, .08), STEEL()); r.position.set(0, -.96, z); scenery.add(r); }
  const sleepers = new THREE.InstancedMesh(new THREE.BoxGeometry(.25, .08, W + .4), mat('#3b2a1e', .9), Math.ceil(SPAN / .8));
  const slx = []; for (let k = 0; k < sleepers.count; k++) slx.push(X0 + k * .8);
  scenery.add(sleepers);
  // trees, rocks, poles, mountains
  const treeN = 170, trunkM = new THREE.InstancedMesh(new THREE.CylinderGeometry(.12, .18, 1.2, 6), mat('#3a2616', .9), treeN);
  const leafM = new THREE.InstancedMesh(new THREE.BufferGeometry(), mat('#1f4d33', .85), treeN);
  /* too far from the lamp to need shadows */ trunkM.frustumCulled = leafM.frustumCulled = false;
  trunkM.geometry = new THREE.BufferGeometry();
  parts('pine', ps => ps.forEach(p => { const t = /bark/.test(p.name) ? trunkM : leafM; t.geometry = p.geo; t.material = p.m; }));
  const trees = [];
  for (let k = 0; k < treeN; k++) {
    const far = Math.random() < .75;
    const tx = X0 + Math.random() * SPAN, tz = far ? -rnd(6, 74) : rnd(9, 40);
    trees.push({ x: tx, z: tz, y: hill(tx, tz), s: rnd(.8, 1.8), tint: rnd(.75, 1.15) });
  }
  scenery.add(trunkM, leafM);
  const rockN = 64, rocks = [], rockI = new THREE.InstancedMesh(new THREE.BufferGeometry(), mat('#666', 1), rockN); rockI.receiveShadow = true; rockI.frustumCulled = false; scenery.add(rockI);
  for (let k = 0; k < rockN; k++) { const x = X0 + Math.random() * SPAN, z = (Math.random() < .7 ? -1 : 1) * rnd(4.5, 46); rocks.push({ x, z, y: hill(x, z), s: rnd(.35, 1.5) * (Math.abs(z) < 9 ? .55 : 1), r: rnd(0, 6) }); }
  parts('rocks', ps => { const q = ps[0]; q.geo.computeBoundingBox(); const b = q.geo.boundingBox, d = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), f = 3.2 / Math.max(d.x, d.z); q.geo.translate(-c.x, -b.min.y, -c.z); q.geo.scale(f, f, f); rockI.geometry = q.geo; rockI.material = q.m; });
  const poleN = 8, poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(.08, .1, 6, 8), mat('#4a3424', .85), poleN);
  const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(.08, .1, 1.4), mat('#4a3424', .85), poleN);
  const polex = []; for (let k = 0; k < poleN; k++) polex.push(X0 + k * (SPAN / poleN));
  scenery.add(poles, bars);
  let landX = 0;
  const mtn = new THREE.Group(); scenery.add(mtn);
  const mtns = [], mtnM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: .2 });
  for (let k = 0; k < 16; k++) {
    const m = new THREE.Group(), h = rnd(40, 90), r = rnd(35, 60);
    const body = new THREE.Mesh(mountain(r, h, k * 17.3), mtnM); body.position.y = h / 2 - 2; m.add(body);
    m.position.set(-260 + k * 34 + rnd(-8, 8), -1, -rnd(150, 230)); m.rotation.y = rnd(0, 3);
    mtn.add(m); mtns.push(m);
  }
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  function placeScenery() {
    slx.forEach((x, k) => { dummy.position.set(x, -.99, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); sleepers.setMatrixAt(k, dummy.matrix); });
    sleepers.instanceMatrix.needsUpdate = true;
    trees.forEach((t, k) => {
      dummy.position.set(t.x, -1.3 + t.y, t.z); dummy.scale.setScalar(t.s * .82); dummy.rotation.set(0, k * 2.4, 0); dummy.updateMatrix(); trunkM.setMatrixAt(k, dummy.matrix);
      leafM.setMatrixAt(k, dummy.matrix); leafM.setColorAt(k, col.setRGB(.8 * t.tint, .95 * t.tint, .9 * t.tint));
    });
    trunkM.instanceMatrix.needsUpdate = leafM.instanceMatrix.needsUpdate = true; if (leafM.instanceColor) leafM.instanceColor.needsUpdate = true;
    rocks.forEach((r, k) => { dummy.position.set(r.x, -1.25 + r.y, r.z); dummy.scale.setScalar(r.s); dummy.rotation.set(0, r.r, 0); dummy.updateMatrix(); rockI.setMatrixAt(k, dummy.matrix); }); rockI.instanceMatrix.needsUpdate = true;
    polex.forEach((x, k) => {
      dummy.position.set(x, 1.85, -4.2); dummy.scale.set(1, 1, 1); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); poles.setMatrixAt(k, dummy.matrix);
      dummy.position.set(x, 4.5, -4.2); dummy.updateMatrix(); bars.setMatrixAt(k, dummy.matrix);
    });
    poles.instanceMatrix.needsUpdate = bars.instanceMatrix.needsUpdate = true;
  }
  placeScenery();
  const wrap = x => x < X0 ? x + SPAN : x;

  // ---------- lights ----------
  const hemi = new THREE.HemisphereLight('#7f96d8', '#3a2a1e', .75); scene.add(hemi);
  const key = new THREE.DirectionalLight('#ffd9a8', 1.4); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30 });
  key.shadow.bias = -.0006; key.shadow.normalBias = .03; scene.add(key, key.target);
  const moonL = new THREE.DirectionalLight('#8fb0ff', .55); moonL.position.set(-30, 40, -60); scene.add(moonL);
  const torch = new THREE.PointLight('#ffe7b8', 0, 7, 1.2); scene.add(torch);
  scene.fog = new THREE.FogExp2('#0e1a38', .011);

  // ---------- per-frame ----------
  let detachT = -1, detachFrom = 6;
  const ctx = { speed: 1, boil: false, ring: 0, dark: 0 };
  function update(t, dt, s) {
    Object.assign(ctx, s);
    const v = s.speed * 16 * dt;
    if (v) {
      for (const m of lands) { m.position.x -= v; if (m.position.x < -SPAN * 1.5) m.position.x += SPAN * 3; } landX = (landX + v) % SPAN;
      gravTex.offset.x += v / 5;
      for (let k = 0; k < slx.length; k++) slx[k] = wrap(slx[k] - v);
      for (const tr of trees) tr.x = wrap(tr.x - v);
      for (const r of rocks) r.x = wrap(r.x - v);
      for (let k = 0; k < poleN; k++) polex[k] = wrap(polex[k] - v);
      for (const m of mtns) { m.position.x -= v * .04; if (m.position.x < -280) m.position.x += 16 * 34; }
      placeScenery();
    }
    train.position.y = Math.sin(t * 9 * Math.max(.2, s.speed)) * .012 * s.speed;
    train.rotation.x = Math.sin(t * 1.7) * .006 * s.speed;
    cars.forEach((c, i) => { c.rotation.x = Math.sin(t * 2.3 - i * .9) * .0035 * s.speed; c.position.y = Math.max(0, Math.sin(t * 4.2 - i * 1.3)) ** 8 * .008 * s.speed; });
    WIND.value = t; for (const a of anim) a(t, dt, ctx);
    // darkness
    const lf = 1 - .9 * s.dark;
    for (const o of lights) o.l.intensity = o.base * lf;
    key.intensity = 1.4 * lf; hemi.intensity = .75 * (1 - .75 * s.dark);
    lampM.emissiveIntensity = 2.2 * lf;
    scene.fog.density = .011 + .05 * s.dark;
    // follow camera focus with the key light so shadows stay sharp near the player
    key.position.set(s.fx + 2, 9, s.fz + 3); key.target.position.set(s.fx, 0, s.fz);
    torch.position.set(s.fx, 1.8, s.fz + .3);
    torch.intensity = s.dark * s.torch; torch.distance = s.torchR;
    // detached carriages drift away
    if (detachT >= 0) {
      detachT += dt;
      const off = -(detachT ** 2) * 3;
      for (let i = detachFrom; i < 6; i++) cars[i].position.x = carX(i) + off;
      for (let k = detachFrom - 1; k < 5; k++) {
        gangways[k].position.x = jointX(k) + off;
        for (const sd of ['A', 'B']) if (!(k === detachFrom - 1 && sd === 'A')) levers[k][sd].group.position.x = leverPos(k, sd).x + off;
      }
      if (detachT > 8) { hideRear(); detachT = -2; }
    }
  }
  function hideRear() {
    for (let i = detachFrom; i < 6; i++) cars[i].visible = false;
    for (let k = detachFrom - 1; k < 5; k++) { gangways[k].visible = false; for (const sd of ['A', 'B']) if (!(k === detachFrom - 1 && sd === 'A')) levers[k][sd].group.visible = false; }
  }
  function setAttached(dc, animate) {
    if (dc >= 6) { // reset everything
      detachT = -1; detachFrom = 6;
      cars.forEach((c, i) => { c.visible = true; c.position.x = carX(i); });
      gangways.forEach((g, k) => { g.visible = true; g.position.x = jointX(k); });
      for (let k = 0; k < 5; k++) for (const sd of ['A', 'B']) { levers[k][sd].group.visible = true; levers[k][sd].group.position.x = leverPos(k, sd).x; }
      return;
    }
    if (dc === detachFrom) return;
    detachFrom = dc;
    if (animate) detachT = 0;
    else hideRear();
  }
  function setDoor(k, locked) {
    doors.forEach((d, i) => {
      const on = i === k && locked;
      d.visible = on; if (on) d.position.set(jointX(i) + G / 2 - .1, 1.13, 0);
    });
  }
  function setLeverAlarm(j, t, holding) {
    for (let k = 0; k < 5; k++) for (const sd of ['A', 'B']) {
      const lv = levers[k][sd], on = k === j;
      lv.knob.material = on ? lv.hot : lv.cold;
      if (on) lv.knob.material.emissiveIntensity = 1 + Math.sin(t * 10);
      const pulled = on && holding && holding[sd];
      lv.arm.rotation.z = THREE.MathUtils.lerp(lv.arm.rotation.z, pulled ? 0 : (sd === 'A' ? .4 : -.4) * (on ? 1 : 1), .2);
    }
  }

  // ---------- fire sabotage ----------
  const fireG = new THREE.Group(); scene.add(fireG); fireG.visible = false;
  const flameTex = canvasTex(64, 64, (c, w) => { const gr = c.createRadialGradient(w / 2, w * .6, 2, w / 2, w * .6, w / 2); gr.addColorStop(0, 'rgba(255,255,200,1)'); gr.addColorStop(.35, 'rgba(255,170,40,.95)'); gr.addColorStop(.7, 'rgba(230,60,10,.6)'); gr.addColorStop(1, 'rgba(120,20,0,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, w); });
  const smokeTex = canvasTex(64, 64, (c, w) => { const gr = c.createRadialGradient(w / 2, w / 2, 2, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(60,60,60,.7)'); gr.addColorStop(1, 'rgba(30,30,30,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, w); });
  const flames = [];
  for (let sp = 0; sp < 2; sp++) for (let k = 0; k < 14; k++) {
    const smoke = k > 9;
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: smoke ? smokeTex : flameTex, transparent: true, depthWrite: false, blending: smoke ? THREE.NormalBlending : THREE.AdditiveBlending, fog: false }));
    fireG.add(m); flames.push({ m, sp, smoke, ph: Math.random() * 5, ox: (Math.random() - .5) * 1.4, oz: (Math.random() - .5) * .9 });
  }
  const fireL = [new THREE.PointLight('#ff6a1a', 0, 7, 1.4), new THREE.PointLight('#ff6a1a', 0, 7, 1.4)]; fireL.forEach(l => fireG.add(l));
  const extM = mat('#d42a1e', .4, .3);
  const exts = FIRE_SPOTS.map(() => { const g = new THREE.Group(); cyl(g, .11, .11, .5, extM, 0, .25, 0, 14); cyl(g, .03, .03, .12, IRON(), 0, .56, 0, 8); fireG.add(g); return g; });
  let fireState = null;
  function setFire(car, done) { fireState = car == null ? null : { car, done }; fireG.visible = !!fireState; }
  anim.push((t, dt) => {
    if (!fireState) return;
    const cx = carX(fireState.car);
    FIRE_SPOTS.forEach((sp, i) => { exts[i].position.set(cx + sp.lx + .5, 0, sp.lz - .55); fireL[i].position.set(cx + sp.lx, 1.2, sp.lz); fireL[i].intensity = fireState.done[i] ? 0 : 6 + Math.sin(t * 17 + i) * 2; });
    for (const f of flames) {
      const sp = FIRE_SPOTS[f.sp], out = fireState.done[f.sp];
      f.m.visible = !out || f.smoke;
      const life = (t * (f.smoke ? .5 : 1.4) + f.ph) % 1;
      f.m.position.set(cx + sp.lx + f.ox * (1 - life * .5), (f.smoke ? .8 + life * 2 : .1 + life * 1.1), sp.lz + f.oz);
      const sc = f.smoke ? .8 + life * 1.4 : (1 - life) * .9 + .2; f.m.scale.set(sc, sc * (f.smoke ? 1 : 1.5), 1);
      f.m.material.opacity = f.smoke ? (out ? .25 : .5) * (1 - life) : 1 - life * .6;
    }
  });

  // ---------- walkable area ----------
  function walkBoxes(dc, lockedDoor) {
    const bx = [];
    for (let i = 0; i < dc; i++) { const cx = carX(i); bx.push({ x0: cx - L / 2 + WALL + R, x1: cx + L / 2 - WALL - R, z0: -W / 2 + WALL + R, z1: W / 2 - WALL - R }); }
    for (let k = 0; k < dc - 1; k++) if (k !== lockedDoor) { const gx = jointX(k); bx.push({ x0: gx - G / 2 - .6, x1: gx + G / 2 + .6, z0: -.72 + R, z1: .72 - R }); }
    return bx;
  }
  function inBoxes(x, z, boxes) { for (const b of boxes) if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1) return true; return false; }
  function blocked(x, z, dc) {
    for (const o of obstacles) if (o.car < dc && x > o.x0 - R && x < o.x1 + R && z > o.z0 - R && z < o.z1 + R) return true;
    return false;
  }

  cars.forEach(mergeStatic);
  const kitSet = new Set(kitMats.values()); scene.traverse(o => { if (o.material && 'envMapIntensity' in o.material && !kitSet.has(o.material)) o.material.envMapIntensity = .35; });
  const cull = cx => cars.forEach((c, i) => { if (detachFrom > i || detachT >= 0) c.visible = Math.abs(c.position.x - cx) < (i === 0 ? 40 : 26); });
  return { cull, train, cars, update, setAttached, setDoor, setLeverAlarm, setFire, walkBoxes, inBoxes, blocked, obstacles, ctx };
}
