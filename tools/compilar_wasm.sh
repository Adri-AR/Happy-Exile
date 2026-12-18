#!/bin/bash
# Compila el intérprete de Lua del motor web (Lua 5.2 + bit + lua-utf8) a WebAssembly → motor_wasm/motor.wasm.
# Hace falta: clang, wasm-ld, wasi-libc y libclang-rt-dev-wasm32 (apt), y los fuentes de Lua 5.2.4 («apt source lua5.2», archivo original) y de lua-utf8.
# Uso: compilar_wasm.sh <carpeta src de Lua 5.2.4> <carpeta de lua-utf8>
# Solo hace falta repetirlo si cambia el intérprete; los datos del motor se actualizan sin esto.
set -e
R=$(cd "$(dirname "$0")/.." && pwd); L=$(cd "$1" && pwd); U=$(cd "$2" && pwd); O=$(mktemp -d)
FL="--target=wasm32-wasi -O2 -I$R/motor_wasm -I$L -I$U -mexception-handling -mllvm -wasm-enable-sjlj -DLUA_COMPAT_ALL -DL_tmpnam=32"
for f in $L/*.c; do b=$(basename $f .c); case $b in lua|luac) continue;; esac; clang $FL -c $f -o $O/$b.o; done
clang $FL -c $U/lutf8lib.c -o $O/lutf8lib.o
for f in bitlib he_wasm sj; do clang $FL -c $R/motor_wasm/$f.c -o $O/$f.o; done
clang $FL -c $R/motor_wasm/tag.s -o $O/tag.o
clang $FL -mexec-model=reactor $O/*.o -o $R/motor_wasm/motor.wasm -Wl,--export-dynamic -Wl,-z,stack-size=8388608 -Wl,--initial-memory=67108864 -lm
ls -la $R/motor_wasm/motor.wasm
