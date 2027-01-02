/* QƏHVƏ KÜÇƏSİ — oyunun məntiqi (qrafikasız). Onlayn otaqda bunu yalnız otağı quran işlədir,
   qonaqlar əməllərini göndərir və vəziyyətin surətini alır. p = oyunçunun yeri (0-3). */
import * as D from './data.js';

const rnd = Math.random;
const pick = a => a[Math.floor(rnd() * a.length)];
const SEATS = 4;

export function fresh() {
  return {
    v: 1, day: 1, clock: 0, phase: 'prep', money: 120, xp: 0, rate: 3.2, nid: 1, ct: 3,
    b: Object.fromEntries(D.BUY_KEYS.map(k => [k, 0])),
    cups: D.CUPS0, sink: 0, wash: 0, hw: 0,
    grp: [{ s: 0, t: 0 }, { s: 0, t: 0 }], stm: { s: 0, f: 0, q: 1 }, pot: { n: 0, s: 0, t: 0 },
    ov: [{ s: 0, t: 0 }, { s: 0, t: 0 }], ts: { s: 0, t: 0 },
    tr: [[], [], [], []],
    tb: D.TABLES.map(() => ({ d: 0, c: 0 })),
    cu: [], sp: [],
    sh: D.SHOPS.map((_, i) => ({ s: 0, w: [], t: 0, d: 0, dd: 0, dt: 0, nx: 14 + i * 9 })),
    td: { earn: 0, tips: 0, cost: 0, served: 0, lost: 0 },
    sum: null, days: 0, bestDay: 0, tut: 0
  };
}

export function create(saved) {
  const S = Object.assign(fresh(), saved || {});
  S.b = Object.assign(fresh().b, S.b || {});
  S.tr = [[], [], [], []];
  const ev = [];           // qrafika üçün hadisələr (səs, yazı): [növ, ...]
  const emit = (...e) => { ev.push(e); if (ev.length > 60) ev.shift(); };

  const level = () => { let l = 0; for (let i = 0; i < D.LEVELS.length; i++) if (S.xp >= D.LEVELS[i]) l = i; return l; };
  const lv = () => level() + 1;                 // 1..7
  const trayCap = () => [2, 3, 4, 6][S.b.tray];
  const tray = p => S.tr[p] || (S.tr[p] = []);
  const space = p => tray(p).length < trayCap();
  const menu = () => D.ITEM_KEYS.filter(k => { const it = D.ITEMS[k]; return it.lv <= lv() && (!it.need || S.b[it.need]); });
  const spend = c => { S.money -= c; S.td.cost += c; };
  const rush = () => { const h = D.clockH(S.clock), g = (c, w) => Math.exp(-((h - c) ** 2) / w); return 1 + 0.9 * g(9, 0.6) + 0.7 * g(13, 0.8) + 0.8 * g(18, 0.8); };
  const patience = () => 95 * (S.b.radio ? 1.2 : 1) * (1 + 0.08 * (S.rate - 3));
  const SHOP_PAT = () => 120 * (S.b.radio ? 1.1 : 1);
  const tablesOpen = () => D.tablesOn(S.b);
  const grade = sc => { S.rate += (sc - S.rate) * 0.05; S.rate = Math.max(0.5, Math.min(5, S.rate)); };

  function pay(k, q, frac, shop) {
    const it = D.ITEMS[k];
    const base = it.p * (0.55 + 0.45 * q);
    let tip = it.p * 0.55 * frac * (S.rate / 5) * (0.4 + 0.6 * q);
    if (shop && frac > 0.72) tip += it.p * 0.45;            // qonşuya tez çatdırılanda əlavə
    S.money += base + tip; S.td.earn += base; S.td.tips += tip; S.td.served++; S.xp++;
    grade(5 * (0.45 * q + 0.55 * frac));
    return base + tip;
  }

  /* ---------- müştəri və sifarişlər ---------- */
  function wants(n) {
    const m = menu(), w = [];
    for (let i = 0; i < n; i++) {
      // yeni açılan məhsullar bir az tez-tez istənir
      const L = []; m.forEach((k, j) => { for (let r = 0; r < 1 + j * 0.6; r++) L.push(k); });
      w.push(pick(L));
    }
    return w;
  }
  function spawnCustomer() {
    const free = tablesOpen().filter(i => !S.tb[i].c && !S.tb[i].d);
    if (!free.length) return false;
    const tb = pick(free), n = rnd() < 0.72 ? 1 : 2;
    const walk = (Math.abs(D.ENTRY[0][0]) + Math.hypot(D.TABLES[tb][0], D.TABLES[tb][1])) / 1.45;
    const c = { id: S.nid++, tb, w: wants(n), g: [], s: 0, t: walk, t0: walk, pat: patience(), look: Math.floor(rnd() * 1e6), from: rnd() < 0.5 ? 0 : 1, n };
    S.tb[tb].c = c.id; S.cu.push(c);
    return true;
  }
  function shopOrder(i) {
    const sh = S.sh[i], m = menu();
    const n = rnd() < 0.45 ? 1 : rnd() < 0.8 ? 2 : 3;
    sh.s = 1; sh.t = 0; sh.w = []; for (let j = 0; j < n; j++) sh.w.push(pick(m.filter(k => k !== 'lim' || rnd() < 0.5)));
    emit('call', i);
  }

  /* ---------- əməllər ---------- */
  const act = {
    use(p, st, i = 0) {
      const T = tray(p);
      switch (st) {
        case 'group': {
          const g = S.grp[i]; if (!g || (i === 1 && !S.b.group)) return 0;
          if (g.s === 0) { if (S.cups <= 0) { emit('nocup', p); return 0; } S.cups--; g.s = 1; g.t = 0; spend(D.ITEMS.esp.c); emit('brew', i); return 1; }
          if (g.s === 2) { if (!space(p)) { emit('full', p); return 0; } const q = g.t < D.READY_OK ? 1 : Math.max(0.3, 1 - (g.t - D.READY_OK) / (D.READY_BAD - D.READY_OK) * 0.7); T.push(['esp', +q.toFixed(2)]); g.s = 0; g.t = 0; emit('take', p, 'esp'); return 1; }
          return 0;
        }
        case 'steamer': {
          if (!S.b.steamer) return 0; const m = S.stm;
          if (m.s === 0) { const j = T.findIndex(x => x[0] === 'esp'); if (j < 0) { emit('needEsp', p); return 0; } m.q = T[j][1]; T.splice(j, 1); m.s = 1; m.f = 0; spend(0.35); emit('steam', p); return 1; }
          if (!space(p) && m.f >= D.FOAM.lat[0]) { emit('full', p); return 0; }
          let k = 'esp', q = m.q;
          if (m.f >= D.FOAM.burn) { k = 'lat'; q = m.q * 0.3; emit('burnt', p); }
          else if (m.f >= D.FOAM.kap[0] && lv() >= D.ITEMS.kap.lv) k = 'kap';
          else if (m.f >= D.FOAM.lat[0]) k = 'lat';
          T.push([k, +q.toFixed(2)]); m.s = 0; m.f = 0; emit('take', p, k); return 1;
        }
        case 'pot': {
          const o = S.pot;
          if (o.n > 0) { if (S.cups <= 0) { emit('nocup', p); return 0; } if (!space(p)) { emit('full', p); return 0; } S.cups--; o.n--; T.push(['ame', 0.78]); emit('take', p, 'ame'); return 1; }
          if (o.s === 0) { o.s = 1; o.t = 0; spend(D.ITEMS.ame.c * 3); emit('pot', p); return 1; }
          return 0;
        }
        case 'oven': case 'toster': {
          const o = st === 'oven' ? S.ov[i] : S.ts, C = st === 'oven' ? D.OVEN : D.TOSTER, k = st === 'oven' ? 'kru' : 'sen';
          if (!o || !S.b[st] || lv() < D.ITEMS[k].lv) return 0;
          if (o.s === 0) { o.s = 1; o.t = 0; spend(D.ITEMS[k].c); emit('bake', p); return 1; }
          if (o.s === 2) { if (!space(p)) { emit('full', p); return 0; } if (o.t >= C.burn - C.bake) T.push(['x', 0]); else T.push([k, +(o.t < C.ok ? 1 : 0.6).toFixed(2)]); o.s = 0; o.t = 0; emit('take', p, k); return 1; }
          return 0;
        }
        case 'fridge': {
          if (!S.b.fridge || lv() < D.ITEMS.lim.lv) return 0;
          if (S.cups <= 0) { emit('nocup', p); return 0; } if (!space(p)) { emit('full', p); return 0; }
          S.cups--; spend(D.ITEMS.lim.c); T.push(['lim', 1]); emit('take', p, 'lim'); return 1;
        }
        case 'sink': {
          const n = T.filter(x => x[0] === 'd').length; if (!n) return 0;
          S.tr[p] = T.filter(x => x[0] !== 'd'); S.sink += n; emit('clink', p); return n;
        }
        case 'trash': {
          for (let j = T.length - 1; j >= 0; j--) { const k = T[j][0]; if (k === 'd') continue; T.splice(j, 1); if (D.ITEMS[k] && D.ITEMS[k].cup) S.sink++; emit('trash', p); return 1; }
          return 0;
        }
      }
      return 0;
    },
    wash(p, amt) {
      if (S.sink <= 0 || !(amt > 0)) return 0;
      S.wash += Math.min(amt, 1);
      let n = 0; while (S.wash >= D.WASH && S.sink > 0) { S.wash -= D.WASH; S.sink--; S.cups++; n++; }
      if (S.sink <= 0) S.wash = 0;
      if (n) emit('washed', p, n);
      return amt;
    },
    serve(p, id) {
      const c = S.cu.find(x => x.id === id); if (!c || c.s !== 1) return 0;
      const T = tray(p); let got = 0;
      for (let j = 0; j < c.w.length; j++) {
        const k = c.w[j]; const at = T.findIndex(x => x[0] === k); if (at < 0) continue;
        const it = T.splice(at, 1)[0]; c.w.splice(j, 1); j--; c.g.push(k);
        const m = pay(k, it[1], Math.max(0, c.t / c.pat), false); got++; emit('paid', p, +m.toFixed(2), c.tb);
      }
      if (!got) { emit('wrong', p); return 0; }
      if (!c.w.length) { c.s = 2; c.t = 14 + rnd() * 10; emit('happy', c.tb); }
      return got;
    },
    deliver(p, i) {
      const sh = S.sh[i]; if (!sh || sh.s !== 1) return 0;
      const T = tray(p); let got = 0, cups = 0;
      for (let j = 0; j < sh.w.length; j++) {
        const k = sh.w[j]; const at = T.findIndex(x => x[0] === k); if (at < 0) continue;
        const it = T.splice(at, 1)[0]; sh.w.splice(j, 1); j--;
        const m = pay(k, it[1], Math.max(0, 1 - sh.t / SHOP_PAT()), true); got++; if (D.ITEMS[k].cup) cups++; emit('paidShop', p, +m.toFixed(2), i);
      }
      if (!got) { emit('wrong', p); return 0; }
      sh.dd += cups; if (cups) sh.dt = 35 + rnd() * 15;
      if (!sh.w.length) { sh.s = 0; sh.t = 0; sh.nx = 40 + rnd() * 60; emit('shopDone', i); }
      return got;
    },
    collect(p, kind, i) {
      const o = kind === 'shop' ? S.sh[i] : S.tb[i]; if (!o || o.d <= 0) return 0;
      const T = tray(p); let n = 0;
      while (o.d > 0 && T.length < trayCap()) { o.d--; T.push(['d', 0]); n++; }
      if (!n) { emit('full', p); return 0; }
      emit('clink', p); return n;
    },
    sweep(p, id, amt) {
      const s = S.sp.find(x => x.id === id); if (!s || !(amt > 0)) return 0;
      s.a -= Math.min(amt, 1); if (s.a <= 0) { S.sp = S.sp.filter(x => x !== s); emit('clean', p); }
      return 1;
    },
    buy(p, key) {
      const B = D.BUYS[key]; if (!B) return 0; const i = S.b[key];
      if (i >= B.max || lv() < B.lv(i)) return 0; const c = B.cost(i); if (S.money < c) return 0;
      S.money -= c; S.b[key]++;
      if (key === 'cups') S.cups += 4;
      emit('buy', p, key); return 1;
    },
    start(p) {
      if (S.phase === 'open') return 0;
      if (S.phase === 'sum') S.day++;
      S.phase = 'open'; S.clock = 0; S.ct = 4; S.sum = null; S.td = { earn: 0, tips: 0, cost: 0, served: 0, lost: 0 };
      S.sh.forEach((sh, i) => { sh.s = 0; sh.w = []; sh.nx = 12 + i * 8 + rnd() * 10; });
      emit('open', p); return 1;
    }
  };

  /* ---------- zaman ---------- */
  function endDay() {
    const rent = D.RENT(lv());
    S.money -= rent;
    const profit = S.td.earn + S.td.tips - S.td.cost - rent;
    S.sum = { day: S.day, earn: S.td.earn, tips: S.td.tips, cost: S.td.cost, rent, profit, served: S.td.served, lost: S.td.lost, rate: S.rate, lv: lv() };
    S.days++; if (profit > S.bestDay) S.bestDay = profit;
    S.phase = 'sum'; emit('close');
  }
  function tick(dt) {
    if (S.phase !== 'open') return;
    S.clock += dt;
    const open = S.clock < D.DAY;
    // avadanlıq
    const brew = D.BREW[S.b.speed];
    S.grp.forEach((g, i) => { if (g.s === 1) { g.t += dt; if (g.t >= brew) { g.s = 2; g.t = 0; emit('ready', 'group', i); } } else if (g.s === 2) g.t += dt; });
    if (S.stm.s === 1) { S.stm.f = Math.min(1.3, S.stm.f + D.FOAM_RATE * dt); }
    if (S.pot.s === 1) { S.pot.t += dt; if (S.pot.t >= D.POT_BREW) { S.pot.s = 0; S.pot.n = D.POT_N; emit('ready', 'pot', 0); } }
    const bake = (o, C, st, i) => { if (o.s === 1) { o.t += dt; if (o.t >= C.bake) { o.s = 2; o.t = 0; emit('ready', st, i); } } else if (o.s === 2) { const was = o.t < C.burn - C.bake; o.t += dt; if (was && o.t >= C.burn - C.bake) emit('smoke', st, i); } };
    S.ov.forEach((o, i) => bake(o, D.OVEN, 'oven', i)); bake(S.ts, D.TOSTER, 'toster', 0);
    if (S.b.helper && S.sink > 0) { S.hw += dt; const per = D.HELPER[S.b.helper]; while (S.hw >= per && S.sink > 0) { S.hw -= per; S.sink--; S.cups++; } } else S.hw = 0;

    // yeni müştərilər
    if (open) {
      S.ct -= dt * rush();
      if (S.ct <= 0) {
        const ok = spawnCustomer();
        const base = 21 / (1 + 0.13 * level()) / (0.7 + S.rate * 0.1) / (S.b.neon ? 1.15 : 1);
        S.ct = ok ? base * (0.6 + rnd() * 0.8) : 3;
      }
    }
    for (const c of S.cu) {
      c.t -= dt;
      if (c.t > 0) continue;
      if (c.s === 0) { c.s = 1; c.t = c.pat; emit('sit', c.tb); }
      else if (c.s === 1) { c.s = 3; c.t = 12; S.tb[c.tb].c = 0; S.tb[c.tb].d += c.g.filter(k => D.ITEMS[k].cup).length; S.td.lost++; grade(1.5); emit('angry', c.tb); }
      else if (c.s === 2) {
        c.s = 3; c.t = 12; const tb = S.tb[c.tb]; tb.c = 0;
        tb.d += c.g.filter(k => D.ITEMS[k].cup).length;
        if (rnd() < 0.14) { const t = D.TABLES[c.tb]; S.sp.push({ id: S.nid++, x: +(t[0] + (rnd() - 0.5) * 1.4).toFixed(2), z: +(t[1] + 0.8 + rnd() * 0.4).toFixed(2), a: 1 }); emit('spill', c.tb); }
      }
      else if (c.s === 3) c.dead = 1;
    }
    S.cu = S.cu.filter(c => !c.dead);
    // qonşular
    const nShops = D.SHOPS_AT[level()];
    S.sh.forEach((sh, i) => {
      if (sh.dd > 0) { sh.dt -= dt; if (sh.dt <= 0) { sh.d += sh.dd; sh.dd = 0; } }
      if (i >= nShops) return;
      if (sh.s === 0) { if (open) { sh.nx -= dt * rush(); if (sh.nx <= 0) shopOrder(i); } }
      else { sh.t += dt; if (!open) { sh.s = 0; sh.w = []; } else if (sh.t > SHOP_PAT()) { sh.s = 0; sh.w = []; sh.nx = 50 + rnd() * 50; S.td.lost++; grade(1.8); emit('shopLost', i); } }
    });
    if (S.sp.length) S.rate = Math.max(0.5, S.rate - 0.0015 * dt * S.sp.length);
    if (!open && !S.cu.length) endDay();
  }

  function save() {
    const o = JSON.parse(JSON.stringify(S));
    // sinidəki fincanlar itməsin: yuyucuya qayıdır
    o.tr.forEach(T => T.forEach(x => { if (x[0] === 'd' || (D.ITEMS[x[0]] && D.ITEMS[x[0]].cup)) o.sink++; }));
    o.tr = [[], [], [], []]; return o;
  }
  function cupsAll() {
    let n = S.cups + S.sink;
    S.tr.forEach(T => T.forEach(x => { if (x[0] === 'd' || (D.ITEMS[x[0]] && D.ITEMS[x[0]].cup)) n++; }));
    S.tb.forEach(t => { n += t.d; }); S.sh.forEach(s => { n += s.d + s.dd; });
    S.grp.forEach(g => { if (g.s) n++; }); if (S.stm.s) n++;
    S.cu.forEach(c => { if (c.s === 1 || c.s === 2) n += c.g.filter(k => D.ITEMS[k].cup).length; });
    return n;
  }
  return { S, act, tick, ev, cupsAll, level, lv, trayCap, menu, save, rush, tablesOpen, SHOP_PAT, patience };
}
