#!/bin/bash
# Mira si Path of Building 2 ha cambiado su motor; si es así, regenera los datos, prueba y deja el cambio listo en el árbol de trabajo.
# Escribe en $GITHUB_OUTPUT: cambio=si|no y resumen. No sube nada: eso lo hace el flujo motor.yml.
set -e
cd "$(dirname "$0")/.."; R=$PWD
PIN=$(tr -d ' \r\n' < tools/pob2.txt); REPO=PathOfBuildingCommunity/PathOfBuilding-PoE2
out() { [ -n "$GITHUB_OUTPUT" ] && echo "$1=$2" >> "$GITHUB_OUTPUT"; echo "$1=$2"; }
NUEVO=$(git ls-remote https://github.com/$REPO HEAD | cut -f1)
[ -n "$NUEVO" ] || { echo "No se pudo leer PoB2"; out cambio no; exit 0; }
[ "$NUEVO" != "$PIN" ] || { echo "PoB2 sin cambios."; out cambio no; exit 0; }
# ¿Cambió algo que afecte al motor (código o datos de cálculo)? Se ignoran plantillas de GitHub, documentación, etc.
gh api "repos/$REPO/compare/$PIN...$NUEVO" > /tmp/cmp.json
python3 - <<'P' || { out cambio no; exit 0; }
import json,sys
d=json.load(open('/tmp/cmp.json'))
fs=[f['filename'] for f in d.get('files',[])]
if d.get('total_commits',0)>=250 or len(fs)>=300: print('Cambio muy grande: se trata como cambio de motor'); sys.exit(0)
rel=[f for f in fs if f.startswith(('src/','runtime/')) or f=='manifest.xml']
print(len(rel),'archivos del motor cambiados de',len(fs))
sys.exit(0 if rel else 1)
P
gh api "repos/$REPO/compare/$PIN...$NUEVO" --jq '[.commits[].commit.message|split("\n")[0]]|.[:30]|.[]' > /tmp/commits.txt || true
echo "Actualizando $PIN → $NUEVO"
echo "$NUEVO" > tools/pob2.txt
export EXT=${EXT:-$R/../ext}; rm -rf "$EXT/pob2"
bash tools/preparar_ext.sh
X=$EXT
[ -x $X/luajit/src/luajit ] || make -C $X/luajit >/dev/null
[ -f $X/pob2/src/lua-utf8.so ] || gcc -O2 -shared -fPIC -I$X/luajit/src $X/luautf8/lutf8lib.c -o $X/pob2/src/lua-utf8.so
(cd $X/pob2/src && DEST=$R/datos $X/luajit/src/luajit $R/tools/exportar.lua) >/dev/null 2>&1
python3 tools/preparar.py datos $X/htc $X/ee2 | tail -4
(cd $X/pob2/src && DEST=$R/datos $X/luajit/src/luajit $R/tools/gemas.lua) >/dev/null 2>&1
python3 tools/arte.py $X/pob2 web/img datos
# Prueba con el motor de Linux (el mismo código que el de Windows)
python3 tools/empaquetar_motor.py $X/pob2 motor.zip $X/luajit/src/luajit $X/pob2/src/lua-utf8.so
go build -o /tmp/hexile .
mkdir -p /tmp/fh; cp datos/pesos.json /tmp/fh/
(HAPPY_WEB=$PWD/web HAPPY_HOME=/tmp/fh HAPPY_HEADLESS=1 /tmp/hexile >/tmp/hexile.out 2>&1 &)
sleep 6
python3 tools/probar_motor.py || { echo "La prueba del motor falló: no se publica."; pkill -x hexile || true; [ -n "$GITHUB_ACTIONS" ] && { git checkout -- .; git clean -fdq; }; out cambio no; exit 1; }
pkill -x hexile || true
# La web: debe construirse y todo el código traducido debe compilar en Lua 5.2
python3 tools/construir_web.py $X/pob2 /tmp/web_prueba
rm -rf /tmp/lua_t; mkdir /tmp/lua_t; unzip -q /tmp/web_prueba/motor/motor-fs.zip -d /tmp/lua_t
MAL=0; while IFS= read -r f; do luac5.2 -p "$f" 2>/dev/null || { echo "No compila en Lua 5.2: $f"; MAL=1; }; done < <(find /tmp/lua_t -name '*.lua' ! -path '*/sha1/lua53_ops.lua')
[ $MAL = 0 ] || { echo "La traducción para la web falló: no se publica."; [ -n "$GITHUB_ACTIONS" ] && { git checkout -- .; git clean -fdq; }; out cambio no; exit 1; }
# Paquete definitivo para Windows
python3 tools/empaquetar_motor.py $X/pob2 motor.zip motor_bin/luajit.exe motor_bin/lua51.dll motor_bin/lua-utf8.dll
[ "$(unzip -l motor.zip | grep -c luajit.exe)" = 1 ] || { echo "motor.zip sin luajit.exe"; exit 1; }
# Versión nueva y notas
V=$(tr -d ' \r\n' < VERSION); N=$(echo $V | awk -F. '{print $1"."$2"."$3+1}'); echo $N > VERSION
{ echo "## $N"; echo; echo "- Motor de cálculo actualizado a la última versión de Path of Building 2 (automático). Cambios recientes de PoB2:"
  sed 's/^/  - /' /tmp/commits.txt; echo; } > /tmp/nov_ent.md
{ head -2 NOVEDADES.md; cat /tmp/nov_ent.md; tail -n +3 NOVEDADES.md; } > /tmp/nov.md && mv /tmp/nov.md NOVEDADES.md
out cambio si; out version $N
