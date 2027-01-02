#!/bin/bash
# confere.sh pasta: texto, peças e um rascunho de cada cena em pasta/rasc/cNN.png (para olhar)
set -o pipefail
R="$(cd "$(dirname "$0")" && pwd)"; D="$(realpath "$1")"; ok=0
python3 "$R/confere.py" "$D" || ok=1
rm -rf "$D/rasc"; S="$(blender -b --factory-startup --python-exit-code 1 --python "$R/motor/filme.py" -- rascunho "$D/roteiro.json" "$D/rasc" 2>&1)" || ok=1
echo "$S" | grep -v "| WARNING" | grep -E "ERRO|AVISO|Opções|não existe|máximo|longo|sem dono|repetido|Error|^  c[0-9]" && ok=1
for d in "$D"/rasc/c*/; do [ -d "$d" ] && mv "$d"*.png "${d%/}.png" && rmdir "$d"; done
[ $ok = 0 ] && echo "TUDO CERTO. Olhe os rascunhos em $D/rasc" ; exit $ok
