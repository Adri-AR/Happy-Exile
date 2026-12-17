import * as C from './crafteo-motor.js';
let data, weights, sol, best, lik, ctx, startItem;
onmessage = e => {
  const m = e.data;
  try {
    if (m.t === 'data') { data = m.data; weights = m.weights; return; }
    if (m.t === 'solve') {
      ctx = C.makeContext(data, weights, m.base, m.ilvl);
      const price = n => m.prices ? (m.prices[n] ?? null) : 1;
      startItem = m.start;
      sol = C.makeSolver(ctx, m.targets, { price, unknownPrice: m.unknownPrice, basePrice: m.basePrice, start: m.start, restart: m.restart, ban: m.ban?.length ? n => m.ban.some(b => n.includes(b)) : null });
      const ok = sol.S.some(s => s.done);
      if (!ok) return postMessage({ t: 'res', id: m.id, impossible: true });
      if (sol.S[sol.s0].done) return postMessage({ t: 'res', id: m.id, done: true });
      best = sol.cheapest(); lik = sol.likeliest(m.uses);
      const opt = { start: m.start };
      const s1 = C.simulate(sol, best, { ...opt, runs: 3000, ms: 2500 }), s2 = C.simulate(sol, lik, { ...opt, runs: 4000, ms: 800 });
      postMessage({ t: 'res', id: m.id, states: sol.S.length, truncated: sol.truncated, cheap: { cost: m.start ? best.V[sol.s0] : best.R + m.basePrice, sim: s1, guide: C.guide(sol, best) }, likely: { p: lik.P[sol.s0], sim: s2, guide: C.guide(sol, lik), uses: m.uses } });
    }
    if (m.t === 'estimate') {
      const c = C.makeContext(data, weights, m.base, m.ilvl), costs = [];
      for (const targets of m.sets) { const s = C.makeSolver(c, targets, { price: n => m.prices[n] ?? null, unknownPrice: m.unknownPrice, basePrice: 1, maxStates: 9000, ...(m.start ? { start: m.start, restart: false } : {}) }); if (!s.S.some(x => x.done)) { costs.push(null); continue; } const z = s.cheapest(); costs.push(m.start ? z.V[s.s0] : z.R + 1); }
      postMessage({ t: 'est', id: m.id, costs });
    }
    if (m.t === 'advise') postMessage({ t: 'advice', id: m.id, r: sol && best ? C.adviseFor(sol, best, m.item) : null });
  } catch (err) { postMessage({ t: 'err', id: m.id, e: String(err?.stack || err) }); }
};
