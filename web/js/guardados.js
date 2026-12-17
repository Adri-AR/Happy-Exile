// Objetos que el usuario guarda (crafteados, copiados o de otra build) para probarlos cuando quiera.
import { S, h, L, api, eng, dialog, toast, fail, N } from './base.js';
const firma = i => i.base + '|' + i.rarity + '|' + i.lines.map(l => l.t).sort().join('|');
export const guardados = () => S.objetos || (S.objetos = []);
const graba = () => api('settings', { objetos: JSON.stringify(guardados()) });
/** Pide un nombre y guarda el objeto. «raw» va en el formato del juego, en inglés. */
export async function guardaObjeto(raw, nombre, luego) {
  try {
    const { item } = await eng('tryItem', { raw }), i = h('input', { value: nombre || N(item.base), maxLength: 60, style: 'width:100%' });
    const ya = guardados().find(o => firma(o.item) === firma(item)); if (ya) return toast(L('Ya lo tenías guardado como «', 'You already saved it as “') + ya.name + L('».', '”.'));
    dialog(L('Guardar objeto', 'Save item'), h('div.col', h('label', L('Nombre', 'Name'), i), h('p.tenue', L('Lo encontrarás en Equipo, y podrás probarlo en cualquiera de tus builds.', 'You will find it in Gear, and you can try it on any of your builds.'))), { buttons: [{ t: L('Guardar', 'Save'), pri: true, do: async () => { guardados().unshift({ id: Date.now().toString(36), name: i.value.trim() || N(item.base), raw, item, time: Date.now() }); S.objetos.length = Math.min(S.objetos.length, 300); try { await graba(); toast(L('Guardado. Está en Equipo.', 'Saved. It is in Gear.')); luego?.(); } catch (e) { fail(e); } } }] });
  } catch (e) { fail(e); }
}
export async function borraObjeto(o) { const i = guardados().indexOf(o); if (i < 0) return; S.objetos.splice(i, 1); await graba().catch(fail); toast(L(`He quitado «${o.name}».`, `Removed “${o.name}”.`)); }
/** Todo lo que se puede poner en un hueco sin buscar fuera: lo guardado y lo que la build tiene suelto. */
export async function opciones(slot) {
  const b = S.b, pos = new Set(b.slots.map(s => s.item).filter(Boolean)), L1 = [...guardados().map(o => ({ o, item: o.item, name: o.name, p: { raw: o.raw } })), ...b.order.filter(id => !pos.has(id)).map(id => b.items[id]).filter(Boolean).map(i => ({ item: i, name: i.title || N(i.base), id: i.id, p: { id: i.id } }))], r = [], vis = new Set();
  const puesto = b.slots.find(s => s.slot === slot)?.item, fp = puesto && firma(b.items[puesto]);
  for (const x of L1) { const f = firma(x.item); if (vis.has(f) || f === fp) continue; vis.add(f); const t = await eng('tryItem', x.p).catch(() => null), s = t?.slots.find(s => s.slot === slot); if (!s) continue;
    // si la build ya tiene ese mismo objeto, se usa ese para no duplicarlo
    const mismo = Object.values(b.items).find(i => firma(i) === f); r.push({ ...x, a: s.after, b: s.before, put: mismo ? { id: mismo.id, slot } : { ...x.p, slot } }); }
  const v = x => (x.a.DPS / Math.max(x.b.DPS, 1) - 1) + (x.a.TotalEHP / Math.max(x.b.TotalEHP, 1) - 1); return r.sort((a, b) => v(b) - v(a));
}
