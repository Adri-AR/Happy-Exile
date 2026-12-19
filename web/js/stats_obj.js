// Estadísticas del objeto (daño, crítico, velocidad, armadura…) según la base y los modificadores elegidos.
// Cada modificador tiene un rango por nivel; se calcula con el valor medio y también con el mínimo y el máximo.
const rangos = txt => {
  const v = []; const norm = txt.replace(/\((-?[\d.]+)-(-?[\d.]+)\)|(-?[\d.]+)/g, (_, a, b, c) => { v.push(a !== undefined ? [+a, +b] : [+c, +c]); return '#'; });
  return { t: norm.replace(/^\+/, '').replace(/\s+/g, ' ').trim(), v };
};
const COSAS = { Armour: 'ar', 'Evasion Rating': 'ev', 'Energy Shield': 'es' };
// Recoge los efectos de un modificador sobre las estadísticas locales del objeto
function efectos(lineas) {
  const out = [];
  for (const raw of lineas) {
    const { t, v } = rangos(raw); let m;
    if (t === 'Adds # to # Physical Damage') out.push({ k: 'fisico', min: v[0], max: v[1] });
    else if ((m = t.match(/^Adds # to # (Fire|Cold|Lightning|Chaos) Damage$/))) out.push({ k: 'ele', e: m[1], min: v[0], max: v[1] });
    else if (t === '#% increased Physical Damage') out.push({ k: 'incFis', v: v[0] });
    else if (t === '#% increased Attack Speed') out.push({ k: 'incVel', v: v[0] });
    else if (t === '#% increased Critical Hit Chance') out.push({ k: 'incCrit', v: v[0] });
    else if (t === '#% reduced Attribute Requirements') out.push({ k: 'redReq', v: v[0] });
    else if ((m = t.match(/^# to (Armour|Evasion Rating|maximum Energy Shield)$/))) out.push({ k: 'plano', c: COSAS[m[1].replace('maximum ', '')], v: v[0] });
    else if ((m = t.match(/^#% increased (.+)$/)) && m[1].split(/, | and /).every(x => COSAS[x])) out.push({ k: 'incDef', cs: m[1].split(/, | and /).map(x => COSAS[x]), v: v[0] });
  }
  return out;
}
const pick = (r, modo) => modo === 'lo' ? r[0] : modo === 'hi' ? r[1] : (r[0] + r[1]) / 2;
// targets: [{ ids: [id…] }] (cada uno es «uno de estos niveles»); mods: D.crafteo.mods
export function calcula(base, targets, mods, calidad) {
  const bs = base?.bs; if (!bs || (!bs.w && !bs.a)) return null;
  const hace = modo => {
    const A = { fisico: [0, 0], ele: {}, incFis: 0, incVel: 0, incCrit: 0, redReq: 0, plano: { ar: 0, ev: 0, es: 0 }, incDef: { ar: 0, ev: 0, es: 0 } };
    for (const t of targets) {
      // de todos los niveles aceptados se toma el valor medio (o el mínimo / el máximo)
      const lista = (t.ids || []).map(id => efectos(mods[id]?.x || [])).filter(e => e.length); if (!lista.length) continue;
      const kinds = new Set(lista.flatMap(e => e.map(x => x.k + (x.e || '') + (x.c || '') + (x.cs || ''))));
      for (const key of kinds) {
        const get = e => e.find(x => x.k + (x.e || '') + (x.c || '') + (x.cs || '') === key), L2 = lista.filter(get), ej = get(L2[0]);
        const por = modo === 'lo' ? (f => Math.min(...L2.map(f))) : modo === 'hi' ? (f => Math.max(...L2.map(f))) : (f => L2.reduce((s, e) => s + f(e), 0) / L2.length);
        const val = f => por(e => f(get(e)));
        if (ej.k === 'fisico') { A.fisico[0] += val(x => pick(x.min, modo)); A.fisico[1] += val(x => pick(x.max, modo)); }
        else if (ej.k === 'ele') { const a = A.ele[ej.e] || (A.ele[ej.e] = [0, 0]); a[0] += val(x => pick(x.min, modo)); a[1] += val(x => pick(x.max, modo)); }
        else if (ej.k === 'plano') A.plano[ej.c] += val(x => pick(x.v, modo));
        else if (ej.k === 'incDef') ej.cs.forEach(c => { A.incDef[c] += val(x => pick(x.v, modo)); });
        else A[ej.k] += val(x => pick(x.v, modo));
      }
    }
    const q = +calidad || 0, o = {};
    if (bs.w) {
      const f = 1 + (A.incFis + q) / 100;
      o.fmin = (bs.w.pmin + A.fisico[0]) * f; o.fmax = (bs.w.pmax + A.fisico[1]) * f;
      o.ele = Object.fromEntries(Object.entries(A.ele)); o.crit = bs.w.crit * (1 + A.incCrit / 100); o.aps = bs.w.aps * (1 + A.incVel / 100);
      o.dps = ((o.fmin + o.fmax) / 2 + Object.values(A.ele).reduce((s, [a, b]) => s + (a + b) / 2, 0)) * o.aps;
    }
    if (bs.a) for (const c of ['ar', 'ev', 'es']) if (bs.a[c] !== undefined || A.plano[c] || A.incDef[c]) o[c] = ((bs.a[c] || 0) + A.plano[c]) * (1 + (A.incDef[c] + q) / 100);
    o.redReq = A.redReq; return o;
  };
  return { base: hace0(bs, calidad), mid: hace('mid'), lo: hace('lo'), hi: hace('hi'), bs, hayMods: targets.length > 0 };
}
function hace0(bs, calidad) {
  const q = +calidad || 0, o = {};
  if (bs.w) { const f = 1 + q / 100; o.fmin = bs.w.pmin * f; o.fmax = bs.w.pmax * f; o.ele = {}; o.crit = bs.w.crit; o.aps = bs.w.aps; o.dps = (o.fmin + o.fmax) / 2 * o.aps; }
  if (bs.a) for (const c of ['ar', 'ev', 'es']) if (bs.a[c] !== undefined) o[c] = bs.a[c] * (1 + q / 100);
  o.redReq = 0; return o;
}
