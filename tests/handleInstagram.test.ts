/**
 * La cuenta real de Instagram de Next-IA es next_ia.cl (con guion bajo), confirmada por Cesar el 14-dic-2026.
 * El handle sin guion bajo no es de Hefesto: no puede aparecer en ningun texto.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const RAIZ = resolve(fileURLToPath(new URL("..", import.meta.url)));
const leer = (ruta: string) => readFileSync(resolve(RAIZ, ruta), "utf8");

// Se arma por partes para que este archivo no contenga el handle equivocado.
const HANDLE_MALO = "@" + "nextia" + ".cl";
const URL_MALA = "instagram.com/" + "nextia" + ".cl";

function archivos(dir: string): string[] {
  return readdirSync(dir).flatMap((nombre) => {
    const ruta = join(dir, nombre);
    return statSync(ruta).isDirectory() ? archivos(ruta) : [ruta];
  });
}

describe("handle de Instagram de Next-IA", () => {
  it("ningun archivo de src ni de tests usa el handle sin guion bajo", () => {
    const culpables = [...archivos(join(RAIZ, "src")), ...archivos(join(RAIZ, "tests"))].filter(
      (ruta) => /\.(ts|tsx|astro|md|json)$/.test(ruta) && (readFileSync(ruta, "utf8").includes(HANDLE_MALO) || readFileSync(ruta, "utf8").includes(URL_MALA)),
    );
    expect(culpables).toEqual([]);
  });

  it("la seccion de cupos enlaza al perfil real, con rel seguro", () => {
    const cupos = leer("src/components/CuposFundadores.astro");
    expect(cupos).toMatch(
      /<a\s+href="https:\/\/www\.instagram\.com\/next_ia\.cl\/"\s+target="_blank"\s+rel="noopener noreferrer"\s+class="[^"]*underline[^"]*"\s*>@next_ia\.cl<span class="sr-only"> \(se abre en una pestaña nueva\)<\/span><\/a\s*>/,
    );
    expect(cupos).toContain("Inscripciones pronto");
  });

  it("el chatbot y la FAQ remiten al handle correcto", () => {
    const chatbot = leer("src/components/Chatbot.tsx");
    const preguntas = leer("src/data/preguntas.ts");
    expect(chatbot).toContain("escríbenos por Instagram @next_ia.cl.");
    expect(preguntas).toContain("Por ahora escríbenos por Instagram @next_ia.cl: el equipo de Hefesto");
    expect(preguntas).toContain("por ahora escríbenos por Instagram @next_ia.cl y lo revisamos a mano.");
  });
});
