/* GÖL QURUDANLAR — qrafika, birinci şəxs idarəetmə, səs, interfeys, onlayn otaq.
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

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const PI = Math.PI;
const TOUCH = matchMedia('(pointer:coarse)').matches || ('ontouchstart' in window && innerWidth < 1000);
document.body.classList.toggle('touch', TOUCH);
const V = '?v=3';
const money = v => Math.floor(v).toLocaleString('az').replace(/\u00a0/g, ' ');
const lit = v => v >= 10000 ? (v / 1000).toFixed(v >= 100000 ? 0 : 1).replace('.', ',') + ' min L' : Math.round(v).toLocaleString('az').replace(/\u00a0/g, ' ') + ' L';
const mmss = t => { t = Math.max(0, Math.floor(t)); const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = t % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0'); };

/* ---------- ayarlar və yaddaş ---------- */
const SKEY = 'gol-set', KEY = 'gol-1';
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
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 1200);
scene.add(camera);
const vmScene = new THREE.Scene(), vmCam = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.02, 20);
vmScene.add(vmCam);
function fitFov() {
  const a = innerWidth / innerHeight, hf = 64 * PI / 180;
  const v = a >= 1 ? 70 : clamp(2 * Math.atan(Math.tan(hf / 2) / a) * 180 / PI, 70, 88);
  for (const c of [camera, vmCam]) { c.aspect = a; c.fov = v; c.updateProjectionMatrix(); }
}
fitFov();
const FOG = new THREE.Color(0xc8d2d4);
scene.fog = new THREE.FogExp2(FOG.clone(), 0.0055);
const hemi = new THREE.HemisphereLight(0xdbe6ff, 0x5a5236, 0.7); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffdcb0, 2.7);
const SUN0 = new THREE.Vector3(Math.cos(120 * PI / 180 + PI / 2) * Math.cos(13 * PI / 180), Math.sin(13 * PI / 180) + 0.22, -Math.sin(120 * PI / 180 + PI / 2) * Math.cos(13 * PI / 180)).normalize();   // Blender səhnəsindəki səhər günəşi (bir az hündür)
sun.castShadow = true; sun.shadow.mapSize.set(HI ? 2048 : 1024, HI ? 2048 : 1024);
Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 160 });
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04; sun.shadow.radius = 3;
scene.add(sun, sun.target);
const vmHemi = new THREE.HemisphereLight(0xdbe6ff, 0x5a5236, 0.8), vmSun = new THREE.DirectionalLight(0xffdcb0, 2.4); vmSun.position.copy(SUN0).multiplyScalar(10);
vmScene.add(vmHemi, vmSun);
window.GL = { renderer, scene, camera };
let composer = null, bloom = null;
function makeComposer() {
  const rt = new THREE.WebGLRenderTarget(innerWidth * pr, innerHeight * pr, { samples: HI ? 4 : 0, type: THREE.HalfFloatType });
  composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const vp = new RenderPass(vmScene, vmCam); vp.clear = false; vp.clearDepth = true; composer.addPass(vp);
  bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), HI ? 0.5 : 0.35, 0.45, 0.92); composer.addPass(bloom);
  composer.addPass(new OutputPass());
}
makeComposer();
addEventListener('resize', () => { fitFov(); renderer.setSize(innerWidth, innerHeight); composer.setPixelRatio(pr); composer.setSize(innerWidth, innerHeight); });

/* ---------- yükləmə ---------- */
const prog = {};
const NLOAD = 16;
const bar = () => { const v = Object.values(prog); $('ldB').style.width = Math.round(v.reduce((a, b) => a + b, 0) / NLOAD * 100) + '%'; };
const gl = new GLTFLoader(), tl = new THREE.TextureLoader();
const loadGLB = (u, k) => new Promise((res, rej) => gl.load(u + V, g => { prog[k] = 1; bar(); res(g); }, x => { if (x.total) { prog[k] = x.loaded / x.total; bar(); } }, rej));
const loadTex = (u, k, srgb = true, rep = true) => new Promise((res, rej) => tl.load(u + V, t => {
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; }
  prog[k] = 1; bar(); res(t);
}, undefined, rej));
let propsG, T = {};
async function load() {
  const A = 'assets/';
  const list = [
    loadGLB(A + 'props.glb', 'p'),
    loadTex(A + 'grass.jpg', 'g1'), loadTex(A + 'grass_n.jpg', 'g2', false), loadTex(A + 'sludge.jpg', 'm1'), loadTex(A + 'sludge_n.jpg', 'm2', false),
    loadTex(A + 'clay.jpg', 'c1'), loadTex(A + 'clay_n.jpg', 'c2', false), loadTex(A + 'sand.jpg', 's1'), loadTex(A + 'sand_n.jpg', 's2', false),
    loadTex(A + 'water_n.jpg', 'w', false), loadTex(A + 'env.jpg', 'e', true, false), loadTex(A + 'sky.jpg', 'k', true, false),
    loadTex(A + 'splash.png', 'sp', true, false), loadTex(A + 'mudfx.png', 'mf', true, false), loadTex(A + 'mist.png', 'mi', true, false)
  ];
  const r = await Promise.all(list);
  [propsG, T.grass, T.grassN, T.mud, T.mudN, T.clay, T.clayN, T.sand, T.sandN, T.waterN, T.env, T.sky, T.splash, T.mudfx, T.mist] = r;
  prog.f = 1; bar();
}

/* ---------- prototiplər ---------- */
const P = {};
function setupProtos() {
  for (const o of [...propsG.scene.children]) { o.position.set(0, 0, 0); P[o.name] = o; }
  propsG.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (o.material && o.material.name === 'M_Glass') { o.material.transparent = true; o.material.opacity = 0.4; o.material.depthWrite = false; } } });
}
const part = (root, n) => root.getObjectByName(n);
function clone(name, tint) {
  const o = P[name].clone(true);
  if (tint) o.traverse(m => { if (m.isMesh && m.material && m.material.name === 'M_Paint') { m.material = m.material.clone(); m.material.color.set(tint); } });
  return o;
}
function makeInst(name, max) {
  const root = P[name], meshes = [], tmp = new THREE.Matrix4();
  root.updateMatrixWorld(true);
  root.traverse(o => {
    if (!o.isMesh) return;
    const m = new THREE.InstancedMesh(o.geometry, o.material, max);
    m.count = 0; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
    m.userData.local = tmp.copy(root.matrixWorld).invert().multiply(o.matrixWorld).clone();
    meshes.push(m); scene.add(m);
  });
  const M = new THREE.Matrix4();
  return { meshes, set(i, mat) { for (const m of meshes) { M.multiplyMatrices(mat, m.userData.local); m.setMatrixAt(i, M); } }, done(n) { for (const m of meshes) { m.count = n; m.instanceMatrix.needsUpdate = true; } } };
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
const mat4 = (x, y, z, ry, sx = 1, sy = sx, sz = sx) => { _e.set(0, ry, 0); _q.setFromEuler(_e); return _m.compose(_v.set(x, y, z), _q, _s.set(sx, sy, sz)); };

/* ---------- mətnli lövhə (canvas tekstura) ---------- */
function signTex(lines, w = 1024, h = 280, bg = '#f2ead8') {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach(([t, sz, col], i) => { g.fillStyle = col || '#1a3a4a'; g.font = `900 ${sz}px Rubik, Arial, sans-serif`; g.fillText(t, w / 2, h * (i + 0.5) / lines.length); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; return t;
}

/* ---------- oyun vəziyyəti ---------- */
const F = D.field();
let G, S, A;              // Sim, state, actions (qonaq olanda otaq sahibinin nüsxəsi)
let own = null;
const UQ = D.SL_MAX / 250;

/* ---------- ərazi: dəyişən göl yatağı + ətraf təpələr, bir splat şeyderi ilə ---------- */
const terrainU = { tG: { value: null }, tGn: { value: null }, tM: { value: null }, tMn: { value: null }, tC: { value: null }, tCn: { value: null }, tS: { value: null }, tSn: { value: null } };
function splatMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, terrainU);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aSl; attribute float aWet; attribute float aE;\nvarying float vSl; varying float vWet; varying float vE; varying vec3 vWP; varying vec3 vWN;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvSl = aSl; vWet = aWet; vE = aE; vWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D tG, tGn, tM, tMn, tC, tCn, tS, tSn;
varying float vSl; varying float vWet; varying float vE; varying vec3 vWP; varying vec3 vWN;
float wLake, wMud, wShore, wWet;`)
      .replace('#include <map_fragment>', `
vec2 tuv = vWP.xz * 0.33;
wLake = smoothstep(1.02, 0.97, vE);
wShore = smoothstep(0.9, 0.97, vE) * (1.0 - smoothstep(1.02, 1.12, vE));
wMud = smoothstep(0.008, 0.05, vSl) * wLake;
wWet = vWet * wLake;
vec3 cG = texture2D(tG, tuv * 0.8).rgb, cS = texture2D(tS, tuv).rgb, cM = texture2D(tM, tuv * 0.7).rgb, cC = texture2D(tC, tuv * 0.45).rgb;
float far = smoothstep(18.0, 60.0, length(vWP.xz - cameraPosition.xz));
cG = mix(cG, texture2D(tG, tuv * 0.11).rgb, far * 0.6);
vec3 base = mix(cG, cS, wShore);
base = mix(base, mix(cC, cS, 0.15), wLake * (1.0 - wMud) * (1.0 - wShore * 0.6));
base = mix(base, cM, wMud);
base *= mix(1.0, 0.5, wWet * (1.0 - wMud * 0.3));
diffuseColor.rgb *= base;`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(mix(0.92, 0.42, wMud), 0.22, wWet * 0.8);`)
      .replace('#include <normal_fragment_maps>', `{
vec3 nG = texture2D(tGn, tuv * 0.8).xyz * 2.0 - 1.0, nS = texture2D(tSn, tuv).xyz * 2.0 - 1.0, nM = texture2D(tMn, tuv * 0.7).xyz * 2.0 - 1.0, nC = texture2D(tCn, tuv * 0.45).xyz * 2.0 - 1.0;
vec3 nt = mix(mix(nG, nS, wShore), mix(nC, nM, wMud), wLake * (1.0 - wShore * 0.6));
vec3 nw = normalize(vWN + vec3(nt.x, 0.0, -nt.y) * 0.8 * (1.0 - wWet * 0.5));
normal = normalize((viewMatrix * vec4(nw, 0.0)).xyz);
}`);
  };
  return m;
}
let lake = null, outer = null;
function buildTerrain() {
  // dəyişən göl yatağı: 121×121 nöqtə, hər nöqtənin öz lil qalınlığı
  const N = F.N, n = N * N, pos = new Float32Array(n * 3), sl = new Float32Array(n), wet = new Float32Array(n), ee = new Float32Array(n), idx = [];
  for (let k = 0; k < n; k++) { const i = k % N, j = Math.floor(k / N); pos[k * 3] = F.X0 + i * F.D; pos[k * 3 + 2] = F.Z0 + j * F.D; ee[k] = F.e[k]; wet[k] = 1; }
  for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const k = j * N + i; idx.push(k, k + N, k + 1, k + 1, k + N, k + N + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSl', new THREE.BufferAttribute(sl, 1)); g.setAttribute('aWet', new THREE.BufferAttribute(wet, 1)); g.setAttribute('aE', new THREE.BufferAttribute(ee, 1));
  g.setIndex(idx);
  lake = new THREE.Mesh(g, splatMaterial()); lake.receiveShadow = true; lake.castShadow = false; lake.frustumCulled = false; scene.add(lake);
  // ətraf təpələr: 240 m, 2 m addım; gölün altında bir az aşağı endirilir ki, göl yatağı ilə toqquşmasın
  const M = 121, S2 = 2, X0 = -120, m = M * M, p2 = new Float32Array(m * 3), e2 = new Float32Array(m), z2 = new Float32Array(m), w2 = new Float32Array(m), id2 = [];
  for (let k = 0; k < m; k++) {
    const x = X0 + (k % M) * S2, z = X0 + Math.floor(k / M) * S2, inside = Math.abs(x) < 47.5 && Math.abs(z) < 47.5;
    p2[k * 3] = x; p2[k * 3 + 1] = D.rock(x, z) - (inside ? 0.6 : 0); p2[k * 3 + 2] = z; e2[k] = D.ell(x, z);
  }
  for (let j = 0; j < M - 1; j++) for (let i = 0; i < M - 1; i++) { const k = j * M + i; id2.push(k, k + M, k + 1, k + 1, k + M, k + M + 1); }
  const g2 = new THREE.BufferGeometry();
  g2.setAttribute('position', new THREE.BufferAttribute(p2, 3)); g2.setAttribute('aSl', new THREE.BufferAttribute(z2, 1)); g2.setAttribute('aWet', new THREE.BufferAttribute(w2, 1)); g2.setAttribute('aE', new THREE.BufferAttribute(e2, 1));
  g2.setIndex(id2); g2.computeVertexNormals();
  outer = new THREE.Mesh(g2, lake.material); outer.receiveShadow = true; scene.add(outer);
}
const rDirty = new Set(), nDirty = new Set();
let terrT = 0, normT = 0, needNorm = true;
function syncTerrain(all) {
  const g = lake.geometry, pos = g.attributes.position.array, sa = g.attributes.aSl.array;
  const keys = all ? null : [...rDirty]; rDirty.clear();
  const upd = k => { pos[k * 3 + 1] = F.rock[k] + G.sl[k]; sa[k] = G.sl[k]; };
  if (all) for (let k = 0; k < F.rock.length; k++) upd(k); else for (const k of keys) upd(k);
  if (all || keys.length) { g.attributes.position.needsUpdate = true; g.attributes.aSl.needsUpdate = true; needNorm = true; bedDirty = true; }
}
function dryTerrain(dt) {
  // sudan çıxan yer əvvəl yaş və parıltılı olur, 80 saniyədə quruyub çatlayır
  const wa = lake.geometry.attributes.aWet.array; let ch = false;
  for (let k = 0; k < wa.length; k++) {
    if (!F.lake[k]) continue; const b = F.rock[k] + G.sl[k], w = G.wl(k);
    const t = w > b - 0.02 ? 1 : Math.max(0, wa[k] - dt / 80); if (t !== wa[k]) { wa[k] = t; ch = true; }
  }
  if (ch) lake.geometry.attributes.aWet.needsUpdate = true;
}

/* ---------- su: ümumi qat və 4 hövzə, öz şeyderi (əks, dərinlik rəngi, sahil köpüyü, duman) ---------- */
let bedTex = null, labTex = null, bedDirty = true, bedT = 0;
const waterU = {
  tN: { value: null }, tBed: { value: null }, tLab: { value: null }, tEnv: { value: null }, uTime: { value: 0 }, uClean: { value: 0 },
  uSun: { value: new THREE.Vector3() }, uSunCol: { value: new THREE.Color(0xffe0b0) }, uFog: { value: FOG.clone() }, uFogD: { value: 0.0055 },
  uGrid: { value: new THREE.Vector4(F.X0, F.Z0, F.D, F.N) }
};
const WATER_VS = `uniform float uLevel; varying vec3 vW;
void main(){ vec4 w = modelMatrix * vec4(position.x, uLevel, position.z, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;   // su səthi səviyyənin hündürlüyündə (əvvəl y=0-da qalırdı, dayaz yerlərdə torpağın altında gizlənirdi)
const WATER_FS = `uniform sampler2D tN, tBed, tLab, tEnv; uniform float uTime, uClean, uLevel, uBasin, uFogD; uniform vec3 uSun, uSunCol, uFog; uniform vec4 uGrid;
varying vec3 vW;
void main(){
  vec2 g = ((vW.xz - uGrid.xy) / uGrid.z + 0.5) / uGrid.w;
  float bed = texture2D(tBed, g).r - 10.0, depth = uLevel - bed;
  if (depth <= 0.0 || g.x < 0.0 || g.y < 0.0 || g.x > 1.0 || g.y > 1.0) discard;
  float lab = texture2D(tLab, g).r * 255.0;
  if (lab > 200.0) discard;
  if (uBasin >= 0.0 && abs(lab - uBasin) > 0.5) discard;
  vec3 n1 = texture2D(tN, vW.xz * 0.07 + vec2(uTime * 0.011, uTime * 0.006)).xyz * 2.0 - 1.0;
  vec3 n2 = texture2D(tN, vW.xz * 0.19 - vec2(uTime * 0.017, -uTime * 0.012)).xyz * 2.0 - 1.0;
  vec3 n = normalize(vec3(n1.x + n2.x * 0.7, 5.0, -(n1.y + n2.y * 0.7)));
  vec3 Vd = normalize(cameraPosition - vW);
  float fres = 0.02 + 0.98 * pow(1.0 - max(dot(n, Vd), 0.0), 5.0);
  vec3 R = reflect(-Vd, n); R.y = abs(R.y);
  vec2 ruv = vec2(atan(R.z, R.x) / 6.2831853 + 0.5, asin(clamp(R.y, -1.0, 1.0)) / 3.14159265 + 0.5);
  vec3 refl = texture2D(tEnv, ruv).rgb;
  vec3 deep = mix(vec3(0.05, 0.17, 0.16), vec3(0.03, 0.17, 0.23), uClean);        // göl rəngi: dayaz yerdə də su kimi görünsün (əvvəl qəhvəyi idi, lil kimi görünürdü)
  vec3 shallow = mix(vec3(0.13, 0.27, 0.23), vec3(0.15, 0.36, 0.38), uClean);
  float dk = 1.0 - exp(-depth * (2.6 - uClean * 1.2));
  vec3 body = mix(shallow, deep, dk);
  float spec = pow(max(dot(R, uSun), 0.0), 240.0) * 4.0;
  vec3 col = mix(body, refl, 0.3 + fres * 0.6) + uSunCol * spec;
  float foamN = texture2D(tN, vW.xz * 0.6 + uTime * 0.04).z;
  float foam = (1.0 - smoothstep(0.0, 0.09, depth)) * smoothstep(0.55, 0.9, foamN + 0.3);
  col = mix(col, vec3(0.82, 0.8, 0.7), foam * 0.55);
  float alpha = clamp(0.78 + dk * 0.3 + fres * 0.3, 0.0, 1.0) * smoothstep(0.0, 0.05, depth);
  float fd = length(vW - cameraPosition); float ff = 1.0 - exp(-uFogD * uFogD * fd * fd);
  col = mix(col, uFog, ff);
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const waters = [];
function buildWater() {
  const N = F.N;
  const lab = new Uint8Array(N * N); for (let k = 0; k < N * N; k++) lab[k] = F.lake[k] ? F.label[k] : 255;
  labTex = new THREE.DataTexture(lab, N, N, THREE.RedFormat, THREE.UnsignedByteType); labTex.magFilter = labTex.minFilter = THREE.NearestFilter; labTex.unpackAlignment = 1; labTex.needsUpdate = true;
  bedTex = new THREE.DataTexture(new Uint16Array(N * N), N, N, THREE.RedFormat, THREE.HalfFloatType); bedTex.magFilter = bedTex.minFilter = THREE.LinearFilter; bedTex.unpackAlignment = 1; bedTex.needsUpdate = true;
  Object.assign(waterU.tN, { value: T.waterN }); waterU.tBed.value = bedTex; waterU.tLab.value = labTex; waterU.tEnv.value = T.env;
  const mk = (basin, x0, x1, z0, z1) => {
    const u = Object.assign({}, waterU, { uLevel: { value: 0 }, uBasin: { value: basin } });
    const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: WATER_VS, fragmentShader: WATER_FS, transparent: true, depthWrite: true });
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, 1, 1); g.rotateX(-PI / 2); g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const o = new THREE.Mesh(g, m); o.renderOrder = 2; o.frustumCulled = false; scene.add(o); waters.push(o); return o;
  };
  mk(-1, -46, 46, -42, 42);
  D.BASINS.forEach((b, i) => mk(i, b.c[0] - b.r * 1.35, b.c[0] + b.r * 1.35, b.c[1] - b.r * 1.35, b.c[1] + b.r * 1.35));
}
function syncBed() {
  const a = bedTex.image.data; for (let k = 0; k < a.length; k++) a[k] = THREE.DataUtils.toHalfFloat(F.rock[k] + G.sl[k] + 10.0);   // +10: həmişə müsbət
  bedTex.needsUpdate = true; bedDirty = false;
}
let refill = 0;      // oyunun sonu: göl təmiz su ilə dolur (0..1)
function syncWater(dt) {
  waterU.uTime.value += dt;
  waterU.uSun.value.copy(SUN0); waterU.uFog.value.copy(scene.fog.color); waterU.uFogD.value = scene.fog.density;
  const top = S.top > 0.01, L = G.L;
  waters[0].visible = top || refill > 0; waters[0].material.uniforms.uLevel.value = refill > 0 ? D.CREST + (D.LTOP - D.CREST) * refill : L.top;
  for (let i = 0; i < 4; i++) { const w = waters[i + 1]; w.visible = !top && S.b[i] > 0.01 || refill > 0; w.material.uniforms.uLevel.value = refill > 0 ? Math.max(L.b[i], D.CREST * 0 + L.b[i] + (D.CREST - L.b[i]) * clamp(refill * 3, 0, 1)) : L.b[i]; }
  waterU.uClean.value = refill > 0 ? clamp(refill * 1.4, 0, 1) : 0;
}

/* ---------- səma, mühit işığı, duman kartları ---------- */
let mist = [];
function buildSky() {
  const pm = new THREE.PMREMGenerator(renderer); T.env.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = pm.fromEquirectangular(T.env).texture; scene.environmentIntensity = 0.55; pm.dispose();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 40, 20), new THREE.MeshBasicMaterial({ map: T.sky, side: THREE.BackSide, fog: false, depthWrite: false }));
  sky.rotation.y = -PI / 2; sky.renderOrder = -1; scene.add(sky);
  vmScene.environment = scene.environment; vmScene.environmentIntensity = 0.7;   // əldəki metal alətlər qara görünməsin
  sun.position.copy(SUN0).multiplyScalar(80);
  // səhər dumanı: Blender-də həcmli səpilmədən çəkilmiş duman şəkli, su üstündə yavaş sürünən kartlar
  const mm = new THREE.SpriteMaterial({ map: T.mist, transparent: true, depthWrite: false, opacity: 0.35, color: 0xf4f1ea, fog: true });
  const r = D.rng(99);
  for (let i = 0; i < (HI ? 16 : 10); i++) {
    const s = new THREE.Sprite(mm.clone()); const a = r() * 6.28, e = Math.sqrt(r()) * 0.9;
    const o = { s, x: Math.cos(a) * D.LAKE.rx * e, z: Math.sin(a) * D.LAKE.rz * e, vx: 0.15 + r() * 0.25, vz: (r() - 0.5) * 0.15, sz: 6 + r() * 6, op: 0.08 + r() * 0.1 };
    s.scale.set(o.sz, o.sz * 0.25, 1); scene.add(s); mist.push(o);
  }
}
function syncMist(dt) {
  const L = S.top > 0.01 ? G.L.top : null;
  for (const o of mist) {
    o.x += o.vx * dt; o.z += o.vz * dt; if (o.x > D.LAKE.rx) o.x -= D.LAKE.rx * 2;
    const k = G.cell(o.x, o.z), w = wlv(k), b = G.height(o.x, o.z), y = Math.max(w, b) + 0.35;
    o.s.position.set(o.x, y, o.z);
    const d = Math.hypot(o.x - me.x, o.z - me.z); o.s.material.opacity = o.op * clamp((d - 8) / 14, 0, 1) * clamp((70 - d) / 30, 0, 1) * (L !== null || w > b ? 1 : 0.45) * (1 - refill * 0.6);
  }
}

/* ---------- statik obyektlər, tapıntılar, gəmi və maşın ---------- */
const ents = { pieces: [], inlets: [], finds: {}, glints: [], fish: new Map(), pumps: [], crawlers: [], lamps: [] };
const colliders = [];
function buildStatic() {
  const put = (name, x, z, ry = 0, y = null) => { const o = clone(name); o.position.set(x, y === null ? D.rock(x, z) : y, z); o.rotation.y = ry; scene.add(o); return o; };
  const Pp = D.PLACES;
  const st = put('Station', Pp.station[0], Pp.station[1], 0);
  const sign = part(st, 'Station_Sign'); if (sign) { sign.material = new THREE.MeshStandardMaterial({ map: signTex([['NASOS STANSİYASI', 96], ['Su 0,5₼/L   ·   Lil 1,5₼/L', 62, '#1f7fa8']]), roughness: 0.7 }); }
  colliders.push({ box: [Pp.station[0] - 3.5, Pp.station[0] + 3.6, Pp.station[1] - 2.7, Pp.station[1] + 2.7] }, { c: [Pp.station[0] - 2.2, Pp.station[1] - 3.6, 0.9] }, { c: [Pp.station[0] + 2.9, Pp.station[1] - 2.9, 0.75] });
  put('Intake', Pp.intake[0], Pp.intake[1], 0);
  put('FishTank', Pp.fishTank[0], Pp.fishTank[1], 0.3); colliders.push({ c: [Pp.fishTank[0], Pp.fishTank[1], 1.25] });
  put('Dock', Pp.dock[0], Pp.dock[1], 0, 0.9);
  put('Bench', -2.5, -44, 0);
  Pp.inlets.forEach((p, i) => {
    const o = put('Inlet', p[0], p[1], Math.atan2(-p[0], -p[1]));
    const l = part(o, 'Inlet_Lamp'); if (l) { l.material = l.material.clone(); } ents.inlets.push({ o, l, i });
    colliders.push({ c: [p[0], p[1], 0.55] });
  });
  Pp.pieces.forEach((p, i) => {
    const y = D.rock(p.p[0], p.p[1]) + (p.k === 'Wreck' ? -0.35 : p.k === 'OldCar' ? -0.15 : 0.0);
    const o = put(p.k, p.p[0], p.p[1], p.ry, y); ents.pieces.push({ o, i, p });
  });
  // qamışlar, ağaclar, daşlar, evlər, fənərlər: bir növ = bir çəkiliş (InstancedMesh)
  const sc = D.scatter();
  const inst = (list, names) => {
    names.forEach((nm, v) => {
      const L = list.filter(q => q[4] === v); if (!L.length || !P[nm]) return; const I = makeInst(nm, L.length);
      L.forEach((q, i) => I.set(i, mat4(q[0], D.rock(q[0], q[1]) - (nm.startsWith('Rock') ? 0.15 : 0), q[1], q[2], q[3]))); I.done(L.length);
    });
  };
  inst(sc.reed, ['Reed1', 'Reed2', 'Reed3']); inst(sc.willow, ['Willow1', 'Willow2']); inst(sc.poplar, ['Poplar1', 'Poplar2']);
  inst(sc.rock, ['Rock1', 'Rock2']); inst(sc.house, ['House1', 'House2']); inst(sc.lamp, ['LampPost']);
  sc.willow.concat(sc.poplar).forEach(q => colliders.push({ c: [q[0], q[1], 0.45] }));
  sc.house.forEach(q => colliders.push({ c: [q[0], q[1], 5.2] }));
  // tapıntılar: lilin altında, torpağın öz hündürlüyündə: lil götürüləndə özü görünür
  for (const kind of ['coin', 'amph', 'chest']) {
    const nm = { coin: 'Coins', amph: 'Amphora', chest: 'Chest' }[kind], L = G.C.finds.filter(f => f.kind === kind);
    ents.finds[kind] = { I: makeInst(nm, L.length), L };
  }
  syncFinds();
  // parıltı: açılmış tapıntının üstündə
  const gm = new THREE.SpriteMaterial({ map: glintTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xfff0b0 });
  for (let i = 0; i < 16; i++) { const s = new THREE.Sprite(gm); s.visible = false; scene.add(s); ents.glints.push(s); }
}
function glintTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.15, 'rgba(255,240,180,.8)'); gr.addColorStop(1, 'rgba(255,220,120,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 3; g.beginPath(); g.moveTo(64, 4); g.lineTo(64, 124); g.moveTo(4, 64); g.lineTo(124, 64); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function syncFinds() {
  for (const kind in ents.finds) {
    const { I, L } = ents.finds[kind];
    L.forEach((f, i) => { const y = F.rock[f.k] + (kind === 'coin' ? 0.01 : 0); I.set(i, S.found[f.id] ? mat4(0, -50, 0, 0, 0.001) : mat4(f.x, y, f.z, f.ry, kind === 'coin' ? 1.2 : 1)); });
    I.done(L.length);
  }
}
let revealT = 0, revealed = [];
function syncReveal(dt) {
  revealT -= dt; if (revealT > 0) return; revealT = 0.4;
  revealed = G.C.finds.filter(f => !S.found[f.id] && Math.hypot(f.x - me.x, f.z - me.z) < 40 && G.revealed(f));
  ents.glints.forEach((s, i) => { const f = revealed[i]; s.visible = !!f; if (f) { s.position.set(f.x, F.rock[f.k] + 0.45, f.z); s.userData.f = f; } });
}
function animGlints(t) { ents.glints.forEach((s, i) => { if (s.visible) { const k = 0.5 + 0.5 * Math.sin(t * 5 + i); s.scale.setScalar(0.5 + k * 0.5); s.material.rotation = t; } }); }
function syncInlets(t) { ents.inlets.forEach(e => { if (e.l) { e.l.visible = !!S.pipes[e.i]; if (e.l.material.emissiveIntensity !== undefined) e.l.material.emissiveIntensity = 2 + Math.sin(t * 3 + e.i) * 1.5; } }); }

/* ---------- balıqlar, üzən nasoslar, lil robotları ---------- */
function syncFish(t) {
  const seen = new Set();
  for (const f of S.fish) {
    seen.add(f.id); let e = ents.fish.get(f.id);
    if (!e) { const o = clone('Fish'); o.scale.setScalar(1.3); scene.add(o); e = { o, tail: part(o, 'Fish_Tail'), ph: Math.random() * 6 }; ents.fish.set(f.id, e); }
    const y = G.height(f.x, f.z), flop = Math.max(0, Math.sin(t * 2.2 + e.ph)) ** 6;
    e.o.position.set(f.x, y + 0.02 + flop * 0.25, f.z); e.o.rotation.set(0, e.ph + t * 0.1, PI / 2 * (1 - flop * 0.4));
    if (e.tail) e.tail.rotation.z = Math.sin(t * 14 + e.ph) * 0.6 * (0.3 + flop);
  }
  for (const [id, e] of ents.fish) if (!seen.has(id)) { scene.remove(e.o); ents.fish.delete(id); }
}
function syncBots(t, dt) {
  const plan = G.pumpPlan();
  while (ents.pumps.length < plan.length) { const o = clone('Pump'); scene.add(o); ents.pumps.push({ o, lamp: part(o, 'Pump_Lamp'), x: 0, z: 0, seen: 0 }); }
  ents.pumps.forEach((e, i) => {
    const p = plan[i]; e.o.visible = !!p; if (!p) return;
    const k = ease(0.6, dt); if (!e.seen) { e.x = p[0]; e.z = p[1]; e.seen = 1; } e.x += (p[0] - e.x) * k; e.z += (p[1] - e.z) * k;
    const kk = G.cell(e.x, e.z), w = wlv(kk), b = G.height(e.x, e.z), y = Math.max(w - 0.12, b);
    e.o.position.set(e.x, y + Math.sin(t * 1.7 + i) * 0.03, e.z); e.o.rotation.set(Math.sin(t * 1.3 + i) * 0.03, i * 1.3 + t * 0.05, Math.cos(t * 1.1 + i) * 0.03);
    if (e.lamp) e.lamp.visible = Math.sin(t * 4 + i) > -0.3;
  });
  while (ents.crawlers.length < S.crawl.length) { const o = clone('Crawler'); scene.add(o); ents.crawlers.push({ o, sc: part(o, 'Crawler_Scoop'), x: 0, z: 0, h: 0, seen: 0 }); }
  ents.crawlers.forEach((e, i) => {
    const c = S.crawl[i]; e.o.visible = !!c; if (!c) return;
    const k = ease(guest() ? 4 : 20, dt); if (!e.seen) { e.x = c.x; e.z = c.z; e.seen = 1; } e.x += (c.x - e.x) * k; e.z += (c.z - e.z) * k;
    let d = (c.h || 0) - e.h; d = Math.atan2(Math.sin(d), Math.cos(d)); e.h += d * ease(5, dt);
    e.o.position.set(e.x, G.height(e.x, e.z), e.z); e.o.rotation.y = e.h + PI;
    if (e.sc) e.sc.rotation.x = Math.sin(t * 5 + i) * 0.25;
  });
}

/* ---------- hissəciklər: su şırnağı, sıçrayış, lil topaları ---------- */
const fx = (() => {
  const drops = [], bursts = [];
  let ready = false;
  function init() {
    const dc = document.createElement('canvas'); dc.width = dc.height = 32; const g = dc.getContext('2d'); const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
    const dt = new THREE.CanvasTexture(dc); dt.colorSpace = THREE.SRGBColorSpace;
    const dm = new THREE.SpriteMaterial({ map: dt, transparent: true, depthWrite: false, color: 0xcfe8ff });
    const mm = new THREE.SpriteMaterial({ map: dt, transparent: true, depthWrite: false, color: 0x5a4226 });
    for (let i = 0; i < (HI ? 140 : 80); i++) { const s = new THREE.Sprite(i % 2 ? dm : mm); s.visible = false; scene.add(s); drops.push({ s, t: 9, life: 1, mud: i % 2 === 0 }); }
    for (let i = 0; i < 14; i++) {
      const tx = (i % 2 ? T.splash : T.mudfx).clone(); tx.repeat.set(0.25, 0.25); tx.needsUpdate = true;
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false })); s.visible = false; scene.add(s); bursts.push({ s, t: 9, life: 0.7, mud: i % 2 === 0 });
    }
    ready = true;
  }
  const take = (arr, mud) => { let b = null; for (const p of arr) { if (p.mud !== mud) continue; if (p.t >= p.life) return p; if (!b || p.t / p.life > b.t / b.life) b = p; } return b; };
  return {
    init,
    stream(from, to, mud, n) {
      if (!ready) return;
      for (let i = 0; i < n; i++) { const p = take(drops, mud); Object.assign(p, { t: 0, life: 0.35 + Math.random() * 0.25, ax: from.x + (Math.random() - 0.5) * 0.5, ay: from.y + Math.random() * 0.15, az: from.z + (Math.random() - 0.5) * 0.5, bx: to.x, by: to.y, bz: to.z, sz: mud ? 0.09 : 0.07 }); p.s.visible = true; }
    },
    burst(x, y, z, mud, size = 1) { if (!ready) return; const p = take(bursts, mud); Object.assign(p, { t: 0, life: 0.65, x, y, z, sz: size }); p.s.visible = true; },
    update(dt) {
      if (!ready) return;
      for (const p of drops) {
        if (p.t >= p.life) { p.s.visible = false; continue; }
        p.t += dt; const k = Math.min(1, p.t / p.life), e = k * k;
        p.s.position.set(p.ax + (p.bx - p.ax) * e, p.ay + (p.by - p.ay) * e + Math.sin(k * PI) * 0.35, p.az + (p.bz - p.az) * e);
        p.s.scale.setScalar(p.sz * (1 - k * 0.6)); p.s.material.opacity = 1;
      }
      for (const p of bursts) {
        if (p.t >= p.life) { p.s.visible = false; continue; }
        p.t += dt; const k = p.t / p.life, f = Math.min(15, Math.floor(k * 16));
        p.s.position.set(p.x, p.y + 0.35 * p.sz, p.z); p.s.scale.setScalar(1.1 * p.sz);
        p.s.material.map.offset.set((f % 4) * 0.25, 0.75 - Math.floor(f / 4) * 0.25);
      }
    }
  };
})();

/* ---------- səs (sintez, fayl yoxdur) ---------- */
const Sfx = (() => {
  let AC = null, out = null, nb = null, suck = null;
  function wake() {
    if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)(); out = AC.createGain(); out.gain.value = SV.snd ? 0.6 : 0; out.connect(AC.destination);
      nb = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      // sorma səsi: daim işləyən küy, gücü alətə görə açılır
      const s = AC.createBufferSource(); s.buffer = nb; s.loop = true; const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 0.8;
      const lfo = AC.createOscillator(), lg = AC.createGain(); lfo.frequency.value = 7; lg.gain.value = 180; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
      const g = AC.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(out); s.start(); suck = { g, f, lfo };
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
  function ambient() {
    setInterval(() => {
      if (!AC || !SV.snd || document.hidden) return;
      const r = Math.random();
      if (r < 0.35) { const f = 2200 + Math.random() * 1600; for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) tone(f, f * 1.2, 0.08, 'sine', 0.03, i * 0.12); }
      else if (r < 0.5 && S && S.fish && S.fish.length) { tone(300, 180, 0.12, 'sine', 0.05); }
      else if (r < 0.62) { for (let i = 0; i < 2; i++) tone(520 - i * 40, 480 - i * 40, 0.18, 'triangle', 0.025, i * 0.24); }      // qurbağa
    }, 1900);
  }
  return {
    wake,
    set(on) { SV.snd = on; saveSV(); if (out) out.gain.value = on ? 0.6 : 0; },
    suck(v, mud, tier) { if (!suck) return; const t = AC.currentTime; suck.g.gain.setTargetAtTime(v ? 0.16 + tier * 0.025 : 0, t, 0.06); suck.f.frequency.setTargetAtTime(mud ? 320 : 650 + tier * 60, t, 0.1); suck.lfo.frequency.setTargetAtTime(mud ? 3 : 6 + tier, t, 0.1); },
    gulp() { if (!AC) return; tone(180 + Math.random() * 80, 90, 0.12, 'sine', 0.12); },
    pour() { if (!AC) return; noise(1.1, 900, 0.7, 0.22); noise(0.6, 300, 1, 0.18, 0.3); },
    splash() { if (!AC) return; noise(0.35, 1400, 0.6, 0.2); },
    cash() { if (!AC) return; tone(1320, 1320, 0.12, 'triangle', 0.18); tone(1760, 1760, 0.2, 'triangle', 0.16, 0.08); },
    coin() { if (!AC) return; tone(2000, 2400, 0.07, 'triangle', 0.08); },
    find() { if (!AC) return;[880, 1100, 1320, 1760].forEach((f, i) => tone(f, f, 0.18, 'triangle', 0.14, i * 0.08)); },
    buy() { if (!AC) return; tone(660, 660, 0.1, 'square', 0.06); tone(990, 990, 0.16, 'square', 0.06, 0.1); },
    big() { if (!AC) return;[523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.3, 'triangle', 0.16, i * 0.12)); },
    nope() { if (!AC) return; tone(220, 160, 0.18, 'square', 0.06); },
    full() { if (!AC) return; tone(500, 400, 0.15, 'sine', 0.12); tone(500, 400, 0.15, 'sine', 0.12, 0.2); }
  };
})();

/* ---------- oyunçu: birinci şəxs ---------- */
const me = { x: 0, z: -41, y: 0, yaw: PI, pitch: -0.2, bob: 0, use: 0, tw: 0, tm: 0, fish: 0 };     // tw/tm: çəndəki su və lil (litr)
const inp = { x: 0, y: 0, run: 0, use: false };
window.GL.me = me; window.GL.sim = () => G; window.GL.inp = inp; window.GL.dbg = () => ({ target, useOn, refill, panOpen, paused, S });
const keys = {};
let started = false, paused = true, panOpen = false;
function look(dx, dy) { me.yaw -= dx * 0.0023 * SV.sens; me.pitch = clamp(me.pitch - dy * 0.0023 * SV.sens, -1.45, 1.3); }
function axes() { inp.x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0); inp.y = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0); inp.run = keys.ShiftLeft || keys.ShiftRight ? 1 : 0; }
function release() { for (const k in keys) keys[k] = 0; inp.x = inp.y = inp.run = 0; inp.use = false; }
const lock = () => { if (TOUCH) return; try { const r = canvas.requestPointerLock && canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* olmur */ } };
const cap = () => D.TANKS[S.tank];
const wlv = k => k < 0 ? -99 : refill > 0 && F.lake[k] ? Math.max(G.wl(k), D.CREST + (D.LTOP - D.CREST) * refill) : G.wl(k);
const depthAt = (x, z) => { const k = G.cell(x, z); return k < 0 ? 0 : wlv(k) - G.height(x, z); };
function collide(nx, nz) {
  const R = 0.42;
  for (const c of colliders) {
    if (c.c) { const dx = nx - c.c[0], dz = nz - c.c[1], d = Math.hypot(dx, dz), m = c.c[2] + R; if (d < m && d > 1e-4) { nx = c.c[0] + dx / d * m; nz = c.c[1] + dz / d * m; } }
    else { const b = c.box; if (nx > b[0] - R && nx < b[1] + R && nz > b[2] - R && nz < b[3] + R) { const pl = [nx - (b[0] - R), (b[1] + R) - nx, nz - (b[2] - R), (b[3] + R) - nz], k = pl.indexOf(Math.min(...pl)); if (k === 0) nx = b[0] - R; else if (k === 1) nx = b[1] + R; else if (k === 2) nz = b[2] - R; else nz = b[3] + R; } }
  }
  const e = D.ell(nx, nz); if (e > 2.3) { nx *= 2.3 / e; nz *= 2.3 / e; }
  return [nx, nz];
}
function move(dt) {
  me.y = G.height(me.x, me.z);
  if (paused || panOpen) return;
  const l = Math.hypot(inp.x, inp.y); if (l < 0.06) return;
  const dep = depthAt(me.x, me.z), k = G.cell(me.x, me.z), onMud = k >= 0 && G.sl[k] > 0.05 && G.exposed(k);
  const bk = D.BOOTS[S.boots].k;
  let sp = (inp.run || (TOUCH && l > 0.97) ? 5.8 : 3.5) * (TOUCH ? Math.min(1, l) : 1);
  if (dep > 0.25) sp *= Math.min(1, (0.55 + 0.15 * (bk - 1) * 2) * (1 - (dep - 0.25) * 0.4));
  else if (onMud) sp *= Math.min(1, 0.72 * bk);
  const fx_ = inp.x / l, fy = inp.y / l, s = Math.sin(me.yaw), c = Math.cos(me.yaw);
  const vx = (-s * fy + c * fx_) * sp, vz = (-c * fy - s * fx_) * sp;
  let [nx, nz] = collide(me.x + vx * dt, me.z + vz * dt);
  // dərin suya girmək olmaz (1,1 m-dən dərin)
  if (depthAt(nx, nz) > 1.1 && depthAt(nx, nz) > dep) { if (depthAt(nx, me.z) <= 1.1) nz = me.z; else if (depthAt(me.x, nz) <= 1.1) nx = me.x; else { nx = me.x; nz = me.z; } }
  me.x = nx; me.z = nz; me.y = G.height(me.x, me.z);
  me.bob += dt * (inp.run ? 11 : 8) * Math.min(1, sp / 3.5);
}

/* ---------- əldəki alət (görünən model) ---------- */
const TIER_COL = ['#2f7fc0', '#2f7fc0', '#d9402a', '#2fa85a', '#e0a020', '#7a40c8', '#18b8d8'];
let vm = {};
function setupViewModel() {
  const add = (name, pos, rot) => { const o = clone(name); o.position.set(...pos); o.rotation.set(...rot); o.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = false; } }); o.visible = false; vmCam.add(o); return o; };
  vm.bucket = add('VBucket', [0.34, -0.46, -0.78], [0.25, 0.3, 0]); vm.bucket.scale.setScalar(0.62); vm.water = part(vm.bucket, 'VBucket_Water');
  vm.hand = add('VHandPump', [0.34, -0.6, -0.7], [0.3, 0, -0.15]); vm.hand.scale.setScalar(0.8); vm.handle = part(vm.hand, 'VHandPump_Handle');
  vm.noz = add('VNozzle', [0.3, -0.36, -0.55], [0.08, PI + 0.12, 0]);
  vm.nozPaint = []; vm.noz.traverse(m => { if (m.isMesh && m.material && m.material.name === 'M_Paint') { m.material = m.material.clone(); vm.nozPaint.push(m.material); } });
  vm.tier = -1;
}
function syncViewModel(dt, t) {
  if (vm.tier !== S.tool) {
    vm.tier = S.tool; vm.bucket.visible = S.tool === 0; vm.hand.visible = S.tool === 1; vm.noz.visible = S.tool >= 2;
    vm.nozPaint.forEach(m => m.color.set(TIER_COL[S.tool])); const s = 1 + Math.max(0, S.tool - 2) * 0.12; vm.noz.scale.setScalar(s);
  }
  me.use = Math.max(0, Math.min(1, me.use + (useOn ? dt * 6 : -dt * 4)));
  const b = Math.sin(me.bob) * 0.015, b2 = Math.abs(Math.cos(me.bob)) * 0.012, u = me.use;
  if (S.tool === 0) { const dip = u * (0.5 + 0.5 * Math.sin(t * 7)); vm.bucket.position.set(0.34 + b, -0.46 + b2 - dip * 0.16, -0.78 - dip * 0.1); vm.bucket.rotation.set(0.25 + dip * 0.9, 0.3, 0); if (vm.water) { const f = me.tw + me.tm > 0 ? Math.min(1, (me.tw + me.tm) / cap()) : 0; vm.water.visible = f > 0.02; vm.water.position.y = 0.04 + f * 0.24; vm.water.material.color.set(me.tm > me.tw ? 0x4a3a22 : 0x4a7060); } }
  else if (S.tool === 1) { vm.hand.position.set(0.34 + b, -0.6 + b2, -0.7); if (vm.handle) vm.handle.position.y = 0.64 + (u ? (0.5 + 0.5 * Math.sin(t * 9)) * 0.14 : 0.1) - 0.64 + 0.64; }
  else { const j = u * 0.006 * Math.sin(t * 60); vm.noz.position.set(0.3 + b + j, -0.36 + b2 + j, -0.55 + u * 0.04); }
}

/* ---------- hədəf: baxdığın yer (su, lil, qurğu) ---------- */
const _f = new THREE.Vector3();
function aimGround(maxD) {
  // baxış istiqamətində 8 sm addımla: ilk dəfə su səthinə və ya yatağa dəydiyi yer
  camera.getWorldDirection(_f); const o = camera.position; const st = 0.08;
  for (let d = 0.3; d <= maxD; d += st) {
    const x = o.x + _f.x * d, y = o.y + _f.y * d, z = o.z + _f.z * d, k = G.cell(x, z), b = G.height(x, z), w = wlv(k);
    if (y <= Math.max(b, w)) return { x, y: Math.max(b, w), z, k, water: w > b, basin: k >= 0 ? F.label[k] : 0, d };
  }
  return null;
}
function inView(x, y, z, maxD, cone = 0.9) {
  const dx = x - camera.position.x, dy = y - camera.position.y, dz = z - camera.position.z, d = Math.hypot(dx, dy, dz); if (d > maxD) return -1;
  camera.getWorldDirection(_f); const c = (dx * _f.x + dy * _f.y + dz * _f.z) / d; return c > cone ? d : -1;
}
let target = null, useOn = false, useT = 0;
function dumpPoints() { const L = [{ x: D.PLACES.intake[0], z: D.PLACES.intake[1], k: 'intake' }]; D.PLACES.inlets.forEach((p, i) => L.push({ x: p[0], z: p[1], k: 'inlet', i, own: !!S.pipes[i] })); return L; }
function findTarget() {
  const px = me.x, pz = me.z, tank = me.tw + me.tm;
  for (const p of dumpPoints()) {
    const d = Math.hypot(p.x - px, p.z - pz); if (d > 2.6) continue;
    if (p.k === 'inlet' && !p.own) return { kind: 'pipe', i: p.i };
    if (tank > 0.5) return { kind: 'dump', p };
  }
  if (Math.hypot(D.PLACES.fishTank[0] - px, D.PLACES.fishTank[1] - pz) < 2.9 && me.fish > 0) return { kind: 'fishtank' };
  let best = null, bd = 9;
  if (me.fish < D.FISHCAP[S.fcap].n) for (const f of S.fish) { const d = inView(f.x, G.height(f.x, f.z) + 0.1, f.z, 3.2, 0.75); if (d >= 0 && d < bd) { bd = d; best = { kind: 'fish', id: f.id }; } }
  for (const f of revealed) { const d = inView(f.x, F.rock[f.k] + 0.2, f.z, 3.4, 0.75); if (d >= 0 && d < bd) { bd = d; best = { kind: 'find', f }; } }
  if (best) return best;
  for (const e of ents.pieces) { if (S.pieces[e.i]) continue; const d = Math.hypot(e.p.p[0] - px, e.p.p[1] - pz); if (d < (e.p.k === 'Wreck' ? 6.5 : 4) && inView(e.p.p[0], e.o.position.y + 0.5, e.p.p[1], 9, 0.55) >= 0) { const c = G.pieceClean(e.i); if (c.dry) return { kind: 'piece', i: e.i, c }; } }
  const g = aimGround(D.TOOLS[S.tool].reach + 1.68);
  if (g) {
    if (g.water) return { kind: 'suck', g, mud: false };
    if (g.k >= 0 && G.sl[g.k] > 0.004 && G.exposed(g.k)) return { kind: 'suck', g, mud: true };
  }
  return null;
}
function promptFor(t) {
  if (!t) return null;
  const full = me.tw + me.tm >= cap() - 0.01;
  if (t.kind === 'suck') return full ? ['Çən doludur: stansiyaya və ya boruya apar', 'Dolu', true] : t.mud ? ['Basılı saxla: lili sor', 'Lil sor'] : ['Basılı saxla: suyu sor', 'Su sor'];
  if (t.kind === 'dump') return [`Boşalt: ${lit(me.tw + me.tm)} → +${money(me.tw * D.PRICE.w + me.tm * D.PRICE.m)}₼`, 'Boşalt'];
  if (t.kind === 'pipe') { const c = G.cost.pipe(t.i); return [`Boşaltma borusu: ${money(c)}₼`, S.money >= c ? 'Al' : money(c) + '₼', S.money < c]; }
  if (t.kind === 'fishtank') return [`Balıqları çənə burax (${me.fish})`, 'Burax'];
  if (t.kind === 'fish') return ['Balığı götür', 'Götür'];
  if (t.kind === 'find') return [`${D.FIND_KINDS[t.f.kind].n}: götür`, 'Götür'];
  if (t.kind === 'piece') { const p = D.PLACES.pieces[t.i]; return t.c.ok ? [`${p.n}: tap (+${money(p.v)}₼)`, 'Tap'] : [`${p.n}: ətrafındakı lili təmizlə (${Math.round(clamp(1 - (t.c.avg - 0.06) / 0.3, 0, 0.99) * 100)}%)`, 'Lil', true]; }
  return null;
}
const _from = new THREE.Vector3(), _to = new THREE.Vector3();
let gulpT = 0, fullT = 0, burstT = 0;
function useTool(t, dt) {
  // basılı saxlayanda hər kadr: çən dolur, su səviyyəsi enir, lil qatı azalır
  const room = cap() - me.tw - me.tm; if (room <= 0.01) { fullT -= dt; if (fullT <= 0) { fullT = 1.5; Sfx.full(); hint('Çən doludur. Stansiyanın sarı şəbəkəsinə və ya boşaltma borusuna apar.'); } return false; }
  const g = t.g, rate = G.toolRate() * (t.mud ? D.MUD_K : 1) * dt, amt = Math.min(rate, room);
  let got = 0;
  if (t.mud) { got = A.dig(g.x, g.z, D.TOOLS[S.tool].rad, amt); me.tm += got; }
  else { got = A.drain(g.basin, amt); me.tw += got; }
  if (got > 0) {
    if (S.tut < 1) S.tut = 1;
    camera.getWorldDirection(_f); _to.copy(camera.position).addScaledVector(_f, 0.6); _to.y -= 0.3; _from.set(g.x, g.y, g.z);
    fx.stream(_from, _to, t.mud, Math.min(4, 1 + S.tool));
    burstT -= dt; if (burstT <= 0) { burstT = 0.35 - S.tool * 0.03; fx.burst(g.x, g.y, g.z, t.mud, 0.6 + S.tool * 0.15); }
    gulpT -= dt; if (gulpT <= 0) { gulpT = 0.5 + Math.random() * 0.6; Sfx.gulp(); }
  }
  return got > 0;
}
function act(t) {
  if (!t) return false;
  if (t.kind === 'dump') {
    const w = me.tw, m = me.tm; const v = A.dump(w, m); if (v > 0) { me.tw = me.tm = 0; Sfx.pour(); fx.burst(t.p.x, D.rock(t.p.x, t.p.z) + 0.5, t.p.z, false, 1.4); } return true;
  }
  if (t.kind === 'pipe') { if (A.buy('pipe', t.i)) { Sfx.buy(); toast('Boşaltma borusu işləyir: çəni burada da boşalda bilərsən', 'gold'); } else Sfx.nope(); return true; }
  if (t.kind === 'fishtank') { const n = me.fish; const v = A.saveFish(n); if (v) { me.fish = 0; Sfx.splash(); pop('+' + money(v) + '₼', D.PLACES.fishTank[0], 2.4, D.PLACES.fishTank[1]); toast(`${n} balıq xilas edildi`, 'gold'); } return true; }
  if (t.kind === 'fish') { if (A.pickFish(t.id)) { me.fish++; Sfx.splash(); } return true; }
  if (t.kind === 'find') { const v = A.find(t.f.id); if (v) { Sfx.find(); pop('+' + money(v) + '₼', t.f.x, F.rock[t.f.k] + 0.6, t.f.z); syncFinds(); revealT = 0; } return true; }
  if (t.kind === 'piece') { if (t.c.ok) { const v = A.piece(t.i); if (v) { Sfx.big(); } } else Sfx.nope(); return true; }
  return false;
}

/* ---------- interfeys ---------- */
function toast(t, cls) { const d = document.createElement('div'); d.textContent = t; if (cls) d.className = cls; $('toasts').append(d); setTimeout(() => d.remove(), 3400); while ($('toasts').children.length > 3) $('toasts').firstChild.remove(); }
function pop(t, x, y, z) { _v.set(x, y, z).project(camera); if (_v.z > 1) return; const b = document.createElement('b'); b.textContent = t; b.style.left = ((_v.x + 1) / 2 * innerWidth) + 'px'; b.style.top = ((1 - _v.y) / 2 * innerHeight) + 'px'; $('pops').append(b); setTimeout(() => b.remove(), 1300); }
let hintT = 0;
function hint(t) { $('hint').textContent = t; $('hint').classList.add('on'); hintT = 5; }
let lastMoney = -1;
function hud() {
  $('mv').textContent = money(S.money); if (Math.floor(S.money) > lastMoney && lastMoney >= 0) { $('money').classList.remove('up'); void $('money').offsetWidth; $('money').classList.add('up'); } lastMoney = Math.floor(S.money);
  const c = cap(), f = (me.tw + me.tm) / c; $('tkV').textContent = `${lit(me.tw + me.tm)} / ${lit(c)}`;
  $('tkW').style.width = (me.tw / c * 100) + '%'; $('tkM').style.left = (me.tw / c * 100) + '%'; $('tkM').style.width = (me.tm / c * 100) + '%';
  $('tankBox').classList.toggle('full', f >= 0.999);
  const wl = G.waterLeft() / G.waterAll, ml = G.mudLeft();
  $('lkW').textContent = Math.ceil(wl * 100) + '%'; $('lkM').textContent = Math.round((1 - ml) * 100) + '%'; $('lkWB').style.width = (wl * 100) + '%'; $('lkMB').style.width = ((1 - ml) / D.MUD_GOAL * 100) + '%';
  $('clT').textContent = mmss(S.done ? S.doneT : S.t);
  $('fishB').hidden = !me.fish; $('fishV').textContent = me.fish + '/' + D.FISHCAP[S.fcap].n;
  $('gemB').hidden = !S.gems; $('gemV').textContent = S.gems;
}
function label(t) {
  const L = $('lbl'); let h = '';
  if (t && t.kind === 'piece') { const p = D.PLACES.pieces[t.i]; _v.set(p.p[0], ents.pieces[t.i].o.position.y + 2.2, p.p[1]).project(camera); if (_v.z < 1) h = `<div style="left:${(_v.x + 1) / 2 * innerWidth}px;top:${(1 - _v.y) / 2 * innerHeight}px">${p.n}<small>${t.c.ok ? 'Tapmağa hazırdır' : 'Ətrafı lillə örtülüdür'}</small></div>`; }
  L.innerHTML = h;
}

/* ---------- planşet ---------- */
let tab = 'lake';
const TABS = [['lake', 'Göl'], ['tools', 'Alətlər'], ['bots', 'Robotlar'], ['pipes', 'Borular']];
function openPan(t) { if (t) tab = t; panOpen = true; release(); if (document.pointerLockElement) document.exitPointerLock(); $('pan').hidden = false; renderPan(); }
function closePan() { panOpen = false; $('pan').hidden = true; if (started && !paused) lock(); }
const btn = (id, label, ok) => `<button class="buy" data-a="${id}" ${ok ? '' : 'disabled'}>${label}</button>`;
const item = (title, desc, right, cls = '') => `<div class="it ${cls}"><div class="tx"><b>${title}</b><small>${desc}</small></div>${right}</div>`;
function buyRow(key, title, desc, i) { const c = G.cost[key](i); return item(title, desc, c ? btn(key + (i !== undefined ? ':' + i : ''), money(c) + '₼', S.money >= c) : '<span class="tag">Alınıb</span>', c ? '' : 'done'); }
function renderPan() {
  $('tabs').innerHTML = TABS.map(([k, n]) => `<button data-t="${k}" role="tab" aria-selected="${k === tab}">${n}</button>`).join('');
  let h = '';
  if (tab === 'lake') {
    const wl = G.waterLeft() / G.waterAll, ml = G.mudLeft();
    h += `<div class="grid2"><div class="card2"><b>${Math.ceil(wl * 100)}%</b><small>Gölün suyu qalıb</small></div><div class="card2"><b>${Math.round((1 - ml) * 100)}% / ${Math.round(D.MUD_GOAL * 100)}%</b><small>Lil təmizlənib (hədəf)</small></div>
      <div class="card2"><b>${mmss(S.done ? S.doneT : S.t)}</b><small>Vaxt${S.best ? ' · rekord ' + mmss(S.best) : ''}</small></div><div class="card2"><b>${S.saved}/${G.FISH_ALL}</b><small>Balıq xilas edilib</small></div></div>`;
    h += '<h3>Hövzələr</h3>';
    if (S.top > 0.01) h += `<div class="basin"><b>Bütün göl (bəndlərə qədər)</b><i><u style="width:${S.top / D.TOP_VOL * 100}%"></u></i><span>${lit(S.top)}</span></div>`;
    D.BASINS.forEach((b, i) => { h += `<div class="basin"><b>${b.name}</b><i><u style="width:${S.b[i] / b.vol * 100}%"></u></i><span>${S.b[i] > 0.01 ? lit(S.b[i]) : 'quru'}</span></div>`; });
    const nf = Object.keys(S.found).length;
    h += `<h3>Tapıntılar</h3><p class="note">Lilin altında ${G.C.finds.length} tapıntı var, ${nf} tapılıb. Qiymətli daş: ${S.gems} (alət +${Math.round(S.gems * D.GEM_K * 100)}%).</p>`;
    D.PLACES.pieces.forEach((p, i) => { h += item(p.n, S.pieces[i] ? 'Tapıldı' : `${D.BASINS[p.b].name}: su çəkiləndə ətrafındakı lili təmizlə`, `<span class="tag">${S.pieces[i] ? '✓' : money(p.v) + '₼'}</span>`, S.pieces[i] ? 'done' : ''); });
  } else if (tab === 'tools') {
    const nt = D.TOOLS[S.tool + 1];
    h += `<h3>Alət: ${D.TOOLS[S.tool].n} · ${Math.round(G.toolRate())} L/s · ${D.TOOLS[S.tool].reach} m</h3>`;
    h += nt ? buyRow('tool', nt.n, `${nt.d} ${nt.r} L/s, ${nt.reach} m uzaqdan, lili ${nt.rad} m enində götürür.`) : item('Ən güclü alət səndədir', 'Sandıqlardakı qiymətli daşlar onu daha da gücləndirir.', '<span class="tag">✓</span>', 'done');
    const ntk = D.TANKS[S.tank + 1];
    h += `<h3>Çən: ${lit(cap())}</h3>` + (ntk ? buyRow('tank', 'Böyük çən', `${lit(ntk)} tutur.`) : item('Ən böyük çən', 'Daha böyüyü yoxdur.', '<span class="tag">✓</span>', 'done'));
    const nb = D.BOOTS[S.boots + 1];
    h += `<h3>Geyim: ${D.BOOTS[S.boots].n}</h3>` + (nb ? buyRow('boots', nb.n, `Palçıqda və suda ${Math.round(nb.k * 100)}% sürət.`) : item('Ən yaxşı geyim', 'Palçıq sənə mane olmur.', '<span class="tag">✓</span>', 'done'));
    const nf = D.FISHCAP[S.fcap + 1];
    h += `<h3>Balıq vedrəsi: ${D.FISHCAP[S.fcap].n} balıq</h3>` + (nf ? buyRow('fcap', 'Böyük balıq vedrəsi', `Birdən ${nf.n} balıq daşıyırsan.`) : item('Ən böyük vedrə', `${D.FISHCAP[S.fcap].n} balıq tutur.`, '<span class="tag">✓</span>', 'done'));
  } else if (tab === 'bots') {
    h += `<h3>Üzən nasoslar: ${S.pumps}/${D.PUMP.max}</h3><p class="note">Ən çox su qalan hövzədə üzür, suyu özü stansiyaya vurur: hər biri ${(D.PUMP.r * D.PUMP.lvK[S.plv]).toFixed(1)} L/s. Pulu ortaq kassaya gəlir.</p>`;
    h += G.cost.pump() ? buyRow('pump', 'Üzən nasos', 'Narıncı pontonlu kiçik nasos.') : item('Bütün nasoslar alınıb', '', '<span class="tag">✓</span>', 'done');
    if (S.pumps) h += G.cost.plv() ? buyRow('plv', `Nasos mühərriki ${S.plv + 2}-ci dərəcə`, `Bütün nasoslar ${D.PUMP.lvK[S.plv + 1]}x sürətlə işləyir.`) : item('Nasoslar ən sürətlidir', '', '<span class="tag">✓</span>', 'done');
    h += `<h3>Lil robotları: ${S.crawl.length}/${D.CRAWL.max}</h3><p class="note">Sudan çıxmış lili özü götürür, ən qalın yerləri axtarır: hər biri ${D.CRAWL.r} L/s lil.</p>`;
    h += G.cost.crawl() ? buyRow('crawl', 'Lil robotu', 'Tırtıllı, qabağında kürək.') : item('Bütün robotlar alınıb', '', '<span class="tag">✓</span>', 'done');
  } else if (tab === 'pipes') {
    h += '<p class="note">Boşaltma borusu hövzənin bəndində durur: çəni stansiyaya qədər daşımadan burada boşaldırsan.</p>';
    D.PLACES.inlets.forEach((p, i) => { h += buyRow('pipe', D.BASINS[i].name + ' borusu', 'Bənddə, hövzənin kənarında.', i); });
  }
  $('pBody').innerHTML = h;
}
function panAction(a) {
  const [k, i] = a.split(':'); const ok = A.buy(k, i === undefined ? undefined : +i);
  if (ok) { Sfx.buy(); toast(({ tool: 'Yeni alət: ' + D.TOOLS[S.tool].n, tank: 'Yeni çən: ' + lit(cap()), boots: 'Yeni geyim: ' + D.BOOTS[S.boots].n, fcap: 'Balıq vedrəsi böyüdü', pump: 'Üzən nasos suya buraxıldı', plv: 'Nasoslar sürətləndi', crawl: 'Lil robotu işə başladı', pipe: 'Boşaltma borusu işləyir' })[k] || 'Alındı', 'gold'); }
  else Sfx.nope();
  renderPan();
}

/* ---------- hadisələr (sim → səs, toast) ---------- */
function events() {
  const ev = G.ev.splice(0);
  for (const e of ev) {
    if (e.k === 'cash' && e.v >= 1) { if (!e.bot) { Sfx.cash(); pop('+' + money(e.v) + '₼', D.PLACES.intake[0], 1.8, D.PLACES.intake[1]); } else Sfx.coin(); }
    else if (e.k === 'stage') { Sfx.big(); toast('Bəndlər üzə çıxdı! İndi hər hövzəni ayrıca qurut.', 'gold'); hint('Göl 4 hövzəyə bölündü. Bəndlərin üstündəki lili təmizlə və hövzələrin suyunu sor.'); }
    else if (e.k === 'dry') { Sfx.big(); toast(`${D.BASINS[e.b].name} qurudu!`, 'gold'); report(e.b + 1); }
    else if (e.k === 'fish') { toast(e.g < 4 ? `${D.BASINS[e.g].name}: palçıqda balıqlar çabalayır!` : 'Bəndlərdə balıqlar qaldı: onları çənə apar!'); }
    else if (e.k === 'find' && e.gem) toast('Sandıqda qiymətli daş var! Alət 15% gücləndi.', 'gold');
    else if (e.k === 'find') toast(`Tapıntı: +${money(e.v)}₼`);
    else if (e.k === 'piece') { toast(`${D.PLACES.pieces[e.i].n} tapıldı! +${money(e.v)}₼`, 'gold'); }
    else if (e.k === 'allfish') { Sfx.big(); toast(`Bütün balıqlar xilas edildi! +${money(D.FISH.all)}₼`, 'gold'); }
    else if (e.k === 'done') finish(e.t);
    else if (e.k === 'again') { refill = 0; me.tw = me.tm = me.fish = 0; syncTerrain(true); syncFinds(); }
  }
}
function report(level) { if (guest()) return; try { if (window.TNT) TNT.report('gol', { result: 'win', mode: N.on && N.seats.filter(Boolean).length > 1 ? 'online' : 'bot', level }); } catch (x) { /* ayrıca */ } }
let refillOn = false;
function finish(t) {
  refillOn = true; refill = 0.001; Sfx.big(); report(5);
  setTimeout(() => {
    release(); if (document.pointerLockElement) document.exitPointerLock();
    const best = S.best && S.best === t;
    $('dBody').innerHTML = `<div id="endCard"><h2>Göl təmizləndi!</h2><p class="lead">Kənd camaatı göl təmiz su ilə doldurur, balıqlar evinə qayıdır.</p><div class="big">${mmss(t)}</div>
      <p class="lead" style="text-align:center">${best ? 'Yeni rekord!' : 'Rekord: ' + mmss(S.best)} · Qazanc ${money(S.earned)}₼ · Balıq ${S.saved}/${G.FISH_ALL}</p>
      ${guest() ? '<button class="pri" id="eOk">Bax</button>' : '<button class="pri" id="eAgain">Yenidən başla (daha tez bitir)</button><button id="eOk">Gölə bax</button>'}</div>`;
    $('dlg').hidden = false;
    $('eOk').onclick = () => { $('dlg').hidden = true; if (started && !paused) lock(); };
    const ag = $('eAgain'); if (ag) ag.onclick = () => { $('dlg').hidden = true; A.again(); save(); if (N.on && N.host) sendGrid(); if (started && !paused) lock(); };
  }, 4500);
}

/* ---------- onlayn: 4 nəfərədək bir göldə ----------
   Gölü otağı quran hesablayır (sim.js) və hər 0,4 saniyədə vəziyyəti, lil dəyişikliklərini isə 0,25 saniyədə göndərir.
   Qonaq öz çənini özü idarə edir: sorduğunu əvvəl öz nüsxəsində göstərir, sonra otaq sahibinə göndərir. */
const N = window.GNet || { on: false, host: false, seats: [], hooks: {} };
const guest = () => N.on && !N.host;
let RG = null, Aguest = null, snapT = 0, stT = 0, gridT = 0, digAcc = [], drainAcc = [0, 0, 0, 0, 0], flushT = 0;
const OK_F = new Set(['drain', 'dig', 'dump', 'buy', 'find', 'piece', 'pickFish', 'saveFish']);
const SEATC = ['#2f8fd8', '#e0553a', '#3ab86a', '#d9a520'];
const packS = () => JSON.stringify(S, (k, v) => typeof v === 'number' ? Math.round(v * 1000) / 1000 : v);
const okArg = v => typeof v === 'number' ? isFinite(v) && Math.abs(v) < 1e7 : typeof v === 'string' ? v.length < 12 : false;
function hostRun(i, f, a) {
  if (!OK_F.has(f) || !Array.isArray(a) || a.length > 4 || !a.every(okArg)) return;
  if (f === 'dump' && (a[0] || 0) + (a[1] || 0) > D.TANKS[S.tank] * 1.05) return;
  if (f === 'drain' && a[1] > D.TOOLS[S.tool].r * 3 * (1 + D.GEM_K * S.gems)) return;
  try { G.act[f](...a); } catch (e) { console.warn('qonaq əməli', f, e); }
}
function guestActs() {
  // qonaq: əməli öz nüsxəsində dərhal göstər; su və lil 0,2 saniyəlik paketlərlə getsin
  const P = {};
  for (const f of Object.keys(own.A)) P[f] = (...a) => {
    if (!RG) return 0; let r = 0;
    try { r = RG.act[f](...a); } catch (e) { r = 0; }
    if (!OK_F.has(f) || !r) return r;
    if (f === 'drain') { drainAcc[RG.S.top > 0.01 ? 4 : a[0] | 0] += r; return r; }
    if (f === 'dig') { digAcc.push([a[0], a[1], a[2], r]); return r; }
    N.ask({ q: 'a', f, a }); return r;
  };
  return P;
}
function flushGuest() {
  drainAcc.forEach((v, i) => { if (v > 0) N.ask({ q: 'a', f: 'drain', a: [i === 4 ? 0 : i, +v.toFixed(2)] }); drainAcc[i] = 0; });
  // yaxın lil əməllərini birləşdir
  while (digAcc.length) { const d = digAcc.shift(); let amt = d[3]; for (let j = digAcc.length - 1; j >= 0; j--) { const e = digAcc[j]; if (Math.hypot(e[0] - d[0], e[1] - d[1]) < 0.4) { amt += e[3]; digAcc.splice(j, 1); } } N.ask({ q: 'a', f: 'dig', a: [+d[0].toFixed(2), +d[1].toFixed(2), d[2], +amt.toFixed(2)] }); }
}
function takeSnap(js) {
  let s; try { s = JSON.parse(js); } catch (e) { return; }
  if (!s || !Array.isArray(s.b) || typeof s.money !== 'number') return;
  if (!RG) return;            // əvvəl lil şəbəkəsi gəlməlidir
  const t = RG.S.t; for (const k of Object.keys(s)) RG.S[k] = s[k]; if (Math.abs(RG.S.t - t) < 2) RG.S.t = t;
  RG.levels();
  if (G !== RG) { G = RG; S = RG.S; A = Aguest || (Aguest = guestActs()); resetWorld(); }
}
function takeGrid(g, s) {
  let st = null; try { st = JSON.parse(s); } catch (e) { return; }
  RG = Sim.create(F, st, own.G.C); RG.loadGrid(g); G = RG; S = RG.S; A = Aguest || (Aguest = guestActs()); resetWorld();
}
function sendGrid(i) { const m = { k: 'G', g: G.packGrid(), s: packS() }; if (i === undefined) N.cast(m); else N.to(i, m); }
function resetWorld() { rDirty.clear(); syncTerrain(true); syncFinds(); revealT = 0; for (const e of ents.fish.values()) scene.remove(e.o); ents.fish.clear(); vm.tier = -1; }
function backHome() {
  RG = null; Aguest = null; me.tw = Math.min(me.tw, 0); me.tm = 0;
  if (own && G !== own.G) { G = own.G; S = own.S; A = own.A; resetWorld(); }
  for (const i of [...remotes.keys()]) dropRemote(i);
}
const remotes = new Map();
function nameTag(t, col) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = 'rgba(10,20,26,.7)'; g.beginPath(); g.roundRect(4, 8, 248, 48, 18); g.fill();
  g.fillStyle = col; g.beginPath(); g.arc(30, 32, 9, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.font = '700 28px Rubik, Arial, sans-serif'; g.textBaseline = 'middle'; g.fillText(t.slice(0, 14), 48, 33);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthTest: false, transparent: true })); sp.scale.set(1.6, 0.4, 1); sp.renderOrder = 5; return sp;
}
function remote(i) {
  let r = remotes.get(i); if (r) return r;
  const col = SEATC[i] || '#888', o = new THREE.Group();
  const cloth = new THREE.MeshStandardMaterial({ color: col, roughness: 0.8 }), skin = new THREE.MeshStandardMaterial({ color: 0xd9a37a, roughness: 0.7 });
  const wader = new THREE.MeshStandardMaterial({ color: 0x3a4a30, roughness: 0.6 }), hat = new THREE.MeshStandardMaterial({ color: 0xe8c040, roughness: 0.6 }), tankM = new THREE.MeshStandardMaterial({ color: 0x8aa0a8, metalness: 0.7, roughness: 0.35 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.55, 4, 12), cloth); body.position.y = 1.1;
  const legs = [-0.12, 0.12].map(x => { const l = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.55, 3, 8), wader); l.position.set(x, 0.42, 0); return l; });
  const arms = [-0.33, 0.33].map(x => { const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.45, 3, 8), cloth); a.position.set(x, 1.05, -0.22); a.rotation.x = -1.1; return a; });
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), skin); head.position.y = 1.62;
  const cap_ = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 8, 0, PI * 2, 0, PI / 2), hat); cap_.position.y = 1.66;
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.6, 14), tankM); tank.position.set(0, 1.15, 0.3);
  const noz = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.5, 10), new THREE.MeshStandardMaterial({ color: 0x222222 })); noz.rotation.x = PI / 2; noz.position.set(0.3, 0.9, -0.5);
  o.add(body, ...legs, ...arms, head, cap_, tank, noz); o.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } });
  const seat = N.seats[i]; const tag = nameTag(seat ? seat.name : 'Oyunçu', col); tag.position.y = 2.2; o.add(tag);
  scene.add(o);
  r = { o, legs, noz, tag, x: 0, z: 0, yaw: 0, tx: 0, tz: 0, tyaw: 0, use: 0, seen: 0, ph: 0, name: seat ? seat.name : '', sprayT: 0, aim: null };
  remotes.set(i, r); return r;
}
function dropRemote(i) { const r = remotes.get(i); if (r) { scene.remove(r.o); remotes.delete(i); } }
function syncRemotes(dt) {
  for (const [i, r] of remotes) {
    if (!N.on || !N.seats[i] || i === N.me) { dropRemote(i); continue; }
    if (N.seats[i].name !== r.name) { r.o.remove(r.tag); r.tag = nameTag(N.seats[i].name, SEATC[i]); r.tag.position.y = 2.2; r.o.add(r.tag); r.name = N.seats[i].name; }
    const k = ease(12, dt), ox = r.x, oz = r.z;
    r.x += (r.tx - r.x) * k; r.z += (r.tz - r.z) * k;
    let d = r.tyaw - r.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); r.yaw += d * k;
    const mv = Math.hypot(r.x - ox, r.z - oz) / Math.max(dt, 1e-3); r.ph += dt * (mv > 0.3 ? 9 : 0);
    r.legs[0].rotation.x = Math.sin(r.ph) * 0.5 * (mv > 0.3 ? 1 : 0); r.legs[1].rotation.x = -r.legs[0].rotation.x;
    r.o.position.set(r.x, G.height(r.x, r.z), r.z); r.o.rotation.y = r.yaw;
    if (r.use) { r.sprayT -= dt; if (r.sprayT <= 0) { r.sprayT = 0.08; const fx_ = -Math.sin(r.yaw), fz = -Math.cos(r.yaw), dist = 2.5, ax = r.x + fx_ * dist, az = r.z + fz * dist, k2 = G.cell(ax, az); const y = Math.max(G.height(ax, az), k2 >= 0 ? G.wl(k2) : -99); _from.set(ax, y, az); _to.set(r.x + fx_ * 0.6, G.height(r.x, r.z) + 0.9, r.z + fz * 0.6); fx.stream(_from, _to, r.use === 2, 1); } }
  }
}
function net(dt) {
  if (!N.on) return;
  stT -= dt; if (stT <= 0) { stT = 0.08; N.state([+me.x.toFixed(2), +me.z.toFixed(2), +me.yaw.toFixed(2), +me.pitch.toFixed(2), +((me.tw + me.tm) / cap()).toFixed(2), useOn && target && target.kind === 'suck' ? (target.mud ? 2 : 1) : 0, S.tool]); }
  if (!N.host) { flushT -= dt; if (flushT <= 0) { flushT = 0.2; flushGuest(); } return; }
  snapT -= dt; if (snapT <= 0) { snapT = 0.4; N.flow({ k: 'S', s: packS() }); }
  gridT -= dt; if (gridT <= 0 && nDirty.size) { gridT = 0.25; const out = []; for (const k of nDirty) { out.push(k, Math.round(G.sl[k] / UQ)); nDirty.delete(k); if (out.length > 6000) break; } N.cast({ k: 'g', c: out }); }
}
Object.assign(N.hooks, {
  state: (i, a) => { const r = remote(i); r.tx = a[0]; r.tz = a[1]; r.tyaw = a[2]; r.use = a[5] | 0; if (!r.seen) { r.seen = 1; r.x = a[0]; r.z = a[1]; r.yaw = a[2]; } },
  ask: (m, i) => {
    if (!N.host || !S) return;
    if (m.q === 'full') sendGrid(i);
    else if (m.q === 'a') hostRun(i, String(m.f), m.a);
  },
  world: m => {
    if (m.k === 'S' && typeof m.s === 'string' && m.s.length < 200000) takeSnap(m.s);
    else if (m.k === 'G' && typeof m.g === 'string' && m.g.length < 60000 && typeof m.s === 'string') takeGrid(m.g, m.s);
    else if (m.k === 'g' && Array.isArray(m.c) && RG && m.c.length < 20000) { RG.setCells(m.c); }
  },
  seat: (k, nm, i) => {
    if (k === 'again') { toast('Əlaqə kəsildi, yenidən qoşulur…', 'bad'); return; }
    toast(nm + (k === 'joined' ? ' gölə gəldi' : k === 'left' ? ' oyundan çıxdı' : ' ilə əlaqə itdi'), k === 'joined' ? 'gold' : '');
    if (k !== 'joined') dropRemote(i);
    roomUI();
  },
  room: fresh => {
    if (fresh) { try { if (window.TNT && TNT.room) TNT.room('#' + N.code, true); } catch (e) { /* ayrıca */ } }
    if (fresh && !N.host) { backHome(); N.ask({ q: 'full' }); }
    roomUI(); if (fresh) roomStat(N.host ? 'Otaq hazırdır. Linki və ya kodu dostlarına göndər. Səsli söhbət otaqda özü açılır.' : 'Dostunun gölünə qoşuldun. Səsli söhbət özü açılır.');
  },
  end: (why, was) => {
    backHome(); roomUI();
    const t = { nohost: 'Bu kodla otaq tapılmadı.', full: 'Otaq doludur: 4 nəfər oynayır.', closed: 'Göl sahibi otağı bağladı. Öz gölünə qayıtdın.', gone: 'Əlaqə kəsildi. Öz gölünə qayıtdın.', error: 'Qoşulmaq alınmadı.' }[why] || '';
    roomStat(t, true); if (was && t) toast(t, 'bad');
  },
  status: k => roomStat({ wait: 'Qoşulur…', nolib: 'Onlayn modul yüklənmədi. İnterneti yoxla.', badcode: 'Kod 5 simvoldan ibarətdir.', error: 'Otaq yaradılmadı. Yenidən cəhd et.' }[k] || '', k && k !== 'wait')
});
function who() { try { const u = window.parent !== window && window.parent.TNTMe && window.parent.TNTMe(); if (u && u.nick) return String(u.nick); } catch (e) { /* ayrıca */ } return 'Qurudan'; }
function roomStat(t, err) { const e = $('rStat'); if (e) { e.textContent = t || ''; e.className = err ? 'err' : ''; } }
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function roomUI() {
  if (!$('roomBox')) return;
  $('roomBox').hidden = !N.on; $('setup').hidden = N.on;
  if (N.on) { $('codeBig').textContent = N.code; $('seats').innerHTML = [0, 1, 2, 3].map(i => { const s = N.seats[i]; return `<li class="${s ? '' : 'e'}"><i style="background:${SEATC[i]}"></i>${s ? esc(s.name) + (i === N.me ? ' (sən)' : i === 0 ? ' (göl sahibi)' : '') : 'Boş yer'}</li>`; }).join(''); }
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
function setupInput() {
  addEventListener('keydown', e => {
    if (e.code === 'Tab') { e.preventDefault(); if (started) panOpen ? closePan() : openPan(); return; }
    if (e.code === 'Escape') { if (panOpen) closePan(); return; }
    if (paused || panOpen) return;
    keys[e.code] = 1; axes();
    if (e.code === 'KeyE' || e.code === 'Space') { if (!inp.use) { inp.use = true; useT = 0; } e.preventDefault(); }
  });
  addEventListener('keyup', e => { keys[e.code] = 0; axes(); if (e.code === 'KeyE' || e.code === 'Space') inp.use = false; });
  canvas.addEventListener('mousedown', e => { if (TOUCH) return; Sfx.wake(); if (!started || paused || panOpen) return; if (!document.pointerLockElement) { lock(); return; } if (e.button === 0) { inp.use = true; useT = 0; } });
  addEventListener('mouseup', () => { if (!TOUCH) inp.use = false; });
  addEventListener('mousemove', e => { if (!started || paused || panOpen || TOUCH) return; if (document.pointerLockElement === canvas) look(clamp(e.movementX, -250, 250), clamp(e.movementY, -250, 250)); });
  document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement !== canvas && started && !paused && !panOpen && !TOUCH && $('dlg').hidden) { release(); showMenu(); } });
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
  ba.addEventListener('pointerdown', e => { e.preventDefault(); Sfx.wake(); inp.use = true; useT = 0; });
  ba.addEventListener('pointerup', () => { inp.use = false; }); ba.addEventListener('pointercancel', () => { inp.use = false; }); ba.addEventListener('pointerleave', () => { inp.use = false; });
  $('bTab').onclick = () => { Sfx.wake(); openPan(); };
  $('bMenu').onclick = () => { release(); if (document.pointerLockElement) document.exitPointerLock(); showMenu(); };
  $('pX').onclick = closePan;
  $('pan').addEventListener('click', e => { if (e.target === $('pan')) closePan(); const t = e.target.closest('[data-t]'); if (t) { tab = t.dataset.t; renderPan(); } const a = e.target.closest('[data-a]'); if (a && !a.disabled) panAction(a.dataset.a); });
}

/* ---------- menyu ---------- */
function showMenu() {
  paused = true; $('menu').hidden = false; $('hud').hidden = true; Sfx.suck(false);
  $('go').textContent = started ? 'Davam et' : (S && S.earned > 0 ? 'Gölə qayıt' : 'Gölə get');
  $('snd').textContent = SV.snd ? 'Səs: açıq' : 'Səs: bağlı'; $('qual').textContent = HI ? 'Qrafika: yüksək' : 'Qrafika: sürətli';
  $('stat').textContent = guest() ? 'Dostunun gölündəsən' : S && S.earned > 0 ? `Su ${Math.ceil(G.waterLeft() / G.waterAll * 100)}% · lil ${Math.round((1 - G.mudLeft()) * 100)}% təmiz · vaxt ${mmss(S.t)}${S.best ? ' · rekord ' + mmss(S.best) : ''}` : (S && S.best ? 'Rekord: ' + mmss(S.best) : '');
  roomUI(); $('sens').value = SV.sens;
}
function setupMenu() {
  $('go').onclick = () => { Sfx.wake(); $('menu').hidden = true; $('hud').hidden = false; paused = false; started = true; lock(); if (!S.tut) hint(TOUCH ? 'Suya tuş, sağdakı düyməni basılı saxla: vedrə dolur.' : 'Suya tuş, sol klik və ya E basılı saxla: vedrə dolur.'); };
  $('snd').onclick = () => { Sfx.set(!SV.snd); showMenu(); };
  $('qual').onclick = () => { SV.q = HI ? 'lo' : 'hi'; saveSV(); save(); location.reload(); };
  $('help').onclick = () => { const h = $('how'); h.hidden = !h.hidden; $('help').setAttribute('aria-expanded', String(!h.hidden)); };
  $('sens').oninput = e => { SV.sens = +e.target.value; saveSV(); };
  $('reset').onclick = () => {
    $('dBody').innerHTML = '<h2>Gölü sıfırdan başlayaq?</h2><p class="lead">Pul, alətlər və qurudulan su geri qayıdacaq. Rekord vaxtın qalır.</p><button class="pri" id="rY">Bəli, sıfırla</button><button id="rN">Xeyr</button>';
    $('dlg').hidden = false; $('rN').onclick = () => { $('dlg').hidden = true; };
    $('rY').onclick = () => { const b = S.best, r = S.runs; try { localStorage.setItem(KEY, JSON.stringify({ n: 0, at: Date.now(), d: JSON.stringify({ best: b, runs: r }) })); } catch (e) { /* bağlı */ } location.reload(); };
  };
}

/* ---------- yaddaş ---------- */
function save() { if (!S || (own && G !== own.G)) return; try { localStorage.setItem(KEY, JSON.stringify({ n: Math.round(played), at: Date.now(), d: JSON.stringify(G.save()) })); } catch (e) { /* dolu */ } }
addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
window.TNTLeave = save;

/* ---------- istiqamət oxu: çən dolanda ən yaxın boşaltma yerinə ---------- */
let arrow = null;
function setupArrow() { arrow = document.createElement('div'); arrow.id = 'arrow'; arrow.innerHTML = '<svg viewBox="0 0 40 40" width="44" height="44"><path d="M20 4l14 22H24v10h-8V26H6z" fill="#ffcf4a" stroke="#1a1408" stroke-width="2.5" stroke-linejoin="round"/></svg>'; Object.assign(arrow.style, { position: 'absolute', left: '50%', top: 'calc(var(--st) + 92px)', marginLeft: '-22px', pointerEvents: 'none', transition: 'opacity .3s', opacity: 0 }); $('hud').append(arrow); }
function syncArrow() {
  const full = me.tw + me.tm >= cap() * 0.98, fishOn = me.fish >= D.FISHCAP[S.fcap].n;
  let tx = null, tz = null;
  if (full) { let bd = 1e9; for (const p of dumpPoints()) { if (p.k === 'inlet' && !p.own) continue; const d = Math.hypot(p.x - me.x, p.z - me.z); if (d < bd) { bd = d; tx = p.x; tz = p.z; } } if (bd < 3) tx = null; }
  else if (fishOn) { tx = D.PLACES.fishTank[0]; tz = D.PLACES.fishTank[1]; if (Math.hypot(tx - me.x, tz - me.z) < 3) tx = null; }
  if (tx === null) { arrow.style.opacity = 0; return; }
  const a = Math.atan2(tx - me.x, tz - me.z), rel = a - me.yaw - PI;
  arrow.style.opacity = 1; arrow.style.transform = `rotate(${-rel * 180 / PI}deg)`;
}

/* ---------- əsas dövrə ---------- */
const timer = new Timer();
let hudT = 0, saveT = 0, panT = 0, tutT = 0, dryT = 0, perfT = 0, perfN = 0, perfS = 0, T0 = 0;
function adapt(dt) {
  perfS += dt; perfN++; perfT += dt; if (perfT < 2) return;
  const avg = perfS / perfN; perfT = perfS = perfN = 0; let np = pr;
  if (avg > 1 / 38 && pr > 0.75) np = Math.max(0.75, pr - 0.25); else if (avg < 1 / 57 && pr < PR_MAX) np = Math.min(PR_MAX, pr + 0.25);
  if (np !== pr) { pr = np; renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight); composer.setPixelRatio(pr); composer.setSize(innerWidth, innerHeight); }
}
function frame() {
  timer.update(); const dt = clamp(timer.getDelta(), 0, 0.1); T0 += dt;
  if (!paused && !document.hidden) adapt(dt);
  if (S && guest()) { if (!S.done) S.t += dt; }
  else if (S && (!paused || (N.on && N.host))) { G.tick(dt); if (!paused) played += dt; }
  if (S) {
    for (const k of G.dirty) { rDirty.add(k); if (N.on && N.host) nDirty.add(k); } G.dirty.clear();
    terrT -= dt; if (terrT <= 0 && rDirty.size) { terrT = 0.05; syncTerrain(false); }
    normT -= dt; if (normT <= 0 && needNorm) { normT = 0.3; lake.geometry.computeVertexNormals(); needNorm = false; }
    bedT -= dt; if (bedT <= 0 && bedDirty) { bedT = 0.4; syncBed(); }
    dryT -= dt; if (dryT <= 0) { dryT = 0.5; dryTerrain(0.5); }
    move(dt);
    camera.position.set(me.x, me.y + 1.68 + Math.sin(me.bob * 2) * 0.03, me.z);
    camera.rotation.set(me.pitch, me.yaw, 0, 'YXZ');
    vmCam.position.copy(camera.position); vmCam.quaternion.copy(camera.quaternion);
    sun.position.copy(camera.position).addScaledVector(SUN0, 80); sun.target.position.copy(camera.position); sun.target.updateMatrixWorld();
    if (refillOn) refill = Math.min(1, refill + dt / 9);
    syncWater(dt); syncMist(dt); syncReveal(dt); animGlints(T0); syncInlets(T0); syncFish(T0); syncBots(T0, dt); syncRemotes(dt); net(dt);
    useOn = false;
    if (!paused && !panOpen) {
      target = findTarget(); const p = promptFor(target);
      $('cross').classList.toggle('on', !!p && !p[2]);
      if (p) { $('prompt').hidden = false; $('promptT').textContent = p[0]; $('bActT').textContent = p[1]; $('bAct').classList.toggle('off', !!p[2]); $('bAct').classList.toggle('mud', !!(target && target.mud)); }
      else { $('prompt').hidden = true; $('bActT').textContent = '—'; $('bAct').classList.add('off'); $('bAct').classList.remove('mud'); }
      label(target);
      if (inp.use && target) {
        if (target.kind === 'suck') useOn = useTool(target, dt);
        else { useT -= dt; if (useT <= 0) { act(target); useT = target.kind === 'fish' || target.kind === 'find' ? 0.25 : 0.6; } }
      }
    } else $('lbl').innerHTML = '';
    Sfx.suck(useOn, target && target.mud, S.tool);
    syncViewModel(dt, T0); fx.update(dt); events(); syncArrow();
    hudT -= dt; if (hudT <= 0) { hudT = 0.12; hud(); }
    if (panOpen) { panT -= dt; if (panT <= 0) { panT = 1; renderPan(); } }
    hintT -= dt; if (hintT <= 0) $('hint').classList.remove('on');
    tutT -= dt; if (tutT <= 0 && started && !paused) { tutT = 22; tutor(); }
    saveT -= dt; if (saveT <= 0) { saveT = 5; save(); }
  }
  composer.render();
}
function tutor() {
  const full = me.tw + me.tm >= cap() * 0.98;
  if (S.tut === 0) hint('Sahilə yaxınlaş, suya tuş və düyməni basılı saxla.');
  else if (S.tut === 1 || full) hint('Çəni nasos stansiyasının sarı şəbəkəsinə apar və boşalt. Sarı ox yolu göstərir.');
  else if (S.tool === 0 && S.money >= D.TOOLS[1].c) hint('Planşetdə Alətlər: əl nasosu al, 2 qat tez sorur.');
  else if (S.top <= 0.01 && !S.pipes[0] && S.money >= D.PIPE_COST[0]) hint('Planşetdə Borular: Şimal hövzəsinə boşaltma borusu al, yolun qısalsın.');
  else if (S.top <= 0.01 && G.mudLeft() > 0.97) hint('Sudan çıxan lil 3 qat baha satılır, altında sikkə və sandıqlar var.');
  else if (S.tool >= 3 && !S.pumps) hint('Planşetdə Robotlar: üzən nasos al, suyu sən yoxkən də çəksin.');
  else if (S.fish.length && !me.fish) hint('Palçıqda balıqlar var: götür və sahildəki balıq çəninə apar.');
}

/* ---------- başla ---------- */
async function start() {
  setupInput(); setupMenu();
  try { await load(); } catch (e) { console.error(e); $('ldT').textContent = 'Fayllar yüklənmədi. İnterneti yoxlayıb səhifəni yeniləyin.'; return; }
  Object.assign(terrainU, { tG: { value: T.grass }, tGn: { value: T.grassN }, tM: { value: T.mud }, tMn: { value: T.mudN }, tC: { value: T.clay }, tCn: { value: T.clayN }, tS: { value: T.sand }, tSn: { value: T.sandN } });
  setupProtos();
  const saved = readSave();
  G = Sim.create(F, saved && saved.v ? saved : (saved ? Object.assign({}, saved) : null)); S = G.S; A = G.act; own = { G, S, A };
  buildTerrain(); buildWater(); buildSky(); buildStatic(); setupViewModel(); fx.init(); setupArrow();
  syncTerrain(true); lake.geometry.computeVertexNormals(); syncBed(); dryTerrain(999);
  me.x = D.PLACES.spawn[0]; me.z = D.PLACES.spawn[1]; me.yaw = PI; me.y = G.height(me.x, me.z);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { const st = scene.getObjectByName('Station_Sign'); if (st) st.material.map = signTex([['NASOS STANSİYASI', 96], ['Su 0,5₼/L   ·   Lil 1,5₼/L', 62, '#1f7fa8']]); });
  timer.connect && timer.connect(document);
  renderer.setAnimationLoop(frame);
  $('load').hidden = true;
  showMenu(); setupRoom();
  if (S.done) { refill = 1; refillOn = true; }
}
start();
