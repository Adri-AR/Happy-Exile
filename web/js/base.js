// Utilidades comunes: DOM, idioma, traducción de nombres, llamadas y estado.
export const $ = (q, e = document) => e.querySelector(q);
export function h(tag, props, ...kids) {
  const [t, ...cls] = tag.split('.'), e = document.createElement(t || 'div');
  if (cls.length) e.className = cls.join(' ');
  if (props && (props.nodeType || typeof props !== 'object' || Array.isArray(props))) { kids.unshift(props); props = null; }
  for (const k in props || {}) {
    const v = props[k];
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className += ' ' + v;
    else if (k === 'style' && typeof v === 'object') for (const s in v) e.style.setProperty(s, v[s]);
    else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v);
  }
  const add = k => { if (k == null || k === false) return; if (Array.isArray(k)) k.forEach(add); else e.append(k.nodeType ? k : document.createTextNode(k)); };
  kids.forEach(add);
  return e;
}
/** Sustituye el contenido de un elemento; admite listas anidadas y huecos vacíos. */
export function fill(e, ...kids) { e.textContent = ''; const add = k => { if (k == null || k === false || k === '') return; if (Array.isArray(k)) k.forEach(add); else e.append(k); }; kids.forEach(add); return e; }
/** Cambia la paleta; se recuerda también en la ventana para que no parpadee al abrir. */
export const TEMAS = [['noche', 'Noche', 'Night'], ['brasa', 'Brasa', 'Ember'], ['caos', 'Caos', 'Chaos'], ['pergamino', 'Pergamino', 'Parchment']];
export function tema(k) { if (!TEMAS.some(t => t[0] === k)) k = 'noche'; document.documentElement.dataset.tema = k; try { localStorage.setItem('tema', k); } catch { } dispatchEvent(new Event('tema')); }
try { const k = localStorage.getItem('tema'); if (k) document.documentElement.dataset.tema = k; } catch { }
export const cfg = { lang: 'es', game: 'en', mode: 'simple', league: '', cur: 'auto', contact: '', tema: 'noche', avisa: 'si', grafica: 'si' };
export const L = (es, en) => cfg.lang === 'es' ? es : en;
export const S = { b: null, name: '', saved: null, prev: null, other: null, otherName: '', prices: null, view: 'resumen', busy: 0, manual: {} };
export const D = {};   // datos estáticos

/* ---- llamadas ---- */
export const WEB = globalThis.HE_WEB === true;
async function post(path, body) {
  if (WEB) return (await import('./local.js')).local(path, body);
  let r;
  try { r = await fetch('/api/' + path, { method: 'POST', headers: { 'X-Happy': '1', 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }); }
  catch { throw new Error('servidor'); }
  const j = await r.json();
  if (!j.ok) throw new Error(j.e);
  return j.r;
}
export const api = post;
export const eng = (cmd, p, slot = 'a') => post(`m/${slot}/${cmd}`, p);
const ERR = {
  codigo: ['Ese código no es válido. Cópialo entero desde Path of Building, poe.ninja o la guía.', 'That code is not valid. Copy all of it from Path of Building, poe.ninja or the guide.'],
  poe1: ['Ese código es de Path of Exile 1. Happy Exile solo lee builds de Path of Exile 2.', 'That code is from Path of Exile 1. Happy Exile only reads Path of Exile 2 builds.'],
  ninja: ['poe.ninja no deja que otros programas lean sus builds. Abre el personaje allí, copia su código de Path of Building y pégalo aquí.', 'poe.ninja does not let other programs read its builds. Open the character there, copy its Path of Building code and paste it here.'],
  web: ['Happy Exile no puede leer ese enlace. Copia el código de Path of Building que aparece en la página.', 'Happy Exile cannot read that link. Copy the Path of Building code shown on the page.'],
  guia: ['Ese archivo no es una guía de Path of Exile 2. Tiene que ser un archivo .build.', 'That file is not a Path of Exile 2 guide. It must be a .build file.'],
  guardar: ['No se ha podido guardar el archivo.', 'The file could not be saved.'],
  actred: ['No se ha podido mirar si hay una versión nueva. Inténtalo más tarde.', 'Could not check for a new version. Try again later.'],
  actmal: ['La actualización no se ha podido descargar bien. Sigues con la versión de antes.', 'The update did not download correctly. You still have the previous version.'],
  actpermiso: ['No puedo escribir en la carpeta del programa. Descarga la versión nueva desde GitHub.', 'I cannot write to the program folder. Download the new version from GitHub.'],
  enlace: ['No se ha podido abrir ese enlace de pobb.in. Revisa tu conexión o pega el código.', 'That pobb.in link could not be opened. Check your connection or paste the code.'],
  objeto: ['No reconozco ese objeto. En el juego, ponte encima y pulsa Ctrl+C; después pégalo aquí.', 'I do not recognise that item. In game, hover it and press Ctrl+C, then paste it here.'],
  sincamino: ['No se puede coger ese nodo desde aquí. Si estás en un juego de armas, tiene que enlazar con el árbol sin pasar por el otro juego.', 'That node cannot be taken from here. In a weapon set it must connect to the tree without going through the other set.'],
  bloqueado: ['Esta habilidad la fija el objeto que la da: solo vale con su juego de armas.', 'This skill is fixed by the item that grants it: it only works in its own weapon set.'],
  alMenosUno: ['La habilidad tiene que usarse al menos en un juego de armas.', 'The skill must be used in at least one weapon set.'],
  set: ['Ese juego de armas no existe.', 'That weapon set does not exist.'],
  existe: ['Ya hay una build con ese nombre.', 'A build with that name already exists.'],
  precios: ['No se han podido leer los precios de poe.ninja. Vuelve a intentarlo en unos minutos.', 'Prices could not be read from poe.ninja. Try again in a few minutes.'],
  servidor: ['Happy Exile se ha cerrado. Vuelve a abrir el programa.', 'Happy Exile has closed. Open the program again.'],
  red: ['No hay conexión con poe.ninja.', 'No connection to poe.ninja.'],
};
export const errText = e => { const k = ERR[e.message]; return k ? L(...k) : L('Algo ha fallado: ', 'Something failed: ') + e.message; };
let toastT;
export function toast(t, err) { $('.aviso')?.remove(); const a = h('div.aviso', { class: err ? 'err' : '', role: 'status' }, t); document.body.append(a); clearTimeout(toastT); toastT = setTimeout(() => a.remove(), err ? 8000 : 3200); }
export const fail = e => { console.error(e); toast(errText(e), true); };

/* ---- números ---- */
export const nf = (n, d = 0) => n == null || isNaN(n) ? '–' : Math.abs(n) >= 1e100 ? '∞' : n.toLocaleString(cfg.lang === 'es' ? 'es-ES' : 'en-GB', { maximumFractionDigits: d, minimumFractionDigits: 0, useGrouping: 'always' });
export const big = n => n == null ? '–' : Math.abs(n) >= 1e100 ? '∞' : Math.abs(n) >= 1e6 ? nf(n / 1e6, 2) + ' M' : Math.abs(n) >= 1e5 ? nf(n / 1e3) + ' k' : nf(n, Math.abs(n) < 10 ? 1 : 0);
export const pct = (x, d = 1) => nf(x * 100, d) + ' %';

/* ---- nombres del juego ---- */
const GEMFIX = {};
export function N(name) { if (!name || cfg.game !== 'es' || !D.es) return name; return D.es.n[name] || name; }
export function both(name) { const es = N(name); return es === name ? name : es + ' (' + name + ')'; }
const NUM = /\(-?[\d.]+--?[\d.]+\)|-?\d+(?:\.\d+)?/g, NUMS = /[+-]?(?:\(-?[\d.]+--?[\d.]+\)|\d+(?:\.\d+)?)/g;
const cache = new Map();
function trLine(s) {
  const T = D.es.s;
  if (T[s]) return T[s];
  for (const re of [NUMS, NUM]) {
    const v = []; const k = s.replace(re, m => { v.push(m); return '#'; });
    if (T[k]) { let i = 0; return T[k].replace(/#/g, () => v[i++] ?? '#'); }
    // algunos textos fijan parte de los números: se prueba dejando uno variable
    for (let keep = 0; keep < v.length && v.length > 1; keep++) { let i = -1; const k2 = s.replace(re, m => { i++; return i === keep ? '#' : m; }); if (T[k2]) return T[k2].replace('#', v[keep]); }
  }
  return null;
}
export function M(s) {
  if (cfg.game !== 'es' || !D.es || !s) return s;
  if (cache.has(s)) return cache.get(s);
  let r = trLine(s);
  if (!r) { for (const c in D.es.c) if (s.endsWith(' ' + c)) { const b = trLine(s.slice(0, -c.length - 1)); if (b) r = b + ' ' + D.es.c[c]; break; } }
  if (!r) { const g = s.match(/^Grants Skill: (Level [^ ]+ )?(.+)$/); if (g) r = 'Otorga la habilidad: ' + N(g[2]) + (g[1] ? ' (nivel ' + g[1].slice(6).trim() + ')' : ''); }
  cache.set(s, r = r || s);
  return r;
}
const CLASSES = { Witch: 'Bruja', Ranger: 'Arquera', Duelist: 'Duelista', Shadow: 'Sombra', Warrior: 'Guerrero', Sorceress: 'Hechicera', Huntress: 'Cazadora', Mercenary: 'Mercenario', Monk: 'Monje', Druid: 'Druida' };
export const className = c => cfg.game === 'es' && CLASSES[c] ? `${CLASSES[c]} (${c})` : c;
const SLOTS = { 'Weapon 1': ['Arma 1', 'Weapon 1'], 'Weapon 2': ['Arma 2 o escudo', 'Weapon 2 or shield'], Helmet: ['Casco', 'Helmet'], 'Body Armour': ['Armadura', 'Body armour'], Gloves: ['Guantes', 'Gloves'], Boots: ['Botas', 'Boots'], Amulet: ['Amuleto', 'Amulet'], 'Ring 1': ['Anillo 1', 'Ring 1'], 'Ring 2': ['Anillo 2', 'Ring 2'], 'Ring 3': ['Anillo 3', 'Ring 3'], Belt: ['Cinturón', 'Belt'] };
export function slotName(s) {
  if (SLOTS[s]) return L(...SLOTS[s]);
  let m;
  if ((m = s.match(/^Weapon (\d) Swap$/))) return L(`Arma ${m[1]} (segundo juego)`, `Weapon ${m[1]} (swap)`);
  if ((m = s.match(/^Weapon (\d) Set 3$/))) return L(`Arma ${m[1]} (tercer juego)`, `Weapon ${m[1]} (set 3)`);
  if ((m = s.match(/^Charm (\d)$/))) return L('Vial ' + m[1], s);
  if ((m = s.match(/^Flask (\d)$/))) return L(m[1] === '1' ? 'Frasco de vida' : 'Frasco de maná', m[1] === '1' ? 'Life flask' : 'Mana flask');
  if (/^Jewel \d+$/.test(s)) return L('Joya del árbol', 'Tree jewel');
  return s;
}
const TYPES = { Amulet: 'Amuleto', Ring: 'Anillo', Belt: 'Cinturón', 'Body Armour': 'Armadura', Helmet: 'Casco', Gloves: 'Guantes', Boots: 'Botas', Shield: 'Escudo', Focus: 'Foco', Quiver: 'Carcaj', Bow: 'Arco', Crossbow: 'Ballesta', Spear: 'Lanza', Staff: 'Báculo', Wand: 'Varita', Sceptre: 'Cetro', Dagger: 'Daga', 'One Hand Mace': 'Maza a una mano', 'Two Hand Mace': 'Maza a dos manos', 'One Hand Sword': 'Espada a una mano', 'Two Hand Sword': 'Espada a dos manos', Talisman: 'Talismán', Jewel: 'Joya', 'Staff/Warstaff': 'Bastón de combate', Armour: 'armadura', Evasion: 'evasión', 'Energy Shield': 'escudo de energía' };
export const typeName = (t, st) => { const k = st === 'Warstaff' ? 'Staff/Warstaff' : t; const n = L(TYPES[k] || t, st === 'Warstaff' ? 'Quarterstaff' : t); return st && st !== 'Warstaff' ? n + ' ' + L('de ', '(') + st.split('/').map(x => L(TYPES[x] || x, x)).join(L(' y ', ' / ')) + L('', ')') : n; };
let PAR;
/** Dirección de la imagen de un objeto. Si su base no tiene, la de la base más parecida: mismo tipo y nivel cercano. */
export function imagen(name) {
  if (!name || !D.iconos) return null; const own = D.iconos[name] || S.prices?.uniques[name]?.[0]?.i; if (own) return { u: own };
  if (!PAR) { PAR = new Map(); const B = D.crafteo.bases, k = b => b.t + '|' + (b.st || ''); for (const b of B) { const n = b.n.replace(/^Rune(forged|mastered) /, ''); let u = D.iconos[b.n] || D.iconos[n], e = !!u; u ||= D.iconos['~' + n]; PAR.set(b.n, { b, u, e, k: k(b) }); }
    const con = [...PAR.values()].filter(x => x.u); for (const x of PAR.values()) if (!x.u) { const c = con.filter(y => y.k === x.k), z = c.length ? c : con.filter(y => y.b.t === x.b.t); const m = z.reduce((a, y) => !a || Math.abs(y.b.l - x.b.l) < Math.abs(a.b.l - x.b.l) ? y : a, null); if (m) x.v = m.u; } }
  const p = PAR.get(name); return p && (p.u || p.v) ? { u: p.u || p.v, apx: !p.e } : null;
}
export function icon(name, cls) { const o = imagen(name), u = o?.u; return u ? h('img', { src: u, alt: '', title: o.apx ? L('Imagen parecida: la de esta base aún no está disponible', 'Similar picture: this base’s own is not available yet') : null, loading: 'lazy', class: cls || '', onerror: e => { if (!e.target.onerror) e.target.style.visibility = 'hidden'; } }) : null; }
export function gemDot(g) { const d = () => h('span.pt', { class: 'c' + (g.color || 0) }), i = icon(g.name); if (!i) return d(); i.onerror = () => i.replaceWith(d()); return i; }

/* ---- ventanas ---- */
export function dialog(title, body, { big: gr, buttons = [], onclose } = {}) {
  const close = () => { d.close(); };
  const d = h('dialog', { class: gr ? 'gr' : '' }, h('div.dcab', title ? h('h2', title) : h('span'), h('button.cerrarx', { onclick: close, 'aria-label': L('Cerrar', 'Close'), title: L('Cerrar', 'Close') }, '✕')), body);
  d.addEventListener('close', () => { d.remove(); onclose?.(); });
  d.append(h('div.pie', buttons.map(b => h('button', { class: b.pri ? 'pri' : '', onclick: async () => { if (await b.do?.(close) !== false) close(); } }, b.t)), h('button', { onclick: close }, buttons.length ? L('Cancelar', 'Cancel') : L('Cerrar', 'Close'))));
  document.body.append(d); d.showModal();
  d.addEventListener('click', e => { if (e.target === d) close(); });
  return { d, close };
}

/* ---- comparación de métricas ---- */
export const METR = [
  ['DPS', 'Daño', 'Damage', 'p'], ['TotalEHP', 'Aguante', 'Toughness', 'p'], ['Life', 'Vida', 'Life'], ['EnergyShield', 'Escudo de energía', 'Energy shield'], ['Mana', 'Maná', 'Mana'],
  ['FireResist', 'Res. fuego', 'Fire res.', '%'], ['ColdResist', 'Res. hielo', 'Cold res.', '%'], ['LightningResist', 'Res. rayo', 'Lightning res.', '%'], ['ChaosResist', 'Res. caos', 'Chaos res.', '%'],
  ['Armour', 'Armadura', 'Armour'], ['Evasion', 'Evasión', 'Evasion'], ['Spirit', 'Espíritu', 'Spirit'], ['Str', 'Fuerza', 'Strength'], ['Dex', 'Destreza', 'Dexterity'], ['Int', 'Inteligencia', 'Intelligence'], ['EffectiveMovementSpeedMod', 'Velocidad', 'Speed', 'x'], ['ManaRegenRecovery', 'Maná/s', 'Mana/s']];
export function deltas(a, b, max = 99) {
  const r = [];
  for (const [k, es, en, t] of METR) {
    const x = a?.[k] || 0, y = b?.[k] || 0, d = y - x; if (Math.abs(d) < (t === 'x' ? .004 : .05)) continue;
    const s = d > 0 ? '+' : '−', v = Math.abs(d);
    r.push(h('span', L(es, en) + ' ', h('span.d', { class: d > 0 ? 'sube' : 'baja' }, s + (t === 'p' && x > 0 ? nf(v / x * 100, 1) + ' %' : t === '%' ? nf(v) + ' %' : t === 'x' ? nf(v * 100) + ' %' : big(v)))));
  }
  return r.length ? h('div.comp', r.slice(0, max)) : h('div.tenue', L('No cambia nada importante.', 'Nothing important changes.'));
}
