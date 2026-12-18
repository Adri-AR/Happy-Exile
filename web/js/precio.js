import { fill, toast, dialog, h, L, S, D, cfg, nf, N, api, fail, errText, icon, slotName, both } from './base.js';
import { go, saveCfg } from './app.js';
import { itemTitle, itemIcon } from './equipo.js';
import { estimar } from './objeto.js';
import { apilada } from './graficos.js';
import { gema } from './visual.js';
import { abrirComercio } from './comercio.js';

/** Da formato a un valor en divinos según la moneda elegida. */
export function fmt(div, ex) {
  const r = ex || S.prices?.exalted; if (div == null) return '–';
  const una = (n, s, p) => { const x = p(n); return x + (x === '1' ? s[0] : s[1]); };
  const E = [L(' exaltado', ' exalted'), L(' exaltados', ' exalted')], V = [L(' divino', ' divine'), L(' divinos', ' divine')];
  if (cfg.cur === 'div' || !r) return una(div, V, n => nf(n, n < 1 ? 3 : 1));
  const e = div * r; if (cfg.cur === 'ex' || div < 1) return una(e, E, n => nf(n, n < 1 ? 2 : n < 20 ? 1 : 0));
  return una(div, V, n => nf(n, 1));
}
let LG;
export const ligas = async () => LG ||= await api('leagues');
/** La liga temporal en curso: nunca Estándar ni las de modo extremo. */
export const actual = l => l.find(x => !/^(HC |Hardcore|Standard|Early Access|SSF|Solo)/i.test(x.id)) || l[0];
/** Selector de liga para los precios de todo el programa. */
export function selLiga(on) {
  const s = h('select', { 'aria-label': L('Liga', 'League'), onchange: e => { cfg.league = e.target.value; S.prices = null; saveCfg(); on?.(); } }, h('option', { value: cfg.league }, cfg.league || L('Liga actual', 'Current league')));
  ligas().then(l => { const a = actual(l).id; fill(s, ...l.map(x => h('option', { value: x.id, selected: x.id === cfg.league }, x.name + (x.id === a ? L(' (actual)', ' (current)') : '')))); }).catch(() => {});
  return s;
}
export async function cargarPrecios(force) {
  // una liga que ya terminó no tiene precios al día: se pasa a la actual
  const l = await ligas().catch(() => null);
  if (l && !l.some(x => x.id === cfg.league)) { cfg.league = actual(l).id; saveCfg(); }
  if (!cfg.league) throw { message: 'red' };
  S.prices = await api('prices', { league: cfg.league, force: force ? '1' : '' }); return S.prices;
}
/** Los precios se renuevan solos: poe.ninja los publica cada hora. */
export function renovar() { if (S.prices && Date.now() / 1000 - S.prices.time > 3600) return cargarPrecios().catch(() => {}); }
export const matPrice = n => { const p = S.prices?.items[n]; return p ? p.d : null; };
export function uniquePrice(i) {
  const l = S.prices?.uniques[i.title] || []; if (!l.length) return null;
  const b = l.filter(x => x.b === i.base), c = (b.length ? b : l).filter(x => (x.n || 0) >= 3), z = c.length ? c : b.length ? b : l;
  return z.reduce((a, x) => x.d < a.d ? x : a);
}
const APXK = i => S.prices.league + S.prices.time + key(i);
/** Precio puesto a mano: cada liga tiene los suyos. */
const mkey = i => S.prices.league + '|' + key(i);
const key = i => i.name + '|' + i.lines.map(l => l.t).join('|');
const APX = new Map();
const med = l => { const s = l.slice().sort((a, b) => a - b); return s[s.length >> 1]; };
/** Aproximación para un único que poe.ninja no lista: la mediana de los de su tipo y nivel parecido. */
function unicoParecido(i) {
  const T = { 'Body Armour': 'UniqueArmours', Helmet: 'UniqueArmours', Gloves: 'UniqueArmours', Boots: 'UniqueArmours', Shield: 'UniqueArmours', Focus: 'UniqueArmours', Amulet: 'UniqueAccessories', Ring: 'UniqueAccessories', Belt: 'UniqueAccessories', Quiver: 'UniqueAccessories', Jewel: 'UniqueJewels', Flask: 'UniqueFlasks', Charm: 'UniqueCharms' }[i.type] || 'UniqueWeapons';
  const mismo = Object.values(S.prices.uniques).map(v => v.filter(x => x.b && x.b === i.base)).filter(v => v.length).map(v => Math.min(...v.map(x => x.d))); if (mismo.length >= 2) return med(mismo);
  const l = Object.values(S.prices.uniques).map(v => v.filter(x => x.t === T)).filter(v => v.length), near = l.filter(v => Math.abs((v[0].l || 0) - (i.level || 0)) <= 12), z = (near.length > 4 ? near : l).map(v => Math.min(...v.map(x => x.d))); return z.length ? med(z) : null;
}
/** Gemas: su precio si cotiza; si no, el de la gema sin tallar de ese nivel. */
function gemaPrecio(g) {
  const p = matPrice(g.name); if (p != null) return { v: p, k: 'ok' };
  const t = g.support ? `Uncut Support Gem (Level ${g.tier || 1})` : /Persistent/.test(g.tags || '') ? `Uncut Spirit Gem (Level ${Math.min(20, g.level)})` : `Uncut Skill Gem (Level ${Math.min(20, g.level)})`;
  // si ese nivel no cotiza, el más cercano que sí; y si no hay ninguno, un precio simbólico
  const [, n, l] = t.match(/^(.*) \(Level (\d+)\)$/); let u = null;
  for (let d = 0; d < 20 && u == null; d++) u = matPrice(`${n} (Level ${+l + d})`) ?? matPrice(`${n} (Level ${+l - d})`);
  return { v: u ?? 1 / S.prices.exalted, k: 'apx' };
}
export function total(b) {
  const rows = [], seen = new Set(); let known = 0, est = 0, miss = 0; if (!S.prices) return { rows, gems: [], known, est, miss };
  const ex = 1 / S.prices.exalted;
  for (const s of b.slots) {
    const i = s.item && b.items[s.item]; if (!i || seen.has(i.id)) continue; seen.add(i.id); const r = { slot: s.slot, item: i, runes: 0 };
    for (const n of i.runes) { const p = matPrice(n); if (p != null) r.runes += p; }
    const man = S.manual[mkey(i)] ?? S.manual[key(i)];
    if (man != null) { r.v = man; r.k = 'man'; known += man; }
    else if (i.rarity === 'UNIQUE' || i.rarity === 'RELIC') { const p = uniquePrice(i); if (p) { r.v = p.d; r.n = p.n; r.k = 'ok'; known += p.d; } else { r.v = unicoParecido(i) ?? ex; r.k = 'tipo'; est += r.v; } }
    else if (i.rarity === 'NORMAL' || ['Flask', 'Charm'].includes(i.type)) { r.v = ex; r.k = 'min'; est += ex; }
    else { const a = APX.get(APXK(i)); if (a === undefined) r.k = 'calc'; else if (!a) { r.v = ex; r.k = 'min'; est += ex; } else { r.v = a.v; r.a = a; r.k = 'raro'; est += a.v; } }
    if (r.k === 'calc' || r.k === 'no') miss++; known += r.runes; rows.push(r);
  }
  const gems = [], gs = new Set();
  for (const g of b.skills.filter(s => !s.source).flatMap(s => s.gems)) { const k = g.name; if (gs.has(k)) continue; gs.add(k); const p = gemaPrecio(g); if (p) { gems.push({ g, ...p }); p.k === 'ok' ? known += p.v : est += p.v; } }
  return { rows, gems, known, est, miss };
}
/** Estima en segundo plano los objetos raros; llama a «on» cada vez que termina uno. */
export async function estimarBuild(b, on) {
  if (!S.prices) return; for (const r of total(b).rows) if (r.k === 'calc') { const k = APXK(r.item), a = await estimar(r.item); if (!S.prices) return; APX.set(k, a); on(); }
}
export function precio(root) {
  let err = null, loading = false, run = 0; const lg = selLiga(() => load());
  const calc = async () => { const my = ++run; await estimarBuild(S.b, () => { if (my === run && S.view === 'precio') draw(); }); };
  const load = async f => { loading = true; err = null; draw(); try { await cargarPrecios(f); } catch (e) { err = errText(e); } loading = false; if (S.view === 'precio') { draw(); calc(); } };
  const guarda = () => { api('settings', { manual: JSON.stringify(S.manual) }).catch(() => {}); draw(); };
  const quita = r => { delete S.manual[mkey(r.item)]; delete S.manual[key(r.item)]; };
  const pon = r => {
    const RE = S.prices.exalted, div = cfg.cur === 'div' || (cfg.cur !== 'ex' && r.v >= 1), u = h('select', { 'aria-label': L('Moneda', 'Currency') }, h('option', { value: 'ex', selected: !div }, L('exaltados', 'exalted')), h('option', { value: 'div', selected: div }, L('divinos', 'divine')));
    const i = h('input', { type: 'number', min: 0, step: 'any', value: r.k === 'man' ? +(r.v * (div ? 1 : RE)).toFixed(2) : '', placeholder: L('Precio', 'Price'), style: 'width:140px' });
    const ver = h('button.pri', { style: 'justify-self:start', onclick: async () => { try { if (!await abrirComercio(r.item)) toast(L('No sé buscar este tipo de objeto.', 'I cannot search for this kind of item.')); } catch (e) { fail(e); } } }, L('Ver precios reales en la web de comercio', 'See real prices on the trade site'));
    dialog(L('Precio de ', 'Price of ') + itemTitle(r.item), h('div.col', h('p', L(`Abre en tu navegador la web oficial, en la liga ${S.prices.league}, con una búsqueda de objetos parecidos ya rellena. Necesitas haber entrado con tu cuenta de Path of Exile.`, `Opens the official site in your browser, in the ${S.prices.league} league, with a search for similar items already filled in. You need to be signed in with your Path of Exile account.`)), ver,
      h('p', { style: 'margin-top:8px' }, L('Escribe aquí el precio que veas, o lo que pagaste, y contará en el total.', 'Enter the price you see, or what you paid, and it will count in the total.')), h('div.fila', i, u)),
      { buttons: [{ t: L('Usar este precio', 'Use this price'), pri: true, do: () => { quita(r); if (i.value !== '') S.manual[mkey(r.item)] = +i.value / (u.value === 'div' ? 1 : RE); guarda(); } }, ...(r.k === 'man' ? [{ t: L('Volver a la estimación', 'Back to the estimate'), do: () => { quita(r); guarda(); calc(); } }] : [])] });
  };
  const draw = () => {
    const P = S.prices, t = total(S.b);
    const head = h('div.cab', h('div', h('h1', L('Cuánto cuesta tu build', 'What your build costs')), h('p', P ? L(`Precios de poe.ninja en ${P.league}, de las ${new Date(P.time * 1000).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}. Un divino son ${nf(P.exalted)} exaltados. Se renuevan solos cada hora.`, `poe.ninja prices in ${P.league}, from ${new Date(P.time * 1000).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}. One divine is ${nf(P.exalted)} exalted. They refresh by themselves every hour.`) : L('Precios de poe.ninja.', 'Prices from poe.ninja.'))), h('div.fila', h('label.fila', L('Liga', 'League'), lg), h('button', { disabled: loading, onclick: () => load(true) }, loading ? L('Leyendo precios…', 'Reading prices…') : L('Actualizar precios', 'Update prices'))));
    if (!P) return fill(root, head, h('div.panel', err ? [h('p.mal', err), h('button', { onclick: () => load() }, L('Intentar otra vez', 'Try again'))] : h('p', L('Leyendo precios de poe.ninja. La primera vez tarda unos segundos.', 'Reading prices from poe.ninja. The first time takes a few seconds.'))));
    const why = r => r.k === 'ok' ? L(`El más barato de ${r.n || 1} anuncios`, `Cheapest of ${r.n || 1} listings`) : r.k === 'man' ? L('Precio puesto por ti', 'Price set by you') : r.k === 'min' ? L('Pieza corriente', 'Common piece') : r.k === 'tipo' ? L('Sin anuncios: lo que suelen costar los únicos parecidos', 'No listings: what similar uniques usually cost') : r.k === 'raro' ? L('Sin confirmar: es lo que costaría craftear algo parecido. Pulsa para ver su precio real', 'Not confirmed: what crafting something similar would cost. Click to see its real price') : r.k === 'calc' ? L('Calculando una estimación…', 'Working out an estimate…') : L('Sin datos', 'No data');
    const max = Math.max(...t.rows.map(r => (r.v || 0) + r.runes), 1e-9), T = t.known + t.est;
    fill(root, head, h('div.ancha.precioancha', h('div.precios', t.rows.length ? null : h('div.panel', h('p', L('Aún no llevas ningún objeto. Ponte equipo y aquí verás lo que cuesta.', 'You are not wearing anything yet. Equip some gear to see what it costs.'))), t.rows.sort((a, b) => ((b.v || 0) + b.runes) - ((a.v || 0) + a.runes)).map(r => h('button.pfila', { onclick: () => pon(r), 'data-tip': L('Pulsa para ver el precio real o ponerlo tú', 'Click to see the real price or set it yourself') }, h('span.pim', { class: 'b' + r.item.rarity }, itemIcon(r.item, r.slot)), h('span.pn', h('b', { class: r.item.rarity }, itemTitle(r.item)), h('small', why(r) + (r.runes ? L(`. Runas: ${fmt(r.runes)}`, `. Runes: ${fmt(r.runes)}`) : '')), h('span.pbar', h('i', { style: `width:${((r.v || 0) + r.runes) / max * 100}%`, class: ['ok', 'man'].includes(r.k) ? '' : 'apx' }))), h('span.pv', { class: ['ok', 'man'].includes(r.k) ? '' : 'apx' }, r.v == null ? '…' : (['ok', 'man'].includes(r.k) ? '' : '≈ ') + fmt(r.v + r.runes)))),
      t.gems.length ? [h('h3', { style: 'margin:20px 0 8px' }, L('Gemas', 'Gems')), t.gems.sort((a, b) => b.v - a.v).map(x => h('div.pfila.baja2', h('span.pim', gema(x.g, 38)), h('span.pn', h('b', N(x.g.name)), h('small', x.k === 'ok' ? L('Precio de mercado', 'Market price') : L('Gema sin tallar del mismo nivel', 'Uncut gem of the same level'))), h('span.pv', { class: x.k === 'ok' ? '' : 'apx' }, (x.k === 'ok' ? '' : '≈ ') + fmt(x.v))))] : null),
      h('aside.panel', { style: 'position:sticky;top:0' }, h('h2', L('Precio de mercado', 'Market price')), h('p.tenue', { style: 'margin:6px 0 0' }, t.est ? L('Aproximadamente', 'About') : L('Precio total', 'Total price')), h('div.gnum', { style: 'margin:0 0 2px' }, fmt(t.known + t.est)), h('p.tenue', { style: 'margin-bottom:12px;font-size:.85em' }, t.est ? L(`De ellos, ${fmt(t.known)} con precio seguro`, `Of which ${fmt(t.known)} at a confirmed price`) : L('Todo con precio confirmado', 'Everything has a confirmed price')), apilada([{ n: L('Asegurado', 'Confirmed'), v: t.known, c: 'var(--g1)' }, { n: L('Estimado', 'Estimated'), v: t.est, c: 'var(--g3)' }]),
        t.miss ? h('p.tenue', { role: 'status', style: 'margin-top:10px' }, L(`Estimando ${t.miss} ${t.miss === 1 ? 'pieza' : 'piezas'} más…`, `Estimating ${t.miss} more…`)) : null, h('div.caja', { style: 'margin-top:14px' }, h('b', L('¿Qué es «estimado»?', 'What does “estimated” mean?')), h('p.mini', { style: 'margin:4px 0 0' }, L('poe.ninja no valora los objetos raros, porque cada uno es distinto. El signo ≈ indica lo que costaría craftear uno parecido, que puede quedar muy lejos de lo que piden por él. Pulsa en un objeto para ver su precio real en la web de comercio.', 'poe.ninja does not price rare items, because each one is different. The ≈ sign shows what crafting a similar one would cost, which can be far from its asking price. Click an item to see its real price on the trade site.'))), P.failed?.length ? h('p.ojo.mini', { style: 'margin-top:10px' }, L('No se ha podido leer todo: ', 'Could not read everything: ') + P.failed.join(', ')) : null)));
  };
  draw(); if (!S.prices) load(); else { calc(); renovar()?.then(() => { if (S.view === 'precio') { draw(); calc(); } }); } return { update: () => { draw(); calc(); } };
}
