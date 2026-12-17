/**
 * Rediseño «Instrumento» (17-dic-2026): el hero lleva el núcleo 3D en un marco
 * (no un vídeo fijo de fondo, que tapaba el pie) y la página lleva el video de
 * presentación, que sólo parte cuando el visitante lo pide.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const RAIZ = resolve(fileURLToPath(new URL("..", import.meta.url)));
const leer = (ruta: string) => readFileSync(resolve(RAIZ, ruta), "utf8");

describe("hero del rediseño", () => {
  const hero = leer("src/components/Hero.astro");

  it("no vuelve a fijar un vídeo a la ventana", () => {
    expect(hero).not.toMatch(/class="[^"]*\bfixed\b/);
  });

  it("el marco del núcleo trae vídeo, canvas, pie y botón de pausa", () => {
    expect(hero).toContain("data-nucleo");
    expect(hero).toContain("<canvas");
    expect(hero).toContain('id="nucleo-pie"');
    expect(hero).toContain("data-pausa-nucleo");
    expect(hero).toMatch(/<video[^>]*preload="none"/);
    expect(hero).not.toMatch(/<video[^>]*\bautoplay\b/);
  });

  it("el script del núcleo carga three y gsap de forma diferida", () => {
    const script = leer("src/scripts/nucleo3d.ts");
    expect(script).toContain('import("three")');
    expect(script).toContain('import("gsap")');
    expect(script).not.toMatch(/^import [^t].*from "three"/m);
    expect(script).toContain("prefers-reduced-motion: reduce");
  });
});

describe("video de presentación", () => {
  const seccion = leer("src/components/Presentacion.astro");

  it("tiene controles, no parte solo y no se descarga antes de tiempo", () => {
    expect(seccion).toMatch(/<video[^>]*\bcontrols\b/);
    expect(seccion).toMatch(/<video[^>]*preload="none"/);
    expect(seccion).not.toMatch(/<video[^>]*\bautoplay\b/);
    expect(seccion).toContain('poster="/video/presentacion-poster.webp"');
  });

  it("los archivos existen y pesan menos de 3 MB cada uno", () => {
    for (const relativo of [
      "public/video/presentacion.mp4",
      "public/video/presentacion.webm",
      "public/video/presentacion-poster.webp",
      "public/video/nucleo-loop.mp4",
      "public/video/nucleo-loop.webm",
      "public/video/nucleo-poster.webp",
    ]) {
      const ruta = resolve(RAIZ, relativo);
      expect(existsSync(ruta), `${relativo} no existe`).toBe(true);
      expect(statSync(ruta).size, `${relativo} pesa demasiado`).toBeLessThan(3 * 1024 * 1024);
    }
  });

  it("la página la monta justo después de las cifras", () => {
    const indice = leer("src/pages/index.astro");
    expect(indice.indexOf("<Presentacion />")).toBeGreaterThan(indice.indexOf("<Cifras />"));
  });
});
