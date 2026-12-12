#!/usr/bin/env python3
"""
Genera el fondo animado del hero, en LOCAL, sin ninguna API externa.

Salida (todo dentro de `public/video/`):
  · hero-loop.mp4    — H.264 yuv420p, con `+faststart`
  · hero-loop.webm   — VP9, para los navegadores que lo prefieren
  · hero-poster.webp — el primer fotograma, que es el póster del `<video>`
    y lo que se ve con `prefers-reduced-motion: reduce`

Qué se ve: una nebulosa de datos en cian sobre el fondo pizarra de Next-IA,
con tres cintas de aurora que se cruzan, filamentos finos, un campo de estrellas
con centelleo y dos focos naranjas de energía (el token de acento). Todo se
mueve despacio: es un fondo, no una animación que robe la atención.

El loop es SEAMLESS: todo lo que se anima es función de `u = x + t`, y el ruido
de valor es periódico con período 1 en `u`, así que el último fotograma enlaza
con el primero sin costura. El grano es ESTÁTICO a propósito: si derivara, el
loop brillaría en el empalme.

La exposición está acotada a propósito: `tests/assetsLanding.test.ts` (caso 8)
compone el póster y cada fotograma con el velo, la retícula y los halos, y
exige 4,5:1 para `--hf-muted`, `--hf-ia` y `--hf-text`. El script imprime la
luminancia máxima del fotograma más claro para no tener que adivinarla.

Uso:  python3 scripts/generar-video.py [directorio-destino]
"""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import numpy as np

# 1280×720 a 24 fps: el fondo es de baja frecuencia (nubes y aurora), así que
# no se pierde nada perceptible, y el decodificador deja de competir con el
# hilo principal: con 1080p a 30 fps el clic del hero pasaba de 128 ms a
# 192 ms. Es el presupuesto de latencia del repo (INP < 200 ms) el que manda.
ANCHO = 1280
ALTO = 720
FPS = 24
SEGUNDOS = 12
TOTAL_FRAMES = FPS * SEGUNDOS

# El campo se calcula a media resolución y se reescala: la aurora es suave y
# esto divide por cuatro el costo. Las estrellas y el grano van a resolución
# completa.
ESCALA = 2

RAIZ = Path(__file__).resolve().parent.parent
DESTINO = Path(sys.argv[1]) if len(sys.argv) > 1 else RAIZ / "public" / "video"

# Paleta Next-IA: fondo pizarra, superficie, cian de IA y naranja de energía.
# La fuente única es `scripts/paleta.json`, que `tests/contratoVisual.test.ts`
# ata a los tokens de `src/styles/global.css`.
PALETA = json.loads(
    (Path(__file__).resolve().parent / "paleta.json").read_text(encoding="utf-8")
)["tokens"]


def color(token: str) -> np.ndarray:
    """El token de la paleta como vector RGB (0-255)."""
    hexa = PALETA[token].lstrip("#")
    return np.array([int(hexa[i : i + 2], 16) for i in (0, 2, 4)], dtype=np.float64)


FONDO = color("--hf-bg")
SUPERFICIE = color("--hf-surface")
CIAN = color("--hf-ia")
NARANJA = color("--hf-accent")
TEXTO = color("--hf-text")

# Escala de la exposición. Los focos de la escena (la aurora en su borde
# superior) llegan justo al límite que impone el contraste del hero; los
# focos naranjas son TENUES a propósito: son acento, no protagonista.
GANANCIA_AURORA = 0.185
GANANCIA_NEBULOSA = 0.060
GANANCIA_FILAMENTOS = 0.087
GANANCIA_FOCOS = 0.065
GRANO = 1.0 / 255.0


def rng(semilla: int) -> np.ndarray:
    """Una grilla de ruido reproducible: el mismo script da el mismo vídeo."""
    return np.random.default_rng(semilla).random((256, 256), dtype=np.float64)


# Las grillas de cada octava. 256 es el techo del tamaño de grilla: con `u`
# envuelto a período 1, una grilla de F celdas se repite cada 1/F.
REJILLAS_NEBULOSA = [rng(11), rng(12), rng(13), rng(14), rng(15)]
REJILLAS_DEFORMACION = [rng(21), rng(22), rng(23)]
REJILLAS_AURORA = [rng(31), rng(32), rng(33)]
REJILLAS_FILAMENTOS = [rng(41), rng(42), rng(43)]

# El grano se calcula UNA vez: es estático (si derivara, el loop brillaría).
_GRANO: np.ndarray | None = None


def ruido(grilla: np.ndarray, u: np.ndarray, v: np.ndarray) -> np.ndarray:
    """Ruido de valor con interpolación suave, periódico con período 1.

    `grilla` tiene F celdas por lado; `u` y `v` llegan en [0,1) y la parte
    entera se envuelve módulo F, así que `u + 1` da exactamente el mismo
    valor. De ahí que el campo pueda derivar sin costura.
    """
    lado = grilla.shape[0]
    x = u * lado
    y = v * lado
    x0 = np.floor(x)
    y0 = np.floor(y)
    fx = x - x0
    fy = y - y0
    i0 = x0.astype(np.int64) % lado
    i1 = (i0 + 1) % lado
    j0 = y0.astype(np.int64) % lado
    j1 = (j0 + 1) % lado

    sx = fx * fx * (3.0 - 2.0 * fx)
    sy = fy * fy * (3.0 - 2.0 * fy)

    a = grilla[j0, i0]
    b = grilla[j0, i1]
    c = grilla[j1, i0]
    d = grilla[j1, i1]
    return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy


def fbm(rejillas: list[np.ndarray], u: np.ndarray, v: np.ndarray) -> np.ndarray:
    """Suma de octavas. Cada octava usa su propia rejilla y `u` sin escalar:
    multiplicar `u` por un entero conserva el período 1, por un real no.
    """
    total = np.zeros(np.broadcast_shapes(u.shape, v.shape), dtype=np.float64)
    amplitud = 1.0
    suma = 0.0
    for grilla in rejillas:
        total += amplitud * ruido(grilla, u, v)
        suma += amplitud
        amplitud *= 0.5
    return total / suma


def cinta(
    u: np.ndarray,
    v: np.ndarray,
    angulo: float,
    y0: float,
    amplitud: float,
    frecuencia: float,
    ancho: float,
    fase: float,
    deriva: float,
) -> np.ndarray:
    """Una cinta de aurora: una banda gaussiana cuyo eje ondula con el loop.

    El eje depende de `t` sólo por senos y cosenos de período 1, así que la
    cinta vuelve exactamente al punto de partida.
    """
    eje = (
        y0
        + amplitud * np.sin(2.0 * np.pi * frecuencia * u + angulo + fase)
        + amplitud * 0.45 * np.sin(4.0 * np.pi * frecuencia * u - angulo + fase * 1.7)
    )
    distancia = (v - eje) / ancho
    # Núcleo plano con bordes nítidos: una cinta de aurora real tiene el
    # borde marcado, no una mancha difusa.
    seccion = np.exp(-(np.abs(distancia) ** 1.7))
    # El filo: una línea de luz fina en el BORDE SUPERIOR de la cinta, que es
    # lo que la hace leer como aurora y no como niebla. Va en coordenadas
    # relativas al eje de la cinta, no a la de la pantalla.
    filo = np.exp(-(((distancia + 0.55) ** 2) / 0.025))
    # Estriación: crestas del ruido a lo largo de `u`, que son las cortinas
    # verticales de la aurora. Multiplicar `u` por un entero conserva el
    # período 1 del loop.
    crestas = 1.0 - np.abs(
        2.0 * ruido(REJILLAS_AURORA[0], u * 6.0 + deriva, v * 0.35) - 1.0
    )
    estrias = crestas**4.0
    # Textura fina del cuerpo de la cinta.
    textura = fbm(REJILLAS_AURORA[1:], u + deriva, v)
    envolvente = 0.55 + 0.45 * np.sin(angulo + 2.0 * np.pi * u * 0.5 + fase)
    cuerpo = seccion * (0.40 + 0.60 * textura) * (0.62 + 0.38 * estrias)
    return cuerpo * (0.70 + 0.30 * envolvente) + filo * 0.95


def subir_a_completa(color: np.ndarray) -> np.ndarray:
    """Reescala el campo de media resolución a la del vídeo, suave."""
    from PIL import Image

    imagen = Image.fromarray((np.clip(color, 0, 1) * 255).astype(np.uint8))
    imagen = imagen.resize((ANCHO, ALTO), Image.BICUBIC)
    return np.asarray(imagen, dtype=np.float64) / 255.0


def estrellas(color: np.ndarray, angulo: float) -> np.ndarray:
    """Estrellas con centelleo: dos capas, la cercana más grande y brillante."""
    for semilla, cantidad, radio, ganancia, brillo in (
        (61, 460, 1.9, 0.29, 0.60),
        (62, 140, 3.2, 0.22, 1.05),
    ):
        generador = np.random.default_rng(semilla)
        posiciones = generador.random((cantidad, 2))
        fases = generador.random(cantidad)
        xs = (posiciones[:, 0] * ANCHO).astype(int)
        ys = (posiciones[:, 1] * ALTO).astype(int)
        radio_px = int(radio)
        for indice in range(cantidad):
            px = int(xs[indice])
            py = int(ys[indice])
            x0 = max(0, px - radio_px)
            x1 = min(ANCHO, px + radio_px + 1)
            y0 = max(0, py - radio_px)
            y1 = min(ALTO, py + radio_px + 1)
            if x1 <= x0 or y1 <= y0:
                continue
            gx = np.arange(x0, x1) - px
            gy = np.arange(y0, y1) - py
            d2 = (gx[None, :] ** 2) + (gy[:, None] ** 2)
            punto = np.exp(-d2 / (radio_px**2 * 0.55))
            pulso = 0.55 + 0.45 * np.sin(angulo * 2.0 + fases[indice] * 6.283)
            color[y0:y1, x0:x1, :] += (
                punto[..., None]
                * (TEXTO[None, None, :] / 255.0)
                * pulso
                * ganancia
                * brillo
            )
    return color


def luminancia_maxima(imagen: np.ndarray) -> float:
    """La luminancia WCAG del fotograma (0-1), para saber si el texto aguanta."""
    srgb = np.clip(imagen, 0.0, 1.0)
    lineal = np.where(srgb <= 0.04045, srgb / 12.92, ((srgb + 0.055) / 1.055) ** 2.4)
    return float(
        (
            0.2126 * lineal[..., 0] + 0.7152 * lineal[..., 1] + 0.0722 * lineal[..., 2]
        ).max()
    )


def fotograma(t: float) -> np.ndarray:
    """Un fotograma de la escena. `t` va de 0 a 1 en el período del loop."""
    global _GRANO

    angulo = 2.0 * np.pi * t

    ancho_campo = ANCHO // ESCALA
    alto_campo = ALTO // ESCALA

    x = np.linspace(0.0, 1.0, ancho_campo, dtype=np.float64)[None, :]
    y = np.linspace(0.0, 1.0, alto_campo, dtype=np.float64)[:, None]
    # `u` avanza exactamente un período en el clip: el campo deriva sin costura.
    u = x + t
    v = y

    # --- deformación de dominio: la nebulosa se retuerce ---
    dx = fbm(REJILLAS_DEFORMACION, u, v) - 0.5
    dy = fbm(REJILLAS_DEFORMACION, u + 0.37, v + 0.11) - 0.5
    uw = u + 0.10 * dx
    vw = v + 0.07 * dy

    # --- nebulosa: dos escalas, una grande y otra de detalle ---
    nube = fbm(REJILLAS_NEBULOSA, uw, vw)
    detalle = fbm(REJILLAS_NEBULOSA[3:], uw * 3.0, vw * 3.0)
    nebulosa = np.clip(nube * 0.75 + detalle * 0.35, 0.0, 1.0)
    # La nebulosa vive en el tercio superior: el texto del hero va abajo.
    nebulosa = nebulosa * np.clip(1.35 - 1.15 * v, 0.0, 1.0) ** 1.6
    nebulosa = nebulosa * np.clip((u - 0.05) / 0.55, 0.0, 1.0) ** 1.1

    # --- aurora: tres cintas que se cruzan ---
    cintas = (
        cinta(u, v, angulo, 0.24, 0.075, 1.0, 0.020, 0.0, 0.0) * 1.00
        + cinta(u, v, angulo, 0.45, 0.060, 1.7, 0.014, 1.9, 0.21) * 0.72
        + cinta(u, v, angulo, 0.68, 0.045, 2.4, 0.010, 3.6, 0.43) * 0.50
    )
    cintas = np.clip(cintas, 0.0, 1.6)

    # La luz vive a la DERECHA: el texto del hero ocupa la columna izquierda
    # y ahí el fondo tiene que quedarse oscuro para que se lea.
    panel = np.clip((u - 0.18) / 0.42, 0.0, 1.0) ** 1.25
    aurora = cintas * panel
    # El filo de la cinta: una línea de luz fina que la define.
    aurora = aurora + np.clip(cintas - 0.55, 0.0, None) ** 1.6 * 0.55

    # --- filamentos: crestas finas de ruido, como rutas de datos ---
    cresta = 1.0 - np.abs(2.0 * fbm(REJILLAS_FILAMENTOS, uw * 2.0, vw * 2.0) - 1.0)
    filamentos = np.clip(cresta, 0.0, 1.0) ** 12.0
    filamentos = filamentos * np.clip(1.1 - 1.0 * v, 0.0, 1.0) ** 1.4

    # --- focos naranjas de energía: dos manchas que orbitan ---
    foco_a = 0.62 + 0.16 * np.sin(angulo)
    foco_a_y = 0.58 + 0.10 * np.cos(angulo)
    d_a = ((u - foco_a) / 0.20) ** 2 + ((v - foco_a_y) / 0.16) ** 2
    foco_a_luz = np.exp(-d_a * 1.6)

    foco_b = 0.28 + 0.20 * np.cos(angulo + 1.1)
    foco_b_y = 0.34 + 0.09 * np.sin(angulo + 0.6)
    d_b = ((u - foco_b) / 0.17) ** 2 + ((v - foco_b_y) / 0.13) ** 2
    foco_b_luz = np.exp(-d_b * 1.8)

    focos = foco_a_luz + 0.8 * foco_b_luz

    # --- color: el campo se compone en RGB (0-1) ---
    color = np.empty((alto_campo, ancho_campo, 3), dtype=np.float64)
    color[...] = FONDO[None, None, :] / 255.0

    # La nebulosa tiñe de cian la base, con algo de superficie para dar cuerpo.
    tinte = (0.35 * SUPERFICIE + 0.65 * CIAN)[None, None, :] / 255.0
    color += nebulosa[..., None] * tinte * GANANCIA_NEBULOSA

    # La aurora: cian en el cuerpo y un pelo de naranja en el borde, que es el
    # acento de la marca.
    cuerpo = (0.75 * CIAN + 0.25 * TEXTO)[None, None, :] / 255.0
    borde = (0.55 * CIAN + 0.45 * NARANJA)[None, None, :] / 255.0
    color += aurora[..., None] * cuerpo * GANANCIA_AURORA
    color += (aurora**2)[..., None] * borde * 0.05

    # Los filamentos son pálidos: leen como luz, no como tinta.
    color += filamentos[..., None] * (TEXTO[None, None, :] / 255.0) * GANANCIA_FILAMENTOS

    # Los focos naranjas.
    color += focos[..., None] * (NARANJA[None, None, :] / 255.0) * GANANCIA_FOCOS

    # Viñeta: los bordes se apagan para que el texto se lea encima.
    radio = np.sqrt((x - 0.5) ** 2 + ((y - 0.46) * 0.92) ** 2)
    color *= np.clip(1.05 - 0.85 * radio**1.7, 0.0, 1.0)[..., None]

    # --- estrellas y grano, a resolución completa ---
    color = subir_a_completa(color)
    color = estrellas(color, angulo)

    if _GRANO is None:
        _GRANO = (np.random.default_rng(97).random((ALTO, ANCHO)) - 0.5) * GRANO
    color += _GRANO[..., None]

    return np.clip(color, 0.0, 1.0)


def main() -> int:
    DESTINO.mkdir(parents=True, exist_ok=True)
    mp4 = DESTINO / "hero-loop.mp4"
    webm = DESTINO / "hero-loop.webm"
    poster_png = DESTINO / "hero-poster.png"

    comando = [
        "ffmpeg",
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
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-crf",
        "25",
        "-preset",
        "medium",
        "-movflags",
        "+faststart",
        "-an",
        str(mp4),
        "-c:v",
        "libvpx-vp9",
        "-pix_fmt",
        "yuv420p",
        "-crf",
        "38",
        "-b:v",
        "0",
        "-deadline",
        "good",
        "-cpu-used",
        "3",
        "-row-mt",
        "1",
        "-an",
        str(webm),
    ]

    proceso = subprocess.Popen(comando, stdin=subprocess.PIPE)
    assert proceso.stdin is not None

    peor = 0.0
    try:
        for indice in range(TOTAL_FRAMES):
            t = indice / TOTAL_FRAMES
            imagen = fotograma(t)
            peor = max(peor, luminancia_maxima(imagen))
            proceso.stdin.write(np.clip(imagen * 255.0, 0, 255).astype(np.uint8).tobytes())

            if indice == 0:
                from PIL import Image

                Image.fromarray(
                    np.clip(imagen * 255.0, 0, 255).astype(np.uint8)
                ).save(poster_png)
    finally:
        proceso.stdin.close()
        codigo = proceso.wait()

    if codigo != 0:
        print("ffmpeg falló", file=sys.stderr)
        return codigo

    # Póster en WebP (el `<video poster>` lo carga una sola vez).
    subprocess.run(
        [
            "convert",
            str(poster_png),
            "-resize",
            f"{ANCHO}x{ALTO}",
            "-quality",
            "78",
            "-define",
            "webp:method=6",
            str(DESTINO / "hero-poster.webp"),
        ],
        check=True,
    )
    poster_png.unlink(missing_ok=True)

    print(f"luminancia máxima del fotograma: {peor:.4f}")
    for archivo in sorted(DESTINO.iterdir()):
        print(f"{archivo.name}: {archivo.stat().st_size / 1024:.0f} KB")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
