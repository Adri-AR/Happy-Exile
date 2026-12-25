// Reconoce a qué modificadores y niveles corresponde un objeto, y estima su precio.
import { D, S } from './base.js';
import * as C from '../crafteo-motor.js';
const nums = s => (s.match(/-?\d+(\.\d+)?/g) || []).map(Number), rng = s => [...s.matchAll(/\((-?[\d.]+)-(-?[\d.]+)\)|-?\d+(?:\.\d+)?/g)].map(m => m[1] != null ? [+m[1], +m[2]] : [+m[0], +m[0]]);
const sk = s => C.skeleton(s.replace(/^\+/, ''));
const fits = (line, t) => { const a = nums(line), b = rng(t); return a.length === b.length && a.every((v, i) => v >= Math.min(...b[i]) - 1e-6 && v <= Math.max(...b[i]) + 1e-6); };
/** Devuelve { mods, unk, lines }: modificadores reconocidos y textos que no encajan. */
export function reconocer(ctx, lines) {
  const all = [...ctx.mods, ...ctx.ess.filter(e => e.mod.side).map(e => ({ ...e.mod, w: 0 })), ...ctx.des];
  const ls = lines.filter(l => !['implicit', 'rune', 'enchant'].includes(l.k)), used = new Set(), mods = [], unk = [];
  ls.forEach((l, i) => {
    if (used.has(i)) return; let best = null;
    for (const m of all) {
      const js = []; for (const t of m.x) { const j = ls.findIndex((k, n) => !used.has(n) && !js.includes(n) && sk(k.t) === sk(t) && fits(k.t, t)); if (j < 0) break; js.push(j); }
      if (js.length !== m.x.length || !js.includes(i) || (l.k === 'desecrated') !== !!m.des) continue;
      if (!best || js.length > best.js.length || (js.length === best.js.length && m.l > best.m.l)) best = { m, js };
    }
    if (best) { best.js.forEach(j => used.add(j)); mods.push({ ...best.m, crafted: l.k === 'crafted', frac: l.k === 'fractured', src: best.js.map(j => ls[j].t) }); } else unk.push(l.t);
  });
  // objetos fuera de rango (por ejemplo, de una guía): se acepta el nivel más cercano del mismo modificador
  const left = unk.slice(); unk.length = 0;
  for (const t of left) {
    const c = all.filter(m => !m.des && m.x.length === 1 && sk(m.x[0]) === sk(t) && !mods.some(o => o.g === m.g && o.side === m.side)); if (!c.length) { unk.push(t); continue; }
    const v = nums(t)[0] || 0, d = m => Math.min(...rng(m.x[0])[0].map(x => Math.abs(x - v))); mods.push({ ...c.reduce((a, b) => d(b) < d(a) ? b : a), src: [t], near: true });
  }
  // modificadores especiales (Verisium, sangre de conquistador): salen de otras fuentes y no se fabrican con orbes
  const E = D.crafteo.esp || [], esp = [], libres = [];
  for (const t of unk) { const e = E.find(m => m.x.length === 1 && sk(m.x[0]) === sk(t) && fits(t, m.x[0])); if (e) esp.push({ t, k: e.k }); else libres.push(t); }
  // «Grants Skill: Level 18 X» es la habilidad que concede el modificador especial «Grants Skill: X»
  const unk2 = libres.filter(t => { const g = t.match(/^Grants Skill: Level \d+ (.+)$/); return !(g && esp.some(e => e.t === 'Grants Skill: ' + g[1])); });
  return { mods, unk: unk2, esp };
}
const VALUE = [[/Light Radius|Attribute Requirements|per enemy killed|Thorns|per Enemy Hit/i, 0], [/Stun|Regeneration per second|Accuracy|Duration on you|Flask|Charm|Leech|Recoup|Damage taken/i, .35], [/to (Strength|Dexterity|Intelligence)$/i, .5], [/Movement Speed|maximum Life|Energy Shield|Resistance|Level of all|Critical|Attack Speed|Cast Speed|Damage|Spirit|Rarity/i, 1]];
export const worth = m => { const t = m.x.join(' '); for (const [re, v] of VALUE) if (re.test(t)) return v; return .6; };
/** Elige los modificadores que de verdad dan valor a un objeto raro, del más al menos valioso. */
export function claves(ctx, mods) {
  const T = { p: 0, s: 0 }; ctx.mods.forEach(m => T[m.side] += m.w);
  // los niveles bajos salen en cualquier objeto del suelo: no cuentan
  const alto = m => { const l = ctx.mods.filter(o => o.fam === m.fam).map(o => o.l).sort((a, b) => b - a), i = l.indexOf(m.l); return i < 0 || i < Math.max(2, l.length * .55); };
  return mods.filter(m => m.side && alto(m)).map(m => { const w = ctx.mods.filter(o => o.fam === m.fam && o.l >= m.l).reduce((a, o) => a + o.w, 0) || 50; return { m, s: worth(m) * Math.log(T[m.side] / w) }; }).filter(x => x.s > 0).sort((a, b) => b.s - a.s).map(x => x.m);
}
let W, n = 0; const wait = {}, cache = new Map();
function ask(m) { if (!W) { W = new Worker('crafteo-worker.js', { type: 'module' }); W.postMessage({ t: 'data', data: D.crafteo, weights: D.pesos }); W.onmessage = e => { const f = wait[e.data.id]; delete wait[e.data.id]; f?.(e.data); }; } return new Promise(ok => { const id = ++n; wait[id] = ok; W.postMessage({ ...m, id }); }); }
/** Precio aproximado de un objeto raro o mágico, en divinos: lo que costaría craftear algo parecido. */
export function estimar(item) {
  const k = S.prices.league + S.prices.time + '|' + item.base + '|' + item.ilvl + '|' + item.lines.map(l => l.t).join('|'); if (cache.has(k)) return cache.get(k);
  const p = (async () => {
    const RE = S.prices.exalted, base = D.crafteo.bases.find(b => b.n === item.base); if (!base) return null;
    const ctx = C.makeContext(D.crafteo, D.pesos, base, item.ilvl || 82), { mods } = reconocer(ctx, item.lines), K = claves(ctx, mods); if (!K.length) return { v: 1 / RE, lo: 1 / RE, hi: 1 / RE, n: 0 };
    const prices = {}; for (const m in S.prices.items) prices[m] = S.prices.items[m].d * RE;
    // un nivel menos de exigencia: buscamos algo parecido, no un calco
    const lower = m => { const l = ctx.mods.filter(o => o.fam === m.fam).map(o => o.l).sort((a, b) => b - a), i = l.indexOf(m.l); return i < 0 ? m.l : l[Math.min(l.length - 1, i + 1)]; };
    const r = await ask({ t: 'estimate', base, ilvl: ctx.ilvl, prices, unknownPrice: RE / 4, sets: [2, 3, 4].map(c => K.slice(0, c)).filter((s, i, a) => !i || s.length > a[i - 1].length).map(s => s.map(m => ({ fam: m.fam, minLevel: lower(m) }))) });
    const c = (r.costs || []).filter(x => x != null && isFinite(x)); if (!c.length) return null;
    return { v: c[Math.min(1, c.length - 1)] / RE, lo: c[0] / RE, hi: c[c.length - 1] / RE, n: K.length, q: ctx.quality };
  })().catch(() => null);
  cache.set(k, p); return p;
}
