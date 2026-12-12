/**
 * El contraste real (`[3b]` de `verificar-visual.mjs`) se muestrea sobre la
 * tinta del texto, no sobre la caja del elemento: un rótulo corto dentro de un
 * bloque ancho deja la mayor parte de la caja sin glifos.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { puntosMuestreo } from "../scripts/puntos-muestreo.mjs";

const PUNTOS = [
  { x: 0.5, y: 0.5 },
  { x: 0.12, y: 0.25 },
  { x: 0.88, y: 0.25 },
  { x: 0.12, y: 0.75 },
  { x: 0.88, y: 0.75 },
];

const caja = { x: 0, y: 0, width: 768, height: 14 };

/** Pasa un punto relativo a la caja a píxeles absolutos. */
const absoluto = (p: { x: number; y: number }) => ({
  x: caja.x + p.x * caja.width,
  y: caja.y + p.y * caja.height,
});

describe("puntosMuestreo", () => {
  it("con un rectángulo de texto de 60 px, todos los puntos caen dentro de él", () => {
    const tinta = { x: 0, y: 0, width: 60, height: 14 };
    const puntos = puntosMuestreo(caja, [tinta], PUNTOS);
    expect(puntos).toHaveLength(PUNTOS.length);
    for (const punto of puntos) {
      const { x, y } = absoluto(punto);
      expect(x).toBeGreaterThanOrEqual(tinta.x);
      expect(x).toBeLessThanOrEqual(tinta.x + tinta.width);
      expect(y).toBeGreaterThanOrEqual(tinta.y);
      expect(y).toBeLessThanOrEqual(tinta.y + tinta.height);
    }
  });

  it("conserva las proporciones dentro del rectángulo de tinta", () => {
    const tinta = { x: 100, y: 0, width: 60, height: 14 };
    const puntos = puntosMuestreo(caja, [tinta], PUNTOS).map(absoluto);
    expect(puntos[1]!.x).toBeCloseTo(100 + 0.12 * 60);
    expect(puntos[2]!.x).toBeCloseTo(100 + 0.88 * 60);
    expect(puntos[0]!.y).toBeCloseTo(7);
  });

  it("sin rectángulos de texto devuelve los puntos de la caja del elemento", () => {
    expect(puntosMuestreo(caja, [], PUNTOS)).toEqual(PUNTOS);
  });

  it("ignora rectángulos de área cero", () => {
    expect(puntosMuestreo(caja, [{ x: 5, y: 0, width: 0, height: 14 }], PUNTOS)).toEqual(PUNTOS);
  });
});

describe("el arnés usa puntosMuestreo", () => {
  const arnes = readFileSync(
    fileURLToPath(new URL("../scripts/verificar-visual.mjs", import.meta.url)),
    "utf8",
  );

  it("importa puntos-muestreo.mjs y llama a puntosMuestreo", () => {
    expect(arnes).toContain('from "./puntos-muestreo.mjs"');
    const sinImport = arnes
      .split("\n")
      .filter((linea) => !linea.includes('from "./puntos-muestreo.mjs"'))
      .join("\n");
    expect(sinImport).toContain("puntosMuestreo(");
  });
});
