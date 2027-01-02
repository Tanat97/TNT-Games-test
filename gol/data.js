/* GÖL QURUDANLAR — sabitlər, göl yatağının forması, alətlər və qiymətlər (qrafikasız, node-da da işləyir).
   Koordinatlar metrlə: x şərqə, z cənuba, y yuxarı. Gölün mərkəzi (0, 0), nasos stansiyası şimal sahilindədir. */

/* ---------- toxum və küy ---------- */
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (x, z, s) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(s, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const sm = t => t * t * (3 - 2 * t);
export function noise(x, z, s = 1) {
  const xi = Math.floor(x), zi = Math.floor(z), fx = sm(x - xi), fz = sm(z - zi);
  const a = hash(xi, zi, s), b = hash(xi + 1, zi, s), c = hash(xi, zi + 1, s), d = hash(xi + 1, zi + 1, s);
  return (a + (b - a) * fx) + ((c + (d - c) * fx) - (a + (b - a) * fx)) * fz;
}
export const fbm = (x, z, s = 1, o = 4) => { let v = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { v += a * noise(x * f, z * f, s + i * 17); n += a; a *= 0.5; f *= 2.03; } return v / n; };

/* ---------- göl ---------- */
export const LAKE = { rx: 40, rz: 36 };          // sahil xətti (ellips)
export const LTOP = 1.3, CREST = 0.3;            // başlanğıc su səviyyəsi və bəndlərin təpəsi
export const GRID = { N: 121, X0: -48, Z0: -48, D: 0.8 };     // dəyişən yataq (lil qatı) bu şəbəkədədir
export const SL_MAX = 0.6;                       // lil qalınlığı 0..250 → 0..0,6 m
export const BASINS = [
  { name: 'Şimal hövzəsi', c: [0, -19], r: 12, d: 1.7, vol: 9000 },
  { name: 'Qərb hövzəsi', c: [-19, 8], r: 13, d: 2.4, vol: 30000 },
  { name: 'Şərq hövzəsi', c: [19, 8], r: 13, d: 2.6, vol: 32000 },
  { name: 'Dərin çuxur', c: [0, 26], r: 11, d: 3.4, vol: 85000 }
];
export const TOP_VOL = 4000;                     // bəndlərin üstündəki ümumi su qatı (litr)
export const MUD_VOL = 36000;                    // bütün lilin oyun litri
export const PRICE = { w: 0.5, m: 1.5 };         // 1 litr su və lil neçə manat
export const MUD_GOAL = 0.85;                    // oyunun sonu: su bitib, lilin 85%-i təmizlənib

export const ell = (x, z) => Math.hypot(x / LAKE.rx, z / LAKE.rz);
/* torpaq (lilsiz yataq): sahildən kənarda yamac və təpələr, içəridə düz bənd meydançası və 4 çuxur */
export function rock(x, z) {
  const e = ell(x, z), n = fbm(x * 0.07, z * 0.07, 3);
  if (e > 1.02) {
    const far = e - 1.02, hill = fbm(x * 0.018, z * 0.018, 9);
    const m = Math.max(0, far - 0.55);
    return 1.55 + far * 1.6 + m * m * 24 * (0.35 + hill) + (n - 0.5) * 0.6 * Math.min(1, far * 6);
  }
  let y = 0.08 + (n - 0.5) * 0.12;
  if (e > 0.86) y += sm(Math.min(1, (e - 0.86) / 0.16)) * 1.47;           // sahil yamacı
  let best = 0;
  for (const b of BASINS) {
    const dx = x - b.c[0], dz = z - b.c[1], a = Math.atan2(dz, dx);
    const rr = b.r * (1 + 0.13 * Math.sin(a * 3 + b.c[0]) + 0.08 * Math.sin(a * 5 + b.c[1]));
    const t = Math.hypot(dx, dz) / rr; if (t >= 1) continue;
    const f = (1 - t * t) ** 2 * (0.9 + 0.2 * fbm(x * 0.15, z * 0.15, 5));
    best = Math.max(best, f * b.d);
  }
  return y - best;
}
/* başlanğıc lil qalınlığı (m) */
export function sludge0(x, z) {
  const e = ell(x, z); if (e > 0.99) return 0;
  const edge = sm(Math.min(1, (0.99 - e) / 0.08));
  return edge * (0.2 + 0.24 * fbm(x * 0.11, z * 0.11, 21) + 0.1 * noise(x * 0.5, z * 0.5, 4));
}
/* hər şəbəkə nöqtəsi hansı hövzəyə aiddir: ən yaxın (çuxurun radiusuna görə) */
export function basinOf(x, z) {
  let bi = 0, bd = 1e9;
  BASINS.forEach((b, i) => { const d = Math.hypot(x - b.c[0], z - b.c[1]) / b.r; if (d < bd) { bd = d; bi = i; } });
  return bi;
}
export function field() {
  const { N, X0, Z0, D } = GRID, n = N * N;
  const F = { N, X0, Z0, D, rock: new Float32Array(n), sl0: new Uint8Array(n), label: new Uint8Array(n), lake: new Uint8Array(n), e: new Float32Array(n) };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, x = X0 + i * D, z = Z0 + j * D;
    F.rock[k] = rock(x, z); F.e[k] = ell(x, z); F.lake[k] = F.e[k] < 1.0 ? 1 : 0;
    F.sl0[k] = Math.round(Math.min(SL_MAX, sludge0(x, z)) / SL_MAX * 250); F.label[k] = basinOf(x, z);
  }
  return F;
}

/* ---------- yerlər ---------- */
export const PLACES = {
  spawn: [0, -41, 0],
  station: [7, -43.5],            // nasos stansiyası (binanın mərkəzi)
  intake: [7, -39.6],             // suyu boşaltdığın qəbul şəbəkəsi
  fishTank: [-7, -41.5],          // balıq çəni (yük maşını)
  dock: [-16, -38],
  inlets: [[-14, -21], [-20, -7], [20, -7], [13, 27]],     // hövzələrin boşaltma boruları
  pieces: [
    { k: 'Rowboat', n: 'Köhnə qayıq', b: 0, p: [3, -18], ry: 0.6, v: 250 },
    { k: 'OldCar', n: 'Köhnə maşın', b: 1, p: [-21, 9], ry: 2.2, v: 900 },
    { k: 'Safe', n: 'Dəmir seyf', b: 2, p: [18, 10], ry: 0.3, v: 3000 },
    { k: 'Wreck', n: 'Qədim gəmi', b: 3, p: [0, 27], ry: 1.35, v: 9000 }
  ]
};

/* ---------- alətlər və təkmilləşmələr ---------- */
export const TOOLS = [
  { n: 'Vedrə', d: 'Əllə götürürsən, əllə tökürsən.', r: 5, reach: 2.8, rad: 0.55, c: 0 },
  { n: 'Əl nasosu', d: 'Yelləyirsən, su çənə axır.', r: 12, reach: 3.6, rad: 0.7, c: 80 },
  { n: 'Motopompa', d: 'Kiçik benzin mühərriki, gurultulu və sürətli.', r: 30, reach: 4.6, rad: 0.9, c: 450 },
  { n: 'Sorucu şlanq', d: 'Uzun şlanq: uzaqdan sorur, lili də götürür.', r: 75, reach: 6, rad: 1.2, c: 2200 },
  { n: 'Dizel nasos', d: 'Kürəkdəki dizel, iri ağızlıq.', r: 180, reach: 7.5, rad: 1.5, c: 9000 },
  { n: 'Turbonasos', d: 'Fırlanan turbin, göl gözünün önündə azalır.', r: 420, reach: 9, rad: 1.9, c: 32000 },
  { n: 'Burulğan', d: 'Suyu burulğan kimi dartır. Sonuncu alət.', r: 1000, reach: 11, rad: 2.4, c: 95000 }
];
export const TANKS = [40, 120, 350, 1000, 2800, 7000, 16000];
export const TANK_COST = [0, 60, 300, 1400, 5500, 18000, 55000];
export const BOOTS = [{ n: 'Adi çəkmə', k: 1, c: 0 }, { n: 'Rezin çəkmə', k: 1.25, c: 120 }, { n: 'Balıqçı kombinezonu', k: 1.5, c: 900 }, { n: 'Bataqlıq çəkməsi', k: 1.8, c: 4000 }];
export const FISHCAP = [{ n: 1, c: 0 }, { n: 3, c: 200 }, { n: 6, c: 1500 }];
export const PIPE_COST = [350, 1400, 1400, 4500];
export const PUMP = { c: 600, mul: 1.55, max: 8, r: 4, lvC: [0, 1500, 6000, 20000], lvK: [1, 1.8, 3, 5] };
export const CRAWL = { c: 1800, mul: 1.7, max: 6, r: 2.2, sp: 1.6 };
export const GEM_K = 0.15;           // hər qiymətli daş aləti 15% gücləndirir
export const MUD_K = 0.6;            // lil sudan yavaş gəlir
export const FISH = { v: 40, all: 1200 };

export const FIND_KINDS = {
  coin: { n: 'Köhnə sikkələr', v: [15, 45] },
  amph: { n: 'Saxsı küp', v: [120, 180] },
  chest: { n: 'Sandıq', v: [80, 120], gem: true }
};
export const FIND_COUNT = { coin: 34, amph: 10, chest: 6 };

/* ---------- ətraf: qamışlar, ağaclar, daşlar, kənd evləri (oyun və Blender panoraması eyni yerləri işlədir) ---------- */
export function scatter() {
  const r = rng(31), out = { reed: [], willow: [], poplar: [], rock: [], house: [], lamp: [] };
  const busy = (x, z) => Math.hypot(x - PLACES.station[0], z - PLACES.station[1]) < 8 || Math.hypot(x - PLACES.fishTank[0], z - PLACES.fishTank[1]) < 4 ||
    Math.hypot(x - PLACES.dock[0], z - PLACES.dock[1] - 2) < 4 || (Math.abs(x - 1) < 3 && z < -40 && z > -62);
  for (let i = 0; i < 900 && out.reed.length < 260; i++) {
    const a = r() * 6.283, e = 0.93 + r() * 0.1, x = Math.cos(a) * LAKE.rx * e, z = Math.sin(a) * LAKE.rz * e;
    if (busy(x, z)) continue; out.reed.push([+x.toFixed(2), +z.toFixed(2), r() * 6.28, 0.7 + r() * 0.6, Math.floor(r() * 3)]);
  }
  for (let i = 0; i < 2000 && out.willow.length + out.poplar.length < 150; i++) {
    const a = r() * 6.283, e = 1.08 + r() ** 1.5 * 1.6, x = Math.cos(a) * LAKE.rx * e, z = Math.sin(a) * LAKE.rz * e;
    if (busy(x, z) || (z < -48 && Math.abs(x) < 26) || Math.abs(x) > 115 || Math.abs(z) > 115) continue;
    if (out.willow.concat(out.poplar).some(t => Math.hypot(t[0] - x, t[1] - z) < 4.5)) continue;
    (e < 1.35 && r() < 0.7 ? out.willow : out.poplar).push([+x.toFixed(2), +z.toFixed(2), r() * 6.28, 0.8 + r() * 0.5, Math.floor(r() * 2)]);
  }
  for (let i = 0; i < 120; i++) { const a = r() * 6.283, e = 0.97 + r() * 0.5, x = Math.cos(a) * LAKE.rx * e, z = Math.sin(a) * LAKE.rz * e; if (!busy(x, z)) out.rock.push([+x.toFixed(2), +z.toFixed(2), r() * 6.28, 0.6 + r() * 1.2, Math.floor(r() * 2)]); }
  [[-16, -62, 0.1], [-4, -66, -0.05], [12, -64, 0.15], [24, -60, 0.3], [-26, -58, -0.3], [4, -78, 0], [-14, -76, 0.2]].forEach((h, i) => out.house.push([h[0], h[1], h[2], 1, i % 2]));
  [[2.5, -44], [-3, -40.5], [11.5, -40], [-13, -41]].forEach(p => out.lamp.push([p[0], p[1], 0, 1, 0]));
  return out;
}
