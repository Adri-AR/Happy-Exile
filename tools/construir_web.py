#!/usr/bin/env python3
"""Monta la versión web (carpeta lista para GitHub Pages).
Uso: construir_web.py <repo de Path of Building 2> <carpeta de salida> [url de los precios]
Con la variable HE_LUAJIT (ruta a luajit, y lua-utf8 ya compilado en src de PoB) genera además una caché completa
de modificadores para que el motor arranque antes."""
import sys, os, shutil, json, hashlib, zipfile, subprocess, tempfile
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
pob, out = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
precios = sys.argv[3] if len(sys.argv) > 3 else 'https://raw.githubusercontent.com/Adri-AR/Happy-Exile/precios/'
version = open(R + '/VERSION').read().strip()
sys.path.insert(0, R + '/tools')
from traducir_lua import traducir

shutil.rmtree(out, ignore_errors=True); os.makedirs(out + '/motor'); os.makedirs(out + '/datos')
# 1. interfaz
shutil.copytree(R + '/web', out, dirs_exist_ok=True)
open(out + '/modo.js', 'w').write('// Versión web: todo corre en este navegador.\nglobalThis.HE_WEB = true;\n')
for n in ['arbol', 'crafteo', 'es', 'iconos', 'arte', 'comercio', 'pesos']:
    shutil.copy(f'{R}/datos/{n}.json', f'{out}/datos/{n}.json')
p = out + '/js/local.js'; s = open(p).read().replace('__VERSION__', version).replace('__PRECIOS__', precios); open(p, 'w').write(s)
shutil.copytree(R + '/licencias', out + '/licencias')
# 2. motor: solo lo imprescindible de Path of Building, con la sintaxis traducida
KEEP = '1_0'
def quiere(r):
    q = r.split('/')
    if q[0] != 'src': return r.startswith('runtime/lua/') or r == 'manifest.xml'
    if q[1] in ('Export', 'Assets', 'LaunchServer.lua', 'LaunchInstall.lua', 'UpdateApply.lua', 'UpdateCheck.lua'): return False
    if q[1] == 'TreeData': return (q[2] == KEEP and r.endswith('tree.lua')) or q[2] == 'legion' or r.endswith('.lua')
    return r.endswith(('.lua', '.zip', '.txt', '.bin')) or '.part' in r
# Añadidos que solo aceleran el motor web (mismos resultados): operaciones de 64 bits en C y una caché de textos.
EXTRA = {
    'src/Data/Global.lua': '\n-- Happy Exile (web): las mismas operaciones, hechas en C (mucho más rápidas con un intérprete normal)\n'
        'if bit.he_and64 then AND64, OR64, XOR64, NOT64, MatchKeywordFlags = bit.he_and64, bit.he_or64, bit.he_xor64, bit.he_not64, bit.he_mkf end\n',
    'src/Modules/ModTools.lua': '\n-- Happy Exile (web): formatFlags da siempre lo mismo para los mismos valores; se recuerda\n'
        'do local orig, C = modLib.formatFlags, {}\n'
        '\tmodLib.formatFlags = function(flags, src) local t = C[src]; if not t then t = {}; C[src] = t end; local r = t[flags]; if r == nil then r = orig(flags, src); t[flags] = r end; return r end\nend\n',
}
cache = None
if os.environ.get('HE_LUAJIT'):
    tmp = tempfile.mkdtemp()
    subprocess.run([os.path.abspath(os.environ['HE_LUAJIT']), R + '/tools/cache_mods.lua', tmp + '/ModCache.lua'], cwd=pob + '/src', check=True, stdout=subprocess.DEVNULL)
    cache = open(tmp + '/ModCache.lua', 'rb').read()
    shutil.rmtree(tmp)
n = 0; cambiados = 0
h = hashlib.sha256()
with zipfile.ZipFile(out + '/motor/motor-fs.zip', 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for d, _, fs in os.walk(pob):
        if '/.git' in d: continue
        for f in sorted(fs):
            a = os.path.join(d, f); r = os.path.relpath(a, pob).replace(os.sep, '/')
            if not quiere(r): continue
            b = open(a, 'rb').read()
            if r == 'src/Data/ModCache.lua' and cache: b = cache
            if r.endswith('.lua'):
                t = b.decode('utf-8', 'surrogateescape')
                if r == 'src/HeadlessWrapper.lua' and 'require("ffi")' in t:
                    # el motor nuevo pide «ffi» (solo existe en LuaJIT) para leer zlib; el motor web usa el Inflate de respaldo
                    i = t.index('do\n\tlocal ffi = require("ffi")'); j = t.index('\nend\n', i) + 5
                    t = t[:i] + t[j:]
                u = traducir(t)
                if u != t or t != b.decode('utf-8', 'surrogateescape'): cambiados += 1; b = u.encode('utf-8', 'surrogateescape')
                if r in EXTRA: b = b + EXTRA[r].encode()
            z.writestr(r, b); h.update(r.encode()); h.update(b); n += len(b)
    for nombre, ruta in (('compat52.lua', R + '/motor_wasm/compat52.lua'), ('puente.lua', R + '/motor/puente.lua')):
        b = open(ruta, 'rb').read(); z.writestr(nombre, b); h.update(nombre.encode()); h.update(b)
shutil.copy(R + '/motor_wasm/motor.wasm', out + '/motor/motor.wasm'); h.update(open(out + '/motor/motor.wasm', 'rb').read())
json.dump({'v': h.hexdigest()[:16], 'happy': version, 'tam': {'wasm': os.path.getsize(out + '/motor/motor.wasm'), 'zip': os.path.getsize(out + '/motor/motor-fs.zip')}}, open(out + '/motor/version.json', 'w'))
shutil.copy(pob + '/LICENSE.md', out + '/licencias/PathOfBuilding-MIT.md')
open(out + '/.nojekyll', 'w').write('')
print('motor: %d MB sin comprimir, %d archivos traducidos, zip %.1f MB, versión %s' % (n >> 20, cambiados, os.path.getsize(out + '/motor/motor-fs.zip') / 1048576, h.hexdigest()[:16]))
