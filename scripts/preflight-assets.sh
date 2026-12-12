#!/usr/bin/env bash
#
# Preflight de los generadores locales de la landing.
#
# Comprueba que la máquina tiene todo lo necesario para volver a generar los
# assets (`scripts/generar-video.py` y `scripts/generar-assets.py`) sin APIs
# externas. Si algo falta, lo dice con el nombre exacto y sale con 1.
#
# Uso:  bash scripts/preflight-assets.sh

set -uo pipefail

fallos=0

falta() {
  echo "FALTA: $1" >&2
  fallos=$((fallos + 1))
}

# 1) Python 3.12 o superior.
if ! command -v python3 >/dev/null 2>&1; then
  falta "python3 (no está en el PATH)"
else
  version=$(python3 -c 'import sys; print("%d.%d" % sys.version_info[:2])')
  if [ "$(printf '%s\n3.12\n' "$version" | sort -V | head -n 1)" != "3.12" ]; then
    falta "python3 3.12 o superior (esta máquina tiene $version)"
  fi
fi

# 2) Módulos de Python: numpy para los campos, Pillow para las imágenes.
if ! python3 -c "import numpy" >/dev/null 2>&1; then
  falta "el módulo de Python 'numpy' (pip install numpy)"
fi
if ! python3 -c "import PIL" >/dev/null 2>&1; then
  falta "el módulo de Python 'Pillow' (pip install Pillow)"
fi

# 3) Binarios del sistema.
for binario in ffmpeg ffprobe convert; do
  if ! command -v "$binario" >/dev/null 2>&1; then
    case "$binario" in
      ffmpeg) falta "ffmpeg (los códecs H.264 y VP9 de los vídeos)" ;;
      ffprobe) falta "ffprobe (la medición de los vídeos)" ;;
      convert) falta "ImageMagick (convert), que arma el póster del hero" ;;
    esac
  fi
done

if [ "$fallos" -gt 0 ]; then
  echo "" >&2
  echo "Faltan $fallos cosas para generar los assets en esta máquina." >&2
  exit 1
fi

echo "Todo lo necesario para generar los assets está en su sitio."
exit 0
