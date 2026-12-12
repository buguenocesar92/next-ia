import { afterEach, describe, expect, it, vi } from "vitest";
import {
  askChatbot,
  consultarN8n,
  crearPayload,
  crearSessionId,
  normalizarModo,
  resolverConfig,
  type ChatRequestPayload,
} from "../src/lib/chatbotClient";

const URL_WEBHOOK = "https://n8n.invalid/webhook/landing";

describe("chatbotClient · modo hardcoded", () => {
  it("responde con el catálogo local y no hace ninguna petición de red", async () => {
    const fetchImpl = vi.fn();

    const respuesta = await askChatbot(
      "¿Qué es Next-IA y qué significa Powered by Hefesto?",
      { sessionId: "sesion-1" },
      { mode: "hardcoded", webhookUrl: URL_WEBHOOK, fetchImpl: fetchImpl as unknown as typeof fetch },
    );

    expect(fetchImpl).not.toHaveBeenCalled();
    expect(respuesta.origin).toBe("local");
    expect(respuesta.reply).toContain("Next-IA");
    expect(respuesta.reply.length).toBeGreaterThan(40);
    expect(respuesta.suggestedQuestions.length).toBeGreaterThan(0);
  });

  it("cae a la respuesta de 'no encontré' cuando la pregunta no calza con ninguna", async () => {
    const respuesta = await askChatbot(
      "xyzzy plugh",
      {},
      { mode: "hardcoded", webhookUrl: null, fetchImpl: vi.fn() as unknown as typeof fetch },
    );

    expect(respuesta.reply).toMatch(/no encontré/i);
    expect(respuesta.suggestedQuestions.length).toBeGreaterThan(0);
  });
});

describe("chatbotClient · modo n8n", () => {
  it("manda el payload con la forma pactada y devuelve la respuesta de n8n", async () => {
    let recibido: ChatRequestPayload | null = null;

    const fetchImpl = vi.fn(async (_url: string, init?: RequestInit) => {
      recibido = JSON.parse(String(init?.body)) as ChatRequestPayload;
      return new Response(
        JSON.stringify({
          reply: "Respuesta desde n8n.",
          suggestedQuestions: ["¿Y el F29?"],
          sources: ["https://docs.interno/f29"],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });

    const respuesta = await askChatbot(
      "¿Cómo manejan el F29?",
      { sessionId: "sesion-42" },
      { mode: "n8n", webhookUrl: URL_WEBHOOK, fetchImpl: fetchImpl as unknown as typeof fetch },
    );

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(fetchImpl.mock.calls[0]?.[0]).toBe(URL_WEBHOOK);

    const payload = recibido as unknown as ChatRequestPayload;
    expect(payload.sessionId).toBe("sesion-42");
    expect(payload.message).toBe("¿Cómo manejan el F29?");
    expect(payload.source).toBe("next-ia-landing");
    expect(typeof payload.timestamp).toBe("string");
    expect(Number.isNaN(Date.parse(payload.timestamp))).toBe(false);
    expect(payload.pageContext).toBeTruthy();
    expect(Array.isArray(payload.predefinedQuestions)).toBe(true);
    expect(payload.predefinedQuestions.length).toBeGreaterThan(5);

    expect(respuesta.reply).toBe("Respuesta desde n8n.");
    expect(respuesta.suggestedQuestions).toEqual(["¿Y el F29?"]);
    expect(respuesta.sources).toEqual(["https://docs.interno/f29"]);
    expect(respuesta.origin).toBe("n8n");
    expect(respuesta.fallback).toBe(false);
  });

  it("acepta `output` como alias de `reply`", async () => {
    const fetchImpl = vi.fn(
      async () =>
        new Response(JSON.stringify({ output: "Alias aceptado." }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
    );

    const respuesta = await askChatbot(
      "prueba",
      {},
      { mode: "n8n", webhookUrl: URL_WEBHOOK, fetchImpl: fetchImpl as unknown as typeof fetch },
    );

    expect(respuesta.reply).toBe("Alias aceptado.");
  });
});

describe("chatbotClient · fallback", () => {
  it("cae al catálogo local cuando el webhook no responde nunca (timeout)", async () => {
    const fetchImpl = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_resolver, rechazar) => {
          init?.signal?.addEventListener("abort", () =>
            rechazar(new DOMException("abortado", "AbortError")),
          );
        }),
    );

    const respuesta = await askChatbot(
      "¿Cómo migran sistemas antiguos sin pedir claves del proveedor?",
      { sessionId: "sesion-3" },
      {
        mode: "n8n_with_fallback",
        webhookUrl: URL_WEBHOOK,
        timeoutMs: 60,
        fetchImpl: fetchImpl as unknown as typeof fetch,
      },
    );

    expect(respuesta.origin).toBe("local");
    expect(respuesta.fallback).toBe(true);
    expect(respuesta.reply).toMatch(/contraseña maestra|migración/i);
  });

  it("cae al catálogo local cuando el webhook responde con error HTTP", async () => {
    const fetchImpl = vi.fn(
      async () => new Response("boom", { status: 500 }),
    );

    const respuesta = await askChatbot(
      "¿Qué ofrecen con MCP, APIs y CLI?",
      {},
      {
        mode: "n8n",
        webhookUrl: URL_WEBHOOK,
        timeoutMs: 200,
        fetchImpl: fetchImpl as unknown as typeof fetch,
      },
    );

    expect(respuesta.origin).toBe("local");
    expect(respuesta.fallback).toBe(true);
    expect(respuesta.reply).toMatch(/MCP/i);
  });

  it("cae al catálogo local cuando el webhook devuelve un cuerpo ilegible", async () => {
    const fetchImpl = vi.fn(
      async () =>
        new Response("esto no es json", {
          status: 200,
          headers: { "Content-Type": "text/plain" },
        }),
    );

    const respuesta = await askChatbot(
      "¿Cómo protegen los datos?",
      {},
      {
        mode: "n8n_with_fallback",
        webhookUrl: URL_WEBHOOK,
        timeoutMs: 200,
        fetchImpl: fetchImpl as unknown as typeof fetch,
      },
    );

    expect(respuesta.origin).toBe("local");
    expect(respuesta.fallback).toBe(true);
  });

  it("consultarN8n lanza ChatbotTransportError si no hay webhook configurado", async () => {
    const config = resolverConfig({ mode: "n8n", webhookUrl: null });
    await expect(
      consultarN8n(config, crearPayload("hola", { sessionId: "x" })),
    ).rejects.toThrow(/webhook/i);
  });
});

describe("chatbotClient · configuración", () => {
  it("normaliza un modo inválido al modo por defecto", () => {
    expect(normalizarModo(undefined)).toBe("hardcoded");
    expect(normalizarModo("")).toBe("hardcoded");
    expect(normalizarModo("inventado")).toBe("hardcoded");
    expect(normalizarModo("n8n_with_fallback")).toBe("n8n_with_fallback");
  });
});

describe("chatbotClient · identificador de sesión", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("genera dos identificadores distintos, en hexadecimal de 128 bits", () => {
    const primero = crearSessionId();
    const segundo = crearSessionId();

    expect(primero).not.toBe(segundo);
    // 16 bytes en hexadecimal = 32 caracteres, con el prefijo `s-`.
    expect(primero).toMatch(/^s-[0-9a-f]{32}$/);
    expect(segundo).toMatch(/^s-[0-9a-f]{32}$/);
  });

  it("no cae al patrón débil de Math.random() (base36 corto con marca de tiempo)", () => {
    const id = crearSessionId();

    // El respaldo viejo era `s-<Math.random().toString(36)>-<Date.now()>`: corto,
    // adivinable y con la hora de generación escrita dentro.
    expect(id).not.toMatch(/^s-[0-9a-z]{1,12}-[0-9a-z]{4,}$/);
    expect(id.length).toBe(34);
  });

  it("no usa Math.random() para construir el identificador", () => {
    const espia = vi.spyOn(Math, "random").mockImplementation(() => {
      throw new Error("Math.random() no debe usarse para el identificador de sesión");
    });

    let id: string;
    try {
      id = crearSessionId();
    } finally {
      espia.mockRestore();
    }

    expect(id).toMatch(/^s-[0-9a-f]{32}$/);
  });

  it("falla cerrado si el entorno no expone crypto.getRandomValues", () => {
    vi.stubGlobal("crypto", { randomUUID: () => "uuid-inventado" });

    expect(() => crearSessionId()).toThrow(/getRandomValues/i);
  });

  it("falla cerrado si el entorno no expone crypto en absoluto", () => {
    vi.stubGlobal("crypto", undefined);

    expect(() => crearSessionId()).toThrow(/getRandomValues/i);
  });
});
