#!/bin/bash
# Compila el programa con los datos que ya hay en el repositorio y deja en dist/ el portable y el instalador.
# Uso: tools/publicar.sh [usuario/repositorio]   (sin él, esa copia no busca actualizaciones)
set -e
cd "$(dirname "$0")/.."; V=$(tr -d ' \r\n' < VERSION); R=${1:-}
sed "s/@COMAS@/${V//./,},0/g; s/@V@/$V/g" recursos/happyexile.rc.in > recursos/happyexile.rc
(cd recursos && x86_64-w64-mingw32-windres --preprocessor=gcc --preprocessor-arg=-E --preprocessor-arg=-xc-header --preprocessor-arg=-DRC_INVOKED happyexile.rc -O coff -o ../icono_windows_amd64.syso)
unzip -l motor.zip | grep -q "luajit.exe" || { echo "motor.zip no es el de Windows: ejecuta tools/compilar.sh"; exit 1; }
D="dist/Happy Exile"; rm -rf dist; mkdir -p "$D/pesos"
GOOS=windows GOARCH=amd64 go build -trimpath -ldflags "-s -w -H windowsgui -X main.version=$V -X main.repo=$R" -o "$D/Happy Exile.exe" .
cp datos/pesos.json "$D/pesos/"; cp licencias/Pesos-POE2_HTC-AGPL3.txt "$D/pesos/LICENCIA.txt"; cp -r licencias "$D/"
sed "1s/.*/HAPPY EXILE $V/; s/\$/\r/" LEEME.txt > "$D/LEEME.txt"
(cd dist && python3 -c "import shutil;shutil.make_archive('Happy-Exile-$V-portable','zip','.','Happy Exile')")
makensis -V2 -NOCD -DICONO="$PWD/recursos/happyexile.ico" -DVERSION="$V" -DSALIDA="$PWD/dist/Happy-Exile-$V-instalador.exe" -DORIGEN="$PWD/$D" instalador/happyexile.nsi
ls -la dist
