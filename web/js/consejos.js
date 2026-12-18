import { fill, h, L, S, D, cfg, nf, pct, N, M, eng, fail } from './base.js';
import { act, go } from './app.js';
import { ic, gema, claseUrl } from './visual.js';
import { consejos as lista, tarjeta } from './resumen.js';
// nociones básicas para quien empieza
const GUIA = [
  ['fuego', 'Las resistencias, lo primero', 'Con 75 % de resistencia recibes solo una cuarta parte del daño elemental. Bajan al avanzar por los actos, así que revísalas cada vez que termines uno.', 'Resistances come first', 'At 75 % resistance you take only a quarter of elemental damage. They drop as you finish acts, so check them each time.'],
  ['espada', 'Tu arma manda (si atacas)', 'Los ataques usan el daño del arma: cambiarla a menudo mientras subes de nivel es la mejora más grande. Los hechizos dependen más del nivel de la gema.', 'Your weapon rules (if you attack)', 'Attacks use weapon damage: upgrading it often while levelling is the biggest boost. Spells depend more on gem level.'],
  ['mas', 'Los apoyos multiplican', 'Cada gema de apoyo cambia o refuerza tu habilidad. Cinco apoyos buenos valen más que varias habilidades a medias.', 'Supports multiply', 'Each support gem changes or boosts your skill. Five good supports beat several half-built skills.'],
  ['escudo', 'Armadura, evasión o escudo', 'La armadura frena golpes físicos, sobre todo los pequeños. La evasión hace que fallen. El escudo de energía es una segunda vida que se recarga. Elige una o dos y céntrate en ellas.', 'Armour, evasion or shield', 'Armour softens physical hits, especially small ones. Evasion makes them miss. Energy shield is a second life that recharges. Pick one or two and focus.'],
  ['ojo', 'Gasta tu espíritu', 'El espíritu que no usas no sirve de nada. Resérvalo en un aura, un heraldo o un esbirro permanente.', 'Spend your spirit', 'Unused spirit does nothing. Reserve it on an aura, a herald or a permanent minion.'],
  ['diana', 'Aumentado no es lo mismo que más', 'Los «aumentado» (increased) se suman entre sí; los «más» (more) multiplican el total. Por eso un 20 % más suele valer bastante más que un 20 % aumentado.', 'Increased is not more', '“Increased” values add together; “more” values multiply the total. So 20 % more is usually worth much more than 20 % increased.'],
  ['arbol', 'Ve directo a los nodos grandes', 'En el árbol, los nodos grandes con nombre dan lo importante. Los pequeños son el camino: cuantos menos gastes en viajar, mejor.', 'Go straight for the big nodes', 'On the tree, big named nodes give what matters. Small ones are the road: the fewer you spend travelling, the better.'],
  ['bota', 'Velocidad en las botas', 'La velocidad de movimiento te hace esquivar más y llegar antes. Es lo primero que hay que buscar en unas botas.', 'Speed on your boots', 'Movement speed helps you dodge and get there sooner. It is the first thing to look for on boots.'],
];
const DONDE = [[/maximum Life/, 'casi cualquier armadura, anillos, amuleto y cinturón', 'most armour, rings, amulet and belt'], [/Energy Shield/, 'armaduras de inteligencia y joyería', 'intelligence armour and jewellery'], [/Resistance/, 'armadura, anillos, amuleto y cinturón', 'armour, rings, amulet and belt'], [/Level of all/, 'arma y amuleto', 'weapon and amulet'], [/Attack Speed/, 'arma y guantes', 'weapon and gloves'], [/Cast Speed/, 'varita o báculo, foco, anillos y amuleto', 'wand or staff, focus, rings and amulet'], [/Critical/, 'arma, amuleto y árbol', 'weapon, amulet and tree'], [/Adds/, 'arma, anillos y guantes', 'weapon, rings and gloves'], [/Armour|Evasion/, 'piezas de armadura', 'armour pieces'], [/to (Strength|Dexterity|Intelligence)/, 'casi cualquier pieza', 'almost any piece'], [/Mana/, 'anillos, amuleto y armas de hechizos', 'rings, amulet and caster weapons'], [/Damage|Magnitude|Accuracy/, 'arma, joyas y árbol', 'weapon, jewels and tree']];
// Los resultados se guardan por versión de la build: volver a Consejos sin cambios es instantáneo,
// y se adelantan en segundo plano cuando dejas la build quieta un momento. Los cálculos largos van por trozos
// para que lo que hagas mientras tanto no tenga que esperar.
const C = { rev: NaN, seek: null, nodes: null, sup: null, prom: null };
const TROZOS = 4;
let aviso = null;
async function porTrozos(cmd, p, vigente) {
  const l = [];
  for (let k = 0; k < TROZOS; k++) { const r = await eng(cmd, { ...p, part: k, parts: TROZOS }); if (!vigente()) return null; l.push(...r.list); }
  return l;
}
/** Calcula (o devuelve lo ya calculado) para la build actual. */
export function calcula() {
  if (!S.b) return Promise.resolve();
  if (C.rev === S.rev && C.prom) return C.prom;
  const my = S.rev, vigente = () => C.rev === my && S.rev === my;
  Object.assign(C, { rev: my, seek: null, nodes: null, sup: null });
  C.prom = (async () => {
    const g = S.b.skills[S.b.main - 1], llenos = g ? g.gems.filter(x => x.support).length >= 5 : false;
    const s = await eng('seek'); if (!vigente()) return; C.seek = s.list; aviso?.();
    const n = await porTrozos('suggestNodes', { goal: 'both', depth: 6 }, vigente); if (!n) return;
    C.nodes = n.sort((a, z) => z.score - a.score || (a.name < z.name ? -1 : 1)).slice(0, 12); aviso?.();
    let worst = null;
    if (llenos) { const r = await eng('charts'); if (!vigente()) return; worst = r.supports.slice().sort((a, z) => a.share - z.share)[0] || null; }
    const l = g ? await porTrozos('suggestSupports', { group: S.b.main, limit: 6, replace: worst?.i }, vigente) : [];
    if (!l) return;
    C.sup = l.filter(x => x.gain != null).sort((a, z) => z.gain - a.gain || (a.name < z.name ? -1 : 1)).slice(0, 6).map(x => ({ ...x, lleno: worst?.name, idx: worst?.i })); aviso?.();
  })();
  C.prom.catch(() => { if (C.rev === my) C.rev = NaN; });
  return C.prom;
}
export function consejos(root) {
  const fila = (icono, t, sub, g, btn) => h('div.mejora', icono, h('div', h('b', t), h('small', sub)), g, btn);
  const G = x => h('span.gana', x.dps > .002 ? h('b.sube', '+' + pct(x.dps), h('small', L(' daño', ' damage'))) : null, x.ehp > .002 ? h('b', { style: 'color:var(--info)' }, '+' + pct(x.ehp), h('small', L(' aguante', ' toughness'))) : null);
  const draw = () => {
    const { seek, nodes, sup } = C, b = S.b, c = lista(b), off = seek?.filter(x => x.dps > .002).sort((a, z) => z.dps - a.dps), def = seek?.filter(x => x.ehp > .002).sort((a, z) => z.ehp - a.ehp), w = x => DONDE.find(([re]) => re.test(x.mod)), n = cfg.mode === 'simple' ? 5 : 12;
    const col = (t, s, l, k) => h('section.panel', h('h2', t), h('p.tenue.mini', s), !l ? h('p.tenue', L('Midiendo…', 'Measuring…')) : l.length ? l.slice(0, n).map(x => fila(h('span.ti', ic(k === 'dps' ? 'espada' : 'escudo', 22)), M(x.mod), w(x) ? L('Búscalo en ' + w(x)[1], 'Look on ' + w(x)[2]) : '', h('b.sube', '+' + pct(x[k])))) : h('p', L('Nada de lo habitual mejora esto ahora mismo.', 'None of the usual stats improve this right now.')));
    const cambios = [...(sup || []).slice(0, 3).map(x => ({ v: x.gain, el: fila(gema(x, 38), N(x.name), L('Gema de apoyo', 'Support gem') + (x.lleno ? L(', sustituye a ', ', replaces ') + N(x.lleno) : ''), G({ dps: x.gain, ehp: 0 }), h('button', { onclick: () => act('skill', x.lleno ? { action: 'replaceGem', group: b.main, gemIndex: x.idx, gem: x.id } : { action: 'addGem', group: b.main, gem: x.id }) }, L('Poner', 'Add'))) })), ...(nodes || []).slice(0, 5).map(x => ({ v: x.dps + x.ehp, el: fila(h('span.ti', ic('arbol', 22)), x.name, L(`Nodo del árbol, ${x.cost} ${x.cost === 1 ? 'punto' : 'puntos'}`, `Tree node, ${x.cost} ${x.cost === 1 ? 'point' : 'points'}`), G(x), h('button', { onclick: () => act('node', { id: x.id }) }, L('Coger', 'Take'))) }))].sort((a, z) => z.v - a.v);
    fill(root, h('div.cab', h('div', h('h1', L('Consejos', 'Tips')), h('p', L('Todo lo que ves aquí se ha medido en tu build, no son consejos generales.', 'Everything here is measured on your build, not general advice.')))),
      h('div.conarriba', { class: c.length ? '' : 'solo' }, c.length ? h('div', h('h2', { style: 'margin-bottom:10px' }, L('Arregla esto primero', 'Fix this first')), h('div.tarjs', { style: 'margin-bottom:28px' }, c.map(tarjeta))) : null,
      h('section.panel', { style: 'margin-bottom:22px' }, h('h2', L('Cambios que puedes hacer ya', 'Changes you can make now')), h('p.tenue.mini', L('Pulsa el botón para aplicarlo. Siempre puedes deshacer.', 'Press the button to apply. You can always undo.')), cambios.map(x => x.el), !nodes || !sup ? h('p.tenue', !nodes ? L('Probando nodos del árbol…', 'Trying tree nodes…') : L('Probando gemas de apoyo…', 'Trying support gems…')) : cambios.length ? null : h('p', L('No encuentro mejoras rápidas cerca.', 'No quick improvements nearby.'))),
      ),
      h('div.dos', col(L('Qué buscar para pegar más', 'What to look for to hit harder'), L('Lo que ganarías con cada modificador en una pieza.', 'What you would gain from each modifier on a piece.'), off, 'dps'), col(L('Qué buscar para aguantar más', 'What to look for to survive more'), L('Lo que ganarías con cada modificador en una pieza.', 'What you would gain from each modifier on a piece.'), def, 'ehp')),
      h('h2', { style: 'margin:30px 0 12px' }, L('Para quien empieza', 'For beginners')), h('div.guia', GUIA.map(g => h('article', h('span.ti', ic(g[0], 28)), h('h3', L(g[1], g[3])), h('p', L(g[2], g[4]))))));
  };
  const load = () => calcula().catch(fail);
  aviso = () => { if (S.view === 'consejos' && root.isConnected) draw(); };
  draw(); load(); return { update: () => { draw(); load(); } };
}
/** Un consejo distinto en cada apertura, para la pantalla de inicio. */
export const consejoDelDia = () => { const g = GUIA[Math.floor(Math.random() * GUIA.length)]; return { i: g[0], t: L(g[1], g[3]), d: L(g[2], g[4]) }; };
