// Siluetas propias para huecos vacíos y para cuando no se puede cargar la imagen de un objeto.
// Cada pieza es [tono, trazado]; a = claro, b = medio, c = oscuro, o = dorado, g = gema.
const T = { a: '#b9c3d8', b: '#8a96b2', c: '#5d6986', d: '#3c4663', o: '#c59a4e', p: '#8d6a34', g: '#f2b452' };
const hoja = (x, t, b, w) => [['a', `M${x} ${t}L${x - w} ${t + w * 2.2}V${b}H${x}z`], ['b', `M${x} ${t}L${x + w} ${t + w * 2.2}V${b}H${x}z`]];
const V = {
  espada: ['0 0 48 96', [...hoja(24, 4, 66, 5), ['c', 'M23 16h2v48h-2z'], ['o', 'M10 66h28l3 5-6 2H13l-6-2z'], ['p', 'M21 73h6v13h-6z'], ['o', 'M24 85a5 5 0 1 0 0 9 5 5 0 0 0 0-9z']]],
  espadon: ['0 0 48 120', [...hoja(24, 3, 80, 7), ['c', 'M22.500 18h3v58h-3z'], ['o', 'M5 80h38l3 6-9 2H11l-9-2z'], ['p', 'M20.500 88h7v21h-7z'], ['o', 'M24 108l6 5-6 5-6-5z']]],
  daga: ['0 0 48 84', [['a', 'M24 5C18 16 16 28 18 50h6z'], ['b', 'M24 5c6 11 8 23 6 45h-6z'], ['c', 'M23 20h2v28h-2z'], ['o', 'M11 50c5 3 21 3 26 0l2 5c-6 4-24 4-30 0z'], ['p', 'M20.500 58h7l-1 15h-5z'], ['g', 'M24 71l5 5-5 5-5-5z']]],
  arco: ['0 0 56 110', [['o', 'M14 6C46 22 50 40 40 55c10 15 6 33-26 49l-2-4c24-14 29-29 19-45C41 39 36 24 12 10z'], ['p', 'M36 45h8v20h-8z'], ['a', 'M12 9h1.500v92H12z'], ['g', 'M11 5h5v6h-5zM11 99h5v6h-5z']]],
  ballesta: ['0 0 72 104', [['p', 'M31 18h10v66l-5 14-5-14z'], ['o', 'M36 14C18 14 8 24 4 40l6 2c5-12 13-18 26-18s21 6 26 18l6-2C64 24 54 14 36 14z'], ['a', 'M8 40l28 18 28-18-1-2-27 14L9 38z'], ['b', 'M34 4h4v50h-4z'], ['a', 'M36 1l5 9h-10z'], ['c', 'M38 74h8l-4 8h-4z']]],
  varita: ['0 0 44 92', [['p', 'M19 34h6l-1 52-2 4-2-4z'], ['o', 'M15 32h14l-3 7h-8z'], ['b', 'M12 30C6 20 12 12 18 10c-4 8 0 14 4 18 4-4 8-10 4-18 6 2 12 10 6 20l-6 4h-8z'], ['g', 'M22 6l5 9-5 10-5-10z'], ['o', 'M19 62h6v3h-6z']]],
  baculo: ['0 0 56 130', [['p', 'M25 40h6l-1 84-2 5-2-5z'], ['b', 'M28 44C12 42 6 28 12 14c4-7 10-9 14-10-9 8-12 20-2 28h8c10-8 7-20-2-28 4 1 10 3 14 10 6 14 0 28-16 30z'], ['g', 'M28 10l7 10-7 11-7-11z'], ['o', 'M22 43h12v4H22zM23 84h10v3H23z']]],
  baston: ['0 0 40 130', [['p', 'M17 20h6v90h-6z'], ['a', 'M20 2l7 12-3 10h-4z'], ['b', 'M20 2l-7 12 3 10h4z'], ['a', 'M20 128l7-12-3-10h-4z'], ['b', 'M20 128l-7-12 3-10h4z'], ['o', 'M14 24h12v4H14zM14 102h12v4H14zM15 60h10v10H15z']]],
  maza: ['0 0 56 100', [['p', 'M25 44h6v50h-6z'], ['b', 'M18 8h20l8 12-8 22H18l-8-22z'], ['a', 'M18 8h10v34H18l-8-22z'], ['c', 'M26 8h4v34h-4z'], ['o', 'M21 42h14v5H21zM23 90h10v6H23z'], ['a', 'M28 1l5 7H23z']]],
  mazo: ['0 0 72 124', [['p', 'M33 44h6v74h-6z'], ['b', 'M12 10h48l6 8v20l-6 8H12l-6-8V18z'], ['a', 'M12 10h20v36H12l-6-8V18z'], ['o', 'M30 8h12v40H30z'], ['c', 'M16 18h8v20h-8zM48 18h8v20h-8z'], ['o', 'M31 112h10v7H31z']]],
  lanza: ['0 0 40 130', [['p', 'M18 40h4v86h-4z'], ['a', 'M20 2L9 28l8 12h3z'], ['b', 'M20 2l11 26-8 12h-3z'], ['o', 'M13 40h14l-3 8h-8z'], ['g', 'M16 52h8v3h-8z']]],
  cetro: ['0 0 52 92', [['p', 'M23 40h6v46h-6z'], ['o', 'M26 4l14 8v16l-14 14L12 28V12z'], ['g', 'M26 11l8 5v10l-8 9-8-9V16z'], ['b', 'M20 40h12v5H20zM21 84h10v5H21z']]],
  talisman: ['0 0 60 96', [['p', 'M27 46h6v46h-6z'], ['a', 'M16 6l8 12h12l8-12c8 12 6 24-2 32l-12 10-12-10C10 30 8 18 16 6z'], ['c', 'M20 24l7 3-6 4zM40 24l-7 3 6 4z'], ['b', 'M26 36h8l-4 6z'], ['o', 'M24 52h12v4H24z']]],
  escudo: ['0 0 64 80', [['o', 'M32 3L6 12v26c0 20 12 32 26 39 14-7 26-19 26-39V12z'], ['b', 'M32 9L11 16v22c0 16 9 26 21 33z'], ['c', 'M32 9l21 7v22c0 16-9 26-21 33z'], ['g', 'M32 26l8 11-8 13-8-13z']]],
  foco: ['0 0 60 80', [['o', 'M30 78l-12-10 4-6h16l4 6z'], ['b', 'M10 30C10 14 18 6 30 2c12 4 20 12 20 28 0 14-8 24-20 32C18 54 10 44 10 30z'], ['c', 'M30 2c12 4 20 12 20 28 0 14-8 24-20 32z'], ['g', 'M30 14l10 16-10 18-10-18z']]],
  carcaj: ['0 0 52 92', [['a', 'M14 4l4 8v18h-8V12zM26 2l4 8v20h-8V10zM38 4l4 8v18h-8V12z'], ['p', 'M8 28h36l-5 58H13z'], ['o', 'M7 26h38v7H7zM12 76h28l-1 6H13z'], ['c', 'M22 38h8v32h-8z']]],
  casco: ['0 0 64 64', [['b', 'M32 5C16 5 8 18 8 34v16l12 9V42l-6-6h36l-6 6v17l12-9V34C56 18 48 5 32 5z'], ['c', 'M32 5c16 0 24 13 24 29v16l-12 9V42l6-6H32z'], ['o', 'M29 3h6v36l-3 10-3-10z']]],
  armadura: ['0 0 68 80', [['b', 'M22 4L6 14l4 22 8-4v42l16 4V14z'], ['c', 'M46 4l16 10-4 22-8-4v42l-16 4V14z'], ['o', 'M22 4l12 10L46 4l4 3-16 14L18 7z'], ['a', 'M22 26h10v16l-10-3z'], ['b', 'M46 26H36v16l10-3z'], ['o', 'M18 54h32v6H18z']]],
  guantes: ['0 0 68 64', [['b', 'M8 34L6 14l5-1 3 11-1-18h5l2 17 2-16 5 1-1 18 4-8 4 3-6 16v10H12z'], ['o', 'M11 46h18v12H11z'], ['c', 'M60 34l2-20-5-1-3 11 1-18h-5l-2 17'], ['c', 'M60 34l2-20-5-1-3 11 1-18h-5l-2 17-2-16-5 1 1 18-1 5 2 16v7h15z'], ['o', 'M41 46h18v12H41z']]],
  botas: ['0 0 68 64', [['b', 'M10 4h16v34l6 10v10H6V44z'], ['c', 'M40 4h16v34l8 10v10H38V44z'], ['o', 'M9 4h18v7H9zM39 4h18v7H39zM6 54h26v5H6zM38 54h26v5H38z']]],
  cinto: ['0 0 96 44', [['p', 'M2 12h92v20H2z'], ['b', 'M2 12h92v4H2zM2 28h92v4H2z'], ['o', 'M34 4h28v36H34z'], ['d', 'M40 10h16v24H40z'], ['g', 'M48 14l6 8-6 8-6-8z']]],
  anillo: ['0 0 64 64', [['o', 'M32 20a20 20 0 1 0 0 40 20 20 0 0 0 0-40zm0 7a13 13 0 1 1 0 26 13 13 0 0 1 0-26z'], ['b', 'M22 18l10-5 10 5-3 9H25z'], ['g', 'M32 2l9 8-9 13-9-13z']]],
  amuleto: ['0 0 64 64', [['o', 'M10 2c0 18 8 26 20 32l2 3 2-3C46 28 54 20 54 2h-3c0 16-8 23-19 28C21 25 13 18 13 2z'], ['b', 'M32 32l13 13-13 17-13-17z'], ['g', 'M32 38l7 8-7 10-7-10z']]],
  joya: ['0 0 64 64', [['a', 'M18 8h14v48L6 26z'], ['b', 'M46 8H32v48l26-30z'], ['g', 'M18 26h28L32 56z'], ['c', 'M18 8l0 18L6 26zM46 8v18h12z']]],
  frasco: ['0 0 48 80', [['p', 'M18 3h12v8H18z'], ['a', 'M19 11h10v14c8 5 13 13 13 24 0 16-8 27-18 27S6 65 6 49c0-11 5-19 13-24z'], ['R', 'M9 46h30c1 17-6 27-15 27S8 63 9 46z'], ['o', 'M16 22h16v4H16z']]],
  vial: ['0 0 48 64', [['o', 'M24 2l5 6-5 6-5-6z'], ['b', 'M24 13l17 14-5 24-12 11-12-11L7 27z'], ['c', 'M24 13l17 14-5 24-12 11z'], ['g', 'M24 22l9 9-3 15-6 6-6-6-3-15z']]],
};
const DE = { 'One Hand Sword': 'espada', 'Two Hand Sword': 'espadon', Dagger: 'daga', Bow: 'arco', Crossbow: 'ballesta', Wand: 'varita', Staff: 'baculo', Warstaff: 'baston', 'One Hand Mace': 'maza', 'Two Hand Mace': 'mazo', Spear: 'lanza', Sceptre: 'cetro', Talisman: 'talisman', Shield: 'escudo', Focus: 'foco', Quiver: 'carcaj', Helmet: 'casco', 'Body Armour': 'armadura', Gloves: 'guantes', Boots: 'botas', Belt: 'cinto', Ring: 'anillo', Amulet: 'amuleto', Jewel: 'joya', Flask: 'frasco', Charm: 'vial' };
export const deHueco = s => /^Weapon 1/.test(s) ? 'One Hand Sword' : /^Weapon 2/.test(s) ? 'Shield' : /^Ring/.test(s) ? 'Ring' : /^Flask/.test(s) ? 'Flask' : /^Charm/.test(s) ? 'Charm' : DE[s] ? s : 'Jewel';
/** Dibujo de un tipo de objeto. vacio = apagado, para huecos sin nada. */
export function silueta(tipo, vacio, sub) {
  const [vb, p] = V[(sub === 'Warstaff' && 'baston') || DE[tipo] || 'joya'], N = 'http://www.w3.org/2000/svg', s = document.createElementNS(N, 'svg'); s.setAttribute('viewBox', vb); s.setAttribute('class', 'sil' + (vacio ? ' vacia' : '')); s.setAttribute('aria-hidden', 'true');
  for (const [t, d] of p) { const e = document.createElementNS(N, 'path'); e.setAttribute('d', d); e.setAttribute('fill', t === 'R' ? (tipo === 'Mana' ? '#4470d8' : '#c84a42') : T[t]); s.append(e); } return s;
}
