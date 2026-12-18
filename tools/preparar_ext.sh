#!/bin/bash
# Descarga en ../ext los proyectos de origen, en las versiones con las que se generaron los datos actuales.
# Con nombres (p. ej. «pob2 luajit luautf8») baja solo esos.
set -e
AQUI=$(cd "$(dirname "$0")" && pwd)
X=${EXT:-$(cd "$(dirname "$0")/.." && pwd)/../ext}; mkdir -p "$X"; cd "$X"
SOLO=" $* "
trae() { [ "$SOLO" = "  " ] || [[ "$SOLO" == *" $1 "* ]] || return 0; [ -d $1 ] || { git init -q $1; git -C $1 remote add origin $2; git -C $1 fetch -q --depth 1 origin $3; git -C $1 checkout -q FETCH_HEAD; }; echo "$1 listo"; }
trae pob2 https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2 $(tr -d ' \r\n' < "$AQUI/pob2.txt")
trae luajit https://github.com/LuaJIT/LuaJIT 2460b3ff93a1c955de3d62cfc825de7d68dc272e
trae luautf8 https://github.com/starwing/luautf8 a845c5b7f89995b7e1f10e34608fd2fa37ea9d87
trae ee2 https://github.com/Kvan7/Exiled-Exchange-2 a8d66bf2208866e649863598dd3671c645184dd9
trae htc https://github.com/Dboire9/POE2_HTC 872d35bf2d039fcfceed5e17315e069c532bcee0
