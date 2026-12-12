/**
 * Dónde se muestrea el contraste real (`[3b]` de `verificar-visual.mjs`).
 *
 * Las proporciones de muestreo se aplican sobre la tinta del texto (los
 * rectángulos de sus nodos de texto), no sobre la caja del elemento: un rótulo
 * de 60 px dentro de un bloque de 768 px dejaría casi todos los puntos sobre
 * fondo vacío. Cambia DÓNDE se mide, no cuánto se exige.
 */

/**
 * @typedef {{ x: number, y: number, width: number, height: number }} Rect
 * @typedef {{ x: number, y: number }} Punto
 */

/**
 * Puntos de muestreo relativos a la caja del elemento (0..1), tomados dentro
 * del rectángulo de tinta más grande. Sin tinta medible, los de la caja.
 *
 * @param {Rect} caja Caja del elemento (coordenadas de la ventana).
 * @param {Rect[]} rectsTexto Rectángulos de los nodos de texto (mismas coordenadas).
 * @param {Punto[]} proporciones Proporciones de muestreo (0..1).
 * @returns {Punto[]}
 */
export function puntosMuestreo(caja, rectsTexto, proporciones) {
  if (!caja || caja.width <= 0 || caja.height <= 0) return proporciones;
  let mejor = null;
  for (const rect of rectsTexto ?? []) {
    // Recortado a la caja: la captura es la del elemento.
    const izquierda = Math.max(rect.x, caja.x);
    const arriba = Math.max(rect.y, caja.y);
    const derecha = Math.min(rect.x + rect.width, caja.x + caja.width);
    const abajo = Math.min(rect.y + rect.height, caja.y + caja.height);
    const ancho = derecha - izquierda;
    const alto = abajo - arriba;
    if (ancho <= 0 || alto <= 0) continue;
    if (!mejor || ancho * alto > mejor.ancho * mejor.alto) {
      mejor = { izquierda, arriba, ancho, alto };
    }
  }
  if (!mejor) return proporciones;
  return proporciones.map((p) => ({
    x: (mejor.izquierda + p.x * mejor.ancho - caja.x) / caja.width,
    y: (mejor.arriba + p.y * mejor.alto - caja.y) / caja.height,
  }));
}
