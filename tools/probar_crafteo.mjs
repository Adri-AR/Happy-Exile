import fs from 'fs'; import * as C from '../web/crafteo-motor.js';
const d = JSON.parse(fs.readFileSync(new URL('../datos/crafteo.json', import.meta.url))), w = JSON.parse(fs.readFileSync(new URL('../datos/pesos.json', import.meta.url)));
const DIV = 206.5, P = { 'Orb of Transmutation': .0007321, 'Greater Orb of Transmutation': .00408, 'Perfect Orb of Transmutation': .09947, 'Orb of Augmentation': .0007738, 'Greater Orb of Augmentation': .002627, 'Perfect Orb of Augmentation': .202, 'Regal Orb': .003872, 'Greater Regal Orb': .01229, 'Perfect Regal Orb': .1524, 'Exalted Orb': .004842, 'Greater Exalted Orb': .0755, 'Perfect Exalted Orb': 1.69, 'Chaos Orb': .03648, 'Greater Chaos Orb': .104, 'Perfect Chaos Orb': 1.34, 'Orb of Alchemy': .006018, 'Orb of Annulment': .215, 'Fracturing Orb': 2.22 };
const price = m => P[m] != null ? P[m] * DIV : /Omen/.test(m) ? 60 : /Perfect Essence/.test(m) ? 80 : /Essence/.test(m) ? 5 : 20;
const t = (name, ilvl, want, opt = {}) => {
  const base = d.bases.find(b => b.n === name), ctx = C.makeContext(d, w, base, ilvl), F = C.families(ctx);
  const targets = want.map(([re, tier]) => { const f = F.filter(f => re.test(f.tiers[0].x.join(' ')) && !!f.des === !!opt.des?.includes(re)); if (!f.length) throw re; f.sort((a, b) => b.tiers.length - a.tiers.length); return { fam: f[0].fam, minLevel: f[0].tiers[Math.min(tier, f[0].tiers.length) - 1].l, txt: f[0].tiers[Math.min(tier, f[0].tiers.length) - 1].x }; });
  let t0 = Date.now(); const sol = C.makeSolver(ctx, targets, { price, basePrice: opt.base ?? 1, start: opt.start, restart: opt.restart ?? true });
  const t1 = Date.now(), r = sol.cheapest(), t2 = Date.now();
  const V = opt.start ? r.V[sol.s0] : r.R + 0; const sim = C.simulate(sol, r, { ms: 4000, runs: 4000, start: opt.start });
  const L = sol.likeliest(10), sl = C.simulate(sol, L, { ms: 1500, runs: 20000, start: opt.start });
  console.log(`\n${name} i${ilvl} :: ${targets.map(x => x.txt).join(' + ')}\n estados ${sol.S.length}${sol.truncated ? ' TRUNC' : ''} explorar ${t1 - t0}ms resolver ${t2 - t1}ms | coste teórico ${V.toFixed(1)} ex · simulado ${sim.mean.toFixed(1)} (n=${sim.runs}, sin acabar ${sim.unfinished}) mediana ${sim.median?.toFixed(1)} p90 ${sim.p90?.toFixed(1)} pasos ${sim.steps.toFixed(1)} a la primera ${(sim.pFirst * 100).toFixed(2)}%\n más probable: teórica ${(L.P[sol.s0] * 100).toFixed(2)}% simulada ${(sl.pDone * 100).toFixed(2)}% coste ${sl.mean.toFixed(1)}`);
  console.log(C.guide(sol, r).map(g => `  ${Object.keys(g.mats).join(' + ')} → ${(g.p * 100).toFixed(1)}%${g.fail ? ' si no: ' + (g.fail.orb || g.fail.k) : ''}`).join('\n'));
};
t('Amber Amulet', 82, [[/to maximum Life$/, 3]]);
t('Amber Amulet', 82, [[/to maximum Life$/, 3], [/to Level of all Spell/, 2]]);
t('Withered Wand', 82, [[/more Spell Damage$/, 2], [/increased Cast Speed/, 2], [/to Level of all (Chaos )?Spell Skills/, 2]]);
t('Amethyst Ring', 80, [[/to maximum Life$/, 3], [/Fire Resistance/, 3], [/Cold Resistance/, 3], [/Lightning Resistance/, 3]]);
const b = d.bases.filter(b => b.t === 'Boots' && b.st === 'Evasion').pop().n;
t(b, 82, [[/increased Movement Speed/, 2], [/to maximum Life$/, 3], [/Fire Resistance/, 3], [/Cold Resistance/, 3]]);
const gl = d.bases.filter(b => b.t === 'Gloves' && b.st === 'Evasion').pop().n;
t(gl, 82, [[/to maximum Life$/, 3], [/increased Attack Speed/, 2], [/Critical Damage Bonus/, 3], [/Adds .* Lightning/, 3], [/Adds .* Cold/, 3], [/Fire Resistance/, 4]]);
// objeto propio a medias, sin empezar de nuevo
{ const base = d.bases.find(b => b.n === 'Amethyst Ring'), ctx = C.makeContext(d, w, base, 80); const g = (g, l) => ({ ...ctx.mods.filter(m => m.g === g && m.l <= l).sort((a, b) => b.l - a.l)[0] });
t('Amethyst Ring', 80, [[/to maximum Life$/, 3], [/Cold Resistance/, 4]], { restart: false, start: { r: 2, mods: [g('IncreasedLife', 80), g('Strength', 30), g('IncreasedMana', 20), g('Dexterity', 40)] } }); }
