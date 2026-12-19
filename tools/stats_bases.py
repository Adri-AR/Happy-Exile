#!/usr/bin/env python3
"""Añade a datos/crafteo.json las estadísticas base de cada base (daño, crítico, velocidad, armadura…)
sacadas de los datos de Path of Building 2.   Uso: stats_bases.py <carpeta pob2> [datos/crafteo.json]"""
import json, re, sys, glob, os
pob = sys.argv[1]; ruta = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(__file__), '..', 'datos', 'crafteo.json')
nums = lambda s: {k: float(v) if '.' in v else int(v) for k, v in re.findall(r'(\w+)\s*=\s*(-?[\d.]+)', s)}
bs = {}
for f in glob.glob(os.path.join(pob, 'src', 'Data', 'Bases', '*.lua')):
    t = open(f, encoding='utf8').read()
    for m in re.finditer(r'itemBases\["[^"]+"\]\s*=\s*\{(.*?)\n\}', t, re.S):
        c = m.group(1); n = re.search(r'name = "([^"]+)"', c)
        if not n: continue
        e = {}
        w = re.search(r'weapon = \{([^}]*)\}', c); a = re.search(r'armour = \{([^}]*)\}', c); r = re.search(r'req = \{([^}]*)\}', c)
        if w:
            x = nums(w.group(1)); e['w'] = {'pmin': x.get('PhysicalMin', 0), 'pmax': x.get('PhysicalMax', 0), 'crit': x.get('CritChanceBase', 0), 'aps': x.get('AttackRateBase', 0), 'rng': x.get('Range', 0)}
        if a:
            x = nums(a.group(1)); e['a'] = {k: x[v] for k, v in (('ar', 'Armour'), ('ev', 'Evasion'), ('es', 'EnergyShield'), ('bl', 'BlockChance')) if v in x}
        if r:
            x = nums(r.group(1)); e['req'] = {k: x[k] for k in ('level', 'str', 'dex', 'int') if k in x}
        if e: bs[n.group(1)] = e
d = json.load(open(ruta, encoding='utf8')); n = 0
for b in d['bases']:
    if b['n'] in bs: b['bs'] = bs[b['n']]; n += 1
json.dump(d, open(ruta, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print(n, 'de', len(d['bases']), 'bases con estadísticas')
