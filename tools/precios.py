#!/usr/bin/env python3
"""Baja los precios de poe.ninja y los deja como archivos JSON para la versión web (misma forma que usa el programa de escritorio).
Uso: precios.py <carpeta de salida> [carpeta con los precios de antes]   (variable NINJA para otra dirección)"""
import sys, os, json, re, time, urllib.request, urllib.parse
NINJA = os.environ.get('NINJA', 'https://poe.ninja')
UA = 'HappyExileWeb (+https://github.com/Adri-AR/Happy-Exile; precios para un planificador gratuito de PoE2)'
EX = ['Currency', 'Essences', 'Ritual', 'Abyss', 'Runes', 'SoulCores', 'Idols', 'LineageSupportGems', 'UncutGems', 'Breach', 'Verisium', 'Forgemarks', 'Delirium']
UN = ['UniqueWeapons', 'UniqueArmours', 'UniqueAccessories', 'UniqueFlasks', 'UniqueCharms', 'UniqueJewels']
MAX_LIGAS = 8
out = sys.argv[1]; prev = sys.argv[2] if len(sys.argv) > 2 else None
os.makedirs(out, exist_ok=True)
slug = lambda s: re.sub(r'[^A-Za-z0-9]+', '-', s)

def get(u):
    for i in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': UA}), timeout=30) as r: return json.load(r)
        except Exception as e:
            err = e; time.sleep(2 * (i + 1))
    raise err

def parse_ex(v, p):
    names = {i['id']: i['name'] for i in (v.get('core') or {}).get('items') or []}
    names.update({i['id']: i['name'] for i in v.get('items') or []})
    rates = (v.get('core') or {}).get('rates') or {}
    if rates.get('exalted', 0) > 0: p['exalted'] = rates['exalted']
    if rates.get('chaos', 0) > 0: p['chaos'] = rates['chaos']
    for l in v.get('lines') or []:
        n = names.get(l.get('id'))
        if n and l.get('primaryValue', 0) > 0: p['items'][n] = {'d': l['primaryValue']}

def parse_un(v, p, typ):
    for l in v.get('lines') or []:
        if l.get('primaryValue', 0) > 0:
            icon = l.get('icon') or ''
            x = {'d': l['primaryValue']}
            if l.get('listingCount'): x['n'] = l['listingCount']
            if l.get('baseType'): x['b'] = l['baseType']
            x['t'] = typ
            if l.get('levelRequired'): x['l'] = l['levelRequired']
            if icon.startswith('https://web.poecdn.com/'): x['i'] = icon
            p['uniques'].setdefault(l['name'], []).append(x)

def liga(nombre):
    p = {'league': nombre, 'time': int(time.time()), 'exalted': 0, 'chaos': 0, 'items': {}, 'uniques': {}}
    fallos = []; bien = 0
    for k, lista in enumerate((EX, UN)):
        for t in lista:
            ruta = 'exchange/current/overview' if k == 0 else 'stash/current/item/overview'
            try:
                v = get(f'{NINJA}/poe2/api/economy/{ruta}?league={urllib.parse.quote(nombre)}&type={t}')
                parse_ex(v, p) if k == 0 else parse_un(v, p, t); bien += 1
            except Exception as e:
                fallos.append(t); print('falló', nombre, t, e, file=sys.stderr)
                if bien == 0 and len(fallos) > 1: return None
            time.sleep(0.3)
    p['items']['Divine Orb'] = {'d': 1}
    if fallos: p['failed'] = fallos
    return p

try:
    ligas = get(NINJA + '/poe2/api/economy/leagues')
    ligas = [{'id': l['id'], 'name': l['name']} for l in ligas][:MAX_LIGAS]
    if not ligas: raise ValueError('sin ligas')
except Exception as e:
    print('no se pudieron leer las ligas:', e, file=sys.stderr)
    ligas = None
if ligas is None:
    if prev and os.path.exists(prev + '/ligas.json'):
        for f in os.listdir(prev): os.replace(os.path.join(prev, f), os.path.join(out, f)) if os.path.isfile(os.path.join(prev, f)) and prev != out else None
    sys.exit(0)
json.dump(ligas, open(out + '/ligas.json', 'w'), ensure_ascii=False, separators=(',', ':'))
for l in ligas:
    f = f"precios-{slug(l['name'])}.json"
    p = liga(l['name'])
    if p is None:
        # no se ha podido: se conserva lo de antes
        if prev and os.path.exists(os.path.join(prev, f)) and prev != out: open(os.path.join(out, f), 'wb').write(open(os.path.join(prev, f), 'rb').read())
        continue
    json.dump(p, open(os.path.join(out, f), 'w'), ensure_ascii=False, separators=(',', ':'))
print('listo:', [l['name'] for l in ligas])
