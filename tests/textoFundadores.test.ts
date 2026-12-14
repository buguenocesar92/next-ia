/**
 * Texto vigente del programa de Cupos Fundadores (decision de Cesar, 14-dic-2026).
 * Fuente: consolidado maestro Next-IA v18, secciones 2.3 y 3.1.
 * Se leen los fuentes: el texto no puede volver a la version anterior sin que se vea.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const RAIZ = resolve(fileURLToPath(new URL("..", import.meta.url)));
const leer = (ruta: string) => readFileSync(resolve(RAIZ, ruta), "utf8");

const hero = leer("src/components/Hero.astro");
const cupos = leer("src/components/CuposFundadores.astro");
const preguntas = leer("src/data/preguntas.ts");
const indice = leer("src/pages/index.astro");

describe("texto del programa de Cupos Fundadores", () => {
  it("el hero lleva la propuesta de valor vigente", () => {
    expect(hero).toContain("De PyME a empresa sin fricción");
    expect(hero).toContain("núcleo operativo con IA nativa");
    expect(hero).toContain("Ley 21.719");
  });

  it("la meta descripcion repite la propuesta y la oferta", () => {
    expect(indice).toContain("De PyME a empresa sin fricción");
    expect(indice).toContain("15 Cupos Fundadores");
    expect(indice).toContain("tarifa congelada");
  });

  it("la seccion de cupos lista los cuatro beneficios del programa", () => {
    for (const titulo of [
      "Implementación asistida",
      "Tarifa congelada",
      "Acceso directo al equipo de arquitectura",
      "Auditoría inicial de procesos",
    ]) {
      expect(cupos).toContain(titulo);
    }
    expect(cupos).toContain("diagnóstico de 15 minutos");
  });

  it("los beneficios anteriores que el programa vigente no incluye ya no estan", () => {
    expect(cupos).not.toContain("Prioridad en la roadmap");
    expect(cupos).not.toContain("Condiciones de fundador");
  });

  it("no quedan palabras corruptas ni inglesas por error", () => {
    for (const fuente of [cupos, preguntas, hero]) {
      expect(fuente).not.toMatch(/\binfluence\b/);
      expect(fuente).not.toMatch(/recargoado/);
      expect(fuente).not.toMatch(/\bstarting\b/);
    }
  });

  it("la respuesta del chatbot sobre cupos describe el programa y conserva el aviso del formulario", () => {
    const inicio = preguntas.indexOf('id: "cupos"');
    const bloque = preguntas.slice(inicio, preguntas.indexOf("id:", inicio + 1));
    expect(bloque).toContain("15 cupos");
    expect(bloque).toContain("implementación asistida");
    expect(bloque).toContain("tarifa congelada");
    expect(bloque).toContain("auditoría inicial de procesos");
    expect(bloque).toContain("demostración local");
  });

  it("no se inventan precios ni fechas en los textos tocados", () => {
    for (const fuente of [cupos, hero]) {
      expect(fuente).not.toMatch(/\$\s?\d|CLP|UF\s?\d|USD/);
    }
  });
});
