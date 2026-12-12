/**
 * Cliente del chatbot. Desacoplado del resto de la landing: no sabe nada de
 * React, del DOM ni de n8n más allá del contrato HTTP.
 *
 * ── Modos ────────────────────────────────────────────────────────────────
 *  `hardcoded`          → responde siempre con las respuestas predefinidas
 *                         locales. NO hace ninguna petición de red.
 *  `n8n`                → pregunta a n8n. Si n8n no responde (timeout, error
 *                         de red, respuesta ilegible), cae a la respuesta
 *                         local y marca la respuesta como `fallback`.
 *  `n8n_with_fallback`  → igual que `n8n`, y además usa la respuesta local
 *                         cuando la de n8n llega vacía o sin sustento, o
 *                         cuando la pregunta calza limpiamente con una
 *                         respuesta curada.
 *
 * ── Contrato con n8n ─────────────────────────────────────────────────────
 *  Se envía (POST JSON):
 *    { sessionId, message, source: "next-ia-landing", timestamp, pageContext,
 *      predefinedQuestions: string[] }
 *  Se espera (JSON):
 *    { reply: string, suggestedQuestions?: string[], sources?: string[] }
 *  `reply` es el campo obligatorio. Se aceptan `output`, `text` y `message`
 *  como alias, porque un workflow de n8n suele devolver la respuesta con otro
 *  nombre; si no hay ninguno de los cuatro, la respuesta se considera
 *  inválida y entra el fallback.
 *
 * ── Configuración ────────────────────────────────────────────────────────
 *  `PUBLIC_CHATBOT_MODE`, `PUBLIC_N8N_CHAT_WEBHOOK_URL` y
 *  `PUBLIC_CHATBOT_TIMEOUT_MS`. La URL la define quien despliega, nunca el
 *  visitante: el cliente no puede cambiar de destino en runtime.
 */
import {
  PREGUNTAS,
  RESPUESTA_SIN_COINCIDENCIA,
  encuentraRespuesta,
  type PreguntaPredefinida,
} from "../data/preguntas";

export type ChatbotMode = "hardcoded" | "n8n" | "n8n_with_fallback";

export interface ChatbotConfig {
  mode: ChatbotMode;
  webhookUrl: string | null;
  timeoutMs: number;
  fetchImpl: typeof fetch;
}

export interface ChatPageContext {
  path: string;
  locale: string;
  section: string | null;
  referrer: string | null;
}

export interface ChatRequestPayload {
  sessionId: string;
  message: string;
  source: "next-ia-landing";
  timestamp: string;
  pageContext: ChatPageContext;
  predefinedQuestions: string[];
}

export interface ChatAnswer {
  reply: string;
  suggestedQuestions: string[];
  sources: string[];
  /** De dónde salió la respuesta: el webhook de n8n o el catálogo local. */
  origin: "n8n" | "local";
  /** `true` cuando la respuesta final vino del catálogo local. */
  fallback: boolean;
  mode: ChatbotMode;
}

export interface ChatOpciones {
  sessionId?: string;
  pageContext?: ChatPageContext;
  preguntas?: PreguntaPredefinida[];
  /** Sugerencias que se ofrecen cuando no hay respuesta. */
  sugerencias?: string[];
}

export class ChatbotTransportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ChatbotTransportError";
  }
}

export class ChatbotSessionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ChatbotSessionError";
  }
}

export const MODO_POR_DEFECTO: ChatbotMode = "hardcoded";
export const TIMEOUT_POR_DEFECTO_MS = 8000;
export const ORIGEN_SITIO = "next-ia-landing" as const;

const MODOS_VALIDOS: ChatbotMode[] = ["hardcoded", "n8n", "n8n_with_fallback"];

/* ─────────────────────────  Configuración  ───────────────────────── */

function leerEnv(nombre: string): string | undefined {
  const env = (import.meta as ImportMeta & { env?: Record<string, string | undefined> })
    .env;
  const valor = env?.[nombre];
  return typeof valor === "string" && valor.trim() !== "" ? valor.trim() : undefined;
}

export function normalizarModo(valor: string | undefined): ChatbotMode {
  if (valor && (MODOS_VALIDOS as string[]).includes(valor)) {
    return valor as ChatbotMode;
  }
  return MODO_POR_DEFECTO;
}

export function resolverConfig(overrides: Partial<ChatbotConfig> = {}): ChatbotConfig {
  const timeoutCrudo = Number(leerEnv("PUBLIC_CHATBOT_TIMEOUT_MS"));
  const timeoutEnv =
    Number.isFinite(timeoutCrudo) && timeoutCrudo > 0 ? timeoutCrudo : TIMEOUT_POR_DEFECTO_MS;

  return {
    mode: overrides.mode ?? normalizarModo(leerEnv("PUBLIC_CHATBOT_MODE")),
    webhookUrl:
      overrides.webhookUrl !== undefined
        ? overrides.webhookUrl
        : (leerEnv("PUBLIC_N8N_CHAT_WEBHOOK_URL") ?? null),
    timeoutMs: overrides.timeoutMs ?? timeoutEnv,
    fetchImpl: overrides.fetchImpl ?? ((...args) => globalThis.fetch(...args)),
  };
}

/* ─────────────────────────  Utilidades  ───────────────────────── */

/**
 * Identificador de la conversación: 128 bits del generador criptográfico del
 * navegador (`crypto.getRandomValues`), en hexadecimal y con el prefijo `s-`.
 *
 * Este identificador viaja al webhook de n8n y sirve para correlacionar las
 * preguntas de una misma conversación. Si fuese predecible —por ejemplo, con
 * `Math.random()`— quien lo adivinara podría suplantar la sesión. Por eso no
 * hay atajo: sin `crypto.getRandomValues` se falla cerrado en vez de devolver
 * un identificador débil.
 */
export function crearSessionId(): string {
  const cryptoGlobal = globalThis.crypto;
  if (!cryptoGlobal || typeof cryptoGlobal.getRandomValues !== "function") {
    throw new ChatbotSessionError(
      "El entorno no expone crypto.getRandomValues: no se puede generar un identificador de sesión seguro.",
    );
  }

  const bytes = cryptoGlobal.getRandomValues(new Uint8Array(16));
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `s-${hex}`;
}

function paginaActual(): ChatPageContext {
  if (typeof window === "undefined") {
    return { path: "/", locale: "es-CL", section: null, referrer: null };
  }
  return {
    path: window.location.pathname,
    locale: "es-CL",
    section: null,
    referrer: document.referrer ? document.referrer : null,
  };
}

/* ─────────────────────────  Catálogo local  ───────────────────────── */

export function respuestaLocal(
  mensaje: string,
  preguntas: PreguntaPredefinida[] = PREGUNTAS,
): { reply: string; sugerencias: string[]; fuentes: string[] } {
  const encontrada = encuentraRespuesta(mensaje, preguntas);

  if (!encontrada) {
    return {
      reply: RESPUESTA_SIN_COINCIDENCIA,
      sugerencias: preguntas.slice(0, 4).map((p) => p.pregunta),
      fuentes: [],
    };
  }

  return {
    reply: encontrada.respuesta,
    sugerencias: preguntas
      .filter((p) => p.id !== encontrada.id && p.categoria === encontrada.categoria)
      .slice(0, 3)
      .map((p) => p.pregunta),
    fuentes: [`Pregunta frecuente: ${encontrada.pregunta}`],
  };
}

/* ─────────────────────────  Transporte n8n  ───────────────────────── */

export function crearPayload(
  mensaje: string,
  opciones: ChatOpciones = {},
  preguntas: PreguntaPredefinida[] = PREGUNTAS,
): ChatRequestPayload {
  return {
    sessionId: opciones.sessionId ?? crearSessionId(),
    message: mensaje,
    source: ORIGEN_SITIO,
    timestamp: new Date().toISOString(),
    pageContext: opciones.pageContext ?? paginaActual(),
    predefinedQuestions: preguntas.map((p) => p.pregunta),
  };
}

function extraerReply(cuerpo: unknown): string | null {
  if (typeof cuerpo !== "object" || cuerpo === null) return null;
  const registro = cuerpo as Record<string, unknown>;
  for (const clave of ["reply", "output", "text", "message"]) {
    const valor = registro[clave];
    if (typeof valor === "string" && valor.trim() !== "") {
      return valor.trim();
    }
  }
  return null;
}

function extraerLista(cuerpo: unknown, clave: string): string[] {
  if (typeof cuerpo !== "object" || cuerpo === null) return [];
  const valor = (cuerpo as Record<string, unknown>)[clave];
  if (!Array.isArray(valor)) return [];
  return valor.filter((item): item is string => typeof item === "string" && item.trim() !== "");
}

export async function consultarN8n(
  config: ChatbotConfig,
  payload: ChatRequestPayload,
): Promise<ChatAnswer> {
  if (!config.webhookUrl) {
    throw new ChatbotTransportError("No hay URL de webhook configurada.");
  }

  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), config.timeoutMs);

  try {
    const respuesta = await Promise.race([
      config.fetchImpl(config.webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controlador.signal,
      }),
      new Promise<never>((_resolver, rechazar) => {
        setTimeout(
          () => rechazar(new ChatbotTransportError("El webhook de n8n no respondió a tiempo.")),
          config.timeoutMs,
        );
      }),
    ]);

    if (!respuesta.ok) {
      throw new ChatbotTransportError(`El webhook de n8n respondió ${respuesta.status}.`);
    }

    const cuerpo: unknown = await respuesta.json();
    const reply = extraerReply(cuerpo);
    if (!reply) {
      throw new ChatbotTransportError("El webhook de n8n no devolvió una respuesta legible.");
    }

    return {
      reply,
      suggestedQuestions: extraerLista(cuerpo, "suggestedQuestions"),
      sources: extraerLista(cuerpo, "sources"),
      origin: "n8n",
      fallback: false,
      mode: config.mode,
    };
  } finally {
    clearTimeout(temporizador);
  }
}

/* ─────────────────────────  API principal  ───────────────────────── */

export async function askChatbot(
  mensaje: string,
  opciones: ChatOpciones = {},
  overrides: Partial<ChatbotConfig> = {},
): Promise<ChatAnswer> {
  const config = resolverConfig(overrides);
  const preguntas = opciones.preguntas ?? PREGUNTAS;
  const sugerencias =
    opciones.sugerencias ?? preguntas.slice(0, 4).map((p) => p.pregunta);

  const local = () => {
    const base = respuestaLocal(mensaje, preguntas);
    return {
      reply: base.reply,
      suggestedQuestions:
        base.sugerencias.length > 0 ? base.sugerencias : sugerencias,
      sources: base.fuentes,
      origin: "local" as const,
      fallback: config.mode !== "hardcoded",
      mode: config.mode,
    };
  };

  if (config.mode === "hardcoded" || !config.webhookUrl) {
    return local();
  }

  const payload = crearPayload(mensaje, opciones, preguntas);

  try {
    const remota = await consultarN8n(config, payload);

    if (config.mode === "n8n_with_fallback") {
      const localResuelta = respuestaLocal(mensaje, preguntas);
      const n8nSinSustento = remota.sources.length === 0 && remota.reply.length < 80;
      if (n8nSinSustento && localResuelta.fuentes.length > 0) {
        return {
          reply: localResuelta.reply,
          suggestedQuestions:
            remota.suggestedQuestions.length > 0
              ? remota.suggestedQuestions
              : localResuelta.sugerencias,
          sources: localResuelta.fuentes,
          origin: "local",
          fallback: true,
          mode: config.mode,
        };
      }
    }

    return {
      reply: remota.reply,
      suggestedQuestions:
        remota.suggestedQuestions.length > 0 ? remota.suggestedQuestions : sugerencias,
      sources: remota.sources,
      origin: "n8n",
      fallback: false,
      mode: config.mode,
    };
  } catch {
    // Sin red, con error o con respuesta inválida: el catálogo local responde.
    return local();
  }
}
