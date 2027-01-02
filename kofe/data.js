/* QƏHVƏ KÜÇƏSİ — sabit məlumatlar: küçənin planı, menyu, avadanlıq, alışlar.
   Vahid 1 = 1 metr. three.js oxları: Y yuxarı, küçə X boyunca, qəhvəxana Z-nin mənfi tərəfində. */

export const DAY = 300;          // 08:00-dan 20:00-dək: 5 real dəqiqə
export const OPEN_H = 8, CLOSE_H = 20;
export const clockH = t => OPEN_H + (CLOSE_H - OPEN_H) * Math.min(1, t / DAY);

/* ---------- menyu ---------- */
// cup: fincan/stəkan lazımdır (sonra çirkli qayıdır); lv: səviyyə; need: avadanlıq
export const ITEMS = {
  esp: { n: 'Espresso', p: 3, c: 0.5, cup: 1, lv: 1, col: '#5a3220' },
  ame: { n: 'Amerikano', p: 3.5, c: 0.4, cup: 1, lv: 1, col: '#3e2416' },
  lat: { n: 'Latte', p: 5, c: 0.9, cup: 1, lv: 2, need: 'steamer', col: '#c9a27a' },
  kru: { n: 'Kruassan', p: 4, c: 0.8, cup: 0, lv: 2, need: 'oven', col: '#d99a3e' },
  kap: { n: 'Kapuçino', p: 5.5, c: 0.9, cup: 1, lv: 3, need: 'steamer', col: '#e8d2b0' },
  lim: { n: 'Limonad', p: 4, c: 0.6, cup: 1, lv: 4, need: 'fridge', col: '#f2d23a' },
  sen: { n: 'Sendviç', p: 6.5, c: 1.4, cup: 0, lv: 5, need: 'toster', col: '#c8843a' }
};
export const ITEM_KEYS = Object.keys(ITEMS);

/* ---------- səviyyə (xidmət sayı ilə) ---------- */
export const LEVELS = [0, 30, 90, 190, 340, 560, 860];
export const LEVEL_NAME = ['Küçə köşkü', 'Balaca qəhvəxana', 'Məhəllə qəhvəxanası', 'Sevimli məkan', 'Küçənin ürəyi', 'Məşhur qəhvəxana', 'Şəhər əfsanəsi'];
export const SHOPS_AT = [3, 4, 5, 6, 7, 8, 8];      // hər səviyyədə sifariş verən qonşu dükan sayı

/* ---------- qəhvəxana: içəri 12 x 10 m ---------- */
export const CAFE = { x0: -6, x1: 6, z0: -14, z1: -4, door: [-0.8, 0.8] };
export const COUNTER = { x0: -6, x1: 3.2, z0: -11, z1: -10.2 };
// avadanlıq arxa divarda (z = -13.6), üzü küçəyə (+z); yanaşma nöqtəsi 1 m qabaqda
export const ST = {
  shelf: { x: -5.3, z: -13.55, n: 'Fincan rəfi' },
  machine: { x: -3.6, z: -13.5, n: 'Espresso maşını' },
  steamer: { x: -2.35, z: -13.5, n: 'Süd köpükləyən' },
  pot: { x: -1.2, z: -13.5, n: 'Filtr qəhvə' },
  oven: { x: 0.2, z: -13.5, n: 'Soba' },
  toster: { x: 1.45, z: -13.5, n: 'Toster' },
  fridge: { x: 2.65, z: -13.55, n: 'Soyuducu' },
  sink: { x: 5.5, z: -12.6, n: 'Yuyucu', side: 1 },
  trash: { x: 5.55, z: -11.0, n: 'Zibil qabı', side: 1 },
  kassa: { x: -4.9, z: -10.6, n: 'Kassa' }
};
export const GROUP_X = [-3.95, -3.25];         // espresso maşınının iki başlığı

// masalar: 0-5 içəridə, 6-9 terrasda (səkidə)
export const TABLES = [
  [-4.3, -8.2], [-1.0, -8.2], [2.3, -8.2], [-4.3, -5.8], [2.8, -5.8], [5.0, -8.2],
  [-5.0, -2.8], [-2.6, -2.8], [2.6, -2.8], [5.0, -2.8]
];
export const TERRACE0 = 6;

/* ---------- küçə ---------- */
export const STREET = { x0: -27, x1: 27, zN: -4, zS: 3.5, road: [-1.8, 1.8] };
// qonşu dükanlar: n: şimal (qəhvəxana tərəfi) və ya cənub; x: qapının yeri
export const SHOPS = [
  { id: 'cekme', n: 'Çəkməçi', who: 'Rəşad usta', x: -12, s: 'N', col: '#8a5a3a' },
  { id: 'gul', n: 'Gül dükanı', who: 'Leyla xanım', x: -6, s: 'S', col: '#c84a7a' },
  { id: 'berber', n: 'Bərbər', who: 'Kamran', x: 12, s: 'N', col: '#3a7ac8' },
  { id: 'aptek', n: 'Aptek', who: 'Nərgiz xanım', x: 6, s: 'S', col: '#2fa86a' },
  { id: 'kitab', n: 'Kitab evi', who: 'Elçin', x: -18, s: 'S', col: '#6a4ab0' },
  { id: 'saat', n: 'Saat ustası', who: 'Tofiq dayı', x: 20, s: 'N', col: '#b08a30' },
  { id: 'zerger', n: 'Zərgər', who: 'Səbinə', x: 18, s: 'S', col: '#d0a040' },
  { id: 'foto', n: 'Foto studiya', who: 'Orxan', x: -20, s: 'N', col: '#d85a30' }
];
export const shopDoor = sh => [sh.x, sh.s === 'N' ? STREET.zN : STREET.zS];
export const shopSpot = sh => [sh.x, sh.s === 'N' ? STREET.zN + 0.55 : STREET.zS - 0.55];
export const SPAWN = [0, -9.5];
export const ENTRY = [[-27.5, 0.6], [27.5, -0.6]];     // müştərilər küçənin iki ucundan gəlir
export const DOOR_OUT = [0, -2.2], DOOR_IN = [0, -5.0];

/* ---------- avadanlıq vaxtları ---------- */
export const BREW = [5, 3.8, 2.8];       // espresso, sürət səviyyəsinə görə
export const READY_OK = 6, READY_BAD = 16; // hazır espresso: 6 s təzə, 16 s sonra acı
export const FOAM_RATE = 1 / 7;          // süd köpüyü 0..1.2
export const FOAM = { lat: [0.35, 0.66], kap: [0.66, 0.95], burn: 0.95 };
export const POT_BREW = 10, POT_N = 8;
export const OVEN = { bake: 8, ok: 7, burn: 15 };
export const TOSTER = { bake: 6, ok: 6, burn: 13 };
export const WASH = 1.1;                 // bir fincanı yumaq, saniyə
export const HELPER = [0, 3.2, 1.8];     // şagird bir fincanı neçə saniyəyə yuyur

/* ---------- alışlar (kassa planşeti) ---------- */
export const BUYS = {
  tables: { n: 'Yeni masa', d: 'Daha çox müştəri otura bilər', max: 4, cost: i => 60 + 45 * i, lv: () => 1 },
  terrace: { n: 'Terras', d: 'Səkidə 2 masa da', max: 2, cost: i => [380, 540][i], lv: i => [3, 5][i] },
  tray: { n: 'Böyük sini', d: 'Bir dəfəyə daha çox şey daşı', max: 3, cost: i => [90, 240, 520][i], lv: i => [1, 2, 4][i] },
  cups: { n: '4 fincan', d: 'Rəfdə daha çox təmiz fincan', max: 4, cost: i => 40 + 30 * i, lv: () => 1 },
  group: { n: 'İkinci başlıq', d: 'Espresso maşını iki fincanı birdən hazırlasın', max: 1, cost: () => 260, lv: () => 2 },
  speed: { n: 'Sürətli maşın', d: 'Espresso daha tez hazırlanır', max: 2, cost: i => [180, 420][i], lv: i => [2, 4][i] },
  steamer: { n: 'Süd köpükləyən', d: 'Latte, sonra kapuçino', max: 1, cost: () => 140, lv: () => 2 },
  oven: { n: 'Soba', d: 'Kruassan bişir', max: 1, cost: () => 190, lv: () => 2 },
  fridge: { n: 'Soyuducu', d: 'Soyuq limonad', max: 1, cost: () => 230, lv: () => 4 },
  toster: { n: 'Toster', d: 'İsti sendviç', max: 1, cost: () => 310, lv: () => 5 },
  helper: { n: 'Şagird', d: 'Fincanları özü yuyur', max: 2, cost: i => [360, 720][i], lv: i => [3, 5][i] },
  neon: { n: 'Neon lövhə', d: 'Küçədən görünür: 15% çox müştəri', max: 1, cost: () => 160, lv: () => 2 },
  radio: { n: 'Radio', d: 'Musiqi: müştərilər 20% çox gözləyir', max: 1, cost: () => 130, lv: () => 1 },
  paint: { n: 'Divarları rənglə', d: 'Yeni rəng (hər dəfə növbəti)', max: 99, cost: () => 90, lv: () => 1 }
};
export const BUY_KEYS = Object.keys(BUYS);
export const WALLS = ['#e8dcc4', '#c9e0d6', '#f0cfc0', '#d6d0ea', '#f3e2a8', '#b8d2e8'];
export const RENT = lv => 10 + 8 * lv;
export const CUPS0 = 8;

/* ---------- toqquşma qutuları [x0, x1, z0, z1] ---------- */
export function colliders(S) {
  const B = [];
  const wallT = 0.18;
  // qəhvəxananın ön divarı (qapı boşluğu ilə)
  B.push([CAFE.x0 - 0.2, CAFE.door[0], CAFE.z1 - wallT, CAFE.z1 + wallT], [CAFE.door[1], CAFE.x1 + 0.2, CAFE.z1 - wallT, CAFE.z1 + wallT]);
  B.push([CAFE.x0 - 0.3, CAFE.x0, CAFE.z0, CAFE.z1], [CAFE.x1, CAFE.x1 + 0.3, CAFE.z0, CAFE.z1], [CAFE.x0, CAFE.x1, CAFE.z0 - 0.3, CAFE.z0]);
  // şimal fasadları (qəhvəxananın iki yanı)
  B.push([-40, CAFE.x0, STREET.zN - 1, STREET.zN], [CAFE.x1, 40, STREET.zN - 1, STREET.zN]);
  B.push([-40, 40, STREET.zS, STREET.zS + 1]);
  B.push([STREET.x1, STREET.x1 + 2, -6, 6], [STREET.x0 - 2, STREET.x0, -6, 6]);
  // arxa divardakı avadanlıq və piştaxta
  B.push([CAFE.x0, 3.3, CAFE.z0, -13.2], [COUNTER.x0, COUNTER.x1, COUNTER.z0, COUNTER.z1]);
  B.push([5.2, CAFE.x1, -13.1, -10.6]);
  return B;
}
// açıq masaların nömrələri: içəridə 2 + alınanlar, terrasda 2 x terras
export function tablesOn(b) {
  const L = [];
  for (let i = 0; i < 2 + b.tables; i++) L.push(i);
  for (let i = 0; i < 2 * b.terrace; i++) L.push(TERRACE0 + i);
  return L;
}

/* ---------- küçə bəzəyi (Blender səhnəsi və oyun eyni planı işlədir) ---------- */
export const SHOP_W = 7.5;
export function decor() {
  const lamps = [], trees = [], benches = [], planters = [], fillers = [];
  for (const x of [-24, -16, -8.5, 8.5, 16, 24]) lamps.push([x, -2.05]);
  for (const x of [-14.5, 0, 14.5]) lamps.push([x, 2.05]);
  for (const x of [-24.5, -12, 12, 24.5]) trees.push([x, 2.55]);
  benches.push([-21.6, 2.75, Math.PI], [9.6, 2.75, Math.PI], [-9.5, -3.2, 0]);
  planters.push([-7.5, -3.6, 0], [7.5, -3.6, 0], [0.0, 3.1, Math.PI]);
  // boş qalan fasad yerləri: hər tərəfdə dükanların arası
  const spans = { N: [[CAFE.x0 - 0.2, CAFE.x1 + 0.2]], S: [] };
  SHOPS.forEach(s => spans[s.s].push([s.x - SHOP_W / 2, s.x + SHOP_W / 2]));
  for (const side of ['N', 'S']) {
    const L = spans[side].sort((a, b) => a[0] - b[0]); let x = STREET.x0 - 1;
    for (const [a, b] of L.concat([[STREET.x1 + 1, STREET.x1 + 1]])) { if (a - x > 0.3) fillers.push([(x + a) / 2, side, a - x]); x = Math.max(x, b); }
  }
  return { lamps, trees, benches, planters, fillers };
}
