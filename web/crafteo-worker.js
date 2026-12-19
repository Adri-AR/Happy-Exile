import * as C from './crafteo-motor.js';
let data, weights, sol, best, lik, ctx, startItem, lastSig = null, lastFull = null;
onmessage = e => {
  const m = e.data;
  try {
    if (m.t === 'data') { data = m.data; weights = m.weights; return; }
    if (m.t === 'solve') {
      // misma petición que la anterior (p. ej. al pasar del paso 2 al 3): se reutiliza el cálculo ya hecho
      const sig = JSON.stringify([m.base?.n, m.ilvl, m.targets, m.prices, m.unknownPrice, m.basePrice, m.start, m.restart, m.ban, m.uses]);
      if (sig !== lastSig) {
        postMessage({ t: 'prog', id: m.id, f: 'explora' });
        ctx = C.makeContext(data, weights, m.base, m.ilvl);
        const price = n => m.prices ? (m.prices[n] ?? null) : 1;
        startItem = m.start; lastSig = null; lastFull = null; sol = best = lik = null;
        sol = C.makeSolver(ctx, m.targets, { price, unknownPrice: m.unknownPrice, basePrice: m.basePrice, start: m.start, restart: m.restart, ban: m.ban?.length ? n => m.ban.some(b => n.includes(b)) : null });
        if (sol.S.some(s => s.done) && !sol.S[sol.s0].done) { postMessage({ t: 'prog', id: m.id, f: 'barata', n: sol.S.length }); best = sol.cheapest(); postMessage({ t: 'prog', id: m.id, f: 'prob' }); lik = sol.likeliest(m.uses); }
        lastSig = sig;
      }
      if (!sol.S.some(s => s.done)) return postMessage({ t: 'res', id: m.id, impossible: true });
      if (sol.S[sol.s0].done) return postMessage({ t: 'res', id: m.id, done: true });
      const cost = m.start ? best.V[sol.s0] : best.R + m.basePrice;
      // en el paso «Qué quieres» solo hacen falta el coste y la probabilidad; las simulaciones esperan al paso siguiente
      if (m.light) return postMessage({ t: 'res', id: m.id, light: true, states: sol.S.length, truncated: sol.truncated, cheap: { cost }, likely: { p: lik.P[sol.s0], uses: m.uses } });
      if (lastFull?.sig === sig) return postMessage({ ...lastFull.res, id: m.id });
      postMessage({ t: 'prog', id: m.id, f: 'sim' });
      const opt = { start: m.start };
      const s1 = C.simulate(sol, best, { ...opt, runs: 3000, ms: 1500 }), s2 = C.simulate(sol, lik, { ...opt, runs: 4000, ms: 500 });
      const res = { t: 'res', id: m.id, states: sol.S.length, truncated: sol.truncated, cheap: { cost, sim: s1, guide: C.guide(sol, best) }, likely: { p: lik.P[sol.s0], sim: s2, guide: C.guide(sol, lik), uses: m.uses } };
      lastFull = { sig, res }; postMessage(res);
    }
    if (m.t === 'variants') {
      // otras maneras de hacerlo: la misma búsqueda, vetando de cada vez un tipo de material
      const c2 = C.makeContext(data, weights, m.base, m.ilvl), price = n => m.prices ? (m.prices[n] ?? null) : 1, vistos = new Set([Math.round(m.mainCost * 1e4)]), t0 = Date.now();
      for (const v of m.vars) {
        if (Date.now() - t0 > 45000) break;
        const ban = [...new Set([...(m.ban || []), ...v.ban])], s = C.makeSolver(c2, m.targets, { price, unknownPrice: m.unknownPrice, basePrice: m.basePrice, start: m.start, restart: m.restart, ban: n => ban.some(b => n.includes(b)) });
        if (!s.S.some(x => x.done) || s.S[s.s0].done) continue;
        const b = s.cheapest(), cost = m.start ? b.V[s.s0] : b.R + m.basePrice, key = Math.round(cost * 1e4);
        if (vistos.has(key)) continue; vistos.add(key);
        postMessage({ t: 'var', id: m.id, k: v.k, cost, sim: C.simulate(s, b, { start: m.start, runs: 2000, ms: 600 }), guide: C.guide(s, b) });
      }
      postMessage({ t: 'vardone', id: m.id });
    }
    if (m.t === 'estimate') {
      const c = C.makeContext(data, weights, m.base, m.ilvl), costs = [];
      for (const targets of m.sets) { const s = C.makeSolver(c, targets, { price: n => m.prices[n] ?? null, unknownPrice: m.unknownPrice, basePrice: 1, maxStates: 9000, ...(m.start ? { start: m.start, restart: false } : {}) }); if (!s.S.some(x => x.done)) { costs.push(null); continue; } const z = s.cheapest(); costs.push(m.start ? z.V[s.s0] : z.R + 1); }
      postMessage({ t: 'est', id: m.id, costs });
    }
    if (m.t === 'advise') postMessage({ t: 'advice', id: m.id, r: sol && best ? C.adviseFor(sol, best, m.item) : null });
  } catch (err) { postMessage({ t: 'err', id: m.id, e: String(err?.stack || err) }); }
};
