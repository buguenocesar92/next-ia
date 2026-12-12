/**
 * `[2c]` mide cada interacción por separado: antes de cada clic el arnés
 * reinicia la latencia acumulada en `window.__hf`. Si no, la segunda
 * interacción arrastra la peor duración de la primera.
 *
 * La instrumentación se inyecta en el navegador (`addInitScript`/`evaluate`),
 * así que no se puede importar: se comprueba el código fuente.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const fuente = readFileSync(
  fileURLToPath(new URL("../scripts/verificar-visual.mjs", import.meta.url)),
  "utf8",
);

describe("reinicio de la latencia por interacción", () => {
  it("el reinicio pone a cero la latencia y vacía las interacciones", () => {
    const cuerpo = fuente.match(/function reiniciarInteraccion\(\)\s*\{([\s\S]*?)\n\}/);
    expect(cuerpo, "falta function reiniciarInteraccion()").not.toBeNull();
    expect(cuerpo![1]).toMatch(/\.latencia\s*=\s*0\b/);
    expect(cuerpo![1]).toMatch(/\.interacciones\.length\s*=\s*0\b/);
  });

  it("se reinicia antes de cada una de las dos interacciones medidas", () => {
    const llamadas = fuente.match(/pagina\.evaluate\(reiniciarInteraccion\)/g) ?? [];
    expect(llamadas).toHaveLength(2);
    const reinicios = [...fuente.matchAll(/pagina\.evaluate\(reiniciarInteraccion\)/g)].map((m) => m.index!);
    const cta = fuente.indexOf("await cta.click(");
    const pestana = fuente.indexOf("await pestana.click(");
    expect(reinicios[0]).toBeLessThan(cta);
    expect(reinicios[1]).toBeGreaterThan(cta);
    expect(reinicios[1]).toBeLessThan(pestana);
  });

  it("no queda ningún reinicio parcial en línea", () => {
    expect(fuente.match(/interacciones\.length\s*=\s*0/g) ?? []).toHaveLength(1);
  });
});
