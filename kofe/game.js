/* QƏHVƏ KÜÇƏSİ — qrafika, birinci şəxs idarəetmə, səs, interfeys, onlayn otaq.
   Modellər, teksturlar, panorama və hissəcik şəkilləri Blender-də hazırlanıb (assets/), məntiq sim.js-dədir. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Timer } from 'three/addons/misc/Timer.js';
import * as D from './data.js';
import * as Sim from './sim.js';
import * as H from './humans.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const PI = Math.PI;
const TOUCH = matchMedia('(pointer:coarse)').matches || ('ontouchstart' in window && innerWidth < 1000);
document.body.classList.toggle('touch', TOUCH);
const V = '?v=3';
const money = v => (v < 0 ? '-' : '') + Math.floor(Math.abs(v)).toLocaleString('az').replace(/\u00a0/g, ' ');
const money2 = v => (Math.round(v * 10) / 10).toFixed(1).replace('.', ',');
const hhmm = t => { const h = D.clockH(t), m = Math.floor((h % 1) * 60); return String(Math.floor(h)).padStart(2, '0') + ':' + String(m - m % 5).padStart(2, '0'); };
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const IT = D.ITEMS;
const itName = k => k === 'd' ? 'Boş fincan' : k === 'x' ? 'Yanıq' : IT[k].n;
const itCol = k => k === 'd' ? '#8a7a6a' : k === 'x' ? '#1a1410' : IT[k].col;

/* ---------- ayarlar və yaddaş ---------- */
const SKEY = 'kofe-set', KEY = 'kofe-1';
const SV = Object.assign({ snd: true, q: 'hi', sens: 1 }, (() => { try { return JSON.parse(localStorage.getItem(SKEY)) || {}; } catch (e) { return {}; } })());
const saveSV = () => { try { localStorage.setItem(SKEY, JSON.stringify(SV)); } catch (e) { /* bağlı */ } };
const HI = SV.q === 'hi';
const PR_MAX = Math.min(devicePixelRatio || 1, HI ? 2 : 1.5);
let pr = Math.min(PR_MAX, 1.5);
let played = 0;
function readSave() { try { const o = JSON.parse(localStorage.getItem(KEY)); if (!o || !o.d) return null; played = +o.n || 0; return JSON.parse(o.d); } catch (e) { return null; } }

/* ---------- render ---------- */
const canvas = $('cv');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('ldT').textContent = 'Bu cihazda 3D qrafika (WebGL) işləmir.'; throw e; }
renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 400);
scene.add(camera);
const vmScene = new THREE.Scene(), vmCam = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.02, 10);
vmScene.add(vmCam);
function fitFov() {
  const a = innerWidth / innerHeight, hf = 66 * PI / 180;
  const v = a >= 1 ? 70 : clamp(2 * Math.atan(Math.tan(hf / 2) / a) * 180 / PI, 70, 90);
  for (const c of [camera, vmCam]) { c.aspect = a; c.fov = c === vmCam ? Math.min(v, 75) : v; c.updateProjectionMatrix(); }
}
fitFov();
const FOG = new THREE.Color(0xdde7ee);            // yüngül, sərin səhər havası (əvvəl qalın sarı duman idi)
scene.fog = new THREE.FogExp2(FOG.clone(), 0.0065);
const hemi = new THREE.HemisphereLight(0xeef4ff, 0x9a8c78, 0.95); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff6ea, 2.9);
const SUN0 = new THREE.Vector3(Math.cos(200 * PI / 180 + PI / 2) * Math.cos(32 * PI / 180), Math.sin(32 * PI / 180), -Math.sin(200 * PI / 180 + PI / 2) * Math.cos(32 * PI / 180)).normalize();   // Blender səhnəsindəki günorta günəşi
sun.castShadow = true; sun.shadow.mapSize.set(HI ? 2048 : 1024, HI ? 2048 : 1024);
Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 120 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3;
scene.add(sun, sun.target);
// qəhvəxananın içində isti işıq (kölgəsiz, telefonda yüngül)
const inLights = [[-3, 2.6, -7.2], [3, 2.6, -7.2], [-1, 2.6, -12.2]].map(p => { const l = new THREE.PointLight(0xffe6c8, HI ? 5 : 4.5, 11, 1.6); l.position.set(...p); scene.add(l); return l; });
const vmHemi = new THREE.HemisphereLight(0xf4f6ff, 0x8a7a66, 1.2), vmSun = new THREE.DirectionalLight(0xfff6ea, 1.7); vmSun.position.set(0.4, 1, 0.6);
vmScene.add(vmHemi, vmSun);
window.GL = { renderer, scene, camera };
let composer = null, bloom = null;
function makeComposer() {
  const rt = new THREE.WebGLRenderTarget(innerWidth * pr, innerHeight * pr, { samples: HI ? 4 : 0, type: THREE.HalfFloatType });
  composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const vp = new RenderPass(vmScene, vmCam); vp.clear = false; vp.clearDepth = true; composer.addPass(vp);
  bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), HI ? 0.55 : 0.4, 0.5, 0.9); composer.addPass(bloom);
  composer.addPass(new OutputPass());
}
makeComposer();
addEventListener('resize', () => { fitFov(); renderer.setSize(innerWidth, innerHeight); composer.setPixelRatio(pr); composer.setSize(innerWidth, innerHeight); });

/* ---------- yükləmə ---------- */
const prog = {};
const NLOAD = 7 + H.LOOKS.length + 2;
const bar = () => { const v = Object.values(prog); $('ldB').style.width = Math.round(v.reduce((a, b) => a + b, 0) / NLOAD * 100) + '%'; };
const gl = new GLTFLoader(), tl = new THREE.TextureLoader();
const loadGLB = (u, k) => new Promise((res, rej) => gl.load(u + V, g => { prog[k] = 1; bar(); res(g); }, x => { if (x.total) { prog[k] = x.loaded / x.total; bar(); } }, rej));
const loadTex = (u, k, srgb = true) => new Promise((res, rej) => tl.load(u + V, t => { if (srgb) t.colorSpace = THREE.SRGBColorSpace; prog[k] = 1; bar(); res(t); }, undefined, rej));
let propsG, T = {};
const HUM = { tpl: [], pelv: [], clips: {} };
async function load() {
  const A = 'assets/';
  const r = await Promise.all([loadGLB(A + 'props.glb', 'p'), loadTex(A + 'env.jpg', 'e'), loadTex(A + 'sky.jpg', 'k'), loadTex(A + 'steam.png', 's'), loadTex(A + 'smoke.png', 'm'), loadTex(A + 'tip.png', 't')]);
  [propsG, T.env, T.sky, T.steam, T.smoke, T.tip] = r;
  // real-looking people (Microsoft Rocketbox, MIT)
  const hu = await Promise.all([loadGLB(A + 'humans/anims_m.glb', 'am'), loadGLB(A + 'humans/anims_f.glb', 'af'), ...H.LOOKS.map(([id]) => loadGLB(A + 'humans/' + id + '.glb', 'h' + id))]);
  HUM.clips.m = H.prepClips(hu[0]); HUM.clips.f = H.prepClips(hu[1]);
  H.LOOKS.forEach(([id, sex], i) => {
    const t = H.makeTemplate(hu[i + 2], sex, HUM.clips[sex]); t.updateMatrixWorld(true);
    const pb = H.boneMap(t).pelvis; HUM.tpl.push(t); HUM.pelv.push(pb ? pb.getWorldPosition(new THREE.Vector3()).y : 0.95);
  });
  prog.f = 1; bar();
}

/* ---------- prototiplər ---------- */
const P = {}, Wd = {};
function setupProtos() {
  for (const o of [...propsG.scene.children]) { if (o.name.startsWith('W_')) Wd[o.name] = o; else { o.position.set(0, 0, 0); P[o.name] = o; } }
  propsG.scene.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true;
    const m = o.material; if (!m) return;
    if (m.name === 'M_Glass') { m.transparent = true; m.opacity = 0.28; m.depthWrite = false; m.roughness = 0.05; m.envMapIntensity = 1.4; }
    if (/M_Chrome|M_Steel|M_Marble|M_Tiles|M_MachineRed|M_Ceramic/.test(m.name)) m.envMapIntensity = 1.2;
    if (m.name === 'M_Puddle') { m.roughness = 0.04; m.transparent = true; m.opacity = 0.85; }
    // daha açıq, rəngli küçə: kiçik daşlar, açıq daş fasadlar
    const rep = (k) => { for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t && !t.userData.rep) { t.repeat.multiplyScalar(k); t.userData.rep = 1; } };
    if (m.name === 'M_Cobble') { rep(2.2); m.color.setScalar(1.45); }
    if (m.name === 'M_Lime' || m.name === 'M_Slab') { rep(1.8); m.color.multiplyScalar(1.18); }
    if (m.name === 'M_Brick') m.color.multiplyScalar(1.12);
  });
}
const part = (root, n) => root.getObjectByName(n);
function clone(name, tints) {
  const o = P[name].clone(true);
  if (tints) o.traverse(m => { if (m.isMesh && m.material && tints[m.material.name]) { m.material = m.material.clone(); m.material.color.set(tints[m.material.name]); } });
  return o;
}
function makeInst(name, max, shadow = true) {
  const root = P[name], meshes = [], tmp = new THREE.Matrix4();
  root.updateMatrixWorld(true);
  root.traverse(o => {
    if (!o.isMesh) return;
    const m = new THREE.InstancedMesh(o.geometry, o.material, max);
    m.count = 0; m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false;
    m.userData.local = tmp.copy(root.matrixWorld).invert().multiply(o.matrixWorld).clone();
    meshes.push(m); scene.add(m);
  });
  const M = new THREE.Matrix4();
  return { meshes, set(i, mat) { for (const m of meshes) { M.multiplyMatrices(mat, m.userData.local); m.setMatrixAt(i, M); } }, done(n) { for (const m of meshes) { m.count = n; m.instanceMatrix.needsUpdate = true; } } };
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
const mat4 = (x, y, z, ry, sx = 1, sy = sx, sz = sx) => { _e.set(0, ry, 0); _q.setFromEuler(_e); return _m.compose(_v.set(x, y, z), _q, _s.set(sx, sy, sz)); };

/* ---------- lövhələr (canvas teksturları) ---------- */
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function signTex(text, sub, bg, fg) {
  return canvasTex(1024, 220, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 10; g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 96px Rubik, Arial, sans-serif'; g.fillText(text, w / 2, sub ? h * 0.42 : h / 2);
    if (sub) { g.font = '600 40px Rubik, Arial, sans-serif'; g.fillText(sub, w / 2, h * 0.8); }
  });
}
function menuTex(menu) {
  return canvasTex(1024, 384, (g, w, h) => {
    g.fillStyle = '#1e2220'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f2ead8'; g.textBaseline = 'middle'; g.font = '700 44px Rubik, Arial, sans-serif'; g.textAlign = 'center'; g.fillText('MENYU', w / 2, 44);
    g.font = '500 34px Rubik, Arial, sans-serif';
    D.ITEM_KEYS.forEach((k, i) => {
      const col = i < 4 ? 0 : 1, row = i % 4, x = 60 + col * 500, y = 110 + row * 66, on = menu.includes(k);
      g.globalAlpha = on ? 1 : 0.35; g.textAlign = 'left'; g.fillStyle = IT[k].col; g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill();
      g.fillStyle = '#f2ead8'; g.fillText(IT[k].n, x + 28, y); g.textAlign = 'right'; g.fillText(on ? money2(IT[k].p) + ' ₼' : 'Səv. ' + IT[k].lv, x + 420, y);
    });
    g.globalAlpha = 1;
  });
}

/* ---------- oyun vəziyyəti ---------- */
let G, S, own = null;
const N = window.GNet || { on: false, host: false, seats: [], hooks: {}, me: 0 };
const guest = () => N.on && !N.host;
const seat = () => N.on ? N.me : 0;

/* ---------- dünya ---------- */
const ents = { tables: null, chairs: null, cups: null, dirty: null, lamps: null, trees: null, guests: new Map(), keepers: [], shopMark: [], items: new Map(), puddles: new Map() };
const W = {};          // stansiyaların canlı hissələri
let colliders = [], tableC = [], tablesKey = '';
// fasad rəngləri: krem, açıq göy, nanə, şaftalı, açıq sarı, yasəmən, ağ, terrakota-çəhrayı
const FACADES = ['#fff3dc', '#dfeaf4', '#e2f0e2', '#ffe1cc', '#fff0b8', '#ebe0f2', '#ffffff', '#f7d2c8'];
function buildWorld() {
  // yerində qurulmuş hər şey (küçə, qəhvəxana, avadanlıq)
  for (const [n, o] of Object.entries(Wd)) scene.add(o);
  W.wallMat = null; Wd.W_Cafe.traverse(o => { if (o.isMesh && o.material.name === 'M_Wall') W.wallMat = o.material; });
  // göy qübbəsi
  T.sky.mapping = THREE.EquirectangularReflectionMapping;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.MeshBasicMaterial({ map: T.sky, side: THREE.BackSide, fog: false, depthWrite: false }));
  sky.rotation.y = -PI / 2; sky.renderOrder = -1; scene.add(sky);
  // əkslər: qəhvəxananın içindən Blender panoraması
  const pm = new THREE.PMREMGenerator(renderer); T.env.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = pm.fromEquirectangular(T.env).texture; scene.environmentIntensity = 0.7; vmScene.environment = scene.environment; pm.dispose();
  // qonşu dükanlar
  D.SHOPS.forEach((sh, i) => {
    const o = clone(i % 2 ? 'Shop2' : 'Shop1', { M_Awning: sh.col, M_Lime: FACADES[i % FACADES.length] });
    const [dx, dz] = D.shopDoor(sh); const off = (i % 2 ? 1 : -1) * 0.6;            // qapı fasadda bir az yanda
    o.position.set(sh.x - (sh.s === 'N' ? off : -off), 0, dz); o.rotation.y = sh.s === 'N' ? 0 : PI;
    const sg = part(o, (i % 2 ? 'Shop2' : 'Shop1') + '_Sign'); if (sg) { sg.material = sg.material.clone(); sg.material.map = signTex(sh.n.toUpperCase(), sh.who, '#f4ecd8', sh.col); sg.material.color.set(0xffffff); }
    scene.add(o);
  });
  const dec = D.decor();
  dec.fillers.forEach(([cx, side, w], j) => { const o = clone('House1', { M_Lime: FACADES[(j * 3 + 5) % FACADES.length] }); o.position.set(cx, 0, side === 'N' ? D.STREET.zN : D.STREET.zS); o.rotation.y = side === 'N' ? 0 : PI; o.scale.x = w / 4; scene.add(o); });
  const inst = (name, L, rot) => { const I = makeInst(name, L.length); L.forEach((p, i) => I.set(i, mat4(p[0], 0, p[1], rot ? p[2] : (p[0] * 1.7) % 6))); I.done(L.length); return I; };
  ents.lamps = inst('LampPost', dec.lamps, false); ents.trees = inst('Tree', dec.trees, false);
  inst('Bench', dec.benches, true); inst('Planter', dec.planters, true);
  // masalar və stullar (alınan masaya görə görünür)
  ents.tables = makeInst('Table', 10); ents.chairs = makeInst('Chair', 20);
  ents.cups = makeInst('Cup', 28, false); ents.cups.meshes.forEach(m => { if (/M_Crema|M_Coffee/.test(m.material.name)) m.visible = false; });
  ents.dirty = makeInst('CupDirty', 90, false);
  // lövhələr
  Wd.W_CafeSign.material = Wd.W_CafeSign.material.clone(); Wd.W_CafeSign.material.color.set(0xffffff);
  Wd.W_CafeSign.material.map = signTex('QƏHVƏ KÜÇƏSİ', 'espresso · latte · kruassan', '#2a1a10', '#f2d9a8');
  Wd.W_MenuBoard.material = Wd.W_MenuBoard.material.clone(); Wd.W_MenuBoard.material.color.set(0xffffff); Wd.W_MenuBoard.material.emissive = new THREE.Color(0x202020);
  // stansiyaların hissələri
  const em = (o, c) => { if (!o) return null; o.material = o.material.clone(); if (c !== undefined) o.material.emissive.set(c); return o; };
  W.lamp = [em(part(Wd.W_Machine, 'W_Machine_L0')), em(part(Wd.W_Machine, 'W_Machine_L1'))];
  W.pitcher = part(Wd.W_Steamer, 'W_Steamer_Pitcher');
  W.potCoffee = part(Wd.W_Pot, 'W_Pot_Coffee'); W.potL = em(part(Wd.W_Pot, 'W_Pot_L'));
  W.ovenGlow = em(part(Wd.W_Oven, 'W_Oven_Glow')); W.lid = part(Wd.W_Toster, 'W_Toster_Lid');
  W.fridgeL = part(Wd.W_Fridge, 'W_Fridge_Light');
  W.groupCup = D.GROUP_X.map(x => { const c = clone('CupEsp'); c.position.set(x, 0.93, ST_Z(-13.28)); scene.add(c); return c; });
  W.ovenIt = [0, 1].map(i => { const a = clone('Croissant'), b = clone('Burnt'); [a, b].forEach(o => { o.position.set(D.ST.oven.x - 0.18 + i * 0.36, 1.0, -13.45); o.visible = false; scene.add(o); }); return [a, b]; });
  W.tostIt = [clone('Sandwich'), clone('Burnt')]; W.tostIt.forEach(o => { o.position.set(D.ST.toster.x, 1.04, -13.5); o.scale.setScalar(0.8); o.visible = false; scene.add(o); });
  W.gauge = gaugeSprite(); W.gauge.position.set(D.ST.steamer.x, 1.75, -13.35); scene.add(W.gauge);
  buildRays();
}
const ST_Z = z => z;
function setColliders() {
  colliders = D.colliders(S).map(b => ({ box: b }));
  tableC = D.tablesOn(S.b).map(i => ({ c: [D.TABLES[i][0], D.TABLES[i][1], 0.78] }));
  const dec = D.decor();         // küçədəki fənərlər, ağaclar, skamyalar, gül qutuları
  dec.lamps.forEach(p => colliders.push({ c: [p[0], p[1], 0.14] })); dec.trees.forEach(p => colliders.push({ c: [p[0], p[1], 0.62] }));
  dec.benches.forEach(p => colliders.push({ box: [p[0] - 0.8, p[0] + 0.8, p[1] - 0.25, p[1] + 0.25] })); dec.planters.forEach(p => colliders.push({ box: [p[0] - 0.45, p[0] + 0.45, p[1] - 0.22, p[1] + 0.22] }));
}

/* isti hava: pəncərədən düşən işıq zolaqları və havada üzən toz (telefonda yüngül "həcmli duman") */
let rays = [], dust = null;
function buildRays() {
  const tex = canvasTex(64, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,236,200,0.9)'); gr.addColorStop(1, 'rgba(255,236,200,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); const gx = g.createLinearGradient(0, 0, w, 0); gx.addColorStop(0, 'rgba(0,0,0,1)'); gx.addColorStop(0.5, 'rgba(0,0,0,0)'); gx.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = gx; g.fillRect(0, 0, w, h); });
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  for (const x of [-4.6, -3.4, -2.2, 2.2, 3.4, 4.6]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 3.6), mat); m.position.set(x, 1.5, -5.4); m.rotation.set(-0.62, 0.28 * Math.sign(x), 0); scene.add(m); rays.push(m);
  }
  const n = HI ? 260 : 140, g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * 11; pos[i * 3 + 1] = 0.3 + Math.random() * 3; pos[i * 3 + 2] = -4.5 - Math.random() * 9; }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dt = canvasTex(32, 32, (c, w) => { const gr = c.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,240,210,1)'); gr.addColorStop(1, 'rgba(255,240,210,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, w); });
  dust = new THREE.Points(g, new THREE.PointsMaterial({ map: dt, size: 0.035, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(dust);
}
function syncAir(t, dt) {
  const a = dust.geometry.attributes.position, p = a.array;
  for (let i = 0; i < p.length; i += 3) { p[i + 1] += dt * 0.05 * Math.sin(t * 0.3 + i); p[i] += dt * 0.03 * Math.cos(t * 0.2 + i * 0.7); if (p[i + 1] > 3.4) p[i + 1] = 0.3; }
  a.needsUpdate = true;
  const day = D.clockH(S.clock); const k = S.phase === 'open' ? clamp(1 - Math.abs(day - 14) / 7, 0.3, 1) : 0.6;
  rays.forEach((r, i) => { r.material.opacity = 0.04 + 0.03 * k + 0.01 * Math.sin(t * 0.7 + i); });
}

/* ---------- köpük göstəricisi: buxarlayıcının üstündə hamının gördüyü zolaq ---------- */
function gaugeSprite() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 48; const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthTest: false, transparent: true })); sp.scale.set(0.7, 0.13, 1); sp.renderOrder = 6; sp.userData.c = c; sp.visible = false;
  return sp;
}
function drawGauge(sp, f) {
  const c = sp.userData.c, g = c.getContext('2d'), w = c.width, h = c.height, X = v => 8 + (w - 16) * clamp(v / 1.2, 0, 1);
  g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(20,14,8,.85)'; g.beginPath(); g.roundRect(0, 0, w, h, 14); g.fill();
  g.fillStyle = '#4a3f2a'; g.fillRect(8, 14, w - 16, 20);
  g.fillStyle = '#e8c040'; g.fillRect(X(D.FOAM.lat[0]), 14, X(D.FOAM.lat[1]) - X(D.FOAM.lat[0]), 20);
  g.fillStyle = '#e07a30'; g.fillRect(X(D.FOAM.kap[0]), 14, X(D.FOAM.kap[1]) - X(D.FOAM.kap[0]), 20);
  g.fillStyle = '#c0302a'; g.fillRect(X(D.FOAM.burn), 14, X(1.2) - X(D.FOAM.burn), 20);
  g.fillStyle = '#fff'; g.fillRect(X(f) - 3, 6, 6, 36);
  sp.material.map.needsUpdate = true;
}

/* ---------- hissəciklər: buxar, tüstü, bahşiş sikkələri (Blender sprite vərəqləri) ---------- */
const fx = (() => {
  const pool = [];
  let ready = false;
  function init() {
    const mk = (tex, n, kind) => { for (let i = 0; i < n; i++) { const t = tex.clone(); t.repeat.set(0.25, 0.25); t.needsUpdate = true; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, opacity: kind === 'steam' ? 0.55 : 0.9 })); s.visible = false; scene.add(s); pool.push({ s, kind, t: 9, life: 1 }); } };
    mk(T.steam, HI ? 24 : 14, 'steam'); mk(T.smoke, 8, 'smoke'); mk(T.tip, 6, 'tip');
    ready = true;
  }
  const take = kind => { let b = null; for (const p of pool) { if (p.kind !== kind) continue; if (p.t >= p.life) return p; if (!b || p.t / p.life > b.t / b.life) b = p; } return b; };
  return {
    init,
    puff(kind, x, y, z, size = 0.5, life = 1.4) { if (!ready) return; const p = take(kind); Object.assign(p, { t: 0, life, x, y, z, sz: size }); p.s.visible = true; },
    update(dt) {
      if (!ready) return;
      for (const p of pool) {
        if (p.t >= p.life) { p.s.visible = false; continue; }
        p.t += dt; const k = Math.min(0.999, p.t / p.life), f = Math.floor(k * 16);
        p.s.position.set(p.x, p.y + (p.kind === 'tip' ? 0 : k * 0.4), p.z); p.s.scale.setScalar(p.sz * (p.kind === 'tip' ? 1.2 : 0.8 + k * 0.6));
        p.s.material.map.offset.set((f % 4) * 0.25, 0.75 - Math.floor(f / 4) * 0.25);
      }
    }
  };
})();

/* ---------- səs (sintez, fayl yoxdur) ---------- */
const Sfx = (() => {
  let AC = null, out = null, nb = null, hiss = null, radioOn = false;
  function wake() {
    if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)(); out = AC.createGain(); out.gain.value = SV.snd ? 0.6 : 0; out.connect(AC.destination);
      nb = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const s = AC.createBufferSource(); s.buffer = nb; s.loop = true; const f = AC.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2400;
      const g = AC.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(out); s.start(); hiss = g;
      ambient();
    } catch (e) { AC = null; }
  }
  function noise(dur, f0, q, g0, t0 = 0, type = 'lowpass') {
    const s = AC.createBufferSource(); s.buffer = nb; const f = AC.createBiquadFilter(); f.type = type; f.frequency.value = f0; f.Q.value = q;
    const g = AC.createGain(), t = AC.currentTime + t0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(g0, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  function tone(f0, f1, dur, type, g0, t0 = 0) {
    const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + t0; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(g0, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05);
  }
  let beat = 0;
  const CH = [[262, 330, 392], [220, 262, 330], [175, 220, 262], [196, 247, 294]];
  function ambient() {
    setInterval(() => {
      if (!AC || !SV.snd || document.hidden) return;
      if (radioOn && S && S.b.radio) {           // radio: yumşaq akkordlar
        const c = CH[Math.floor(beat / 4) % 4]; tone(c[beat % 3] * 2, c[beat % 3] * 2, 0.5, 'triangle', 0.025); if (beat % 4 === 0) tone(c[0] / 2, c[0] / 2, 1.4, 'sine', 0.04); beat++;
      }
      if (Math.random() < 0.08) { const f = 2600 + Math.random() * 1200; tone(f, f * 1.15, 0.07, 'sine', 0.02); tone(f, f * 1.2, 0.07, 'sine', 0.02, 0.1); }     // quş
    }, 450);
  }
  return {
    wake,
    set(on) { SV.snd = on; saveSV(); if (out) out.gain.value = on ? 0.6 : 0; },
    hiss(v) { if (hiss) hiss.gain.setTargetAtTime(v, AC.currentTime, 0.08); },
    radio(on) { radioOn = on; },
    brew() { if (!AC) return; noise(0.5, 900, 0.8, 0.12); tone(140, 120, 0.4, 'sawtooth', 0.02); },
    ding() { if (!AC) return; tone(1760, 1760, 0.35, 'sine', 0.12); tone(2637, 2637, 0.3, 'sine', 0.05, 0.02); },
    bell() { if (!AC) return;[0, 0.18, 0.36].forEach(t => { tone(1320, 1320, 0.12, 'square', 0.04, t); tone(990, 990, 0.12, 'square', 0.04, t + 0.08); }); },
    cash() { if (!AC) return; noise(0.08, 3000, 1, 0.1); tone(1320, 1320, 0.12, 'triangle', 0.16, 0.05); tone(1760, 1760, 0.22, 'triangle', 0.14, 0.13); },
    clink() { if (!AC) return; tone(2400 + Math.random() * 400, 2200, 0.09, 'sine', 0.08); tone(3100, 3000, 0.07, 'sine', 0.05, 0.05); },
    take() { if (!AC) return; tone(700, 900, 0.07, 'sine', 0.08); },
    pour() { if (!AC) return; noise(0.9, 600, 0.9, 0.12); },
    trash() { if (!AC) return; noise(0.25, 400, 1, 0.2); tone(120, 60, 0.2, 'sine', 0.1); },
    water(v) { if (hiss) hiss.gain.setTargetAtTime(v ? 0.05 : 0, AC.currentTime, 0.1); },
    buy() { if (!AC) return; tone(660, 660, 0.1, 'square', 0.06); tone(990, 990, 0.16, 'square', 0.06, 0.1); },
    big() { if (!AC) return;[523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.3, 'triangle', 0.14, i * 0.12)); },
    nope() { if (!AC) return; tone(220, 160, 0.18, 'square', 0.06); },
    angry() { if (!AC) return; tone(300, 200, 0.25, 'sawtooth', 0.05); tone(250, 160, 0.3, 'sawtooth', 0.05, 0.2); },
    door() { if (!AC) return; tone(1568, 1568, 0.25, 'sine', 0.08); tone(1175, 1175, 0.4, 'sine', 0.08, 0.2); }
  };
})();

/* ---------- oyunçu: birinci şəxs ---------- */
const me = { x: D.SPAWN[0], z: D.SPAWN[1], yaw: 0, pitch: -0.12, bob: 0 };
const inp = { x: 0, y: 0, run: 0, use: false };
window.GL.me = me; window.GL.sim = () => G; window.GL.inp = inp; window.GL.dbg = () => ({ target, paused, panOpen, S }); window.GL.ents = ents;
const keys = {};
let started = false, paused = true, panOpen = false;
function look(dx, dy) { me.yaw -= dx * 0.0023 * SV.sens; me.pitch = clamp(me.pitch - dy * 0.0023 * SV.sens, -1.35, 1.25); }
function axes() { inp.x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0); inp.y = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0); inp.run = keys.ShiftLeft || keys.ShiftRight ? 1 : 0; }
function release() { for (const k in keys) keys[k] = 0; inp.x = inp.y = inp.run = 0; inp.use = false; }
const lock = () => { if (TOUCH) return; try { const r = canvas.requestPointerLock && canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* olmur */ } };
function collide(nx, nz) {
  const R = 0.32;
  for (const c of colliders.concat(tableC)) {
    if (c.c) { const dx = nx - c.c[0], dz = nz - c.c[1], d = Math.hypot(dx, dz), m = c.c[2] + R; if (d < m && d > 1e-4) { nx = c.c[0] + dx / d * m; nz = c.c[1] + dz / d * m; } }
    else { const b = c.box; if (nx > b[0] - R && nx < b[1] + R && nz > b[2] - R && nz < b[3] + R) { const pl = [nx - (b[0] - R), (b[1] + R) - nx, nz - (b[2] - R), (b[3] + R) - nz], k = pl.indexOf(Math.min(...pl)); if (k === 0) nx = b[0] - R; else if (k === 1) nx = b[1] + R; else if (k === 2) nz = b[2] - R; else nz = b[3] + R; } }
  }
  return [clamp(nx, D.STREET.x0 + 0.4, D.STREET.x1 - 0.4), clamp(nz, D.CAFE.z0 + 0.4, D.STREET.zS - 0.35)];
}
function move(dt) {
  if (paused || panOpen) return;
  const l = Math.hypot(inp.x, inp.y); if (l < 0.06) return;
  const sp = (inp.run || (TOUCH && l > 0.95) ? 6.4 : 4.0) * (TOUCH ? Math.min(1, l) : 1);
  const fx_ = inp.x / l, fy = inp.y / l, s = Math.sin(me.yaw), c = Math.cos(me.yaw);
  const vx = (-s * fy + c * fx_) * sp, vz = (-c * fy - s * fx_) * sp;
  // iki addımda yoxla: sürətlə küncə dirənəndə divardan keçməsin
  let [nx, nz] = collide(me.x + vx * dt * 0.5, me.z + vz * dt * 0.5); [nx, nz] = collide(nx + vx * dt * 0.5, nz + vz * dt * 0.5);
  me.x = nx; me.z = nz;
  me.bob += dt * (sp > 5 ? 11 : 8);
}

/* ---------- sini (birinci şəxsdə görünən) ---------- */
const ITEM_PROTO = { esp: 'CupEsp', ame: 'Cup', lat: 'CupLatte', kap: 'CupCap', lim: 'Glass', kru: 'Croissant', sen: 'Sandwich', x: 'Burnt', d: 'CupDirty' };
function itemMesh(k) {
  return clone(ITEM_PROTO[k] || 'Cup');
}
let vm = { tray: null, key: '', items: [] };
const SLOT = [[-0.09, -0.06], [0.09, -0.06], [-0.09, 0.09], [0.09, 0.09], [0, -0.16], [0, 0.17]];
function setupViewModel() {
  vm.tray = clone('VTray'); vm.tray.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = false; });
  vm.root = new THREE.Group(); vm.root.add(vm.tray); vm.root.scale.setScalar(0.7); vm.root.position.set(0.2, -0.3, -0.6); vm.root.rotation.set(0.55, 0, 0); vmCam.add(vm.root);
}
function syncViewModel(dt, t) {
  const Tr = S.tr[seat()] || [];
  const key = Tr.map(x => x[0]).join(',');
  if (key !== vm.key) {
    vm.items.forEach(o => vm.root.remove(o)); vm.items = [];
    Tr.forEach((x, i) => { const o = itemMesh(x[0]); const s = SLOT[i] || [0, 0]; o.position.set(s[0], 0.02, s[1]); o.scale.setScalar(1.15); vm.root.add(o); vm.items.push(o); });
    vm.key = key; vm.bump = 1;
  }
  vm.bump = Math.max(0, (vm.bump || 0) - dt * 4);
  const mv = Math.hypot(inp.x, inp.y) > 0.1 && !paused;
  vm.root.position.set(0.2 + (mv ? Math.sin(me.bob) * 0.008 : 0), -0.3 + (mv ? Math.abs(Math.cos(me.bob)) * 0.01 : 0) - vm.bump * 0.025, -0.6);
  vm.root.visible = !paused;
}

/* ---------- müştərilər, qonşular, şagird, dostlar (real insan modelləri: Microsoft Rocketbox, MIT) ---------- */
const _pF = new THREE.Vector3(), _pL = new THREE.Vector3(), _pD = new THREE.Vector3(0, -1, 0), _pU = new THREE.Vector3(0, 1, 0), _pQ = new THREE.Quaternion(), _pT = new THREE.Vector3();
const dir = (...k) => { _pT.set(0, 0, 0); for (let i = 0; i < k.length; i += 2) _pT.addScaledVector(k[i], k[i + 1]); return _pT.clone(); };
function person(seed, look) {
  const r = n => { seed = (seed * 9301 + 49297) % 233280; return Math.floor(seed / 233280 * n); };
  const li = look !== undefined ? look : r(H.LOOKS.length - 1);
  const h = H.instantiate(HUM.tpl[li], HUM.clips[H.LOOKS[li][1]]);
  const o = h.o; o.scale.setScalar(0.95 + r(8) / 100);
  if (!HI) o.traverse(m => { if (m.isMesh) m.castShadow = false; });       // telefonda kölgə hesabı yüngül olsun
  o.userData = { h, li, pelv: HUM.pelv[li], ph: Math.random() * 6, lt: -1 };
  scene.add(o); return o;
}
function pose(o, mode, t) {
  const u = o.userData, h = u.h, dt = u.lt < 0 ? 0 : clamp(t - u.lt, 0, 0.1); u.lt = t;
  const clip = /walk/.test(mode) ? 'Walk' : 'Idle';
  if (h.cur !== clip) {
    const a = h.actions[clip]; if (!a) return;
    if (h.cur) { h.actions[h.cur].fadeOut(0.25); a.reset().fadeIn(0.25).play(); } else { a.play(); a.time = u.ph % a.getClip().duration; }
    h.cur = clip;
  }
  h.mixer.update(dt);
  if (mode === 'walk' || mode === 'stand') return;
  o.updateMatrixWorld(true);
  const B = h.bones; o.getWorldQuaternion(_pQ);
  const F = _pF.set(0, 0, 1).applyQuaternion(_pQ), L = _pL.set(1, 0, 0).applyQuaternion(_pQ), D_ = _pD, U = _pU;
  if (mode === 'sit') {
    // budlar irəli, baldırlar aşağı, qollar masanın üstündə
    H.aimBone(B.lThigh, B.lCalf, dir(F, 1, D_, 0.06, L, 0.1)); H.aimBone(B.lCalf, B.lFoot, dir(D_, 1, F, 0.12));
    H.aimBone(B.rThigh, B.rCalf, dir(F, 1, D_, 0.06, L, -0.1)); H.aimBone(B.rCalf, B.rFoot, dir(D_, 1, F, 0.12));
    const sw = Math.sin(t * 0.7 + u.ph) * 0.08;
    H.aimBone(B.lUp, B.lFore, dir(D_, 1, F, 0.7, L, 0.12)); H.aimBone(B.lFore, B.lHand, dir(F, 1, D_, 0.1, L, -0.35 + sw));
    H.aimBone(B.rUp, B.rFore, dir(D_, 1, F, 0.7, L, -0.12)); H.aimBone(B.rFore, B.rHand, dir(F, 1, D_, 0.1, L, 0.35 - sw));
    if (B.head) { const lk = Math.sin(t * 0.5 + u.ph) * 0.35; H.aimBone(B.neck, B.head, dir(U, 1, L, lk * 0.3, F, 0.08)); }
  } else if (mode === 'wave') {
    H.aimBone(B.rUp, B.rFore, dir(U, 0.55, L, -0.8, F, 0.25)); H.aimBone(B.rFore, B.rHand, dir(U, 1, L, -0.25 + Math.sin(t * 9) * 0.45, F, 0.1));
  } else if (mode === 'work') {
    const w = Math.sin(t * 9) * 0.25;
    H.aimBone(B.lUp, B.lFore, dir(D_, 1, F, 0.6, L, 0.1)); H.aimBone(B.lFore, B.lHand, dir(F, 1, D_, 0.45, L, -0.3 + w));
    H.aimBone(B.rUp, B.rFore, dir(D_, 1, F, 0.6, L, -0.1)); H.aimBone(B.rFore, B.rHand, dir(F, 1, D_, 0.45, L, 0.3 + w));
  } else if (mode === 'carry' || mode === 'walkcarry') {
    H.aimBone(B.lUp, B.lFore, dir(D_, 1, F, 0.55, L, 0.15)); H.aimBone(B.lFore, B.lHand, dir(F, 1, L, -0.35, U, 0.05));
    H.aimBone(B.rUp, B.rFore, dir(D_, 1, F, 0.55, L, -0.15)); H.aimBone(B.rFore, B.rHand, dir(F, 1, L, 0.35, U, 0.05));
  }
}
const sitY = o => 0.5 - o.userData.pelv * o.scale.y;     // çanaq stulun oturacağında
// müştəri yolu: küçənin ucu -> qapı -> masa
function custPath(c, k) {
  const t = D.TABLES[c.tb], side = k ? 1 : -1, chair = [t[0] + side * 0.72, t[1]];
  const E = D.ENTRY[c.from], mid = [E[0] * 0.2, E[1] * 0.3 + 0.4];
  const L = [E, mid];
  if (c.tb < D.TERRACE0) L.push(D.DOOR_OUT, D.DOOR_IN, [chair[0], t[1] + 1.1]); else L.push([chair[0], -1.0]);
  L.push(chair); return L;
}
function along(L, u) {
  let tot = 0; const seg = []; for (let i = 0; i < L.length - 1; i++) { const d = Math.hypot(L[i + 1][0] - L[i][0], L[i + 1][1] - L[i][1]); seg.push(d); tot += d; }
  let d = clamp(u, 0, 1) * tot;
  for (let i = 0; i < seg.length; i++) { if (d <= seg[i] || i === seg.length - 1) { const k = seg[i] ? Math.min(1, d / seg[i]) : 1; return [L[i][0] + (L[i + 1][0] - L[i][0]) * k, L[i][1] + (L[i + 1][1] - L[i][1]) * k, Math.atan2(L[i + 1][0] - L[i][0], L[i + 1][1] - L[i][1])]; } d -= seg[i]; }
  return [L[0][0], L[0][1], 0];
}
function syncCustomers(t) {
  const seen = new Set();
  for (const c of S.cu) {
    for (let k = 0; k < (c.n || 1); k++) {
      const id = c.id * 10 + k; seen.add(id);
      let o = ents.guests.get(id); if (!o) { o = person(c.look + k * 77); ents.guests.set(id, o); }
      const tb = D.TABLES[c.tb], side = k ? 1 : -1;
      if (c.s === 0) { const p = along(custPath(c, k), 1 - c.t / c.t0); o.position.set(p[0], 0, p[1]); o.rotation.y = p[2]; pose(o, 'walk', t); }
      else if (c.s === 1 || c.s === 2) { o.position.set(tb[0] + side * 0.84, sitY(o), tb[1]); o.rotation.y = side > 0 ? -PI / 2 : PI / 2; pose(o, 'sit', t); }
      else { const L = custPath({ tb: c.tb, from: 1 - c.from }, k).reverse(); const p = along(L, 1 - c.t / 12); o.position.set(p[0], 0, p[1]); o.rotation.y = p[2]; pose(o, 'walk', t); }
    }
  }
  for (const [id, o] of ents.guests) if (!seen.has(id)) { scene.remove(o); ents.guests.delete(id); }
}
// masadakı içkilər (yeyib-içəndə) və çirkli fincanlar
function syncTableItems() {
  const want = new Map();
  for (const c of S.cu) if (c.s === 2) c.g.forEach((k, j) => want.set(c.id + ':' + j, [k, c.tb, j]));
  for (const [key, o] of ents.items) if (!want.has(key)) { scene.remove(o); ents.items.delete(key); }
  for (const [key, [k, tb, j]] of want) {
    if (ents.items.has(key)) continue;
    const o = itemMesh(k), T_ = D.TABLES[tb]; o.position.set(T_[0] + (j % 2 ? 0.16 : -0.16), 0.755, T_[1] + (j > 1 ? 0.12 : -0.05)); scene.add(o); ents.items.set(key, o);
  }
  // çirkli fincanlar: masalarda, qonşuların qapısında, yuyucuda
  let n = 0; const I = ents.dirty;
  S.tb.forEach((tb, i) => { for (let j = 0; j < tb.d && n < 88; j++) { const T_ = D.TABLES[i]; I.set(n++, mat4(T_[0] - 0.18 + (j % 3) * 0.18, 0.755, T_[1] + (j > 2 ? 0.15 : -0.08), j)); } });
  S.sh.forEach((sh, i) => { const [x, z] = D.shopSpot(D.SHOPS[i]); for (let j = 0; j < sh.d && n < 88; j++) I.set(n++, mat4(x - 0.9 + (j % 4) * 0.12, 0.12 + Math.floor(j / 4) * 0.09, z + (D.SHOPS[i].s === 'N' ? -0.2 : 0.2), j)); });
  for (let j = 0; j < Math.min(S.sink, 14) && n < 88; j++) I.set(n++, mat4(D.ST.sink.x - 0.05 + (j % 2) * 0.1, 0.83 + Math.floor(j / 4) * 0.07, -12.75 + (j % 4) * 0.1, j));
  I.done(n);
  // təmiz fincanlar rəfdə
  const C = ents.cups, m = Math.min(S.cups, 28);
  for (let j = 0; j < m; j++) { const row = Math.floor(j / 7), col = j % 7; C.set(j, mat4(D.ST.shelf.x - 0.33 + col * 0.11, 0.935 + Math.min(row, 2) * 0.5 + (row > 2 ? 0.08 : 0), -13.55 + (row > 2 ? 0.1 : 0), 0)); }
  C.done(m);
  // ləkələr
  const sp = new Set(S.sp.map(s => s.id));
  for (const [id, o] of ents.puddles) if (!sp.has(id)) { scene.remove(o); ents.puddles.delete(id); }
  for (const s of S.sp) { let o = ents.puddles.get(s.id); if (!o) { o = clone('Puddle'); o.position.set(s.x, 0.045, s.z); o.rotation.y = s.id; scene.add(o); ents.puddles.set(s.id, o); } o.scale.setScalar(0.4 + s.a * 0.6); }
}
function syncTables() {
  const on = D.tablesOn(S.b), key = on.join(',');
  if (key === tablesKey) return; tablesKey = key;
  on.forEach((i, n) => { const t = D.TABLES[i]; ents.tables.set(n, mat4(t[0], 0, t[1], 0)); ents.chairs.set(n * 2, mat4(t[0] - 0.72, 0, t[1], PI / 2)); ents.chairs.set(n * 2 + 1, mat4(t[0] + 0.72, 0, t[1], -PI / 2)); });
  ents.tables.done(on.length); ents.chairs.done(on.length * 2);
  setColliders();
}
// qonşu dükançılar: sifariş verəndə qapıda dayanıb əl edir; qapının üstündə işarə
function markTex() { return canvasTex(128, 128, (g) => { g.fillStyle = '#ffcf4a'; g.beginPath(); g.arc(64, 64, 56, 0, 7); g.fill(); g.strokeStyle = '#1a1408'; g.lineWidth = 8; g.stroke(); g.fillStyle = '#3a1f12'; g.beginPath(); g.moveTo(38, 46); g.lineTo(90, 46); g.lineTo(84, 92); g.lineTo(44, 92); g.closePath(); g.fill(); g.lineWidth = 7; g.strokeStyle = '#3a1f12'; g.beginPath(); g.arc(92, 64, 11, -1.4, 1.4); g.stroke(); }); }
function buildKeepers() {
  const mt = markTex();
  D.SHOPS.forEach((sh, i) => {
    const o = person(1000 + i * 37); const [x, z] = D.shopSpot(sh);
    o.position.set(x + 0.7, 0, z); o.rotation.y = sh.s === 'N' ? 0 : PI; o.visible = false; ents.keepers.push(o);
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: mt, depthTest: true, transparent: true, fog: false })); m.scale.set(0.55, 0.55, 1); m.position.set(x, 2.7, z); m.visible = false; scene.add(m); ents.shopMark.push(m);
  });
  ents.helper = person(4242, H.LOOKS.length - 1); ents.helper.position.set(5.05, 0, -12.6); ents.helper.rotation.y = PI / 2; ents.helper.visible = false;
}
function syncKeepers(t) {
  S.sh.forEach((sh, i) => {
    const on = sh.s === 1; ents.keepers[i].visible = on; ents.shopMark[i].visible = on;
    if (on) { pose(ents.keepers[i], sh.t < 6 ? 'wave' : 'stand', t); const k = 0.55 + 0.08 * Math.sin(t * 5 + i); ents.shopMark[i].scale.set(k * 0.62, k * 0.62, 1); ents.shopMark[i].position.y = 3.75 + Math.sin(t * 3 + i) * 0.06; }
  });
  ents.helper.visible = S.b.helper > 0; if (ents.helper.visible) pose(ents.helper, S.sink > 0 ? 'work' : 'stand', t);
}

/* ---------- avadanlığın canlı görünüşü ---------- */
let steamT = 0;
function syncStations(t, dt) {
  const B = S.b;
  Wd.W_Steamer.visible = !!B.steamer; Wd.W_Oven.visible = !!B.oven; Wd.W_Toster.visible = !!B.toster; Wd.W_Fridge.visible = !!B.fridge; Wd.W_CafeNeon.visible = !!B.neon;
  if (W.wallMat) W.wallMat.color.set(D.WALLS[B.paint % D.WALLS.length]);
  steamT -= dt; const puff = steamT <= 0; if (puff) steamT = 0.35;
  S.grp.forEach((g, i) => {
    const l = W.lamp[i]; if (!l) return; const on2 = i === 0 || B.group;
    W.groupCup[i].visible = g.s > 0;
    let c = 0x222222, k = 0.2;
    if (!on2) { c = 0x111111; k = 0; }
    else if (g.s === 1) { c = 0xffa020; k = 2 + Math.sin(t * 10); if (puff) fx.puff('steam', D.GROUP_X[i], 1.35, -13.3, 0.35, 1.2); }
    else if (g.s === 2) { const late = g.t > D.READY_OK; c = late ? 0xff3020 : 0x30ff50; k = late ? 2 + Math.sin(t * 14) * 1.5 : 3; }
    l.material.emissive.set(c); l.material.emissiveIntensity = k; l.material.color.set(c);
  });
  if (B.steamer) { W.pitcher.visible = S.stm.s === 1; W.gauge.visible = S.stm.s === 1; if (S.stm.s === 1) { drawGauge(W.gauge, S.stm.f); if (puff) fx.puff('steam', D.ST.steamer.x, 1.15, -13.35, 0.3, 1.0); } } else W.gauge.visible = false;
  const pn = S.pot.n; W.potCoffee.visible = pn > 0 || S.pot.s === 1; W.potCoffee.scale.y = S.pot.s === 1 ? Math.max(0.05, S.pot.t / D.POT_BREW) : Math.max(0.05, pn / D.POT_N);
  W.potL.material.emissiveIntensity = S.pot.s === 1 ? 3 + Math.sin(t * 8) * 2 : pn ? 3 : 0.2; if (S.pot.s === 1 && puff) fx.puff('steam', D.ST.pot.x, 1.55, -13.5, 0.25, 1.1);
  if (B.oven) {
    let glow = 0.15;
    S.ov.forEach((o, i) => {
      const burnt = o.s === 2 && o.t >= D.OVEN.burn - D.OVEN.bake; W.ovenIt[i][0].visible = o.s > 0 && !burnt; W.ovenIt[i][1].visible = burnt;
      if (o.s === 1) glow = Math.max(glow, 1.6); if (o.s === 2) glow = Math.max(glow, burnt ? 0.6 : 2.5 + Math.sin(t * 6) * 1.2);
      if (burnt && puff) fx.puff('smoke', D.ST.oven.x - 0.18 + i * 0.36, 1.5, -13.3, 0.45, 1.6);
    });
    W.ovenGlow.material.emissiveIntensity = glow;
  }
  if (B.toster) {
    const o = S.ts, burnt = o.s === 2 && o.t >= D.TOSTER.burn - D.TOSTER.bake;
    W.lid.rotation.x += ((o.s === 1 ? 0 : -1.1) - W.lid.rotation.x) * ease(8, dt);
    W.tostIt[0].visible = o.s > 0 && !burnt; W.tostIt[1].visible = burnt; if (burnt && puff) fx.puff('smoke', D.ST.toster.x, 1.3, -13.4, 0.4, 1.5);
    if (o.s === 1 && puff) fx.puff('steam', D.ST.toster.x, 1.15, -13.45, 0.25, 0.9);
  }
}

/* ---------- hədəf: baxdığın və yaxın olduğun şey ---------- */
const _f = new THREE.Vector3();
let target = null;
function targets() {
  const L = [], B = S.b, st = D.ST, add = (kind, x, y, z, r, extra) => L.push(Object.assign({ kind, x, y, z, r }, extra));
  add('use', st.shelf.x, 1.3, -13.4, 2.3, { st: 'shelf' });
  D.GROUP_X.forEach((x, i) => add('use', x, 1.15, -13.3, 2.2, { st: 'group', i }));
  add('use', st.steamer.x, 1.1, -13.35, 2.2, { st: 'steamer' });
  add('use', st.pot.x, 1.2, -13.4, 2.2, { st: 'pot' });
  add('use', st.oven.x, 1.2, -13.3, 2.2, { st: 'oven' });
  add('use', st.toster.x, 1.05, -13.35, 2.2, { st: 'toster' });
  add('use', st.fridge.x, 1.2, -13.25, 2.2, { st: 'fridge' });
  add('use', st.sink.x - 0.1, 0.95, st.sink.z, 2.3, { st: 'sink' });
  add('use', st.trash.x, 0.7, st.trash.z, 2.2, { st: 'trash' });
  add('kassa', st.kassa.x, 1.35, st.kassa.z, 2.4);
  for (const i of D.tablesOn(B)) {
    const tb = S.tb[i], T_ = D.TABLES[i], c = tb.c && S.cu.find(x => x.id === tb.c);
    if (c && c.s === 1) add('serve', T_[0], 1.0, T_[1], 2.6, { c });
    else if (tb.d > 0) add('collect', T_[0], 0.8, T_[1], 2.4, { what: 'table', i });
  }
  D.SHOPS.forEach((sh, i) => { const o = S.sh[i], [x, z] = D.shopDoor(sh); if (o.s === 1) add('deliver', x, 1.4, z, 3.0, { i }); else if (o.d > 0) add('collect', x - 0.6, 0.6, z, 3.0, { what: 'shop', i }); });
  for (const s of S.sp) add('sweep', s.x, 0.05, s.z, 2.3, { id: s.id });
  return L;
}
function findTarget() {
  camera.getWorldDirection(_f);
  let best = null, bs = -1;
  for (const t of targets()) {
    const dx = t.x - me.x, dz = t.z - me.z, dh = Math.hypot(dx, dz); if (dh > t.r) continue;
    const dy = t.y - (1.68), d = Math.hypot(dh, dy); const cos = (dx * _f.x + dy * _f.y + dz * _f.z) / Math.max(d, 1e-3);
    const need = t.kind === 'sweep' ? 0.8 : dh < 0.9 ? 0.55 : 0.86; if (cos < need) continue;
    const sc = cos * 2 - d * 0.18; if (sc > bs) { bs = sc; best = t; }
  }
  return best;
}
const trayHas = k => (S.tr[seat()] || []).some(x => x[0] === k);
const trayN = () => (S.tr[seat()] || []).length;
const trayFull = () => trayN() >= G.trayCap();
function wantsLine(w) { const c = {}; w.forEach(k => { c[k] = (c[k] || 0) + 1; }); return Object.entries(c).map(([k, n]) => (n > 1 ? n + ' ' : '') + IT[k].n).join(', '); }
// [yazı, düymə, söndürülüb?]
function promptFor(t) {
  if (!t) return null;
  const B = S.b, lv = G.lv(), need = (key, nm) => { const c = D.BUYS[key].cost(0), l = D.BUYS[key].lv(0); return [nm + ' yoxdur: kassadan al (' + c + '₼' + (lv < l ? ', səviyyə ' + l : '') + ')', 'Yox', true]; };
  if (t.kind === 'kassa') return ['Kassa: alış, menyu, gün', 'Kassa'];
  if (t.kind === 'serve') { const c = t.c, ok = c.w.some(k => trayHas(k)); return [(ok ? 'Ver: ' : 'İstəyir: ') + wantsLine(c.w), ok ? 'Ver' : 'Yox', !ok]; }
  if (t.kind === 'deliver') { const o = S.sh[t.i], sh = D.SHOPS[t.i], ok = o.w.some(k => trayHas(k)); return [sh.n + (ok ? ': ver ' : ' istəyir: ') + wantsLine(o.w), ok ? 'Ver' : 'Yox', !ok]; }
  if (t.kind === 'collect') { const n = t.what === 'table' ? S.tb[t.i].d : S.sh[t.i].d; return [trayFull() ? 'Sini doludur' : 'Boş fincanları yığ (' + n + ')', 'Yığ', trayFull()]; }
  if (t.kind === 'sweep') return ['Dağılan qəhvəni sil (basılı saxla)', 'Sil'];
  switch (t.st) {
    case 'shelf': return ['Təmiz fincan: ' + S.cups + (S.cups ? '' : ' · yuyucuda fincan yu!'), '—', true];
    case 'group': {
      const g = S.grp[t.i]; if (t.i === 1 && !B.group) return need('group', 'İkinci başlıq');
      if (g.s === 0) return S.cups ? ['Espresso dəmlə', 'Dəmlə'] : ['Təmiz fincan yoxdur', 'Yox', true];
      if (g.s === 1) return ['Dəmlənir…', '…', true];
      return trayFull() ? ['Sini doludur', 'Yox', true] : [g.t > D.READY_OK ? 'Espresso soyuyur, tez götür!' : 'Espressonu götür', 'Götür'];
    }
    case 'steamer': {
      if (!B.steamer) return need('steamer', 'Süd köpükləyən');
      if (S.stm.s === 0) return trayHas('esp') ? ['Espressonu qoy: süd köpüklənsin', 'Qoy'] : ['Əvvəl espresso gətir', 'Yox', true];
      const f = S.stm.f, nm = f >= D.FOAM.burn ? 'Süd yandı!' : f >= D.FOAM.kap[0] && lv >= IT.kap.lv ? 'Kapuçino hazırdır' : f >= D.FOAM.lat[0] ? 'Latte hazırdır' : 'Köpüklənir…';
      return [nm, 'Götür', f < D.FOAM.lat[0]];
    }
    case 'pot': return S.pot.n > 0 ? (S.cups ? ['Amerikano tök (' + S.pot.n + ' qaldı)', 'Tök'] : ['Təmiz fincan yoxdur', 'Yox', true]) : S.pot.s === 1 ? ['Filtr qəhvə dəmlənir…', '…', true] : ['Filtr qəhvə dəmlə (8 fincan)', 'Dəmlə'];
    case 'oven': {
      if (!B.oven) return need('oven', 'Soba'); if (lv < IT.kru.lv) return ['Kruassan səviyyə ' + IT.kru.lv + '-də açılır', 'Yox', true];
      const o = S.ov.find(x => x.s === 2) || S.ov.find(x => x.s === 0);
      if (!o) return ['Bişir…', '…', true]; if (o.s === 0) return ['Kruassan bişir', 'Bişir'];
      return o.t >= D.OVEN.burn - D.OVEN.bake ? ['Yandı! Götür, zibilə at', 'Götür'] : ['Kruassanı götür', 'Götür'];
    }
    case 'toster': {
      if (!B.toster) return need('toster', 'Toster'); if (lv < IT.sen.lv) return ['Sendviç səviyyə ' + IT.sen.lv + '-də açılır', 'Yox', true];
      const o = S.ts; if (o.s === 0) return ['Sendviç qızart', 'Bişir']; if (o.s === 1) return ['Qızarır…', '…', true];
      return o.t >= D.TOSTER.burn - D.TOSTER.bake ? ['Yandı! Götür, zibilə at', 'Götür'] : ['Sendviçi götür', 'Götür'];
    }
    case 'fridge': if (!B.fridge) return need('fridge', 'Soyuducu'); if (lv < IT.lim.lv) return ['Limonad səviyyə ' + IT.lim.lv + '-də açılır', 'Yox', true]; return S.cups ? ['Limonad götür', 'Götür'] : ['Təmiz fincan yoxdur', 'Yox', true];
    case 'sink': { const d = (S.tr[seat()] || []).filter(x => x[0] === 'd').length; if (d) return ['Boş fincanları yuyucuya qoy (' + d + ')', 'Qoy']; return S.sink ? ['Fincanları yu (' + S.sink + ') · basılı saxla', 'Yu'] : ['Yuyucu boşdur', '—', true]; }
    case 'trash': { const n = (S.tr[seat()] || []).filter(x => x[0] !== 'd').length; return n ? ['Sinidəki son şeyi zibilə at', 'At'] : ['Zibil qabı', '—', true]; }
  }
  return null;
}
const holdKind = t => t && (t.kind === 'sweep' || (t.kind === 'use' && t.st === 'sink' && !(S.tr[seat()] || []).some(x => x[0] === 'd') && S.sink > 0));
function act(t) {
  if (t.kind === 'kassa') { openPan(); return; }
  if (t.kind === 'serve') return doAct('serve', t.c.id);
  if (t.kind === 'deliver') return doAct('deliver', t.i);
  if (t.kind === 'collect') return doAct('collect', t.what, t.i);
  if (t.kind === 'use') { let i = t.i || 0; if (t.st === 'oven') { i = S.ov.findIndex(x => x.s === 2); if (i < 0) i = S.ov.findIndex(x => x.s === 0); if (i < 0) return; } return doAct('use', t.st, i); }
}
function doAct(f, ...a) {
  if (guest()) { N.ask({ q: 'a', f, a }); return; }
  G.act[f](seat(), ...a);
}
let holdAcc = 0;
function hold(t, dt) {
  if (t.kind === 'sweep') { if (guest()) { holdAcc += dt; if (holdAcc > 0.2) { N.ask({ q: 'a', f: 'sweep', a: [t.id, +(holdAcc * 0.8).toFixed(2)] }); holdAcc = 0; } } else G.act.sweep(seat(), t.id, dt * 0.8); }
  else { Sfx.water(true); if (guest()) { holdAcc += dt; if (holdAcc > 0.2) { N.ask({ q: 'a', f: 'wash', a: [+holdAcc.toFixed(2)] }); holdAcc = 0; } } else G.act.wash(seat(), dt); }
}

/* ---------- hadisələr: səs, yazılar ---------- */
function toast(t, cls) { const d = document.createElement('div'); d.textContent = t; if (cls) d.className = cls; $('toasts').append(d); setTimeout(() => d.remove(), 3400); while ($('toasts').children.length > 3) $('toasts').firstChild.remove(); }
function pop(t, x, y, z) { _v.set(x, y, z).project(camera); if (_v.z > 1) return; const b = document.createElement('b'); b.textContent = t; b.style.left = ((_v.x + 1) / 2 * innerWidth) + 'px'; b.style.top = ((1 - _v.y) / 2 * innerHeight) + 'px'; $('pops').append(b); setTimeout(() => b.remove(), 1300); }
let hintT = 0;
function hint(t) { $('hint').textContent = t; $('hint').classList.add('on'); hintT = 6; }
let lastLv = -1;
function onEvent(e) {
  const [k, a, b, c] = e, mine = a === seat();
  switch (k) {
    case 'brew': Sfx.brew(); break;
    case 'ready': if (a === 'group' || a === 'oven' || a === 'toster' || a === 'pot') Sfx.ding(); break;
    case 'take': if (mine) Sfx.take(); break;
    case 'steam': Sfx.pour(); break;
    case 'pot': Sfx.pour(); break;
    case 'bake': Sfx.take(); break;
    case 'clink': case 'washed': Sfx.clink(); break;
    case 'trash': Sfx.trash(); break;
    case 'full': if (mine) { Sfx.nope(); hint('Sini doludur: əvvəl çatdır və ya boş fincanları yuyucuya qoy.'); } break;
    case 'nocup': if (mine) { Sfx.nope(); hint('Təmiz fincan qalmayıb: masalardan boşları yığ, yuyucuda yu.'); } break;
    case 'needEsp': if (mine) { Sfx.nope(); hint('Latte üçün əvvəl espresso dəmlə, sonra buraya gətir.'); } break;
    case 'wrong': if (mine) { Sfx.nope(); hint('Sinidə onların istədiyi yoxdur.'); } break;
    case 'burnt': if (mine) hint('Süd yandı: keyfiyyət aşağıdır, bahşiş az olacaq.'); break;
    case 'paid': { Sfx.cash(); const T_ = D.TABLES[c]; if (T_) { pop('+' + money2(b) + '₼', T_[0], 1.6, T_[1]); if (b > 4.5) fx.puff('tip', T_[0], 1.2, T_[1], 0.6, 0.8); } break; }
    case 'paidShop': { Sfx.cash(); const [x, z] = D.shopDoor(D.SHOPS[c]); pop('+' + money2(b) + '₼', x, 2.2, z); fx.puff('tip', x, 1.6, z, 0.7, 0.8); break; }
    case 'call': { Sfx.bell(); const sh = D.SHOPS[a]; toast(sh.who + ' (' + sh.n + '): ' + wantsLine(S.sh[a].w)); break; }
    case 'shopDone': break;
    case 'shopLost': { Sfx.angry(); toast(D.SHOPS[a].n + ' gözləməkdən yoruldu', 'bad'); break; }
    case 'sit': Sfx.door(); break;
    case 'angry': { Sfx.angry(); toast('Müştəri gözləmədən çıxıb getdi', 'bad'); break; }
    case 'spill': hint('Kimsə qəhvəni dağıtdı: yaxınlaş, basılı saxla, sil.'); break;
    case 'buy': { Sfx.buy(); toast(D.BUYS[b].n + ' alındı', 'gold'); renderMenuBoard(); break; }
    case 'open': Sfx.door(); closeDay(); toast('Gün ' + S.day + ': qəhvəxana açıqdır!', 'gold'); break;
    case 'close': Sfx.big(); report(); showDay(); break;
    case 'smoke': break;
  }
}
function events() {
  const L = G.ev.splice(0);
  if (!L.length) return;
  if (N.on && N.host) N.cast({ k: 'e', e: L });
  L.forEach(onEvent);
}

/* ---------- HUD ---------- */
const stars = r => { const n = Math.round(r * 2) / 2; let s = ''; for (let i = 1; i <= 5; i++) s += i <= n ? '★' : i - 0.5 === n ? '⯪' : '<em>★</em>'; return s; };
let lastMoney = null;
function hud() {
  $('mv').textContent = money(S.money);
  if (lastMoney !== null && S.money > lastMoney + 0.5) { $('money').classList.remove('up'); void $('money').offsetWidth; $('money').classList.add('up'); }
  lastMoney = S.money;
  $('dayV').textContent = S.day; $('clT').textContent = S.phase === 'open' ? (S.clock >= D.DAY ? 'Bağlanır' : hhmm(S.clock)) : S.phase === 'sum' ? 'Bağlı' : 'Açılmayıb';
  $('dayB').style.width = Math.min(100, S.clock / D.DAY * 100) + '%';
  const l = G.level(); $('lvV').textContent = l + 1; $('lvN').textContent = D.LEVEL_NAME[l];
  const a = D.LEVELS[l], b = D.LEVELS[l + 1]; $('lvB').style.width = (b ? (S.xp - a) / (b - a) * 100 : 100) + '%';
  $('stars').innerHTML = stars(S.rate);
  $('cupsV').textContent = S.cups; $('cupsB').classList.toggle('low', S.cups <= 1); $('sinkV').textContent = S.sink; $('sinkB').hidden = !S.sink;
  // sini
  const Tr = S.tr[seat()] || [], cap = G.trayCap();
  const wanted = target && (target.kind === 'serve' ? target.c.w : target.kind === 'deliver' ? S.sh[target.i].w : []);
  let h = ''; for (let i = 0; i < cap; i++) { const x = Tr[i]; h += x ? `<i class="${wanted && wanted.includes(x[0]) ? 'want' : ''}"><b style="background:${itCol(x[0])}"></b><s>${esc(itName(x[0]))}</s></i>` : '<i class="e"></i>'; }
  $('tray').innerHTML = h;
  // sifarişlər: qonşular
  const L = []; S.sh.forEach((o, i) => { if (o.s === 1) L.push([1 - o.t / G.SHOP_PAT(), i]); }); L.sort((x, y) => x[0] - y[0]);
  let oh = L.slice(0, 4).map(([f, i]) => { const sh = D.SHOPS[i]; return `<div style="--c:${sh.col}" class="${f < 0.3 ? 'late' : ''}"><b>${esc(sh.n)}</b>${esc(wantsLine(S.sh[i].w))}<u><s style="width:${Math.max(0, f * 100)}%"></s></u></div>`; }).join('');
  if (L.length > 4) oh += `<div class="more">+${L.length - 4} sifariş</div>`;
  const wait = S.cu.filter(c => c.s === 1).length; if (wait) oh += `<div style="--c:#e0903a"><b>İçəridə gözləyir: ${wait}</b></div>`;
  $('orders').innerHTML = oh;
  if (G.level() !== lastLv) { if (lastLv >= 0 && G.level() > lastLv) { Sfx.big(); toast('Yeni səviyyə: ' + D.LEVEL_NAME[G.level()] + '!', 'gold'); } lastLv = G.level(); renderMenuBoard(); }
}
let menuKey = '';
function renderMenuBoard() { const m = G.menu(), k = m.join(','); if (k === menuKey) return; menuKey = k; const mt = Wd.W_MenuBoard.material; if (mt.map) mt.map.dispose(); mt.map = menuTex(m); mt.emissiveMap = mt.map; mt.emissive.set(0x505050); mt.needsUpdate = true; }
// başların üstündə: müştərinin istədiyi və səbri
function labels() {
  const out = []; camera.getWorldDirection(_f);
  const push = (x, y, z, html, late) => { const dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz); if (d > 13 || (dx * _f.x + dz * _f.z) / Math.max(d, 0.01) < 0.3) return; _v.set(x, y, z).project(camera); if (_v.z > 1 || Math.abs(_v.x) > 1.1 || Math.abs(_v.y) > 1.1) return; out.push([d, `<div class="${late ? 'late' : ''}" style="left:${(_v.x + 1) / 2 * innerWidth}px;top:${(1 - _v.y) / 2 * innerHeight}px">${html}</div>`]); };
  const chips = w => '<div class="w">' + w.map(k => `<span style="background:${IT[k].col};color:${/lat|kap|lim|kru/.test(k) ? '#1a1008' : '#fff'}">${esc(IT[k].n)}</span>`).join('') + '</div>';
  for (const c of S.cu) if (c.s === 1) { const T_ = D.TABLES[c.tb], f = c.t / c.pat; push(T_[0], 1.75, T_[1], chips(c.w) + `<u><s style="width:${f * 100}%"></s></u>`, f < 0.3); }
  S.sh.forEach((o, i) => { if (o.s !== 1) return; const [x, z] = D.shopDoor(D.SHOPS[i]), f = 1 - o.t / G.SHOP_PAT(); push(x, 3.15, z, esc(D.SHOPS[i].n) + chips(o.w) + `<u><s style="width:${f * 100}%"></s></u>`, f < 0.3); });
  out.sort((a, b) => a[0] - b[0]); $('lbl').innerHTML = out.slice(0, 7).map(x => x[1]).join('');
}

/* ---------- kassa planşeti ---------- */
let tab = 'day';
const TABS = [['day', 'Gün'], ['buy', 'Alış'], ['menu', 'Menyu'], ['street', 'Qonşular']];
function openPan(t) { if (t) tab = t; panOpen = true; release(); if (document.pointerLockElement) document.exitPointerLock(); $('pan').hidden = false; renderPan(); }
function closePan() { panOpen = false; $('pan').hidden = true; if (started && !paused && $('dayOv').hidden) lock(); }
const btn = (id, label, ok) => `<button class="buy" data-a="${id}" ${ok ? '' : 'disabled'}>${label}</button>`;
const item = (title, desc, right, cls = '') => `<div class="it ${cls}"><div class="tx"><b>${title}</b><small>${desc}</small></div>${right}</div>`;
function renderPan() {
  $('tabs').innerHTML = TABS.map(([k, n]) => `<button role="tab" data-t="${k}" aria-selected="${k === tab}">${n}</button>`).join('');
  let h = ''; const lv = G.lv();
  if (tab === 'day') {
    const td = S.td;
    h += `<div class="grid2"><div class="card2"><small>Gün ${S.day} · ${S.phase === 'open' ? hhmm(S.clock) : S.phase === 'sum' ? 'bağlıdır' : 'açılmayıb'}</small><b>${money(S.money)} ₼</b></div>
      <div class="card2"><small>Bu gün satış + bahşiş</small><b>${money2(td.earn)} + ${money2(td.tips)}</b></div>
      <div class="card2"><small>Xidmət / itirilən</small><b>${td.served} / ${td.lost}</b></div>
      <div class="card2"><small>Reytinq</small><b style="color:#c8901a">${S.rate.toFixed(1)} ★</b></div></div>`;
    h += `<h3>${D.LEVEL_NAME[G.level()]} · səviyyə ${lv}</h3><p class="note">Hər satılan məhsul təcrübə verir. ${D.LEVELS[G.level() + 1] ? 'Növbəti səviyyəyə ' + (D.LEVELS[G.level() + 1] - S.xp) + ' xidmət qalıb.' : 'Ən yüksək səviyyədəsən.'} Gündəlik icarə: ${D.RENT(lv)} ₼.</p>`;
    if (S.phase !== 'open') h += guest() ? '<p class="note">Günü otaq sahibi açır.</p>' : btn('start', 'Qəhvəxananı aç: gün ' + (S.phase === 'sum' ? S.day + 1 : S.day), true).replace('class="buy"', 'class="buy" style="width:100%;padding:14px;font-size:17px"');
    if (S.sum) { const s = S.sum; h += `<h3>Dünən (gün ${s.day})</h3><p class="note">Satış ${money2(s.earn)} ₼, bahşiş ${money2(s.tips)} ₼, məhsul ${money2(s.cost)} ₼, icarə ${s.rent} ₼. Qazanc: <b>${money2(s.profit)} ₼</b>.</p>`; }
    h += `<p class="note">Ən yaxşı gün: ${money2(S.bestDay)} ₼ · işlənən günlər: ${S.days}</p>`;
  } else if (tab === 'buy') {
    const groups = [['Avadanlıq', ['steamer', 'oven', 'group', 'speed', 'fridge', 'toster']], ['Zal', ['tables', 'terrace', 'cups', 'tray']], ['Məkan', ['helper', 'radio', 'neon', 'paint']]];
    for (const [gname, ks] of groups) {
      h += `<h3>${gname}</h3>`;
      for (const k of ks) {
        const B = D.BUYS[k], i = S.b[k], max = i >= B.max, c = max ? 0 : B.cost(i), need = max ? 0 : B.lv(i);
        const right = max ? '<span class="tag">Alınıb</span>' : lv < need ? `<span class="tag">Səviyyə ${need}</span>` : guest() ? `<span class="tag">${c}₼</span>` : btn('buy:' + k, c + '₼', S.money >= c);
        const cnt = B.max > 1 && B.max < 90 ? ` (${i}/${B.max})` : '';
        h += item(B.n + cnt, B.d, right, max ? 'done' : lv < need ? 'lock' : '');
      }
    }
    if (guest()) h += '<p class="note">Alışı otaq sahibi edir: pul ortaqdır.</p>';
  } else if (tab === 'menu') {
    h += '<p class="note">Qiymətə keyfiyyət və sürətə görə bahşiş əlavə olunur. Hazırlığın xərci pulundan çıxılır.</p>';
    for (const k of D.ITEM_KEYS) {
      const it = IT[k], on = G.menu().includes(k);
      const how = { esp: 'Espresso maşını: dəmlə, yaşılda götür', ame: 'Filtr qabı: bir dəmləmə 8 fincan', lat: 'Espresso + süd köpükləyən, sarı zonada', kap: 'Espresso + süd köpükləyən, narıncı zonada', kru: 'Soba: 8 saniyə, yanmadan götür', lim: 'Soyuducudan hazır', sen: 'Toster: 6 saniyə, yanmadan götür' }[k];
      const why = on ? how : it.lv > lv ? 'Səviyyə ' + it.lv + '-də açılır' : 'Kassadan ' + D.BUYS[it.need].n.toLowerCase() + ' al';
      h += item(`<span style="color:${it.col}">●</span> ${it.n}`, why, `<span class="tag">${money2(it.p)} ₼</span>`, on ? '' : 'lock');
    }
  } else if (tab === 'street') {
    const n = D.SHOPS_AT[G.level()];
    h += `<p class="note">Qonşular qapıdan zəng vurub sifariş verir. İndi ${n} dükan sifariş edir, səviyyə artdıqca hamısı. Boş fincanları qapılarının ağzından yığ.</p>`;
    D.SHOPS.forEach((sh, i) => { const o = S.sh[i]; h += item(`<span style="color:${sh.col}">●</span> ${sh.n}`, sh.who + (i >= n ? ' · hələ sifariş vermir' : o.s === 1 ? ' · istəyir: ' + wantsLine(o.w) : o.d ? ' · qapıda ' + o.d + ' boş fincan' : ''), '', i >= n ? 'lock' : ''); });
  }
  $('pBody').innerHTML = h;
}
function panAction(a) {
  if (guest()) return;
  if (a === 'start') { G.act.start(0); closePan(); return; }
  const [k, key] = a.split(':'); if (k === 'buy') { if (!G.act.buy(0, key)) Sfx.nope(); }
  renderPan();
}

/* ---------- gün başlanğıcı və sonu ---------- */
function showDay() {
  if (!started) return;
  const s = S.sum; let h = '';
  if (S.phase === 'sum' && s) {
    const row = (n, v, cls = '') => `<tr class="${cls}"><td>${n}</td><td class="${v < 0 ? 'neg' : ''}">${money2(v)} ₼</td></tr>`;
    h = `<h2>Gün ${s.day} bitdi</h2><p class="lead">${s.served} məhsul satıldı, ${s.lost} müştəri narazı getdi. Reytinq ${s.rate.toFixed(1)} ★.</p>
      <table class="sumT">${row('Satış', s.earn)}${row('Bahşiş', s.tips)}${row('Məhsul xərci', -s.cost)}${row('İcarə', -s.rent)}<tr class="tot"><td>Qazanc</td><td class="${s.profit < 0 ? 'neg' : 'pos'}">${money2(s.profit)} ₼</td></tr></table>`;
  } else h = `<h2>Gün ${S.day}</h2><p class="lead">Qəhvəxana hələ bağlıdır. Kassadan yeni avadanlıq ala bilərsən. Açanda 08:00-dan 20:00-dək müştərilər gələcək.</p>`;
  h += guest() ? '<p class="lead">Otaq sahibi növbəti günü açacaq.</p><button id="dK">Kassaya bax</button>' : `<button class="pri" id="dGo">Qəhvəxananı aç${S.phase === 'sum' ? ': gün ' + (S.day + 1) : ''}</button><button id="dK">Əvvəl kassaya bax</button>`;
  $('dayBody').innerHTML = h; $('dayOv').hidden = false; release(); if (document.pointerLockElement) document.exitPointerLock();
  const go = $('dGo'); if (go) go.onclick = () => { Sfx.wake(); G.act.start(0); };
  $('dK').onclick = () => { $('dayOv').hidden = true; openPan('buy'); };
}
function closeDay() { $('dayOv').hidden = true; if (started && !paused && !panOpen) lock(); }
function report() { if (guest()) return; try { if (window.TNT) TNT.report('kofe', { result: S.sum && S.sum.profit > 0 ? 'win' : 'lose', mode: N.on && N.seats.filter(Boolean).length > 1 ? 'online' : 'bot', level: G.lv() }); } catch (x) { /* ayrıca */ } }

/* ---------- onlayn ---------- */
let RG = null, snapT = 0, stT = 0, flushT = 0;
const OK_F = new Set(['use', 'wash', 'serve', 'deliver', 'collect', 'sweep']);
const OK_ST = new Set(['group', 'steamer', 'pot', 'oven', 'toster', 'fridge', 'sink', 'trash', 'shelf', 'table', 'shop']);
const SEATC = ['#2f8fd8', '#e0553a', '#3ab86a', '#d9a520'];
const packS = () => JSON.stringify(S, (k, v) => typeof v === 'number' ? Math.round(v * 100) / 100 : v);
const okArg = v => typeof v === 'number' ? isFinite(v) && Math.abs(v) < 1e7 : typeof v === 'string' ? v.length < 12 : false;
function hostRun(i, f, a) {
  if (!OK_F.has(f) || !Array.isArray(a) || a.length > 3 || !a.every(okArg)) return;
  if ((f === 'use' || f === 'collect') && !OK_ST.has(a[0])) return;
  if (f === 'wash' && a[0] > 0.6) return; if (f === 'sweep' && a[1] > 0.6) return;
  try { G.act[f](i, ...a); } catch (e) { console.warn('qonaq əməli', f, e); }
  snapT = 0;              // cavab tez getsin
}
function takeSnap(js) {
  let s; try { s = JSON.parse(js); } catch (e) { return; }
  if (!s || typeof s.money !== 'number' || !Array.isArray(s.tr)) return;
  if (!RG) { RG = Sim.create(s); RG.S.tr = s.tr; G = RG; S = RG.S; resetWorld(); return; }
  for (const k of Object.keys(s)) RG.S[k] = s[k];
}
function resetWorld() { tablesKey = ''; menuKey = ''; vm.key = '-'; lastLv = -1; for (const o of ents.guests.values()) scene.remove(o); ents.guests.clear(); for (const o of ents.items.values()) scene.remove(o); ents.items.clear(); setColliders(); }
function backHome() {
  RG = null;
  if (own && G !== own.G) { G = own.G; S = own.S; resetWorld(); }
  for (const i of [...remotes.keys()]) dropRemote(i);
  $('dayOv').hidden = true; if (started && S.phase !== 'open') showDay();
}
const remotes = new Map();
function nameTag(t, col) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = 'rgba(26,18,10,.75)'; g.beginPath(); g.roundRect(4, 8, 248, 48, 18); g.fill();
  g.fillStyle = col; g.beginPath(); g.arc(30, 32, 9, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.font = '700 28px Rubik, Arial, sans-serif'; g.textBaseline = 'middle'; g.fillText(t.slice(0, 14), 48, 33);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthTest: false, transparent: true })); sp.scale.set(1.3, 0.33, 1); sp.renderOrder = 5; return sp;
}
function remote(i) {
  let r = remotes.get(i); if (r) return r;
  const col = SEATC[i] || '#888', o = person(500 + i * 13, i % (H.LOOKS.length - 1));
  const tray = clone('VTray'); tray.position.set(0, 1.02 / o.scale.y, 0.42 / o.scale.y); tray.scale.setScalar(1.1); o.add(tray);
  const seat_ = N.seats[i]; const tag = nameTag(seat_ ? seat_.name : 'Oyunçu', col); tag.position.y = 2.05; o.add(tag);
  r = { o, tray, tag, x: 0, z: 0, yaw: 0, tx: 0, tz: 0, tyaw: 0, seen: 0, name: seat_ ? seat_.name : '', key: '', items: [] };
  remotes.set(i, r); return r;
}
function dropRemote(i) { const r = remotes.get(i); if (r) { scene.remove(r.o); remotes.delete(i); } }
function syncRemotes(dt, t) {
  for (const [i, r] of remotes) {
    if (!N.on || !N.seats[i] || i === N.me) { dropRemote(i); continue; }
    if (N.seats[i].name !== r.name) { r.o.remove(r.tag); r.tag = nameTag(N.seats[i].name, SEATC[i]); r.tag.position.y = 2.05; r.o.add(r.tag); r.name = N.seats[i].name; }
    const k = ease(12, dt), ox = r.x, oz = r.z;
    r.x += (r.tx - r.x) * k; r.z += (r.tz - r.z) * k;
    let d = r.tyaw - r.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); r.yaw += d * k;
    const mv = Math.hypot(r.x - ox, r.z - oz) / Math.max(dt, 1e-3);
    r.o.position.set(r.x, 0, r.z); r.o.rotation.y = r.yaw + PI; pose(r.o, mv > 0.3 ? 'walkcarry' : 'carry', t);
    const Tr = S.tr[i] || [], key = Tr.map(x => x[0]).join(',');
    if (key !== r.key) { r.items.forEach(o => r.tray.remove(o)); r.items = Tr.map((x, j) => { const o = itemMesh(x[0]); const s = SLOT[j] || [0, 0]; o.position.set(s[0], 0.02, s[1]); r.tray.add(o); return o; }); r.key = key; }
  }
}
function net(dt) {
  if (!N.on) return;
  stT -= dt; if (stT <= 0) { stT = 0.08; N.state([+me.x.toFixed(2), +me.z.toFixed(2), +me.yaw.toFixed(2), +me.pitch.toFixed(2), trayN(), 0, 0]); }
  if (!N.host) return;
  snapT -= dt; if (snapT <= 0) { snapT = 0.2; N.flow({ k: 'S', s: packS() }); }
}
Object.assign(N.hooks, {
  state: (i, a) => { const r = remote(i); r.tx = a[0]; r.tz = a[1]; r.tyaw = a[2]; if (!r.seen) { r.seen = 1; r.x = a[0]; r.z = a[1]; r.yaw = a[2]; } },
  ask: (m, i) => {
    if (!N.host || !S) return;
    if (m.q === 'full') N.to(i, { k: 'S', s: packS() });
    else if (m.q === 'a') hostRun(i, String(m.f), m.a);
  },
  world: m => {
    if (m.k === 'S' && typeof m.s === 'string' && m.s.length < 200000) takeSnap(m.s);
    else if (m.k === 'e' && Array.isArray(m.e) && RG && m.e.length < 80) m.e.forEach(e => { if (Array.isArray(e) && e.length < 6) onEvent(e); });
  },
  seat: (k, nm, i) => {
    if (k === 'again') { toast('Əlaqə kəsildi, yenidən qoşulur…', 'bad'); return; }
    toast(nm + (k === 'joined' ? ' qəhvəxanaya gəldi' : k === 'left' ? ' oyundan çıxdı' : ' ilə əlaqə itdi'), k === 'joined' ? 'gold' : '');
    if (k !== 'joined') dropRemote(i);
    roomUI();
  },
  room: fresh => {
    if (fresh) { try { if (window.TNT && TNT.room) TNT.room('#' + N.code, true); } catch (e) { /* ayrıca */ } }
    if (fresh && !N.host) { backHome(); N.ask({ q: 'full' }); }
    roomUI(); if (fresh) roomStat(N.host ? 'Otaq hazırdır. Linki və ya kodu dostlarına göndər. Səsli söhbət otaqda özü açılır.' : 'Dostunun qəhvəxanasına qoşuldun. Səsli söhbət özü açılır.');
  },
  end: (why, was) => {
    backHome(); roomUI();
    const t = { nohost: 'Bu kodla otaq tapılmadı.', full: 'Otaq doludur: 4 nəfər oynayır.', closed: 'Otaq sahibi otağı bağladı. Öz qəhvəxanana qayıtdın.', gone: 'Əlaqə kəsildi. Öz qəhvəxanana qayıtdın.', error: 'Qoşulmaq alınmadı.' }[why] || '';
    roomStat(t, true); if (was && t) toast(t, 'bad');
  },
  status: k => roomStat({ wait: 'Qoşulur…', nolib: 'Onlayn modul yüklənmədi. İnterneti yoxla.', badcode: 'Kod 5 simvoldan ibarətdir.', error: 'Otaq yaradılmadı. Yenidən cəhd et.' }[k] || '', k && k !== 'wait')
});
function who() { try { const u = window.parent !== window && window.parent.TNTMe && window.parent.TNTMe(); if (u && u.nick) return String(u.nick); } catch (e) { /* ayrıca */ } return 'Barmen'; }
function roomStat(t, err) { const e = $('rStat'); if (e) { e.textContent = t || ''; e.className = err ? 'err' : ''; } }
function roomUI() {
  if (!$('roomBox')) return;
  $('roomBox').hidden = !N.on; $('setup').hidden = N.on;
  if (N.on) { $('codeBig').textContent = N.code; $('seats').innerHTML = [0, 1, 2, 3].map(i => { const s = N.seats[i]; return `<li class="${s ? '' : 'e'}"><i style="background:${SEATC[i]}"></i>${s ? esc(s.name) + (i === N.me ? ' (sən)' : i === 0 ? ' (sahib)' : '') : 'Boş yer'}</li>`; }).join(''); }
}
function setupRoom() {
  $('bNew').onclick = () => { Sfx.wake(); N.create && N.create(who()); };
  $('bJoin').onclick = () => { Sfx.wake(); N.join && N.join($('code').value, who()); };
  $('code').onkeydown = e => { if (e.key === 'Enter') $('bJoin').click(); };
  $('copyL').onclick = () => { const u = location.href.split('#')[0].split('?')[0] + '?otaq=' + N.code; try { navigator.clipboard.writeText(u).then(() => toast('Link kopyalandı'), () => toast('Kod: ' + N.code)); } catch (e) { toast('Kod: ' + N.code); } };
  $('rLeave').onclick = () => { N.leave(); backHome(); roomUI(); roomStat(''); };
  roomUI();
  const q = new URLSearchParams(location.search).get('otaq') || decodeURIComponent(location.hash.slice(1)); const code = String(q || '').replace(/^#/, '').toUpperCase();
  if (/^[A-Z0-9]{5}$/.test(code)) { $('code').value = code; const t0 = Date.now(), go = () => { let p = null; try { p = window.parent !== window && window.parent.TNTMe && window.parent.TNTMe(); } catch (e) { /* ayrıca */ } if (p || window.parent === window || Date.now() - t0 > 2500) N.join(code, who()); else setTimeout(go, 200); }; go(); }
}

/* ---------- idarəetmə: klaviatura, siçan, toxunma ---------- */
let useT = 0;
function press() { if (!inp.use) { inp.use = true; useT = 0; } }
function setupInput() {
  addEventListener('keydown', e => {
    if (e.code === 'Tab') { e.preventDefault(); if (started) panOpen ? closePan() : openPan(); return; }
    if (e.code === 'Escape') { if (panOpen) closePan(); return; }
    if (paused || panOpen) return;
    keys[e.code] = 1; axes();
    if (e.code === 'KeyE' || e.code === 'Space') { press(); e.preventDefault(); }
    if (e.code === 'KeyQ' && !e.repeat) doAct('use', 'trash', 0);
  });
  addEventListener('keyup', e => { keys[e.code] = 0; axes(); if (e.code === 'KeyE' || e.code === 'Space') inp.use = false; });
  canvas.addEventListener('mousedown', e => { if (TOUCH) return; Sfx.wake(); if (!started || paused || panOpen || !$('dayOv').hidden) return; if (!document.pointerLockElement) { lock(); return; } if (e.button === 0) press(); });
  addEventListener('mouseup', () => { if (!TOUCH) inp.use = false; });
  addEventListener('mousemove', e => { if (!started || paused || panOpen || TOUCH) return; if (document.pointerLockElement === canvas) look(clamp(e.movementX, -250, 250), clamp(e.movementY, -250, 250)); });
  document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement !== canvas && started && !paused && !panOpen && !TOUCH && $('dlg').hidden && $('dayOv').hidden) { release(); showMenu(); } });
  const sk = { id: null, x: 0, y: 0 }, lk = { id: null, x: 0, y: 0 };
  canvas.addEventListener('pointerdown', e => {
    if (!TOUCH) return; Sfx.wake(); if (paused || panOpen) return;
    if (e.clientX < innerWidth * 0.42 && sk.id === null) { sk.id = e.pointerId; sk.x = e.clientX; sk.y = e.clientY; const s = $('stick'); s.hidden = false; s.style.left = sk.x + 'px'; s.style.top = sk.y + 'px'; s.firstElementChild.style.transform = ''; }
    else if (lk.id === null) { lk.id = e.pointerId; lk.x = e.clientX; lk.y = e.clientY; }
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerId === sk.id) { let dx = e.clientX - sk.x, dy = e.clientY - sk.y; const l = Math.hypot(dx, dy), m = 55; if (l > m) { dx *= m / l; dy *= m / l; } inp.x = dx / m; inp.y = -dy / m; $('stick').firstElementChild.style.transform = `translate(${dx}px,${dy}px)`; }
    if (e.pointerId === lk.id) { look((e.clientX - lk.x) * 1.5, (e.clientY - lk.y) * 1.5); lk.x = e.clientX; lk.y = e.clientY; }
  });
  const up = e => { if (e.pointerId === sk.id) { sk.id = null; inp.x = inp.y = 0; $('stick').hidden = true; } if (e.pointerId === lk.id) lk.id = null; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  const ba = $('bAct');
  ba.addEventListener('pointerdown', e => { e.preventDefault(); Sfx.wake(); press(); });
  ba.addEventListener('pointerup', () => { inp.use = false; }); ba.addEventListener('pointercancel', () => { inp.use = false; }); ba.addEventListener('pointerleave', () => { inp.use = false; });
  $('bTab').onclick = () => { Sfx.wake(); openPan(); };
  $('bMenu').onclick = () => { release(); if (document.pointerLockElement) document.exitPointerLock(); showMenu(); };
  $('pX').onclick = closePan;
  $('pan').addEventListener('click', e => { if (e.target === $('pan')) closePan(); const t = e.target.closest('[data-t]'); if (t) { tab = t.dataset.t; renderPan(); } const a = e.target.closest('[data-a]'); if (a && !a.disabled) panAction(a.dataset.a); });
}

/* ---------- menyu ---------- */
function showMenu() {
  paused = true; $('menu').hidden = false; $('hud').hidden = true; $('dayOv').hidden = true; Sfx.water(false);
  $('go').textContent = started ? 'Davam et' : (S && S.days > 0 ? 'Qəhvəxanaya qayıt' : 'Qəhvəxanaya gir');
  $('snd').textContent = SV.snd ? 'Səs: açıq' : 'Səs: bağlı'; $('qual').textContent = HI ? 'Qrafika: yüksək' : 'Qrafika: sürətli';
  $('stat').textContent = guest() ? 'Dostunun qəhvəxanasındasan' : S && S.days > 0 ? `Gün ${S.day} · ${D.LEVEL_NAME[G.level()]} · ${money(S.money)} ₼ · ${S.rate.toFixed(1)} ★` : '';
  roomUI(); $('sens').value = SV.sens;
}
function setupMenu() {
  $('go').onclick = () => { Sfx.wake(); Sfx.radio(true); $('menu').hidden = true; $('hud').hidden = false; paused = false; started = true; if (S.phase !== 'open') showDay(); else lock(); };
  $('snd').onclick = () => { Sfx.set(!SV.snd); showMenu(); };
  $('qual').onclick = () => { SV.q = HI ? 'lo' : 'hi'; saveSV(); save(); location.reload(); };
  $('help').onclick = () => { const h = $('how'); h.hidden = !h.hidden; $('help').setAttribute('aria-expanded', String(!h.hidden)); };
  $('sens').oninput = e => { SV.sens = +e.target.value; saveSV(); };
  $('reset').onclick = () => {
    $('dBody').innerHTML = '<h2>Qəhvəxananı sıfırdan başlayaq?</h2><p class="lead">Pul, səviyyə və alınan avadanlıq silinəcək.</p><button class="pri" id="rY">Bəli, sıfırla</button><button id="rN">Xeyr</button>';
    $('dlg').hidden = false; $('rN').onclick = () => { $('dlg').hidden = true; };
    $('rY').onclick = () => { try { localStorage.removeItem(KEY); } catch (e) { /* bağlı */ } location.reload(); };
  };
}

/* ---------- yaddaş ---------- */
function save() { if (!S || (own && G !== own.G)) return; try { localStorage.setItem(KEY, JSON.stringify({ n: Math.round(played), at: Date.now(), d: JSON.stringify(G.save()) })); } catch (e) { /* dolu */ } }
addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
window.TNTLeave = save;

/* ---------- ipucları ---------- */
function tutor() {
  if (S.phase !== 'open' || guest()) return;
  const Tr = S.tr[seat()] || [], lv = G.lv();
  if (S.xp === 0 && !Tr.length && S.grp[0].s === 0) hint('Piştaxtanın sağından keç, espresso maşınına yaxınlaş və bas.');
  else if (S.grp.some(g => g.s === 2) && !Tr.length) hint('Yaşıl işıq yanıb: fincanı götür, yoxsa qəhvə acılaşır.');
  else if (Tr.some(x => x[0] !== 'd') && S.xp < 3) hint('Müştəriyə yaxınlaş, başının üstündəki istəyə bax və ver.');
  else if (S.cups <= 2 && S.tb.some(t => t.d > 0)) hint('Fincan az qalıb: masalardan boşları yığ, yuyucuya qoy və yu.');
  else if (S.sh.some(s => s.s === 1) && S.xp < 20) hint('Qonşu dükan zəng vurub: sağdakı siyahıya bax, sifarişi qapısına apar.');
  else if (lv >= 2 && !S.b.steamer && S.money >= 140) hint('Kassada süd köpükləyən al: latte satmaq olar.');
  else if (S.sh.some(s => s.d > 0) && S.cups <= 3) hint('Qonşuların qapısında boş fincanlar qalıb: yığıb gətir.');
  else if (S.sp.length) hint('Döşəmədə ləkə var: reytinqi aşağı salır, sil.');
}

/* ---------- əsas dövrə ---------- */
const timer = new Timer();
let hudT = 0, saveT = 0, panT = 0, tutT = 8, perfT = 0, perfN = 0, perfS = 0, T0 = 0, lblT = 0;
function adapt(dt) {
  perfS += dt; perfN++; perfT += dt; if (perfT < 2) return;
  const avg = perfS / perfN; perfT = perfS = perfN = 0; let np = pr;
  if (avg > 1 / 38 && pr > 0.75) np = Math.max(0.75, pr - 0.25); else if (avg < 1 / 57 && pr < PR_MAX) np = Math.min(PR_MAX, pr + 0.25);
  if (np !== pr) { pr = np; renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight); composer.setPixelRatio(pr); composer.setSize(innerWidth, innerHeight); }
}
function frame() {
  timer.update(); const dt = clamp(timer.getDelta(), 0, 0.1); T0 += dt;
  if (!paused && !document.hidden) adapt(dt);
  if (S && !guest() && (!paused || (N.on && N.host))) { G.tick(dt); if (!paused) played += dt; }
  if (S) {
    events();
    syncTables(); move(dt);
    camera.position.set(me.x, 1.66 + (Math.hypot(inp.x, inp.y) > 0.1 && !paused ? Math.sin(me.bob * 2) * 0.025 : 0), me.z);
    camera.rotation.set(me.pitch, me.yaw, 0, 'YXZ');
    vmCam.position.copy(camera.position); vmCam.quaternion.copy(camera.quaternion);
    sun.position.set(me.x, 0, me.z).addScaledVector(SUN0, 60); sun.target.position.set(me.x, 0, me.z); sun.target.updateMatrixWorld();
    syncStations(T0, dt); syncCustomers(T0); syncTableItems(); syncKeepers(T0); syncRemotes(dt, T0); syncAir(T0, dt); net(dt);
    let holding = false;
    if (!paused && !panOpen && $('dayOv').hidden) {
      target = findTarget(); const p = promptFor(target);
      $('cross').classList.toggle('on', !!p && !p[2]);
      if (p) { $('prompt').hidden = false; $('promptT').textContent = p[0]; $('bActT').textContent = p[1]; $('bAct').classList.toggle('off', !!p[2]); }
      else { $('prompt').hidden = true; $('bActT').textContent = '—'; $('bAct').classList.add('off'); }
      // köpük göstəricisi yaxından
      const g = target && target.st === 'steamer' && S.b.steamer && S.stm.s === 1;
      $('gauge').hidden = !g; if (g) gaugeHud(S.stm.f);
      if (inp.use && target && p && !p[2]) {
        if (holdKind(target)) { hold(target, dt); holding = true; }
        else { useT -= dt; if (useT <= 0) { act(target); useT = 0.45; } }
      }
    } else { target = null; }
    if (!holding) { Sfx.water(false); if (holdAcc > 0 && guest()) { N.ask({ q: 'a', f: target && target.kind === 'sweep' ? 'sweep' : 'wash', a: target && target.kind === 'sweep' ? [target.id, +(holdAcc * 0.8).toFixed(2)] : [+holdAcc.toFixed(2)] }); } holdAcc = 0; }
    syncViewModel(dt, T0); fx.update(dt);
    hudT -= dt; if (hudT <= 0) { hudT = 0.15; hud(); }
    lblT -= dt; if (lblT <= 0) { lblT = 0.05; if (!paused) labels(); else $('lbl').innerHTML = ''; }
    if (panOpen) { panT -= dt; if (panT <= 0) { panT = 1; renderPan(); } }
    hintT -= dt; if (hintT <= 0) $('hint').classList.remove('on');
    tutT -= dt; if (tutT <= 0 && started && !paused) { tutT = 18; tutor(); }
    saveT -= dt; if (saveT <= 0) { saveT = 5; save(); }
  }
  composer.render();
}
let gaugeBuilt = false;
function gaugeHud(f) {
  const b = $('gBar'), X = v => clamp(v / 1.2, 0, 1) * 100 + '%', lv = G.lv();
  if (!gaugeBuilt) { gaugeBuilt = true; b.innerHTML = `<span style="left:${X(D.FOAM.lat[0])};width:calc(${X(D.FOAM.lat[1])} - ${X(D.FOAM.lat[0])});background:#e8c040"></span><span style="left:${X(D.FOAM.kap[0])};width:calc(${X(D.FOAM.kap[1])} - ${X(D.FOAM.kap[0])});background:#e07a30"></span><span style="left:${X(D.FOAM.burn)};right:0;background:#c0302a"></span><em></em>`; }
  b.querySelector('em').style.left = X(f);
  $('gT').textContent = f >= D.FOAM.burn ? 'Süd yanır!' : f >= D.FOAM.kap[0] ? (lv >= IT.kap.lv ? 'Kapuçino' : 'Latte (kapuçino səviyyə 3-də)') : f >= D.FOAM.lat[0] ? 'Latte' : 'Süd köpüklənir…';
}

/* ---------- başla ---------- */
async function start() {
  setupInput(); setupMenu();
  try { await load(); } catch (e) { console.error(e); $('ldT').textContent = 'Fayllar yüklənmədi. İnterneti yoxlayıb səhifəni yeniləyin.'; return; }
  setupProtos();
  const saved = readSave();
  G = Sim.create(saved); S = G.S; own = { G, S };
  buildWorld(); buildKeepers(); setupViewModel(); fx.init(); setColliders(); syncTables();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { menuKey = ''; renderMenuBoard(); Wd.W_CafeSign.material.map = signTex('QƏHVƏ KÜÇƏSİ', 'espresso · latte · kruassan', '#2a1a10', '#f2d9a8'); });
  renderMenuBoard();
  timer.connect && timer.connect(document);
  renderer.setAnimationLoop(frame);
  $('load').hidden = true;
  showMenu(); setupRoom();
}
start();
