#!/bin/bash
# Baja Path of Building 2 en la versión fijada en tools/pob2.txt. Uso: traer_pob.sh <carpeta>
set -e
D=$1; H=$(tr -d ' \r\n' < "$(dirname "$0")/pob2.txt")
mkdir -p "$D"; cd "$D"; git init -q; git remote add origin https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2
git fetch -q --depth 1 origin "$H"; git checkout -q FETCH_HEAD
echo "Path of Building 2 en $H"
