/**
 * El entorno de las corridas del arnés.
 *
 * El control del arnés NO puede depender de la herencia: si quien lo corre
 * tiene `PUBLIC_N8N_CHAT_WEBHOOK_URL` o `PUBLIC_API_URL` puestas, el caso
 * "sin configurar" se configuraría sin querer y no comprobaría nada.
 */

/** El webhook del chatbot (n8n). */
export const ENV_CHATBOT = "PUBLIC_N8N_CHAT_WEBHOOK_URL";

/** La API del panel. */
export const ENV_API = "PUBLIC_API_URL";

/** El modo del chatbot. */
export const ENV_MODO_CHATBOT = "PUBLIC_CHATBOT_MODE";

/** Las tres variables que deciden si las integraciones están configuradas. */
export const VARIABLES_INTEGRACION = [ENV_CHATBOT, ENV_API, ENV_MODO_CHATBOT];

/**
 * El entorno de una corrida.
 *
 * Hereda el del sistema, pero las tres variables de integración se mandan
 * SIEMPRE: vacías si este caso no las quiere. Si se heredaran tal cual, el
 * caso "sin configurar" se configuraría con lo que tuviese la máquina de
 * quien lo corre, y no comprobaría nada.
 *
 * @param {Record<string, string>} [variables]
 * @returns {Record<string, string | undefined>}
 */
export function entornoDeCorrida(variables = {}) {
  const entorno = { ...process.env };

  for (const nombre of VARIABLES_INTEGRACION) {
    entorno[nombre] = "";
  }

  return { ...entorno, ...variables };
}
