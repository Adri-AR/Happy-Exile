import { calcula } from './stats_obj.js';
import { fill, h, L, S, D, cfg, nf, pct, N, M, eng, fail, errText, icon, typeName, dialog, toast } from './base.js';
import { cargarPrecios, matPrice, fmt } from './precio.js';
import { alIngles } from './traducir.js';
import { reconocer, claves, worth } from './objeto.js';
import { silueta } from './siluetas.js';
import { guardaObjeto } from './guardados.js';
import { ic } from './visual.js';
import { probar, itemIcon } from './equipo.js';
import { saveCfg, anotaObjeto } from './app.js';
import * as C from '../crafteo-motor.js';

let W, wid = 0, waiting = {};
const st = { paso: 1, max: 1, mode: 'igual', base: null, ilvl: 82, targets: [], start: null, basePrice: 1, res: null, tab: 'objetivo', route: 'cheap', uses: 10, ban: new Set(), item: null, log: [], spent: {}, solving: false, side: 'all', q: '' };
let W2 = null;
function ask(m) {
  if (!W) { W = new Worker('crafteo-worker.js', { type: 'module' }); W.postMessage({ t: 'data', data: D.crafteo, weights: D.pesos }); W.onmessage = e => { if (e.data.t === 'prog') return progreso(e.data); const f = waiting[e.data.id]; delete waiting[e.data.id]; f?.(e.data); }; }
  return new Promise((ok, no) => { const id = ++wid; waiting[id] = r => r.t === 'err' ? no(new Error(r.e)) : ok(r); W.postMessage({ ...m, id }); });
}
// Indicador de espera: círculo, tiempo transcurrido y fase del cálculo
const FASES = { explora: ['Explorando las jugadas posibles…', 'Exploring the possible moves…'], barata: ['Buscando la ruta más barata…', 'Finding the cheapest route…'], prob: ['Calculando la probabilidad…', 'Working out the odds…'], sim: ['Búsqueda ya hecha: comprobando con simulaciones…', 'Search already done: checking with simulations…'] };
let fase = null, t0 = 0, tic = 0;
function progreso(m) { fase = m.f; document.querySelectorAll('.cffase').forEach(e => { e.textContent = L(...FASES[fase]); }); }
function empiezaEspera(reusa) { fase = reusa ? 'sim' : 'explora'; t0 = Date.now(); clearInterval(tic); tic = setInterval(() => { const q = document.querySelectorAll('.cftiempo'); if (!q.length && !st.solving) return clearInterval(tic); const s = Math.round((Date.now() - t0) / 1000); q.forEach(e => { e.textContent = s + ' s'; }); }, 500); }
const espera = (titulo, grande) => h('div.cfespera', { role: 'status', 'aria-live': 'polite' }, h('div.cfesp1', h('i.girando'), h(grande ? 'div.cfbig.tenue' : 'h2', titulo), h('span.cftiempo.tenue', (t0 ? Math.round((Date.now() - t0) / 1000) : 0) + ' s')), h('div.cfbarra', h('i')), h('p.cffase', L(...FASES[fase || 'explora'])), h('p.tenue.mini', L('Con cinco o seis modificadores puede tardar un poco. Puedes seguir mirando: se actualizará solo.', 'With five or six modifiers it can take a while. Keep looking around: it will update by itself.')));
const ctxOf = () => C.makeContext(D.crafteo, D.pesos, st.base, st.ilvl);
const BANS = [['Omen', 'Augurios', 'Omens'], ['Perfect', 'Orbes y esencias perfectos', 'Perfect orbs and essences'], ['Essence', 'Esencias', 'Essences'], ['Annulment', 'Anulación', 'Annulment'], ['Fracturing', 'Fractura', 'Fracturing']];
const OM = { oSinCor: 0 };
export const actName = a => {
  const s = { p: L(' (solo prefijos)', ' (prefixes only)'), s: L(' (solo sufijos)', ' (suffixes only)') };
  if (a.k === 'restart') return L('Empezar con otra base', 'Start over with a new base');
  const O = a.orb && N(C.MATS[a.orb]);
  switch (a.k) {
    case 'ess': case 'pess': return L('Usa ', 'Use ') + N(a.e.name) + (a.side ? L(a.side === 'p' ? ' (quita un prefijo)' : ' (quita un sufijo)', a.side === 'p' ? ' (removes a prefix)' : ' (removes a suffix)') : '');
    case 'bone': return L('Profana con un hueso ', 'Desecrate with a ') + L({ Gnawed: 'roído', Preserved: 'preservado', Ancient: 'antiguo' }[a.tier], a.tier + ' bone') + (a.side ? s[a.side] : '') + (a.lord ? L(', con una opción garantizada del señor ', ', with one option guaranteed from lord ') + C.LORDS[a.lord] : '') + (a.echo ? L(', con segunda tirada', ', with a reroll') : '');
    case 'annul': return L('Quita un modificador con ', 'Remove a modifier with ') + O + (a.light ? L(' (solo el profanado)', ' (only the desecrated one)') : a.side ? s[a.side] : '');
    case 'chaos': return L('Cambia un modificador con ', 'Swap a modifier with ') + O + (a.side ? L(a.side === 'p' ? ' (quita un prefijo)' : ' (quita un sufijo)', a.side === 'p' ? ' (removes a prefix)' : ' (removes a suffix)') : '') + (a.low ? L(' (quita el de menor nivel)', ' (removes the lowest level one)') : '');
    case 'fracture': return L('Fija un modificador con ', 'Lock a modifier with ') + O;
  }
  return L('Usa ', 'Use ') + O + (a.side ? s[a.side] : '') + (a.two ? L(' (añade dos)', ' (adds two)') : '');
};
const impl = b => { const l = (b.imp || []).map(x => x.replace(/\{[^}]*\}/g, '')), g = l.filter(x => /^Grants Skill/.test(x)); return [...l.filter(x => !g.includes(x)).map(M), g.length > 1 ? L('da una habilidad', 'grants a skill') : g.length ? M(g[0]) : ''].filter(Boolean).join('; '); };
const baseIc = b => { const alt = () => silueta(b.t, false, b.st), i = icon(b.n); if (!i) return alt(); i.onerror = () => i.replaceWith(alt()); return i; };
// Qué hace cada material (para el texto que sale al pasar el ratón)
const LVL = { transmute: [44, 70], augment: [44, 70], regal: [35, 50], exalt: [35, 50], chaos: [35, 50] };
export function descMat(n) {
  let m;
  const nivel = (k, t) => { const v = LVL[k]?.[t === 'Greater' ? 0 : 1]; return v ? L(` El modificador que añade tiene nivel ${v} o más.`, ` The modifier it adds is level ${v} or higher.`) : ''; };
  if ((m = n.match(/^(Greater |Perfect )?Orb of (Transmutation|Augmentation)$/))) { const k = m[2] === 'Transmutation' ? 'transmute' : 'augment', t = m[1]?.trim(); return (k === 'transmute' ? L('Convierte un objeto normal en mágico y le añade 1 modificador al azar.', 'Turns a normal item into a magic one and adds 1 random modifier.') : L('Añade 1 modificador al azar a un objeto mágico que tenga hueco libre.', 'Adds 1 random modifier to a magic item that has a free slot.')) + (t ? nivel(k, t) : ''); }
  if ((m = n.match(/^(Greater |Perfect )?(Regal|Exalted|Chaos) Orb$/))) { const k = { Regal: 'regal', Exalted: 'exalt', Chaos: 'chaos' }[m[2]], t = m[1]?.trim(); return { regal: L('Convierte un objeto mágico en raro y le añade 1 modificador al azar.', 'Turns a magic item into a rare one and adds 1 random modifier.'), exalt: L('Añade 1 modificador al azar a un objeto raro que tenga hueco libre.', 'Adds 1 random modifier to a rare item that has a free slot.'), chaos: L('Quita 1 modificador al azar de un objeto raro y añade uno nuevo.', 'Removes 1 random modifier from a rare item and adds a new one.') }[k] + (t ? nivel(k, t) : ''); }
  if (n === 'Orb of Alchemy') return L('Convierte un objeto normal en raro y le pone 4 modificadores al azar.', 'Turns a normal item into a rare one with 4 random modifiers.');
  if (n === 'Orb of Annulment') return L('Quita 1 modificador al azar.', 'Removes 1 random modifier.');
  if (n === 'Fracturing Orb') return L('Fija un modificador al azar para que ya no se pueda quitar. Solo en objetos raros con 4 o más modificadores.', 'Locks a random modifier so it can no longer be removed. Only on rare items with 4 or more modifiers.');
  if ((m = n.match(/^Omen of (Sinistral|Dextral) (Coronation|Exaltation|Erasure|Annulment|Necromancy)$/))) { const lado = m[1] === 'Sinistral' ? L('un prefijo', 'a prefix') : L('un sufijo', 'a suffix'); return { Coronation: L(`El modificador que añade el orbe regio será ${lado}.`, `The modifier the regal orb adds will be ${lado}.`), Exaltation: L(`El modificador que añade el orbe exaltado será ${lado}.`, `The modifier the exalted orb adds will be ${lado}.`), Erasure: L(`El modificador que quita el orbe del caos será ${lado}.`, `The modifier the chaos orb removes will be ${lado}.`), Annulment: L(`El modificador que quita el orbe de anulación será ${lado}.`, `The modifier the annulment orb removes will be ${lado}.`), Necromancy: L(`El hueso añade ${lado} profanado.`, `The bone adds a desecrated ${m[1] === 'Sinistral' ? 'prefix' : 'suffix'}.`) }[m[2]]; }
  if (/^Omen of the (Liege|Blackblooded|Sovereign)$/.test(n)) { const z = { Liege: 'Amanamu', Blackblooded: 'Kurgal', Sovereign: 'Ulaman' }[n.slice(12)]; return L(`En armas y joyería, una de las tres opciones del hueso será siempre un modificador de ${z}.`, `On weapons and jewellery, one of the bone's three options is always a ${z} modifier.`); }
  if (n === 'Omen of Light') return L('El orbe de anulación solo puede quitar un modificador profanado.', 'The annulment orb can only remove a desecrated modifier.');
  if (n === 'Omen of Whittling') return L('El orbe del caos quita el modificador de nivel más bajo.', 'The chaos orb removes the lowest-level modifier.');
  if (n === 'Omen of Greater Exaltation') return L('El orbe exaltado añade dos modificadores en vez de uno.', 'The exalted orb adds two modifiers instead of one.');
  if (/^Omen of Homogenising/.test(n)) return L('El modificador que se añade comparte etiqueta con alguno que ya tiene el objeto.', 'The modifier added shares a tag with one the item already has.');
  if (n === 'Omen of Abyssal Echoes') return L('Si ninguna de las 3 opciones del hueso te gusta, puedes ver 3 nuevas una vez.', 'If you dislike all 3 options from the bone, you may see 3 new ones once.');
  if (/^Omen of /.test(n)) return L('Augurio: cambia cómo actúa el otro material con el que se usa.', 'Omen: changes how the other material it is used with works.');
  if ((m = n.match(/^(Gnawed|Preserved|Ancient) /)) && /Rib|Collarbone|Cranium|Jawbone|Finger|Bone/.test(n)) return L('Hueso para profanar: ofrece 3 modificadores profanados al azar y eliges uno. Si el objeto está lleno, quita antes un modificador.', 'Desecration bone: offers 3 random desecrated modifiers and you pick one. If the item is full, it removes a modifier first.') + (m[1] === 'Gnawed' ? L(' Solo en objetos de nivel 64 o menos.', ' Only on items of level 64 or lower.') : m[1] === 'Ancient' ? L(' Solo salen modificadores de nivel 40 o más.', ' Only modifiers of level 40 or higher appear.') : '');
  if (/^Perfect Essence/.test(n)) return L('Esencia perfecta: en un objeto raro quita un modificador y añade uno garantizado.', 'Perfect essence: on a rare item, removes a modifier and adds a guaranteed one.');
  if (/Essence/.test(n)) return L('Esencia: convierte un objeto mágico en raro y le añade un modificador garantizado.', 'Essence: turns a magic item into a rare one and adds a guaranteed modifier.');
  return '';
}
const matRow = n => { const t = n === '@base' ? L('Base del objeto', 'Item base') : N(n), d = n === '@base' ? '' : descMat(n); return d ? h('span.cfinfo', { title: d }, t) : t; };
// Texto al pasar el ratón por un material o una acción del banco de pruebas
const infoAccion = (a, mats) => mats.map(x => `${N(x)}: ${descMat(x) || ''}`.replace(/: $/, '')).join('\n') + ((a.k === 'ess' || a.k === 'pess') && a.e?.mod ? '\n' + L('Modificador garantizado: ', 'Guaranteed modifier: ') + txt(a.e.mod.x) : '');
const txt = x => x.map(M).join(' / ');
const qual = q => h('span.et', { class: 'q' + q, title: q ? L('Los pesos reales no son públicos. Estos los ha estimado la comunidad.', 'Real weights are not public. These are community estimates.') : L('No hay pesos conocidos para esta base: se supone que todos los modificadores salen igual.', 'There are no known weights for this base: all modifiers are assumed equally likely.') }, q === 2 ? L('Probabilidad estimada', 'Estimated odds') : q === 1 ? L('Estimada, con huecos', 'Estimated, with gaps') : L('Sin datos', 'No data'));

const famDe = (k, base, ilvl) => C.families(C.makeContext(D.crafteo, D.pesos, base, ilvl)).find(f => f.fam === k);
/** Niveles (ids) de una familia con nivel igual o mejor que l. */
const idsDesde = (k, l, base, ilvl) => { const f = famDe(k, base, ilvl); if (!f) return []; const r = f.tiers.filter(x => x.l >= l).map(x => x.id); return r.length ? r : [f.tiers[0].id]; };
const idsT = t => t.opts.flatMap(o => o.ids);
/** Lee un objeto y prepara cómo fabricar uno igual; mide además cuánto aporta cada modificador a la build. */
async function leer(raw, arg = {}) {
  const T = alIngles(raw), { item } = await eng('tryItem', { raw: T.raw });
  const base = D.crafteo.bases.find(b => b.n === item.base); if (!base) throw new Error('basecraft');
  st.base = base; st.ilvl = item.ilvl || 82; const { mods, unk } = reconocer(ctxOf(), item.lines);
  st.own = { r: item.rarity === 'NORMAL' ? 0 : item.rarity === 'MAGIC' ? 1 : 2, mods }; st.unk = [...T.desconocidas, ...unk]; st.pegRaw = T.raw; st.pegN = st.own.r + '|' + st.ilvl + '|' + mods.map(m => m.id + (m.src || '')).join(); st.name = item.title || N(item.base); st.corrupted = item.corrupted; st.mode = arg.caido ? 'mejorar' : 'igual'; st.caido = !!arg.caido; st.gen = st.autoGen = false; st.slot = arg.slot; st.planes = st.orbes = null; st.start = null; st.grado = 0; st.item = null; st.log = []; st.rehacer = []; st.spent = {}; st.advice = null;
  st.targets = mods.filter(m => m.side).map(m => ({ fam: m.fam, side: m.side, g: m.g, des: !!m.des, own: m, src: m.src, frac: !!m.frac, opts: [{ fam: m.fam, ids: m.frac ? [m.id] : idsDesde(m.fam, m.l, base, st.ilvl) }] })); st.ordenado = false;
  try {
    const w = (await eng('modWorth', { raw: T.raw, slot: arg.slot })).list;
    for (const t of st.targets) { const x = w.filter(o => t.src?.includes(o.t)); if (!x.length) continue; const z = k => x.reduce((a, o) => a + (o[k] || 0), 0); t.w = { dps: z('dps'), ehp: z('ehp'), res: z('res'), move: z('move'), life: z('life'), mana: z('mana'), spirit: z('spirit') }; t.off = !(t.w.dps > .01 || t.w.ehp > .01 || t.w.res > 0 || t.w.move > 0 || t.w.spirit > 0); }
    if (st.targets.every(t => t.off)) st.targets.forEach(t => { t.off = false; delete t.w; });
  } catch { }
  for (const t of st.targets) if (t.frac) { t.off = false; t.own.k = true; t.own.mano = true; }
  return item;
}
const veces = p => p >= .5 ? pct(p, 0) + L(' de las veces', ' of the time') : L(`1 de cada ${nf(1 / p, 1 / p < 10 ? 1 : 0)} veces`, `1 in ${nf(1 / p, 1 / p < 10 ? 1 : 0)} times`);
const prepara = g => g.a.k === 'fracture' ? L('Bloquea uno de los modificadores buenos para que ya no se pueda perder.', 'Locks one of the good modifiers so it can no longer be lost.') : ['annul', 'chaos'].includes(g.a.k) || g.a.side && g.a.k === 'pess' ? L('Quita lo que no quieres para dejar hueco.', 'Removes what you do not want to make room.') : g.a.k === 'bone' ? L('Añade un modificador profanado que luego eliges.', 'Adds a desecrated modifier you choose later.') : L('Rellena un hueco; lo que salga se cambia en el paso siguiente.', 'Fills a slot; whatever comes up is swapped in the next step.');
const rngs = t => [...t.matchAll(/\((-?[\d.]+)-(-?[\d.]+)\)|-?\d+(?:\.\d+)?/g)].map(m => m[1] != null ? (+m[1] + +m[2]) / 2 : +m[0]);
const aporta = w => [w.dps > .005 && '+' + pct(w.dps, 0) + L(' daño', ' damage'), w.ehp > .005 && '+' + pct(w.ehp, 0) + L(' aguante', ' toughness'), w.res >= .5 && '+' + nf(w.res) + L(' % de resistencias', ' % resistances'), w.move > 0 && '+' + pct(w.move, 0) + L(' velocidad', ' speed'), w.spirit > 0 && '+' + nf(w.spirit) + L(' espíritu', ' spirit')].filter(Boolean).join(', ');
export function crafteo(root, arg) {
  let F, ctx;
  const setBase = b => { st.manual = false; st.res = null; st.recetas = null; st.planes = null; st.orbes = null; st.base = b; st.pegRaw = null; st.caido = false; st.slot = null; st.planes = st.orbes = null; st.targets = []; st.res = null; st.start = null; st.own = null; st.unk = null; st.corrupted = false; st.item = null; st.log = []; st.rehacer = []; st.spent = {}; };
  const recalc = () => { if (st.base) { ctx = ctxOf(); F = C.families(ctx); } };
  let leyendo = !!arg?.raw;
  if (arg?.nueva) { st.paso = 1; st.nuevaBase = true; requestAnimationFrame(() => root.querySelector('.tipos')?.scrollIntoView({ block: 'start' })); }
  else if (!arg?.raw && !st.base) st.paso = 1;
  if (arg?.raw) { st.base = null; st.targets = []; st.res = null; leer(arg.raw, arg).then(() => { leyendo = false; recalc(); trasLeer(); }).catch(e => { leyendo = false; draw(); fail(e.message === 'basecraft' ? new Error(L('esa base no se puede craftear.', 'that base cannot be crafted.')) : e); }); }
  recalc(); if (!S.prices) cargarPrecios().then(() => { if (S.view === 'crafteo') { draw(); if (st.caido) analiza(); else if (st.res || st.solving) solve(); } }).catch(() => { st.noPrice = true; if (S.view === 'crafteo') draw(); });
  const vivos = () => st.targets.filter(t => !t.off);
  const full = side => vivos().filter(t => t.side === side).length >= (side === 'p' ? ctx.limP : ctx.limS);
  const peticion = (prices, RE, light) => ({ t: 'solve', base: st.base, ilvl: st.ilvl, targets: vivos().map(t => ({ ids: idsT(t) })), prices, unknownPrice: RE ? RE / 4 : 1, basePrice: prices ? +st.basePrice || 0 : 1, start: st.start, restart: !st.start, ban: [...st.ban], uses: st.uses, light });
  const precalcula = () => {
    if (S.view !== 'crafteo' || st.paso !== 2 || st.solving || !st.res?.light) return;
    const RE = S.prices?.exalted; let prices = null; if (RE) { prices = {}; for (const k in S.prices.items) prices[k] = S.prices.items[k].d * RE; }
    const f = JSON.stringify(peticion(prices, RE, false));
    ask(peticion(prices, RE, false)).then(r => { if (!r.light && !r.t?.startsWith('err') && f === JSON.stringify(peticion(prices, RE, false))) st.full = { f, r }; }).catch(() => { });
  };
  // Otras maneras de hacerlo: se calculan aparte, en un segundo hilo, sin retrasar la ruta principal
  const VARS = [['nomen', ['Omen'], 'Sin augurios', 'Without omens'], ['ness', ['Essence'], 'Sin esencias', 'Without essences'], ['nbone', ['Gnawed', 'Preserved', 'Ancient'], 'Sin profanar con huesos', 'Without desecrating'], ['nsup', ['Greater', 'Perfect'], 'Sin orbes superiores ni perfectos', 'Without greater or perfect orbs'], ['basic', ['Omen', 'Essence', 'Gnawed', 'Preserved', 'Ancient', 'Greater', 'Perfect', 'Annulment', 'Fracturing'], 'Solo orbes básicos', 'Basic orbs only']];
  const lanzaVars = (prices, RE, r, f) => {
    if (r.done || r.impossible || st.varsF === f) return; st.varsF = f; st.vars = []; st.varsOn = true;
    if (W2) W2.terminate(); W2 = new Worker('crafteo-worker.js', { type: 'module' }); W2.postMessage({ t: 'data', data: D.crafteo, weights: D.pesos });
    const mine = W2;
    W2.onmessage = e => { if (mine !== W2 || st.varsF !== f) return; const d = e.data; if (d.t === 'var') st.vars.push(d); else if (d.t !== 'vardone') return; else st.varsOn = false; if (S.view === 'crafteo' && st.paso === 3) draw(); };
    const q = peticion(prices, RE, false); W2.postMessage({ ...q, t: 'variants', id: 1, mainCost: r.cheap.cost, vars: VARS.map(([k, ban]) => ({ k, ban })) });
  };
  const solve = async () => {
    if (!vivos().length) { st.res = null; return draw(); } if (st.solving) { st.again = true; return; }
    st.start = st.own && st.mode === 'mejorar' && !st.corrupted ? st.own : null; st.hecho = vivos().slice();
    const RE = S.prices?.exalted; let prices = null; if (RE) { prices = {}; for (const k in S.prices.items) prices[k] = S.prices.items[k].d * RE; }
    // Si la búsqueda es la misma que la última calculada entera, se aprovecha tal cual (pasar del paso 2 al 3 y volver no recalcula)
    const firma = JSON.stringify(peticion(prices, RE, false));
    if (st.full?.f === firma) {
      const era = st.res; st.res = st.full.r;
      if (!era || !st.item) { st.item = st.start ? { r: st.start.r, mods: st.start.mods.map(m => ({ ...m })) } : { r: 0, mods: [] }; st.log = []; st.rehacer = []; st.spent = {}; st.advice = null; }
      if (S.view === 'crafteo' && st.paso !== 1) draw(); if (st.paso >= 3) lanzaVars(prices, RE, st.res, firma); return;
    }
    const reusa = st.paso >= 3 && !!st.res?.light; // viene del paso 2: la búsqueda ya está hecha, solo faltan las simulaciones
    st.solving = true; st.res = null; empiezaEspera(reusa); draw();
    try { const r = await ask(peticion(prices, RE, st.paso < 3)); if (!r.light) st.full = { f: firma, r }; st.res = r; st.item = st.start ? { r: st.start.r, mods: st.start.mods.map(m => ({ ...m })) } : { r: 0, mods: [] }; st.log = []; st.rehacer = []; st.spent = {}; st.advice = null; if (!r.light && st.paso >= 3) lanzaVars(prices, RE, r, firma); } catch (e) { fail(e); }
    st.solving = false; if (st.again) { st.again = false; return solve(); }
    if (st.res?.light) setTimeout(precalcula, 300); // en el paso 2 se va adelantando el paso 3 mientras lo miras
    const r = st.res; if (st.pegRaw && r) anotaObjeto({ raw: st.pegRaw, p: r.done ? L('ya está', 'done') : r.impossible ? '—' : r.likely.p >= .5 ? pct(r.likely.p, 0) : r.likely.p > 0 ? L(`1 de cada ${nf(1 / r.likely.p, 0)}`, `1 in ${nf(1 / r.likely.p, 0)}`) : '—', c: !r.done && !r.impossible && S.prices ? fmt(r.cheap.cost / S.prices.exalted) : '' });
    if (S.view === 'crafteo' && st.paso !== 1) draw(); // en el paso 1 no se redibuja: se borraría lo que se esté pegando
  };
  const price = m => m === '@base' ? (S.prices ? (+st.basePrice || 0) / S.prices.exalted : null) : matPrice(m);

  /** Selector de base: por dibujo del tipo o escribiendo el nombre. */
  const ORD = ['One Hand Sword', 'Two Hand Sword', 'Dagger', 'One Hand Mace', 'Two Hand Mace', 'Spear', 'Staff|Warstaff', 'Bow', 'Crossbow', 'Wand', 'Staff', 'Sceptre', 'Talisman', 'Shield', 'Focus', 'Quiver', 'Helmet', 'Body Armour', 'Gloves', 'Boots', 'Belt', 'Amulet', 'Ring', 'Jewel'];
  function elige(on) {
    const box = h('div'), K = b => b.t + (b.st === 'Warstaff' ? '|Warstaff' : ''), low = x => x.toLowerCase(); let q = '';
    const inp = h('input', { type: 'search', placeholder: L('Escribe el nombre de la base, por ejemplo Midnight Dirk', 'Type the base name, for example Midnight Dirk'), style: 'width:100%;margin:10px 0 14px', oninput: e => { q = low(e.target.value.trim()); pinta(); } });
    const pinta = () => {
      const T = D.crafteo.bases.filter(b => q ? low(b.n).includes(q) || low(N(b.n)).includes(q) : K(b) === st.tipo).sort((a, b) => b.l - a.l), subs = q ? [] : [...new Set(T.map(b => b.st).filter(x => x && x !== 'Warstaff'))], l = T.filter(b => q || !subs.length || !st.sub || !subs.includes(st.sub) || b.st === st.sub);
      fill(box, q ? null : h('div.tipos', ORD.map(k => { const [t, sb] = k.split('|'); return h('button', { class: st.tipo === k ? 'sel' : '', 'aria-pressed': st.tipo === k, onclick: () => { st.tipo = k; st.sub = null; pinta(); } }, silueta(t, false, sb), h('span', typeName(t, sb))); })),
        subs.length > 1 ? h('div.seg', { style: 'margin-top:14px;flex-wrap:wrap' }, [null, ...subs].map(x => h('button', { class: (st.sub || null) === x ? 'on' : '', onclick: () => { st.sub = x; pinta(); } }, x ? x.split('/').map(y => typeName(y)).join(L(' y ', ' / ')).replace(/^./, c => c.toUpperCase()) : L('Todas', 'All')))) : null,
        l.length ? h('div.bases', l.slice(0, q ? 40 : 200).map(b => h('button', { onclick: () => on(b) }, h('span.bi', baseIc(b)), h('b', N(b.n)), h('small', L('nivel ', 'level ') + b.l), h('small.im', impl(b))))) : q ? h('p.tenue', L('No encuentro esa base.', 'I cannot find that base.')) : h('p.tenue', { style: 'margin-top:12px' }, L('Elige primero el tipo de objeto.', 'Pick the item type first.')));
    }; pinta(); return [inp, box];
  }
  /* ---- un objeto que ya tienes: qué lleva, qué le falta y cuánto cuesta cada mejora ---- */
  const medio = x => x.map(t => t.replace(/\((-?[\d.]+)-(-?[\d.]+)\)/g, (_, a, b) => { const v = (+a + +b) / 2; return a.includes('.') || b.includes('.') ? v.toFixed(1) : Math.round(v); }));
  const lineas = m => m.src || medio(m.x);
  // para guardar: con los implícitos de la base, a mitad de rango
  const impls = () => (st.base.imp || []).filter(x => !/\{/.test(x)), rawFin = (r, mods) => { const I = medio(impls()); return `Rarity: ${['NORMAL', 'MAGIC', 'RARE'][r]}\n${r === 2 ? 'Happy Exile\n' : ''}${st.base.n}\nItem Level: ${st.ilvl}\nImplicits: ${I.length}\n` + [...I, ...mods.flatMap(lineas)].join('\n'); };
  const rawDe = (r, mods) => `Rarity: ${['NORMAL', 'MAGIC', 'RARE'][r]}\n${r === 2 ? 'Happy Exile\n' : ''}${st.base.n}\nItem Level: ${st.ilvl}\nImplicits: 0\n` + mods.flatMap(lineas).join('\n');
  const firmaO = O => O.r + '|' + st.ilvl + '|' + O.mods.map(m => m.id + (m.src || '')).join();
  const punt = w => w ? Math.max(0, w.dps || 0) + Math.max(0, w.ehp || 0) + Math.max(0, w.res || 0) / 200 + Math.max(0, w.move || 0) * 1.5 + Math.max(0, w.spirit || 0) / 150 : 0;
  const guardados = () => st.own.mods.filter(m => m.side && m.k);
  const limOwn = side => st.own.r === 2 ? (side === 'p' ? ctx.limP : ctx.limS) : st.own.r;
  async function analiza() {
    const my = st.run = (st.run || 0) + 1, O = st.own, vivo = () => my === st.run && st.caido && S.view === 'crafteo'; st.planes = st.orbes = st.plan = null; st.start = O; st.item = null;
    if (st.corrupted) return draw(); if (O.r && !O.mods.length) { st.gen = st.autoGen = false; st.planes = []; st.recetas = []; return draw(); } draw();
    const tm = async (raw, adds) => { try { return S.b && !st.gen ? (await eng('tryMods', { raw, slot: st.slot || undefined, adds })).list : []; } catch { return []; } };
    // 1. qué aporta cada modificador que ya lleva
    const sin = O.mods.filter(m => m.side && m.k === undefined); if (sin.length) {
      const W = []; for (const m of sin) W.push((await tm(rawDe(2, O.mods.filter(o => o !== m)), [lineas(m).join('\n')]))[0]);
      const hay = W.some(w => punt(w) > .004), K = claves(ctx, O.mods); sin.forEach((m, i) => { if (hay) { m.ap = W[i]; m.k = punt(W[i]) > .004; } else m.k = K.some(o => o.id === m.id) || O.r === 1 && worth(m) >= .6; }); if (!vivo()) return;
    }
    for (const t of st.targets) if (t.own && t.own.k !== undefined && !t.own.mano && !t.frac) t.off = !t.own.k; draw();
    const G = guardados(), n = sd => G.filter(m => m.side === sd).length, lim = sd => sd === 'p' ? ctx.limP : ctx.limS, gr = new Set(G.map(m => m.side + m.g));
    // 2. qué modificador convendría añadir
    const C0 = F.filter(f => n(f.side) < lim(f.side) && !gr.has(f.side + f.g) && !(f.des && G.some(m => m.des))).map(f => ({ f, t: f.tiers[Math.min(f.tiers.length - 1, f.tiers.length > 4 ? 2 : f.tiers.length > 2 ? 1 : 0)] })), W = await tm(rawDe(2, G), C0.map(c => medio(c.t.x).join('\n'))); if (!vivo()) return;
    const hay = W.some(w => punt(w) > .004); C0.forEach((c, i) => { c.w = hay ? W[i] : null; c.s = hay ? punt(W[i]) : worth(c.t) * .1; });
    const vis = new Set(), top = C0.filter(c => c.s > (hay ? .008 : .05)).sort((a, b) => b.s - a.s).filter(c => { const k = c.f.side + c.f.g; return !vis.has(k) && vis.add(k); });
    const libres = { p: lim('p') - n('p'), s: lim('s') - n('s') }, pick = []; for (const c of top) if (libres[c.f.side] > 0 && !(c.f.des && pick.some(x => x.f.des)) && !(c.f.essOnly && pick.some(x => x.f.essOnly))) { libres[c.f.side]--; pick.push(c); }
    const sug = ['p', 's'].flatMap(sd => top.filter(c => c.f.side === sd).slice(0, 4)).sort((a, b) => b.s - a.s);
    st.hayW = hay; st.planes = sug.map(c => ({ c: [c], w: c.w, s: c.s }));
    const combos = [2, 3].filter(k => pick.length >= k && G.length + k <= 6).map(k => pick.slice(0, k)); if (combos.length) { const w = hay ? await tm(rawDe(2, G), combos.map(x => x.map(c => medio(c.t.x).join('\n')).join('\n'))) : []; if (!vivo()) return; combos.forEach((c, i) => st.planes.push({ c, w: w[i], s: punt(w[i]), combo: true })); }
    // 3. qué pasa con el siguiente orbe
    const topes = hay ? [] : C.families(C.makeContext(D.crafteo, D.pesos, st.base, 100));
    const corte = hay ? Math.max(.01, (top[0]?.s || 0) * .15) : .0999, util = new Set(); for (const c of top) if (c.s >= corte) { const z = !hay && topes.find(f => f.fam === c.f.fam), min = Math.max(c.t.l, z ? z.tiers[Math.min(z.tiers.length - 1, 3)].l : 0); for (const x of c.f.tiers) if (x.l >= min) util.add(x.id); } for (const m of O.mods) if (m.k) { const f = F.find(f => f.fam === m.fam); f?.tiers.forEach(x => { if (x.l > m.l) util.add(x.id); }); }
    const ids = new Set(G.map(m => m.fam)); st.recetas = recetas(O, G, C0, util);
    // si no pega con la build abierta, se valora en general, que es como lo vería quien lo compre
    if (S.b && !st.gen && !st.recetas.some(x => x.g > .004)) { st.gen = st.autoGen = true; for (const m of O.mods) if (!m.mano) { m.k = undefined; delete m.ap; } return analiza(); }
    st.orbes = C.allActions(ctx).filter(a => a.orb && !a.side && !a.light && !a.hom && !a.two && !a.low && a.k !== 'fracture' && C.canUse(ctx, O, a) && ![...st.ban].some(b => C.MATS[a.orb].includes(b))).map(a => { let ok = 0, mal = 0; const R = 1500; for (let i = 0; i < R; i++) { const ch = C.apply(ctx, { ...O, mods: O.mods.map(m => ({ ...m })) }, a, Math.random, util); if (ch.added.some(m => util.has(m.id))) ok++; if (ch.removed.some(m => ids.has(m.fam))) mal++; } return { a, ok: ok / R, mal: mal / R }; });
    draw();
    // 4. cuánto cuesta cada plan, de uno en uno
    if (!S.prices) return; const RE = S.prices.exalted, prices = {}; for (const k in S.prices.items) prices[k] = S.prices.items[k].d * RE;
    for (const x of st.planes.slice()) { const { costs } = await ask({ t: 'estimate', base: st.base, ilvl: st.ilvl, prices, unknownPrice: RE / 4, start: { r: O.r, mods: O.mods.map(m => ({ ...m })) }, sets: [[...G.map(m => ({ fam: m.fam, minLevel: m.l })), ...x.c.map(c => ({ fam: c.f.fam, minLevel: c.t.l }))]] }).catch(() => ({ costs: [null] })); if (!vivo()) return; x.cost = costs[0] == null || !isFinite(costs[0]) ? -1 : costs[0] / RE; if (!st.solving) draw(); }
  }
  /** Crafteos cortos: cada orbe se usa una vez y se acepta lo que salga. Se simulan con los pesos conocidos. */
  function recetas(O, G, C0, util) {
    const all = C.allActions(ctx), orb = (k, q = '') => all.find(a => a.orb === k + q && !a.side && !a.light && !a.two && !a.low && !a.hom), media = x => { const n = rngs(x.join(' ')); return n.length ? n.reduce((a, b) => a + b, 0) / n.length : 1; };
    const ref = new Map(C0.map(c => [c.f.fam, { c, v: media(c.t.x) }])), val = m => { const z = ref.get(m.fam); return z ? Math.min(1.6, media(m.x) / (z.v || 1)) : 0; }, pts = m => { const z = ref.get(m.fam); return z ? Math.max(0, z.c.s) * val(m) : 0; };
    const L1 = { transmute: O.r === 0 }, prep = q => [O.r === 0 && orb('transmute', q), O.r <= 1 && orb('augment', q)].filter(Boolean), R = [], add = (id, t, d, pasos) => { if (pasos.every(x => x.a) && !(id[0] === 'u' && O.mods.filter(m => m.side).length >= ctx.limP + ctx.limS - 1)) R.push({ id, t, d, pasos }); }, una = a => ({ a }), llena = a => ({ a, rep: 9 });
    for (const [q, n] of [['', L('orbes normales', 'normal orbs')], ['G', L('orbes superiores', 'greater orbs')]]) {
      if (O.r < 2) add('r' + q, L('Subirlo a amarillo y rellenarlo', 'Make it yellow and fill it'), L(`Con ${n}. Si al hacerlo amarillo no tiene nada bueno, para ahí.`, `With ${n}. If it has nothing good once yellow, stop there.`), [...prep(q).map(una), una(orb('regal', q)), { para: true, a: 1 }, llena(orb('exalt', q))]);
      else { add('x' + q, L('Rellenar los huecos', 'Fill the free slots'), L(`Con ${n}, hasta que no quepa nada más.`, `With ${n}, until nothing else fits.`), [llena(orb('exalt', q))]); add('u' + q, L('Probar suerte una vez', 'Try your luck once'), L('Un solo orbe y te lo quedas como salga.', 'Just one orb, and keep whatever comes up.'), [una(orb('exalt', q))]); }
    }
    if (O.r < 2) { add('a', L('Solo hasta azul', 'Blue only'), L('Lo más barato: si sale algo bueno, sigues; si no, a otra cosa.', 'The cheapest: if something good shows up, carry on; if not, move on.'), prep('G').map(una));
      const E = all.filter(a => a.k === 'ess' && !O.mods.some(m => m.g === a.e.mod.g)).map(a => ({ a, s: pts(a.e.mod) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s), vis = new Set(); for (const e of E) { const n = e.a.e.mod.fam; if (vis.has(n) || vis.size > 2) continue; vis.add(n); for (const q of ['', 'G']) add('e' + n + q, L('Asegurar uno útil con una esencia', 'Lock in a useful one with an essence'), L('La esencia te garantiza un modificador útil; el resto, a la suerte.', 'The essence guarantees one useful modifier; the rest is luck.'), [...prep('').map(una), una(e.a), llena(orb('exalt', q))]); } }
    const hueso = all.find(a => a.k === 'bone' && a.tier === 'Preserved' && !a.side && !a.echo); if (hueso && O.r === 2 && O.mods.length < ctx.limP + ctx.limS) { add('h', L('Profanarlo', 'Desecrate it'), L('Te da a elegir entre tres modificadores, así que es más fácil que haya uno bueno.', 'You choose among three modifiers, so a good one is more likely.'), [una(hueso)]); add('hx', L('Profanar y rellenar', 'Desecrate and fill'), L('Primero el que eliges tú; luego, exaltados en lo que quede libre.', 'First the one you choose; then exalted orbs on what is left.'), [una(hueso), llena(orb('exalt', 'G'))]); }
    const malos = O.mods.filter(m => m.side && !m.k && !m.frac); if (O.r === 2 && malos.length) for (const sd of ['p', 's']) { const M2 = O.mods.filter(m => m.side === sd && !m.frac); if (M2.length && M2.every(m => !m.k)) for (const q of ['', 'G']) add('c' + sd + q, L('Cambiar uno que sobra', 'Swap one you do not need'), sd === 'p' ? L('El augurio hace que solo toque los prefijos, donde no tienes nada que perder.', 'The omen makes it touch only prefixes, where you have nothing to lose.') : L('El augurio hace que solo toque los sufijos, donde no tienes nada que perder.', 'The omen makes it touch only suffixes, where you have nothing to lose.'), [una(all.find(a => a.orb === 'chaos' + q && a.side === sd && !a.low))]); }
    if (O.r === 2 && malos.length) { const E = all.filter(a => a.k === 'pess' && !G.some(m => m.g === a.e.mod.g) && (!a.side || a.side === a.e.mod.side)).map(a => ({ a, s: pts(a.e.mod) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s || !!b.a.side - !!a.a.side)[0]; if (E) add('pe', L('Meter uno bueno con esencia perfecta', 'Force a good one with a perfect essence'), L('Quita un modificador y pone el que marca la esencia.', 'Removes one modifier and adds the one on the essence.'), [una(E.a)]); }
    const RE = S.prices?.exalted || 1, pr = a => Object.entries(C.actionCost(ctx, a)).reduce((c, [m, n]) => { return c + n * (matPrice(m) ?? .25); }, 0), fams = new Map(G.map(m => [m.fam, m]));
    for (const x of R) { const n = 1200; let cost = 0, ok = 0, dos = 0, mal = 0, dps = 0, ehp = 0, res = 0, g = 0, cnt = new Map(); const pc = x.pasos.map(p => p.para ? 0 : pr(p.a));
      for (let i = 0; i < n; i++) { const it = { r: O.r, mods: O.mods.map(m => ({ ...m })) }; let hit = 0, roto = 0, v = 0, parar = false; const en = [];
        x.pasos.forEach((p, j) => { if (parar) return; if (p.para) { if (!G.length && !en.some(m => util.has(m.id))) parar = true; return; } for (let k = 0; k < (p.rep || 1) && C.canUse(ctx, it, p.a); k++) { const ch = C.apply(ctx, it, p.a, Math.random, util); cost += pc[j]; cnt.set(j, (cnt.get(j) || 0) + 1); en.push(...ch.added); for (const m of ch.removed) { if (fams.has(m.fam)) roto++; const z = en.indexOf(m); if (z >= 0) en.splice(z, 1); } } });
        for (const m of en) { const z = ref.get(m.fam); if (util.has(m.id)) hit++; if (z) { const w = z.c.w, f = val(m); v += z.c.w || util.has(m.id) ? pts(m) : pts(m) * .3; if (w) { dps += Math.max(0, w.dps || 0) * f; ehp += Math.max(0, w.ehp || 0) * f; res += Math.max(0, w.res || 0) * f; } } }
        for (const m of O.mods) if (m.k && !it.mods.some(o => o.fam === m.fam && o.l === m.l)) v -= punt(m.ap) || .1; g += v; ok += hit > 0; dos += hit > 1; mal += roto > 0; }
      Object.assign(x, { cost: cost / n, ok: ok / n, dos: dos / n, mal: mal / n, w: { dps: dps / n, ehp: ehp / n, res: res / n }, g: g / n, cnt: x.pasos.map((_, j) => (cnt.get(j) || 0) / n), sin: !!S.prices && x.pasos.some(p => !p.para && Object.keys(C.actionCost(ctx, p.a)).some(m => matPrice(m) == null)), seguro: x.pasos.filter(p => ['ess', 'pess'].includes(p.a?.k)).map(p => medio(p.a.e.mod.x).map(M).join(' / '))[0] }); }
    return R.filter(x => x.cnt.some(c => c > 0) && x.ok > .01);
  }
  const TOPES = [[.1, 'Barato', 'Cheap'], [1, 'Normal', 'Normal'], [5, 'Alto', 'High'], [Infinity, 'Sin límite', 'No limit']];
  function vistaRecetas() {
    const t = st.tope ?? 1, RE = S.prices?.exalted || 200, dentro = (st.recetas || []).filter(x => x.cost <= TOPES[t][0]), gm = Math.max(...dentro.map(x => x.g), 1e-9), tp = Math.min(TOPES[t][0], Math.max(...dentro.map(x => x.cost), 1e-9)), nota = x => (x.g / gm + x.ok) / 2 - .3 * x.cost / tp - x.mal * .5;
    const vis = new Set(), l = dentro.filter(x => x.g > 0).sort((a, b) => nota(b) - nota(a)).filter(x => !vis.has(x.t) && vis.add(x.t)).slice(0, 3);
    const paso = (x, p, j) => p.para ? null : h('div.ps', Object.keys(C.actionCost(ctx, p.a)).map(m => h('span.psi', icon(m, 'mi') || h('span'), h('b', N(m)))), h('small', p.rep ? L(`hasta llenarlo (unos ${nf(x.cnt[j], 1)})`, `until full (about ${nf(x.cnt[j], 1)})`) : p.a.k === 'bone' ? L('y eliges uno de tres', 'and choose one of three') : ['ess', 'pess'].includes(p.a.k) ? x.seguro : ''));
    const cambia = g => { st.gen = g; st.autoGen = false; for (const m of st.own.mods) if (!m.mano) { m.k = undefined; delete m.ap; } analiza(); };
    return h('div', h('div.fila.entre', h('h3', L('Crafteos cortos', 'Short crafts')), h('div.fila.mini', L('¿Cuánto quieres gastar?', 'How much to spend?'), h('div.seg', TOPES.map(([v, es, en], i) => h('button', { class: i === t ? 'on' : '', 'aria-pressed': i === t, title: isFinite(v) && S.prices ? L('Hasta ', 'Up to ') + fmt(v) : null, onclick: () => { st.tope = i; draw(); } }, L(es, en)))))),
      h('p.tenue', { style: 'margin-bottom:10px' }, L('Pocos pasos y sin repetir: haces esto y te quedas con lo que salga.', 'Few steps, no repeating: do this and keep what you get.') + (st.hayW ? '' : L(' «Bueno» es un modificador de los que suelen buscarse, en uno de sus cuatro mejores niveles.', ' “Good” means a sought-after modifier in one of its four best tiers.')) + (isFinite(TOPES[t][0]) && S.prices ? L(` Como mucho, ${fmt(TOPES[t][0])} de media.`, ` At most ${fmt(TOPES[t][0])} on average.`) : '')),
      l.length ? h('div.recs', l.map((x, i) => h('div.rec', { class: i ? '' : 'top' }, i ? null : h('span.et.reco', L('Mi recomendación', 'My pick')), h('h3', x.t), h('p.mini.tenue', x.d), h('div.pss', x.pasos.map((p, j) => paso(x, p, j))),
        h('div.rs', h('span', h('b', S.prices ? '≈ ' + fmt(x.cost) : '…'), h('small', L('te cuesta', 'it costs'))), h('span', h('b', { class: x.ok > .5 ? 'bien' : '' }, pct(x.ok, 0)), h('small', L('sale uno bueno', 'get a good one'))), h('span', h('b', pct(x.dos, 0)), h('small', L('salen dos o más', 'get two or more')))),
        h('p.mini', { style: 'margin:8px 0 0' }, st.hayW && aporta(x.w) ? [L('De media te da ', 'On average it gives '), h('b.bien', aporta(x.w)), '.'] : null, x.sin ? h('span.tenue', L(' Alguno de los materiales no tiene precio en poe.ninja; he supuesto un cuarto de divino.', ' One material has no poe.ninja price; I assumed a quarter divine.')) : null, x.mal > .005 ? h('span.ojo', L(` Pierdes algo bueno ${veces(x.mal)}.`, ` You lose something good ${veces(x.mal)}.`)) : null), h('button', { style: 'margin-top:10px', onclick: () => { st.item = null; st.log = []; st.rehacer = []; st.spent = {}; ir(4); } }, L('Practicar sin gastar', 'Practise for free')))))
        : h('p.caja', dentro.length || !st.recetas?.length ? L('Con este objeto no hay ningún crafteo sencillo que merezca la pena.', 'There is no simple craft worth doing on this item.') : L('Con ese gasto no llega para nada útil. Sube el presupuesto.', 'That budget is not enough for anything useful. Raise it.')));
  }
  const veredicto = () => { const O = st.own, b = O.mods.filter(m => m.side && m.k).length, n = O.mods.filter(m => m.side).length, lib = ctx.limP + ctx.limS - n, [c, t] = !n ? ['tenue', O.r ? '' : L('Base vacía: puedes empezar por donde quieras.', 'Empty base: you can start any way you like.')] : b >= 2 && lib >= 1 ? ['bien', L(`Buen candidato: ${b} modificadores útiles y ${lib} ${lib === 1 ? 'hueco' : 'huecos'} por llenar.`, `Good candidate: ${b} useful modifiers and ${lib} ${lib === 1 ? 'slot' : 'slots'} to fill.`)] : b >= 1 && lib >= 2 ? ['', L(`Puede valer: ${b === 1 ? 'un modificador útil' : b + ' modificadores útiles'} y ${lib} huecos por llenar.`, `Could work: ${b} useful and ${lib} slots to fill.`)] : b >= 3 ? ['bien', L('Ya está casi hecho: poco que tocar.', 'Almost done: little to change.')] : ['ojo', L('Flojo: poco aprovechable. Gasta lo justo en él.', 'Weak: little worth keeping. Spend little on it.')]; return h('div', h('p', { class: c, style: 'margin:10px 0 0;font-weight:700' }, t), O.r === 2 && n < 4 ? h('p.mini.tenue', { style: 'margin:4px 0 0' }, L('Los amarillos del suelo suelen llevar cuatro o más. ¿Te falta alguno por añadir?', 'Yellow drops usually have four or more. Did you miss any?')) : null); };
  function anade(side) {
    let q = ''; const box = h('div'), dl = dialog(side === 'p' ? L('¿Qué prefijo tiene?', 'Which prefix does it have?') : L('¿Qué sufijo tiene?', 'Which suffix does it have?'), box);
    const pon = (f, x, v) => { const m = [...ctx.mods, ...ctx.des, ...ctx.ess.map(e => e.mod)].find(m => m.id === x.id); const uno = v && x.x.length === 1 && (x.x[0].match(/\((-?[\d.]+)-(-?[\d.]+)\)/g) || []).length === 1; const nm = { ...m, ...(uno ? { src: [x.x[0].replace(/\((-?[\d.]+)-(-?[\d.]+)\)/, v)] } : {}), k: true, mano: true }; st.own.mods.push(nm); st.targets.push({ fam: nm.fam, side: nm.side, g: nm.g, des: !!nm.des, own: nm, src: nm.src, opts: [{ fam: nm.fam, ids: idsDesde(nm.fam, nm.l, st.base, st.ilvl) }] }); dl.close(); analiza(); pide(); };
    const pinta = f => { if (f) return fill(box, h('p', txt(f.tiers[0].x).replace(/\(?[\d.]+(-[\d.]+\))?/g, '#')), (() => { const l = h('div.lista'), P = v => fill(l, f.tiers.filter(x => { if (v === '') return true; const z = x.x.join(' ').match(/\((-?[\d.]+)-(-?[\d.]+)\)|-?\d+(?:\.\d+)?/); return z && (z[1] != null ? +v >= +z[1] && +v <= +z[2] : +v === +z[0]); }).map(x => h('button', { style: 'grid-template-columns:1fr', onclick: () => pon(f, x, v) }, txt(x.x)))); P(''); const i = h('input', { type: 'number', step: 'any', style: 'width:130px', oninput: e => P(e.target.value), onkeydown: e => { if (e.key === 'Enter') l.querySelector('button')?.click(); } }); requestAnimationFrame(() => i.focus()); return [h('label.fila', { style: 'margin:10px 0' }, h('b', L('¿Qué número pone?', 'What number does it say?')), i), l]; })(), h('button.li', { onclick: () => pinta() }, L('Volver a la lista', 'Back to the list')));
      const l = h('div.lista'), P = () => fill(l, F.filter(f => f.side === side && !st.own.mods.some(m => m.side === side && m.g === f.g) && (!q || (f.tiers[0].x.join(' ') + ' ' + txt(f.tiers[0].x)).toLowerCase().includes(q))).map(f => h('button', { style: 'grid-template-columns:1fr', onclick: () => f.tiers.length > 1 ? pinta(f) : pon(f, f.tiers[0]) }, txt(f.tiers[0].x).replace(/\(([\d.]+)-([\d.]+)\)/g, '$2')))); P();
      fill(box, h('input', { type: 'search', placeholder: L('Buscar: vida, resistencia, crítico…', 'Search: life, resistance, critical…'), style: 'width:100%;margin-bottom:10px', oninput: e => { q = e.target.value.toLowerCase(); P(); } }), l); }; pinta();
  }
  function rutas() {
    const r = st.res; if (!r) return null;
    if (r.done) return h('div.panel', { style: 'margin-bottom:22px' }, h('h2', L('¿Qué quieres mejorar?', 'What do you want to improve?')), h('p', L('Este objeto ya tiene todo lo que está marcado. Sube el nivel de algún modificador o añade otro. Si lo que quieres es fabricar uno desde cero, pulsa el botón.', 'This item already has everything selected. Raise a tier or add a modifier. To make one from scratch, press the button.')), h('button.pri', { onclick: () => { st.mode = 'igual'; st.res = null; solve(); } }, L('Fabricar uno igual', 'Make one like it')));
    if (r.impossible) return h('div.panel', { style: 'margin-bottom:22px' }, h('h2', L('No se puede llegar a ese objeto', 'That item cannot be reached')), h('p', L('Con este punto de partida y los materiales permitidos no hay ninguna ruta. Prueba a bajar el nivel de un modificador, a permitir más materiales o a subir el nivel del objeto.', 'There is no route from this starting point with the allowed materials. Try lowering a modifier tier, allowing more materials or raising the item level.')));
    const P = !!S.prices, RE = S.prices?.exalted || 1, vr = st.route?.startsWith('v:') ? (st.vars || []).find(v => 'v:' + v.k === st.route) : null, x = vr || (st.route === 'likely' ? r.likely : r.cheap), ex = v => fmt(v / RE), sim = x.sim;
    const card = (k, t, big, sub) => h('button.ruta', { class: st.route === k ? 'sel' : '', 'aria-pressed': st.route === k, onclick: () => { st.route = k; draw(); } }, h('b', t), h('span.gr', big), h('span.tenue', sub));
    const mats = Object.entries(sim.mats).map(([m, n]) => ({ m, n, p: price(m) })).filter(z => z.n > .005 && (z.m !== '@base' || !st.start)).sort((a, b) => (b.p || 0) * b.n - (a.p || 0) * a.n), noP = P && mats.some(z => z.p == null);
    const un = r.cheap.sim.runs < 30, nombreV = k => { const v = VARS.find(z => z[0] === k); return L(v[2], v[3]); };
    const otras = (st.vars?.length || st.varsOn) ? h('div', { style: 'margin:-6px 0 18px' }, h('h3', { style: 'margin:0 0 6px' }, L('Otras maneras de hacerlo', 'Other ways to do it')), h('div.dos', (st.vars || []).map(v => card('v:' + v.k, nombreV(v.k), P ? ex(v.cost) + L(' de media', ' on average') : L(`${nf(v.cost)} materiales de media`, `${nf(v.cost)} materials on average`), P ? L(`La mitad de las veces, menos de ${ex(v.sim.median)}.`, `Half the time under ${ex(v.sim.median)}.`) : ''))), st.varsOn ? h('p.tenue.mini', { style: 'margin:6px 0 0' }, L('Buscando más maneras…', 'Looking for more ways…')) : null) : null;
    const caro = P && r.cheap.cost / RE > 30 && vivos().length > 3;
    return h('div', { style: 'margin-bottom:26px' }, caro ? h('p.caja', L('Sale muy caro porque pides muchos modificadores a la vez. Vuelve al paso anterior y acepta más niveles, o desmarca el que menos aporte.', 'It is very expensive because you ask for many modifiers at once. Go back a step and accept more tiers, or untick the one that helps least.')) : null, h('div.dos', { style: 'margin-bottom:18px' }, card('cheap', L('Ruta más barata', 'Cheapest route'), P ? ex(r.cheap.cost) + L(' de media', ' on average') : L(`${nf(r.cheap.cost)} materiales de media`, `${nf(r.cheap.cost)} materials on average`), un ? L('Pide muchísimos intentos: plantéate comprarlo hecho.', 'Needs a huge number of attempts: consider buying it.') : P ? L(`La mitad de las veces, menos de ${ex(r.cheap.sim.median)}. En 1 de cada 10, más de ${ex(r.cheap.sim.p90)}.`, `Half the time under ${ex(r.cheap.sim.median)}. 1 in 10 times over ${ex(r.cheap.sim.p90)}.`) : ''),
      card('likely', L('Ruta más probable', 'Likeliest route'), pct(r.likely.p, r.likely.p < .01 ? 3 : 1), L(`de acabarlo con un solo objeto y ${r.likely.uses} usos como mucho`, `to finish it on one item in at most ${r.likely.uses} uses`) + (P ? L(`. Cada intento, unos ${ex(r.likely.sim.mean)}.`, `. Each attempt, about ${ex(r.likely.sim.mean)}.`) : '.'))),
      otras,
      h('div.ancha', h('div', h('div.fila.entre', h('h2', L('Qué hacer, paso a paso', 'What to do, step by step')), qual(ctx.quality)), h('p.mini.tenue', L(`${st.start ? 'Empiezas con tu objeto.' : 'Empiezas con la base vacía.'} Los puntos se encienden con cada modificador que consigues.`, 'The dots light up with each modifier you get.')), h('ol.pasos', x.guide.map((g, k) => h('li', h('b.fila', Object.keys(g.mats).filter(m => m !== '@base').map(m => icon(m, 'mi')), actName(g.a)),
          h('span', g.p > .9995 ? (g.gained.length ? L('Seguro: consigues ', 'Guaranteed: you get ') + g.gained.map(i => tname(i)).join(L(' y ', ' and ')) + '.' : prepara(g)) : g.setup ? prepara(g) + L(` Sale bien ${veces(g.p)}.`, ` Works ${veces(g.p)}.`) : L(`Buscas ${g.gained.map(i => tname(i)).join(' y ') || 'fijar lo bueno'}. Sale algo útil ${veces(g.p)}.`, `Looking for ${g.gained.map(i => tname(i)).join(' and ') || 'locking the good one'}. Something useful comes up ${veces(g.p)}.`)),
          g.fail ? h('span', L('Si no sale: ', 'If not: ') + (g.failSame ? L('repite este paso.', 'repeat this step.') + (g.then ? L(' Cuando ya no te deje o no compense: ', ' Once it no longer works or pays off: ') + minus(actName(g.then)) + '.' : '') : minus(actName(g.fail)) + '.')) : null,
          h('span.luces', g.have.map((ok, i) => h('i', { class: ok ? (g.gained.includes(i) ? 'on nuevo' : 'on') : '', title: tname(i) })), h('small', L(`${g.have.filter(Boolean).length} de ${g.have.length}`, `${g.have.filter(Boolean).length} of ${g.have.length}`) + (g.junk ? L(`, y ${g.junk} que no quieres`, `, plus ${g.junk} unwanted`) : '')))))), h('div.fin-ok', ic('hecho', 22), h('b', L('¡Objeto terminado!', 'Item finished!')), h('button', { onclick: () => { const T = st.hecho || vivos(), all = [...ctx.mods, ...ctx.des, ...ctx.ess.map(e => e.mod)], own = st.start ? st.start.mods.filter(m => m.side) : []; const M1 = T.map(t => { const I = new Set(idsT(t)); return own.find(m => I.has(m.id)) || all.filter(m => I.has(m.id)).sort((a, b) => a.l - b.l)[0]; }).filter(Boolean); guardaObjeto(rawFin(2, M1), (st.own ? st.name : N(st.base.n)) + L(' (terminado)', ' (finished)')); } }, L('Guardar cómo quedaría', 'Save the finished item'))), h('p.tenue.mini', { style: 'margin-top:10px' }, L('Es el camino cuando todo sale bien. Casi nunca sale a la primera, por eso la media de materiales es alta. Si te sale otra cosa, la mesa de pruebas te dice qué hacer.', 'This is the path when all goes well. It rarely works first time, which is why the average amounts are high. If you get something else, the practice bench tells you what to do.')), st.route === 'likely' ? h('label.fila.mini', L('Usos como máximo', 'At most this many uses'), h('input', { type: 'number', min: 2, max: 60, value: st.uses, style: 'width:76px', onchange: e => { st.uses = Math.max(2, Math.min(60, +e.target.value || 10)); solve(); } })) : null),
        h('div.panel', h('h2', L('Materiales de media', 'Materials on average')), mats.length ? h('table', h('tr', h('th', L('Material', 'Material')), h('th.n', L('Cantidad', 'Amount')), P && h('th.n', L('Coste', 'Cost'))), mats.map(z => h('tr', h('td', z.m !== '@base' ? icon(z.m, 'mi') : null, ' ', matRow(z.m)), h('td.n', nf(z.n, z.n < 10 ? 1 : 0)), P && h('td.n', z.p != null ? fmt(z.p * z.n) : h('span.ojo', L('sin precio', 'no price'))))), P && !noP ? h('tr', h('td', h('b', L('Total', 'Total'))), h('td'), h('td.n', h('b', ex(sim.mean)))) : null) : h('p.tenue', L('No ha dado tiempo a simularla entera.', 'There was no time to simulate it fully.')),
          noP ? h('p.ojo.mini', L(`Para lo que no tiene precio se ha supuesto ${ex(RE / 4)} por unidad.`, `Anything without a price was assumed to cost ${ex(RE / 4)} each.`)) : null, !P ? h('p.ojo.mini', st.noPrice ? L('Sin precios de poe.ninja: la ruta barata es la que menos materiales gasta.', 'No poe.ninja prices: the cheapest route is the one using the fewest materials.') : L('Leyendo precios. Vuelve a calcular cuando aparezcan.', 'Reading prices. Work it out again once they appear.')) : null, h('p.tenue.mini', { style: 'margin-top:10px' }, L(`Comprobado con ${nf(sim.runs)} crafteos simulados.`, `Checked with ${nf(sim.runs)} simulated crafts.`), ctx.quality < 2 ? ' ' + (ctx.quality ? L(`Se conoce el peso del ${nf(ctx.cov * 100)} % de los modificadores de esta base; algunos vienen de antes de la 1.0.`, `Weights are known for ${nf(ctx.cov * 100)} % of this base’s modifiers; some date from before 1.0.`) : L('De esta base no se conocen los pesos: tómalo solo como orientación.', 'Weights for this base are unknown: use this only as a rough guide.')) : ''), h('p.tenue.mini', L('No se tienen en cuenta: forjamarcas, aleaciones, Vaal ni los augurios de homogeneización y tallado.', 'Not considered: forgemarks, alloys, Vaal, or homogenising and whittling omens.')))));
  }
  const tname = i => { const t = (st.hecho || st.targets)[i]; return '«' + t.opts.map(o => nombre(F.find(f => f.fam === o.fam))).join(L(' o ', ' or ')) + '»'; };
  const nombre = f => !f ? '?' : txt(f.tiers[f.tiers.length - 1].x).replace(/\s*\(?[+-]?[\d.]+(?:-[\d.]+)?\)?( a \(?[\d.]+(-[\d.]+)?\)?)?\s*%?\s*/g, ' ').replace(/^[+\s]+/, '').trim(); 
  const minus = s => s[0].toLowerCase() + s.slice(1);
  function mesa() {
    const it = st.item || (st.item = st.start ? { r: st.start.r, mods: st.start.mods.map(m => ({ ...m })) } : { r: 0, mods: [] }), T = vivos().map(t => { const I = new Set(idsT(t)); return { ...t, ok: m => I.has(m.id) }; });
    const want = new Set([...ctx.mods, ...ctx.des, ...ctx.ess.map(e => e.mod)].filter(m => T.some(t => t.ok(m))).map(m => m.id));
    const clona = o => ({ ...o, mods: o.mods.map(m => ({ ...m })) });
    const gasta = a => { for (const [m, n] of Object.entries(C.actionCost(ctx, a))) st.spent[m] = (st.spent[m] || 0) + n; };
    const usaHueso = a => {
      const before = { item: clona(it), spent: { ...st.spent } }, ch = { added: [], removed: [] }, b = C.boneStart(ctx, it, a, Math.random, ch);
      gasta(a); st.advice = null; st.pend = { a, before, ch, b, opts: b.roll(), echo: !!a.echo }; draw();
    };
    const eligeHueso = m => {
      const P = st.pend; st.pend = null; if (m) { const c = { ...m }; it.mods.push(c); P.ch.added.push(c); } P.ch.options = P.opts;
      st.log.unshift({ a: P.a, ch: P.ch, before: P.before, after: { item: clona(it), spent: { ...st.spent } } }); st.rehacer = []; draw();
      if (st.res?.cheap) ask({ t: 'advise', item: it }).then(r => { st.advice = r.r || { none: 1 }; draw(); });
    };
    const otras3 = () => { const P = st.pend; P.opts = P.b.roll(); P.echo = false; draw(); };
    const use = a => { if (a.k === 'bone') return usaHueso(a); const before = { item: clona(it), spent: { ...st.spent } }; const ch = C.apply(ctx, it, a, Math.random, want); for (const [m, n] of Object.entries(C.actionCost(ctx, a))) st.spent[m] = (st.spent[m] || 0) + n; st.log.unshift({ a, ch, before, after: { item: clona(it), spent: { ...st.spent } } }); st.rehacer = []; st.advice = null; draw(); if (st.res?.cheap) ask({ t: 'advise', item: it }).then(r => { st.advice = r.r || { none: 1 }; draw(); }); };
    const pide = () => ask({ t: 'advise', item: st.item }).then(r => { st.advice = r.r || { none: 1 }; draw(); });
    const A = C.allActions(ctx).filter(a => C.canUse(ctx, it, a)), gr = [[L('Orbes', 'Orbs'), a => a.orb && !a.side && !a.light && !a.two && !a.low], [L('Orbes con augurio', 'Orbs with an omen'), a => a.orb && (a.side || a.light || a.two || a.low)], [L('Esencias', 'Essences'), a => a.k === 'ess' || (a.k === 'pess' && !a.side)], [L('Profanar', 'Desecrate'), a => a.k === 'bone' && !a.echo && (!a.lord || !a.side)], [L('Profanar con Ecos abisales', 'Desecrate with Abyssal Echoes'), a => a.k === 'bone' && a.echo && !a.side && !a.lord]];
    const sp = Object.entries(st.spent), cost = sp.reduce((s, [m, n]) => s + (price(m) || 0) * n, 0), lines = side => it.mods.filter(m => m.side === side), done = T.length && T.every(t => it.mods.some(m => t.ok(m)));
    const slots = side => Array.from({ length: it.r === 2 ? (side === 'p' ? ctx.limP : ctx.limS) : it.r }, (_, i) => lines(side)[i]);
    const reset = () => { st.item = null; st.log = []; st.rehacer = []; st.pend = null; st.spent = {}; st.advice = null; draw(); };
    const vuelve = x => { st.pend = null; st.item = clona(x.item); st.spent = { ...x.spent }; st.advice = null; draw(); if (st.res?.cheap) ask({ t: 'advise', item: st.item }).then(r => { st.advice = r.r || { none: 1 }; draw(); }); };
    const deshacer = () => { const x = st.log.shift(); if (!x?.before) return; (st.rehacer || (st.rehacer = [])).push(x); vuelve(x.before); };
    const rehacer = () => { const x = st.rehacer?.pop(); if (!x) return; st.log.unshift(x); vuelve(x.after); };
    const raw = () => rawFin(it.r, it.mods);
    return h('div.ancha', h('div', h('div.panel.obj', h('div.fila.entre', h('h2', { class: ['', 'MAGIC', 'RARE'][it.r] }, N(st.base.n)), h('span.tenue', [L('Normal', 'Normal'), L('Mágico', 'Magic'), L('Raro', 'Rare')][it.r])), (st.base.imp || []).map(x => h('div.implicit', M(x))), ['p', 's'].map(sd => it.r ? [h('p.tenue.mini', { style: 'margin:10px 0 2px' }, sd === 'p' ? L('Prefijos', 'Prefixes') : L('Sufijos', 'Suffixes')), slots(sd).map(m => h('div', { style: 'padding:3px 0', class: !m ? 'tenue' : T.some(t => t.ok(m)) ? 'bien' : m.des ? 'desecrated' : '' }, m ? txt(m.x) + (m.frac ? L(' (fijado)', ' (locked)') : '') : L('libre', 'free')))] : null), it.r ? null : h('p.tenue', L('Sin modificadores. Usa un orbe para empezar.', 'No modifiers. Use an orb to start.')),
        h('div.fila', { style: 'margin-top:14px;flex-wrap:wrap' }, h('button', { onclick: deshacer, disabled: !st.log[0]?.before, title: L('Vuelve al estado anterior y devuelve lo gastado en ese paso', 'Goes back to the previous state and refunds what that step cost') }, '↶ ' + L('Deshacer último paso', 'Undo last step')), h('button', { onclick: rehacer, disabled: !st.rehacer?.length, title: L('Repite el paso que acabas de deshacer, con el mismo resultado', 'Redoes the step you just undid, with the same result') }, '↷ ' + L('Rehacer', 'Redo')), h('button', { onclick: reset }, L('Empezar otra vez', 'Start again')), it.mods.length ? h('button', { class: done ? 'pri' : '', onclick: () => guardaObjeto(raw(), st.own ? st.name : N(st.base.n)) }, L('Guardar este objeto', 'Save this item')) : null, S.b && it.mods.length ? h('button', { onclick: () => probar(null, raw()) }, L('Probar en mi build', 'Try on my build')) : null)),
      done ? h('div.panel', { style: 'margin-top:14px;border:1px solid var(--bien)' }, h('h2.bien', L('¡Conseguido!', 'You got it!')), h('p', L('Tiene todo lo que pedías. Guárdalo y podrás probarlo en Equipo.', 'It has everything you asked for. Save it and you can try it in Gear.'))) : st.res?.cheap ? h('div.panel', { style: 'margin-top:14px' }, h('h3', L('¿Qué hago ahora?', 'What do I do now?')), st.advice === undefined || st.advice === null ? h('button', { onclick: pide }, L('Pedir consejo', 'Ask for advice')) : st.advice.a ? h('div.fila.entre', h('b', actName(st.advice.a)), h('button.pri', { onclick: () => st.advice.a.k === 'restart' ? (st.item = { r: 0, mods: [] }, st.spent['@base'] = (st.spent['@base'] || 0) + 1, pide()) : use(st.advice.a) }, L('Hacerlo', 'Do it'))) : h('p', L('Con este resultado no hay consejo: está fuera de la ruta calculada.', 'No advice for this result: it is outside the computed route.'))) : null,
      st.pend ? h('div.panel.cfhueso', { style: 'margin-top:16px' }, h('h3', { style: 'margin:0 0 4px' }, L('Elige un modificador profanado', 'Choose a desecrated modifier')), h('p.tenue.mini', { style: 'margin:0 0 8px' }, st.pend.opts.length ? L('El hueso ofrece tres al azar; te quedas con uno.', 'The bone offers three at random; you keep one.') : L('No queda ningún modificador profanado posible en este objeto.', 'No desecrated modifier is possible on this item.')), st.pend.opts.map(m => h('button', { class: 'cfopc', onclick: () => eligeHueso(m) }, h('span', txt(m.x)), h('small.tenue', L('nivel ', 'level ') + m.l + (m.side === 'p' ? L(' · prefijo', ' · prefix') : L(' · sufijo', ' · suffix'))))), !st.pend.opts.length ? h('button', { onclick: () => eligeHueso(null) }, L('Seguir', 'Continue')) : null, st.pend.echo ? h('button', { onclick: otras3, title: L('Con el augurio de Ecos abisales puedes ver tres nuevas una vez', 'With the Abyssal Echoes omen you may see three new ones once') }, L('Ver otras tres (una vez)', 'See three others (once)')) : null) : null,
      st.pend ? null : gr.map(([t, f]) => { const l = A.filter(f); return l.length ? h('div', { style: 'margin-top:16px' }, h('h3', { style: 'margin-bottom:6px' }, t), h('div.mats', l.map(a => { const m = Object.keys(C.actionCost(ctx, a)); return h('button', { title: infoAccion(a, m), onclick: () => use(a) }, icon(m[0]), h('span', a.k === 'ess' || a.k === 'pess' ? N(a.e.name) : a.k === 'bone' ? N(m[0]) + (a.side ? ' · ' + (a.side === 'p' ? L('prefijo', 'prefix') : L('sufijo', 'suffix')) : '') + (a.lord ? ' · ' + C.LORDS[a.lord] : '') : N(m[0]) + (a.side ? ' · ' + (a.side === 'p' ? L('prefijo', 'prefix') : L('sufijo', 'suffix')) : a.light ? ' · ' + L('profanado', 'desecrated') : '') + (a.two ? ' · ' + L('dos', 'two') : '') + (a.low ? ' · ' + L('el más bajo', 'lowest') : ''))); }))) : null; })),
      h('div.panel', h('h2', L('Lo gastado', 'Spent')), sp.length ? h('table', sp.map(([m, n]) => h('tr', h('td', matRow(m)), h('td.n', nf(n)), h('td.n', price(m) != null ? fmt(price(m) * n) : ''))), S.prices ? h('tr', h('td', h('b', L('Total', 'Total'))), h('td'), h('td.n', h('b', fmt(cost)))) : null) : h('p.tenue', L('Nada todavía. Aquí practicas sin gastar nada en el juego.', 'Nothing yet. Practise here without spending anything in game.')), st.log.length ? [h('h3', { style: 'margin:16px 0 6px' }, L('Historial', 'History')), st.log.slice(0, 12).map(x => h('div', { style: 'padding:6px 0;border-bottom:1px solid var(--linea)' }, h('div.mini.tenue', actName(x.a)), x.ch.removed.map(m => h('div.mini.baja', L('Quita: ', 'Removes: ') + txt(m.x))), x.ch.added.map(m => h('div.mini.sube', L('Añade: ', 'Adds: ') + txt(m.x))), x.ch.fractured ? h('div.mini.ojo', L('Fijado: ', 'Locked: ') + txt(x.ch.fractured.x)) : null))] : null));
  }
  /* ================= pasos ================= */
  const tgtDe = (k, ids, extra) => { const f = F.find(f => f.fam === k); if (!f) return null; return { fam: k, side: f.side, g: f.g, des: !!f.des, opts: [{ fam: k, ids: ids || f.tiers.slice(0, Math.min(3, f.tiers.length)).map(x => x.id) }], ...extra }; };
  let tmr = 0; const pide = () => { clearTimeout(tmr); st.res = null; tmr = setTimeout(solve, 350); };
  const cambio = () => { pide(); draw(); };
  const ir = n => { if (n > 1 && !st.base) return; if (n >= 3 && !vivos().length) return toast(L('Marca al menos un modificador que quieras.', 'Tick at least one modifier you want.'), true); st.paso = n; st.max = Math.max(st.max, n); if (n >= 3 && (!st.res || st.res.light) && !st.solving) solve(); draw(); root.scrollTop = 0; };
  const PASOS = [['Tu objeto', 'Your item'], ['Qué quieres', 'What you want'], ['Cómo hacerlo', 'How to do it'], ['Probarlo', 'Try it']];
  const pasos = () => h('ol.cfst', PASOS.map(([es, en], i) => { const n = i + 1, hecho = n < st.paso, on = n === st.paso, puede = n <= st.max && (n === 1 || st.base); return [i ? h('i', { class: n <= st.paso ? 'ok' : '' }) : null, h('li', { class: on ? 'on' : hecho ? 'ok' : '' }, h('button', { disabled: !puede || on, 'aria-current': on ? 'step' : null, onclick: () => ir(n) }, h('span.n', hecho ? '✓' : String(n)), h('span.t', L(es, en))))]; }));
  const pie = (txt2, sig, fn) => h('div.cfpie', h('button', { onclick: () => ir(st.paso - 1) }, L('Atrás', 'Back')), h('span.tenue.mini', txt2 || ''), sig ? h('button.pri', { onclick: fn || (() => ir(st.paso + 1)) }, sig) : h('span'));
  const leeObjeto = async (raw, slot, er) => {
    if (!raw.trim()) return; er.textContent = '';
    try { setBase(null); leyendo = true; draw(); await leer(raw, { slot }); leyendo = false; recalc(); trasLeer(); }
    catch (e) { leyendo = false; st.base = null; draw(); const m = root.querySelector('.cfpega .mal'); if (m) m.textContent = e.message === 'basecraft' ? L('Esa base no se puede craftear con orbes.', 'That base cannot be crafted with orbs.') : errText(e); }
  };
  const trasLeer = () => { if (st.pegRaw) anotaObjeto({ raw: st.pegRaw, name: st.name, base: st.base.n, r: ['NORMAL', 'MAGIC', 'RARE'][st.own?.r ?? 2] }); st.mode = st.corrupted ? 'igual' : 'mejorar'; st.caido = !st.corrupted; st.paso = 2; st.max = 2; draw(); if (st.caido) analiza(); pide(); };
  function pickBase() {
    const er = h('p.mal', { role: 'alert' }), t = h('textarea', { placeholder: L('Item Class: Gloves\nRarity: Rare\nDusk Grasp\nWar Wraps\n--------\nItem Level: 82\n…', 'Item Class: Gloves\nRarity: Rare\nDusk Grasp\nWar Wraps\n--------\nItem Level: 82\n…'), 'aria-label': L('Texto del objeto', 'Item text'), onpaste: () => setTimeout(() => leeObjeto(t.value, null, er), 30) });
    requestAnimationFrame(() => { if (!matchMedia('(max-width: 760px)').matches) t.focus(); });
    const mias = S.b ? S.b.slots.filter(s => s.item && !['UNIQUE', 'RELIC'].includes(S.b.items[s.item].rarity) && D.crafteo.bases.some(x => x.n === S.b.items[s.item].base)) : [];
    const nueva = st.nuevaBase !== false;
    return h('div', pasos(), h('div.cab', h('div', h('h1', L('Crafteo', 'Crafting')), h('p', L('Dime qué objeto tienes o cuál quieres y te digo qué orbes usar, con qué probabilidad y a qué coste.', 'Tell me what item you have or want and I tell you which orbs to use, the odds and the cost.')))),
      st.base ? h('div.cfsigue', h('span', L('Estabas con ', 'You were working on '), h('b', st.name || N(st.base.n))), h('button.pri', { onclick: () => ir(2) }, L('Seguir con él', 'Carry on with it'))) : null,
      h('div.cfdos', h('div.panel.cfpega', h('h2', L('Pega tu objeto', 'Paste your item')), h('p.tenue', L('En el juego, pon el ratón encima, pulsa Ctrl+C y pégalo aquí con Ctrl+V. Vale uno que te ha caído o el de una guía o un amigo.', 'In game, hover the item, press Ctrl+C and paste it here with Ctrl+V. One that dropped for you, or one from a guide or a friend.')), t,
          h('div.fila', { style: 'margin-top:12px' }, h('button.pri', { onclick: () => leeObjeto(t.value, null, er) }, L('Leer el objeto', 'Read the item')), h('span.mini.tenue', L('Se lee solo al pegarlo', 'It is read as soon as you paste it'))), er),
        h('div.cfcol', mias.length ? h('div.panel', h('h2', L('O una pieza de tu build', 'Or a piece from your build')), h('div.tira', { style: 'margin-top:10px' }, mias.map(s => { const i = S.b.items[s.item]; return h('button.hq.chico', { class: 'b' + i.rarity, title: i.name, onclick: async () => leeObjeto((await eng('itemRaw', { id: i.id })).raw, s.slot, er) }, itemIcon(i, s.slot)); }))) : null,
          h('div.panel', h('h2', L('O empieza con una base', 'Or start from a base')), h('p.tenue.mini', { style: 'margin-bottom:8px' }, L('Para fabricar uno nuevo, o si no puedes copiar el tuyo y prefieres decirme qué lleva.', 'To make a new one, or if you cannot copy yours and prefer to tell me what it has.')),
            h('div.seg', [[true, L('Quiero uno nuevo', 'I want a new one')], [false, L('Ya lo tengo', 'I already have it')]].map(([k, tx]) => h('button', { class: nueva === k ? 'on' : '', 'aria-pressed': nueva === k, onclick: () => { st.nuevaBase = k; draw(); } }, tx)))))),
      h('div.panel', { style: 'margin-top:18px' }, h('h2', nueva ? L('¿Sobre qué base?', 'On which base?') : L('¿Qué base es?', 'Which base is it?')), elige(b => nueva ? (setBase(b), st.ilvl = 82, recalc(), st.mode = 'igual', st.name = N(b.n), st.paso = 2, st.max = 2, draw()) : caidoDe(b))));
  }
  const caidoDe = b => { setBase(b); st.ilvl = 82; st.caido = true; st.manual = true; st.gen = st.autoGen = false; st.mode = 'mejorar'; st.own = { r: 1, mods: [] }; st.name = N(b.n); st.unk = []; recalc(); st.paso = 2; st.max = 2; analiza(); };
  /** Lista de modificadores para elegir uno (de un lado). */
  function eligeFam(side, titulo, cb, excl) {
    let q = ''; const box = h('div'), dl = dialog(titulo, box), l = h('div.lista');
    const P = () => fill(l, F.filter(f => f.side === side && !excl.has(f.g) && (!q || (f.tiers[0].x.join(' ') + ' ' + txt(f.tiers[0].x)).toLowerCase().includes(q))).sort((a, b) => (a.des - b.des) || txt(a.tiers[0].x).replace(/^[^A-Za-zÁ-ú]+/, '').localeCompare(txt(b.tiers[0].x).replace(/^[^A-Za-zÁ-ú]+/, ''))).map(f => h('button', { style: 'grid-template-columns:1fr auto', onclick: () => { dl.close(); cb(f); } }, h('span', nombre(f)), h('small.tenue', f.des ? L('profanado', 'desecrated') : f.essOnly ? L('solo esencia', 'essence only') : L(`${f.tiers.length} niveles`, `${f.tiers.length} tiers`)))));
    P(); fill(box, h('input', { type: 'search', placeholder: L('Buscar: vida, resistencia, crítico…', 'Search: life, resistance, critical…'), style: 'width:100%;margin-bottom:10px', oninput: e => { q = e.target.value.toLowerCase(); P(); } }), l);
  }
  const usados = (side, menos) => new Set(st.targets.filter(t => t !== menos && t.side === side && (!t.off || t.own)).flatMap(t => t.opts.map(o => F.find(f => f.fam === o.fam)?.g)));
  const rango = o => { const f = F.find(f => f.fam === o.fam); if (!f) return ''; const n = f.tiers.map((x, i) => o.ids.includes(x.id) ? i + 1 : 0).filter(Boolean); if (!n.length) return ''; const seguido = n[n.length - 1] - n[0] + 1 === n.length; return seguido ? (n.length === 1 ? 'T' + n[0] : `T${n[0]}–T${n[n.length - 1]}`) : n.map(x => 'T' + x).join(', '); };
  function filaObj(t) {
    const multi = t.opts.length > 1;
    const sub = (o, j) => {
      const f = F.find(f => f.fam === o.fam); if (!f) return null; const cur = j === 0 && t.own;
      const mejor = f.tiers.find(x => o.ids.includes(x.id)) || f.tiers[0];
      const texto = cur ? (cur.src ? cur.src.map(M).join(' / ') : txt(cur.x)) : txt(mejor.x);
      const fijo = !j && t.frac;
      const desc = j ? (f.side === 'p' ? L('prefijo', 'prefix') : L('sufijo', 'suffix')) : fijo ? L('Fijado (fracturado): no se puede quitar ni cambiar', 'Locked (fractured): cannot be removed or changed') : t.off ? L('Se puede perder', 'Can be lost') : t.w ? (aporta(t.w) || L('Casi no aporta a tu build', 'Barely helps your build')) : cur ? L('Ya lo tiene', 'It already has it') : L('Lo quieres conseguir', 'You want to get it');
      const tira = h('div.cftiers', { role: 'group', 'aria-label': L('Niveles que te valen (1 es el mejor)', 'Tiers you accept (1 is the best)') }, f.tiers.map((x, i) => { const si = o.ids.includes(x.id); return h('button', { class: (si ? 'si' : '') + (cur && cur.id === x.id ? ' es' : ''), 'aria-pressed': si, disabled: t.off, title: txt(x.x) + (x.ess ? L(' · solo con esencia', ' · essence only') : '') + (cur && cur.id === x.id ? L(' · el que tiene ahora', ' · the one it has now') : ''), onclick: () => { if (si && o.ids.length === 1) return; o.ids = si ? o.ids.filter(z => z !== x.id) : [...o.ids, x.id]; cambio(); } }, String(i + 1)); }));
      return h('div.cfm', { class: (t.off ? 'off' : '') + (j ? ' alt' : '') },
        j ? h('span') : fijo ? h('span.cflock', { title: L('Fijado', 'Locked'), 'aria-label': L('Fijado', 'Locked') }, ic('candado', 18)) : h('input', { type: 'checkbox', checked: !t.off, 'aria-label': L('Lo quiero: ', 'I want it: ') + texto, onchange: e => { t.off = !e.target.checked; if (t.own) { t.own.k = !t.off; t.own.mano = true; } cambio(); } }),
        h('div.cftx', h('div', texto), h('small', { class: !j && t.w && aporta(t.w) && !t.off ? 'bien' : '' }, desc)),
        fijo ? h('span.cffijo', L('fijado', 'locked')) : t.off ? h('span.tenue.mini', L('no importa', 'does not matter')) : tira, t.off ? h('span') : h('span.cfr', rango(o)),
        h('div.cfacc', !j && !t.off && !t.des && !fijo ? h('button.li.mini', { title: L('Aceptar también otro modificador en su lugar', 'Also accept another modifier instead'), onclick: () => eligeFam(t.side, L('¿Qué otro te valdría?', 'What else would do?'), f2 => { t.opts.push({ fam: f2.fam, ids: f2.tiers.slice(0, Math.min(3, f2.tiers.length)).map(x => x.id) }); cambio(); }, usados(t.side)) }, L('o…', 'or…')) : null,
          h('button.x', { 'aria-label': L('Quitar', 'Remove'), title: j ? L('Quitar esta alternativa', 'Remove this alternative') : t.own ? L('No lo tiene: quitarlo', 'It does not have it: remove it') : L('Quitar', 'Remove'), onclick: () => { if (j) t.opts.splice(j, 1); else if (multi) { t.opts.shift(); t.own = null; t.fam = t.opts[0].fam; } else { st.targets.splice(st.targets.indexOf(t), 1); if (t.own) st.own.mods.splice(st.own.mods.indexOf(t.own), 1); } cambio(); } }, '×')));
    };
    return multi ? h('div.cfo', h('span.cfol', L('uno de estos', 'any of these')), t.opts.map(sub)) : sub(t.opts[0], 0);
  }
  // Estadísticas del objeto con los modificadores que has elegido
  function statsObjeto() {
    if (st.cal === undefined) st.cal = 20;
    const r = calcula(st.base, vivos().map(t => ({ ids: idsT(t) })), D.crafteo.mods, st.cal); if (!r) return null;
    const dec = (x, d) => (+x).toFixed(d).replace('.', cfg.lang === 'es' ? ',' : '.'), ent = x => Math.round(x).toLocaleString(cfg.lang === 'es' ? 'es-ES' : 'en-US');
    const fila = (et, f, d) => {
      const a = f(r.mid), b = f(r.base); if (a === undefined) return null;
      const lo = f(r.lo), hi = f(r.hi), fm = x => d === 0 ? ent(x) : dec(x, d), cambia = Math.abs(a - b) > 0.004, rango = Math.abs(hi - lo) > 0.004;
      return h('div.cfdato', h('span.tenue', et), h('b', { class: cambia ? 'cfmod' : '', title: cambia ? (rango ? L(`Entre ${fm(lo)} y ${fm(hi)} según el nivel que salga. Sin modificadores: ${fm(b)}`, `Between ${fm(lo)} and ${fm(hi)} depending on the tier. Without modifiers: ${fm(b)}`) : L(`Sin modificadores: ${fm(b)}`, `Without modifiers: ${fm(b)}`)) : '' }, fm(a) + (d === 2 && f === FCRIT ? ' %' : '')));
    };
    const FCRIT = o => o.crit;
    const rows = [];
    if (r.bs.w) {
      rows.push(fila(L('Probabilidad de crítico', 'Critical hit chance'), FCRIT, 2), fila(L('Ataques por segundo', 'Attacks per second'), o => o.aps, 2));
      const fis = (o, i) => i ? o.fmax : o.fmin; const a = [fis(r.mid, 0), fis(r.mid, 1)], b = [fis(r.base, 0), fis(r.base, 1)], lo = [r.lo.fmin, r.lo.fmax], hi = [r.hi.fmin, r.hi.fmax];
      const cam = Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) > 0.01;
      rows.push(h('div.cfdato', h('span.tenue', L('Daño físico', 'Physical damage')), h('b', { class: cam ? 'cfmod' : '', title: cam ? L(`Entre ${ent(lo[0])}–${ent(lo[1])} y ${ent(hi[0])}–${ent(hi[1])} según el nivel. Sin modificadores: ${ent(b[0])}–${ent(b[1])}`, `Between ${ent(lo[0])}–${ent(lo[1])} and ${ent(hi[0])}–${ent(hi[1])} depending on tier. Without modifiers: ${ent(b[0])}–${ent(b[1])}`) : '' }, `${ent(a[0])}–${ent(a[1])}`)));
      const EL = { Fire: ['Fuego', 'Fire'], Cold: ['Frío', 'Cold'], Lightning: ['Rayo', 'Lightning'], Chaos: ['Caos', 'Chaos'] };
      for (const e of Object.keys(r.mid.ele)) { const m = r.mid.ele[e], l = r.lo.ele[e] || [0, 0], hh = r.hi.ele[e] || [0, 0]; rows.push(h('div.cfdato', h('span.tenue', L(`Daño de ${EL[e][0].toLowerCase()}`, `${EL[e][1]} damage`)), h('b.cfmod', { title: L(`Entre ${ent(l[0])}–${ent(l[1])} y ${ent(hh[0])}–${ent(hh[1])}`, `Between ${ent(l[0])}–${ent(l[1])} and ${ent(hh[0])}–${ent(hh[1])}`) }, `${ent(m[0])}–${ent(m[1])}`))); }
      rows.push(fila(L('Daño por segundo', 'Damage per second'), o => o.dps, 0));
    }
    if (r.bs.a) {
      rows.push(fila(L('Armadura', 'Armour'), o => o.ar, 0), fila(L('Evasión', 'Evasion'), o => o.ev, 0), fila(L('Escudo de energía', 'Energy shield'), o => o.es, 0));
      if (r.bs.a.bl) rows.push(h('div.cfdato', h('span.tenue', L('Bloqueo', 'Block chance')), h('b', r.bs.a.bl + ' %')));
    }
    const rq = r.bs.req || {}, red = 1 - Math.min(r.mid.redReq, 100) / 100, atr = [['str', L('Fue', 'Str')], ['dex', L('Des', 'Dex')], ['int', L('Int', 'Int')]].filter(([k]) => rq[k]).map(([k, n]) => `${Math.floor(rq[k] * red)} ${n}`);
    const reqs = [rq.level ? `${L('nivel', 'level')} ${rq.level}` : null, ...atr].filter(Boolean);
    return h('div.cfstats', h('div.cfstitulo', h('b', L('Estadísticas', 'Stats')), h('label.fila.mini', L('Calidad', 'Quality'), h('input', { type: 'number', min: 0, max: 30, value: st.cal, style: 'width:56px', onchange: e => { st.cal = Math.max(0, Math.min(30, +e.target.value || 0)); draw(); } }), '%')),
      rows.filter(Boolean), reqs.length ? h('div.cfdato', h('span.tenue', L('Requiere', 'Requires')), h('b', reqs.join(', '))) : null,
      r.hayMods ? h('p.tenue.mini', { style: 'margin:6px 0 0' }, L('En azul, lo que cambian los modificadores que has marcado, con el valor medio de cada nivel. Pasa el ratón para ver el mínimo y el máximo.', 'In blue, what your ticked modifiers change, using each tier\'s average. Hover to see the minimum and maximum.')) : null);
  }
  function carta() {
    const O = st.own, R = O ? ['NORMAL', 'MAGIC', 'RARE'][O.r] : 'RARE', lim = sd => sd === 'p' ? ctx.limP : ctx.limS;
    const lado = sd => { const T = st.targets.filter(t => t.side === sd), quiero = T.filter(t => !t.off).length, libres = lim(sd) - quiero;
      return [h('div.cfsec', h('span', sd === 'p' ? L('Prefijos', 'Prefixes') : L('Sufijos', 'Suffixes')), h('span', L(`${quiero} de ${lim(sd)}`, `${quiero} of ${lim(sd)}`))), T.map(filaObj),
        libres > 0 ? h('button.cfm.hueco', { onclick: () => eligeFam(sd, sd === 'p' ? L('¿Qué prefijo quieres?', 'Which prefix do you want?') : L('¿Qué sufijo quieres?', 'Which suffix do you want?'), f => { if (f.des && st.targets.some(t => t.des && !t.off)) return toast(L('Un objeto solo puede tener un modificador profanado.', 'An item can only have one desecrated modifier.'), true); st.targets.push(tgtDe(f.fam)); cambio(); }, usados(sd)) }, h('span.mas', '+'), h('div.cftx', h('div', L('Pedir un modificador', 'Ask for a modifier')), h('small', libres === 1 ? L('Queda 1 hueco', '1 slot left') : L(`Quedan ${libres} huecos`, `${libres} slots left`)))) : null]; };
    return h('div.cfcarta', { class: 'b' + R },
      h('div.cftop', h('div.cfico', baseIc(st.base)), h('div', h('div.cfnom', { class: R }, st.name || N(st.base.n)), h('div.tenue.mini', `${N(st.base.n)} · ${typeName(st.base.t, st.base.st)} · ${L('nivel', 'level')} ${st.ilvl}`))),
      statsObjeto(),
      st.manual ? h('div', h('div.seg', { style: 'margin:10px 0 4px' }, [L('Blanco', 'White'), L('Azul', 'Blue'), L('Amarillo', 'Yellow')].map((tx, i) => h('button', { class: O.r === i ? 'on' : '', 'aria-pressed': O.r === i, onclick: () => { O.r = i; analiza(); pide(); } }, tx))), h('div.fila.mini', { style: 'margin:6px 0' }, h('span.tenue', L('¿Qué lleva ya?', 'What does it have?')), h('button.li.mini', { onclick: () => anade('p') }, L('Añadir prefijo', 'Add prefix')), h('button.li.mini', { onclick: () => anade('s') }, L('Añadir sufijo', 'Add suffix')))) : null,
      lado('p'), lado('s'),
      st.unk?.length ? h('p.ojo.mini', { style: 'margin-top:8px' }, L('No reconozco: ', 'Not recognised: ') + st.unk.join('; ')) : null,
      st.corrupted ? h('p.ojo.mini', { style: 'margin-top:8px' }, L('Está corrupto: ya no se puede craftear, pero sí fabricar otro igual.', 'It is corrupted: it cannot be crafted any more, but you can make another like it.')) : null,
      O && (O.mods.length || O.r === 0) ? h('div.fila', { style: 'margin-top:12px;flex-wrap:wrap' }, h('button', { onclick: () => guardaObjeto(st.pegRaw && st.pegN === firmaO(O) ? st.pegRaw : rawFin(O.r, O.mods), st.name) }, L('Guardar este objeto', 'Save this item')), S.b ? h('button', { onclick: () => probar(null, st.pegRaw && st.pegN === firmaO(O) ? st.pegRaw : rawFin(O.r, O.mods)) }, L('Probar en mi build', 'Try on my build')) : null) : null);
  }
  function caja() {
    const r = st.res, P = !!S.prices, RE = S.prices?.exalted || 1;
    if (!vivos().length) return h('div.panel.cfprob', h('h2', L('Marca lo que quieres', 'Tick what you want')), h('p.tenue', L('Elige al menos un modificador y aquí verás la probabilidad y el coste.', 'Pick at least one modifier and you will see the odds and cost here.')));
    if (!r) return h('div.panel.cfprob', h('div.tenue.mini', L('Con lo que has marcado', 'With what you ticked')), espera(L('Calculando…', 'Working it out…'), true));
    if (r.done) return h('div.panel.cfprob', h('h2', L('Ya lo tiene todo', 'It already has everything')), h('p.tenue', L('Tu objeto ya cumple lo marcado. Pide un modificador más, quita niveles que no te valgan o elige «Fabricar uno nuevo».', 'Your item already meets what you ticked. Ask for one more modifier, drop tiers you do not accept, or choose “Make a new one”.')));
    if (r.impossible) return h('div.panel.cfprob', h('h2', L('Así no se puede', 'Not possible like this')), h('p.tenue', L('No hay forma de llegar a eso. Acepta más niveles, quita algún modificador o sube el nivel del objeto.', 'There is no way to get there. Accept more tiers, drop a modifier or raise the item level.')));
    const p = r.likely.p, frase = p >= .5 ? pct(p, 0) : p > 0 ? L(`1 de cada ${nf(1 / p, 1 / p < 10 ? 1 : 0)}`, `1 in ${nf(1 / p, 1 / p < 10 ? 1 : 0)}`) : L('casi nunca', 'almost never');
    return h('div.panel.cfprob', h('div.tenue.mini', L('Con lo que has marcado', 'With what you ticked')), h('div.cfbig', frase), h('p.tenue', L(`de las veces lo consigues en un solo objeto con ${r.likely.uses} usos o menos.`, `of the time you get it on a single item within ${r.likely.uses} uses.`)), h('div.cfbarra', h('i', { style: `width:${Math.max(2, Math.min(100, p * 100)).toFixed(1)}%` })),
      h('div.fila.entre', h('span.tenue', L('Gasto medio por la ruta más barata', 'Average spend on the cheapest route')), h('b.cfdor', P ? fmt(r.cheap.cost / RE) : L(`${nf(r.cheap.cost)} materiales`, `${nf(r.cheap.cost)} materials`))),
      h('p.mini.tenue', { style: 'margin-top:10px' }, L('Para que sea más fácil: acepta más niveles en la tira de números, o pulsa «o…» para que te valga otro modificador.', 'To make it easier: accept more tiers on the number strip, or press “or…” so another modifier also counts.')));
  }
  function paso2() {
    const modo = st.own && !st.corrupted ? h('div.seg.cfmodo', [['mejorar', L('Mejorar el mío', 'Improve mine')], ['igual', L('Fabricar uno nuevo', 'Make a new one')]].map(([k, tx]) => h('button', { class: st.mode === k ? 'on' : '', 'aria-pressed': st.mode === k, onclick: () => { st.mode = k; pide(); draw(); } }, tx))) : null;
    const lib = sd => (sd === 'p' ? ctx.limP : ctx.limS) - st.targets.filter(t => t.side === sd && !t.off).length;
    const sug = (st.planes || []).filter(x => !x.combo && x.c.length === 1 && lib(x.c[0].f.side) > 0 && !usados(x.c[0].f.side).has(x.c[0].f.g)).slice(0, 4);
    return h('div', pasos(), h('div.cab', h('div', h('h1', L('¿Qué quieres conseguir?', 'What do you want to get?')), h('p', L('Marca lo que quieres tener. En cada uno, elige en la tira qué niveles te valen (el 1 es el mejor): cuantos más aceptes, más fácil.', 'Tick what you want. On each one, pick on the strip which tiers you accept (1 is the best): the more you accept, the easier.'))), modo),
      h('div.cfdos', carta(), h('div.cfcol', caja(),
        sug.length && st.mode === 'mejorar' ? h('div.panel', h('h2', L('Lo que más te aportaría', 'What would help you most')), h('p.tenue.mini', { style: 'margin-bottom:8px' }, st.hayW ? L('Medido en tu build.', 'Measured on your build.') : L('Los que más suelen valer.', 'The ones usually worth most.')), sug.map(x => h('div.cfsug', h('div', h('b', nombre(x.c[0].f)), h('small', { class: 'bien' }, x.w ? aporta(x.w) : x.c[0].f.side === 'p' ? L('prefijo', 'prefix') : L('sufijo', 'suffix'))), h('button.mini', { onclick: () => { st.targets.push(tgtDe(x.c[0].f.fam, x.c[0].f.tiers.filter(z => z.l >= x.c[0].t.l).map(z => z.id))); cambio(); } }, L('Pedirlo', 'Ask for it'))))) : null,
        S.b && st.own ? h('div.panel', h('h3', L('¿Para qué lo quieres?', 'What is it for?')), h('div.seg', { style: 'margin-top:8px' }, [[false, L('Para mi build', 'For my build')], [true, L('Para vender u otro personaje', 'To sell or another character')]].map(([k, tx]) => h('button', { class: !!st.gen === k ? 'on' : '', 'aria-pressed': !!st.gen === k, onclick: () => { st.gen = k; st.autoGen = false; for (const m of st.own.mods) if (!m.mano) { m.k = undefined; delete m.ap; } analiza(); } }, tx))), st.autoGen ? h('p.mini.ojo', { style: 'margin-top:6px' }, L('No le sirve a tu build, así que lo valoro en general.', 'It does not suit your build, so I value it in general.')) : null) : null,
        h('details.panel', { open: st.opOpen, ontoggle: e => { st.opOpen = e.target.open; } }, h('summary', L('Más opciones', 'More options')),
          h('label.op', h('b', L('Nivel del objeto', 'Item level')), h('input', { type: 'number', min: 1, max: 100, value: st.ilvl, onchange: e => { st.ilvl = Math.max(1, Math.min(100, +e.target.value || 82)); recalc(); for (const t of st.targets) { t.opts = t.opts.filter(o => F.some(f => f.fam === o.fam)); for (const o of t.opts) { const f = F.find(f => f.fam === o.fam); o.ids = o.ids.filter(id => f.tiers.some(x => x.id === id)); if (!o.ids.length) o.ids = [f.tiers[f.tiers.length - 1].id]; } } st.targets = st.targets.filter(t => t.opts.length); cambio(); } }), h('span', L('Con 82 salen todos los niveles de modificador.', 'At 82 every modifier tier can roll.'))),
          st.mode === 'igual' && S.prices ? h('label.op', h('b', L('Precio de la base (exaltados)', 'Base price (exalted)')), h('input', { type: 'number', min: 0, step: 'any', value: st.basePrice, onchange: e => { st.basePrice = Math.max(0, +e.target.value || 0); pide(); } }), h('span', L('Lo que te cuesta cada base nueva al empezar otra vez.', 'What each new base costs when you start over.'))) : null,
          h('label.op', h('b', L('Usos como máximo', 'At most this many uses')), h('input', { type: 'number', min: 2, max: 60, value: st.uses, onchange: e => { st.uses = Math.max(2, Math.min(60, +e.target.value || 10)); pide(); } }), h('span', L('Para la probabilidad de acabarlo en un solo objeto.', 'For the odds of finishing it on a single item.'))),
          h('div', { style: 'margin-top:10px' }, h('b', L('No quiero usar…', 'I do not want to use…')), BANS.map(([k, es, en]) => h('label.fila', { style: 'padding:3px 0' }, h('input', { type: 'checkbox', checked: st.ban.has(k), onchange: e => { e.target.checked ? st.ban.add(k) : st.ban.delete(k); pide(); } }), L(es, en))))))),
      pie(L('Probabilidades estimadas con los pesos de la comunidad', 'Odds estimated with community weights'), L('Ver cómo hacerlo', 'See how to do it')));
  }
  function paso3() {
    const modo = st.own && !st.corrupted ? h('div.seg.cfmodo', [['mejorar', L('Mejorar el mío', 'Improve mine')], ['igual', L('Fabricar uno nuevo', 'Make a new one')]].map(([k, tx]) => h('button', { class: st.mode === k ? 'on' : '', 'aria-pressed': st.mode === k, onclick: () => { st.mode = k; st.res = null; solve(); } }, tx))) : null;
    return h('div', pasos(), h('div.cab', h('div', h('h1', L('¿Cómo lo hago?', 'How do I do it?')), h('p', st.mode === 'mejorar' ? L('Partiendo de tu objeto. Elige la ruta más barata o la más probable y sigue los pasos.', 'Starting from your item. Choose the cheapest or the likeliest route and follow the steps.') : L('Desde una base nueva. Elige la ruta más barata o la más probable y sigue los pasos.', 'From a new base. Choose the cheapest or the likeliest route and follow the steps.'))), modo),
      st.solving || (!st.res && vivos().length) ? h('div.panel', { style: 'margin-bottom:22px' }, espera(L('Buscando la mejor forma de craftearlo…', 'Finding the best way to craft it…'))) : h('div.rutas', rutas()),
      st.caido && st.mode === 'mejorar' && !st.corrupted && st.recetas ? h('div', { style: 'margin-top:8px' }, h('h2', { style: 'margin-bottom:4px' }, L('O prueba suerte con pocos orbes', 'Or try your luck with a few orbs')), vistaRecetas(),
        st.orbes?.length ? [h('h3', { style: 'margin:22px 0 4px' }, L('Si le tiras un orbe ahora', 'If you use one orb now')), h('div.orbes', st.orbes.map(o => h('div.orbe', icon(C.MATS[o.a.orb]) || h('span'), h('b', N(C.MATS[o.a.orb])), h('small', { class: o.ok > .3 ? 'bien' : '' }, o.a.k === 'annul' ? L('Quita un modificador al azar', 'Removes a random modifier') : o.ok ? L('Sale algo bueno ', 'Something good ') + veces(o.ok) : L('Casi nunca sale algo bueno', 'Almost never something good')), h('small', { class: o.mal > .25 ? 'mal' : '' }, [matPrice(C.MATS[o.a.orb]) != null && fmt(matPrice(C.MATS[o.a.orb])), o.mal > 0 && L(`pierdes uno bueno: ${pct(o.mal, 0)}`, `lose a good one: ${pct(o.mal, 0)}`)].filter(Boolean).join(' · ')))))] : null) : null,
      pie(S.prices ? L('Precios de poe.ninja', 'Prices from poe.ninja') : '', L('Probarlo sin gastar', 'Try it for free'), () => { st.item = null; st.log = []; st.rehacer = []; st.spent = {}; ir(4); }));
  }
  function paso4() {
    return h('div', pasos(), h('div.cab', h('div', h('h1', L('Pruébalo sin gastar', 'Try it for free')), h('p', L('Usa los orbes aquí antes de hacerlo en el juego. Las tiradas siguen las probabilidades estimadas.', 'Use the orbs here before doing it in game. Rolls follow the estimated odds.')))), mesa(), pie('', null));
  }
  const draw = () => {
    const y = root.scrollTop;
    if (leyendo) return fill(root, pasos(), h('div.panel', { role: 'status' }, h('h2', L('Leyendo tu objeto…', 'Reading your item…'))));
    if (st.base && !F) recalc();
    if (!st.base || st.paso === 1) {
      const t = root.querySelector('.cfpega textarea'), v = t?.value, foco = t && document.activeElement === t; // lo pegado no se pierde si algo redibuja
      fill(root, pickBase());
      const n = root.querySelector('.cfpega textarea'); if (n && v) { n.value = v; if (foco) n.focus(); }
      return;
    }
    fill(root, st.paso === 2 ? paso2() : st.paso === 3 ? paso3() : paso4());
    root.scrollTop = y;
  };
  draw(); return { update: draw, atras: () => { if (st.paso > 1) { ir(st.paso - 1); return true; } return false; } };
}
