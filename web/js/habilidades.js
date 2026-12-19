import { fill, h, L, S, cfg, nf, pct, big, N, eng, fail, dialog, gemDot, icon } from './base.js';
import { act, buscaGema } from './app.js';
import { gema, habUrl } from './visual.js';

const esMeta = g => /\bMeta\b/.test(g.tags || '');
export function habilidades(root, arg) {
  async function meter(i) {
    try {
      const r = await eng('metaFits', { group: i + 1 }), ok = new Set(r.list);
      const { close } = dialog(L('Meter una habilidad en ', 'Put a skill inside ') + N(S.b.skills[i].gems.find(esMeta).name), h('div', h('p.tenue', L('Solo salen las que acepta esta gema.', 'Only the ones this gem accepts are listed.')), buscaGema(g => !g.support && !esMeta(g) && (r.all || ok.has(g.id)), g => { close(); act('skill', { action: 'addGem', group: i + 1, gem: g.id }); })));
    } catch (e) { fail(e); }
  }
  const addMain = () => { const { close } = dialog(L('Añadir habilidad', 'Add skill'), buscaGema(g => !g.support, g => { close(); act('skill', { action: 'addGroup', gem: g.id }); })); };
  async function mejores(i) {
    const list = h('div', h('p.tenue', L('Probando cada gema de apoyo compatible…', 'Trying every compatible support gem…'))), g = S.b.skills[i];
    let lin = false, busq = '', datos = null;
    const { close } = dialog(L('Gemas compatibles con ', 'Gems compatible with ') + N(g.skills[0] || g.display), h('div', h('p', L('Cada gema se ha probado en tu build. A la derecha, el daño que ganas (verde) o pierdes (rojo) al ponerla. Las que exigen una condición, como un enemigo congelado, solo cuentan si la has marcado en «Situación de combate».', 'Each gem was tried on your build. On the right, the damage you gain (green) or lose (red) by adding it. Gems that need a condition, such as a frozen enemy, only count if you set it in “Combat situation”.')),
      h('div.fila.mini', { style: 'flex-wrap:wrap;gap:6px 18px' }, h('label.fila', h('input', { type: 'checkbox', onchange: e => { lin = e.target.checked; load(); } }), L('Incluir gemas de linaje (raras y caras)', 'Include lineage gems (rare and expensive)'))), h('input.busca', { type: 'search', placeholder: L('Buscar gema por nombre…', 'Search gem by name…'), 'aria-label': L('Buscar gema por nombre', 'Search gem by name'), style: 'width:100%;margin:8px 0', oninput: e => { busq = e.target.value; pinta(); } }), list), { big: true });
    const load = async () => {
      try {
        const r = await eng('suggestSupports', { group: i + 1, lineage: lin, all: true }); datos = r; pinta();
      } catch (e) { fail(e); }
    };
    const pinta = () => {
      const r = datos; if (!r) return;
      try {
        const sn = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), q = sn(busq), hay = r.list.filter(x => !q || sn(x.name + ' ' + N(x.name) + ' ' + (x.desc || '') + ' ' + (x.tags || '')).includes(q));
        fill(list, r.list.length ? h('div', hay.length ? h('div.lista', hay.map(x => h('button', { onclick: async () => { close(); await act('skill', { action: 'addGem', group: i + 1, gem: x.id }); } }, gema(x, 34), h('span', N(x.name), h('small', x.desc || x.tags)), x.gain == null ? h('small.tenue', '–') : h('b', { class: x.gain > .0005 ? 'sube' : x.gain < -.0005 ? 'baja' : 'tenue' }, (x.gain > 0.0005 ? '+' : '') + pct(x.gain))))) : h('p.tenue', L('Ninguna gema se llama así.', 'No gem matches that name.')), r.noDamage ? h('p.tenue', { style: 'margin-top:10px' }, r.none ? L('Esta habilidad no hace daño por sí sola y no hay otra principal con daño, así que no hay nada que medir. Puedes añadir cualquiera para probar.', 'This skill does no damage by itself and there is no damaging main skill, so there is nothing to measure. You can add any to test.') : L('Esta habilidad no hace daño por sí sola, así que el porcentaje es lo que cambia el daño de tu habilidad principal.', 'This skill does no damage by itself, so the percentage is how it changes your main skill’s damage.')) : null) : h('p.tenue', L('Ninguna sube el daño con lo que tienes ahora. Comprueba que el grupo tiene una habilidad que haga daño.', 'None raise damage with your current setup. Check that this group has a damaging skill.')));
      } catch (e) { fail(e); }
    }; load();
  }
  const ROM = ['I', 'II', 'III'], VAL = {};
  const setsRow = (g, i) => {
    const b = S.b, n = b.nsets || 2, key = i + ':' + S.rev, v = VAL[key];
    if (!v && !g.locked && n > 1) { VAL[key] = 'p'; eng('setValidity', { group: i + 1 }).then(r => { VAL[key] = r.valid; if (root.isConnected) draw(); }).catch(() => { VAL[key] = []; }); }
    return h('div.fila.mini', { style: 'margin-top:6px;flex-wrap:wrap;gap:10px' }, h('span.tenue', L('Juego de armas:', 'Weapon set:')), Array.from({ length: n }, (_, k) => {
      const ok = !Array.isArray(v) || v[k] !== false, on = g.sets[k];
      return h('label.fila', { title: g.locked ? L('La fija el objeto que la da.', 'Fixed by the item that grants it.') : !ok ? L(`No se puede usar con las armas que llevas en el juego ${ROM[k]}.`, `It cannot be used with the weapons in set ${ROM[k]}.`) : '' }, h('input', { type: 'checkbox', checked: on, disabled: g.locked || (!ok && !on), onchange: e => act('skill', { action: 'wset', group: i + 1, set: k + 1, on: e.target.checked }) }), h('b', { style: `color:${['#ff3b50', '#33ff77', '#40a0ff'][k]};${ok ? '' : 'text-decoration:line-through;opacity:.6'}` }, ROM[k]));
    }), g.locked ? h('span.tenue', L('(fijada por el objeto)', '(fixed by the item)')) : null);
  };
  const act1c = g => g.gems.some(x => !x.support);
  const draw = () => {
    const b = S.b, o = b.options;
    const OPT = { statSet: L('Parte de la habilidad que se calcula', 'Part of the skill being calculated'), part: L('Modo de uso', 'Mode'), minion: L('Esbirro', 'Minion'), minionSkill: L('Habilidad del esbirro', 'Minion skill') };
    fill(root, h('div.cab', h('div', h('h1', L('Habilidades', 'Skills')), h('p', L('La habilidad resaltada es la que se usa para calcular tu daño.', 'The highlighted skill is the one used to calculate your damage.'))), h('button.pri', { onclick: addMain }, L('Añadir habilidad', 'Add skill'))),
      (b.nsets || 2) > 1 ? h('div.panel', { style: 'margin-bottom:10px' }, h('div.fila', { style: 'flex-wrap:wrap;gap:8px' }, h('b', L('Calcular con el juego de armas:', 'Calculate with weapon set:')), h('div.fila', { role: 'radiogroup' }, Array.from({ length: b.nsets || 2 }, (_, k) => h('button.mini', { role: 'radio', 'aria-checked': String(b.wset === k + 1), class: b.wset === k + 1 ? 'on' : '', onclick: () => { if (b.wset !== k + 1) act('weaponSet', { set: k + 1 }); } }, ROM[k])))), h('p.mini.tenue', L('El daño, las defensas y todo lo demás se calculan con las armas y los nodos del juego elegido. Cada habilidad dice en qué juegos se usa.', 'Damage, defences and everything else use the weapons and tree nodes of the chosen set. Each skill says which sets it is used in.'))) : null,
      ...b.skills.map((g, i) => {
        const isMain = b.main === i + 1, act1 = g.gems.filter(x => !x.support), meta = act1.find(esMeta), nSup = g.gems.filter(x => x.support).length;
        if (cfg.mode === 'simple' && g.source && !isMain) {
          const a = g.gems.find(x => !x.support), de = /^Tree:/.test(g.source) ? L('Te la da el árbol de pasivas (tu ascendencia)', 'Given by your passive tree (your ascendancy)') : L('Te la da un objeto', 'Given by an item');
          return h('section.grupo', { class: g.enabled ? '' : 'off' }, h('div.fila.entre', h('h2.fila', a && gema(a, 40), N(g.display) || (a && N(a.name)) || ''), h('div.fila', act1c(g) ? h('button', { onclick: () => act('skill', { action: 'main', group: i + 1 }) }, L('Usar como principal', 'Use as main')) : null)), h('p.mini.tenue', de));
        }
        const arte = habUrl(act1[0]?.eff); return h('section.grupo', { class: (isMain ? 'pral ' : '') + (g.enabled ? '' : 'off') + (arte ? ' arte' : ''), style: arte ? `--arte:url(${arte})` : '' }, h('div.fila.entre', h('h2.fila', act1[0] && gema(act1[0], 48), act1.length ? act1.map(x => N(x.name)).join(', ') : N(g.display) || L('Solo apoyos', 'Supports only'), g.source && h('span.mini.tenue', L(' (viene de un objeto o del árbol)', ' (from an item or the tree)'))),
          h('div.fila', !isMain && act1.length ? h('button', { onclick: () => act('skill', { action: 'main', group: i + 1 }) }, L('Usar como principal', 'Use as main')) : null, act1.length || g.source ? h('button', { onclick: () => mejores(i) }, L('Gemas compatibles', 'Compatible gems')) : null,
            h('button.li', { onclick: () => act('skill', { action: 'toggle', group: i + 1 }) }, g.enabled ? L('Desactivar', 'Turn off') : L('Activar', 'Turn on')), !g.source && h('button.li', { onclick: () => act('skill', { action: 'removeGroup', group: i + 1 }) }, L('Quitar', 'Remove')))),
          setsRow(g, i),
          g.skills.length > 1 && isMain ? h('label.fila.mini', { style: 'margin-top:6px' }, L('Calcular', 'Calculate'), h('select', { onchange: e => act('skill', { action: 'main', group: i + 1, skill: +e.target.value }) }, g.skills.map((s, k) => h('option', { value: k + 1, selected: g.mainSkill === k + 1 }, N(s))))) : null,
          isMain ? h('div.fila.mini', { style: 'margin-top:6px' }, Object.keys(OPT).filter(k => o[k]).map(k => h('label.fila', OPT[k], h('select', { onchange: e => act('skill', { action: 'option', group: i + 1, key: k, value: +e.target.value }) }, o[k].list.map((t, j) => h('option', { value: j + 1, selected: o[k].sel === j + 1 }, N(t))))))) : null,
          isMain && b.trig ? h('p.mini', { style: 'margin-top:8px' }, b.trig.self ? L('El motor aún no calcula cada cuánto salta esta gema meta: el daño que ves es como si lanzaras tú la habilidad.', 'The engine cannot work out how often this meta gem triggers yet: the damage shown is as if you cast the skill yourself.') : b.trig.rate > 0 ? [L('Se lanza sola ', 'Triggers by itself '), h('b', b.trig.rate >= 1 ? L(`${nf(b.trig.rate, 1)} veces por segundo`, `${nf(b.trig.rate, 1)} times per second`) : L(`una vez cada ${nf(1 / b.trig.rate, 1)} segundos`, `once every ${nf(1 / b.trig.rate, 1)} seconds`)), L('. El daño ya lo tiene en cuenta.', '. The damage already accounts for it.')] : L('Con lo que llevas ahora no llega a saltar nunca.', 'With your current setup it never triggers.')) : null,
          act1.map(x => { const j = g.gems.indexOf(x); return g.source ? null : h('div.fila.mini', { style: 'margin-top:10px' }, act1.length > 1 ? h('b', N(x.name)) : null, h('label.tenue', L('Nivel ', 'Level '), h('input.num', { type: 'number', min: 1, max: 40, value: x.level, onchange: e => act('skill', { action: 'gem', group: i + 1, gemIndex: j + 1, level: Math.max(1, Math.min(40, +e.target.value || 1)) }) })), h('label.tenue', L('Calidad ', 'Quality '), h('input.num', { type: 'number', min: 0, max: 30, value: x.quality || 0, onchange: e => act('skill', { action: 'gem', group: i + 1, gemIndex: j + 1, quality: Math.max(0, Math.min(30, +e.target.value || 0)) }) })), x.err ? h('span.mal', x.err) : null); }),
          meta && !g.source ? h('div.dentro', h('h3', L('Habilidades que lleva dentro', 'Skills inside')), act1.length < 2 ? h('p.mini.ojo', L('Está vacía, así que no hace nada. Mete la habilidad que quieres que lance.', 'It is empty, so it does nothing. Put in the skill you want it to cast.')) : null,
            h('div.apoyos', act1.filter(x => x !== meta).map(x => h('div.apoyo', { 'data-tip': x.tags || N(x.name) }, gema(x, 44), h('span', N(x.name)), h('button', { 'aria-label': L('Quitar ', 'Remove ') + x.name, onclick: () => act('skill', { action: 'removeGem', group: i + 1, gemIndex: g.gems.indexOf(x) + 1 }) }, '×'))), h('button.apoyo.hueca', { onclick: () => meter(i) }, h('span.gpt', { style: 'width:44px;height:44px' }, '+'), h('span', L('Meter habilidad', 'Put in a skill'))))) : null,
          meta && !g.source ? h('h3', { style: 'margin-top:14px' }, L('Gemas de apoyo', 'Support gems')) : null,
          h('div.apoyos', g.gems.map((x, j) => x.support ? h('div.apoyo', { 'data-tip': x.tags || N(x.name) }, gema(x, 44), h('span', N(x.name)), g.source ? null : h('button', { 'aria-label': L('Quitar ', 'Remove ') + x.name, onclick: () => act('skill', { action: 'removeGem', group: i + 1, gemIndex: j + 1 }) }, '×')) : null), !g.source && act1.length ? Array.from({ length: Math.max(0, 5 - nSup) }, () => h('button.apoyo.hueca', { onclick: () => mejores(i) }, h('span.gpt', { style: 'width:44px;height:44px' }, '+'), h('span', L('Añadir apoyo', 'Add support')))) : null),
          h('div.fila.entre', { style: 'margin-top:8px' }, h('button.li', { onclick: () => { const { close } = dialog(L('Añadir gema de apoyo', 'Add support gem'), buscaGema(x => x.support, x => { close(); act('skill', { action: 'addGem', group: i + 1, gem: x.id }); })); } }, L('Añadir apoyo a mano', 'Add a support yourself')),
            cfg.mode === 'adv' ? h('label.fila.mini', h('input', { type: 'checkbox', checked: g.full, onchange: () => act('skill', { action: 'full', group: i + 1 }) }), L('Sumar al daño total de la build', 'Include in full build damage')) : h('span.tenue.mini', nSup > 5 ? L('En el juego caben como mucho 5 apoyos por habilidad.', 'In game a skill fits at most 5 supports.') : '')));
      }).filter(Boolean), b.skills.length ? null : h('div.panel', h('p', L('Aún no hay habilidades. Añade la que más vayas a usar.', 'No skills yet. Add the one you will use the most.')), h('button.pri', { onclick: addMain }, L('Añadir habilidad', 'Add skill'))));
  };
  draw(); if (arg === 'apoyos') mejores(S.b.main - 1);
  return { update: draw };
}
