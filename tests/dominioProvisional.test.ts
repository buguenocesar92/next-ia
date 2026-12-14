/**
 * Dominio provisional de la web de Next-IA (decision de Cesar, 14-dic-2026): mientras no se compre el dominio real,
 * la web es https://next.hefesto-studio.cl. El dominio puente que figuraba en la documentacion no esta comprado.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const RAIZ = resolve(fileURLToPath(new URL("..", import.meta.url)));
const PROVISIONAL = "https://next.hefesto-studio.cl";

// Se arma por partes para que este archivo no contenga el dominio no comprado.
const DOMINIO_NO_COMPRADO = "next-ia" + "." + "dev";

function archivos(dir: string): string[] {
  return readdirSync(dir).flatMap((nombre) => {
    if (nombre === "node_modules" || nombre === "dist" || nombre === ".git") return [];
    const ruta = join(dir, nombre);
    return statSync(ruta).isDirectory() ? archivos(ruta) : [ruta];
  });
}

describe("dominio provisional de la web de Next-IA", () => {
  it("nada del repo menciona el dominio no comprado", () => {
    const sueltos = ["README.md", "astro.config.mjs", ".env.example"].map((f) => join(RAIZ, f));
    const todos = [
      ...["src", "tests", "docs", "scripts", "public"].flatMap((d) => archivos(join(RAIZ, d))),
      ...sueltos,
    ].filter((ruta) => /\.(ts|tsx|astro|md|json|mjs|py|txt|html|xml|svg|example)$/.test(ruta));
    const culpables = todos.filter((ruta) => readFileSync(ruta, "utf8").includes(DOMINIO_NO_COMPRADO));
    expect(culpables).toEqual([]);
  });

  it("astro.config.mjs fija el sitio provisional cuando no hay PUBLIC_SITE_URL", () => {
    const config = readFileSync(resolve(RAIZ, "astro.config.mjs"), "utf8");
    expect(config).toContain(`site: process.env.PUBLIC_SITE_URL || "${PROVISIONAL}",`);
  });
});
