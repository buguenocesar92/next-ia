#!/usr/bin/env python3
"""
Genera los DOS logotipos oficiales de Next-IA (brand kit) desde el isotipo que
ya vive en el repo. Todo local: ni una API, ni un CDN, ni una petición.

Salida (dentro de `public/brand/`):
  · next-ia-logo-navbar.svg   · next-ia-logo-navbar.png    (320×88)
  · next-ia-logo-vertical.svg · next-ia-logo-vertical.png  (480×640)

De dónde sale cada piece:

  · EL ISOTIPO no se redibuja: se lee el SVG del repo
    (`src/components/Monograma.astro`), se_parserizan sus elementos y se
    reutilizan tal cual (misma `d`, mismos radios, mismos grosores). Sólo
    se recolorean con la paleta oficial, que sale de `scripts/paleta.json`.
  · EL TEXTO no depende de que el visitante tenga la fuente: los glifos se
    convierten en trazados con `scripts/marca-texto.mjs` (fontkit), sobre la
    variable de @fontsource. El wordmark usa Plus Jakarta Sans (700/800) y
    el sello "POWERED BY HEFESTO" usa JetBrains Mono (600).
  · EL PNG sale del SVG, no al revés: el SVG es la fuente y `sharp` lo
    rasteriza. Por eso los dos archivos se ven exactamente igual.

Los PNG salen con fondo TRANSPARENTE y con un margen de respiro equivalente
al ancho de un trazo de la N.

Uso:  python3 scripts/generar-marca.py
"""
from __future__ import annotations

import json
import re
import subprocess
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SCRIPTS = Path(__file__).resolve().parent
DESTINO = RAIZ / "public" / "brand"
ISOTIPO = RAIZ / "src" / "components" / "Monograma.astro"
PALETA = SCRIPTS / "paleta.json"
AYUDANTE_TEXTO = SCRIPTS / "marca-texto.mjs"

FUENTES = {
    "titulo": RAIZ
    / "node_modules"
    / "@fontsource-variable"
    / "plus-jakarta-sans"
    / "files"
    / "plus-jakarta-sans-latin-wght-normal.woff2",
    "mono": RAIZ
    / "node_modules"
    / "@fontsource-variable"
    / "jetbrains-mono"
    / "files"
    / "jetbrains-mono-latin-wght-normal.woff2",
}

# Trazo de la N en el isotipo del repo, en unidades de su `viewBox`. Es la
# medida del margen de respiro que se deja alrededor de la marca.
TRAZO_N = 3.6

RE_SVG = re.compile(r"<svg\b.*?</svg>", re.S)
# Los atributos con expresión de Astro (`width={lado}`) no son XML: se quitan
# enteros. Ninguno toca la geometría, sólo el tamaño y la accesibilidad.
RE_ATRIBUTO_EXPRESION = re.compile(r"\s+[\w:-]+=\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}")
RE_NUMEROS = re.compile(r"-?\d*\.?\d+")


class ErrorGenerador(RuntimeError):
    """Fallo con mensaje claro: el generador no escribe nada a medias."""


# ------------------------------------------------------------------ paleta --


def leer_paleta() -> dict[str, str]:
    """Tokens de color de `scripts/paleta.json` (atados al CSS por un test)."""
    if not PALETA.exists():
        raise ErrorGenerador(f"falta {PALETA}")
    datos = json.loads(PALETA.read_text(encoding="utf-8"))
    tokens = datos.get("tokens", {})
    if not tokens:
        raise ErrorGenerador(f"{PALETA} no trae tokens")
    return {nombre: valor.lower() for nombre, valor in tokens.items()}


# ---------------------------------------------------------------- isotipo --


def leer_isotipo() -> tuple[str, list[str]]:
    """
    Devuelve el `viewBox` del isotipo del repo y sus elementos, ya
    coloreados con la paleta oficial.

    El SVG del repo se parsea tal cual: no se copia ninguna coordenada a
    mano. Los elementos se reconocen por su forma (un rectángulo relleno, un
    rectángulo con trazo, un círculo y dos trazos) y se les cambia SOLO el
    color, que es lo que el brand kit define.
    """
    if not ISOTIPO.exists():
        raise ErrorGenerador(f"falta {ISOTIPO}")
    bloque = RE_SVG.search(ISOTIPO.read_text(encoding="utf-8"))
    if bloque is None:
        raise ErrorGenerador(f"{ISOTIPO} no tiene un <svg>")

    # Las expresiones de Astro (`{lado}`) no son XML: se quitan antes de
    # parsear. Ninguna de ellas afecta a la geometría.
    xml = RE_ATRIBUTO_EXPRESION.sub("", bloque.group(0))
    if "<!DOCTYPE" in xml or "<!ENTITY" in xml:
        raise ErrorGenerador("el isotipo del repo trae entidades XML: no se parsea")
    ET.register_namespace("", "http://www.w3.org/2000/svg")
    raiz = ET.fromstring(xml)
    viewbox = raiz.get("viewBox")
    if not viewbox:
        raise ErrorGenerador("el isotipo del repo no declara viewBox")

    hijos = list(raiz)
    rectangulos = [h for h in hijos if h.tag.endswith("rect")]
    trazos = [h for h in hijos if h.tag.endswith("path")]
    circulos = [h for h in hijos if h.tag.endswith("circle")]
    if len(rectangulos) != 2 or len(trazos) != 2 or len(circulos) != 1:
        raise ErrorGenerador(
            "el isotipo del repo cambió de forma: se esperaban 2 rectángulos, "
            f"2 trazos y 1 círculo, y hay {len(rectangulos)}, {len(trazos)} y "
            f"{len(circulos)}"
        )

    relleno = next(r for r in rectangulos if r.get("fill") != "none")
    contorno = next(r for r in rectangulos if r.get("fill") == "none")
    # La N es el trazo con más puntos; el otro es el corte diagonal.
    n = max(trazos, key=lambda t: len(RE_NUMEROS.findall(t.get("d", ""))))
    diagonal = min(trazos, key=lambda t: len(RE_NUMEROS.findall(t.get("d", ""))))
    punto = circulos[0]

    tokens = leer_paleta()
    # La paleta del brand kit: superficie, texto, acento y cian.
    relleno.set("fill", tokens["--hf-surface"])
    contorno.set("stroke", tokens["--hf-muted"])
    contorno.set("stroke-opacity", "0.28")
    n.set("stroke", tokens["--hf-text"])
    diagonal.set("stroke", tokens["--hf-accent"])
    punto.set("fill", tokens["--hf-ia"])

    elementos = [relleno, contorno, n, diagonal, punto]
    fragmentos = []
    for elemento in elementos:
        texto = ET.tostring(elemento, encoding="unicode")
        texto = re.sub(r'\sxmlns="[^"]*"', "", texto).strip()
        fragmentos.append(texto)
    return viewbox, fragmentos


# ------------------------------------------------------------------- texto --


def _llamar_ayudante(archivo: Path, peso: int, tracking_unidades: float, texto: str) -> dict:
    proceso = subprocess.run(
        [
            "node",
            str(AYUDANTE_TEXTO),
            str(archivo),
            str(peso),
            f"{tracking_unidades:.4f}",
            texto,
        ],
        capture_output=True,
        text=True,
    )
    if proceso.returncode != 0:
        raise ErrorGenerador(
            f"el ayudante de texto falló ({proceso.returncode}): {proceso.stderr.strip()}"
        )
    return json.loads(proceso.stdout)


def texto_a_trazos(texto: str, familia: str, peso: int, tracking_px: float, tamano: float) -> dict:
    """
    Convierte una cadena en trazados (con `fontkit`, vía el ayudante node).

    Devuelve las métricas en unidades de fuente y el ancho en píxeles, ya con
    el `tracking` aplicado (el tracking entra en px y se pasa a unidades de
    fuente).
    """
    if not AYUDANTE_TEXTO.exists():
        raise ErrorGenerador(f"falta {AYUDANTE_TEXTO}")
    archivo = FUENTES[familia]
    if not archivo.exists():
        raise ErrorGenerador(
            f"falta la fuente {archivo}: corrí `npm install` en astro-front/"
        )
    # El tracking se pide en px, pero el motor de texto trabaja en unidades de
    # fuente (1 em = `upem` unidades): primero se pregunta el `upem`.
    upem = _llamar_ayudante(archivo, peso, 0.0, texto)["upem"]
    tracking_unidades = tracking_px / tamano * upem

    datos = _llamar_ayudante(archivo, peso, tracking_unidades, texto)
    escala = tamano / datos["upem"]
    datos["ancho_px"] = datos["ancho"] * escala
    datos["escala"] = escala
    datos["tracking_unidades"] = tracking_unidades
    return datos


def frag_glifos(
    corrida: dict,
    segmentos: list[tuple[int, int, str]],
    x: float,
    linea_base: float,
) -> str:
    """
    Un `<g>` con un trazado por glifo, coloreado por segmento.

    `segmentos` es una lista de (desde, hasta, color) sobre el índice de
    carácter del texto: así "ext-" va en un color e "IA" en otro, con la
    composición tipográfica intacta.
    """
    escala = corrida["escala"]
    partes = [
        f'<g transform="translate({x:.4f},{linea_base:.4f}) scale({escala:.6f},{-escala:.6f})">'
    ]
    for glifo in corrida["glifos"]:
        if not glifo["d"]:
            continue
        color = color_del_segmento(glifo["indice"], segmentos)
        partes.append(
            f'<path d="{glifo["d"]}" fill="{color}" transform="translate({glifo["x"]},0)"/>'
        )
    partes.append("</g>")
    return "".join(partes)


def color_del_segmento(indice: int, segmentos: list[tuple[int, int, str]]) -> str:
    for desde, hasta, color in segmentos:
        if desde <= indice < hasta:
            return color
    return segmentos[-1][2] if segmentos else "#ffffff"


# ----------------------------------------------------------------- layout --


def ajustar(
    contenido_ancho: float,
    contenido_alto: float,
    lienzo_ancho: int,
    lienzo_alto: int,
    margen_por_unidad: float,
) -> tuple[float, float, float]:
    """
    Escala el contenido al lienzo dejando un margen de respiro.

    El margen se mide en el ancho de un trazo de la N, que depende de la
    escala: por eso se itera hasta que deja de cambiar.
    """
    margen = 0.0
    escala = 1.0
    for _ in range(12):
        escala = min(
            (lienzo_ancho - 2 * margen) / contenido_ancho,
            (lienzo_alto - 2 * margen) / contenido_alto,
        )
        nuevo = margen_por_unidad * escala
        if abs(nuevo - margen) < 1e-6:
            margen = nuevo
            break
        margen = nuevo
    return escala, margen, escala


def construir_navbar(tokens: dict[str, str], isotipo: list[str], lado_viewbox: float) -> tuple[str, int, int]:
    """Lockup horizontal compacto: isotipo + "ext-IA" + sello de Hefesto."""
    lienzo = (320, 88)
    lado_isotipo = 64.0
    separacion = 12.0
    x_texto = lado_isotipo + separacion

    palabra = texto_a_trazos("ext-IA", "titulo", 700, 0.0, 30.0)
    sello = texto_a_trazos("POWERED BY HEFESTO", "mono", 600, 1.6, 9.5)

    texto_ancho = max(palabra["ancho_px"], sello["ancho_px"])
    contenido_ancho = x_texto + texto_ancho
    contenido_alto = lado_isotipo

    escala, margen, _ = ajustar(
        contenido_ancho,
        contenido_alto,
        lienzo[0],
        lienzo[1],
        TRAZO_N / lado_viewbox * lado_isotipo,
    )
    dx = (lienzo[0] - contenido_ancho * escala) / 2
    dy = (lienzo[1] - contenido_alto * escala) / 2

    cuerpo = [
        f'<g transform="translate({dx:.4f},{dy:.4f}) scale({escala:.6f})">',
        f'<g transform="translate(0,0) scale({lado_isotipo / lado_viewbox:.6f})">',
        "".join(isotipo),
        "</g>",
        frag_glifos(
            palabra,
            [(0, 4, tokens["--hf-text"]), (4, 6, tokens["--hf-accent"])],
            x_texto,
            41.0,
        ),
        frag_glifos(
            sello,
            [(0, 19, tokens["--hf-muted"])],
            x_texto,
            58.0,
        ),
        "</g>",
    ]
    return "".join(cuerpo), lienzo[0], lienzo[1]


def construir_vertical(tokens: dict[str, str], isotipo: list[str], lado_viewbox: float) -> tuple[str, int, int]:
    """Lockup vertical completo: isotipo + "Next-IA" + sello de Hefesto."""
    lienzo = (480, 640)
    lado_isotipo = 170.0
    separacion = 62.0

    palabra = texto_a_trazos("Next-IA", "titulo", 800, 0.0, 64.0)
    sello = texto_a_trazos("POWERED BY HEFESTO", "mono", 600, 3.4, 15.0)

    linea_base_palabra = lado_isotipo + separacion + palabra["alturaMayuscula"] * palabra["escala"]
    linea_base_sello = linea_base_palabra + 34.0

    contenido_ancho = max(
        lado_isotipo, palabra["ancho_px"], sello["ancho_px"]
    )
    contenido_alto = linea_base_sello

    escala, margen, _ = ajustar(
        contenido_ancho,
        contenido_alto,
        lienzo[0],
        lienzo[1],
        TRAZO_N / lado_viewbox * lado_isotipo,
    )
    dx = (lienzo[0] - contenido_ancho * escala) / 2
    dy = (lienzo[1] - contenido_alto * escala) / 2

    centro = contenido_ancho / 2
    cuerpo = [
        f'<g transform="translate({dx:.4f},{dy:.4f}) scale({escala:.6f})">',
        f'<g transform="translate({centro - lado_isotipo / 2:.4f},0) scale({lado_isotipo / lado_viewbox:.6f})">',
        "".join(isotipo),
        "</g>",
        frag_glifos(
            palabra,
            [
                (0, 4, tokens["--hf-text"]),
                (4, 5, tokens["--hf-ia"]),
                (5, 7, tokens["--hf-accent"]),
            ],
            centro - palabra["ancho_px"] / 2,
            linea_base_palabra,
        ),
        frag_glifos(
            sello,
            [(0, 19, tokens["--hf-muted"])],
            centro - sello["ancho_px"] / 2,
            linea_base_sello,
        ),
        "</g>",
    ]
    return "".join(cuerpo), lienzo[0], lienzo[1]


# ------------------------------------------------------------------ salida --


def escribir_svg(nombre: str, cuerpo: str, ancho: int, alto: int, titulo: str) -> Path:
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{ancho}" height="{alto}" '
        f'viewBox="0 0 {ancho} {alto}" role="img" aria-label="{titulo}">\n'
        f"  <title>{titulo}</title>\n"
        f"  {cuerpo}\n"
        f"</svg>\n"
    )
    DESTINO.mkdir(parents=True, exist_ok=True)
    ruta = DESTINO / f"{nombre}.svg"
    ruta.write_text(svg, encoding="utf-8")
    return ruta


def rasterizar(svg: Path, png: Path, ancho: int, alto: int) -> None:
    """SVG → PNG con `sharp`, que ya está instalado como dependencia de astro."""
    js = (
        "const sharp=require('sharp');const fs=require('fs');"
        f"const buf=fs.readFileSync({str(svg)!r});"
        f"sharp(buf).resize({ancho},{alto}).png().toFile({str(png)!r})"
        ".then((info)=>console.log(JSON.stringify(info)))"
        ".catch((e)=>{console.error(e.message);process.exit(1);});"
    )
    proceso = subprocess.run(
        ["node", "-e", js], cwd=RAIZ, capture_output=True, text=True
    )
    if proceso.returncode != 0:
        raise ErrorGenerador(f"sharp no pudo rasterizar {svg.name}: {proceso.stderr.strip()}")


def main() -> int:
    try:
        tokens = leer_paleta()
        viewbox, isotipo = leer_isotipo()
        ancho_viewbox = float(viewbox.split()[2])
        alto_viewbox = float(viewbox.split()[3])
        if ancho_viewbox != alto_viewbox:
            raise ErrorGenerador("el isotipo del repo no es cuadrado")

        cuerpos = {
            "next-ia-logo-navbar": construir_navbar(tokens, isotipo, ancho_viewbox),
            "next-ia-logo-vertical": construir_vertical(tokens, isotipo, ancho_viewbox),
        }
        titulos = {
            "next-ia-logo-navbar": "Next-IA, marca de Hefesto",
            "next-ia-logo-vertical": "Next-IA, marca de Hefesto",
        }
        for nombre, (cuerpo, ancho, alto) in cuerpos.items():
            svg = escribir_svg(nombre, cuerpo, ancho, alto, titulos[nombre])
            png = DESTINO / f"{nombre}.png"
            rasterizar(svg, png, ancho, alto)
            print(f"{svg.relative_to(RAIZ)}  {ancho}×{alto}")
            print(f"{png.relative_to(RAIZ)}  {ancho}×{alto}")
    except ErrorGenerador as error:
        print(f"generar-marca: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
