/**
 * El cerrojo del generador no trunca lo que haya en su ruta.
 *
 * El generador (`scripts/generar-assets.py`) se serializa con un fichero de
 * cerrojo en el temporal del sistema. Si ese fichero se abre con
 * `open(ruta, "w")` y en esa ruta hay un enlace simbólico, se trunca el
 * fichero al que apunta el enlace: cualquiera que pueda dejar un enlace ahí
 * consigue que el generador le pise un fichero cualquiera.
 *
 * Lo que se comprueba:
 *
 *  1. Con un enlace simbólico en la ruta del cerrojo, el generador NO
 *     trunca el fichero de destino (su contenido queda intacto).
 *  2. El generador se niega a tomar el cerrojo si la ruta es un enlace.
 *  3. Sin enlace, el cerrojo se toma y el fichero sale con modo 0600.
 *
 * El cerrojo se busca en `tempfile.gettempdir()`, así que el test le da su
 * propio `TMPDIR`: no se toca el `/tmp` de verdad ni se pisa el cerrojo de
 * otra corrida.
 */
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, describe, expect, it } from "vitest";

const RAIZ = resolve(fileURLToPath(new URL("..", import.meta.url)));
const GENERADOR = join(RAIZ, "scripts", "generar-assets.py");
const NOMBRE_CERROJO = "next-ia-generar-assets.lock";

/** Programa que entra al cerrojo del generador e imprime que lo tomó. */
const PROGRAMA = [
  "import importlib.util, sys",
  "spec = importlib.util.spec_from_file_location('generar_assets', sys.argv[1])",
  "mod = importlib.util.module_from_spec(spec)",
  "spec.loader.exec_module(mod)",
  "ctx = mod.cerrojo()",
  "ctx.__enter__()",
  "print('CERRADO')",
  "ctx.__exit__(None, None, None)",
].join("; ");

const temporales: string[] = [];

afterAll(() => {
  for (const directorio of temporales) {
    rmSync(directorio, { recursive: true, force: true });
  }
});

/** Un temporal limpio, con su propio `TMPDIR` para el cerrojo. */
function temporal(): string {
  const directorio = mkdtempSync(join(tmpdir(), "next-ia-cerrojo-"));
  temporales.push(directorio);
  return directorio;
}

interface Corrida {
  codigo: number;
  salida: string;
  error: string;
}

/** Corre el cerrojo del generador con el `TMPDIR` que se le pase. */
function tomarCerrojo(tmp: string): Corrida {
  try {
    const salida = execFileSync("python3", ["-c", PROGRAMA, GENERADOR], {
      encoding: "utf8",
      env: { ...process.env, TMPDIR: tmp },
      stdio: ["ignore", "pipe", "pipe"],
    });
    return { codigo: 0, salida, error: "" };
  } catch (error) {
    const fallo = error as { status?: number; stdout?: string; stderr?: string };
    return {
      codigo: fallo.status ?? -1,
      salida: fallo.stdout ?? "",
      error: fallo.stderr ?? "",
    };
  }
}

describe("generador de assets · el cerrojo no sigue enlaces simbólicos", () => {
  it("no trunca el fichero al que apunta un enlace en la ruta del cerrojo", () => {
    const tmp = temporal();
    const destino = join(tmp, "no-me-tocar.txt");
    writeFileSync(destino, "CONTENIDO ORIGINAL", "utf8");
    symlinkSync(destino, join(tmp, NOMBRE_CERROJO));

    tomarCerrojo(tmp);

    expect(readFileSync(destino, "utf8")).toBe("CONTENIDO ORIGINAL");
  });

  it("se niega a tomar el cerrojo si la ruta es un enlace simbólico", () => {
    const tmp = temporal();
    const destino = join(tmp, "no-me-tocar.txt");
    writeFileSync(destino, "CONTENIDO ORIGINAL", "utf8");
    symlinkSync(destino, join(tmp, NOMBRE_CERROJO));

    const corrida = tomarCerrojo(tmp);

    expect(corrida.codigo).not.toBe(0);
    expect(readFileSync(destino, "utf8")).toBe("CONTENIDO ORIGINAL");
  });

  it("sin enlace, toma el cerrojo y deja el fichero con modo 0600", () => {
    const tmp = temporal();

    const corrida = tomarCerrojo(tmp);

    expect(corrida.codigo).toBe(0);
    expect(corrida.salida).toContain("CERRADO");
    const cerrojo = join(tmp, NOMBRE_CERROJO);
    expect(existsSync(cerrojo)).toBe(true);
    expect(statSync(cerrojo).mode & 0o777).toBe(0o600);
  });
});
