// Abre la web de comercio oficial con la búsqueda de un objeto ya rellena. El programa no consulta esa web: solo abre el enlace en el navegador.
import { D, S, cfg, api } from './base.js';
import * as C from '../crafteo-motor.js';
import { reconocer, claves } from './objeto.js';
const CAT = { Amulet: 'accessory.amulet', Belt: 'accessory.belt', Ring: 'accessory.ring', 'Body Armour': 'armour.chest', Boots: 'armour.boots', Gloves: 'armour.gloves', Helmet: 'armour.helmet', Quiver: 'armour.quiver', Focus: 'armour.focus', Shield: 'armour.shield', Jewel: 'jewel', Flask: 'flask', Charm: 'flask.charm',
  Bow: 'weapon.bow', Crossbow: 'weapon.crossbow', Dagger: 'weapon.dagger', Spear: 'weapon.spear', Wand: 'weapon.wand', Sceptre: 'weapon.sceptre', Staff: 'weapon.staff', Warstaff: 'weapon.warstaff', Talisman: 'weapon.talisman', 'One Hand Mace': 'weapon.onemace', 'Two Hand Mace': 'weapon.twomace', 'One Hand Sword': 'weapon.onesword', 'Two Hand Sword': 'weapon.twosword' };
let T;
const ids = async () => T ||= await fetch('/datos/comercio.json').then(r => r.json());
/** Convierte una línea del objeto en un filtro de la web: { id, value }. */
export function filtro(tr, t, f) {
  for (const re of [/[+-]?\d+(?:\.\d+)?/g, /\d+(?:\.\d+)?/g]) {
    const n = (t.match(re) || []).map(Number), id = tr[t.replace(re, '#').toLowerCase()]; if (!id) continue;
    if (!n.length) return { id: 'explicit.stat_' + id };
    const v = n.reduce((a, x) => a + x, 0) / n.length, neg = id[0] === '-', x = v * (neg ? -1 : 1), y = x < 0 ? Math.floor(x * (2 - f)) : x * f;
    return { id: 'explicit.stat_' + id.replace('-', ''), value: { min: /Level of all/i.test(t) ? x : n.every(Number.isInteger) ? Math.floor(y) : Math.floor(y * 10) / 10 } };
  }
  return null;
}
/** Líneas que se buscan: en un arma o armadura, lo local va en el total del objeto, no línea a línea. */
export async function busqueda(i, f = .85) {
  const tr = await ids(), q = { status: { option: 'securable' }, stats: [{ type: 'and', filters: [] }], filters: {} };
  if (i.rarity === 'UNIQUE' || i.rarity === 'RELIC') { q.name = i.title; q.type = i.base; return { q, n: 0 }; }
  const b = D.crafteo.bases.find(x => x.n === i.base), cat = CAT[b?.st === 'Warstaff' ? 'Warstaff' : i.type] || CAT[b?.t]; if (!cat) return null;
  q.filters.type_filters = { filters: { category: { option: cat }, rarity: { option: 'nonunique' } } };
  let ls = i.lines.filter(l => ['explicit', 'crafted', 'desecrated', 'fractured'].includes(l.k)).map(l => l.t); const eq = {}, arma = i.dps > 0, min = v => ({ min: Math.floor(v * f) });
  if (arma) { const loc = /Physical Damage$|to Accuracy Rating|^Adds .* Damage$|increased Attack Speed$|to Critical Hit Chance$/i; if (ls.some(t => loc.test(t))) { eq.dps = min(i.dps); ls = ls.filter(t => !loc.test(t)); } }
  else if (i.type !== 'Jewel') { for (const [k, n, re] of [['armour', 'ar', /Armour/], ['evasion', 'ev', /Evasion/], ['es', 'es', /Energy Shield/]]) { const loc = t => re.test(t) && /^(\+?\d+ to |\d+% increased )[A-Za-z, ]+$/.test(t) && !/Recharge|while|per /i.test(t); if (i[k] > 0 && ls.some(loc) && !['Ring', 'Amulet', 'Belt', 'Quiver'].includes(i.type)) { eq[n] = min(i[k]); ls = ls.filter(t => !loc(t)); } } }
  if (Object.keys(eq).length) q.filters.equipment_filters = { filters: eq };
  // los que más valor le dan; pedir todos no encontraría nada
  const ctx = b && C.makeContext(D.crafteo, D.pesos, b, i.ilvl || 82), K = ctx ? claves(ctx, reconocer(ctx, i.lines).mods).flatMap(m => m.src || []) : [], ord = [...K.filter(t => ls.includes(t)), ...ls.filter(t => !K.includes(t))], seen = new Set();
  for (const t of ord) { const x = filtro(tr, t, f); if (x && !seen.has(x.id)) { seen.add(x.id); x.disabled = q.stats[0].filters.filter(y => !y.disabled).length >= 4; q.stats[0].filters.push(x); } }
  return { q, n: q.stats[0].filters.length };
}
export async function abrirComercio(i) {
  const r = await busqueda(i); if (!r) return false; const lg = S.prices?.league || cfg.league;
  await api('abrir', { url: 'https://www.pathofexile.com/trade2/search/poe2/' + encodeURIComponent(lg) + '?q=' + encodeURIComponent(JSON.stringify({ query: r.q, sort: { price: 'asc' } })) }); return true;
}
