/**
 * Sin /api/waitlist el formulario de cupos no existe en la pagina (decision de Cesar, 14-dic-2026):
 * ningun texto visible puede mandar a «el formulario de cupos».
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const RAIZ = resolve(fileURLToPath(new URL("..", import.meta.url)));
const leer = (ruta: string) => readFileSync(resolve(RAIZ, ruta), "utf8");

describe("ningun texto remite al formulario retirado", () => {
  it("el chatbot, cuando falla, apunta a Instagram @next_ia.cl", () => {
    const fuente = leer("src/components/Chatbot.tsx");
    expect(fuente).not.toContain("formulario de cupos");
    expect(fuente).not.toContain("escríbelo y lo revisamos a mano");
    expect(fuente).toContain(
      'si tu caso no está aquí, escríbenos por Instagram @next_ia.cl.',
    );
    expect(fuente).toContain(
      'texto: "No pude responder en este momento. Prueba con una de las preguntas sugeridas o escríbenos por Instagram @next_ia.cl.",',
    );
  });

  it("el pie conserva su afirmacion de privacidad y la respuesta sin coincidencia conserva su inicio", () => {
    const pie = leer("src/components/PieDePagina.astro");
    expect(pie).toContain("no carga recursos de terceros");
    expect(pie).toContain("Las inscripciones desde esta página abren pronto.");
    expect(leer("src/data/preguntas.ts")).toContain(
      "No encontré una respuesta exacta a eso. Estas son las preguntas que mejor puedo responder ahora mismo; si tu caso es otro, por ahora escríbenos por Instagram @next_ia.cl y lo revisamos a mano.",
    );
  });

  it("la descripcion de las islas ya no cuenta un formulario de cupos", () => {
    const fuente = leer("src/data/capas.ts");
    expect(fuente).not.toContain("formulario de cupos");
    expect(fuente).toContain("(chatbot, estado de los cupos, comparativa)");
  });
});
