#!/usr/bin/env node
/**
 * Convierte una cadena en TRAZADOS SVG con la fuente variable del repo.
 *
 * Un logotipo no depende de que el visitante tenga la fuente instalada: los
 * glifos salen como curvas, no como `<text>`. Así el SVG y el PNG se ven
 * igual en cualquier navegador, en cualquier sistema y sin pedirle nada a
 * nadie.
 *
 * La fuente se instancia en el peso que se le pida (`wght`), así que el
 * wordmark usa de verdad Plus Jakarta Sans en 700 u 800, y el sello técnico
 * JetBrains Mono en 600.
 *
 * Uso:  node marca-texto.mjs <fuente.woff2> <peso> <tracking> <texto>
 *
 *   · <fuente.woff2>  archivo de la fuente variable (woff2 de @fontsource)
 *   · <peso>          eje `wght` de la instancia (400, 600, 700, 800…)
 *   · <tracking>      espacio entre glifos, en unidades de fuente
 *   · <texto>         la cadena a convertir
 *
 * Salida: JSON por stdout con las métricas y un glifo por carácter.
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const fontkit = require("fontkit");

const [, , archivoFuente, pesoCrudo, trackingCrudo, ...resto] = process.argv;
const texto = resto.join(" ");

if (!archivoFuente || !pesoCrudo || trackingCrudo === undefined || !texto) {
  console.error(
    "uso: node marca-texto.mjs <fuente.woff2> <peso> <tracking> <texto>",
  );
  process.exit(2);
}

const peso = Number(pesoCrudo);
const tracking = Number(trackingCrudo);

const fuente = fontkit.create(readFileSync(archivoFuente));
const instancia = fuente.getVariation({ wght: peso });
const corrida = instancia.layout(texto);

const glifos = [];
let x = 0;
for (let indice = 0; indice < corrida.glyphs.length; indice += 1) {
  const glifo = corrida.glyphs[indice];
  const posicion = corrida.positions[indice];
  const tieneContorno = Boolean(glifo.path && glifo.path.commands.length > 0);
  glifos.push({
    d: tieneContorno ? glifo.path.toSVG() : "",
    x,
    indice: corrida.stringIndices ? corrida.stringIndices[indice] : indice,
  });
  x += posicion.xAdvance + tracking;
}

process.stdout.write(
  JSON.stringify({
    upem: fuente.unitsPerEm,
    ascendente: fuente.ascent,
    descendente: fuente.descent,
    alturaMayuscula: fuente.capHeight,
    ancho: x - tracking,
    glifos,
  }),
);
