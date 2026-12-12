/**
 * Contrato visual de la landing.
 *
 * Comprueba tres cosas que se rompen en silencio:
 *
 *  1. La paleta que usan los generadores locales (`scripts/paleta.json`) es la
 *     misma que la de los tokens de `src/styles/global.css`. Si alguien cambia
 *     un hex en el CSS y no en la paleta, los assets quedan desincronizados.
 *  2. Todo asset que el código referencia existe en `public/`. Una ruta
 *     rota es un 404 silencioso en la landing.
 *  3. Los assets existen de verdad: los SVG se parsean como XML y declaran
 *     `viewBox`, los WebP tienen la cabecera RIFF/WEBP y las dimensiones
 *     esperadas, y los vídeos tienen el tamaño, la duración y el códec
 *     correctos.
 *
 * Entorno node (sin jsdom): no se toca el DOM, sólo se leen ficheros y se
 * lanzan binarios del sistema (`ffprobe`).
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const RAIZ = resolve(fileURLToPath(new URL("..", import.meta.url)));
const PUBLICO = join(RAIZ, "public");
const CSS_TOKENS = join(RAIZ, "src", "styles", "global.css");
const PALETA = join(RAIZ, "scripts", "paleta.json");

/* --- utilidades ---------------------------------------------------------- */

/** Custom properties con valor hexadecimal del CSS de tokens. */
function tokensHex(css: string): Record<string, string> {
  const salida: Record<string, string> = {};
  const patron = /(?<![\w-])(--[A-Za-z0-9-]+)\s*:\s*(#[0-9A-Fa-f]{6})\b/g;
  for (const coincidencia of css.matchAll(patron)) {
    const nombre = coincidencia[1];
    const valor = coincidencia[2];
    if (nombre !== undefined && valor !== undefined) {
      salida[nombre] = valor.toLowerCase();
    }
  }
  return salida;
}

/** Ficheros de un directorio, recursivo. */
function archivosRecursivos(directorio: string): string[] {
  const salida: string[] = [];
  for (const entrada of readdirSync(directorio, { withFileTypes: true })) {
    const completo = join(directorio, entrada.name);
    if (entrada.isDirectory()) {
      salida.push(...archivosRecursivos(completo));
    } else {
      salida.push(completo);
    }
  }
  return salida;
}

/** Todo el código de `src/`, que es donde se referencian los assets. */
function codigoDeSrc(): string[] {
  const texto = [".astro", ".tsx", ".ts", ".jsx", ".js", ".mjs", ".css"];
  return archivosRecursivos(join(RAIZ, "src")).filter((fichero) =>
    texto.some((extension) => fichero.endsWith(extension)),
  );
}

/** Rutas públicas referenciadas en el código (assets served from `public/`). */
const RUTA_PUBLICA =
  /["'(](\/(?:video|fondos|texturas)\/[^"'`\s)]+|\/og-image[^"'`\s)]*|\/favicon[^"'`\s)]*)/g;

function referenciasPublicas(fichero: string): string[] {
  const texto = readFileSync(fichero, "utf8");
  const encontradas: string[] = [];
  for (const coincidencia of texto.matchAll(RUTA_PUBLICA)) {
    const ruta = coincidencia[1];
    if (ruta !== undefined) encontradas.push(ruta);
  }
  return encontradas;
}

/* --- validación de formas ------------------------------------------------ */

/**
 * Parser XML estricto. `sax` viene con `svgo`, que viene con `astro`: no es
 * una dependencia nueva, es la que ya está instalada.
 */
interface NodoRaiz {
  name: string;
  attributes: Record<string, string>;
}

const require = createRequire(import.meta.url);

function parsearXml(texto: string): NodoRaiz {
  const sax = require("sax") as {
    parser(
      estricto: boolean,
      opciones?: { xmlns?: boolean },
    ): {
      onopentag: (nodo: { name: string; attributes: Record<string, string> }) => void;
      onerror: (error: Error) => void;
      write: (trozo: string) => void;
      close: () => void;
    };
  };

  let raiz: NodoRaiz | null = null;
  const parser = sax.parser(true, { xmlns: false });
  parser.onopentag = (nodo) => {
    if (raiz === null) {
      raiz = { name: nodo.name, attributes: nodo.attributes ?? {} };
    }
  };
  parser.onerror = (error) => {
    throw error;
  };

  parser.write(texto);
  parser.close();

  if (raiz === null) throw new Error("el XML no tiene elemento raíz");
  return raiz;
}

/** Cabecera RIFF/WEBP de los primeros 12 bytes. */
function cabeceraWebP(ruta: string): { riff: string; webp: string } {
  const cabecera = readFileSync(ruta).subarray(0, 12);
  return {
    riff: cabecera.toString("ascii", 0, 4),
    webp: cabecera.toString("ascii", 8, 12),
  };
}

interface Dimensiones {
  ancho: number;
  alto: number;
}

/**
 * Dimensiones de un WebP, leídas de su cabecera (formato RIFF). No hace
 * falta decodificar la imagen: el chunk de la cabecera ya las trae.
 */
function dimensionesWebP(ruta: string): Dimensiones {
  const datos = readFileSync(ruta);
  const chunk = datos.toString("ascii", 12, 16);

  if (chunk === "VP8X") {
    // 4 bytes de banderas, 3 bytes de ancho-1, 3 bytes de alto-1.
    return {
      ancho: 1 + datos.readUIntLE(24, 3),
      alto: 1 + datos.readUIntLE(27, 3),
    };
  }

  if (chunk === "VP8L") {
    // 1 byte de firma y 32 bits: 14 del ancho-1 y 14 del alto-1.
    const bits = datos.readUInt32LE(21);
    return { ancho: (bits & 0x3fff) + 1, alto: ((bits >> 14) & 0x3fff) + 1 };
  }

  if (chunk === "VP8 ") {
    // frame tag + código de inicio + ancho (2 bytes) + alto (2 bytes).
    return {
      ancho: datos.readUInt16LE(26) & 0x3fff,
      alto: datos.readUInt16LE(28) & 0x3fff,
    };
  }

  throw new Error(`${ruta}: chunk de WebP desconocido (${chunk})`);
}

/** `ffprobe` en CSV: `codec_name,width,height` del primer flujo de vídeo. */
function qualitiesVideo(ruta: string): string[] {
  const salida = execFileSync(
    "ffprobe",
    [
      "-v",
      "error",
      "-select_streams",
      "v:0",
      "-show_entries",
      "stream=codec_name,width,height",
      "-of",
      "csv=p=0",
      ruta,
    ],
    { encoding: "utf8" },
  );
  return salida.trim().split(",").map((campo) => campo.trim());
}

/** Duración del contenedor, en segundos. */
function duracionVideo(ruta: string): number {
  const salida = execFileSync(
    "ffprobe",
    ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", ruta],
    { encoding: "utf8" },
  );
  return Number(salida.trim());
}

/* --- los contratos -------------------------------------------------------- */

describe("contrato visual · paleta", () => {
  it("la paleta de los generadores locales es la misma que la de los tokens", () => {
    expect(existsSync(PALETA), "scripts/paleta.json no existe").toBe(true);

    const paleta = JSON.parse(readFileSync(PALETA, "utf8")) as {
      tokens?: Record<string, string>;
    };
    expect(paleta.tokens, "paleta.json no trae el objeto `tokens`").toBeTruthy();

    const tokens = tokensHex(readFileSync(CSS_TOKENS, "utf8"));
    const entradas = Object.entries(paleta.tokens ?? {});

    expect(entradas.length, "la paleta está vacía").toBeGreaterThan(0);

    for (const [nombre, hex] of entradas) {
      expect(nombre, `el nombre ${nombre} no es un token --hf-*`).toMatch(/^--hf-/);
      expect(hex, `${nombre} no es un hexadecimal`).toMatch(/^#[0-9a-f]{6}$/);
      expect(
        tokens[nombre],
        `global.css no define ${nombre} (o no es un hexadecimal)`,
      ).toBeDefined();
      expect(tokens[nombre], `${nombre} difiere entre el CSS y paleta.json`).toBe(
        hex.toLowerCase(),
      );
    }
  });

  it("la paleta no está duplicada a mano en los scripts", () => {
    const paleta = JSON.parse(readFileSync(PALETA, "utf8")) as {
      tokens?: Record<string, string>;
    };
    const hexes = Object.values(paleta.tokens ?? {}).map((hex) =>
      hex.toLowerCase(),
    );

    expect(hexes.length, "la paleta está vacía").toBeGreaterThan(0);

    for (const script of [
      "generar-video.py",
      "generar-assets.py",
      "contrast.mjs",
    ]) {
      const texto = readFileSync(join(RAIZ, "scripts", script), "utf8").toLowerCase();
      for (const hex of hexes) {
        expect(
          texto.includes(hex),
          `scripts/${script} repite el hex ${hex} a mano: tiene que leer la paleta`,
        ).toBe(false);
      }
    }
  });
});

describe("contrato visual · assets", () => {
  it("todo asset referenciado en el código existe en public/", () => {
    const revisados = codigoDeSrc();

    expect(revisados.length, "no se encontró código en src/").toBeGreaterThan(0);

    const referencias: string[] = [];
    for (const fichero of revisados) {
      referencias.push(...referenciasPublicas(fichero));
    }

    expect(
      referencias.length,
      "no se encontró ninguna referencia a un asset: el recorrido está roto",
    ).toBeGreaterThan(0);

    for (const ruta of referencias) {
      expect(
        existsSync(join(PUBLICO, ruta.replace(/^\//, ""))),
        `${ruta} se referencia en el código pero no está en public/`,
      ).toBe(true);
    }
  });

  it("los assets generados pesan más de 1 KiB", () => {
    for (const relativo of ["video/hero-loop.mp4", "video/hero-poster.webp"]) {
      const ruta = join(PUBLICO, relativo);
      expect(existsSync(ruta), `${relativo} no existe`).toBe(true);
      expect(statSync(ruta).size, `${relativo} pesa demasiado poco`).toBeGreaterThan(
        1024,
      );
    }
  });

  it("los SVG de fondo se parsean como XML y declaran viewBox", () => {
    for (const relativo of ["fondos/aurora.svg", "fondos/malla.svg"]) {
      const ruta = join(PUBLICO, relativo);
      expect(existsSync(ruta), `${relativo} no existe`).toBe(true);

      const texto = readFileSync(ruta, "utf8");
      expect(texto, `${relativo} no contiene <svg`).toContain("<svg");
      expect(texto, `${relativo} no declara viewBox`).toContain("viewBox");

      const raiz = parsearXml(texto);
      expect(raiz.name, `${relativo} no tiene <svg> como raíz`).toBe("svg");
      expect(raiz.attributes["viewBox"], `${relativo} no declara viewBox`).toBeDefined();
      expect(raiz.attributes["viewBox"]).toMatch(
        /^\s*-?[\d.]+\s+-?[\d.]+\s+[\d.]+\s+[\d.]+\s*$/,
      );
    }
  });

  it("los WebP generados tienen cabecera RIFF/WEBP y las dimensiones esperadas", () => {
    const esperados: { relativo: string; ancho: number; alto: number }[] = [
      { relativo: "texturas/grano.webp", ancho: 256, alto: 256 },
      { relativo: "video/cinta-poster.webp", ancho: 1280, alto: 720 },
    ];

    for (const { relativo, ancho, alto } of esperados) {
      const ruta = join(PUBLICO, relativo);
      expect(existsSync(ruta), `${relativo} no existe`).toBe(true);

      const cabecera = cabeceraWebP(ruta);
      expect(cabecera.riff, `${relativo} no es un RIFF`).toBe("RIFF");
      expect(cabecera.webp, `${relativo} no es un WEBP`).toBe("WEBP");

      const dimensiones = dimensionesWebP(ruta);
      expect(dimensiones.ancho, `${relativo} no mide ${ancho}px de ancho`).toBe(ancho);
      expect(dimensiones.alto, `${relativo} no mide ${alto}px de alto`).toBe(alto);
    }
  });

  it("la cinta se reproduce sin costuras, en 1280×720 y con el códec esperado", () => {
    const esperados: { relativo: string; codec: string }[] = [
      { relativo: "video/cinta-loop.mp4", codec: "h264" },
      { relativo: "video/cinta-loop.webm", codec: "vp9" },
    ];

    for (const { relativo, codec } of esperados) {
      const ruta = join(PUBLICO, relativo);
      expect(existsSync(ruta), `${relativo} no existe`).toBe(true);

      const campos = qualitiesVideo(ruta);
      expect(campos, `${relativo} no tiene un flujo de vídeo`).toHaveLength(3);
      expect(campos[0], `${relativo} no es ${codec}`).toBe(codec);
      expect(campos[1], `${relativo} no mide 1280px de ancho`).toBe("1280");
      expect(campos[2], `${relativo} no mide 720px de alto`).toBe("720");

      const duracion = duracionVideo(ruta);
      expect(
        Math.abs(duracion - 6),
        `${relativo} dura ${duracion}s y debería durar 6s`,
      ).toBeLessThan(0.5);
    }
  });
});
