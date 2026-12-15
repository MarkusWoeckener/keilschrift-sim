#!/bin/sh
# Übersetzt quellen/mpm.c nach WebAssembly und legt das Ergebnis als Base64 in kerne/mpm-wasm-daten.js ab,
# damit die Vergleichsseite es auch per Doppelklick (file://, ohne fetch) laden kann.
# Benötigt clang und wasm-ld (getestet mit clang 18). Aufruf aus .scratch/echtzeit-ton: sh quellen/bauen.sh
set -e
cd "$(dirname "$0")/.."
clang --target=wasm32 -O3 -ffast-math -nostdlib -Wl,--no-entry -Wl,--export-dynamic -Wl,--growable-table \
  -Wl,--initial-memory=16777216 -Wl,--max-memory=1073741824 -o /tmp/mpm.wasm quellen/mpm.c
printf "'use strict';\n// Erzeugt von quellen/bauen.sh aus quellen/mpm.c. Nicht von Hand ändern.\nvar mpmWasmDaten='%s';\n" "$(base64 -w0 /tmp/mpm.wasm)" > kerne/mpm-wasm-daten.js
ls -l /tmp/mpm.wasm kerne/mpm-wasm-daten.js
