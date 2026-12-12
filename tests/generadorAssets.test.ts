/**
 * El generador de assets no puede escribir un SVG roto ni uno inyectado.
 *
 * El generador (`scripts/generar-assets.py`) mete valores de la paleta
 * (`scripts/paleta.json`) dentro de atributos XML. Si un token no fuera un
 * color, un `"` o un `<` romperían el XML — o meterían marcado dentro del
 * SVG, que es XSS almacenado cuando el asset se sirve.
 *
 * Lo que se comprueba:
 *
 *  1. Un token que no es un color `#rrggbb` aborta el generador con un
 *     mensaje claro y NO escribe ningún asset.
 *  2. Con la paleta buena, el generador escribe los assets de siempre, y el
 *     SVG sale igual que el que está versionado.
 *  3. El SVG generado es XML bien formado: lo parsea `xml.etree.ElementTree`.
 *  4. Todo lo que se interpola en un atributo va escapado. La paleta se
 *     valida, pero el escapado es la segunda barrera: si un valor hostil
 *     llegara al SVG, tiene que salir inerte.
 *
 * Entorno node (sin jsdom): se copia el generador a un directorio temporal,
 * se le da una paleta propia y se corre como proceso aparte.
 */
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, describe, expect, it } from "vitest";

const RAIZ = resolve(fileURLToPath(new URL("..", import.meta.url)));
const SCRIPTS = join(RAIZ, "scripts");
const GENERADOR = join(SCRIPTS, "generar-assets.py");
const PALETA = join(SCRIPTS, "paleta.json");

/** La paleta buena, leída del repo: el test no repite ningún hex a mano. */
const PALETA_BUENA = (
  JSON.parse(readFileSync(PALETA, "utf8")) as { tokens: Record<string, string> }
).tokens;

const temporales: string[] = [];

afterAll(() => {
  for (const directorio of temporales) {
    rmSync(directorio, { recursive: true, force: true });
  }
});

interface Corrida {
  codigo: number;
  salida: string;
  error: string;
  raiz: string;
}

/**
 * Corre el generador sobre una copia aislada, con la paleta que se le pase.
 *
 * La copia vive en un directorio temporal: el generador calcula su destino a
 * partir de donde está el script, así que sus assets caen en el temporal y
 * `public/` del repo no se toca.
 */
function correr(tokens: Record<string, string>): Corrida {
  const raiz = mkdtempSync(join(tmpdir(), "next-ia-assets-"));
  temporales.push(raiz);

  const scripts = join(raiz, "scripts");
  mkdirSync(scripts);
  copyFileSync(GENERADOR, join(scripts, "generar-assets.py"));
  writeFileSync(
    join(scripts, "paleta.json"),
    `${JSON.stringify({ tokens })}\n`,
    "utf8",
  );

  try {
    const salida = execFileSync(
      "python3",
      [join(scripts, "generar-assets.py"), "--sin-video"],
      { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    );
    return { codigo: 0, salida, error: "", raiz };
  } catch (error) {
    const fallo = error as { status?: number; stdout?: string; stderr?: string };
    return {
      codigo: fallo.status ?? -1,
      salida: fallo.stdout ?? "",
      error: fallo.stderr ?? "",
      raiz,
    };
  }
}

/** Todos los ficheros bajo un directorio (vacío si el directorio no existe). */
function ficheros(directorio: string): string[] {
  if (!existsSync(directorio)) return [];
  const salida: string[] = [];
  for (const entrada of readdirSync(directorio, { withFileTypes: true })) {
    const completo = join(directorio, entrada.name);
    if (entrada.isDirectory()) salida.push(...ficheros(completo));
    else salida.push(completo);
  }
  return salida;
}

/** Error de `xml.etree.ElementTree` al parsear el SVG (vacío si es válido). */
function errorDeXml(ruta: string): string {
  try {
    execFileSync(
      "python3",
      [
        "-c",
        "import sys, xml.etree.ElementTree as ET; ET.parse(sys.argv[1])",
        ruta,
      ],
      { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    );
    return "";
  } catch (error) {
    const fallo = error as { stderr?: string };
    return fallo.stderr ?? "el XML no se pudo parsear";
  }
}

interface Escapado {
  /** El atributo tal cual lo escribe el generador. */
  crudo: string;
  /** El valor que le queda al parser. */
  valor: string | null;
  /** Cuántos elementos hijos metió el valor dentro del SVG. */
  hijos: number;
}

/** Lo que el generador escribe en un atributo con un valor hostil. */
function escapar(valor: string): Escapado {
  const salida = execFileSync(
    "python3",
    [
      "-c",
      [
        "import importlib.util, json, sys, xml.etree.ElementTree as ET",
        "spec = importlib.util.spec_from_file_location('generar_assets', sys.argv[1])",
        "mod = importlib.util.module_from_spec(spec)",
        "spec.loader.exec_module(mod)",
        "crudo = mod.atributo(sys.argv[2])",
        "raiz = ET.fromstring('<rect fill=' + crudo + ' />')",
        "print(json.dumps({'crudo': crudo, 'valor': raiz.get('fill'), 'hijos': len(list(raiz))}))",
      ].join("; "),
      GENERADOR,
      valor,
    ],
    { encoding: "utf8" },
  );
  return JSON.parse(salida) as Escapado;
}

describe("generador de assets · la paleta se valida antes de escribir", () => {
  it("un token que no es un color aborta y no escribe ningún asset", () => {
    const corrida = correr({ ...PALETA_BUENA, "--hf-muted": "red;" });

    expect(
      corrida.codigo,
      `el generador debería abortar, no escribir SVG. Salida:\n${corrida.salida}\n${corrida.error}`,
    ).not.toBe(0);
    expect(corrida.error).toContain("--hf-muted");
    expect(corrida.error).toContain("#rrggbb");
    expect(corrida.error, "el fallo tiene que ser un mensaje, no un traceback").not.toContain(
      "Traceback",
    );
    expect(ficheros(join(corrida.raiz, "public"))).toEqual([]);
  }, 60_000);

  it("un token con comillas, con '<' o con un hex roto también aborta", () => {
    const hostiles = [
      '"><script>alert(1)</script>',
      "#GGG",
      "red;",
      "#12345",
      "#0f172a ",
    ];

    for (const valor of hostiles) {
      const corrida = correr({ ...PALETA_BUENA, "--hf-accent": valor });
      expect(
        corrida.codigo,
        `el token ${JSON.stringify(valor)} debería abortar. Salida:\n${corrida.error}`,
      ).not.toBe(0);
      expect(corrida.error, `el token ${valor} debería dar un mensaje claro`).toContain(
        "#rrggbb",
      );
      expect(corrida.error, "el fallo tiene que ser un mensaje, no un traceback").not.toContain(
        "Traceback",
      );
      expect(ficheros(join(corrida.raiz, "public"))).toEqual([]);
    }
  }, 60_000);

  it("con la paleta buena genera los assets de siempre", () => {
    const corrida = correr(PALETA_BUENA);
    expect(corrida.codigo, corrida.error).toBe(0);

    for (const relativo of [
      "public/texturas/grano.webp",
      "public/fondos/aurora.svg",
      "public/fondos/malla.svg",
    ]) {
      expect(
        existsSync(join(corrida.raiz, relativo)),
        `${relativo} no se generó`,
      ).toBe(true);
    }
  }, 60_000);

  it("el SVG generado es XML bien formado", () => {
    const corrida = correr(PALETA_BUENA);
    expect(corrida.codigo, corrida.error).toBe(0);

    for (const relativo of ["public/fondos/aurora.svg", "public/fondos/malla.svg"]) {
      const ruta = join(corrida.raiz, relativo);
      expect(errorDeXml(ruta), `${relativo} no es XML bien formado`).toBe("");
    }
  }, 60_000);

  it("el SVG generado es el mismo que el versionado", () => {
    const corrida = correr(PALETA_BUENA);
    expect(corrida.codigo, corrida.error).toBe(0);

    for (const relativo of ["fondos/aurora.svg", "fondos/malla.svg"]) {
      const generado = readFileSync(join(corrida.raiz, "public", relativo), "utf8");
      const versionado = readFileSync(join(RAIZ, "public", relativo), "utf8");
      expect(generado, `${relativo} cambió al validar y escapar`).toBe(versionado);
    }
  }, 60_000);

  it("un valor hostil interpolado sale inerte: no abre etiquetas ni atributos", () => {
    const hostil = '"><script>alert(1)</script>';

    const escapado = escapar(hostil);

    expect(escapado.crudo).not.toContain("<");
    expect(escapado.crudo).not.toContain(">");
    expect(escapado.valor).toBe(hostil);
    expect(escapado.hijos, "el valor inyectó elementos dentro del SVG").toBe(0);
  }, 60_000);
});
