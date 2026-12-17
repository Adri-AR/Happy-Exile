// Convierte al inglés un objeto copiado del juego en español, que es lo que entiende el motor.
import { D } from './base.js';
let R;
const A = /[+-]?(?:\(-?[\d.]+--?[\d.]+\)|\d+(?:\.\d+)?)/g, B = /\(-?[\d.]+--?[\d.]+\)|-?\d+(?:\.\d+)?/g;
function rev() {
  if (R) return R;
  const s = new Map(), n = new Map();
  for (const en in D.es.s) { const es = D.es.s[en].replace(/\s+/g, ' ').trim().toLowerCase(); if (!s.has(es)) s.set(es, en); }
  for (const en in D.es.n) { const es = D.es.n[en].toLowerCase(), o = n.get(es); if (!o || (!D.baseSet.has(o) && D.baseSet.has(en))) n.set(es, en); }
  return R = { s, n, bases: [...n.entries()].filter(([, en]) => D.baseSet.has(en)).sort((a, b) => b[0].length - a[0].length) };
}
const name = s => rev().n.get(s.trim().toLowerCase());
export function linea(l) {
  const { s } = rev(), q = l.replace(/\s+/g, ' ').trim(), low = q.toLowerCase(); if (s.has(low)) return s.get(low);
  for (const re of [A, B]) {
    const v = [], k = q.replace(re, m => { v.push(m); return '#'; }).toLowerCase();
    if (s.has(k)) { let i = 0; return s.get(k).replace(/#/g, () => v[i++] ?? '#'); }
    if (v.length > 1) for (let keep = 0; keep < v.length; keep++) { let i = -1; const k2 = q.replace(re, m => ++i === keep ? '#' : m).toLowerCase(); if (s.has(k2)) return s.get(k2).replace('#', v[keep]); }
  }
  const g = q.match(/^Otorga (?:la )?habilidad: (?:(.*?) )?(?:de )?(?:nivel (\d+) ?(?:de )?)?(.+)$/i); if (g) { const n = name(g[3]); if (n) return 'Grants Skill: ' + (g[2] ? `Level ${g[2]} ` : '') + n; }
  return null;
}
const RAR = { normal: 'Normal', 'mágico': 'Magic', raro: 'Rare', 'único': 'Unique', 'único brillante': 'Unique' };
const CAB = [['Nivel de objeto: ', 'Item Level: '], ['Calidad: ', 'Quality: '], ['Engarces: ', 'Sockets: '], ['Armadura: ', 'Armour: '], ['Evasión: ', 'Evasion Rating: '], ['Escudo de energía: ', 'Energy Shield: '], ['Barrera rúnica: ', 'Runic Ward: '], ['Radio: ', 'Radius: ']];
const FLAGS = { corrupto: 'Corrupted', 'doblemente corrupto': 'Twice Corrupted', reflejado: 'Mirrored', santificado: 'Sanctified', 'objeto fracturado': 'Fractured Item' };
export const esEspanol = raw => /^\s*(Rareza|Clase de objeto): /mi.test(raw);
/** Devuelve { raw, desconocidas }: el objeto en inglés y las líneas que no se han podido traducir. */
export function alIngles(raw) {
  if (!esEspanol(raw)) return { raw, desconocidas: [] };
  const ls = raw.replace(/\r/g, '').split('\n').map(l => l.trim()), out = [], bad = []; let i = ls.findIndex(l => /^Rareza: /i.test(l));
  const rar = RAR[ls[i]?.slice(8).trim().toLowerCase()] || 'Rare'; out.push('Rarity: ' + rar); i++;
  const head = []; while (i < ls.length && !/^-{4,}$/.test(ls[i])) { if (ls[i] && !/^No puedes usar/.test(ls[i])) head.push(ls[i]); i++; }
  const base = t => { const n = name(t); if (n && D.baseSet.has(n)) return n; const low = t.toLowerCase(), m = rev().bases.find(([es]) => low.includes(es)); return m?.[1]; };
  if (rar === 'Unique') { out.push(name(head[0] || '') || head[0] || ''); const b = base(head[1] || head[0] || ''); if (b) out.push(b); }
  else if (rar === 'Rare') { out.push(head[0] || 'Raro'); const b = base(head[1] || ''); out.push(b || head[1] || ''); }
  else { const b = base(head.join(' ')); out.push(b || head[0] || ''); }
  let blk = [];
  const flush = () => { if (blk.length) out.push('--------', ...blk); blk = []; };
  for (; i < ls.length; i++) {
    let l = ls[i]; if (/^-{4,}$/.test(l)) { flush(); continue; } if (!l || /^\{/.test(l)) continue;
    l = l.replace(/(\d)\(-?[\d.]+--?[\d.]+\)/g, '$1').replace(/ — Valor fijo$/, '');
    const c = CAB.find(([es]) => l.startsWith(es)); if (c) { blk.push(c[1] + l.slice(c[0].length)); continue; }
    if (/^(Requisitos|Requiere|Nivel|Fuerza|Destreza|Inteligencia|Nota|Daño [^:]+|Probabilidad de impacto crítico|Ataques por segundo|Tiempo de recarga|Probabilidad de bloqueo|Espíritu|Límite[^:]*)\b.*:/i.test(l) && !/^Otorga/i.test(l)) continue;
    const fl = FLAGS[l.toLowerCase()]; if (fl) { blk.push(fl); continue; }
    const sx = l.match(/ \((implicit|rune|enchant|crafted|fractured|desecrated|augmented|mutated|implícito|runa|mejoría|fabricado|fracturado|profanado)\)$/i); const tail = sx ? ' (' + ({ 'implícito': 'implicit', runa: 'rune', 'mejoría': 'enchant', fabricado: 'crafted', fracturado: 'fractured', profanado: 'desecrated' }[sx[1].toLowerCase()] || sx[1].toLowerCase()) + ')' : ''; if (sx) l = l.slice(0, sx.index);
    let t = linea(l);
    if (!t && ls[i + 1] && !/^-{4,}|^\{/.test(ls[i + 1])) { const j = linea(l + ' ' + ls[i + 1].replace(/ \(\w+\)$/, '')); if (j) { t = j; i++; } }
    if (t) blk.push(t + tail); else if (/\d/.test(l) || sx) bad.push(l);
  }
  flush();
  return { raw: out.join('\n'), desconocidas: bad };
}
