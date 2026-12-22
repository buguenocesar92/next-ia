import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { CONECTIVIDAD, FACTURACION, IA_OPERATIVA, OMNICANAL, SEGURIDAD } from "../src/data/capacidades";
import { CAPAS } from "../src/data/capas";

const RAIZ = resolve(fileURLToPath(new URL("..", import.meta.url)));
const ARCHIVOS = [
  "src/data/capacidades.ts",
  "src/data/capas.ts",
  "src/data/ciclo.ts",
  "src/data/comparativa.ts",
  "src/data/preguntas.ts",
  "src/components/Hero.astro",
  "src/components/EscenaFrontera.astro",
  "src/components/PieDePagina.astro",
  "scripts/og.html",
];

/** Lo que el código de Next-IA no sostiene hoy. Si algo pasa a existir, se quita de aquí con su evidencia. */
const SIN_SUSTENTO: [RegExp, string][] = [
  [/se emite con folios|emisión de documentos electrónicos|respaldo de lo emitido/i, "no emite documentos"],
  [/khipu|mercado pago/i, "no hay integración ni se cotiza"],
  [/row level security|\bRLS\b|argon2|aes-256|blind index|índice ciego/i, "no está conectado"],
  [/\bFFI\b/, "no hay enlace FFI con PHP"],
  [/hefesto-hermes|conversa con tus clientes|se valida por firma/i, "no hay mensajería"],
  [/respaldos probados|recuperación ensayada/i, "no hay prueba publicada"],
  [/con autor, hora/i, "no hay registro de aprobaciones"],
  [/multi-tenant|tres superficies de integración/i, "no hay MCP, API para clientes ni CLI"],
  [/corre en el servidor y en el cliente/i, "el núcleo no está conectado"],
];

describe("la landing no ofrece como listo lo que todavía no existe", () => {
  it.each(ARCHIVOS)("%s no lleva afirmaciones sin sustento", (archivo) => {
    const texto = readFileSync(resolve(RAIZ, archivo), "utf8")
      // Las palabras clave solo sirven para reconocer la pregunta: no se muestran.
      .replace(/palabrasClave: \[[^\]]*\]/g, "")
      .replace(/\s+/g, " ");
    for (const [patron, motivo] of SIN_SUSTENTO) expect(texto, motivo).not.toMatch(patron);
  });

  it("cada bloque por construir lo dice arriba, no en la letra chica", () => {
    for (const b of [IA_OPERATIVA, FACTURACION, OMNICANAL, CONECTIVIDAD, SEGURIDAD]) {
      expect(`${b.titulo} ${b.resumen}`, b.id).toMatch(/próximamente/i);
    }
  });

  it("la sección de facturas dice dónde emitir mientras tanto", () => {
    expect(FACTURACION.resumen).toMatch(/Mientras tanto, .*en el SII o en el sistema de facturación que ya usas/);
  });

  it("las capas por construir figuran en la hoja de ruta", () => {
    const enRuta = CAPAS.filter((c) => c.estado === "hoja-de-ruta").map((c) => c.id);
    expect(enRuta).toEqual(["datos", "servicios", "nucleo", "borde"]);
    for (const c of CAPAS.filter((x) => enRuta.includes(x.id))) expect(c.detalle, c.id).toMatch(/^Próximamente/);
  });
});
