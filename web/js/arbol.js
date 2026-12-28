import { fill, $, h, L, S, D, cfg, nf, pct, M, N, eng, fail, deltas, toast, dialog } from './base.js';
import { act, go } from './app.js';
import { claseUrl } from './visual.js';
const R = { Normal: 46, Notable: 68, Keystone: 98, Socket: 68, AscendClassStart: 60, ClassStart: 0 };
const SETC = ['', '#ff3b50', '#33ff77', '#40a0ff'], SETNOM = ['', 'rojo', 'verde', 'azul'];
const CATC = c => c < 0 ? '#9aa4c0' : c === 0 ? '#f0b452' : SETC[c];
const CATN2 = c => c < 0 ? '–' : c === 0 ? 'N' : ['', 'I', 'II', 'III'][c];
const CATN = c => c < 0 ? L('nada', 'none') : c === 0 ? L('normal', 'normal') : ['', 'I', 'II', 'III'][c];
const FR = { Normal: ['PSSkillFrame', 'PSSkillFrameHighlighted', 'PSSkillFrameActive'], Notable: ['NotableFrameUnallocated', 'NotableFrameCanAllocate', 'NotableFrameAllocated'], Keystone: ['KeystoneFrameUnallocated', 'KeystoneFrameCanAllocate', 'KeystoneFrameAllocated'], Socket: ['JewelFrameUnallocated', 'JewelFrameCanAllocate', 'JewelFrameAllocated'] };
const img = {}; const load = n => img[n] || (img[n] = new Promise((ok, no) => { const i = new Image(); i.onload = () => { img[n + '!'] = i; ok(i); }; i.onerror = no; i.src = 'img/' + n; }));
let cam = null;
// La ascendencia se dibuja en el hueco central del árbol (como en el juego), dentro de este radio.
const HUECO = 1330;
/** Copia de los nodos y uniones con la ascendencia elegida movida y encogida al centro. */
/** Ascendencias que cambian a otra (la Abyssal Lich usa los nodos de la Lich): nombre de la que aporta los nodos. */
const base = (T, a) => { if (!T._rep) { T._rep = {}; for (const c of T.classes) for (const x of c.asc) if (x.rep) T._rep[x.name] = x.rep; } return T._rep[a] || a; };
/** Pone a esos nodos el nombre, efecto e icono de la ascendencia elegida. */
function variante(T, asc) { for (const n of T.nodes) if (n.ov) { n.o0 = n.o0 || { n: n.n, s: n.s, c: n.c }; const o = n.ov[asc] || n.o0; n.n = o.n; n.s = o.s; n.c = o.c; } }
function colocar(T, asc) {
  variante(T, asc); const ba = base(T, asc);
  const ns = T.nodes.filter(n => n.a === ba);
  if (!asc || !ns.length) return { V: T.nodes, E: T.edges, M: D.nodo, k: 1 };
  let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const n of ns) { a = Math.min(a, n.x); b = Math.min(b, n.y); c = Math.max(c, n.x); d = Math.max(d, n.y); }
  const cx = (a + c) / 2, cy = (b + d) / 2, rad = Math.max(...ns.map(n => Math.hypot(n.x - cx, n.y - cy))) + 90, k = Math.min(1, HUECO / rad);
  const tx = x => (x - cx) * k, ty = y => (y - cy) * k;
  const M = new Map(D.nodo), V = T.nodes.map(n => { if (n.a !== ba) return n; const m = { ...n, x: tx(n.x), y: ty(n.y), dentro: true }; M.set(n.i, m); return m; });
  const E = T.edges.map(e => e.length > 2 && M.get(e[0])?.dentro && M.get(e[1])?.dentro ? [e[0], e[1], tx(e[2]), ty(e[3])] : e);
  return { V, E, M, k };
}
// colores del tema, leídos una vez
let pal = {}; addEventListener('tema', () => { pal = {}; });
const co = (k, d) => pal[k] ||= getComputedStyle(document.documentElement).getPropertyValue('--' + k).trim() || d;
export const ATTR = [['Fuerza', 'Strength'], ['Destreza', 'Dexterity'], ['Inteligencia', 'Intelligence']];

export function arbol(root) {
  root.className = 'vista llena';
  const T = D.arbol, cv = h('canvas', { id: 'lienzo', tabIndex: 0, 'aria-label': L('Árbol de pasivas', 'Passive tree') }), cx = cv.getContext('2d');
  const asa = h('button.asa.solomovil', { 'aria-expanded': 'false', onclick: () => { const p = root.classList.toggle('plegado'); asa.setAttribute('aria-expanded', String(!p)); } }), info = h('div'), sug = h('div'), globo = h('div.globo', { hidden: true });
  const find = h('input', { type: 'search', placeholder: L('Buscar nodo o estadística', 'Search node or stat'), style: 'width:100%', oninput: () => { const q = find.value.trim().toLowerCase(); match = q.length > 1 ? new Set(G.V.filter(n => vis(n) && (n.n + ' ' + n.s.join(' ') + ' ' + n.s.map(M).join(' ')).toLowerCase().includes(q)).map(n => n.i)) : null; count.textContent = match ? L(`${match.size} nodos resaltados`, `${match.size} nodes highlighted`) : ''; paint(); } });
  const count = h('div.tenue.mini');
  let vista = 'cambios', flt = S.difFlt || 'todos', modo = S.modoSet || 0, sets = {}, osets = {}, diff = new Map(), match = null, hot = null, path = new Set(), deps = new Set(), alloc = new Set(), granted = new Set(), over = {}, other = null, hi = new Set(), pins = {};
  if (matchMedia('(max-width: 760px)').matches) root.classList.add('plegado');
  fill(root, cv, h('div.sobre.izq', asa, info, find, count, sug), h('div.sobre.der.fila', h('button', { onclick: () => zoom(1.35), 'aria-label': L('Acercar', 'Zoom in') }, '+'), h('button', { onclick: () => zoom(1 / 1.35), 'aria-label': L('Alejar', 'Zoom out') }, '−'), h('button', { onclick: () => center() }, L('Mi árbol', 'My tree')), h('button', { onclick: () => centerAsc() }, L('Ascendencia', 'Ascendancy'))), globo);
  const vis = n => !n.a || n.a === base(T, S.b.asc) || alloc.has(n.i);
  let G = colocar(T, S.b.asc), Gasc = S.b.asc;
  const nodo = i => G.M.get(i);
  const size = () => { const r = root.getBoundingClientRect(), k = devicePixelRatio || 1; cv.width = r.width * k; cv.height = r.height * k; paint(); };
  const bounds = ns => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const n of ns) { a = Math.min(a, n.x); b = Math.min(b, n.y); c = Math.max(c, n.x); d = Math.max(d, n.y); } return [a, b, c, d]; };
  const fit = (ns, pad = 900) => { if (!ns.length) return; const [a, b, c, d] = bounds(ns), r = root.getBoundingClientRect(), movil = r.width < 760, panel = movil && !root.classList.contains('plegado'), w = movil ? r.width : Math.max(300, r.width - 340), alto = panel ? r.height * .52 : r.height; const z = Math.min(w / (c - a + pad * 2), alto / (d - b + pad * 2), .35); cam = { x: (a + c) / 2 - (movil ? 0 : 170 / z), y: (b + d) / 2 + (panel ? r.height * .22 / z : 0), z }; paint(); };
  const center = () => { const ns = [...alloc].map(nodo).filter(n => n && !n.a); const st = nodo(T.classes.find(c => c.id === S.b.classId)?.start); fit(ns.length > 3 ? ns : [st], ns.length > 3 ? 900 : 2600); };
  const centerAsc = () => { const ns = G.V.filter(n => n.dentro); if (!ns.length) { fit([{ x: -HUECO, y: -HUECO }, { x: HUECO, y: HUECO }], 200); return toast(L('Elige antes una ascendencia en el panel de la izquierda.', 'Pick an ascendancy first in the left panel.')); } fit(ns, 260); };
  const zoom = (f, px, py) => { const r = cv.getBoundingClientRect(); px ??= r.width / 2; py ??= r.height / 2; const wx = cam.x + (px - r.width / 2) / cam.z, wy = cam.y + (py - r.height / 2) / cam.z; cam.z = Math.max(.012, Math.min(1.2, cam.z * f)); cam.x = wx - (px - r.width / 2) / cam.z; cam.y = wy - (py - r.height / 2) / cam.z; paint(); };
  let raf; const paint = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); };
  function draw() {
    if (!cam || !cv.width) return; const k = devicePixelRatio || 1, W = cv.width, H = cv.height, z = cam.z * k;
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = co('arbol', '#131927'); cx.fillRect(0, 0, W, H);
    cx.setTransform(z, 0, 0, z, W / 2 - cam.x * z, H / 2 - cam.y * z);
    const x0 = cam.x - W / 2 / z - 200, x1 = cam.x + W / 2 / z + 200, y0 = cam.y - H / 2 / z - 200, y1 = cam.y + H / 2 / z + 200, inV = n => n.x > x0 && n.x < x1 && n.y > y0 && n.y < y1;
    const far = cam.z < .055, lw = Math.max(9, 1.3 / cam.z);
    // círculo central de la ascendencia, con su nombre
    cx.fillStyle = co('mesa', '#27314a'); cx.globalAlpha = .6; cx.beginPath(); cx.arc(0, 0, HUECO + 40, 0, 7); cx.fill();
    const art = S.b.asc && img[claseUrl(S.b.asc).slice(4) + '!'];
    if (S.b.asc && !art) load(claseUrl(S.b.asc).slice(4)).then(paint).catch(() => { });
    if (art) { cx.save(); cx.beginPath(); cx.arc(0, 0, HUECO + 40, 0, 7); cx.clip(); cx.globalAlpha = .38; cx.drawImage(art, -HUECO - 40, -HUECO - 40, (HUECO + 40) * 2, (HUECO + 40) * 2); cx.restore(); cx.beginPath(); cx.arc(0, 0, HUECO + 40, 0, 7); }
    cx.strokeStyle = co('farol', '#f0b452'); cx.lineWidth = Math.max(8, 1.5 / cam.z); cx.globalAlpha = .45; cx.stroke(); cx.globalAlpha = 1;
    if (cam.z > .025) { cx.fillStyle = '#f6e7c4'; cx.shadowColor = '#000c'; cx.shadowBlur = 8; cx.textAlign = 'center'; cx.textBaseline = 'middle'; const fs = Math.max(80, 15 / cam.z); cx.font = `700 ${fs}px Alegreya, serif`; cx.globalAlpha = .9;
      if (S.b.asc) cx.fillText(`${N(S.b.asc)} · ${S.b.points.asc}/8`, 0, -HUECO - 40 - fs * .9); else cx.fillText(L('Elige tu ascendencia en el panel', 'Pick your ascendancy in the panel'), 0, 0); cx.globalAlpha = 1; cx.shadowBlur = 0; }
    const styles = [[co('rama', '#4a587c'), lw], ['#f0b452', lw * 1.7], ['#ffe2a6', lw * 1.7], ['#f08a76', lw * 1.7], ['#8fa6e0', lw * 1.5], ...[1, 2, 3].map(i => [SETC[i], lw * 1.9]), ...[0, 1, 2, 3].map(i => [CATC(i), lw * 1.6])], P = styles.map(() => new Path2D());
    for (const e of G.E) {
      const a = nodo(e[0]), b = nodo(e[1]); if (!vis(a) || !vis(b) || (!inV(a) && !inV(b))) continue;
      const A = alloc.has(a.i), B = alloc.has(b.i); let s = 0;
      if (A && B) s = deps.has(a.i) && deps.has(b.i) ? 3 : (sets[a.i] || sets[b.i]) && !a.a ? 4 + Math.max(sets[a.i] || 0, sets[b.i] || 0) : 1; else if ((path.has(a.i) || A) && (path.has(b.i) || B) && (path.has(a.i) || path.has(b.i))) s = modo && !a.a ? 4 + modo : 2;
      const p = P[s];
      if (e.length > 2) { const r = Math.hypot(a.x - e[2], a.y - e[3]); let t0 = Math.atan2(a.y - e[3], a.x - e[2]), t1 = Math.atan2(b.y - e[3], b.x - e[2]), d = t1 - t0; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; p.moveTo(a.x, a.y); p.arc(e[2], e[3], r, t0, t0 + d, d < 0); }
      else { p.moveTo(a.x, a.y); p.lineTo(b.x, b.y); }
    }
    styles.forEach(([c, w], i) => { cx.strokeStyle = c; cx.lineWidth = w; if (i >= 8) cx.setLineDash([w * 2.2, w * 1.6]); cx.stroke(P[i]); if (i >= 8) cx.setLineDash([]); });
    const sk = img['skills.webp!'], fr = img['frame.webp!'], I = T.sprites.icons;
    const marks = [];
    for (const n of G.V) {
      if (!R[n.t] || !vis(n) || !inV(n)) continue;
      const on = alloc.has(n.i), can = path.has(n.i), r = R[n.t] * (n.a && n.t === 'Notable' ? 1.15 : 1) * (n.dentro ? Math.max(.85, G.k) : 1), dim = (match && !match.has(n.i)) || (other && vista === 'cambios' && flt !== 'todos' && !(diff.get(n.i)?.k === flt));
      cx.globalAlpha = dim ? .22 : 1;
      if (far || !sk) { cx.fillStyle = on ? '#f0b452' : can ? '#ffe2a6' : diff.has(n.i) ? '#d9e2ff' : n.t === 'Normal' ? co('nudo', '#5b6a90') : co('nudo2', '#8c9cc6'); cx.beginPath(); cx.arc(n.x, n.y, r * (n.t === 'Normal' ? .8 : 1), 0, 7); cx.fill(); }
      else {
        const ic = I[(over[n.i]?.icon) || n.c]; if (!on && !can) cx.globalAlpha *= .62;
        if (ic && n.t !== 'Socket') { cx.save(); cx.beginPath(); cx.arc(n.x, n.y, r * .8, 0, 7); cx.clip(); cx.drawImage(sk, ic[1], ic[2], ic[3], ic[4], n.x - r * .8, n.y - r * .8, r * 1.6, r * 1.6); cx.restore(); }
        cx.globalAlpha = dim ? .22 : 1; const f = I[(FR[n.t] || FR.Normal)[on ? 2 : can ? 1 : 0]]; if (f) { const g = n.t === 'Keystone' ? 1.28 : 1.22; cx.drawImage(fr, f[1], f[2], f[3], f[4], n.x - r * g, n.y - r * g, r * g * 2, r * g * 2); }
      }
      cx.globalAlpha = 1;
      const ring = deps.has(n.i) ? '#f08a76' : sets[n.i] && on ? SETC[sets[n.i]] : can && modo && !n.a ? SETC[modo] : match?.has(n.i) ? '#86d3a1' : hi.has(n.i) ? '#ffffff' : null;
      if (ring) { cx.strokeStyle = ring; cx.lineWidth = Math.max(10, 2.6 / cam.z); cx.beginPath(); cx.arc(n.x, n.y, r * 1.35 + 2 / cam.z, 0, 7); cx.stroke(); }
      const d = diff.get(n.i);
      if (d && vista === 'cambios' && (flt === 'todos' || d.k === flt)) marks.push(() => {
        const u = 1 / cam.z, rr = r * 1.5 + 3 * u, cur = S.difCur === n.i, col = d.k === 'q' ? '#c9d0e8' : CATC(d.b), br = Math.max(r * .62, 8 * u), bx = n.x + rr * .72, by = n.y - rr * .72;
        cx.lineWidth = Math.max(10, 2.6 * u); cx.strokeStyle = col; cx.setLineDash(d.k === 'p' || d.k === 'q' ? [r * .45, r * .35] : []); cx.beginPath(); cx.arc(n.x, n.y, rr, 0, 7); cx.stroke(); cx.setLineDash([]);
        if (cur) { cx.strokeStyle = '#ffffff'; cx.lineWidth = Math.max(16, 4 * u); cx.beginPath(); cx.arc(n.x, n.y, rr + 22 * u, 0, 7); cx.stroke(); }
        cx.font = `700 ${br * 1.5}px sans-serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
        if (d.k === 'm') { const t = CATN2(d.a) + ' → ' + CATN2(d.b), w = br * (t.length * .9 + 1.6); cx.fillStyle = '#12122a'; cx.strokeStyle = col; cx.lineWidth = Math.max(8, 2 * u); cx.beginPath(); cx.roundRect(n.x - w / 2, n.y - rr - br * 2.6, w, br * 1.9, br); cx.fill(); cx.stroke(); cx.fillStyle = col; cx.font = `700 ${br * 1.25}px sans-serif`; cx.fillText(t, n.x, n.y - rr - br * 1.65); }
        else { cx.fillStyle = d.k === 'q' ? '#12122a' : col; cx.strokeStyle = col; cx.lineWidth = Math.max(8, 2 * u); cx.beginPath(); cx.arc(bx, by, br, 0, 7); cx.fill(); cx.stroke(); cx.fillStyle = d.k === 'q' ? col : '#12122a'; cx.fillText(d.k === 'q' ? '−' : '+', bx, by + br * .08); }
      });
    }
    cx.globalAlpha = 1; for (const f of marks) f();
  }
  const at = e => { const r = cv.getBoundingClientRect(), wx = cam.x + (e.clientX - r.left - r.width / 2) / cam.z, wy = cam.y + (e.clientY - r.top - r.height / 2) / cam.z; let b = null, bd = 1e9; for (const n of G.V) { if (!R[n.t] || !vis(n)) continue; const d = Math.hypot(n.x - wx, n.y - wy), lim = Math.max(R[n.t] * 1.1, 7 / cam.z); if (d < lim && d < bd) { bd = d; b = n; } } return b; };
  let seq = 0, tm;
  const tip = (n, e, tactil) => {
    if (!n) { globo.hidden = true; return; }
    const o = over[n.i], sd = o?.sd?.length ? o.sd : n.s;
    const body = h('div.tenue', L('Calculando…', 'Calculating…'));
    fill(globo, h('h3', o?.n || n.n, n.t === 'Keystone' && h('span.mini.ojo', L(' clave', ' keystone'))), sd.map(s => h('p', M(s))), n.o && !o ? h('p.tenue', L('Al pulsar eliges una opción.', 'Click to choose an option.')) : null, tactil ? h('p.ojo.mini', alloc.has(n.i) ? L('Toca otra vez para quitarlo.', 'Tap again to remove it.') : L('Toca otra vez para cogerlo.', 'Tap again to take it.')) : null, h('hr', { style: 'border:0;border-top:1px solid var(--linea)' }), body);
    globo.hidden = false; place(e); const my = ++seq; clearTimeout(tm);
    tm = setTimeout(async () => { try { const r = await eng('nodeInfo', { id: n.i, delta: true, mode: modo }); if (my !== seq) return; path = new Set(r.path); deps = new Set(r.deps); paint();
      body.className = ''; fill(body, ...(r.alloc ? [h('p.baja', L(`Quitarlo libera ${r.deps.length} ${r.deps.length === 1 ? 'punto' : 'puntos'}`, `Removing it frees ${r.deps.length} ${r.deps.length === 1 ? 'point' : 'points'}`))] : r.path.length ? [h('p.ojo', L(`Cuesta ${r.path.length} ${r.path.length === 1 ? 'punto' : 'puntos'}`, `Costs ${r.path.length} ${r.path.length === 1 ? 'point' : 'points'}`))] : [h('p.tenue', granted.has(n.i) ? L('Lo da un objeto.', 'Granted by an item.') : L('No se puede llegar desde aquí.', 'Cannot be reached from here.'))]), r.after ? deltas(r.before, r.after, 8) : ''); place(e); } catch { } }, 70);
  };
  const place = e => { const g = globo.getBoundingClientRect(); globo.style.left = Math.max(8, Math.min(e.clientX + 18, innerWidth - g.width - 12)) + 'px'; globo.style.top = Math.max(8, Math.min(e.clientY + 18, innerHeight - g.height - 12)) + 'px'; };
  let drag = null, toque = null;
  const dedos = new Map(); let pinza = null;
  cv.onpointerdown = e => {
    dedos.set(e.pointerId, { x: e.clientX, y: e.clientY }); cv.setPointerCapture(e.pointerId);
    if (dedos.size === 2) { const [a, b] = [...dedos.values()]; pinza = { d: Math.hypot(a.x - b.x, a.y - b.y), z: cam.z }; drag = null; globo.hidden = true; return; }
    drag = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, m: false };
  };
  cv.onpointermove = e => {
    if (dedos.has(e.pointerId)) dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinza && dedos.size === 2) { const [a, b] = [...dedos.values()], r = cv.getBoundingClientRect(), d = Math.hypot(a.x - b.x, a.y - b.y); zoom(pinza.z * d / pinza.d / cam.z, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top); return; }
    if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (drag.m || Math.hypot(dx, dy) > (e.pointerType === 'touch' ? 10 : 5)) { drag.m = true; cv.classList.add('ag'); cam.x = drag.cx - dx / cam.z; cam.y = drag.cy - dy / cam.z; globo.hidden = true; paint(); } return; }
    if (e.pointerType === 'touch') return;
    const n = at(e); if (n !== hot) { hot = n; seq++; path = new Set(); deps = new Set(); cv.classList.toggle('nodo', !!n); paint(); tip(n, e); } else if (n) place(e);
  };
  cv.onpointerup = e => {
    dedos.delete(e.pointerId); if (pinza) { if (dedos.size < 2) pinza = null; drag = null; return; }
    const d = drag; drag = null; cv.classList.remove('ag'); if (!d || d.m) return;
    const n = at(e);
    if (e.pointerType === 'touch') {
      // en pantallas táctiles: el primer toque enseña qué hace; el segundo, sobre el mismo, lo coge o lo quita
      if (n && toque === n) { toque = null; hot = null; click(n); return; }
      toque = n; hot = n; seq++; path = new Set(); deps = new Set(); paint(); tip(n, e, true); return;
    }
    if (n) click(n);
  };
  cv.onpointercancel = e => { dedos.delete(e.pointerId); pinza = null; drag = null; };
  cv.onpointerleave = e => { if (e.pointerType === 'touch') return; hot = null; seq++; globo.hidden = true; path = new Set(); deps = new Set(); paint(); };
  cv.addEventListener('wheel', e => { e.preventDefault(); const r = cv.getBoundingClientRect(); zoom(Math.exp(-e.deltaY * .0013), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  async function click(n) {
    if (vista === 'otro') return;
    if (S.busy) return; globo.hidden = true;
    if (n.at || (n.mv && n.o)) {
      const opts = n.o.map((o, i) => ({ o, i })).filter(({ o }) => !o.u || o.u.some(u => alloc.has(u)));
      const { close } = dialog(L('Elige qué te da este nodo', 'Choose what this node gives'), h('div.col', opts.map(({ o, i }) => h('button', { style: 'text-align:left', onclick: () => { close(); act('node', n.at ? { id: n.i, attr: i + 1, mode: modo } : { id: n.i, variant: o.e, mode: modo }); } }, h('b', n.at ? M(o.s[0] || o.n) : o.n), n.at ? null : h('div.mini', o.s.map(s => h('div', M(s)))))), alloc.has(n.i) ? h('button.li', { onclick: () => { close(); act('node', { id: n.i }); } }, L('Quitar este nodo', 'Remove this node')) : null)); return;
    }
    const before = S.b; const r = await act('node', { id: n.i, mode: modo }); if (r && r !== before && before.points.used - r.points.used > 5) toast(L(`Has quitado ${before.points.used - r.points.used} puntos. Puedes deshacerlo con Ctrl+Z.`, `You removed ${before.points.used - r.points.used} points. Undo with Ctrl+Z.`));
  }
  const suggest = async goal => {
    fill(sug, h('p.tenue', L('Buscando…', 'Searching…')));
    try { const r = await eng('suggestNodes', { goal, depth: 8 }); hi = new Set(r.list.map(x => x.id)); paint();
      fill(sug, h('p.mini.tenue', { style: 'margin-top:8px' }, L('Los que más dan por punto gastado, a 8 puntos o menos:', 'Best value per point spent, within 8 points:')), r.list.length ? h('div.lista', { style: 'max-height:38vh' }, r.list.map(x => h('button', { style: 'grid-template-columns:1fr auto', onclick: async () => { await act('node', { id: x.id }); suggest(goal); }, onmouseenter: () => { const n = nodo(x.id); eng('nodeInfo', { id: x.id }).then(r => { path = new Set(r.path); paint(); }); if (cam.z < .05) cam.z = .09; cam.x = n.x - 170 / cam.z; cam.y = n.y; paint(); } }, h('span', x.name, h('small', L(`${x.cost} puntos`, `${x.cost} points`))), h('b.sube', '+' + pct(goal === 'def' ? x.ehp : x.dps))))) : h('p', L('No hay nada cerca que mejore eso.', 'Nothing nearby improves that.'))); } catch (e) { fail(e); }
  };
  // Apartado de ascendencia: elegirla, ver puntos y qué nodos te dan más
  let ascSug = null, ascRev = NaN;
  const panelDif = () => {
    const lista = [...diff].map(([i, d]) => ({ n: D.nodo.get(i), ...d })).filter(x => x.n);
    if (S.difCur && !diff.has(S.difCur)) S.difCur = null;
    const quitar = lista.filter(x => x.a >= 0 && x.b < 0), poner = lista.filter(x => x.a < 0 && x.b >= 0), mover = lista.filter(x => x.a >= 0 && x.b >= 0);
    const ver = ns => { const q = ns.map(x => x.n); hi = new Set(q.map(x => x.i)); const m = bounds(q); fit(q.length > 1 ? q : [{ x: q[0].x - 500, y: q[0].y - 500 }, { x: q[0].x + 500, y: q[0].y + 500 }], 260); update(); };
    const igualar = () => {
      const rm = [...quitar, ...mover].map(x => x.n.i), add = [...poner, ...mover].map(x => ({ id: x.n.i, mode: x.b }));
      dialog(L('Igualar mi árbol', 'Match my tree'), h('div.col', h('p', L(`Voy a quitar ${quitar.length} nodos, cambiar de sitio ${mover.length} y añadir ${poner.length}.`, `I will remove ${quitar.length} nodes, move ${mover.length} and add ${poner.length}.`)), h('p.mini.tenue', L('Es un solo paso: puedes deshacerlo con Deshacer. Si algún nodo no se puede coger (por ejemplo por faltar puntos o por otra ascendencia), se queda como está.', 'It is a single step: you can undo it. Any node that cannot be taken stays as it is.'))), { buttons: [{ t: L('Igualar', 'Match'), pri: true, do: async () => { await act('applyTree', { rm, add }); } }] });
    };
    if (!lista.length) return h('div.panel.mini', { style: 'margin-bottom:10px' }, L('Los dos árboles son iguales, también en los juegos de armas.', 'Both trees are the same, weapon sets included.'));
    const cnt = { todos: lista.length, q: quitar.length, p: poner.length, m: mover.length };
    if (!(S.difFlt in { todos: 1, q: 1, p: 1, m: 1 })) S.difFlt = 'todos';
    const activos = () => lista.filter(x => (S.difFlt || 'todos') === 'todos' || x.k === S.difFlt).sort((u, v) => u.n.x - v.n.x || u.n.y - v.n.y);
    const ir = n => { fit([{ x: n.x - 600, y: n.y - 600 }, { x: n.x + 600, y: n.y + 600 }], 200); update(); };
    const sig = () => { const l = activos(); if (!l.length) return; const k = l.findIndex(x => x.n.i === S.difCur); const x = l[(k + 1) % l.length]; S.difCur = x.n.i; ir(x.n); };
    const btn = (k, ico, txt) => h('button.mini', { role: 'radio', 'aria-checked': String((S.difFlt || 'todos') === k), style: `display:flex;justify-content:space-between;align-items:center;width:100%;padding:7px 10px;margin:4px 0;${(S.difFlt || 'todos') === k ? 'border:2px solid var(--fill-accent)' : ''}`, onclick: () => { S.difFlt = k; S.difCur = null; const q = lista.filter(x => k === 'todos' || x.k === k).map(x => x.n); if (q.length) fit(q.length > 1 ? q : [{ x: q[0].x - 500, y: q[0].y - 500 }, { x: q[0].x + 500, y: q[0].y + 500 }], 400); update(); } }, h('span', ico, ' ', txt), h('b', String(cnt[k])));
    const l = activos(), pos = l.findIndex(x => x.n.i === S.difCur);
    const VI = [['cambios', L('Cambios', 'Changes')], ['mio', L('Mi árbol', 'My tree')], ['otro', L('Su árbol', 'Their tree')]], vs = S.difVista || 'cambios';
    const sel = h('div', { role: 'radiogroup', 'aria-label': L('Qué árbol ver', 'Which tree to show'), style: 'display:flex;gap:4px;margin:0 0 8px' }, VI.map(([k, t]) => h('button.mini', { role: 'radio', 'aria-checked': String(vs === k), style: `flex:1;white-space:nowrap;padding:6px 4px;${vs === k ? 'border:2px solid var(--fill-accent)' : ''}`, onclick: () => { S.difVista = k; update(); } }, t)));
    if (vs !== 'cambios') return h('div.panel.mini', { style: 'margin-bottom:10px' }, sel, h('p.tenue', { style: 'margin:0' }, vs === 'mio' ? L('Estás viendo tu árbol, sin marcas.', 'Showing your tree, no marks.') : L(`Estás viendo el árbol de «${S.otherName}», solo para mirar: no se puede cambiar desde aquí.`, `Showing the tree of “${S.otherName}”, view only.`)), h('div.fila', { style: 'margin-top:8px' }, h('button.mini', { onclick: igualar }, L('Igualar mi árbol a este', 'Match my tree to this'))));
    return h('div.panel.mini', { style: 'margin-bottom:10px' }, sel,
      h('p.tenue', { style: 'margin:0 0 6px' }, L('Elige qué cambios ver. − quitar, + añadir (el color es el juego de armas) y N → II mover.', 'Pick which changes to show. − remove, + add (colour = weapon set) and N → II move.')),
      h('div', { role: 'radiogroup', 'aria-label': L('Tipo de cambio', 'Change type') }, btn('todos', '', L('Todos', 'All')), btn('q', '−', L('Quitar', 'Remove')), btn('p', '+', L('Añadir', 'Add')), btn('m', '⇄', L('Mover', 'Move'))),
      h('div.fila', { style: 'margin-top:8px;gap:8px;align-items:center' }, h('button.mini', { style: 'flex:1', onclick: sig }, L('Siguiente cambio', 'Next change')), h('span.tenue', pos >= 0 ? L(`${pos + 1} de ${l.length}`, `${pos + 1} of ${l.length}`) : L(`${l.length} en total`, `${l.length} total`))),
      h('div.fila', { style: 'margin-top:8px;gap:6px;flex-wrap:wrap' }, h('button.mini', { onclick: igualar }, L('Igualar mi árbol a este', 'Match my tree to this'))));
  };
  const SETN = [L('Normales', 'Normal'), L('Armas I', 'Weapons I'), L('Armas II', 'Weapons II'), L('Armas III', 'Weapons III')], ROMS = ['', 'I', 'II', 'III'];
  const panelSet = (b, p) => {
    const n = b.nsets || 2, cnt = [p.used - (p.w1 + p.w2 + p.w3), p.w1, p.w2, p.w3];
    if (modo > n) modo = 0;
    return h('section.setpanel', { style: 'margin-bottom:10px' }, h('div.fila.entre', h('h3', L('Dónde van los puntos', 'Where points go')), h('span.mini.tenue', L('de los nodos nuevos', 'for new nodes'))),
      h('div.fila', { role: 'radiogroup', 'aria-label': L('Juego de armas', 'Weapon set'), style: 'flex-wrap:wrap;gap:6px;margin:6px 0' }, Array.from({ length: n + 1 }, (_, i) => h('button.mini', { role: 'radio', 'aria-checked': String(i === modo), class: i === modo ? 'on' : '', style: i ? `border:2px solid ${SETC[i]};${i === modo ? `background:${SETC[i]};color:#101010` : ''}` : '', onclick: () => { modo = i; S.modoSet = i; update(); } }, SETN[i], ' ', h('b', String(cnt[i]))))),
      h('p.mini.tenue', modo ? L(`Los nodos nuevos solo valen con el juego de armas ${ROMS[modo]} (color ${SETNOM[modo]}). Cuentan aparte de los puntos normales.`, `New nodes only apply with weapon set ${ROMS[modo]}. They count apart from normal points.`) : L('Los nodos nuevos valen siempre, con cualquier arma. Los de un juego de armas salen con aro de color.', 'New nodes always apply. Weapon-set nodes show a coloured ring.')));
  };
  const panelAsc = () => {
    const b = S.b, cl = T.classes.find(c => c.id === b.classId), p = b.points, libres = 8 - p.asc;
    const elige = v => act('class', { classId: b.classId, ascId: v }).then(() => { if (v) setTimeout(centerAsc, 50); });
    const ops = (cl?.asc || []).filter(a => T.nodes.some(n => n.a === (a.rep || a.name)));
    const sel = h('div.ascretratos', { role: 'radiogroup', 'aria-label': L('Ascendencia', 'Ascendancy') }, ops.map(a => h('button.ascret', { role: 'radio', 'aria-checked': String(a.id === b.ascId), class: a.id === b.ascId ? 'on' : '', title: N(a.name), onclick: () => { if (a.id !== b.ascId) elige(a.id); } }, h('img', { src: claseUrl(a.name), alt: '' }), h('span', N(a.name)))));
    if (b.asc && libres > 0 && ascRev !== S.rev) { ascRev = S.rev; ascSug = null; eng('suggestNodes', { goal: 'both', depth: 8, soloAsc: true, maxCost: libres }).then(r => { ascSug = r.list.slice(0, 4); if (root.isConnected) update(); }).catch(() => { ascSug = []; }); }
    return h('section.ascpanel', h('div.fila.entre', h('h3', L('Ascendencia', 'Ascendancy')), b.asc ? h('b', `${p.asc} / 8`) : null), sel,
      b.asc && cfg.mode === 'adv' ? h('button.li.mini', { onclick: () => elige(0) }, L('Quitar la ascendencia', 'Remove the ascendancy')) : null,
      !b.asc ? h('p.mini.tenue', L('Te da los nodos más fuertes del juego: 8 puntos que se consiguen en las pruebas de ascendencia. Elige una y aparecerá en el centro del árbol.', 'It gives the strongest nodes in the game: 8 points earned in the ascendancy trials. Pick one and it appears in the centre of the tree.'))
        : h('div', h('button.mini', { onclick: centerAsc }, L('Ver en el árbol', 'Show on the tree')),
          libres > 0 ? [h('p.mini.tenue', { style: 'margin:8px 0 4px' }, L(`Te quedan ${libres} puntos. Lo que más te da:`, `${libres} points left. What gives you the most:`)),
            !ascSug ? h('p.mini.tenue', L('Midiendo…', 'Measuring…')) : ascSug.length ? h('div.lista', ascSug.map(x => h('button', { style: 'grid-template-columns:1fr auto', onclick: () => act('node', { id: x.id }), onmouseenter: () => { eng('nodeInfo', { id: x.id }).then(r => { path = new Set(r.path); paint(); }); } }, h('span', N(x.name), h('small', L(`${x.cost} ${x.cost === 1 ? 'punto' : 'puntos'}`, `${x.cost} ${x.cost === 1 ? 'point' : 'points'}`))), h('b.sube', '+' + pct(x.dps > x.ehp ? x.dps : x.ehp), h('small', x.dps > x.ehp ? L(' daño', ' dmg') : L(' aguante', ' tough')))))) : h('p.mini.tenue', L('Ningún nodo cercano mejora el daño o el aguante medidos; mira sus efectos en el árbol.', 'No nearby node improves measured damage or toughness; check their effects on the tree.'))] : h('p.mini.tenue', { style: 'margin-top:6px' }, L('Has usado los 8 puntos.', 'You have used all 8 points.'))));
  };
  const update = () => {
    const b = S.b; if (Gasc !== b.asc) { G = colocar(T, b.asc); Gasc = b.asc; } alloc = new Set(b.tree.alloc); granted = new Set(b.tree.granted); over = b.tree.over || {}; sets = b.tree.sets || {}; other = S.other && S.showOther ? new Set(S.other.tree.alloc) : null; diff = new Map(); flt = S.difFlt || 'todos'; osets = S.other?.tree.sets || {};
    if (other) { const os = osets, cat = (al, st, i) => al.has(i) ? (st[i] || 0) : -1; for (const n of T.nodes) { if (n.t === 'ClassStart' || n.t === 'AscendClassStart' || granted.has(n.i) || (n.a && n.a !== base(T, b.asc)) || !R[n.t]) continue; const a = cat(alloc, sets, n.i), bb = cat(other, os, n.i); if (a !== bb) diff.set(n.i, { a, b: bb, k: a >= 0 && bb < 0 ? 'q' : a < 0 && bb >= 0 ? 'p' : 'm' }); } }
    vista = S.other && S.showOther ? (S.difVista || 'cambios') : 'cambios'; if (vista !== 'cambios') flt = 'todos';
    if (vista === 'otro') { const o = S.other, oa = o.asc; if (Gasc !== oa) { G = colocar(T, oa); Gasc = oa; } alloc = new Set(o.tree.alloc); granted = new Set(o.tree.granted || []); over = o.tree.over || {}; sets = o.tree.sets || {}; other = null; }
    path = new Set(); deps = new Set();
    const p = b.points, sh = p.w1 + p.w2 + p.w3 - Math.max(p.w1, p.w2, p.w3);
    fill(asa, h('span', L('Puntos', 'Points'), ' ', h('b', `${p.used - sh}`)), b.asc ? h('span', N(b.asc), ' ', h('b', `${p.asc}/8`)) : h('span', L('Sin ascendencia', 'No ascendancy')), h('span.flecha', '▴'));
    fill(info, h('div.fila.entre', h('h3', L('Puntos usados', 'Points used')), h('b', `${p.used - sh}`)), panelSet(b, p),
      h('div.fila', { style: 'margin-bottom:10px' }, h('button', { onclick: () => suggest('dps') }, L('Más daño', 'More damage')), h('button', { onclick: () => suggest('def') }, L('Más aguante', 'More toughness'))), S.other ? h('label.fila.mini', { style: 'margin-bottom:8px' }, h('input', { type: 'checkbox', checked: !!S.showOther, onchange: e => { S.showOther = e.target.checked; update(); } }), L('Comparar con el árbol de «', 'Compare with the tree of “') + S.otherName + L('»', '”')) : '',
      S.other && S.showOther ? panelDif() : null,
      S.other ? h('button', { style: 'margin-bottom:10px', onclick: () => go('comparar') }, '← ' + L('Volver a la comparación', 'Back to the comparison')) : null,
      panelAsc(),
      cfg.mode === 'adv' ? h('button.li.mini', { onclick: () => { hi = new Set(); act('resetTree'); } }, L('Vaciar el árbol', 'Clear the tree')) : '');
    paint();
  };
  const ro = new ResizeObserver(() => { if (cv.isConnected) size(); else ro.disconnect(); }); ro.observe(root);
  update(); const id = S.name + S.b.classId; if (!cam || cam.id !== id) { requestAnimationFrame(() => { center(); cam.id = id; }); }
  Promise.all([load('skills.webp'), load('frame.webp')]).then(paint);
  return { update };
}
