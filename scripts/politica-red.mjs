/**
 * Política de destinos externos permitidos.
 *
 * La lista blanca del arnés (`scripts/verificar-visual.mjs`) dice a qué
 * destinos puede salir el navegador de la landing. Esta es la regla que
 * decide si un destino observado está permitido.
 *
 * La comparación NO puede ser por prefijo: `startsWith("https://api.ejemplo.cl")`
 * también acepta `https://api.ejemplo.cl.otro.tld`, que es otro dominio y
 * otro dueño. Por eso cada destino se parsea con `new URL()` y se compara el
 * ORIGEN completo. Si la regla fija además una ruta, el `pathname` se compara
 * exacto, nunca por prefijo.
 *
 * Una URL que no parsea cuenta como inesperada: si no se puede saber a dónde
 * apunta, no se permite (fail closed).
 */

/**
 * Regla de la lista blanca: el origen y, si la hay, la ruta exacta.
 *
 * @param {string} entrada
 * @returns {{ origen: string, ruta: string | null }}
 */
function regla(entrada) {
  const url = new URL(entrada);
  return { origen: url.origin, ruta: url.pathname === "/" ? null : url.pathname };
}

/**
 * ¿Permite alguna de las reglas este destino?
 *
 * @param {string} destino
 * @param {{ origen: string, ruta: string | null }[]} reglas
 * @returns {boolean}
 */
export function permitido(destino, reglas) {
  let url;

  try {
    url = new URL(destino);
  } catch {
    return false;
  }

  return reglas.some((r) => {
    if (r.origen !== url.origin) return false;
    if (r.ruta === null) return true;
    return r.ruta === url.pathname;
  });
}

/**
 * Los destinos observados que NO están permitidos.
 *
 * `permitidos` acepta un origen ("https://api.ejemplo.cl") o una ruta
 * concreta ("https://api.ejemplo.cl/webhook/next-ia"). Una entrada que no
 * parsea no permite nada.
 *
 * @param {{ destino: string, veces: number }[]} destinos
 * @param {string[]} permitidos
 * @returns {{ destino: string, veces: number }[]}
 */
export function destinosInesperados(destinos, permitidos) {
  const reglas = [];

  for (const entrada of permitidos) {
    try {
      reglas.push(regla(entrada));
    } catch {
      // Una entrada inválida no permite nada: se ignora (fail closed).
    }
  }

  return destinos.filter((d) => !permitido(d.destino, reglas));
}

/**
 * Clasifica una URL: mismo host, esquema especial o destino externo.
 * El websocket de HMR del servidor de desarrollo va al mismo host y puerto,
 * así que se compara host y puerto, no el origen (ws ≠ http).
 */
export function clasificarUrl(url, base) {
  if (/^(data|blob|about):/.test(url)) return { tipo: "especial", url };
  try {
    const destino = new URL(url);
    const referencia = new URL(base);
    const puertoDestino = destino.port || (destino.protocol === "https:" ? "443" : "80");
    const puertoReferencia = referencia.port || "80";
    if (destino.hostname === referencia.hostname && puertoDestino === puertoReferencia) {
      return { tipo: "propio", url };
    }
    return { tipo: "externo", url, origen: destino.origin };
  } catch {
    return { tipo: "externo", url };
  }
}

/**
 * Anota una petición externa en el mapa `destino → veces`.
 *
 * La clave es la URL como cadena: `peticion.url` es un MÉTODO de Playwright
 * (la misma función para toda petición) y usarlo como clave juntaba todas las
 * peticiones en una sola entrada «(url no parseable)». Se llama una sola vez.
 *
 * @param {Map<string, number>} mapa
 * @param {{ url: () => string }} peticion
 * @param {string} base URL de la página bajo prueba.
 */
export function anotarExterna(mapa, peticion, base) {
  const url = peticion.url();
  if (clasificarUrl(url, base).tipo !== "externo") return;
  mapa.set(url, (mapa.get(url) ?? 0) + 1);
}
