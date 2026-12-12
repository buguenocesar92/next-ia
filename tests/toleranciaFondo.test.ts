/**
 * La tolerancia de fondo decide CON QUÉ razón se mide el contraste real, nunca
 * si se salta la medición.
 *
 * El arnés (`scripts/verificar-visual.mjs`, comprobación `[3b]`) mide el glifo
 * renderizado contra el fondo renderizado. Cuando el píxel real se aparta del
 * color sólido de la cadena CSS más de `TOLERANCIA_FONDO`, el fondo no es
 * uniforme y sólo vale la razón del render: el color de token contra un único
 * píxel no representa lo que se ve.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import {
  TOLERANCIA_FONDO,
  decidirMedicion,
  desvioFondo,
  razonEfectiva,
} from "../scripts/tolerancia-fondo.mjs";

describe("TOLERANCIA_FONDO", () => {
  it("vale 4 por canal", () => {
    expect(TOLERANCIA_FONDO).toBe(4);
  });
});

describe("decidirMedicion", () => {
  it("mide el render cuando el desvío supera la tolerancia (límite estricto)", () => {
    expect(decidirMedicion({ desvio: 10 })).toBe("MEDIR_RENDER");
    expect(decidirMedicion({ desvio: 2 })).toBe("MEDIR");
    expect(decidirMedicion({ desvio: 4 })).toBe("MEDIR");
    expect(decidirMedicion({ desvio: null })).toBe("MEDIR");
  });

  it("nunca salta la medición", () => {
    for (const desvio of [null, 0, 1, 4, 5, 50, 255]) {
      expect(decidirMedicion({ desvio })).not.toBe("NO VERIFICABLE");
    }
  });
});

describe("desvioFondo", () => {
  it("devuelve la mayor diferencia por canal sobre todos los puntos", () => {
    expect(desvioFondo([{ fondo: [0, 0, 0] }], { r: 0, g: 0, b: 0 })).toBe(0);
    expect(desvioFondo([{ fondo: [10, 4, 4] }], { r: 4, g: 4, b: 4 })).toBe(6);
    expect(
      desvioFondo([{ fondo: [1, 1, 1] }, { fondo: [4, 20, 4] }], { r: 4, g: 4, b: 4 }),
    ).toBe(16);
  });

  it("devuelve null sin puntos, sin fondo sólido o con fondo translúcido", () => {
    expect(desvioFondo([], { r: 0, g: 0, b: 0 })).toBeNull();
    expect(desvioFondo([{ fondo: [0, 0, 0] }], null)).toBeNull();
    expect(desvioFondo([{ fondo: [0, 0, 0] }], { r: 0, g: 0, b: 0, a: 0.5 })).toBeNull();
  });

  it("acepta un fondo sólido con alfa 1", () => {
    expect(desvioFondo([{ fondo: [10, 4, 4] }], { r: 4, g: 4, b: 4, a: 1 })).toBe(6);
  });
});

describe("razonEfectiva", () => {
  it("con MEDIR usa el render y, si falta, el token", () => {
    expect(razonEfectiva({ decision: "MEDIR", razonMedia: 5, razonToken: 3 })).toBe(5);
    expect(razonEfectiva({ decision: "MEDIR", razonMedia: null, razonToken: 3 })).toBe(3);
  });

  it("con MEDIR_RENDER sólo vale el render", () => {
    expect(razonEfectiva({ decision: "MEDIR_RENDER", razonMedia: 5, razonToken: 3 })).toBe(5);
    expect(
      razonEfectiva({ decision: "MEDIR_RENDER", razonMedia: null, razonToken: 3 }),
    ).toBeNull();
  });
});

describe("el arnés usa el módulo", () => {
  const arnes = readFileSync(
    fileURLToPath(new URL("../scripts/verificar-visual.mjs", import.meta.url)),
    "utf8",
  );
  const sinImport = arnes
    .split("\n")
    .filter((linea) => !linea.includes('from "./tolerancia-fondo.mjs"'))
    .join("\n");

  it("importa tolerancia-fondo.mjs y llama a sus tres funciones", () => {
    expect(arnes).toContain('from "./tolerancia-fondo.mjs"');
    expect(sinImport).toContain("desvioFondo(");
    expect(sinImport).toContain("decidirMedicion(");
    expect(sinImport).toContain("razonEfectiva(");
  });

  it("ya no decide la razón por su cuenta", () => {
    expect(arnes).not.toContain("razonMedia ?? razonToken");
  });
});
