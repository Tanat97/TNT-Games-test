/* GÖL QURUDANLAR — oyunun məntiqi (qrafikasız, node-da da işləyir).
   Su iki mərhələdə azalır: əvvəl bəndlərin üstündəki ümumi qat (bütün göl bir səviyyədə), sonra hər hövzə ayrıca.
   Lil qatı şəbəkədə saxlanılır: yalnız sudan çıxmış yerdən götürülür. Pul ortaqdır, çən hər oyunçunun özünündür. */
import * as D from './data.js';

const A_CELL = D.GRID.D * D.GRID.D;
const UQ = D.SL_MAX / 250;                       // şəbəkə vahidi (m)
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

/* ---------- həcm cədvəlləri: səviyyə ↔ həcm ---------- */
function table(F, pick, lo, hi, floor) {
  const n = 96, Ls = new Float32Array(n), Vs = new Float32Array(n);
  for (let s = 0; s < n; s++) {
    const L = lo + (hi - lo) * s / (n - 1); let v = 0;
    for (let k = 0; k < F.rock.length; k++) if (pick(k)) { const b = Math.max(F.rock[k] + F.sl0[k] * UQ, floor); if (L > b) v += (L - b) * A_CELL; }
    Ls[s] = L; Vs[s] = v;
  }
  return { Ls, Vs, max: Vs[n - 1] };
}
function levelOf(T, frac) {
  const v = clamp(frac, 0, 1) * T.max, { Ls, Vs } = T;
  if (v <= 0) return Ls[0] - 0.05;
  let i = 1; while (i < Vs.length - 1 && Vs[i] < v) i++;
  const a = Vs[i - 1], b = Vs[i]; return Ls[i - 1] + (Ls[i] - Ls[i - 1]) * (b > a ? (v - a) / (b - a) : 0);
}

/* ---------- tapıntılar: sabit toxumla lilin altında ---------- */
export function finds(F) {
  const r = D.rng(7), out = [], used = [];
  for (const kind of Object.keys(D.FIND_COUNT)) {
    let left = D.FIND_COUNT[kind], guard = 0;
    while (left > 0 && guard++ < 20000) {
      const k = Math.floor(r() * F.rock.length); if (!F.lake[k] || F.e[k] > 0.9 || F.sl0[k] * UQ < 0.2) continue;
      const x = F.X0 + (k % F.N) * F.D, z = F.Z0 + Math.floor(k / F.N) * F.D;
      if (used.some(u => Math.hypot(u[0] - x, u[1] - z) < 3.2)) continue;
      if (D.PLACES.pieces.some(p => Math.hypot(p.p[0] - x, p.p[1] - z) < 5)) continue;
      used.push([x, z]); out.push({ id: out.length, kind, x, z, k, v: Math.round(D.FIND_KINDS[kind].v[0] + r() * (D.FIND_KINDS[kind].v[1] - D.FIND_KINDS[kind].v[0])), ry: r() * 6.28 });
      left--;
    }
  }
  return out;
}

export function fresh() {
  return {
    v: 1, money: 20, earned: 0, t: 0, top: D.TOP_VOL, b: D.BASINS.map(b => b.vol),
    tool: 0, tank: 0, boots: 0, fcap: 0, gems: 0, pipes: [0, 0, 0, 0], pumps: 0, plv: 0, crawl: [],
    found: {}, pieces: [0, 0, 0, 0], fish: [], fishG: [0, 0, 0, 0, 0], saved: 0, nid: 1, done: 0, doneT: 0, best: 0, runs: 0, tut: 0,
    stats: { w: 0, m: 0 }
  };
}
const b64e = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return typeof btoa === 'function' ? btoa(s) : Buffer.from(s, 'binary').toString('base64'); };
const b64d = t => { const s = typeof atob === 'function' ? atob(t) : Buffer.from(t, 'base64').toString('binary'); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };

export function create(F, saved, share) {
  const S = Object.assign(fresh(), saved || {});
  const n = F.rock.length, ev = [];
  const emit = (k, o) => { if (ev.length < 200) ev.push(Object.assign({ k }, o)); };
  /* cədvəllər və tapıntılar ağırdır: otaq nüsxələri bir dəfə hesablanmışı bölüşür */
  const C = share || {
    top: table(F, k => F.lake[k], D.CREST, D.LTOP, D.CREST),
    bas: D.BASINS.map((_, i) => { let lo = 9; for (let k = 0; k < n; k++) if (F.lake[k] && F.label[k] === i) lo = Math.min(lo, F.rock[k] + F.sl0[k] * UQ); return table(F, k => F.lake[k] && F.label[k] === i, lo, D.CREST, -99); }),
    finds: finds(F),
    geo0: (() => { let g = 0; for (let k = 0; k < n; k++) g += F.sl0[k] * UQ * A_CELL; return g; })()
  };
  const LPM = D.MUD_VOL / C.geo0;                 // 1 m³ lil neçə oyun litridir
  const sl = new Float32Array(n);
  if (saved && typeof saved.g === 'string') { const u = b64d(saved.g); for (let k = 0; k < n; k++) sl[k] = (u[k] || 0) * UQ; }
  else for (let k = 0; k < n; k++) sl[k] = F.sl0[k] * UQ;
  delete S.g;
  let geo = 0; for (let k = 0; k < n; k++) geo += sl[k] * A_CELL;
  const dirty = new Set();
  const L = { top: 0, b: [0, 0, 0, 0] };
  function levels() {
    L.top = S.top > 0.01 ? levelOf(C.top, S.top / D.TOP_VOL) : D.CREST - 0.001;
    D.BASINS.forEach((b, i) => { L.b[i] = levelOf(C.bas[i], S.b[i] / b.vol); });
  }
  levels();

  /* ---------- sorğular ---------- */
  const cell = (x, z) => { const i = Math.round((x - F.X0) / F.D), j = Math.round((z - F.Z0) / F.D); return i < 0 || j < 0 || i >= F.N || j >= F.N ? -1 : j * F.N + i; };
  const bed = k => F.rock[k] + sl[k];
  const wl = k => k < 0 || !F.lake[k] ? -99 : S.top > 0.01 ? L.top : L.b[F.label[k]];
  function height(x, z) {
    const fx = (x - F.X0) / F.D, fz = (z - F.Z0) / F.D, i = Math.floor(fx), j = Math.floor(fz);
    if (i < 0 || j < 0 || i >= F.N - 1 || j >= F.N - 1) return D.rock(x, z);
    const tx = fx - i, tz = fz - j, k = j * F.N + i, N = F.N;
    const a = bed(k), b = bed(k + 1), c = bed(k + N), d = bed(k + N + 1);
    return (a + (b - a) * tx) * (1 - tz) + (c + (d - c) * tx) * tz;
  }
  const water = (x, z) => wl(cell(x, z));
  const exposed = k => k >= 0 && bed(k) > wl(k) + 0.03;
  const mudLeft = () => geo / C.geo0;
  const toolRate = () => D.TOOLS[S.tool].r * (1 + D.GEM_K * S.gems);
  const waterLeft = () => S.top + S.b.reduce((a, b) => a + b, 0);
  const waterAll = D.TOP_VOL + D.BASINS.reduce((a, b) => a + b.vol, 0);

  /* ---------- su və lil götürmək ---------- */
  function drain(b, amt) {
    if (!(amt > 0)) return 0; let got;
    if (S.top > 0.01) { got = Math.min(amt, S.top); S.top -= got; if (S.top <= 0.01) { S.top = 0; emit('stage'); } }
    else { b = clamp(b | 0, 0, 3); got = Math.min(amt, S.b[b]); S.b[b] -= got; if (S.b[b] <= 0.01 && got > 0) { S.b[b] = 0; emit('dry', { b }); } }
    levels(); S.stats.w += got; return got;
  }
  function dig(x, z, r, amt) {
    if (!(amt > 0) || !(r > 0)) return 0;
    r = Math.min(r, 3); const need = amt / LPM, ks = [], ws = []; let sw = 0;
    const i0 = Math.floor((x - r - F.X0) / F.D), i1 = Math.ceil((x + r - F.X0) / F.D), j0 = Math.floor((z - r - F.Z0) / F.D), j1 = Math.ceil((z + r - F.Z0) / F.D);
    for (let j = Math.max(0, j0); j <= Math.min(F.N - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(F.N - 1, i1); i++) {
      const k = j * F.N + i, dx = F.X0 + i * F.D - x, dz = F.Z0 + j * F.D - z, d2 = (dx * dx + dz * dz) / (r * r);
      if (d2 >= 1 || sl[k] <= 0 || !exposed(k)) continue; const w = 1 - d2; ks.push(k); ws.push(w); sw += w;
    }
    if (!sw) return 0; let got = 0;
    for (let q = 0; q < ks.length; q++) { const k = ks[q], h = Math.min(sl[k], need * ws[q] / sw / A_CELL); sl[k] -= h; if (sl[k] < 0.004) { got += sl[k] * A_CELL; sl[k] = 0; } got += h * A_CELL; dirty.add(k); }
    geo -= got; const lit = got * LPM; S.stats.m += lit; return lit;
  }
  /* başqasının (otaq sahibinin) göndərdiyi lil qiymətləri */
  function setCells(arr) { for (let q = 0; q + 1 < arr.length; q += 2) { const k = arr[q] | 0; if (k < 0 || k >= n) continue; const v = clamp(arr[q + 1], 0, 250) * UQ; geo += (v - sl[k]) * A_CELL; sl[k] = v; dirty.add(k); } }
  function packCells(max = 4000) { const out = []; for (const k of dirty) { out.push(k, Math.round(sl[k] / UQ)); dirty.delete(k); if (out.length >= max * 2) break; } return out; }
  function packGrid() { const u = new Uint8Array(n); for (let k = 0; k < n; k++) u[k] = Math.round(sl[k] / UQ); return b64e(u); }
  function loadGrid(t) { const u = b64d(t); geo = 0; for (let k = 0; k < n; k++) { sl[k] = (u[k] || 0) * UQ; geo += sl[k] * A_CELL; } dirty.clear(); }

  /* ---------- tapıntılar, gəmi və maşın kimi böyük tapıntılar, balıqlar ---------- */
  const revealed = f => !S.found[f.id] && sl[f.k] < 0.05 && exposed(f.k);
  function pieceClean(i) {
    const p = D.PLACES.pieces[i]; let s = 0, c = 0;
    for (let dz = -3; dz <= 3; dz += F.D) for (let dx = -3; dx <= 3; dx += F.D) { if (dx * dx + dz * dz > 9) continue; const k = cell(p.p[0] + dx, p.p[1] + dz); if (k < 0) continue; s += sl[k]; c++; }
    const k0 = cell(p.p[0], p.p[1]); return { dry: bed(k0) > wl(k0) + 0.15, avg: c ? s / c : 0, ok: bed(k0) > wl(k0) + 0.15 && c && s / c < 0.06 };
  }
  const FISH_N = [5, 5, 5, 6, 4], FISH_ALL = FISH_N.reduce((a, b) => a + b, 0);
  function spawnFish(g) {
    S.fishG[g] = 1; let left = FISH_N[g], guard = 0;
    while (left > 0 && guard++ < 6000) {
      const k = Math.floor(Math.random() * n); if (!F.lake[k] || !exposed(k) || F.e[k] > 0.92) continue;
      const depth = bed(k) - wl(k); if (g < 4 ? F.label[k] !== g || depth > 0.7 : depth > 1.4 || bed(k) < D.CREST - 0.15) continue;
      const x = F.X0 + (k % F.N) * F.D, z = F.Z0 + Math.floor(k / F.N) * F.D;
      S.fish.push({ id: S.nid++, x: +x.toFixed(2), z: +z.toFixed(2) }); left--;
    }
    emit('fish', { g });
  }

  /* ---------- robotlar ---------- */
  const pumpRate = () => D.PUMP.r * D.PUMP.lvK[S.plv];
  function pumpPlan() {
    // hər nasos ən çox su qalan hövzəyə (birinci mərhələdə hamısı ümumi qata) düşür
    const out = []; if (!S.pumps) return out;
    if (S.top > 0.01) { for (let i = 0; i < S.pumps; i++) { const b = i % 4, c = D.BASINS[b].c, a = i * 2.4; out.push([c[0] + Math.cos(a) * 3, c[1] + Math.sin(a) * 3, -1]); } return out; }
    const wet = D.BASINS.map((_, i) => i).filter(i => S.b[i] > 0.01).sort((a, b) => S.b[b] - S.b[a]); if (!wet.length) return out;
    for (let i = 0; i < S.pumps; i++) {
      const b = wet[i % wet.length], c = D.BASINS[b].c, m = Math.floor(i / wet.length), r = D.BASINS[b].r * (0.08 + 0.12 * m), a = i * 2.4 + b;
      out.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, b]);
    }
    return out;
  }
  function crawlTick(c, dt) {
    c.t = (c.t || 0) + dt; const d = Math.hypot(c.tx - c.x, c.tz - c.z);
    if (d < 0.4 || c.t > 14 || !exposed(cell(c.tx, c.tz))) {
      let best = -1, bv = 0.03;
      for (let q = 0; q < 28; q++) { const k = Math.floor(Math.random() * n); if (!F.lake[k] || !exposed(k) || sl[k] <= bv) continue; const x = F.X0 + (k % F.N) * F.D, z = F.Z0 + Math.floor(k / F.N) * F.D; if (Math.hypot(x - c.x, z - c.z) > 22) continue; best = k; bv = sl[k]; }
      if (best >= 0) { c.tx = F.X0 + (best % F.N) * F.D; c.tz = F.Z0 + Math.floor(best / F.N) * F.D; c.t = 0; }
      return;
    }
    if (d > 1.2) { const s = Math.min(d, D.CRAWL.sp * dt); c.x += (c.tx - c.x) / d * s; c.z += (c.tz - c.z) / d * s; if (!exposed(cell(c.x, c.z))) { c.x -= (c.tx - c.x) / d * s; c.z -= (c.tz - c.z) / d * s; c.t = 99; } }
    c.h = Math.atan2(c.tx - c.x, c.tz - c.z);
    const got = dig(c.x, c.z, 1.3, D.CRAWL.r * dt); if (got > 0) { const v = got * D.PRICE.m; S.money += v; S.earned += v; c.acc = (c.acc || 0) + v; if (c.acc > 50) { emit('cash', { v: c.acc, x: c.x, z: c.z, bot: 1 }); c.acc = 0; } }
  }

  /* ---------- əsas addım ---------- */
  let pumpAcc = 0;
  function tick(dt) {
    if (!S.done) S.t += dt;
    if (S.pumps) {
      const plan = pumpPlan(), per = pumpRate() * dt; let v = 0;
      for (const p of plan) v += drain(p[2] < 0 ? 0 : p[2], per) * D.PRICE.w;
      if (v > 0) { S.money += v; S.earned += v; pumpAcc += v; if (pumpAcc > 60) { emit('cash', { v: pumpAcc, bot: 2 }); pumpAcc = 0; } }
    }
    for (const c of S.crawl) crawlTick(c, dt);
    if (S.top <= 0.01) {
      if (!S.fishG[4]) spawnFish(4);
      D.BASINS.forEach((b, i) => { if (!S.fishG[i] && S.b[i] < b.vol * 0.42) spawnFish(i); });
    }
    if (!S.done && S.top <= 0.01 && waterLeft() < waterAll * 0.004 && 1 - mudLeft() >= D.MUD_GOAL) {
      S.done = 1; S.doneT = S.t; S.runs = (S.runs | 0) + 1; if (!S.best || S.t < S.best) S.best = S.t; emit('done', { t: S.t });
    }
  }

  /* ---------- əməllər (otaqda qonaq da bunları göndərir) ---------- */
  const cost = {
    tool: () => S.tool + 1 < D.TOOLS.length ? D.TOOLS[S.tool + 1].c : 0,
    tank: () => S.tank + 1 < D.TANKS.length ? D.TANK_COST[S.tank + 1] : 0,
    boots: () => S.boots + 1 < D.BOOTS.length ? D.BOOTS[S.boots + 1].c : 0,
    fcap: () => S.fcap + 1 < D.FISHCAP.length ? D.FISHCAP[S.fcap + 1].c : 0,
    pipe: i => S.pipes[i] ? 0 : D.PIPE_COST[i],
    pump: () => S.pumps < D.PUMP.max ? Math.round(D.PUMP.c * D.PUMP.mul ** S.pumps / 10) * 10 : 0,
    plv: () => S.plv + 1 < D.PUMP.lvC.length && S.pumps ? D.PUMP.lvC[S.plv + 1] : 0,
    crawl: () => S.crawl.length < D.CRAWL.max ? Math.round(D.CRAWL.c * D.CRAWL.mul ** S.crawl.length / 10) * 10 : 0
  };
  const pay = c => { if (!c || S.money < c) return false; S.money -= c; return true; };
  const act = {
    drain, dig,
    dump(w, m) {
      w = Math.max(0, +w || 0); m = Math.max(0, +m || 0); if (w + m <= 0) return 0;
      const v = w * D.PRICE.w + m * D.PRICE.m; S.money += v; S.earned += v; if (S.tut < 2) S.tut = 2; emit('cash', { v }); return v;
    },
    buy(k, i) {
      const c = cost[k] ? cost[k](i | 0) : 0; if (!pay(c)) return false;
      if (k === 'tool') S.tool++; else if (k === 'tank') S.tank++; else if (k === 'boots') S.boots++; else if (k === 'fcap') S.fcap++;
      else if (k === 'pipe') S.pipes[clamp(i | 0, 0, 3)] = 1; else if (k === 'pump') S.pumps++; else if (k === 'plv') S.plv++;
      else if (k === 'crawl') { const p = D.PLACES.intake; S.crawl.push({ x: p[0], z: p[1] + 4, tx: p[0], tz: p[1] + 6, t: 0, h: 0 }); }
      emit('buy', { what: k }); return true;
    },
    find(id) {
      const f = C.finds[id | 0]; if (!f || !revealed(f)) return 0;
      S.found[f.id] = 1; S.money += f.v; S.earned += f.v; if (D.FIND_KINDS[f.kind].gem) S.gems++;
      emit('find', { id: f.id, v: f.v, gem: !!D.FIND_KINDS[f.kind].gem }); return f.v;
    },
    piece(i) {
      i |= 0; if (S.pieces[i] || !pieceClean(i).ok) return 0; const p = D.PLACES.pieces[i];
      S.pieces[i] = 1; S.money += p.v; S.earned += p.v; emit('piece', { i, v: p.v }); return p.v;
    },
    pickFish(id) { const q = S.fish.findIndex(f => f.id === id); if (q < 0) return false; S.fish.splice(q, 1); return true; },
    saveFish(c) {
      c = clamp(c | 0, 0, 6); if (!c) return 0; const before = S.saved; S.saved += c; let v = c * D.FISH.v;
      if (before < FISH_ALL && S.saved >= FISH_ALL) { v += D.FISH.all; emit('allfish'); }
      S.money += v; S.earned += v; emit('cash', { v }); return v;
    },
    again() {
      // oyunu yenidən başla: ən yaxşı vaxt və oyun sayı qalır
      const keep = { best: S.best, runs: S.runs, tut: 3 }; const f = Object.assign(fresh(), keep);
      for (const key of Object.keys(S)) delete S[key]; Object.assign(S, f);
      geo = 0; for (let k = 0; k < n; k++) { sl[k] = F.sl0[k] * UQ; geo += sl[k] * A_CELL; dirty.add(k); }
      levels(); emit('again'); return true;
    }
  };
  return {
    S, F, C, ev, sl, L, tick, act, cost, levels, height, water, wl, cell, bed, exposed, mudLeft, waterLeft, waterAll, toolRate, pumpPlan,
    revealed, pieceClean, FISH_ALL, setCells, packCells, packGrid, loadGrid, dirty,
    save() { return Object.assign({}, S, { g: packGrid() }); }
  };
}
