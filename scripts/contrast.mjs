#!/usr/bin/env node
/**
 * Medición de contraste WCAG 2.2 de la paleta de Next-IA.
 *
 * Calcula la razón de contraste (WCAG 2.x, fórmula de luminancia relativa)
 * de cada par de color que la landing usa de verdad, y dice si cumple:
 *   · 4.5:1 para texto normal
 *   · 3.0:1 para texto grande (≥18.66px bold o ≥24px) y para límites de
 *     componentes de interfaz (1.4.11)
 *
 * Uso:  npm run contrast            (imprime la tabla)
 *       npm run contrast -- --md    (imprime sólo el markdown, para pegar)
 *
 * Los valores salen de `src/styles/global.css`: no hay copia de la paleta
 * acá. Si cambias la paleta, corre esto y actualiza `docs/CONTRASTE.md`.
 *
 * Lee los tokens tal cual están escritos, así que los que son un alias
 * (`var(--hf-*)`) se resuelven siguiendo la cadena, y los colores con alfa
 * (los bordes sutiles) se miden compuestos sobre el fondo real: un borde
 * translúcido no se puede medir como si fuera opaco.
 */

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const CSS = fileURLToPath(new URL("../src/styles/global.css", import.meta.url));

/* --- lectura de tokens ---------------------------------------------------- */

/** Custom properties del CSS, con el valor crudo tal como está escrito. */
function tokensDelCss(css) {
  const salida = {};
  const patron = /(?<![\w-])(--[A-Za-z0-9-]+)\s*:\s*([^;{}]+);/g;
  for (const coincidencia of css.matchAll(patron)) {
    const [, nombre, valor] = coincidencia;
    if (nombre !== undefined && valor !== undefined) {
      salida[nombre] = valor.trim();
    }
  }
  return salida;
}

/**
 * Un color del CSS a `{r, g, b, a}`. Acepta `#rgb`, `#rrggbb`, `rgb(...)` y
 * `rgba(...)`, en sintaxis con comas o con barra (`rgb(6 182 212 / 0.35)`).
 * Devuelve `null` si el valor no es un color (un gradiente, un `0 0 0 4px`…).
 */
function leerColor(valor) {
  if (typeof valor !== "string") return null;
  const texto = valor.trim();

  const corto = /^#([0-9a-f]{3})$/i.exec(texto);
  if (corto) {
    const d = corto[1];
    return {
      r: parseInt(d[0] + d[0], 16),
      g: parseInt(d[1] + d[1], 16),
      b: parseInt(d[2] + d[2], 16),
      a: 1,
    };
  }

  const largo = /^#([0-9a-f]{6})$/i.exec(texto);
  if (largo) {
    const d = largo[1];
    return {
      r: parseInt(d.slice(0, 2), 16),
      g: parseInt(d.slice(2, 4), 16),
      b: parseInt(d.slice(4, 6), 16),
      a: 1,
    };
  }

  const rgb = /^rgba?\(([^)]+)\)$/i.exec(texto);
  if (rgb) {
    const partes = rgb[1].split("/");
    const numeros = partes[0]
      .trim()
      .split(/[\s,]+/)
      .filter((parte) => parte.length > 0)
      .map(Number);
    if (numeros.length < 3 || numeros.some((n) => !Number.isFinite(n))) {
      return null;
    }
    let alfa = 1;
    if (partes.length > 1) {
      // Sintaxis moderna: `rgb(6 182 212 / 0.35)`.
      alfa = Number(partes[1].trim());
    } else if (numeros.length > 3) {
      // Sintaxis con comas: `rgba(148, 163, 184, 0.16)`.
      alfa = numeros[3];
    }
    if (!Number.isFinite(alfa)) alfa = 1;
    return {
      r: numeros[0],
      g: numeros[1],
      b: numeros[2],
      a: Math.max(0, Math.min(1, alfa)),
    };
  }

  return null;
}

/**
 * Resuelve el color de un token. Si el token es un alias (`var(--otro)`) se
 * sigue la cadena; si no es un color, no hay nada que medir.
 */
function colorDelToken(nombre, tokens, profundidad = 0) {
  if (profundidad > 8) return null;
  const bruto = tokens[nombre];
  if (bruto === undefined) return null;
  const referencia = /^var\(\s*(--[A-Za-z0-9-]+)\s*\)$/.exec(bruto);
  if (referencia) {
    return colorDelToken(referencia[1], tokens, profundidad + 1);
  }
  return leerColor(bruto);
}

/** Cómo se escribe el color en la tabla: hexadecimal, o el alfa si lo tiene. */
function nombreDelColor(color) {
  const canal = (v) =>
    Math.max(0, Math.min(255, Math.round(v)))
      .toString(16)
      .padStart(2, "0");
  const hex = `#${canal(color.r)}${canal(color.g)}${canal(color.b)}`;
  if (color.a >= 1) return hex.toUpperCase();
  return `${hex.toUpperCase()} @ ${Math.round(color.a * 100)}%`;
}

/** Rol del par medido → token real del CSS. */
const ROLES = {
  fondo: "--hf-bg",
  superficie: "--hf-surface",
  "superficie-2": "--hf-surface-2",
  "superficie-3": "--hf-surface-3",
  texto: "--hf-text",
  muted: "--hf-muted",
  borde: "--hf-border",
  "borde-2": "--hf-border-2",
  "borde-3": "--hf-border-3",
  energia: "--hf-accent",
  "energia-fuerte": "--hf-accent-strong",
  ia: "--hf-ia",
  "ia-fuerte": "--hf-ia-strong",
  "on-accent": "--hf-on-accent",
  // El texto de error del formulario se pinta con el rojo claro
  // (`--hf-danger-text`), que es el token `destructive` de shadcn.
  error: "--destructive",
  // El rojo oficial del brand kit: sirve para bordes y acentos, no para
  // texto sobre una tarjeta (da 4,30:1).
  peligro: "--hf-danger",
  exito: "--hf-success",
  aviso: "--hf-warning",
  "texto-2": "--hf-text-2",
  "fondo-profundo": "--hf-bg-deep",
  "energia-300": "--hf-accent-300",
};

const TOKENS = tokensDelCss(readFileSync(CSS, "utf8"));

const PALETA = Object.fromEntries(
  Object.entries(ROLES).map(([rol, token]) => {
    const color = colorDelToken(token, TOKENS);
    if (!color) {
      throw new Error(`global.css no define ${token} (rol "${rol}")`);
    }
    return [rol, color];
  }),
);

/** Pares medidos: [foreground, background, tipo, mínimo, para qué]. */
const PARES = [
  ["texto", "fondo", "texto", 4.5, "Cuerpo de texto sobre el fondo de la página"],
  ["texto", "superficie", "texto", 4.5, "Texto sobre tarjetas y superficies"],
  ["texto", "superficie-2", "texto", 4.5, "Texto sobre superficies elevadas (hover)"],
  ["texto", "superficie-3", "texto", 4.5, "Texto sobre la superficie más elevada"],
  ["muted", "fondo", "texto", 4.5, "Texto secundario sobre el fondo"],
  ["muted", "superficie", "texto", 4.5, "Texto secundario sobre tarjeta"],
  ["muted", "superficie-2", "texto", 4.5, "Texto secundario sobre superficie elevada"],
  ["muted", "superficie-3", "texto", 4.5, "Texto secundario sobre la superficie más elevada"],
  ["on-accent", "energia", "texto", 4.5, "Texto del botón primario naranja"],
  ["on-accent", "energia-fuerte", "texto", 4.5, "Texto del botón primario en hover"],
  ["texto", "energia", "informativo", 0, "NO SE USA: el botón naranja lleva texto oscuro (6,43:1). El texto claro sobre naranja quedaría en 2,68:1"],
  ["ia", "fondo", "texto", 4.5, "Acento IA (cian) como texto sobre el fondo"],
  ["ia", "superficie", "texto", 4.5, "Acento IA (cian) como texto sobre tarjeta"],
  ["ia-fuerte", "fondo", "texto", 4.5, "Cian claro como texto sobre el fondo"],
  ["ia-fuerte", "superficie", "texto", 4.5, "Cian claro como texto sobre tarjeta"],
  ["energia", "fondo", "texto", 4.5, "Naranja como texto de acento sobre el fondo"],
  ["energia", "superficie", "texto", 4.5, "Naranja como texto de acento sobre tarjeta"],
  ["energia-fuerte", "fondo", "texto", 4.5, "Naranja de hover como texto sobre el fondo"],
  ["error", "superficie", "texto", 4.5, "Mensajes de error del formulario"],
  ["error", "fondo", "texto", 4.5, "Mensajes de error sobre el fondo"],
  ["peligro", "fondo", "ui", 3, "Rojo oficial como límite o acento de estado sobre el fondo"],
  ["peligro", "superficie", "ui", 3, "Rojo oficial como límite o acento de estado sobre tarjeta"],
  ["exito", "fondo", "texto", 4.5, "Mensajes de éxito sobre el fondo"],
  ["exito", "superficie", "texto", 4.5, "Mensajes de éxito sobre tarjeta"],
  ["aviso", "fondo", "texto", 4.5, "Mensajes de aviso sobre el fondo"],
  ["aviso", "superficie", "texto", 4.5, "Mensajes de aviso sobre tarjeta"],
  ["texto", "ia", "informativo", 0, "NO SE USA: sobre el cian se usa texto oscuro o el cian sobre superficie. El texto claro sobre cian quedaría en 2,32:1"],
  ["borde-3", "fondo", "ui", 3, "Borde de campos de formulario sobre el fondo"],
  ["borde-3", "superficie", "ui", 3, "Borde de campos de formulario sobre tarjeta"],
  ["borde-2", "fondo", "informativo", 0, "NO SE USA: los bordes de control usan `--hf-border-3` (3,79:1). Este token queda para separadores"],
  ["energia", "fondo", "ui", 3, "Límite del botón primario contra el fondo"],
  ["ia", "fondo", "ui", 3, "Límite de un control de acento contra el fondo"],
  ["texto", "fondo", "ui", 3, "Indicador de foco (outline) contra el fondo"],
  ["texto", "superficie", "ui", 3, "Indicador de foco contra una tarjeta"],
  ["borde", "fondo", "decorativo", 0, "Bordes decorativos de tarjeta y separadores (1.4.11 no aplica)"],
  ["borde", "superficie", "decorativo", 0, "Separadores dentro de tarjeta (decorativo)"],
  ["texto-2", "fondo", "texto", 4.5, "Texto de cuerpo sobre el fondo"],
  ["texto-2", "fondo-profundo", "texto", 4.5, "Texto de cuerpo sobre las secciones alternas"],
  ["texto-2", "superficie", "texto", 4.5, "Texto de cuerpo sobre tarjeta"],
  ["muted", "fondo-profundo", "texto", 4.5, "Texto secundario sobre las secciones alternas"],
  ["energia", "fondo-profundo", "texto", 4.5, "Naranja como texto sobre las secciones alternas"],
  ["fondo", "energia", "ui", 3, "Foco y borde oscuros en la banda naranja"],
  ["energia-300", "fondo", "texto", 4.5, "Naranja claro como texto sobre el fondo"],
  ["energia-300", "superficie", "texto", 4.5, "Naranja claro como texto sobre tarjeta"],
  ["energia-300", "fondo-profundo", "texto", 4.5, "Naranja claro como texto sobre las secciones alternas"],
];

/* --- cálculo -------------------------------------------------------------- */

/** Canal sRGB con la curva de WCAG 2.x. */
function canal(v) {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminancia(color) {
  return (
    0.2126 * canal(color.r) + 0.7152 * canal(color.g) + 0.0722 * canal(color.b)
  );
}

/** Compone un color con alfa sobre un fondo opaco (lo que se ve de verdad). */
function componer(frente, fondo) {
  if (frente.a >= 1) return frente;
  return {
    r: frente.r * frente.a + fondo.r * (1 - frente.a),
    g: frente.g * frente.a + fondo.g * (1 - frente.a),
    b: frente.b * frente.a + fondo.b * (1 - frente.a),
    a: 1,
  };
}

/**
 * Razón de contraste entre dos colores. Acepta `#rrggbb`, `rgb(...)`,
 * `rgba(...)` o un color ya parseado. Si el color de frente tiene alfa, se
 * compone sobre el fondo antes de medir.
 */
export function contraste(colorA, colorB) {
  const a = typeof colorA === "string" ? leerColor(colorA) : colorA;
  const b = typeof colorB === "string" ? leerColor(colorB) : colorB;
  if (!a || !b) {
    throw new Error("contraste(): color inválido");
  }
  const frente = componer(a, b);
  const la = luminancia(frente);
  const lb = luminancia(b);
  const claro = Math.max(la, lb);
  const oscuro = Math.min(la, lb);
  return (claro + 0.05) / (oscuro + 0.05);
}

function formato(ratio) {
  return `${ratio.toFixed(2)}:1`;
}

const filas = PARES.map(([fg, bg, tipo, minimo, uso]) => {
  const ratio = contraste(PALETA[fg], PALETA[bg]);
  const cumple = tipo === "decorativo" || tipo === "informativo" ? true : ratio >= minimo;
  return { fg, bg, tipo, minimo, uso, ratio, cumple };
});

const soloMarkdown = process.argv.includes("--md");

if (!soloMarkdown) {
  console.log("Contraste WCAG 2.2 — paleta Next-IA\n");
  for (const fila of filas) {
    const estado = fila.cumple ? "OK  " : "FALLA";
    console.log(
      `${estado} ${fila.fg} sobre ${fila.bg}: ${formato(fila.ratio)} (mín. ${fila.minimo}:1) — ${fila.uso}`,
    );
  }
  const fallas = filas.filter((f) => !f.cumple);
  console.log(
    `\n${filas.length - fallas.length}/${filas.length} pares cumplen. ` +
      (fallas.length ? `FALLAN: ${fallas.map((f) => `${f.fg}/${f.bg}`).join(", ")}` : "Ninguno falla."),
  );
  process.exitCode = fallas.length > 0 ? 1 : 0;
} else {
  console.log(
    "| Elemento | Par | Razón | Mínimo | Estado |\n| --- | --- | --- | --- | --- |",
  );
  for (const fila of filas) {
    console.log(
      `| ${fila.uso} | \`${nombreDelColor(PALETA[fila.fg])}\` sobre \`${nombreDelColor(PALETA[fila.bg])}\` | ${formato(fila.ratio)} | ${fila.minimo}:1 | ${fila.cumple ? "Cumple" : "**NO CUMPLE**"} |`,
    );
  }
}
