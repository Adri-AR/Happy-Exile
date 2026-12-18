// Ilustraciones, iconos propios y ayudas al pasar el ratón.
import { h, L, D, N, cfg, icon } from './base.js';
const P = {
  candado: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z',
  menu: 'M4 6h16M4 12h16M4 18h16', deshacer: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3', panel: 'M4 15l8-7 8 7',
  resumen: 'M4 13h6V4H4zM14 20h6V4h-6zM4 20h6v-4H4z', equipo: 'M12 3 4 6v6c0 5 3.500 8 8 9.500 4.500-1.500 8-4.500 8-9.500V6z', habilidades: 'M13 2 5 14h6l-1 8 9-13h-6z',
  arbol: 'M12 21v-8M12 13 6 8M12 13l6-5M12 10V4M6 8V5M18 8V5M9 21h6', situacion: 'M5 4l14 14M19 4 5 18M4 15l5 5M20 15l-5 5', graficos: 'M4 20V10M10 20V4M16 20v-8M21 20H3',
  consejos: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.500c.8.800 1 1.500 1 2.500h6c0-1 .2-1.700 1-2.500A6 6 0 0 0 12 3z', comparar: 'M12 4v16M5 8h14M5 8l-3 6h6zM19 8l-3 6h6z', precio: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM14.500 9c-.5-1-1.500-1.500-2.500-1.500-3 0-3 4 0 4.500s3 4.500 0 4.500c-1.200 0-2.200-.6-2.700-1.700M12 6v12',
  crafteo: 'M14 4l6 6-3 3-6-6zM11 9l-8 8 4 4 8-8M15 3l6 6', espada: 'M19 4l-9 9M19 4h-4M19 4v4M7 12l5 5M9 15l-5 5', escudo: 'M12 3 5 6v6c0 4.500 3 7.500 7 9 4-1.500 7-4.500 7-9V6z', corazon: 'M12 20C6 15.500 3 12 3 8.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 9 1.500C21 12 18 15.500 12 20z',
  fuego: 'M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 .5 1.500 1 2 2 2 1-3-1-5 1-8z', hielo: 'M12 3v18M4 7.500l16 9M20 7.500l-16 9M9.500 4.500 12 7l2.500-2.500M9.500 19.500 12 17l2.500 2.500', rayo: 'M13 2 6 13h5l-1 9 8-12h-5z', caos: 'M12 4a8 8 0 1 0 8 8c0-3-2-5-5-5s-5 2-5 5 4 3 4 1', fisico: 'M5 12c0-4 2-7 7-7s7 3 7 7-2 4-2 7H7c0-3-2-3-2-7zM9 12h.1M15 12h.1M11 16h2',
  gota: 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z', bota: 'M8 3v10l-3 4v3h14v-3l-6-2V3z', mano: 'M8 12V6M11 11V4M14 11V5M17 13V8M8 12l-2-1c-1 3 2 9 6 9s5-3 5-7', craneo: 'M5 11a7 7 0 1 1 14 0c0 3-2 4-2 6H7c0-2-2-3-2-6zM9 21v-4M12 21v-4M15 21v-4M9 11h.1M15 11h.1', grupo: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-4 2-6 5-6s5 2 5 6M13 15c4-2.500 8 0 8 5', corona: 'M4 18h16l1-11-5 4-4-7-4 7-5-4z', mapa: 'M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2zM9 4v14M15 6v14', diana: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 12h.1', reloj: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4l3 2', ojo: 'M3 12c5-7 13-7 18 0-5 7-13 7-18 0zM12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4z', hecho: 'M4 12l6 6L20 6', mas: 'M12 5v14M5 12h14', casco: 'M5 13a7 7 0 0 1 14 0v6h-5v-5h-4v5H5z', guante: 'M8 21v-5l-3-4 2-2 3 2V5h2v5h1V4h2v6h1V6h2v9l-2 6z', cinto: 'M3 9h18v6H3zM10 8h5v8h-5z', anillo: 'M12 9a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM9 4h6l-3 5z', amuleto: 'M6 3c0 6 3 9 6 11 3-2 6-5 6-11M12 14a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z', frasco: 'M10 3h4v5l3 4v7a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-7l3-4zM7 14h10', coraza: 'M7 4l5 2 5-2 3 4-3 3v9H7v-9L4 8z', joya: 'M7 4h10l4 6-9 11L3 10zM3 10h18M9 10l3 11 3-11', vial: 'M9 3h6M10 3v7l-4 8c-.5 1.500.5 3 2 3h8c1.500 0 2.500-1.500 2-3l-4-8V3',
};
export function ic(n, size = 22, c) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: c || 'currentColor', 'stroke-width': 1.9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', class: 'ico' })) s.setAttribute(k, v); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', P[n] || P.ojo); s.append(p); return s; }
export const claseUrl = n => D.arte.clase[n] ? `img/clase/${D.arte.clase[n]}.webp` : `img/clase/${D.arte.clase.Witch}.webp`;
export const habUrl = eff => eff && D.habs.has(eff) ? `img/hab/${eff}.webp` : null;
/** Icono de una gema: del propio programa si es activa; si no, el oficial; y si falla, un punto de color. */
export function gema(g, size = 40) {
  const i = D.arte.gema[g.id], dot = () => h('span.gpt', { class: 'c' + (g.color || 0), style: `width:${size}px;height:${size}px` }, (N(g.name) || '?')[0]);
  if (i != null) { const C = D.arte.cols, x = i % C, y = Math.floor(i / C), rows = D.arte.filas; return h('span.gsp', { style: `width:${size}px;height:${size}px;background-size:${C * size}px ${rows * size}px;background-position:-${x * size}px -${y * size}px` }); }
  const im = icon(g.name); if (!im) return dot(); im.style.width = im.style.height = size + 'px'; im.onerror = () => im.replaceWith(dot()); return im;
}
export const SLOTIC = { Helmet: 'casco', 'Body Armour': 'coraza', Gloves: 'guante', Boots: 'bota', Amulet: 'amuleto', Belt: 'cinto' };
export const slotIc = s => SLOTIC[s] || (/^Ring/.test(s) ? 'anillo' : /^Weapon 1/.test(s) ? 'espada' : /^Weapon 2/.test(s) ? 'escudo' : /^Flask/.test(s) ? 'frasco' : /^Charm/.test(s) ? 'vial' : 'joya');

/* ---- glosario: se muestra al pasar el ratón por las palabras marcadas ---- */
const G = {
  dps: ['Daño por segundo: lo que pegas de media si usas tu habilidad principal sin parar.', 'Damage per second: what you deal on average using your main skill non-stop.'],
  ehp: ['Aguante: cuánto daño tiene que hacerte el enemigo elegido para matarte, contando resistencias, armadura, evasión, bloqueo, vida y escudo.', 'Toughness: how much damage the chosen enemy must deal to kill you, counting resistances, armour, evasion, block, life and shield.'],
  vida: ['Tu vida. Si llega a cero, mueres. El daño la toca cuando se acaba el escudo de energía.', 'Your life. At zero you die. Damage reaches it once energy shield is gone.'],
  es: ['Escudo de energía: una capa por encima de la vida que se recarga sola si pasas un rato sin recibir daño.', 'Energy shield: a layer over life that recharges by itself if you avoid damage for a while.'],
  res: ['Con un 75 % de resistencia, de cada 100 de daño solo recibes 25. Lo normal es tener 75 % en fuego, hielo y rayo.', 'With 75 % resistance you take only 25 out of every 100 damage. Aim for 75 % fire, cold and lightning.'],
  caos: ['La resistencia al caos es más difícil de subir. Con que no sea negativa vas bien al principio.', 'Chaos resistance is harder to raise. Not being negative is fine early on.'],
  espiritu: ['El espíritu se reserva para tener auras, heraldos o esbirros siempre activos.', 'Spirit is reserved to keep auras, heralds or minions always on.'],
};
export const tip = k => G[k] ? L(...G[k]) : k;
let bub;
document.addEventListener('pointerover', e => {
  const t = e.target.closest?.('[data-tip]'); bub?.remove(); bub = null; if (!t) return;
  bub = h('div.globo.ayuda', tip(t.dataset.tip)); document.body.append(bub);
  const r = t.getBoundingClientRect(), b = bub.getBoundingClientRect(); bub.style.left = Math.max(8, Math.min(r.left + r.width / 2 - b.width / 2, innerWidth - b.width - 8)) + 'px'; bub.style.top = (r.top - b.height - 10 > 8 ? r.top - b.height - 10 : r.bottom + 10) + 'px';
});
export function estado(k, t) { return h('span.est.' + k, ic(k === 'ok' ? 'hecho' : 'mas', 14), t); }
