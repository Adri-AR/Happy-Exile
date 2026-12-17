#!/bin/bash
# Vuelve a generar los datos y el motor a partir de los proyectos de origen (ver preparar_ext.sh) y publica.
set -e
cd "$(dirname "$0")/.."; R=$PWD; X=${EXT:-$R/../ext}
[ -x $X/luajit/src/luajit ] || make -C $X/luajit
[ -f $X/pob2/src/lua-utf8.so ] || gcc -O2 -shared -fPIC -I$X/luajit/src $X/luautf8/lutf8lib.c -o $X/pob2/src/lua-utf8.so
(cd $X/pob2/src && DEST=$R/datos $X/luajit/src/luajit $R/tools/exportar.lua) >/dev/null 2>&1
python3 tools/preparar.py datos $X/htc $X/ee2 | tail -4
(cd $X/pob2/src && DEST=$R/datos $X/luajit/src/luajit $R/tools/gemas.lua) >/dev/null 2>&1
python3 tools/arte.py $X/pob2 web/img datos
if [ ! -f $X/ljwin/src/luajit.exe ]; then cp -r $X/luajit $X/ljwin; make -C $X/ljwin clean; make -C $X/ljwin HOST_CC=gcc CROSS=x86_64-w64-mingw32- TARGET_SYS=Windows; fi
[ -f $X/luautf8/lua-utf8.dll ] || x86_64-w64-mingw32-gcc -O2 -shared -static-libgcc -DLUA_BUILD_AS_DLL -I$X/ljwin/src $X/luautf8/lutf8lib.c -o $X/luautf8/lua-utf8.dll -L$X/ljwin/src -l:lua51.dll
python3 tools/empaquetar_motor.py $X/pob2 motor.zip $X/ljwin/src/luajit.exe $X/ljwin/src/lua51.dll $X/luautf8/lua-utf8.dll
bash tools/publicar.sh "$@"
