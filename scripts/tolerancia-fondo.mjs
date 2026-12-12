/**
 * Tolerancia de fondo del contraste real (`[3b]` de `verificar-visual.mjs`).
 *
 * El arnés mide el glifo renderizado contra el fondo renderizado. Si el píxel
 * real del fondo se aparta del color sólido de la cadena CSS más de
 * `TOLERANCIA_FONDO` por canal, el fondo no es uniforme (gradiente, imagen,
 * vídeo, capa encima): entonces sólo vale la razón del render, porque el
 * color de token contra un único píxel no representa lo que se ve.
 *
 * La tolerancia decide CON QUÉ razón se mide; nunca salta la medición.
 */

/** Diferencia máxima por canal (sobre 255) para dar un fondo por sólido. */
export const TOLERANCIA_FONDO = 4;

/**
 * Mayor diferencia absoluta por canal entre el fondo medido de cada punto y
 * el fondo sólido de la cadena CSS.
 *
 * @param {Array<{ fondo: [number, number, number] }>} puntos
 * @param {{ r: number, g: number, b: number, a?: number } | null} fondoSolido
 * @returns {number | null} `null` si no hay puntos, no hay fondo sólido o el
 *   fondo es translúcido (no sirve de referencia).
 */
export function desvioFondo(puntos, fondoSolido) {
  if (!fondoSolido || !Array.isArray(puntos) || puntos.length === 0) return null;
  if (fondoSolido.a !== undefined && fondoSolido.a < 1) return null;
  let maximo = 0;
  for (const punto of puntos) {
    const [r, g, b] = punto.fondo;
    maximo = Math.max(
      maximo,
      Math.abs(r - fondoSolido.r),
      Math.abs(g - fondoSolido.g),
      Math.abs(b - fondoSolido.b),
    );
  }
  return maximo;
}

/**
 * @param {{ desvio: number | null }} entrada
 * @returns {"MEDIR" | "MEDIR_RENDER"}
 */
export function decidirMedicion({ desvio }) {
  return desvio !== null && desvio > TOLERANCIA_FONDO ? "MEDIR_RENDER" : "MEDIR";
}

/**
 * Razón de contraste con la que se juzga una muestra.
 *
 * @param {{ decision: "MEDIR" | "MEDIR_RENDER", razonMedia: number | null, razonToken: number | null }} entrada
 * @returns {number | null} `null` si la muestra no se pudo medir.
 */
export function razonEfectiva({ decision, razonMedia, razonToken }) {
  if (decision === "MEDIR_RENDER") return razonMedia;
  return razonMedia ?? razonToken;
}
