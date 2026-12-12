/**
 * El escaneo de secretos no imprime el secreto.
 *
 * El arnés revisa el bundle construido y falla si encuentra una clave. Si el
 * resumen lleva el valor detectado, el secreto sale del escáner y acaba en
 * la consola, en el informe de verificación y en el log de quien lo corrió:
 * un escáner que imprime el secreto es peor que no escanear.
 *
 * Lo que se comprueba:
 *
 *  1. El resumen nombra el FICHERO y el PATRÓN del hallazgo.
 *  2. El resumen NO contiene el valor del secreto, ni ningún prefijo de él.
 *  3. El valor de una variable `PUBLIC_*` tampoco se imprime.
 *
 * El fichero de prueba vive en un temporal FUERA del repo: el bundle de la
 * landing no se toca.
 */
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, describe, expect, it } from "vitest";

import {
  escanearSecretos,
  redactar,
  redactarUrl,
  resumenSecretos,
} from "../scripts/politica-secretos.mjs";

/** El secreto de prueba, con valor conocido: un token de GitHub. */
const SECRETO = `ghp_${"a1b2c3d4e5f6".repeat(3)}`;

/**
 * Los secretos de mentira de cada proveedor, con el patrón que los tiene que
 * detectar. Viven en `tests/fixtures/` porque son secretos con la forma
 * exacta de los reales: en el código se verían como credenciales (y el
 * escaner de secretos los rightly marcaría).
 */
const SECRETOS_DE_PROVEEDOR = readFileSync(
  resolve(fileURLToPath(new URL("..", import.meta.url)), "tests", "fixtures", "secrets-proveedor.txt"),
  "utf8",
)
  .split("\n")
  .filter((linea) => linea.trim() !== "")
  .map((linea) => {
    const [patron, valor] = linea.split("|");
    return { patron: patron ?? "", valor: valor ?? "" };
  });

/**
 * La clave PEM de prueba (falsa). Vive en `tests/fixtures/`: los fixtures
 * guardan los secretos de mentira, y el escaner de secretos no los mira.
 */
const CLAVE_PEM = readFileSync(
  resolve(fileURLToPath(new URL("..", import.meta.url)), "tests", "fixtures", "clave-pem.txt"),
  "utf8",
);

/** Las líneas con contenido de la clave (la vacía no cuenta). */
const LINEAS_PEM = CLAVE_PEM.split("\n").filter((linea) => linea.trim() !== "");

/** Una variable pública con valor: dato, no secreto. */
const PUBLICA = "https://panel-ejemplo.invalid/api/cupos";
const NOMBRE_PUBLICA = "PUBLIC_API_URL";

const temporales: string[] = [];

afterAll(() => {
  for (const directorio of temporales) {
    rmSync(directorio, { recursive: true, force: true });
  }
});

/** Un temporal fuera del repo con el fichero de prueba. */
function bundleConSecreto(contenido: string): string {
  const directorio = mkdtempSync(join(tmpdir(), "next-ia-secretos-"));
  temporales.push(directorio);
  writeFileSync(join(directorio, "bundle.js"), contenido, "utf8");
  return directorio;
}

/** Un temporal fuera del repo con los ficheros que se le pasen. */
function bundleCon(ficheros: Record<string, string>): string {
  const directorio = mkdtempSync(join(tmpdir(), "next-ia-secretos-"));
  temporales.push(directorio);
  for (const [nombre, contenido] of Object.entries(ficheros)) {
    writeFileSync(join(directorio, nombre), contenido, "utf8");
  }
  return directorio;
}

describe("escaneo de secretos · el valor no sale del escáner", () => {
  it("el resumen nombra el fichero y el patrón, y no el valor", async () => {
    const directorio = bundleConSecreto(`const token = "${SECRETO}";\n`);

    const escaneo = await escanearSecretos(directorio, directorio);
    const resumen = resumenSecretos(escaneo);

    expect(escaneo.hallazgos).toHaveLength(1);
    expect(resumen).toContain("bundle.js");
    expect(resumen).toContain("token de GitHub");
  });

  it("ni el valor del secreto ni ningún prefijo suyo llegan al resumen", async () => {
    const directorio = bundleConSecreto(`const token = "${SECRETO}";\n`);

    const escaneo = await escanearSecretos(directorio, directorio);
    const resumen = resumenSecretos(escaneo);

    expect(resumen).not.toContain(SECRETO);

    for (let largo = 8; largo < SECRETO.length; largo++) {
      expect(resumen).not.toContain(SECRETO.slice(0, largo));
    }
  });

  it("el hallazgo tampoco lleva el valor dentro", async () => {
    const directorio = bundleConSecreto(`const token = "${SECRETO}";\n`);

    const escaneo = await escanearSecretos(directorio, directorio);

    expect(JSON.stringify(escaneo.hallazgos)).not.toContain(SECRETO);
  });

  it("el valor de una variable PUBLIC_* tampoco se imprime", async () => {
    const directorio = bundleConSecreto(`const ${NOMBRE_PUBLICA} = "${PUBLICA}";\n`);

    const escaneo = await escanearSecretos(directorio, directorio);
    const resumen = resumenSecretos(escaneo);

    expect(escaneo.publics.length).toBeGreaterThan(0);
    expect(resumen).not.toContain(PUBLICA);
  });

  it("un mensaje con un token dentro tampoco lo suelta", () => {
    const mensaje = `petición fallida: https://panel-ejemplo.invalid/api?token=${SECRETO}`;

    const limpio = redactar(mensaje);

    expect(limpio).not.toContain(SECRETO);
    expect(limpio).toContain("[REDACTADO]");
    expect(limpio).toContain("https://panel-ejemplo.invalid/api");
  });
});

describe("escaneo de secretos · mira todos los artefactos de texto", () => {
  it("detecta un secreto en un .css, un .svg y un .txt", async () => {
    const directorio = bundleCon({
      "estilo.css": `:root { --token: "${SECRETO}"; }\n`,
      "icono.svg": `<svg xmlns="http://www.w3.org/2000/svg"><desc>${SECRETO}</desc></svg>\n`,
      "notas.txt": `token de ejemplo: ${SECRETO}\n`,
    });

    const escaneo = await escanearSecretos(directorio, directorio);

    expect(escaneo.hallazgos).toHaveLength(3);
    expect(escaneo.hallazgos.map((h) => h.archivo).sort()).toEqual([
      "estilo.css",
      "icono.svg",
      "notas.txt",
    ]);
  });

  it("detecta una variable sensible sin prefijo", async () => {
    const directorio = bundleCon({
      "config.txt": 'SECRET="valor-de-prueba-1234"\n',
      "otro.txt": 'TOKEN="otro-valor-de-prueba"\n',
      "otro-mas.txt": 'API_KEY="tercer-valor-de-prueba"\n',
    });

    const escaneo = await escanearSecretos(directorio, directorio);

    expect(escaneo.hallazgos).toHaveLength(3);
    for (const hallazgo of escaneo.hallazgos) {
      expect(hallazgo.patron).toBe("variable con valor sensible");
    }
  });

  it("detecta las variables sensibles sin separador en el prefijo", async () => {
    const directorio = bundleCon({
      "a.txt": 'APISECRET="valor-de-prueba-1234"\n',
      "b.txt": 'CLIENTSECRET="valor-de-prueba-5678"\n',
      "c.txt": 'DATABASEPASSWORD="valor-de-prueba-9012"\n',
      "d.txt": 'ACCESSTOKEN="valor-de-prueba-3456"\n',
      "e.txt": 'SECRET_KEY="valor-de-prueba-1122"\n',
      "f.txt": 'SECRETKEY="valor-de-prueba-3344"\n',
      "g.txt": 'AUTHTOKEN="valor-de-prueba-5566"\n',
      "h.txt": 'APIKEY="valor-de-prueba-7788"\n',
    });

    const escaneo = await escanearSecretos(directorio, directorio);

    expect(escaneo.hallazgos).toHaveLength(8);
    for (const hallazgo of escaneo.hallazgos) {
      expect(hallazgo.patron).toBe("variable con valor sensible");
    }
  });

  it("detecta cada formato de proveedor con su patrón", async () => {
    const directorio = bundleCon({
      "proveedor.txt": SECRETOS_DE_PROVEEDOR.map((s) => s.valor).join("\n"),
    });

    const escaneo = await escanearSecretos(directorio, directorio);
    const detectados = escaneo.hallazgos.map((h) => h.patron);

    for (const secreto of SECRETOS_DE_PROVEEDOR) {
      expect(detectados).toContain(secreto.patron);
    }
  });

  it("detecta un secreto en claro dentro de un binario", async () => {
    const directorio = bundleCon({});
    const binario = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01]),
      Buffer.from(`\n${SECRETO}\n`, "utf8"),
      Buffer.from([0x00, 0x00, 0xff, 0xfe]),
    ]);
    writeFileSync(join(directorio, "imagen.png"), binario);

    const escaneo = await escanearSecretos(directorio, directorio);

    expect(escaneo.hallazgos).toHaveLength(1);
    expect(escaneo.hallazgos[0]?.patron).toBe("token de GitHub");
    expect(escaneo.binarios).toHaveLength(1);
    expect(escaneo.binarios[0]?.archivo).toBe("imagen.png");
  });

  it("el resumen dice cuántos binarios se leyeron como texto", async () => {
    const directorio = bundleCon({});
    writeFileSync(
      join(directorio, "imagen.png"),
      Buffer.concat([Buffer.from([0x00, 0x01]), Buffer.from("nada", "utf8")]),
    );

    const escaneo = await escanearSecretos(directorio, directorio);
    const resumen = resumenSecretos(escaneo);

    expect(escaneo.binarios).toHaveLength(1);
    expect(resumen).toContain("1 binarios leídos como texto");
  });

  it("falla cerrado cuando un fichero no se puede inspeccionar", async () => {
    const directorio = bundleCon({ "legible.txt": "sin secretos aquí\n" });
    const ilegible = join(directorio, "ilegible.txt");
    writeFileSync(ilegible, "contenido\n", "utf8");
    chmodSync(ilegible, 0o000);

    const escaneo = await escanearSecretos(directorio, directorio);
    const resumen = resumenSecretos(escaneo);

    expect(escaneo.noInspeccionados).toHaveLength(1);
    expect(escaneo.noInspeccionados[0]?.archivo).toBe("ilegible.txt");
    expect(resumen).toContain("ilegible.txt");
  });
});

describe("redactor de URL · ni usuario ni query", () => {  it("una URL con usuario, query y fragmento sale sin ellos", () => {
    const url = "https://usuario:clave@panel-ejemplo.invalid/api/cupos?token=secreto#ancla";

    const limpio = redactarUrl(url);

    expect(limpio).not.toContain("usuario");
    expect(limpio).not.toContain("clave");
    expect(limpio).not.toContain("token=secreto");
    expect(limpio).not.toContain("#ancla");
    expect(limpio).toContain("https://panel-ejemplo.invalid");
  });

  it("un segmento que parece un secreto sale tapado", () => {
    const limpio = redactarUrl(`https://panel-ejemplo.invalid/webhook/${SECRETO}/fin`);

    expect(limpio).not.toContain(SECRETO);
    expect(limpio).toContain("[REDACTADO]");
  });
});

describe("redacción · la clave entera, no su cabecera", () => {
  it("una clave PEM sale tapada entera: cabecera, cuerpo y END", () => {
    const limpio = redactar(CLAVE_PEM);

    for (const linea of LINEAS_PEM) {
      expect(limpio).not.toContain(linea);
    }
    expect(limpio).toContain("[REDACTADO]");
  });

  it("una clave PEM sin END también sale tapada entera", () => {
    const sinEnd = LINEAS_PEM.slice(0, 2).join("\n");

    const limpio = redactar(sinEnd);

    for (const linea of LINEAS_PEM.slice(0, 2)) {
      expect(limpio).not.toContain(linea);
    }
    expect(limpio).toContain("[REDACTADO]");
  });

  it("el escaneo nombra la clave PEM y no suelta ninguna línea del cuerpo", async () => {
    const directorio = bundleCon({ "clave.txt": CLAVE_PEM });

    const escaneo = await escanearSecretos(directorio, directorio);
    const resumen = resumenSecretos(escaneo);

    expect(escaneo.hallazgos).toHaveLength(1);
    expect(escaneo.hallazgos[0]?.patron).toBe("clave privada PEM");
    for (const linea of LINEAS_PEM) {
      expect(resumen).not.toContain(linea);
    }
  });
});
