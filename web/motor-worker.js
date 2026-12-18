// Motor de Path of Building 2 dentro del navegador: Lua compilado a WebAssembly, en un hilo aparte para no frenar la pantalla.
import { WASI, File, Directory, PreopenDirectory, OpenFile, ConsoleStdout } from './vendor/wasi/index.js';
import { debug } from './vendor/wasi/debug.js';
import { unzipSync } from './vendor/fflate.js';
debug.enable(false);

const enc = new TextEncoder(), dec = new TextDecoder();
let x = null;

// Progreso de la carga, para la ventanita de la interfaz: fase y fracción total (0 a 1).
const avisa = (fase, p, extra) => postMessage({ progreso: { fase, p: Math.min(1, Math.max(0, p)), ...extra } });
// Fracción del arranque del motor en la que suele estar cada mensaje (medido en el navegador).
// 'restaura': la carga desde la foto guardada
const MARCAS = [[/^Loading main script/, 0.02, 'main'], [/^Loading passive tree data/, 0.21, 'arbol'], [/^Processing tree/, 0.23, 'arbol'], [/^minionTypes/, 0.43, 'unicos'], [/^Uniques loaded/, 0.80, 'raros'], [/^Rares loaded/, 0.89, 'fin']];

/** Baja un archivo del motor; se guarda en la caché del navegador y solo se vuelve a bajar si cambia la versión. */
async function trae(url, version, cuenta) {
  let cache = null;
  try { cache = await caches.open('happyexile-motor-' + version); const hit = await cache.match(url); if (hit) return { b: new Uint8Array(await hit.arrayBuffer()), cache: true }; } catch { }
  const r = await fetch(url);
  if (!r.ok) throw new Error('No se pudo bajar ' + url);
  let b;
  if (r.body && r.body.getReader) {
    const rd = r.body.getReader(), partes = []; let n = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; partes.push(value); n += value.length; cuenta(value.length); }
    b = new Uint8Array(n); let o = 0; for (const x of partes) { b.set(x, o); o += x.length; }
  } else { b = new Uint8Array(await r.arrayBuffer()); cuenta(b.length); }
  try { if (cache) { for (const k of await caches.keys()) if (k.startsWith('happyexile-motor-') && k !== 'happyexile-motor-' + version) await caches.delete(k); await cache.put(url, new Response(b)); } } catch { }
  return { b, cache: false };
}

async function arranca() {
  avisa('inicio', 0);
  const ver = await (await fetch('motor/version.json', { cache: 'no-cache' })).json();
  const total = (ver.tam?.wasm || 800000) + (ver.tam?.zip || 7000000);
  let bajado = 0, ultimo = 0;
  const cuenta = n => { bajado += n; const t = Date.now(); if (t - ultimo > 120) { ultimo = t; avisa('baja', 0.4 * bajado / total, { mb: bajado / 1048576, de: total / 1048576 }); } };
  const [w, z] = await Promise.all([trae('motor/motor.wasm', ver.v, cuenta), trae('motor/motor-fs.zip', ver.v, cuenta)]);
  // si ya estaba guardado, la descarga no cuenta y el arranque ocupa casi toda la barra
  const base = w.cache && z.cache ? 0.08 : 0.45, ini = base - (w.cache && z.cache ? 0.08 : 0.05);
  avisa('abre', ini);
  const files = unzipSync(z.b);
  const root = new Map();
  for (const [p, d] of Object.entries(files)) {
    const parts = p.split('/'); let dir = root;
    for (const s of parts.slice(0, -1)) { if (!dir.has(s)) dir.set(s, new Directory(new Map())); dir = dir.get(s).contents; }
    if (parts.at(-1)) dir.set(parts.at(-1), new File(d));
  }
  const err = ConsoleStdout.lineBuffered(l => { for (const [re, f, fase] of MARCAS) if (re.test(l)) { avisa(fase, base + (1 - base) * f, { base }); break; } });
  const nuevo = async () => {
    const wasi = new WASI([], [], [new OpenFile(new File([])), ConsoleStdout.lineBuffered(() => { }), err, new PreopenDirectory('/', root)]);
    const { instance } = await WebAssembly.instantiate(w.b, { wasi_snapshot_preview1: wasi.wasiImport });
    return { wasi, instance };
  };
  // 1. Si hay una «foto» del motor ya arrancado (de una visita anterior), se restaura: mucho más rápido.
  if (await restaura(ver.v, nuevo, base)) { avisa('listo', 1); postMessage({ listo: true }); return; }
  // 2. Si no, arranque normal
  const { wasi, instance } = await nuevo();
  wasi.initialize(instance);
  x = instance.exports;
  avisa('main', base, { base });
  const r = x.he_init();
  if (r !== 0) { const p = x.he_result(), b = new Uint8Array(x.memory.buffer); let e = p; while (b[e]) e++; throw new Error('motor: ' + dec.decode(b.slice(p, e))); }
  guardaFoto(ver.v);
  avisa('listo', 1);
  postMessage({ listo: true });
}

/* ---- foto del motor ya arrancado ----
   Tras el primer arranque se copia la memoria del motor y otro hilo la comprime y la guarda en la caché del navegador
   (unos 70 MB, se borra sola al cambiar de versión). Las siguientes visitas la restauran en vez de arrancar desde cero.
   No se hace en equipos con poca memoria, y si algo falla se borra y se arranca como siempre. */
const FOTO = 'motor/foto-motor';
const puedeFoto = () => typeof CompressionStream === 'function' && typeof DecompressionStream === 'function' && typeof caches === 'object' && !((navigator.deviceMemory || 8) < 4);
async function restaura(v, nuevo, base) {
  if (!puedeFoto()) return false;
  let cache, r;
  try { cache = await caches.open('happyexile-motor-' + v); r = await cache.match(FOTO); } catch { return false; }
  if (!r || !r.body) return false;
  try {
    const tam = +r.headers.get('x-memoria');
    if (!tam) throw new Error('foto sin tamaño');
    const { wasi, instance } = await nuevo();
    const mem = instance.exports.memory, falta = tam - mem.buffer.byteLength;
    if (falta > 0) mem.grow(Math.ceil(falta / 65536));
    avisa('restaura', base);
    const rd = r.body.pipeThrough(new DecompressionStream('gzip')).getReader();
    let o = 0, ultimo = 0;
    for (;;) {
      const { done, value } = await rd.read(); if (done) break;
      if (o + value.length > mem.buffer.byteLength) throw new Error('foto más grande que la memoria');
      new Uint8Array(mem.buffer).set(value, o); o += value.length;
      const t = Date.now(); if (t - ultimo > 100) { ultimo = t; avisa('restaura', base + (1 - base) * o / tam); }
    }
    if (o !== tam) throw new Error('foto incompleta');
    wasi.inst = instance; x = instance.exports;
    const p = JSON.parse(llama('ping'));
    if (!p.ok) throw new Error('foto no responde');
    return true;
  } catch (e) {
    x = null;
    try { await cache.delete(FOTO); } catch { }
    return false;
  }
}
function guardaFoto(v) {
  if (!puedeFoto() || self.name !== 'a') return;
  try {
    const copia = new Uint8Array(x.memory.buffer).slice();
    const h = new Worker(new URL('foto-worker.js', import.meta.url));
    h.onmessage = h.onerror = () => h.terminate();
    h.postMessage({ v, mem: copia.buffer }, [copia.buffer]);
  } catch { }
}

function llama(cmd, p) {
  const a = enc.encode(JSON.stringify({ cmd, p: p || {} }));
  const ptr = x.he_buffer(a.length);
  new Uint8Array(x.memory.buffer).set(a, ptr);
  const n = x.he_call();
  const o = x.he_result();
  return dec.decode(new Uint8Array(x.memory.buffer).slice(o, o + (n < 0 ? 0 : n)));
}

const lista = arranca().catch(e => { postMessage({ fallo: String(e && e.message || e) }); throw e; });
onmessage = async ev => {
  const { id, cmd, p } = ev.data;
  try { await lista; postMessage({ id, out: llama(cmd, p) }); }
  catch (e) { postMessage({ id, fallo: String(e && e.message || e) }); }
};
