/**
 * El arnés no decide su control con la herencia del entorno.
 *
 * Si quien corre el arnés tiene `PUBLIC_N8N_CHAT_WEBHOOK_URL` o
 * `PUBLIC_API_URL` puestas, el caso "sin configurar" se configuraría sin
 * querer: el arnés comprobaría el caso configurado dos veces y el caso sin
 * configurar no comprobaría nada. El valor que decide tiene que venir de la
 * configuración explícita del test, nunca del entorno heredado.
 */
import { afterEach, describe, expect, it } from "vitest";

import {
  ENV_API,
  ENV_CHATBOT,
  ENV_MODO_CHATBOT,
  entornoDeCorrida,
} from "../scripts/politica-entorno.mjs";

const originales: Record<string, string | undefined> = {};

afterEach(() => {
  for (const [nombre, valor] of Object.entries(originales)) {
    if (valor === undefined) delete process.env[nombre];
    else process.env[nombre] = valor;
  }
});

/** Pone una variable en el entorno y devuelve su valor anterior. */
function ponerEnElEntorno(nombre: string, valor: string): void {
  if (!(nombre in originales)) originales[nombre] = process.env[nombre];
  process.env[nombre] = valor;
}

describe("entorno del arnés · la herencia no decide el control", () => {
  it("las integraciones van vacías aunque el entorno las traiga puestas", () => {
    ponerEnElEntorno(ENV_CHATBOT, "https://heredado.invalid/webhook");
    ponerEnElEntorno(ENV_API, "https://heredado.invalid");
    ponerEnElEntorno(ENV_MODO_CHATBOT, "n8n");

    const entorno = entornoDeCorrida({});

    expect(entorno[ENV_CHATBOT]).toBe("");
    expect(entorno[ENV_API]).toBe("");
    expect(entorno[ENV_MODO_CHATBOT]).toBe("");
  });

  it("el caso configurado manda su valor explícito", () => {
    ponerEnElEntorno(ENV_CHATBOT, "https://heredado.invalid/webhook");

    const entorno = entornoDeCorrida({ [ENV_CHATBOT]: "https://ejemplo.invalid/webhook" });

    expect(entorno[ENV_CHATBOT]).toBe("https://ejemplo.invalid/webhook");
  });

  it("el resto del entorno sí se hereda", () => {
    ponerEnElEntorno("NEXT_IA_PRUEBA", "valor");

    expect(entornoDeCorrida({}).NEXT_IA_PRUEBA).toBe("valor");
  });
});
