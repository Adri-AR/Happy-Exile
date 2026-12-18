// Versión «solo navegador»: hace lo que en el programa de escritorio hace el servidor local.
// Todo se queda en este navegador (IndexedDB y localStorage); lo único que sale a internet son los precios y los enlaces que abres tú.
import { zlibSync, unzlibSync } from '../vendor/fflate.js';

const VERSION = '__VERSION__';
const PRECIOS = ['__PRECIOS__', 'precios/'];   // primero el sitio de precios; si falla, la carpeta propia
const ABRIBLES = new Set(['maxroll.gg', 'mobalytics.gg', 'poe.ninja', 'pobb.in', 'poe2db.tw', 'pathofexile2.com', 'pathofexile.com', 'youtube.com']);

/* ---- almacén ---- */
let dbp;
const db = () => dbp ||= new Promise((ok, no) => { const q = indexedDB.open('happyexile', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
const tx = async (modo, f) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('kv', modo), s = t.objectStore('kv'); const r = f(s); t.oncomplete = () => ok(r && 'result' in r ? r.result : undefined); t.onerror = () => no(t.error); t.onabort = () => no(t.error); }); };
const kvGet = k => tx('readonly', s => s.get(k));
const kvSet = (k, v) => tx('readwrite', s => s.put(v, k));
const kvDel = k => tx('readwrite', s => s.delete(k));
const kvAll = async pre => { const d = await db(); return new Promise((ok, no) => { const r = [], q = d.transaction('kv').objectStore('kv').openCursor(); q.onsuccess = () => { const c = q.result; if (!c) return ok(r); if (String(c.key).startsWith(pre)) r.push([String(c.key).slice(pre.length), c.value]); c.continue(); }; q.onerror = () => no(q.error); }); };

/* ---- ajustes ---- */
const ajustes = () => { try { return JSON.parse(localStorage.getItem('he:ajustes') || '{}'); } catch { return {}; } };

/* ---- códigos de Path of Building ---- */
const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };
async function decode(code) {
  let s = String(code || '').trim();
  if (s.startsWith('<?xml') || s.startsWith('<PathOfBuilding')) return { xml: s };
  const m = s.match(/^https?:\/\/pobb\.in\/(?:u\/[^/]+\/)?([\w-]+)\/?$/);
  if (m) { try { const r = await fetch('https://pobb.in/' + m[1] + '/raw'); if (!r.ok) throw 0; s = (await r.text()).trim(); } catch { throw new Error('enlace'); } }
  else if (s.includes('poe.ninja')) throw new Error('ninja');
  else if (s.startsWith('http')) throw new Error('web');
  s = s.replace(/-/g, '+').replace(/_/g, '/').replace(/[\r\n ]/g, '').replace(/=+$/, '');
  try {
    const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    const out = unzlibSync(u);
    return { xml: new TextDecoder().decode(out) };
  } catch { throw new Error('codigo'); }
}
function encode(xml) {
  return { code: b64(zlibSync(new TextEncoder().encode(xml), { level: 9 })).replace(/\+/g, '-').replace(/\//g, '_') };
}

/* ---- builds guardadas ---- */
const limpia = s => { s = String(s || '').replace(/[<>:"/\\|?*\x00-\x1f]/g, ' ').replace(/^[ .]+|[ .]+$/g, ''); s = [...s].slice(0, 80).join(''); return s || 'Sin nombre'; };
const attr = (t, k) => (t.match(new RegExp(' ' + k + '="([^"]*)"')) || [])[1] || '';
async function builds() {
  const l = (await kvAll('build:')).map(([n, v]) => { const t = (v.xml.match(/<Build [^>]*>/) || [''])[0]; return { name: n, path: n + '.xml', time: v.time, class: attr(t, 'className'), asc: attr(t, 'ascendClassName'), level: attr(t, 'level') }; });
  l.sort((a, b) => b.time - a.time);
  return { mine: l, pob: [] };
}
async function guarda(p) {
  const n = limpia(p.name);
  if (await kvGet('build:' + n) && p.over !== '1') throw new Error('existe');
  try { await kvSet('build:' + n, { xml: p.xml, time: Math.floor(Date.now() / 1000) }); } catch { throw new Error('guardar'); }
  return { name: n, path: n + '.xml' };
}
async function abre(p) { const v = await kvGet('build:' + String(p.path || '').replace(/\.xml$/i, '')); if (!v) throw new Error('archivo'); return { xml: v.xml }; }
async function borra(p) { const n = String(p.path || '').replace(/\.xml$/i, ''), v = await kvGet('build:' + n); if (!v) throw new Error('archivo'); await kvSet('papelera:' + Date.now() + ' ' + n, v); await kvDel('build:' + n); return true; }

/* ---- guías (.build) ---- */
async function guias() {
  const l = [];
  for (const [n, v] of await kvAll('guia:')) { let g = {}; try { g = JSON.parse(v.json.replace(/^\uFEFF/, '')); } catch { continue; } l.push({ name: g.Name || n, path: n, dir: 'mias', time: v.time, asc: g.Ascendancy || '', author: g.Author || '' }); }
  return l.sort((a, b) => b.time - a.time).slice(0, 60);
}
async function guia(p) { const v = await kvGet('guia:' + p.path); if (!v) throw new Error('archivo'); return { json: v.json }; }
async function guardaGuia(p) {
  try { JSON.parse(p.json); } catch { throw new Error('guia'); }
  const n = limpia(p.name);
  for (let i = 1; i < 100; i++) { const k = i === 1 ? n : `${n} (${i})`, v = await kvGet('guia:' + k); if (!v || v.json === p.json) { await kvSet('guia:' + k, { json: p.json, time: Math.floor(Date.now() / 1000) }); return { path: k }; } }
  throw new Error('guardar');
}

/* ---- precios (los prepara una tarea de GitHub cada hora; aquí solo se leen) ---- */
async function pide(nombre) {
  for (const base of PRECIOS) {
    try { const r = await fetch(base + nombre, { cache: 'no-cache' }); if (r.ok) return await r.json(); } catch { }
  }
  return null;
}
const slug = s => String(s).replace(/[^A-Za-z0-9]+/g, '-');
async function ligas() { const l = await pide('ligas.json'); if (!Array.isArray(l) || !l.length) throw new Error('red'); return l; }
async function precios(p) { const r = await pide('precios-' + slug(p.league) + '.json'); if (!r) throw new Error('precios'); return r; }

/* ---- motor ---- */
const motores = {};
class Motor {
  constructor(slot) { this.slot = slot; this.n = 0; this.pend = new Map(); this.xml = ''; this.arranca(); }
  arranca() {
    this.w = new Worker('motor-worker.js', { type: 'module', name: this.slot });
    this.listo = new Promise((ok, no) => { this.ok = ok; this.no = no; });
    this.listo.catch(() => { });
    this.w.onmessage = ev => {
      const m = ev.data;
      if (m.progreso) { dispatchEvent(new CustomEvent('motor-progreso', { detail: { slot: this.slot, ...m.progreso } })); return; }
      if (m.listo) { this.ok(); return; }
      if (m.fallo && m.id == null) { dispatchEvent(new CustomEvent('motor-progreso', { detail: { slot: this.slot, fase: 'fallo', p: 0 } })); this.no(new Error('motor')); return; }
      const q = this.pend.get(m.id); if (!q) return; this.pend.delete(m.id);
      m.fallo ? q.no(new Error(m.fallo)) : q.ok(m.out);
    };
    this.w.onerror = () => { this.no(new Error('motor')); for (const q of this.pend.values()) q.no(new Error('motor')); this.pend.clear(); this.w = null; };
  }
  async call(cmd, p) {
    if (!this.w) { this.arranca(); await this.listo; if (this.xml && cmd !== 'load' && cmd !== 'new') await this.envia('load', { xml: this.xml }); }
    await this.listo;
    const out = await this.envia(cmd, p);
    if (cmd === 'xml') { try { const v = JSON.parse(out); if (v.r && v.r.xml) this.xml = v.r.xml; } catch { } }
    return out;
  }
  envia(cmd, p) { return new Promise((ok, no) => { const id = ++this.n; this.pend.set(id, { ok, no }); this.w.postMessage({ id, cmd, p }); }); }
}
async function motor(slot, cmd, p) {
  const e = motores[slot] ||= new Motor(slot);
  const j = JSON.parse(await e.call(cmd, p));
  if (!j.ok) throw new Error(j.e);
  return j.r;
}

/* ---- entrada ---- */
export async function local(path, p = {}) {
  let m;
  if ((m = path.match(/^m\/([ab])\/(.+)$/))) return motor(m[1], m[2], p);
  switch (path) {
    case 'decode': return decode(p.code);
    case 'encode': return encode(p.xml);
    case 'builds': return builds();
    case 'save': return guarda(p);
    case 'open': return abre(p);
    case 'delete': return borra(p);
    case 'leagues': return ligas();
    case 'prices': return precios(p);
    case 'settings': {
      const s = ajustes();
      if (p && Object.keys(p).length) { Object.assign(s, p); try { localStorage.setItem('he:ajustes', JSON.stringify(s)); } catch { } }
      return { s, version: VERSION, home: 'este navegador', brusco: false, grafica: true };
    }
    case 'guias': return guias();
    case 'guia': return guia(p);
    case 'guardaguia': return guardaGuia(p);
    case 'abrir': {
      let u; try { u = new URL(p.url); } catch { throw new Error('enlace'); }
      if (u.protocol !== 'https:' || u.username || !ABRIBLES.has(u.hostname.replace(/^www\./, ''))) throw new Error('enlace');
      window.open(u.href, '_blank', 'noopener,noreferrer'); return true;
    }
    case 'actualiza': return { off: true, version: VERSION };
    case 'otra': return 1;
    case 'hello': return 'happyexile';
    default: throw new Error('ruta');
  }
}
