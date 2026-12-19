// Happy Exile · motor de crafteo. Sin dependencias: se usa en un Web Worker y en las pruebas de Node.
// Reglas de Path of Exile 2 (1.0). Los pesos son estimaciones de la comunidad.

export const MATS = {
  transmute: 'Orb of Transmutation', transmuteG: 'Greater Orb of Transmutation', transmuteP: 'Perfect Orb of Transmutation',
  augment: 'Orb of Augmentation', augmentG: 'Greater Orb of Augmentation', augmentP: 'Perfect Orb of Augmentation',
  regal: 'Regal Orb', regalG: 'Greater Regal Orb', regalP: 'Perfect Regal Orb',
  exalt: 'Exalted Orb', exaltG: 'Greater Exalted Orb', exaltP: 'Perfect Exalted Orb',
  chaos: 'Chaos Orb', chaosG: 'Greater Chaos Orb', chaosP: 'Perfect Chaos Orb',
  alch: 'Orb of Alchemy', annul: 'Orb of Annulment', fracture: 'Fracturing Orb',
  oSinCor: 'Omen of Sinistral Coronation', oDexCor: 'Omen of Dextral Coronation', oHomCor: 'Omen of Homogenising Coronation',
  oSinEx: 'Omen of Sinistral Exaltation', oDexEx: 'Omen of Dextral Exaltation', oGrEx: 'Omen of Greater Exaltation', oHomEx: 'Omen of Homogenising Exaltation',
  oSinEr: 'Omen of Sinistral Erasure', oDexEr: 'Omen of Dextral Erasure', oWhit: 'Omen of Whittling',
  oSinAn: 'Omen of Sinistral Annulment', oDexAn: 'Omen of Dextral Annulment', oLight: 'Omen of Light',
  oSinCr: 'Omen of Sinistral Crystallisation', oDexCr: 'Omen of Dextral Crystallisation',
  oSinNe: 'Omen of Sinistral Necromancy', oDexNe: 'Omen of Dextral Necromancy', oEcho: 'Omen of Abyssal Echoes',
  oLiege: 'Omen of the Liege', oBlack: 'Omen of the Blackblooded', oSov: 'Omen of the Sovereign',
};
const FLOOR = { transmute: 0, transmuteG: 44, transmuteP: 70, augment: 0, augmentG: 44, augmentP: 70, regal: 0, regalG: 35, regalP: 50, exalt: 0, exaltG: 35, exaltP: 50, chaos: 0, chaosG: 35, chaosP: 50 };
// Augurios de señor del abismo: garantizan que una de las tres opciones del hueso sea de ese señor (solo armas y joyería)
export const LORDS = { oLiege: 'Amanamu', oBlack: 'Kurgal', oSov: 'Ulaman' };
const BONES = { weapon: 'Jawbone', armour: 'Rib', jewellery: 'Collarbone', jewel: 'Cranium' };
export function boneKind(type) {
  if (type === 'Jewel') return 'jewel';
  if (['Amulet', 'Ring', 'Belt'].includes(type)) return 'jewellery';
  if (['Helmet', 'Gloves', 'Boots', 'Body Armour'].includes(type)) return 'armour';
  if (type === 'Shield' || type === 'Focus') return null;
  return 'weapon';
}
export const skeleton = s => s.replace(/\(-?[\d.]+--?[\d.]+\)|-?\d+(\.\d+)?/g, '#');

/** Prepara el contexto de una base: modificadores que pueden salir, con su peso. */
export function makeContext(data, weights, base, ilvl) {
  const pool = data.pools[base.p], W = weights && weights.grupos[base.p];
  const mods = [];
  pool.mods.forEach((id, i) => {
    const m = data.mods[id];
    if (m.l > ilvl) return;
    const w = W && W.w ? W.w[i] : null;
    mods.push({ id, side: m.t, g: m.g, l: m.l, w: w == null ? 1 : Math.abs(w), guess: w == null || w < 0, x: m.x, n: m.n, tg: m.tg || [], fam: m.t + '|' + m.g + '|' + m.x.map(skeleton).join('\n') });
  });
  const des = pool.des.map(id => { const m = data.mods[id]; return { id, side: m.t, g: m.g, l: m.l, w: 1, des: true, x: m.x, n: m.n, tg: m.tg || [], fam: 'D|' + m.t + '|' + m.g + '|' + m.x.map(skeleton).join('\n') }; }).filter(m => m.l <= ilvl);
  const ess = [];
  for (const e of data.essences) {
    const mid = pool.es && e.m[pool.es];
    if (!mid || !data.mods[mid]) continue;
    const m = data.mods[mid];
    const perfect = /^(Perfect|Essence of (Hysteria|Delirium|Horror|Insanity|the Abyss))/.test(e.n);
    ess.push({ name: e.n, perfect, mod: { id: mid, side: m.t, g: m.g, l: m.l, x: m.x, n: m.n, tg: m.tg || [], ess: true, fam: m.t + '|' + m.g + '|' + m.x.map(skeleton).join('\n') } });
  }
  let lim = pool.type === 'Jewel' ? 2 : 3, limP = lim, limS = lim;
  for (const t of base.imp || []) { const k = t.match(/([+-]\d+) (Prefix|Suffix) Modifiers? allowed/); if (k) { if (k[2] === 'Prefix') limP += +k[1]; else limS += +k[1]; } }
  return { data, base, ilvl, pool, mods, des, ess, limP, limS, quality: W ? W.q : 0, cov: W ? W.cov : 0, bone: boneKind(pool.type) };
}
/** Familias de modificadores disponibles, con sus niveles ordenados de mejor a peor. */
export function families(ctx) {
  const F = new Map();
  const put = (m, src) => {
    let f = F.get(m.fam);
    if (!f) F.set(m.fam, f = { fam: m.fam, side: m.side, g: m.g, tg: m.tg, des: !!m.des, essOnly: src === 'ess', tiers: [] });
    if (src !== 'ess') f.essOnly = false;
    if (!f.tiers.some(t => t.id === m.id)) f.tiers.push({ id: m.id, l: m.l, x: m.x, n: m.n, w: m.w || 0, guess: m.guess, ess: src === 'ess' });
  };
  ctx.mods.forEach(m => put(m, 'n')); ctx.des.forEach(m => put(m, 'd')); ctx.ess.forEach(e => { if (e.mod.side) put(e.mod, 'ess'); });
  for (const f of F.values()) f.tiers.sort((a, b) => b.l - a.l);
  return [...F.values()];
}

/* ------------------------------------------------------------------ simulación exacta de un objeto
   item = { r: 0 normal | 1 mágico | 2 raro, mods: [{id, side, g, l, fam, crafted, des, frac}] } */
const limits = (ctx, r) => r === 1 ? [1, 1] : [ctx.limP, ctx.limS];
const count = (item, side) => item.mods.reduce((n, m) => n + (m.side === side), 0);
function pickWeighted(list, rnd) {
  let t = 0; for (const m of list) t += m.w;
  if (t <= 0) return null;
  let x = rnd() * t;
  for (const m of list) { x -= m.w; if (x < 0) return m; }
  return list[list.length - 1];
}
function addRandom(ctx, item, floor, side, rnd, tag) {
  const [lp, ls] = limits(ctx, item.r), np = count(item, 'p'), ns = count(item, 's');
  const used = new Set(item.mods.map(m => m.g));
  const l = ctx.mods.filter(m => m.l >= floor && !used.has(m.g) && (m.side === 'p' ? np < lp : ns < ls) && (!side || m.side === side) && (!tag || m.tg.some(t => tag.has(t))));
  const m = pickWeighted(l, rnd);
  if (m) item.mods.push({ ...m });
  return m;
}
const fixed = m => m.frac;
function removeRandom(item, side, rnd, how) {
  let l = item.mods.filter(m => !fixed(m) && (!side || m.side === side));
  if (how === 'low' && l.length) { const lv = m => m.des && m.hidden ? 1 : m.l; const mn = Math.min(...l.map(lv)); l = l.filter(m => lv(m) === mn); }
  if (how === 'des') l = l.filter(m => m.des);
  if (!l.length) return null;
  const m = l[Math.floor(rnd() * l.length)];
  item.mods.splice(item.mods.indexOf(m), 1);
  return m;
}
/** Comprueba si una acción se puede usar en el objeto. */
export function canUse(ctx, item, a) {
  const [lp, ls] = limits(ctx, item.r), np = count(item, 'p'), ns = count(item, 's'), n = np + ns;
  const free = np < lp || ns < ls;
  if (FLOOR[a.orb] > ctx.ilvl) return false;
  switch (a.k) {
    case 'transmute': return item.r === 0;
    case 'augment': return item.r === 1 && free;
    case 'regal': return item.r === 1;
    case 'alch': return item.r < 2;
    case 'ess': return item.r === 1 && !item.mods.some(m => m.g === a.e.mod.g || m.crafted);
    case 'exalt': { const f = a.side === 'p' ? lp - np : a.side === 's' ? ls - ns : lp - np + ls - ns; return item.r === 2 && f >= (a.two ? 2 : 1); }
    case 'chaos': return item.r === 2 && item.mods.some(m => !fixed(m) && (!a.side || m.side === a.side));
    case 'annul': return item.r > 0 && item.mods.some(m => !fixed(m) && (!a.side || m.side === a.side) && (!a.light || m.des));
    case 'pess': return item.r === 2 && !item.mods.some(m => m.crafted) && n > 0;
    case 'fracture': return item.r === 2 && !item.mods.some(m => m.frac) && item.mods.length >= 4;
    case 'bone': return item.r === 2 && !!ctx.bone && ctx.des.length > 0 && (!a.lord || (loreOk(ctx) && ctx.des.some(m => m.id.includes(LORDS[a.lord])))) && !item.mods.some(m => m.des) && !(a.tier === 'Gnawed' && ctx.ilvl > 64);
  }
  return false;
}
/** Primera mitad del hueso: si el objeto está lleno quita un modificador y deja listo el reparto de 3 opciones al azar. */
export function boneStart(ctx, item, a, rnd, ch) {
  const np = count(item, 'p'), ns = count(item, 's');
  let side = a.side;
  if (np >= ctx.limP && ns >= ctx.limS) { const r = removeRandom(item, side, rnd); if (r) ch.removed.push(r); side = r && r.side; }
  const used = new Set(item.mods.map(m => m.g));
  const np2 = count(item, 'p'), ns2 = count(item, 's');
  const pool = ctx.des.filter(m => !used.has(m.g) && (side ? m.side === side : m.side === 'p' ? np2 < ctx.limP : ns2 < ctx.limS) && !(a.tier === 'Ancient' && m.l < 40));
  const roll = () => {
    const c = [...pool], o = [], pick = l => { const m = l[Math.floor(rnd() * l.length)]; o.push(m); c.splice(c.indexOf(m), 1); };
    if (a.lord) { const l = c.filter(m => m.id.includes(LORDS[a.lord])); if (l.length) pick(l); }
    while (o.length < 3 && c.length) pick(c);
    return o;
  };
  return { roll, pool };
}
const loreOk = ctx => ctx.bone === 'weapon' || ctx.bone === 'jewellery';
/** Aplica una acción al objeto (lo modifica) y devuelve qué ha cambiado. */
export function apply(ctx, item, a, rnd, want) {
  const ch = { added: [], removed: [] };
  const add = (floor, side, tag) => { const m = addRandom(ctx, item, floor, side, rnd, tag); if (m) ch.added.push(m); };
  const rem = (side, how) => { const m = removeRandom(item, side, rnd, how); if (m) ch.removed.push(m); return m; };
  const f = FLOOR[a.orb] || 0;
  const tags = () => { const s = new Set(); item.mods.forEach(m => m.tg.forEach(t => s.add(t))); return s; };
  switch (a.k) {
    case 'transmute': item.r = 1; add(f); break;
    case 'augment': add(f); break;
    case 'regal': item.r = 2; add(f, a.side, a.hom && tags()); break;
    case 'alch': item.r = 2; ch.removed = item.mods; item.mods = []; for (let i = 0; i < 4; i++) add(0); break;
    case 'ess': item.r = 2; { const m = { ...a.e.mod, crafted: true }; item.mods.push(m); ch.added.push(m); } break;
    case 'exalt': add(f, a.side, a.hom && tags()); if (a.two) add(f, a.side, a.hom && tags()); break;
    case 'chaos': rem(a.side, a.low && 'low'); add(f); break;
    case 'annul': rem(a.side, a.light && 'des'); break;
    case 'pess': {
      const g = item.mods.find(m => m.g === a.e.mod.g && !m.frac), side = a.e.mod.side, full = count(item, side) >= (side === 'p' ? ctx.limP : ctx.limS);
      if (g) { item.mods.splice(item.mods.indexOf(g), 1); ch.removed.push(g); } else rem(a.side || (full ? side : null));
      const m = { ...a.e.mod, crafted: true }; item.mods.push(m); ch.added.push(m); break;
    }
    case 'fracture': { const l = item.mods; const m = l[Math.floor(rnd() * l.length)]; m.frac = true; ch.fractured = m; break; }
    case 'bone': {
      const b = boneStart(ctx, item, a, rnd, ch);
      let opts = b.roll();
      ch.options = opts;
      let m = want && opts.find(o => want.has(o.id));
      if (!m && a.echo) { opts = b.roll(); ch.options = ch.options.concat(opts); m = want && opts.find(o => want.has(o.id)); }
      m = m || opts[0];
      if (m) { const c = { ...m }; item.mods.push(c); ch.added.push(c); }
      break;
    }
  }
  return ch;
}

/* ------------------------------------------------------------------ optimizador */
export function boneName(ctx, tier) { return tier + ' ' + BONES[ctx.bone]; }
export function actionCost(ctx, a) {
  const c = {};
  const p = k => { c[MATS[k] || k] = (c[MATS[k] || k] || 0) + 1; };
  const S = { regal: ['oSinCor', 'oDexCor'], exalt: ['oSinEx', 'oDexEx'], chaos: ['oSinEr', 'oDexEr'], annul: ['oSinAn', 'oDexAn'], pess: ['oSinCr', 'oDexCr'], bone: ['oSinNe', 'oDexNe'] };
  if (a.k === 'restart') return { '@base': 1 };
  if (a.k === 'ess' || a.k === 'pess') p(a.e.name);
  else if (a.k === 'bone') p(boneName(ctx, a.tier));
  else p(a.orb || a.k);
  if (a.side && S[a.k]) p(S[a.k][a.side === 'p' ? 0 : 1]);
  if (a.two) p('oGrEx'); if (a.low) p('oWhit'); if (a.light) p('oLight'); if (a.echo) p('oEcho'); if (a.lord) p(a.lord); if (a.hom) p(a.k === 'regal' ? 'oHomCor' : 'oHomEx');
  return c;
}
/** Todas las acciones del emulador manual. */
export function allActions(ctx) {
  const A = [];
  for (const q of ['', 'G', 'P']) { A.push({ k: 'transmute', orb: 'transmute' + q }, { k: 'augment', orb: 'augment' + q }); }
  A.push({ k: 'alch', orb: 'alch' });
  for (const q of ['', 'G', 'P']) { A.push({ k: 'regal', orb: 'regal' + q, side: null }); for (const side of [null, 'p', 's']) A.push({ k: 'exalt', orb: 'exalt' + q, side }, { k: 'exalt', orb: 'exalt' + q, side, two: true }, { k: 'chaos', orb: 'chaos' + q, side }, { k: 'chaos', orb: 'chaos' + q, side, low: true }); }
  for (const side of [null, 'p', 's']) A.push({ k: 'annul', orb: 'annul', side });
  for (const e of ctx.ess) if (e.mod.side) { if (e.perfect) for (const side of [null, 'p', 's']) A.push({ k: 'pess', e, side }); else A.push({ k: 'ess', e }); }
  A.push({ k: 'fracture', orb: 'fracture' });
  if (ctx.bone && ctx.des.length) for (const tier of ctx.bone === 'jewel' ? ['Preserved'] : ['Gnawed', 'Preserved', 'Ancient']) for (const side of [null, 'p', 's']) for (const echo of [false, true]) for (const lord of [null, ...(loreOk(ctx) ? Object.keys(LORDS) : [])]) A.push({ k: 'bone', tier, side, echo, lord });
  A.push({ k: 'annul', orb: 'annul', light: true });
  return A;
}

/** targets: [{fam, minLevel}] o [{ids: [ids de modificador aceptados]}] (pueden ser de varias familias del mismo lado:
 *  «uno de estos») · start: objeto {r, mods} o null para base vacía */
export function makeSolver(ctx, targets, opts) {
  const { price, basePrice = 0, start = null, restart = true } = opts;
  const all = [...ctx.mods, ...ctx.des, ...ctx.ess.map(e => e.mod)];
  const T = targets.map(t => {
    const ok = new Set(t.ids ? t.ids : all.filter(m => m.fam === t.fam && m.l >= t.minLevel).map(m => m.id));
    const ref = all.find(m => ok.has(m.id)) || all.find(m => m.fam === t.fam);
    // grupos que ocupa el objetivo: con «uno de estos» puede ser más de uno
    const gs = new Set(all.filter(m => ok.has(m.id)).map(m => m.g)); if (!gs.size) gs.add(ref.g);
    return { ...t, ok, gs, side: ref.side, g: ref.g, des: !!ref.des };
  });
  const n = T.length;
  // Estado: estados de objetivos (0 falta, 1 logrado, 2 grupo ocupado por otro nivel), basura por lado, rareza,
  // c: objetivo fabricado+1 (o n+1 si ya es basura), f: objetivo fracturado+1, d: profanado basura (0,1=p,2=s)
  const enc = s => s.t.join('') + '|' + s.p + s.s + s.r + '|' + s.c + '|' + s.f + '|' + s.d;
  const sideN = (s, side) => { let k = side === 'p' ? s.p : s.s; for (let i = 0; i < n; i++) if (s.t[i] && T[i].side === side) k++; return k; };
  const done = s => s.t.every(x => x === 1);
  const abstract = item => {
    const s = { t: Array(n).fill(0), p: 0, s: 0, r: item.r, c: 0, f: 0, d: 0 };
    for (const m of item.mods) {
      const i = T.findIndex((t, k) => !s.t[k] && (t.ok.has(m.id) || (t.gs.has(m.g) && t.side === m.side)));
      if (i >= 0) { s.t[i] = T[i].ok.has(m.id) ? 1 : 2; if (m.crafted) s.c = i + 1; if (m.frac) s.f = i + 1; }
      else { m.side === 'p' ? s.p++ : s.s++; if (m.crafted) s.c = n + 1; if (m.frac) s.f = n + 1; if (m.des) s.d = m.side === 'p' ? 1 : 2; }
    }
    return s;
  };
  // pesos agregados por piso de nivel
  const W = {};
  const agg = floor => {
    if (W[floor]) return W[floor];
    const o = { ok: Array(n).fill(0), bad: Array(n).fill(0), other: { p: 0, s: 0 }, avg: { p: 0, s: 0 } };
    const G = { p: new Map(), s: new Map() };
    for (const m of ctx.mods) {
      if (m.l < floor) continue;
      let i = T.findIndex(t => t.ok.has(m.id)); if (i >= 0) { o.ok[i] += m.w; continue; }
      i = T.findIndex(t => t.gs.has(m.g) && t.side === m.side && !t.des); if (i >= 0) { o.bad[i] += m.w; continue; }
      G[m.side].set(m.g, (G[m.side].get(m.g) || 0) + m.w);
    }
    for (const side of ['p', 's']) { let a = 0, b = 0; for (const w of G[side].values()) { a += w; b += w * w; } o.other[side] = a; o.avg[side] = a ? b / a : 0; }
    return W[floor] = o;
  };
  const clone = s => ({ t: s.t.slice(), p: s.p, s: s.s, r: s.r, c: s.c, f: s.f, d: s.d });
  const lim = r => r === 1 ? [1, 1] : [ctx.limP, ctx.limS];
  // distribución al añadir un modificador aleatorio
  function adds(s, floor, side) {
    const o = agg(floor), [lp, ls] = lim(s.r), out = []; let tot = 0;
    for (const sd of ['p', 's']) {
      if (side && side !== sd) continue;
      if (sideN(s, sd) >= (sd === 'p' ? lp : ls)) continue;
      const j = sd === 'p' ? s.p : s.s, oth = Math.max(0, o.other[sd] - j * o.avg[sd]);
      if (oth > 0) { const q = clone(s); sd === 'p' ? q.p++ : q.s++; out.push([q, oth]); tot += oth; }
      for (let i = 0; i < n; i++) if (T[i].side === sd && !s.t[i]) {
        if (T.some((t, k) => k !== i && s.t[k] && [...t.gs].some(g => T[i].gs.has(g)))) continue;
        if (o.ok[i]) { const q = clone(s); q.t[i] = 1; out.push([q, o.ok[i]]); tot += o.ok[i]; }
        if (o.bad[i]) { const q = clone(s); q.t[i] = 2; out.push([q, o.bad[i]]); tot += o.bad[i]; }
      }
    }
    if (!tot) return null;
    for (const x of out) x[1] /= tot;
    return out;
  }
  function removes(s, side, only) {
    const out = []; let tot = 0;
    const put = (q, w) => { out.push([q, w]); tot += w; };
    for (const sd of ['p', 's']) {
      if (side && side !== sd) continue;
      const k = sd === 'p' ? 'p' : 's', dj = s.d === (sd === 'p' ? 1 : 2);
      let j = s[k] - (s.f === n + 1 && 0);
      if (j > 0 && only !== 'des') {
        if (dj) { const q = clone(s); q[k]--; q.d = 0; put(q, 1); j--; }
        if (j > 0) { const q = clone(s); q[k]--; if (q.c === n + 1 && q[k] === 0 && s.p + s.s === 1) q.c = 0; put(q, j); }
      } else if (only === 'des' && dj) { const q = clone(s); q[k]--; q.d = 0; put(q, 1); }
      for (let i = 0; i < n; i++) if (s.t[i] && T[i].side === sd && s.f !== i + 1 && (only !== 'des' || T[i].des)) { const q = clone(s); q.t[i] = 0; if (q.c === i + 1) q.c = 0; put(q, 1); }
    }
    if (!tot) return null;
    for (const x of out) x[1] /= tot;
    return out;
  }
  const merge = list => { const M = new Map(); for (const [q, p] of list) { const k = enc(q), e = M.get(k); if (e) e[1] += p; else M.set(k, [q, p, k]); } return [...M.values()]; };
  const chain = (list, f) => { const o = []; for (const [q, p] of list) { const r = f(q); if (!r) o.push([q, p]); else for (const [q2, p2] of r) o.push([q2, p * p2]); } return merge(o); };
  const FL = { '': 0, G: 1, P: 2 };
  const needSide = (s, sd) => T.some((t, i) => !s.t[i] && t.side === sd && !t.des);
  const essOk = ctx.ess.filter(e => e.mod.side).map(e => ({ e, i: T.findIndex(t => t.ok.has(e.mod.id)) })).filter(x => x.i >= 0);
  const wantDes = T.some(t => t.des);
  function actions(s) {
    const A = [];
    const add = (a, list) => { if (list && list.length) A.push({ a, out: merge(list) }); };
    const usable = orb => FLOOR[orb] <= ctx.ilvl;
    if (s.r === 0) {
      for (const q of ['', 'G', 'P']) if (usable('transmute' + q)) { const z = clone(s); z.r = 1; add({ k: 'transmute', orb: 'transmute' + q }, adds(z, FLOOR['transmute' + q])); }
    }
    if (s.r < 2) { const z = { t: Array(n).fill(0), p: 0, s: 0, r: 2, c: 0, f: 0, d: 0 }; let l = [[z, 1]]; for (let i = 0; i < 4; i++) l = chain(l, q => adds(q, 0)); if (s.r === 0 || !s.t.includes(1)) add({ k: 'alch', orb: 'alch' }, l); }
    if (s.r === 1) {
      if (sideN(s, 'p') + sideN(s, 's') < 2) for (const q of ['', 'G', 'P']) if (usable('augment' + q)) add({ k: 'augment', orb: 'augment' + q }, adds(s, FLOOR['augment' + q]));
      const z = clone(s); z.r = 2;
      for (const q of ['', 'G', 'P']) if (usable('regal' + q)) add({ k: 'regal', orb: 'regal' + q, side: null }, adds(z, FLOOR['regal' + q], null));
      for (const { e, i } of essOk) if (!e.perfect && !s.t[i] && !T.some((t, k) => s.t[k] && [...t.gs].some(g => T[i].gs.has(g)))) { const q = clone(z); q.t[i] = 1; q.c = i + 1; add({ k: 'ess', e }, [[q, 1]]); }
    }
    if (s.r === 2) {
      const [lp, ls] = lim(2), np = sideN(s, 'p'), ns = sideN(s, 's');
      for (const q of ['', 'G', 'P']) {
        if (!usable('exalt' + q)) continue;
        for (const side of [null, 'p', 's']) {
          const libre = side === 'p' ? lp - np : side === 's' ? ls - ns : lp - np + ls - ns;
          if (libre > 0 && (!side ? needSide(s, 'p') || needSide(s, 's') : needSide(s, side))) {
            add({ k: 'exalt', orb: 'exalt' + q, side }, adds(s, FLOOR['exalt' + q], side));
            if (libre > 1) add({ k: 'exalt', orb: 'exalt' + q, side, two: true }, chain(adds(s, FLOOR['exalt' + q], side) || [], x => adds(x, FLOOR['exalt' + q], side)));
          }
          const r = removes(s, side);
          if (r && (needSide(s, 'p') || needSide(s, 's') || s.t.includes(2))) add({ k: 'chaos', orb: 'chaos' + q, side }, chain(r, x => adds(x, FLOOR['chaos' + q])));
        }
      }
      const junk = s.p + s.s > 0 || s.t.includes(2);
      if (junk) for (const side of [null, 'p', 's']) add({ k: 'annul', orb: 'annul', side }, removes(s, side));
      if (!s.c) for (const { e, i } of essOk) if (e.perfect && s.t[i] !== 1) for (const side of [null, 'p', 's']) {
        const sd = T[i].side, full = sideN(s, sd) >= (sd === 'p' ? lp : ls);
        if (side && full && side !== sd) continue;
        let r = s.t[i] === 2 ? [[(() => { const q = clone(s); q.t[i] = 0; return q; })(), 1]] : removes(s, side || (full ? sd : null));
        if (!r) r = [[clone(s), 1]];
        add({ k: 'pess', e, side }, r.map(([q, p]) => { const z = clone(q); z.t[i] = 1; z.c = i + 1; return [z, p]; }));
      }
      const tot = np + ns;
      if (!s.f && tot >= 4 && n > 1 && s.t.includes(1)) {
        const l = []; for (let i = 0; i < n; i++) if (s.t[i]) { const q = clone(s); if (s.t[i] === 1) { q.f = i + 1; l.push([q, 1 / tot]); } else { q.f = n + 1; l.push([q, 1 / tot]); } }
        if (s.p + s.s) { const q = clone(s); q.f = n + 1; l.push([q, (s.p + s.s) / tot]); }
        add({ k: 'fracture', orb: 'fracture' }, l);
      }
      if (wantDes && ctx.bone) {
        const has = s.d || T.some((t, i) => t.des && s.t[i]);
        if (!has) for (const tier of ctx.bone === 'jewel' ? ['Preserved'] : ['Gnawed', 'Preserved', 'Ancient']) {
          if (tier === 'Gnawed' && ctx.ilvl > 64) continue;
          for (const side of [null, 'p', 's']) for (const echo of [false, true]) for (const lord of [null, ...(loreOk(ctx) ? Object.keys(LORDS) : [])]) {
            const openP = np < lp, openS = ns < ls;
            if (side === 'p' ? !openP : side === 's' ? !openS : !(openP || openS)) continue;
            const pool = ctx.des.filter(m => (side ? m.side === side : m.side === 'p' ? openP : openS) && !(tier === 'Ancient' && m.l < 40));
            if (!pool.length || (lord && !pool.some(m => m.id.includes(LORDS[lord])))) continue;
            const l = []; let miss = 1;
            for (let i = 0; i < n; i++) if (T[i].des && !s.t[i]) {
              const c = pool.filter(m => T[i].ok.has(m.id)).length; if (!c) continue;
              let p1 = 1 - Math.max(0, 1 - Math.min(1, c * Math.min(3, pool.length) / pool.length));
              if (lord) { const lp2 = pool.filter(m => m.id.includes(LORDS[lord])), cl = lp2.filter(m => T[i].ok.has(m.id)).length; p1 = 1 - (1 - cl / lp2.length) * (1 - Math.min(1, 2 * c / pool.length)); }
              if (echo) p1 = 1 - (1 - p1) ** 2;
              const q = clone(s); q.t[i] = 1; l.push([q, p1]); miss -= p1;
            }
            if (!l.length) continue;
            if (miss > 1e-12) { const pj = pool.filter(m => m.side === 'p').length / pool.length; for (const [sd, w] of [['p', pj], ['s', 1 - pj]]) if (w > 0) { const q = clone(s); sd === 'p' ? q.p++ : q.s++; q.d = sd === 'p' ? 1 : 2; l.push([q, miss * w]); } }
            add({ k: 'bone', tier, side, echo, lord }, l);
          }
        }
        if (s.d) add({ k: 'annul', orb: 'annul', light: true }, removes(s, null, 'des'));
      }
    }
    return A;
  }
  // exploración de estados alcanzables
  const S = [], idx = new Map();
  const visit = (s, key) => { const k = key ?? enc(s); let i = idx.get(k); if (i === undefined) { i = S.length; idx.set(k, i); S.push({ s, k, done: done(s), acts: null }); } return i; };
  const fresh = { t: Array(n).fill(0), p: 0, s: 0, r: 0, c: 0, f: 0, d: 0 };
  const s0 = visit(start ? abstract(start) : fresh); let iFresh = restart ? visit(fresh) : -1;
  const MAXS = opts.maxStates || 60000; let truncated = false;
  for (let i = 0; i < S.length; i++) {
    if (S[i].done) { S[i].acts = []; continue; }
    if (S.length > MAXS) { truncated = true; S[i].acts = []; continue; }
    // una pieza fracturada con basura no sirve: solo se puede reiniciar
    const acts = S[i].s.f === n + 1 ? [] : actions(S[i].s);
    S[i].acts = acts.filter(({ a }) => !opts.ban || a.k === 'restart' || !Object.keys(actionCost(ctx, a)).some(opts.ban)).map(({ a, out }) => {
      const mats = actionCost(ctx, a); let c = 0, unknown = false;
      for (const m in mats) { const v = price(m); if (v == null) { unknown = true; c += opts.unknownPrice || 1; } else c += v * mats[m]; }
      return { a, mats, c: Math.max(c, 1e-9), unknown, to: out.map(o => visit(o[0], o[2])), p: out.map(o => o[1]) };
    });
  }
  const N = S.length;
  // orden: de más a menos avanzado, para que el barrido converja rápido
  const score = x => x.s.t.filter(v => v === 1).length * 10 + x.s.r * 3 - (x.s.p + x.s.s) - x.s.t.filter(v => v === 2).length * 1.5;
  const ord = [...S.keys()].sort((a, b) => score(S[b]) - score(S[a]));
  const BIG = 1e15;
  // tablas planas: estado → acciones → resultados (sin el propio estado)
  const sA = new Int32Array(N + 1), aC = [], aO = [0], oT = [], oP = [];
  for (let i = 0; i < N; i++) {
    sA[i] = aC.length;
    if (!S[i].done) for (const A of S[i].acts) {
      let self = 0; for (let j = 0; j < A.to.length; j++) if (A.to[j] === i) self += A.p[j];
      const g = self >= 1 - 1e-12 ? 0 : 1 / (1 - self);
      aC.push(g ? A.c * g : 1e18);
      if (g) for (let j = 0; j < A.to.length; j++) if (A.to[j] !== i) { oT.push(A.to[j]); oP.push(A.p[j] * g); }
      aO.push(oT.length);
    }
  }
  sA[N] = aC.length;
  const AC = Float64Array.from(aC), AO = Int32Array.from(aO), OT = Int32Array.from(oT), OP = Float64Array.from(oP), ORD = Int32Array.from(ord), DONE = Uint8Array.from(S, x => x.done ? 1 : 0);
  /** ruta de menor coste esperado */
  function cheapest() {
    const V = new Float64Array(N), pol = new Int32Array(N).fill(-1), bcost = Math.max(basePrice, 0);
    const solve = (R, tol, sweeps) => {
      for (let it = 0; it < sweeps; it++) {
        let d = false;
        for (let z = 0; z < 2; z++) for (let q = 0; q < N; q++) {
          const i = ORD[z ? N - 1 - q : q]; if (DONE[i]) continue;
          let best = BIG, b = -1;
          if (restart && i !== iFresh) { best = R + bcost; b = -2; }
          for (let k = sA[i], e = sA[i + 1]; k < e; k++) {
            let v = AC[k]; if (v >= best) continue;
            for (let j = AO[k], f = AO[k + 1]; j < f; j++) v += OP[j] * V[OT[j]];
            if (v < best) { best = v; b = k - sA[i]; }
          }
          if (Math.abs(best - V[i]) > tol * (1 + Math.min(best, 1e14))) d = true;
          V[i] = best; pol[i] = b;
        }
        if (!d) break;
      }
    };
    if (!restart) { solve(0, 1e-6, 6000); return { V, pol, R: 0 }; }
    // Iteración de políticas. Con la política fija, K = coste hasta acabar o abandonar y U = probabilidad
    // de acabar; el valor de «empezar de nuevo» es K/U y V = K + (1-U)·R.
    const K = new Float64Array(N), U = Float64Array.from(DONE), ORD_POS = new Int32Array(N); for (let q = 0; q < N; q++) ORD_POS[ORD[q]] = q;
    let R = Infinity;
    // Evaluación de la política: se separan los estados en componentes fuertemente conexas (Tarjan) y se
    // resuelven de las hojas hacia la raíz; solo los ciclos de verdad necesitan iterar.
    const idxT = new Int32Array(N), lowT = new Int32Array(N), onS = new Uint8Array(N), stk = new Int32Array(N), cs = new Int32Array(N), ep = new Int32Array(N);
    const edgeRange = i => { if (DONE[i] || pol[i] < 0) return [0, 0]; const a = sA[i] + pol[i]; return [AO[a], AO[a + 1]]; };
    const relax = i => {
      let k = 0, r = 0;
      if (pol[i] < 0) k = bcost;
      else { const a = sA[i] + pol[i]; k = AC[a]; for (let j = AO[a], f = AO[a + 1]; j < f; j++) { k += OP[j] * K[OT[j]]; r += OP[j] * U[OT[j]]; } }
      const e = Math.abs(k - K[i]) / (k + 1e-9) + Math.abs(r - U[i]) / (r + 1e-12);
      K[i] = k; U[i] = r; return e;
    };
    const evaluate = tol => {
      idxT.fill(0); onS.fill(0); let counter = 1, sp = 0;
      for (let root = 0; root < N; root++) {
        if (idxT[root] || DONE[root]) continue;
        let cp = 0; cs[cp++] = root; idxT[root] = lowT[root] = counter++; stk[sp++] = root; onS[root] = 1; ep[root] = edgeRange(root)[0];
        while (cp) {
          const v = cs[cp - 1], [, end] = edgeRange(v);
          if (ep[v] < end) {
            const w = OT[ep[v]++];
            if (DONE[w]) continue;
            if (!idxT[w]) { idxT[w] = lowT[w] = counter++; stk[sp++] = w; onS[w] = 1; ep[w] = edgeRange(w)[0]; cs[cp++] = w; }
            else if (onS[w] && idxT[w] < lowT[v]) lowT[v] = idxT[w];
          } else {
            cp--;
            if (cp && lowT[v] < lowT[cs[cp - 1]]) lowT[cs[cp - 1]] = lowT[v];
            if (lowT[v] === idxT[v]) {
              const comp = []; let w; do { w = stk[--sp]; onS[w] = 0; comp.push(w); } while (w !== v);
              if (comp.length === 1) relax(v);
              else {
                comp.sort((x, y) => ORD_POS[x] - ORD_POS[y]);
                for (let it = 0; it < 4000; it++) { let d = 0; for (let z = 0; z < 2; z++) for (let q = 0; q < comp.length; q++) { const e = relax(comp[z ? comp.length - 1 - q : q]); if (e > d) d = e; } if (d < tol) break; }
              }
            }
          }
        }
      }
      R = U[iFresh] > 1e-200 ? K[iFresh] / U[iFresh] : Infinity;
      for (let i = 0; i < N; i++) V[i] = DONE[i] ? 0 : K[i] + (1 - U[i]) * R;
    };
    // política inicial: solo acciones que añaden (grafo sin ciclos), maximizando la probabilidad de acabar
    const nm = S.map(x => x.s.p + x.s.s + x.s.t.filter(v => v).length + (x.s.r << 4) + (x.s.f ? .5 : 0));
    const REM = i => k => { const a = sA[i] + k; for (let j = AO[a]; j < AO[a + 1]; j++) if (nm[OT[j]] <= nm[i]) return true; return false; };
    const top = [...S.keys()].sort((x, y) => nm[y] - nm[x]);
    for (const i of top) { if (DONE[i]) continue; const bad = REM(i); let b = -2, bu = 0; for (let k = 0; k < sA[i + 1] - sA[i]; k++) { if (bad(k) || AC[sA[i] + k] > 1e17) continue; let r = 0; const a = sA[i] + k; for (let j = AO[a]; j < AO[a + 1]; j++) r += OP[j] * U[OT[j]]; if (r > bu) { bu = r; b = k; } } pol[i] = b; U[i] = bu; }
    if (!U[iFresh]) { solve(1e6, 1e-3, 400); }
    evaluate(1e-6);
    if (!isFinite(R)) return { V, pol, R: Infinity };
    for (let it = 0; it < 60; it++) {
      let ch = 0;
      for (let i = 0; i < N; i++) {
        if (DONE[i]) continue;
        const cur = V[i]; let best = cur * (1 - 1e-7), b = pol[i];
        if (i !== iFresh && R + bcost < best) { best = R + bcost; b = -2; }
        for (let k = sA[i], e = sA[i + 1]; k < e; k++) { let v = AC[k]; if (v >= best) continue; for (let j = AO[k], f = AO[k + 1]; j < f; j++) v += OP[j] * V[OT[j]]; if (v < best) { best = v; b = k - sA[i]; } }
        if (b !== pol[i]) { pol[i] = b; ch++; }
      }
      const r0 = R; if (!ch) break;
      evaluate(it < 3 ? 1e-5 : 1e-8);
      if (it > 4 && Math.abs(r0 - R) < 1e-6 * R) break;
    }
    return { V, pol, R };
  }
  /** ruta con más probabilidad de acabar el objeto con un máximo de H usos, sin empezar de nuevo */
  function likeliest(H) {
    let P = new Float64Array(N); for (let i = 0; i < N; i++) if (S[i].done) P[i] = 1;
    const layers = [];
    for (let h = 1; h <= H; h++) {
      const X = new Float64Array(N), pol = new Int32Array(N).fill(-1);
      for (let i = 0; i < N; i++) {
        if (S[i].done) { X[i] = 1; continue; }
        let b = 0, bk = -1, bc = Infinity;
        for (let k = 0; k < S[i].acts.length; k++) { const A = S[i].acts[k]; let v = 0; for (let j = 0; j < A.to.length; j++) v += A.p[j] * P[A.to[j]]; if (v > b + 1e-9 || (v > b - 1e-9 && v > 0 && A.c < bc)) { b = Math.max(v, b); bk = k; bc = A.c; } }
        X[i] = b; pol[i] = bk;
      }
      layers.push(pol); P = X;
    }
    return { P, layers, H };
  }
  return { ctx, T, S, idx, s0, iFresh, abstract, enc, cheapest, likeliest, truncated, basePrice, restart, price };
}

/** Simula la política con modificadores reales y devuelve costes, materiales y probabilidades. */
export function simulate(sol, res, { runs = 2000, ms = 2500, rnd = Math.random, start = null, maxSteps = 200000 } = {}) {
  const { ctx, S, idx, T } = sol, want = new Set(T.flatMap(t => [...t.ok]));
  const t0 = Date.now(); const costs = [], first = []; let mats = {}, steps = 0, firstOk = 0, unfinished = 0, done = 0;
  for (let r = 0; r < runs; r++) {
    if (Date.now() - t0 > ms) break;
    let item = start ? { r: start.r, mods: start.mods.map(m => ({ ...m })) } : { r: 0, mods: [] }, c = start ? 0 : sol.basePrice, used = {}, n = 0, restarted = false, h = res.layers ? res.H : 0, ok = false;
    if (!start) used['@base'] = 1;
    for (; n < maxSteps; n++) {
      const s = sol.abstract(item), i = idx.get(sol.enc(s));
      if (i === undefined) { if (!sol.restart) break; item = { r: 0, mods: [] }; restarted = true; c += sol.basePrice; used['@base'] = (used['@base'] || 0) + 1; continue; }
      if (S[i].done) { ok = true; break; }
      const k = res.layers ? (h > 0 ? res.layers[h - 1][i] : -1) : res.pol[i];
      if (res.layers) h--;
      if (k === -2) { item = { r: 0, mods: [] }; restarted = true; c += sol.basePrice; used['@base'] = (used['@base'] || 0) + 1; continue; }
      if (k < 0) break;
      const A = S[i].acts[k];
      if (!canUse(ctx, item, A.a)) { if (!sol.restart) break; item = { r: 0, mods: [] }; restarted = true; c += sol.basePrice; continue; }
      c += A.c; for (const m in A.mats) used[m] = (used[m] || 0) + A.mats[m];
      apply(ctx, item, A.a, rnd, want);
      if ((n & 1023) === 1023 && Date.now() - t0 > ms * 1.5) { n = maxSteps; }
    }
    if (ok) { done++; if (!restarted) firstOk++; } else if (!res.layers) { unfinished++; continue; }
    costs.push(c); steps += n; for (const m in used) mats[m] = (mats[m] || 0) + used[m];
  }
  costs.sort((a, b) => a - b); const k = costs.length;
  for (const m in mats) mats[m] /= k || 1;
  return { runs: k, unfinished, done, pDone: done / ((k + unfinished) || 1), pFirst: firstOk / ((k + unfinished) || 1), mean: costs.reduce((a, b) => a + b, 0) / (k || 1), median: costs[k >> 1], p90: costs[Math.floor(k * .9)], steps: steps / (k || 1), mats };
}

/** Convierte la política en una guía legible: línea principal con qué hacer si sale mal. */
/** El camino bueno: la secuencia más probable de resultados que acaba en el objeto pedido sin empezar de nuevo. */
export function guide(sol, res) {
  const { S, T } = sol, N = S.length, lay = !!res.layers, kOf = (i, h) => lay ? (h > 0 ? res.layers[h - 1][i] : -1) : res.pol[i];
  const act = (i, h) => { const k = kOf(i, h); return k === -2 ? { a: { k: 'restart' }, mats: { '@base': 1 }, to: [sol.iFresh], p: [1] } : k < 0 ? null : S[i].acts[k]; };
  // Dijkstra sobre -log(probabilidad); un resultado que deja todo igual solo significa repetir
  const heap = [], dist = new Map(), from = new Map(), closed = new Set(), key = (i, h) => (lay ? h : 0) * N + i;
  const push = x => { let c = heap.push(x) - 1; while (c) { const q = (c - 1) >> 1; if (heap[q][0] <= heap[c][0]) break; [heap[q], heap[c]] = [heap[c], heap[q]]; c = q; } };
  const pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let c = 0; for (;;) { let m = c, a = 2 * c + 1; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (a + 1 < heap.length && heap[a + 1][0] < heap[m][0]) m = a + 1; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m; } } return r; };
  const H = lay ? res.H : 0; let end = null; push([0, sol.s0, H]); dist.set(key(sol.s0, H), 0);
  while (heap.length) {
    const [d, i, h] = pop(), k = key(i, h); if (closed.has(k)) continue; closed.add(k);
    if (S[i].done) { end = k; break; } if (kOf(i, h) === -2) continue;
    const A = act(i, h); if (!A) continue; let self = 0; if (!lay) A.to.forEach((t, j) => { if (t === i) self += A.p[j]; });
    A.to.forEach((t, j) => { if (!(A.p[j] > 0) || (!lay && t === i)) return; const n = d - Math.log(A.p[j] / (1 - Math.min(self, .999999))) + 1e-6, q = key(t, h - 1); if (n < (dist.get(q) ?? Infinity)) { dist.set(q, n); from.set(q, k); push([n, t, h - 1]); } });
  }
  if (end == null) return []; const path = [end]; while (from.has(path[0])) path.unshift(from.get(path[0]));
  const got = i => S[i].s.t.map(x => x === 1), okN = i => got(i).filter(Boolean).length + (S[i].s.f && S[i].s.f <= T.length ? .5 : 0), out = [];
  for (let z = 0; z + 1 < path.length; z++) {
    const i = path[z] % N, h = lay ? Math.floor(path[z] / N) : 0, n = path[z + 1] % N, A = act(i, h), base = okN(i); let good = 0, bad = -1, bb = 0;
    const up = okN(n) > base; A.to.forEach((t, j) => { if (up ? okN(t) > base : t === n) good += A.p[j]; else if (A.p[j] > bb) { bb = A.p[j]; bad = t; } });
    const fail = bad >= 0 && good < .9995 ? act(bad, h - 1) : null, g0 = got(i), g1 = got(n);
    const same = !!fail && JSON.stringify(fail.a) === JSON.stringify(A.a); let then = null;
    // si se repite y sigue sin salir, qué toca hacer cuando el paso ya no sirve
    if (same) for (let b = bad, hh = h - 1, v = 0; v < 8; v++) { const B = act(b, hh); if (!B) break; if (JSON.stringify(B.a) !== JSON.stringify(A.a)) { then = B.a; break; } let m = -1, mp = 0; B.to.forEach((t, j) => { if (okN(t) <= base && t !== b && B.p[j] > mp) { mp = B.p[j]; m = t; } }); if (m < 0) break; b = m; hh--; }
    out.push({ then, a: A.a, mats: A.mats, p: good, gained: g1.map((x, k) => x && !g0[k] ? k : -1).filter(k => k >= 0), lost: g0.some((x, k) => x && !g1[k]), setup: !up, fail: fail ? fail.a : null, failSame: same, have: g1, junk: S[n].s.p + S[n].s.s });
  }
  return out;
}
export function adviseFor(sol, res, item) { const i = sol.idx.get(sol.enc(sol.abstract(item))); if (i === undefined) return null; if (sol.S[i].done) return { done: true }; const k = res.pol[i]; if (k === -2) return { a: { k: 'restart' }, cost: res.V[i] }; if (k < 0) return null; return { a: sol.S[i].acts[k].a, cost: res.V[i] }; }
