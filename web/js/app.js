import { tema, TEMAS, fill, $, h, L, S, D, cfg, api, eng, WEB, toast, fail, nf, big, pct, dialog, N, className, errText, icon, deltas, gemDot } from './base.js';
import { resumen } from './resumen.js';
import { arbol } from './arbol.js';
import { equipo } from './equipo.js';
import { habilidades } from './habilidades.js';
import { situacion } from './situacion.js';
import { comparar } from './comparar.js';
import { precio, renovar, selLiga } from './precio.js';
import { crafteo } from './crafteo.js';
import { graficos } from './graficos.js';
import { consejos, consejoDelDia, calcula as calculaConsejos } from './consejos.js';
import { ic, gema, claseUrl } from './visual.js';

const VIEWS = {
  resumen: ['Resumen', 'Overview', resumen], equipo: ['Equipo', 'Gear', equipo], habilidades: ['Habilidades', 'Skills', habilidades], arbol: ['Árbol de pasivas', 'Passive tree', arbol],
  situacion: ['Situación de combate', 'Combat situation', situacion], graficos: ['Gráficos', 'Charts', graficos], consejos: ['Consejos', 'Tips', consejos], comparar: ['Guías y comparar', 'Guides', comparar], precio: ['Precio', 'Price', precio], crafteo: ['Crafteo', 'Crafting', crafteo],
};
let view, holder, pulse, bar, navEl;

/** Aplica un cambio a la build, actualiza todo y muestra qué ha cambiado. */
export async function act(cmd, p) {
  S.busy++; holder?.classList.add('trab');
  try { const b = await eng(cmd, p); S.prev = S.b?.m; S.b = b; S.rev = (S.rev || 0) + 1; S.dirty = true; refresh(); return b; }
  catch (e) { fail(e); return null; }
  finally { S.busy--; holder?.classList.remove('trab'); }
}
// Secciones visitadas, para que el botón «atrás» del móvil o del navegador vuelva a la anterior
const pila = [];
export function go(v, arg, atras) { if (!atras && S.view && S.view !== v) { pila.push(S.view); if (pila.length > 30) pila.shift(); } view?.fin?.(); document.querySelectorAll('.globo').forEach(e => e.remove()); S.view = v; S.arg = arg; view = null; refresh(); }
export function saveCfg() { api('settings', { ...cfg }).catch(() => {}); }
export function refresh() {
  if (!S.b && S.view !== 'crafteo') return inicio();
  if (!$('.marco')) shell();
  drawBar(); drawPulse();
  const actual = VIEWS[S.view] || VIEWS.resumen;
  navEl.classList.remove('abierto');
  fill(navEl, h('button.navtoggle.solomovil', { 'aria-expanded': 'false', onclick: e => { e.stopPropagation(); const a = navEl.classList.toggle('abierto'); e.currentTarget.setAttribute('aria-expanded', String(a)); } }, ic(S.view in VIEWS ? S.view : 'resumen', 21), h('span', L(actual[0], actual[1])), h('span.flecha', '▾')),
    h('div.navlista', ...Object.entries(VIEWS).map(([k, v]) => h('button', { class: S.view === k ? 'act' : '', disabled: !S.b && k !== 'crafteo', onclick: () => go(k) }, ic(k, 21), L(v[0], v[1])))), h('div.fin', L('Producto no afiliado a Grinding Gear Games ni respaldado por ella.', "This product isn't affiliated with or endorsed by Grinding Gear Games in any way.")));
  if (!view || view.key !== S.view || !view.update) {
    const key = S.view; holder.className = 'vista'; holder.dataset.v = key; fill(holder);
    view = { key, ...(VIEWS[key][2](holder, S.arg) || {}) }; S.arg = null;
  } else view.update();
}
addEventListener('click', e => { if (navEl?.classList.contains('abierto') && !navEl.contains(e.target)) { navEl.classList.remove('abierto'); navEl.querySelector('.navtoggle')?.setAttribute('aria-expanded', 'false'); } });
function shell() {
  bar = h('header.barra'); navEl = h('nav', { 'aria-label': L('Secciones', 'Sections') }); holder = h('section.vista'); pulse = h('footer.pulso');
  fill($('#app'), h('div.marco', bar, navEl, h('main', holder, pulse)));
}
function drawBar() {
  const b = S.b;
  const mode = h('div.seg', ['simple', 'adv'].map(m => h('button', { class: cfg.mode === m ? 'on' : '', 'aria-pressed': cfg.mode === m, onclick: () => { cfg.mode = m; saveCfg(); view = null; refresh(); } }, m === 'simple' ? L('Sencillo', 'Simple') : L('Avanzado', 'Advanced'))));
  fill(bar, h('button.logo', { onclick: () => inicio(), title: L('Volver al inicio', 'Back to start') }, h('img', { src: 'img/logo-mini.png', alt: '' }), 'Happy Exile'),
    ...(b ? [h('span.nom.solopc', { title: S.name }, S.name || L('Build sin guardar', 'Unsaved build')),
      h('button.li.clase', { onclick: personaje }, `${b.asc || className(b.class)} ${L('nivel', 'level')} ${b.level}`),
      h('button.solopc', { disabled: !b.canUndo, onclick: () => act('undo'), title: 'Ctrl+Z' }, L('Deshacer', 'Undo')), h('button.solopc', { disabled: !b.canRedo, onclick: () => act('redo'), title: 'Ctrl+Y' }, L('Rehacer', 'Redo'))] : []),
    h('span.esp'), h('div.solopc', mode),
    ...(b ? [h('button.solopc', { onclick: compartir }, L('Compartir', 'Share')), h('button.solomovil.icono', { disabled: !b.canUndo, onclick: () => act('undo'), 'aria-label': L('Deshacer', 'Undo') }, ic('deshacer', 20)), h('button.pri', { onclick: () => guardar() }, L('Guardar', 'Save'))] : []), h('button.solopc', { onclick: ajustes }, L('Ajustes', 'Settings')),
    h('button.solomovil.icono', { onclick: menuMovil, 'aria-label': L('Más opciones', 'More options') }, ic('menu', 22)));
}
/** En el móvil, lo que no cabe arriba va en este menú. */
function menuMovil() {
  const b = S.b;
  const mode = h('div.seg', ['simple', 'adv'].map(m => h('button', { class: cfg.mode === m ? 'on' : '', 'aria-pressed': cfg.mode === m, onclick: () => { cfg.mode = m; saveCfg(); view = null; close(); refresh(); } }, m === 'simple' ? L('Sencillo', 'Simple') : L('Avanzado', 'Advanced'))));
  const { close } = dialog(b ? (S.name || L('Build sin guardar', 'Unsaved build')) : 'Happy Exile', h('div.col.menumovil',
    b ? h('div.fila', h('button', { disabled: !b.canUndo, onclick: () => { close(); act('undo'); } }, L('Deshacer', 'Undo')), h('button', { disabled: !b.canRedo, onclick: () => { close(); act('redo'); } }, L('Rehacer', 'Redo'))) : null,
    h('div', h('p.mini.tenue', L('Modo', 'Mode')), mode),
    b ? h('button', { onclick: () => { close(); compartir(); } }, L('Compartir', 'Share')) : null,
    h('button', { onclick: () => { close(); ajustes(); } }, L('Ajustes', 'Settings')),
    h('button', { onclick: () => { close(); inicio(); } }, L('Volver al inicio', 'Back to start')),
    h('p.mini.tenue', L('Producto no afiliado a Grinding Gear Games ni respaldado por ella.', "This product isn't affiliated with or endorsed by Grinding Gear Games in any way."))));
}
function drawPulse() {
  pulse.hidden = !S.b; if (!S.b) { pulse.style.display = 'none'; return; } pulse.style.display = '';
  const m = S.b.m, p = S.prev, it = (label, k, f, rel, title) => {
    const d = p && m[k] != null && p[k] != null ? m[k] - p[k] : 0, show = p && Math.abs(d) > (rel ? Math.abs(p[k]) * .0005 + .05 : .4);
    return h('span', { title }, h('i', { 'data-tip': { DPS: 'dps', TotalEHP: 'ehp', Life: 'vida', EnergyShield: 'es', ChaosResist: 'caos' }[k] || (/Resist/.test(k) ? 'res' : null) }, label), h('b', f(m[k])), show ? h('span.d.nuevo', { class: d > 0 ? 'sube' : 'baja' }, (d > 0 ? '+' : '−') + (rel && p[k] ? nf(Math.abs(d / p[k]) * 100, 1) + ' %' : nf(Math.abs(d)))) : null);
  };
  fill(pulse, it(m.dpsKind === 'hit' ? L('Daño por uso', 'Damage per use') : L('Daño por segundo', 'Damage per second'), 'DPS', big, 1), it(L('Aguante', 'Toughness'), 'TotalEHP', big, 1), it(L('Vida', 'Life'), 'Life', big), ...(m.EnergyShield ? [it(L('Escudo de energía', 'Energy shield'), 'EnergyShield', big)] : []),
    it(L('Fuego', 'Fire'), 'FireResist', v => nf(v) + ' %'), it(L('Hielo', 'Cold'), 'ColdResist', v => nf(v) + ' %'), it(L('Rayo', 'Lightning'), 'LightningResist', v => nf(v) + ' %'), it(L('Caos', 'Chaos'), 'ChaosResist', v => nf(v) + ' %'));
}

/* ---------------------------------------------------------------- inicio */
export async function openXml(xml, name, slot) {
  if (slot === 'b') { S.other = await eng('load', { xml }, 'b'); S.otherName = name || L('Otra build', 'Other build'); return S.other; }
  S.b = await eng('load', { xml }); pila.length = 0; S.rev = (S.rev || 0) + 1; S.prev = null; S.name = name || ''; S.mine = false; S.dirty = false; S.saved = xml; S.view = 'resumen'; view = null; refresh();
}
export async function openCode(code, slot, name) { const { xml } = await api('decode', { code }); return openXml(xml, name, slot); }
export function ayudaCodigo() {
  return h('details.mini', h('summary', L('¿De dónde saco el código?', 'Where do I get the code?')), h('ul',
    h('li', L('poe.ninja: abre un personaje y pulsa el botón para copiar su código de Path of Building. Vale para el tuyo y para el de otra persona.', 'poe.ninja: open a character and press the button that copies its Path of Building code. Works for yours or anyone else’s.')),
    h('li', L('Path of Building: pestaña «Import/Export Build», botón «Generate» y «Copy».', 'Path of Building: “Import/Export Build” tab, “Generate”, then “Copy”.')),
    h('li', L('Guías: busca «PoB» o «Path of Building». También valen los enlaces de pobb.in.', 'Guides: look for “PoB” or “Path of Building”. pobb.in links also work.'))));
}
export function codigoForm(slot, done) {
  const t = h('textarea', { placeholder: L('Pega aquí el código o un enlace de pobb.in', 'Paste the code or a pobb.in link here'), 'aria-label': L('Código de importación', 'Import code'), style: 'min-height:92px' });
  const er = h('p.mal', { role: 'alert' });
  const btn = h('button.pri', { onclick: async () => { if (!t.value.trim()) { er.textContent = L('Pega primero un código.', 'Paste a code first.'); return; } btn.disabled = true; er.textContent = ''; try { await openCode(t.value, slot); done?.(); } catch (e) { er.textContent = errText(e); } btn.disabled = false; } }, L('Importar', 'Import'));
  return h('div.col', t, h('div.fila', btn, er), ayudaCodigo());
}
async function inicio() {
  const d = $('#app'); const cont = h('div');
  const T = consejoDelDia(), arte = ['Assassin', 'Stormweaver', 'Titan', 'Deadeye', 'Invoker', 'Knight', 'Shaman', 'Lich', 'Amazon', 'Tactician'];
  fill(d, h('div.vista.portada', { style: `height:100%;--arte:url(${claseUrl(arte[Math.floor(Math.random() * arte.length)])})` }, h('div.ini',
    h('div.fila.entre', h('div.fila', h('img', { src: 'img/logo.webp', alt: '', width: 132 }), h('b', { style: 'font:800 34px Alegreya' }, 'Happy Exile')), h('div.fila', S.b && h('button', { onclick: () => { view = null; refresh(); } }, L('Volver a mi build', 'Back to my build')), h('button', { onclick: ajustes }, L('Ajustes', 'Settings')))),
    h('h1', L('¿Qué quieres hacer?', 'What do you want to do?')),
    h('div.puertas3', h('button', { onclick: () => { const { close } = dialog(L('Importar una build', 'Import a build'), codigoForm(null, () => close())); } }, ic('comparar', 40), h('b', L('Ver mi build', 'See my build')), h('span', L('Pega tu código, el de un amigo o el de una guía.', 'Paste your code, a friend’s, or one from a guide.'))), h('button', { onclick: nueva }, ic('mas', 40), h('b', L('Crear una desde cero', 'Create one from scratch')), h('span', L('Elige clase y habilidad; te guío paso a paso.', 'Pick a class and a skill; I guide you step by step.'))), h('button', { onclick: () => { S.view = 'crafteo'; view = null; refresh(); } }, ic('crafteo', 40), h('b', L('Craftear un objeto', 'Craft an item')), h('span', L('Qué materiales usar, probabilidad y coste.', 'Which materials to use, odds and cost.')))),
    h('div.sabias', ic(T.i, 26), h('p', h('b', L('¿Sabías que…? ', 'Did you know? ') + T.t + '. '), T.d)),
    h('h2', { style: 'margin:30px 0 12px' }, L('Mis builds', 'My builds')), cont)));
  try {
    const { mine, pob } = await api('builds');
    const row = (b, src) => h('div.bcard', { style: `--arte:url(${claseUrl(b.asc && b.asc !== 'None' ? b.asc : b.class)})` }, h('button', { onclick: async () => { try { const { xml } = await api('open', { path: b.path, src }); await openXml(xml, b.name); S.mine = !src; } catch (e) { fail(e); } } }, h('b', b.name), h('small', [b.asc && b.asc !== 'None' ? b.asc : b.class, b.level && L('nivel ', 'level ') + b.level].filter(Boolean).join(', '))), src ? null : h('button.x', { 'aria-label': L('Borrar ', 'Delete ') + b.name, title: L('Borrar', 'Delete'), onclick: () => dialog(L('¿Borrar esta build?', 'Delete this build?'), h('p', `«${b.name}» `, L('pasará a la papelera de Happy Exile, dentro de su carpeta de datos.', 'will move to Happy Exile’s bin, inside its data folder.')), { buttons: [{ t: L('Borrar', 'Delete'), do: async () => { await api('delete', { path: b.path }).catch(fail); inicio(); } }] }) }, '×'));
    fill(cont, mine.length ? h('div.bcards', mine.slice(0, 30).map(b => row(b))) : h('p.tenue', L('Aquí verás las builds que guardes.', 'Builds you save will show up here.')), pob.length ? [h('h2', { style: 'margin:26px 0 12px' }, L('De tu Path of Building', 'From your Path of Building')), h('div.bcards', pob.slice(0, 30).map(b => row(b, 'pob')))] : null);
  } catch (e) { fail(e); }
}
/* ---------------------------------------------------------------- crear */
function classPicker(st, on) {
  const box = h('div'); const draw = () => {
    const c = D.arbol.classes.find(c => c.id === st.classId);
    fill(box, h('div.clases', D.arbol.classes.slice().sort((a, b) => className(a.name).localeCompare(className(b.name))).map(c => h('button.ccard', { class: st.classId === c.id ? 'sel' : '', 'aria-pressed': st.classId === c.id, style: `--arte:url(${claseUrl(c.name)})`, onclick: () => { st.classId = c.id; st.ascId = 0; draw(); on?.(); } }, className(c.name)))),
      c && h('h3', L('Ascendencia', 'Ascendancy')), c && h('div.clases', [{ id: 0, name: L('Decidir luego', 'Decide later') }, ...c.asc].map(a => h('button.ccard', { class: st.ascId === a.id ? 'sel' : '', 'aria-pressed': st.ascId === a.id, style: `--arte:url(${claseUrl(a.id ? a.name : c.name)})${a.id ? '' : ';filter:grayscale(1)'}`, onclick: () => { st.ascId = a.id; draw(); on?.(); } }, a.name))));
  }; draw(); return box;
}
export async function gemas() { if (!D.gemas) D.gemas = (await eng('gems')).list; return D.gemas; }
export function buscaGema(filter, pick) {
  const q = h('input', { type: 'search', placeholder: L('Buscar por nombre o tipo', 'Search by name or type'), style: 'width:100%', oninput: () => draw() }), l = h('div.lista', { style: 'max-height:40vh' });
  const draw = async () => {
    const t = q.value.toLowerCase(), g = (await gemas()).filter(g => filter(g) && (!t || (g.name + ' ' + N(g.name) + ' ' + (g.tags || '')).toLowerCase().includes(t)));
    fill(l, ...g.slice(0, 80).map(g => h('button', { onclick: () => pick(g), title: g.desc || '' }, gema(g, 34), h('span', N(g.name), h('small', g.tags || '')))));
    if (!g.length) fill(l, h('p.tenue', L('No hay gemas con ese nombre.', 'No gems match that name.')));
  }; draw(); return h('div', q, l);
}
function nueva() {
  const st = { classId: 4, ascId: 0, level: 1, gem: null }; const sel = h('p', L('Ninguna todavía.', 'None yet.'));
  const lv = h('input', { type: 'number', min: 1, max: 100, value: 1, style: 'width:90px' });
  dialog(L('Crear una build', 'Create a build'), h('div.col', h('h3', L('Tu clase', 'Your class')), classPicker(st), h('label.fila', L('Nivel del personaje', 'Character level'), lv), h('h3', L('Tu habilidad principal', 'Your main skill')), sel, buscaGema(g => !g.support, g => { st.gem = g; fill(sel, h('b', N(g.name)), ' ', h('span.tenue', g.desc || '')); })), {
    big: true, buttons: [{ t: L('Crear', 'Create'), pri: true, do: async () => {
      try { S.b = await eng('new', { classId: st.classId, ascId: st.ascId, level: +lv.value || 1 }); if (st.gem) S.b = await eng('skill', { action: 'addGroup', gem: st.gem.id }); S.rev = (S.rev || 0) + 1; S.prev = null; S.name = ''; S.view = 'resumen'; view = null; refresh(); } catch (e) { fail(e); return false; }
    } }] });
}
function personaje() {
  const b = S.b, st = { classId: b.classId, ascId: b.ascId || 0 }, lv = h('input', { type: 'number', min: 1, max: 100, value: b.level, style: 'width:90px' });
  dialog(L('Personaje', 'Character'), h('div.col', h('label.fila', L('Nivel', 'Level'), lv), classPicker(st), h('p.tenue', L('Si cambias de clase, se vacía el árbol. Puedes deshacerlo.', 'Changing class empties the tree. You can undo it.'))), { big: true, buttons: [{ t: L('Aplicar', 'Apply'), pri: true, do: async () => { if (st.classId !== b.classId || st.ascId !== (b.ascId || 0)) await act('class', { classId: st.classId, ascId: st.ascId }); if (+lv.value !== b.level) await act('level', { level: +lv.value || 1 }); } }] });
}
/* ---------------------------------------------------------------- guardar y compartir */
async function guardar(over) {
  const { xml } = await eng('xml');
  const save = async (name, over) => { const r = await api('save', { name, xml, over: over ? '1' : '' }); S.name = r.name; S.saved = xml; S.dirty = false; toast(L('Build guardada.', 'Build saved.')); drawBar(); };
  if (S.name && S.mine) return save(S.name, true).catch(fail);
  const i = h('input', { value: S.name || `${S.b.asc || className(S.b.class)} ${S.b.skills[S.b.main - 1]?.display ? '- ' + S.b.skills[S.b.main - 1].display.split(',')[0] : ''}`.trim(), style: 'width:100%' }), er = h('p.mal');
  let sure = false; i.addEventListener('input', () => { sure = false; er.textContent = ''; });
  dialog(L('Guardar build', 'Save build'), h('div.col', h('label', L('Nombre', 'Name'), i), er), { buttons: [{ t: L('Guardar', 'Save'), pri: true, do: async () => { try { await save(i.value, sure); S.mine = true; } catch (e) { if (e.message === 'existe') { sure = true; er.textContent = L('Ya hay una build con ese nombre. Pulsa Guardar otra vez para sustituirla.', 'A build with that name exists. Press Save again to replace it.'); } else er.textContent = errText(e); return false; } } }] });
}
async function compartir() {
  try {
    const { xml } = await eng('xml'), { code } = await api('encode', { xml });
    const t = h('textarea', { value: code, readOnly: true, 'aria-label': L('Código', 'Code') });
    dialog(L('Compartir build', 'Share build'), h('div.col', h('p', L('Tus amigos pueden pegar este código en Happy Exile o en Path of Building.', 'Your friends can paste this code into Happy Exile or Path of Building.')), t, h('p.tenue', L('También puedes seguir tu build dentro del juego: te marca las pasivas, las gemas y el equipo.', 'You can also follow your build inside the game: it marks passives, gems and gear.')), h('button', { style: 'justify-self:start', onclick: async () => { try { const n = S.name || S.b.asc || S.b.class, { json } = await eng('exportGuide', { name: n }); await api('guardaguia', { name: n, json, juego: '1' }); toast(L('Lista. En el juego, abre el árbol de pasivas y pulsa el botón del planificador, arriba a la izquierda.', 'Done. In game, open the passive tree and press the planner button, top left.')); } catch (e) { fail(e); } } }, L('Ponerla en el juego', 'Put it in the game'))), { buttons: [{ t: L('Copiar código', 'Copy code'), pri: true, do: async () => { t.select(); try { await navigator.clipboard.writeText(code); } catch { document.execCommand('copy'); } toast(L('Código copiado.', 'Code copied.')); } }] });
  } catch (e) { fail(e); }
}
async function ajustes() {
  const sel = (k, o) => h('select', { onchange: e => { cfg[k] = e.target.value; } }, o.map(([v, t]) => h('option', { value: v, selected: cfg[k] === v }, t)));
  const lg = selLiga();
  let info = h('p.tenue.mini'); api('settings').then(r => { info.textContent = `Happy Exile ${r.version}. ${L('Tus builds y ajustes están en', 'Your builds and settings are in')} ${r.home}.${WEB ? L(' Si borras los datos del navegador se pierden: guarda el código de las builds que no quieras perder (botón Compartir).', ' If you clear the browser data they are lost: keep the code of builds you want to keep (Share button).') : ''}`; }).catch(() => {});
  const row = (t, d, c) => h('div.op', h('b', t), c, h('span', d));
  const ct = h('input', { value: cfg.contact, oninput: e => { cfg.contact = e.target.value; }, placeholder: L('opcional', 'optional') });
  const tms = h('div.temas', { role: 'radiogroup', 'aria-label': L('Colores', 'Colours') }, TEMAS.map(([k, es, en]) => h('button.tema', { role: 'radio', 'aria-checked': String(cfg.tema === k), 'data-tema': k, onclick: e => { cfg.tema = k; tema(k); saveCfg(); for (const b of tms.children) b.setAttribute('aria-checked', String(b === e.currentTarget)); } }, h('span.muestra', h('i'), h('i'), h('i'), h('i')), h('b', L(es, en)))));
  dialog(L('Ajustes', 'Settings'), h('div', h('b', L('Colores', 'Colours')), tms, row(L('Idioma de Happy Exile', 'Happy Exile language'), L('Menús y explicaciones.', 'Menus and explanations.'), sel('lang', [['es', 'Español'], ['en', 'English']])),
    row(L('Nombres del juego', 'Game names'), L('Objetos, habilidades y modificadores. Los nombres de las pasivas solo están en inglés.', 'Items, skills and modifiers. Passive names are only in English.'), sel('game', [['en', 'English'], ['es', 'Español']])),
    row(L('Liga para los precios', 'League for prices'), L('Los precios vienen de poe.ninja.', 'Prices come from poe.ninja.'), lg),
    row(L('Moneda', 'Currency'), L('En automático, lo barato se muestra en exaltados y lo caro en divinos.', 'Automatic shows cheap things in exalted and expensive ones in divine.'), sel('cur', [['auto', L('Automática', 'Automatic')], ['ex', L('Exaltados', 'Exalted')], ['div', L('Divinos', 'Divine')]])),
    row(L('Contacto para poe.ninja', 'Contact for poe.ninja'), L('poe.ninja pide que los programas indiquen un contacto. Solo se envía a ellos, junto a las consultas de precios.', 'poe.ninja asks programs to give a contact. It is only sent to them, with price requests.'), ct),
    WEB ? null : row(L('Aceleración gráfica', 'Graphics acceleration'), L('Si la ventana parpadea o el PC se cuelga, desactívala. Se aplica al volver a abrir el programa.', 'If the window flickers or your PC hangs, turn it off. Applies next time you open the program.'), sel('grafica', [['si', L('Activada', 'On')], ['no', L('Desactivada', 'Off')]])),
    S.act?.off ? null : row(L('Actualizaciones', 'Updates'), L('Al abrir, mira en GitHub si hay una versión nueva. Nunca instala nada sin preguntarte.', 'On start, checks GitHub for a new version. It never installs anything without asking.'), h('div.fila', sel('avisa', [['si', L('Avisarme', 'Tell me')], ['no', L('No mirar', 'Do not check')]]), h('button', { onclick: async e => { const b = e.currentTarget; b.disabled = true; if (!await miraVersion(true)) toast(S.act?.version ? L(`Tienes la última versión, la ${S.act.version}.`, `You have the latest version, ${S.act.version}.`) : ''); b.disabled = false; } }, L('Buscar ahora', 'Check now')))),
    h('details', { style: 'margin-top:16px' }, h('summary', L('Créditos', 'Credits')), h('p.mini', 'Path of Building Community (PoE2), MIT. Exiled Exchange 2, MIT. Alegreya, OFL. ', L('Pesos de crafteo: POE2_HTC (AGPL-3.0), reunidos de poe2db, Krakenbul y Prohibited Library. Precios: poe.ninja. Datos e imágenes del juego: Grinding Gear Games.', 'Crafting weights: POE2_HTC (AGPL-3.0), gathered from poe2db, Krakenbul and Prohibited Library. Prices: poe.ninja. Game data and images: Grinding Gear Games.'))), info), {
    buttons: [{ t: L('Aplicar', 'Apply'), pri: true, do: () => { saveCfg(); document.documentElement.lang = cfg.lang; view = null; if ($('.marco')) refresh(); else inicio(); } }] });
}
document.addEventListener('keydown', e => {
  if (!S.b || document.querySelector('dialog[open]') || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || !e.ctrlKey) return;
  const k = e.key.toLowerCase();
  if (k === 'z' && S.b.canUndo) { e.preventDefault(); act('undo'); } else if (k === 'y' && S.b.canRedo) { e.preventDefault(); act('redo'); } else if (k === 's') { e.preventDefault(); guardar(); }
});

/* ---------------------------------------------------------------- actualizaciones */
const espera = ms => new Promise(ok => setTimeout(ok, ms));
async function miraVersion(force) {
  try { S.act = await api('actualiza', { force: force ? '1' : '' }); } catch (e) { if (force) { fail(e); return true; } return false; }
  if (!S.act.new) return false; avisoVersion(); return true;
}
function avisoVersion() {
  const v = S.act.new; document.querySelector('.hay')?.remove();
  const b = h('div.hay', { role: 'status' }, h('img', { src: 'img/logo-mini.png', alt: '', width: 36 }), h('div', h('b', L(`Hay una versión nueva: ${v.version}`, `New version available: ${v.version}`)), h('small', L('Tus builds y objetos se conservan.', 'Your builds and items are kept.'))), h('button.pri', { onclick: () => { b.remove(); ventanaVersion(); } }, L('Ver y actualizar', 'See and update')), h('button.li', { onclick: () => b.remove() }, L('Ahora no', 'Not now')));
  document.body.append(b);
}
function ventanaVersion() {
  const v = S.act.new, est = h('p', { role: 'status' }), bar = h('progress', { max: 100, value: 0, hidden: true, style: 'width:100%' });
  const notas = v.notes.split(/\r?\n/).map(x => x.trim()).filter(Boolean).map(x => /^#/.test(x) ? h('h3', x.replace(/^#+\s*/, '')) : /^[-*] /.test(x) ? h('p', { style: 'margin:0 0 4px 14px' }, '• ' + x.slice(2).replace(/\*\*/g, '')) : h('p', x.replace(/\*\*/g, '')));
  dialog(L('Happy Exile ', 'Happy Exile ') + v.version, h('div', h('p.tenue', L(`Tienes la ${S.act.version}. La descarga ocupa ${nf(v.size / 1048576)} MB.`, `You have ${S.act.version}. The download is ${nf(v.size / 1048576)} MB.`)), h('div', { style: 'max-height:40vh;overflow:auto;margin-bottom:12px' }, notas), S.dirty ? h('p.ojo', L('Tu build tiene cambios sin guardar. Guárdala antes: al actualizar, el programa se reinicia.', 'Your build has unsaved changes. Save it first: updating restarts the program.')) : null, bar, est), {
    buttons: [{ t: L('Actualizar ahora', 'Update now'), pri: true, do: async () => {
      if (S.dirty && !est.dataset.ok) { est.dataset.ok = 1; est.textContent = L('Pulsa otra vez para actualizar sin guardar.', 'Press again to update without saving.'); return false; }
      const bs = est.closest('dialog').querySelectorAll('button'); bs.forEach(b => { b.disabled = true; }); bar.hidden = false; est.textContent = L('Descargando…', 'Downloading…');
      try {
        await api('actualiza/instala');
        for (;;) { const e = await api('actualiza/estado'); bar.value = e.pct; if (e.fail) throw new Error(e.fail); if (e.ready) break; await espera(400); }
        est.textContent = L('Reiniciando…', 'Restarting…'); await api('actualiza/reinicia'); const antes = S.act.version;
        for (let i = 0; i < 120; i++) { await espera(700); try { const r = await api('settings'); if (r.version !== antes) { S.dirty = false; location.reload(); return false; } } catch { } }
        est.textContent = L('Está tardando más de lo normal. Cierra esta ventana y abre Happy Exile otra vez.', 'This is taking longer than usual. Close this window and open Happy Exile again.');
      } catch (e) { est.textContent = errText(e); bs.forEach(b => { b.disabled = false; }); }
      return false;
    } }] });
}

addEventListener('beforeunload', e => { if (S.dirty) e.preventDefault(); });
// Botón «atrás»: dentro de Happy Exile cierra la ventana abierta, el menú o vuelve a la sección anterior,
// en vez de salir de la página. Solo sale si ya estás en la pantalla de inicio.
if (WEB) {
  history.replaceState({ he: 0 }, ''); history.pushState({ he: 1 }, '');
  addEventListener('popstate', () => {
    const dl = [...document.querySelectorAll('dialog[open]')].pop();
    let hecho = true;
    if (dl) dl.close();
    else if (navEl?.classList.contains('abierto')) navEl.classList.remove('abierto');
    else if (view?.atras?.()) { /* la sección vuelve a su paso anterior */ }
    else if ($('.marco') && pila.length) go(pila.pop(), null, true);
    else if ($('.marco') && S.b) { pila.length = 0; inicio(); }
    else hecho = false;
    if (hecho) history.pushState({ he: 1 }, ''); else history.back();
  });
}
/** Solo una ventana a la vez: la segunda avisa y no carga nada. */
async function soloUna() {
  if (!navigator.locks) return;
  const pide = o => new Promise(ok => navigator.locks.request('happyexile', o, l => { ok(!!l); return l ? new Promise(() => {}) : null; }).catch(() => { if (S.b || S.viva) { S.dirty = false; fill($('#app'), h('p.carga', L('Happy Exile sigue en otra ventana. Puedes cerrar esta.', 'Happy Exile continues in another window. You can close this one.'))); S.viva?.close(); } }));
  for (let i = 0; i < 6; i++) { if (await pide({ ifAvailable: true })) return; await new Promise(r => setTimeout(r, 250)); } // al recargar tarda un instante en soltarse
  await new Promise(ok => fill($('#app'), h('div.carga', h('p', 'Happy Exile ya está abierto en otra ventana. / Happy Exile is already open in another window.'), h('p', { style: 'margin-top:12px' }, h('button', { onclick: async () => { await pide({ steal: true }); ok(); } }, 'Usarlo aquí / Use it here')))));
}
(async () => {
  try {
    if (!WEB) { await soloUna(); S.viva = new EventSource('/api/vivo'); } // mantiene el programa abierto mientras lo esté la ventana
    const [s, ...d] = await Promise.all([api('settings'), ...['arbol', 'crafteo', 'es', 'iconos', 'pesos', 'arte'].map(n => fetch(`datos/${n}.json`).then(r => r.json()))]);
    const { manual, objetos, ...rest } = s.s; try { S.objetos = JSON.parse(objetos || '[]'); } catch { } Object.assign(cfg, rest); tema(cfg.tema); try { S.manual = JSON.parse(manual || '{}'); } catch { } [D.arbol, D.crafteo, D.es, D.iconos, D.pesos, D.arte] = d; D.habs = new Set(D.arte.hab);
    D.baseSet = new Set(D.crafteo.bases.map(b => b.n).concat(Object.keys(D.iconos).filter(k => / (Charm|Flask)$/.test(k)))); D.nodo = new Map(D.arbol.nodes.map(n => [n.i, n]));
    document.documentElement.lang = cfg.lang;
    if (WEB) { cargaMotor(); eng('ping').catch(() => { }); }
    inicio(); if (s.brusco && !s.grafica && cfg.grafica !== 'no') dialog(L('La última vez se cerró de golpe', 'It closed abruptly last time'), h('div', h('p', L('Por si ha sido cosa de la tarjeta gráfica, esta vez he abierto la ventana sin usarla. El árbol de pasivas puede ir algo más lento.', 'In case it was the graphics card, this time I opened the window without it. The passive tree may be a bit slower.')), h('p.tenue', L('Si solo apagaste el PC con el programa abierto, no pasa nada.', 'If you just shut down the PC with the program open, never mind.'))), { buttons: [{ t: L('Dejarlo así siempre', 'Keep it this way'), pri: true, do: () => { cfg.grafica = 'no'; saveCfg(); } }] }); if (cfg.avisa !== 'no') miraVersion(); else S.act = { version: s.version };
  } catch (e) { fill($('#app'), h('p.carga', errText(e))); }
})();

/** Ventanita con el progreso de la carga del motor (solo en la versión web). */
function cargaMotor() {
  const F = { inicio: ['Comprobando el motor', 'Checking the engine'], baja: ['Descargando el motor de cálculo', 'Downloading the calculation engine'], abre: ['Abriendo los archivos del motor', 'Opening the engine files'], main: ['Cargando el motor de Path of Building', 'Loading the Path of Building engine'], arbol: ['Preparando el árbol de pasivas', 'Preparing the passive tree'], unicos: ['Leyendo los objetos únicos', 'Reading unique items'], raros: ['Leyendo los objetos raros', 'Reading rare items'], fin: ['Últimos ajustes', 'Final touches'], restaura: ['Recuperando el motor guardado', 'Restoring the saved engine'], listo: ['Listo', 'Ready'], fallo: ['No se ha podido preparar el motor. Prueba a recargar la página.', 'The engine could not be prepared. Try reloading the page.'] };
  // hasta dónde puede avanzar la barra sola mientras dura cada fase (fracción del arranque)
  const HASTA = { main: 0.21, arbol: 0.43, unicos: 0.80, raros: 0.89, fin: 1 };
  const E = {}; let caja = null, reloj = null;
  const pinta = () => {
    const vivos = Object.entries(E);
    if (!vivos.length) { caja?.remove(); caja = null; clearInterval(reloj); reloj = null; return; }
    if (!caja) { caja = h('div.motorcarga', { role: 'status', 'aria-live': 'polite' }); document.body.append(caja); }
    fill(caja, vivos.map(([slot, e]) => h('div', h('b', slot === 'a' ? L('Preparando el motor de cálculo', 'Preparing the calculation engine') : L('Preparando el motor de la otra build', 'Preparing the engine for the other build')),
      h('div.cargabarra', { role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(e.ver * 100) }, h('i', { style: `width:${(e.ver * 100).toFixed(1)}%` })),
      h('small', e.fase === 'fallo' ? L(...F.fallo) : [L(...(F[e.fase] || F.inicio)), e.fase === 'baja' && e.de ? ` · ${nf(e.mb, 1)} ${L('de', 'of')} ${nf(e.de, 1)} MB` : '', ` · ${Math.round(e.ver * 100)} %`]),
      e.fase === 'baja' ? h('small.tenue', L('Solo se descarga la primera vez; después tarda unos segundos.', 'Only downloaded the first time; after that it takes a few seconds.')) : null)));
  };
  addEventListener('motor-progreso', ev => {
    const d = ev.detail, e = E[d.slot] ||= { ver: 0 };
    Object.assign(e, d); e.meta = HASTA[d.fase] != null ? (d.base ?? 0) + (1 - (d.base ?? 0)) * HASTA[d.fase] : d.p;
    if (d.p > e.ver) e.ver = d.p;
    if (d.fase === 'listo') { e.ver = 1; pinta(); setTimeout(() => { if (E[d.slot]?.fase === 'listo') { delete E[d.slot]; pinta(); } }, 700); return; }
    if (d.fase === 'fallo') setTimeout(() => { if (E[d.slot]?.fase === 'fallo') { delete E[d.slot]; pinta(); } }, 8000);
    pinta();
    // la barra avanza poco a poco mientras el motor trabaja, sin pasar de lo que suele durar esa fase
    reloj ||= setInterval(() => { for (const x of Object.values(E)) if (x.fase !== 'listo' && x.fase !== 'fallo' && x.ver < x.meta - 0.01) x.ver += (x.meta - 0.01 - x.ver) * 0.05; pinta(); }, 120);
  });
}
setInterval(() => { if (!document.hidden) renovar(); }, 600000);
// Cuando la build lleva un rato quieta, se adelantan los cálculos de Consejos para que al abrirlos ya estén.
{ let visto = NaN, desde = 0; setInterval(() => { if (!S.b || document.hidden) return; if (S.rev !== visto) { visto = S.rev; desde = Date.now(); return; } if (!S.busy && Date.now() - desde > 2500) calculaConsejos().catch(() => { }); }, 1000); }
setInterval(() => { if (cfg.avisa !== 'no' && !S.act?.off && !S.act?.new) miraVersion(); }, 6 * 3600000);
