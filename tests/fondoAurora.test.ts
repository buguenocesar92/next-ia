/**
 * Las manchas que anima GSAP (`src/scripts/fondo.ts`, selectores
 * `[data-mancha]`) no llevan `filter`: un `blur` sobre una capa fija que se
 * mueve en cada frame obliga a repintar y difuminar toda la ventana, y eso
 * llevaba el clic por encima de 600 ms (`[2c]`). La suavidad la da el
 * `radial-gradient`.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const leer = (ruta: string) =>
  readFileSync(fileURLToPath(new URL(ruta, import.meta.url)), "utf8");

const componente = leer("../src/components/FondoAurora.astro");
const script = leer("../src/scripts/fondo.ts");

/** Etiquetas de apertura del marcado que llevan `data-mancha`. */
const manchas = [...componente.matchAll(/<[a-z]+\b[^>]*\bdata-mancha\b[^>]*>/g)].map((m) => m[0]);

describe("FondoAurora: manchas animadas sin filter", () => {
  it("el script anima exactamente los elementos [data-mancha]", () => {
    expect(script).toMatch(/querySelectorAll<HTMLElement>\("\[data-mancha\]"\)/);
    expect(manchas).toHaveLength(2);
  });

  it("ninguna mancha animada lleva clase blur- ni filter:", () => {
    for (const etiqueta of manchas) {
      expect(etiqueta).not.toMatch(/\bblur-/);
      expect(etiqueta).not.toMatch(/filter\s*:/);
    }
  });

  it("el script no anima filter", () => {
    expect(script).not.toMatch(/\bfilter\b/);
  });

  it("la suavidad sigue saliendo de un radial-gradient en cada mancha", () => {
    for (const etiqueta of manchas) {
      expect(etiqueta).toMatch(/radial-gradient\(/);
    }
  });
});

/**
 * Los halos del hero (`Hero.astro`, `[data-parallax]`) los desplaza
 * `src/scripts/animaciones.ts` en cada frame de scroll: mismo coste de
 * repintado que las manchas si llevan `filter`.
 */
const hero = leer("../src/components/Hero.astro");
const animaciones = leer("../src/scripts/animaciones.ts");
const capasParallax = [...hero.matchAll(/<[a-z]+\b[^>]*\bdata-parallax\b[^>]*>/g)].map((m) => m[0]);
const halos = capasParallax.filter((etiqueta) => /radial-gradient\(circle/.test(etiqueta));

describe("Hero: halos con parallax sin filter", () => {
  it("el script anima los [data-parallax] y hay dos halos", () => {
    expect(animaciones).toMatch(/toArray<HTMLElement>\("\[data-parallax\]"\)/);
    expect(halos).toHaveLength(2);
  });

  it("ninguna capa con parallax lleva clase blur- ni filter:", () => {
    for (const etiqueta of capasParallax) {
      expect(etiqueta).not.toMatch(/\bblur-/);
      expect(etiqueta).not.toMatch(/filter\s*:/);
    }
  });

  it("los halos se suavizan con paradas color-mix del radial-gradient", () => {
    for (const etiqueta of halos) {
      expect(etiqueta).toMatch(/color-mix\(in srgb,/);
    }
  });
});

/**
 * La capa de aurora es decoración de fondo: si va por encima del contenido
 * (z-index positivo), sus anillos y su grano se pintan sobre la banda naranja
 * y el pie de página, que se ven lavados.
 */
describe("FondoAurora: detrás del contenido", () => {
  it("la capa fija usa un z-index negativo", () => {
    const raiz = componente.match(/<div\s+data-fondo-aurora[^>]*>/)?.[0] ?? "";
    expect(raiz).toMatch(/\bfixed\b/);
    expect(raiz).toMatch(/(^|\s)-z-10(\s|")/);
    expect(raiz).not.toMatch(/(^|\s)z-10(\s|")/);
  });
});
