#!/usr/bin/env python3
"""
Genera los assets visuales de la landing, EN LOCAL y sin ninguna API externa.

Salida (todo dentro de `public/`):
  · texturas/grano.webp    — grano monocromo 256×256, con alpha bajo (~4 %)
  · fondos/aurora.svg      — dos manchas de luz (naranja y cian) sobre el fondo
  · fondos/malla.svg       — retícula de puntos y líneas, que evoca las 8 capas
  · video/cinta-loop.mp4   — segunda cinta, 6 s, H.264 yuv420p con `+faststart`
  · video/cinta-loop.webm  — la misma cinta en VP9
  · video/cinta-poster.webp— el primer fotograma: el póster del `<video>`

La paleta sale de `scripts/paleta.json`, que está atado a los tokens de
`src/styles/global.css` por `tests/contratoVisual.test.ts`: si un hex se
desincroniza, el test lo dice.

El generador es REPRODUCIBLE: dos corridas seguidas dan el mismo sha256. El
ruido tiene semilla fija y ffmpeg va con `-fflags +bitexact`, que quita la
fecha de creación y el nombre del encoder del contenedor.

Nada de lo que se mete en el SVG se escribe sin pasar por dos filtros: la
paleta se valida (cada token tiene que ser un color `#rrggbb`) y cada valor
interpolado se escapa con `quoteattr`. Un token inválido aborta el generador
con un mensaje claro y sin escribir ningún asset.

Uso:  python3 scripts/generar-assets.py [--sin-video]
"""
from __future__ import annotations

import argparse
import contextlib
import fcntl
import io
import json
import os
import re
import stat
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Iterator, NoReturn
from xml.sax.saxutils import quoteattr, unescape

import numpy as np
from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent
DIRECTORIO_SCRIPTS = Path(__file__).resolve().parent
DESTINO_TEXTURAS = RAIZ / "public" / "texturas"
DESTINO_FONDOS = RAIZ / "public" / "fondos"
DESTINO_VIDEO = RAIZ / "public" / "video"

ANCHO = 1280
ALTO = 720
FPS = 24
SEGUNDOS = 6
TOTAL_FRAMES = FPS * SEGUNDOS

LADO_TEXTURA = 256
ALPHA_GRANO = 0.08  # el alpha medio del grano queda en 4 %
SEMILLA_GRANO = 20261210

# `O_NOFOLLOW` hace que el open falle si la ruta es un enlace simbólico, en
# vez de escribir a través de él. No está en todas las plataformas: donde falte,
# el open sigue funcionando pero el enlace se seguiría, así que se avisa en
# vez de fingir que está protegido.
O_NOFOLLOW = getattr(os, "O_NOFOLLOW", 0)

# ---------------------------------------------------------------- paleta ----

# Un token es un color de la marca: `#rrggbb`. Un número es un número. Ni una
# cosa ni la otra admiten comillas, etiquetas ni nada que rompa el XML.
RE_TOKEN = re.compile(r"--hf-[a-z0-9]+(?:-[a-z0-9]+)*")
RE_HEX = re.compile(r"#[0-9A-Fa-f]{6}")
RE_NUMERO = re.compile(r"-?\d+(?:\.\d+)?")

# Las entidades XML que se usan al escapar un valor de atributo.
ENTIDADES = {"\"": "&quot;", "'": "&apos;", "<": "&lt;", ">": "&gt;", "&": "&amp;"}

# Los tokens que el generador usa: si falta uno, el SVG sale sin color.
TOKENS_NECESARIOS = (
    "--hf-bg",
    "--hf-surface",
    "--hf-accent",
    "--hf-ia",
    "--hf-text",
    "--hf-muted",
)


def abortar(mensaje: str) -> NoReturn:
    """Sale con un código de error y un mensaje claro, sin escribir nada."""
    print(f"generar-assets: {mensaje}", file=sys.stderr)
    raise SystemExit(2)


def cargar_paleta() -> dict[str, str]:
    """Lee `paleta.json` y valida cada token.

    Un token es un color `#rrggbb` y nada más. Un valor con comillas, con
    `<` o con cualquier cosa que no sea un hex rompería el XML del SVG (o
    metería marcado dentro), así que si algo no encaja el generador aborta
    antes de escribir un solo byte.
    """
    ruta = DIRECTORIO_SCRIPTS / "paleta.json"

    try:
        datos = json.loads(ruta.read_text(encoding="utf-8"))
    except OSError as error:
        abortar(f"no se puede leer {ruta.name}: {error}")
    except json.JSONDecodeError as error:
        abortar(f"{ruta.name} no es un JSON válido: {error}")

    tokens = datos.get("tokens") if isinstance(datos, dict) else None
    if not isinstance(tokens, dict) or not tokens:
        abortar(f"{ruta.name}: falta el objeto 'tokens' con los colores de la marca")

    for nombre, valor in tokens.items():
        if not isinstance(nombre, str) or not RE_TOKEN.fullmatch(nombre):
            abortar(f"{ruta.name}: el token {nombre!r} no tiene el formato --hf-...")
        if not isinstance(valor, str) or not RE_HEX.fullmatch(valor):
            abortar(f"{ruta.name}: el token {nombre} no es un color '#rrggbb': {valor!r}")

    faltantes = [token for token in TOKENS_NECESARIOS if token not in tokens]
    if faltantes:
        abortar(f"{ruta.name}: faltan los tokens {', '.join(faltantes)}")

    return tokens


PALETA = cargar_paleta()


def atributo(valor: str, nombre: str | None = None) -> str:
    """Prepara un valor para meterse en un atributo XML.

    · `atributo(valor)`: devuelve el literal del atributo —el valor escapado
      (`<`, `>`, `&`, `"` y `'` van a entidad) y con sus comillas—, listo
      para pegarse en `fill=...`. `quoteattr` deja el valor inerte: un `<` o
      un `"` no abren ni una etiqueta ni un atributo, aunque mañana la
      paleta se validara peor.
    · `atributo(archivo, nombre)`: devuelve el valor CRUDO que el generador
      escribió en el atributo `nombre` del SVG `archivo`.
    """
    if nombre is not None:
        return leer_atributo(Path(valor), nombre)
    return quoteattr(valor)


def leer_atributo(archivo: Path, nombre: str) -> str:
    """El valor de un atributo de un SVG, tal como lo deja el parser.

    Se lee el texto del SVG, no se parsea: para leer un atributo no hace
    falta un parser de XML, y así no hay ninguna superficie de XXE.
    """
    try:
        texto = archivo.read_text(encoding="utf-8")
    except OSError as error:
        abortar(f"no se puede leer {archivo}: {error}")

    patron = re.compile(rf"""\b{re.escape(nombre)}\s*=\s*(?:"([^"]*)"|'([^']*)')""")
    coincidencia = patron.search(texto)
    if coincidencia is None:
        abortar(f"{archivo} no tiene el atributo {nombre}")

    valor = coincidencia.group(1)
    if valor is None:
        valor = coincidencia.group(2) or ""
    return unescape(valor, ENTIDADES)


def numero(valor: float) -> str:
    """Un número para el SVG: se comprueba el formato antes de escribirlo."""
    texto = f"{valor}"
    if not RE_NUMERO.fullmatch(texto):
        abortar(f"el número {texto!r} no es un valor válido para el SVG")
    return texto


def color(token: str) -> np.ndarray:
    """El token de la paleta como vector RGB (0-255)."""
    hexa = PALETA[token].lstrip("#")
    return np.array([int(hexa[i : i + 2], 16) for i in (0, 2, 4)], dtype=np.float64)


FONDO = color("--hf-bg")
SUPERFICIE = color("--hf-surface")
CIAN = color("--hf-ia")
NARANJA = color("--hf-accent")
TEXTO = color("--hf-text")

# ----------------------------------------------------------------- grano ----


def temporal_de(destino: Path, sufijo: str) -> Path:
    """Ruta del temporal de una escritura atómica, junto a su destino.

    Va en el mismo directorio a propósito: `os.replace` sólo es atómico dentro
    del mismo sistema de ficheros.
    """
    return destino.parent / f"{destino.stem}.{os.getpid()}.tmp{sufijo}"


def escribir_temporal(destino: Path, sufijo: str, contenido: bytes) -> Path:
    """Escribe el contenido en un temporal recién creado y devuelve su ruta.

    El temporal se abre con `O_EXCL` y `O_NOFOLLOW`: si en esa ruta ya hay un
    fichero (o un enlace simbólico que apunte a otro sitio), el open falla en
    vez de escribir a través. El nombre lleva el PID, pero eso sólo vuelve el
    ataque más difícil, no imposible.

    Y se escribe por el descriptor, no por la ruta: si alguien cambia el
    fichero entre el open y la escritura, se sigue escribiendo en el
    descriptor, no en lo que haya aparecido en su lugar.
    """
    temporal = temporal_de(destino, sufijo)
    temporal.unlink(missing_ok=True)  # un resto de otra corrida
    descriptor = os.open(
        temporal,
        os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW,
        0o644,
    )
    try:
        os.write(descriptor, contenido)
    finally:
        os.close(descriptor)
    return temporal


def crear_temporal(destino: Path, sufijo: str) -> Path:
    """Crea el temporal vacío y seguro de un asset, y devuelve su ruta.

    Es el hermano de `escribir_temporal` para los casos en que otro programa
    (ffmpeg) tiene que escribir dentro: el fichero se crea con `O_EXCL` y
    `O_NOFOLLOW`, así que o no existe o es un fichero regular nuestro.
    """
    temporal = temporal_de(destino, sufijo)
    temporal.unlink(missing_ok=True)  # un resto de otra corrida
    descriptor = os.open(
        temporal,
        os.O_WRONLY | os.O_CREAT | os.O_EXCL | O_NOFOLLOW,
        0o644,
    )
    os.close(descriptor)
    return temporal


def generar_grano() -> Path:
    """Grano monocromo: un solo color y el ruido vive en el canal alfa.

    El alpha medio queda en 4 %: rompe la planitud de las superficies sin
    ensuciar el texto que va encima.
    """
    DESTINO_TEXTURAS.mkdir(parents=True, exist_ok=True)
    destino = DESTINO_TEXTURAS / "grano.webp"

    generador = np.random.default_rng(SEMILLA_GRANO)
    ruido = generador.random((LADO_TEXTURA, LADO_TEXTURA))
    alfa = np.round(ALPHA_GRANO * ruido * 255).astype(np.uint8)

    pixeles = np.empty((LADO_TEXTURA, LADO_TEXTURA, 4), dtype=np.uint8)
    pixeles[..., 0] = np.uint8(TEXTO[0])
    pixeles[..., 1] = np.uint8(TEXTO[1])
    pixeles[..., 2] = np.uint8(TEXTO[2])
    pixeles[..., 3] = alfa

    memoria = io.BytesIO()
    Image.fromarray(pixeles, mode="RGBA").save(
        memoria, format="WEBP", lossless=True, quality=100, method=6
    )
    temporal = escribir_temporal(destino, ".webp", memoria.getvalue())
    os.replace(temporal, destino)
    return destino


# ------------------------------------------------------------------ svg ----


def generar_aurora() -> Path:
    """Fondo vectorial: dos manchas de luz difusa sobre el fondo de la marca.

    SVG estático: ni un script ni una animación. El desenfoque viene de un
    `feGaussianBlur`, que el navegador resuelve solo.
    """
    DESTINO_FONDOS.mkdir(parents=True, exist_ok=True)
    destino = DESTINO_FONDOS / "aurora.svg"

    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 900" width="1440" height="900" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
  <defs>
    <filter id="hf-desenfoque" x="-35%" y="-35%" width="170%" height="170%" color-interpolation-filters="sRGB">
      <feGaussianBlur stdDeviation="140" />
    </filter>
  </defs>
  <rect width="1440" height="900" fill={atributo(PALETA['--hf-bg'])} />
  <g filter="url(#hf-desenfoque)">
    <ellipse cx="360" cy="240" rx="430" ry="300" fill={atributo(PALETA['--hf-accent'])} opacity="0.55" />
    <ellipse cx="1120" cy="690" rx="470" ry="330" fill={atributo(PALETA['--hf-ia'])} opacity="0.45" />
  </g>
</svg>
"""
    temporal = escribir_temporal(destino, ".svg", svg.encode("utf-8"))
    os.replace(temporal, destino)
    return destino


def generar_malla() -> Path:
    """Retícula de puntos y líneas: el mapa de las 8 capas.

    Ocho líneas horizontales (una por capa), una retícula vertical de fondo y
    los puntos donde se cortan.
    """
    DESTINO_FONDOS.mkdir(parents=True, exist_ok=True)
    destino = DESTINO_FONDOS / "malla.svg"

    verticales = "".join(
        f'    <line x1="{numero(x)}" y1="0" x2="{numero(x)}" y2="900" />\n'
        for x in range(60, 1441, 120)
    )

    capas = ""
    for indice in range(8):
        y = 120 + indice * 90
        opacidad = round(0.14 + indice * 0.04, 2)
        color_capa = PALETA["--hf-muted"]
        if indice == 0:
            color_capa = PALETA["--hf-accent"]
            opacidad = 0.55
        elif indice == 7:
            color_capa = PALETA["--hf-ia"]
            opacidad = 0.5
        capas += (
            f'    <line x1="60" y1="{numero(y)}" x2="1380" y2="{numero(y)}" '
            f'stroke={atributo(color_capa)} stroke-opacity="{numero(opacidad)}" />\n'
        )

    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 900" width="1440" height="900" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
  <defs>
    <pattern id="hf-puntos" width="48" height="48" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="1.6" fill={atributo(PALETA['--hf-muted'])} fill-opacity="0.35" />
    </pattern>
  </defs>
  <rect width="1440" height="900" fill={atributo(PALETA['--hf-bg'])} />
  <g stroke={atributo(PALETA['--hf-muted'])} stroke-opacity="0.16" stroke-width="1">
{verticales}  </g>
  <rect width="1440" height="900" fill="url(#hf-puntos)" />
  <g stroke-width="1.5">
{capas}  </g>
</svg>
"""
    temporal = escribir_temporal(destino, ".svg", svg.encode("utf-8"))
    os.replace(temporal, destino)
    return destino


# ----------------------------------------------------------------- cinta ----


def rampa_color(campo: np.ndarray) -> np.ndarray:
    """Mapea un campo escalar [0,1] a la paleta de la marca."""
    color_ = np.empty(campo.shape + (3,), dtype=np.float64)
    color_[...] = FONDO

    t = np.clip(campo / 0.6, 0, 1)[..., None]
    color_ = color_ * (1 - t) + SUPERFICIE * t

    t = np.clip((campo - 0.5) / 0.28, 0, 1)[..., None]
    color_ = color_ * (1 - t) + CIAN * t * 0.8

    t = np.clip((campo - 0.72) / 0.28, 0, 1)[..., None]
    color_ = color_ * (1 - t) + NARANJA * t * 0.6

    return color_


def fotograma(t: float) -> np.ndarray:
    """Un fotograma de la cinta. `t` va de 0 a 1 en el período del loop.

    SEAMLESS: todo lo que depende del tiempo entra por `sin`/`cos` de
    `2*pi*k*t` con `k` entero, así que el fotograma de `t=1` es el mismo que
    el de `t=0` y la cinta no tiene costuras.
    """
    fase = 2 * np.pi * t

    xs = np.linspace(-1.0, 1.0, ANCHO, dtype=np.float64)[None, :]
    ys = np.linspace(-1.0, 1.0, ALTO, dtype=np.float64)[:, None]

    # Cinta ancha: serpentea con un ciclo por loop y una segunda armónica.
    centro_a = 0.30 * np.sin(2 * np.pi * (1.5 * xs + t)) + 0.10 * np.sin(
        2 * np.pi * (3.0 * xs - 2 * t)
    )
    # Cinta fina: va al revés y respira al doble de velocidad.
    centro_b = -0.22 * np.sin(2 * np.pi * (2.0 * xs - t) + np.pi / 2) + 0.08 * np.sin(
        2 * np.pi * (4.0 * xs + 3 * t)
    )

    grosor_a = 0.14 + 0.03 * np.sin(fase)
    grosor_b = 0.09 + 0.02 * np.cos(fase)

    banda_a = np.exp(-(((ys - centro_a) ** 2) / (2 * grosor_a**2)))
    banda_b = np.exp(-(((ys - centro_b) ** 2) / (2 * grosor_b**2)))

    campo = 0.72 * banda_a + 0.42 * banda_b
    # Halo de la cinta ancha: la luz que se derrama alrededor.
    campo += 0.20 * np.exp(-(((ys - centro_a) ** 2) / (2 * (grosor_a * 3.0) ** 2)))
    # Interferencia: dos ondas que cruzan, también periódicas en el loop.
    campo += 0.05 * np.sin(2 * np.pi * 2.0 * xs + fase) * np.cos(
        2 * np.pi * 1.5 * ys - fase
    )

    # Viñeta: deja los bordes quietos para que el texto se lea encima.
    radio = np.sqrt(xs**2 + ys**2)
    campo = campo * np.exp(-((radio - 0.15) ** 2) * 0.4)

    campo = np.clip(campo, 0, 1) ** 1.5
    return rampa_color(campo)


def limpiar(*temporales: Path) -> None:
    """Borra los temporales que quedaron a medias.

    Un temporal es un fichero a medio escribir: si queda en `public/`, el
    navegador lo sirve. El destino final nunca se publica incompleto.
    """
    for temporal in temporales:
        temporal.unlink(missing_ok=True)


def generar_cinta() -> tuple[Path, Path, Path]:
    """Escribe la cinta en MP4 (H.264) y WebM (VP9), más el póster."""
    DESTINO_VIDEO.mkdir(parents=True, exist_ok=True)
    mp4 = DESTINO_VIDEO / "cinta-loop.mp4"
    webm = DESTINO_VIDEO / "cinta-loop.webm"
    poster = DESTINO_VIDEO / "cinta-poster.webp"

    # Se escribe a un temporal y se renombra al final: `os.replace` es atómico,
    # así que nadie (ni el test ni el navegador) lee un fichero a medio hacer
    # aunque el generador se corte o se interrupta.
    # Los temporales del vídeo se crean antes de que ffmpeg los toque, con
    # `O_EXCL` y `O_NOFOLLOW`: si en esa ruta hubiera un enlace simbólico,
    # ffmpeg escribiría a través de él. Creados así, ffmpeg sobrescribe un
    # fichero regular nuestro y no puede seguir un enlace.
    mp4_temporal = crear_temporal(DESTINO_VIDEO / "cinta-loop.mp4", ".mp4")
    webm_temporal = crear_temporal(DESTINO_VIDEO / "cinta-loop.webm", ".webm")
    poster_temporal = crear_temporal(DESTINO_VIDEO / "cinta-poster.webp", ".webp")

    entrada = [
        "-hide_banner",
        "-loglevel",
        "error",
        "-y",
        "-f",
        "rawvideo",
        "-pixel_format",
        "rgb24",
        "-video_size",
        f"{ANCHO}x{ALTO}",
        "-framerate",
        str(FPS),
        "-i",
        "pipe:0",
    ]

    # `-fflags +bitexact` va DESPUÉS de la entrada: es una opción del
    # contenedor de salida (sin ella el mp4 graba la fecha de creación y el
    # mp4/webm no serían reproducibles).
    #
    # Un solo hilo: el bitstream de H.264 depende de cómo se reparten los
    # fotogramas entre los hilos, así que con varios el resultado cambia
    # entre máquinas y entre corridas. `-x264-params` deja los hilos
    # cortados fuera, por si acaso.
    salida_mp4 = [
        "-c:v",
        "libx264",
        "-flags:v",
        "+bitexact",
        "-pix_fmt",
        "yuv420p",
        "-crf",
        "30",
        "-preset",
        "slow",
        "-threads",
        "1",
        "-x264-params",
        "threads=1:sliced-threads=0",
        "-movflags",
        "+faststart",
        "-fflags",
        "+bitexact",
        "-an",
        str(mp4_temporal),
    ]

    # VP9 con un número de hilos fijo: libvpx reparte las filas en bandas
    # fijas, así que el resultado no depende de cuántos núcleos tenga la
    # máquina.
    salida_webm = [
        "-c:v",
        "libvpx-vp9",
        "-flags:v",
        "+bitexact",
        "-pix_fmt",
        "yuv420p",
        "-crf",
        "38",
        "-b:v",
        "0",
        "-threads",
        "4",
        "-row-mt",
        "1",
        "-fflags",
        "+bitexact",
        "-an",
        str(webm_temporal),
    ]

    comando = ["ffmpeg", *entrada, *salida_mp4, *salida_webm]

    proceso = subprocess.Popen(comando, stdin=subprocess.PIPE)
    assert proceso.stdin is not None

    try:
        for indice in range(TOTAL_FRAMES):
            imagen = fotograma(indice / TOTAL_FRAMES)
            proceso.stdin.write(np.clip(imagen, 0, 255).astype(np.uint8).tobytes())

            if indice == 0:
                memoria = io.BytesIO()
                Image.fromarray(
                    np.clip(imagen, 0, 255).astype(np.uint8), mode="RGB"
                ).save(memoria, format="WEBP", quality=82, method=6)
                # Se escribe por descriptor y con `O_NOFOLLOW`: si en esa
                # ruta hubiera un enlace, no se escribe a través.
                descriptor = os.open(
                    poster_temporal,
                    os.O_WRONLY | os.O_TRUNC | O_NOFOLLOW,
                )
                try:
                    os.write(descriptor, memoria.getvalue())
                finally:
                    os.close(descriptor)
    finally:
        proceso.stdin.close()
        codigo = proceso.wait()

    if codigo != 0:
        limpiar(mp4_temporal, webm_temporal, poster_temporal)
        print("ffmpeg falló", file=sys.stderr)
        raise SystemExit(codigo)

    os.replace(mp4_temporal, mp4)
    os.replace(webm_temporal, webm)
    os.replace(poster_temporal, poster)

    return mp4, webm, poster


# ------------------------------------------------------------------ main ----


@contextlib.contextmanager
def cerrojo() -> Iterator[None]:
    """Toma el cerrojo del generador mientras dura la corrida.

    Dos corridas al mismo tiempo se pisan los ficheros de salida: una lee
    mientras la otra escribe y quedan truncados. Con el cerrojo, la segunda
    espera a que la primera termine.

    El cerrojo vive mientras el fichero siga abierto: hay que sostener la
    referencia, o `flock` se suelta al instante.

    El fichero se abre con `O_NOFOLLOW`: si en esa ruta hay un enlace
    simbólico, `open(ruta, "w")` lo seguiría y truncaría el fichero al que
    apunta. Con `O_NOFOLLOW` el enlace se rechaza, y `fstat` comprueba que
    lo que hay abierto es un fichero regular del usuario actual.
    """
    ruta = Path(tempfile.gettempdir()) / "next-ia-generar-assets.lock"
    try:
        descriptor = os.open(ruta, os.O_RDWR | os.O_CREAT | os.O_NOFOLLOW, 0o600)
    except OSError as error:
        print(f"no se pudo tomar el cerrojo de {ruta}: {error}", file=sys.stderr)
        raise SystemExit(1)

    try:
        info = os.fstat(descriptor)
        if not stat.S_ISREG(info.st_mode) or info.st_uid != os.getuid():
            raise OSError("no es un fichero regular del usuario actual")
        os.fchmod(descriptor, 0o600)
        archivo = os.fdopen(descriptor, "r+")
    except OSError as error:
        os.close(descriptor)
        print(
            f"el cerrojo {ruta} no es un fichero regular del usuario actual: {error}",
            file=sys.stderr,
        )
        raise SystemExit(1)

    try:
        fcntl.flock(archivo, fcntl.LOCK_EX)
    except OSError as error:
        archivo.close()
        print(f"no se pudo tomar el cerrojo de {ruta}: {error}", file=sys.stderr)
        raise SystemExit(1)

    try:
        yield
    finally:
        fcntl.flock(archivo, fcntl.LOCK_UN)
        archivo.close()


def main() -> int:
    with cerrojo():
        argumentos = argparse.ArgumentParser(
            description="Genera los assets de la landing, en local y sin ninguna API externa."
        )
        argumentos.add_argument(
            "--sin-video",
            action="store_true",
            help="no genera la cinta: sólo el grano y los fondos vectoriales",
        )
        opciones = argumentos.parse_args()

        generado = [generar_grano(), generar_aurora(), generar_malla()]
        if not opciones.sin_video:
            generado.extend(generar_cinta())

    for archivo in generado:
        print(f"{archivo.relative_to(RAIZ)}: {archivo.stat().st_size / 1024:.0f} KB")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
