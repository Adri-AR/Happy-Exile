// Motor de Path of Building 2 dentro del navegador: Lua compilado a WebAssembly, en un hilo aparte para no frenar la pantalla.
import { WASI, File, Directory, PreopenDirectory, OpenFile, ConsoleStdout } from './vendor/wasi/index.js';
import { debug } from './vendor/wasi/debug.js';
import { unzipSync } from './vendor/fflate.js';
debug.enable(false);

const enc = new TextEncoder(), dec = new TextDecoder();
let x = null;

/** Baja un archivo del motor; se guarda en la caché del navegador y solo se vuelve a bajar si cambia la versión. */
async function trae(url, version) {
  let cache = null;
  try { cache = await caches.open('happyexile-motor-' + version); const hit = await cache.match(url); if (hit) return new Uint8Array(await hit.arrayBuffer()); } catch { }
  const r = await fetch(url);
  if (!r.ok) throw new Error('No se pudo bajar ' + url);
  const b = new Uint8Array(await r.arrayBuffer());
  try { if (cache) { for (const k of await caches.keys()) if (k.startsWith('happyexile-motor-') && k !== 'happyexile-motor-' + version) await caches.delete(k); await cache.put(url, new Response(b)); } } catch { }
  return b;
}

async function arranca() {
  postMessage({ estado: 'Bajando el motor…' });
  const ver = await (await fetch('motor/version.json', { cache: 'no-cache' })).json();
  const [wasm, zip] = await Promise.all([trae('motor/motor.wasm', ver.v), trae('motor/motor-fs.zip', ver.v)]);
  postMessage({ estado: 'Preparando el motor…' });
  const files = unzipSync(zip);
  const root = new Map();
  for (const [p, d] of Object.entries(files)) {
    const parts = p.split('/'); let dir = root;
    for (const s of parts.slice(0, -1)) { if (!dir.has(s)) dir.set(s, new Directory(new Map())); dir = dir.get(s).contents; }
    if (parts.at(-1)) dir.set(parts.at(-1), new File(d));
  }
  const wasi = new WASI([], [], [new OpenFile(new File([])), ConsoleStdout.lineBuffered(() => { }), ConsoleStdout.lineBuffered(() => { }), new PreopenDirectory('/', root)]);
  const { instance } = await WebAssembly.instantiate(wasm, { wasi_snapshot_preview1: wasi.wasiImport });
  wasi.initialize(instance);
  x = instance.exports;
  const r = x.he_init();
  if (r !== 0) { const p = x.he_result(), b = new Uint8Array(x.memory.buffer); let e = p; while (b[e]) e++; throw new Error('motor: ' + dec.decode(b.slice(p, e))); }
  postMessage({ listo: true });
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
