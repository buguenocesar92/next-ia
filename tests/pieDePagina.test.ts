/**
 * El pie tiene que quedar posicionado: el vídeo de fondo del hero es `fixed`
 * dentro de un contexto de apilamiento posicionado, y tapa cualquier bloque
 * sin posicionar que venga después (17-dic-2026: el pie se veía transparente).
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const RAIZ = resolve(fileURLToPath(new URL("..", import.meta.url)));
const pie = readFileSync(resolve(RAIZ, "src/components/PieDePagina.astro"), "utf8");

describe("pie de página sobre el fondo de vídeo", () => {
  it("el footer va posicionado y con fondo sólido", () => {
    const etiqueta = pie.match(/<footer\b[^>]*class="([^"]*)"/);
    expect(etiqueta).not.toBeNull();
    const clases = (etiqueta?.[1] ?? "").split(/\s+/);
    expect(clases).toContain("relative");
    expect(clases).toContain("bg-hf-bg");
  });
});
