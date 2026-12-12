/**
 * Escaneo de secretos en el bundle: qué fichero y qué patrón, NUNCA el valor.
 *
 * Un escáner de secretos que imprime el secreto es peor que no escanear: el
 * valor acaba en la consola, en el informe de verificación y en el log de
 * quien lo corrió. Acá el valor sólo se usa para COMPARAR, dentro del
 * bucle, y de cada hallazgo se guarda lo único que hace falta para
 * encontrarlo: el fichero y el nombre del patrón.
 *
 * El escaneo mira TODOS los artefactos de texto del directorio, no sólo
 * cuatro extensiones: un secreto en un `.css`, un `.svg` o un `.yml` es un
 * secreto igual. Y si un fichero no se puede inspeccionar, el escaneo falla:
 * callar un artefacto que no se pudo leer deja un hueco sin vigilar.
 */
import { promises as fs } from "node:fs";
import path from "node:path";

/**
 * Los detectores: localizan el secreto. Pueden ser anchos; sólo tienen que
 * decir "aquí hay una clave".
 *
 * El nombre de una variable va suelto (`SECRET=`, `TOKEN=`, `API_KEY=`) o
 * con prefijo (`MI_API_TOKEN=`): los dos casan.
 */
const VARIABLE_SENSIBLE =
  /\b[A-Z0-9_]*(?:SECRET_?KEY|SECRET|PASSWORD|PASSWD|API_?KEY|ACCESS_?KEY|PRIVATE_?KEY|CREDENTIALS?|AUTH_?TOKEN|TOKEN)\b\s*[:=]\s*(?:"[^"\n]{6,}"|'[^'\n]{6,}'|[^\s"',;]{6,})/g;
const PEM_CABECERA = /-----BEGIN [A-Z ]*PRIVATE KEY-----/g;
const AWS = /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g;
const GITHUB = /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/g;
const GITLAB = /\bglpat-[A-Za-z0-9_-]{20,}\b/g;
const OPENAI = /\bsk-(?!ant-)(?:proj-)?[A-Za-z0-9_-]{20,}\b/g;
const ANTHROPIC = /\bsk-ant-[A-Za-z0-9_-]{20,}\b/g;
const STRIPE = /\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{10,}\b/g;
const SLACK = /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g;
const GOOGLE = /\bAIza[0-9A-Za-z_-]{35,}\b/g;
const GOOGLE_OAUTH = /\bya29\.[A-Za-z0-9_-]{20,}\b/g;
const NPM = /\bnpm_[A-Za-z0-9]{36}\b/g;
const SENDGRID = /\bSG\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}\b/g;

/**
 * El bloque PEM entero: cabecera, todas las líneas en base64 y el marcador
 * `END`. Redactar sólo la cabecera deja el material secreto en la salida.
 */
const PEM_BLOQUE =
  /-----BEGIN [^-\r\n]*PRIVATE KEY-----[\s\S]*?(?:-----END [^-\r\n]*PRIVATE KEY-----|$)/g;

/**
 * Los patrones que se buscan, con un nombre para poder reportar sin el valor.
 *
 * `detector` es lo que LOCALIZA el secreto. `redaccion` es lo que se BORRA:
 * tiene que cubrir el valor ENTERO, no sólo su prefijo o su cabecera. Los
 * dos son distintos cuando el valor tiene más que un token: la clave PEM
 * se detecta por la cabecera, pero el secreto está en el cuerpo.
 */
export const PATRONES_SECRETOS = [
  {
    nombre: "variable con valor sensible",
    detector: VARIABLE_SENSIBLE,
    redaccion: VARIABLE_SENSIBLE,
  },
  { nombre: "clave privada PEM", detector: PEM_CABECERA, redaccion: PEM_BLOQUE },
  { nombre: "clave de acceso de AWS", detector: AWS, redaccion: AWS },
  { nombre: "token de GitHub", detector: GITHUB, redaccion: GITHUB },
  { nombre: "token de GitLab", detector: GITLAB, redaccion: GITLAB },
  { nombre: "clave de OpenAI", detector: OPENAI, redaccion: OPENAI },
  { nombre: "clave de Anthropic", detector: ANTHROPIC, redaccion: ANTHROPIC },
  { nombre: "clave de Stripe", detector: STRIPE, redaccion: STRIPE },
  { nombre: "token de Slack", detector: SLACK, redaccion: SLACK },
  { nombre: "clave de Google", detector: GOOGLE, redaccion: GOOGLE },
  { nombre: "token de OAuth de Google", detector: GOOGLE_OAUTH, redaccion: GOOGLE_OAUTH },
  { nombre: "token de npm", detector: NPM, redaccion: NPM },
  { nombre: "clave de SendGrid", detector: SENDGRID, redaccion: SENDGRID },
];

/**
 * ¿Tiene el fichero bytes NUL? Es lo que delata a un binario, pero no lo
 * vuelve ilegible: un secreto en claro dentro de un binario sigue siendo un
 * secreto, y saltárselo dejaría el escaneo declaring limpio sin mirar.
 */
function tieneNulos(buffer) {
  return buffer.includes(0);
}

/** El motivo de un fallo, corto y sin datos del fichero. */
function motivo(error) {
  return error && typeof error.code === "string" ? error.code : "error de lectura";
}

/** ¿Este texto parece un secreto? */
function pareceSecreto(texto) {
  return PATRONES_SECRETOS.some(({ detector }) =>
    new RegExp(detector.source, detector.flags).test(texto),
  );
}

/**
 * Escanea un directorio y devuelve los hallazgos.
 *
 * Cada hallazgo es `{archivo, patron}`: el nombre del patrón, nunca el valor
 * detectado. Las variables `PUBLIC_*` son dato, no falla: se listan por
 * nombre. Los ficheros que no se pudieron leer van aparte, en
 * `noInspeccionados`: no se ignoran en silencio.
 */
export async function escanearSecretos(directorio, base = directorio) {
  const archivos = [];
  const noInspeccionados = [];

  async function recorrer(raiz) {
    let entradas;

    try {
      entradas = await fs.readdir(raiz, { withFileTypes: true });
    } catch (error) {
      noInspeccionados.push({
        archivo: path.relative(base, raiz),
        motivo: motivo(error),
      });
      return;
    }

    for (const entrada of entradas) {
      const completa = path.join(raiz, entrada.name);

      if (entrada.isDirectory()) await recorrer(completa);
      else archivos.push(completa);
    }
  }

  await recorrer(directorio);

  const hallazgos = [];
  const publics = new Set();
  const binarios = [];
  let revisados = 0;

  for (const archivo of archivos) {
    const relativo = path.relative(base, archivo);
    let buffer;

    try {
      buffer = await fs.readFile(archivo);
    } catch (error) {
      noInspeccionados.push({ archivo: relativo, motivo: motivo(error) });
      continue;
    }

    // Un binario también se mira: se lee como texto (latin-1 no pierde
    // bytes) y se le quitan los NUL, para que un secreto en claro dentro
    // del binario se vea. Los binarios se cuentan aparte, en el resumen.
    if (tieneNulos(buffer)) {
      binarios.push({ archivo: relativo });
    }

    revisados += 1;
    const contenido = tieneNulos(buffer)
      ? buffer.toString("latin1").replace(/\0/g, "")
      : buffer.toString("utf8");

    // Variables `PUBLIC_*` con valor: dato, no falla. Se listan por nombre:
    // su valor también se imprime en otro sitio.
    const regexPublicas = /\b(PUBLIC_[A-Z0-9_]{2,})\b\s*[:=]\s*["']([^"']{4,})["']/g;
    let encontrado;

    while ((encontrado = regexPublicas.exec(contenido)) !== null) {
      publics.add(encontrado[1]);
    }

    for (const { nombre, detector } of PATRONES_SECRETOS) {
      const regex = new RegExp(detector.source, detector.flags);
      let golpe;

      while ((golpe = regex.exec(contenido)) !== null) {
        // El valor se usa SÓLO para comparar, y no sale del bucle.
        const valor = golpe[0];

        if (/^PUBLIC_/.test(valor.trim())) continue;
        hallazgos.push({ archivo: relativo, patron: nombre });
      }
    }
  }

  return {
    archivos: revisados,
    hallazgos,
    publics: [...publics],
    noInspeccionados,
    binarios,
  };
}

/**
 * El resumen que se imprime: qué hay, dónde y de qué patrón. Nunca el valor.
 *
 * @param {{
 *   archivos: number,
 *   hallazgos: {archivo: string, patron: string}[],
 *   publics: string[],
 *   noInspeccionados?: {archivo: string, motivo: string}[],
 *   binarios?: {archivo: string}[],
 * }} escaneo
 * @returns {string}
 */
export function resumenSecretos(escaneo) {
  const {
    archivos,
    hallazgos,
    publics,
    noInspeccionados = [],
    binarios = [],
  } = escaneo;
  const partes = [];

  if (hallazgos.length > 0) {
    const descriptores = hallazgos.slice(0, 3).map((h) => `${h.archivo}: ${h.patron}`);

    partes.push(`${hallazgos.length} hallazgos: ${descriptores.join(" | ")}`);
  } else {
    partes.push(
      `${archivos} archivos revisados` +
        (binarios.length > 0 ? ` (${binarios.length} binarios leídos como texto)` : "") +
        `; 0 variables no públicas con valor` +
        (publics.length > 0
          ? ` · variables públicas en el bundle (dato): ${publics.join(", ")}`
          : " · sin variables PUBLIC_* con valor"),
    );
  }

  if (noInspeccionados.length > 0) {
    const descriptores = noInspeccionados
      .slice(0, 3)
      .map((n) => `${n.archivo} (${n.motivo})`);

    partes.push(
      `${noInspeccionados.length} ficheros no se pudieron inspeccionar: ` +
        descriptores.join(" | "),
    );
  }

  return partes.join(" · ");
}

/**
 * Quita de una URL lo que no puede ir al log: el usuario, la query y el
 * fragmento, y tapa los segmentos que parecen secretos.
 *
 * El origen es lo que se registra: `new URL(url).origin` no lleva usuario,
 * ni puerto raro, ni query.
 *
 * @param {string} url
 * @returns {string}
 */
export function redactarUrl(url) {
  let destino;

  try {
    destino = new URL(String(url));
  } catch {
    return "(url no parseable)";
  }

  const camino = destino.pathname
    .split("/")
    .map((segmento) =>
      segmento !== "" && pareceSecreto(segmento) ? "[REDACTADO]" : segmento,
    )
    .join("/");

  return `${destino.origin}${camino}`;
}

/**
 * Quita de un texto lo que parezca un secreto.
 *
 * Todo lo que el arnés imprime pasa por acá: si un mensaje de la consola o
 * una URL traen un token, el token no sale del escáner. Lo que se redacciona
 * es el VALOR; el resto del mensaje se deja, que es lo que hace falta para
 * entender el fallo.
 */
export function redactar(texto) {
  let salida = String(texto);

  for (const { redaccion } of PATRONES_SECRETOS) {
    salida = salida.replace(new RegExp(redaccion.source, redaccion.flags), "[REDACTADO]");
  }

  return salida;
}
