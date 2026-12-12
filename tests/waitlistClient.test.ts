import { describe, expect, it, vi } from "vitest";

import {
  consultarCupos,
  enviarPostulacion,
  normalizarBaseApi,
  type PayloadWaitlist,
} from "../src/lib/waitlistClient";

/**
 * Cliente de la API del panel (`docs/CONTRATO-WAITLIST.md`).
 *
 * Los cuerpos que se mockean son los que el panel devuelve de verdad: se
 * copiaron de respuestas reales (`POST /api/waitlist` con 201, 409 y 422, y
 * `GET /api/waitlist/cupos`). Los mensajes en español van fijados a
 * propósito: si el panel los cambia, el front tiene que enterarse.
 */

const BASE = "https://panel.example.test";

const PAYLOAD: PayloadWaitlist = {
  name: "Ana Pérez",
  company: "Comercial Andina",
  email: "ana@ejemplo.cl",
  phone: "+56 9 1234 5678",
  team_size: 4,
  main_need: "Atención al cliente y seguimiento de pedidos.",
  referral_code: "NEXTIA-DEMO-01",
  website: "",
};

function respuestaJson(cuerpo: unknown, status: number): Response {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function comoFetch(mock: ReturnType<typeof vi.fn>): typeof fetch {
  return mock as unknown as typeof fetch;
}

describe("waitlistClient · alta de postulante", () => {
  it("201: queda registrada y devuelve el estado de éxito", async () => {
    const fetchImpl = vi.fn(async () =>
      respuestaJson(
        {
          data: {
            id: 42,
            status: "new",
            slot_type: "founder",
            referral_code: "NEXTIA-DEMO-01",
            created_at: "2026-12-09T23:41:07.000000Z",
          },
        },
        201,
      ),
    );

    const resultado = await enviarPostulacion(PAYLOAD, {
      baseUrl: BASE,
      fetchImpl: comoFetch(fetchImpl),
    });

    expect(resultado.estado).toBe("exito");
    expect(resultado.codigo).toBe(201);
    expect(resultado.datos?.id).toBe(42);
    expect(resultado.datos?.status).toBe("new");
    expect(resultado.datos?.slot_type).toBe("founder");
    expect(resultado.errores).toEqual({});
  });

  it("manda el payload con la forma del contrato, al endpoint que corresponde", async () => {
    const fetchImpl = vi.fn(async () => respuestaJson({ data: { id: 1 } }, 201));

    await enviarPostulacion(PAYLOAD, {
      baseUrl: BASE,
      fetchImpl: comoFetch(fetchImpl),
    });

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://panel.example.test/api/waitlist");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual(PAYLOAD);
    expect((init.headers as Record<string, string>)["Content-Type"]).toBe("application/json");
  });

  it("409: correo repetido, con el mensaje específico del panel en el campo email", async () => {
    const fetchImpl = vi.fn(async () =>
      respuestaJson({ message: "Ya existe una postulación con ese correo." }, 409),
    );

    const resultado = await enviarPostulacion(PAYLOAD, {
      baseUrl: BASE,
      fetchImpl: comoFetch(fetchImpl),
    });

    expect(resultado.estado).toBe("duplicado");
    expect(resultado.codigo).toBe(409);
    // El mensaje es el del panel: específico, no un «algo salió mal» genérico.
    expect(resultado.mensaje).toBe("Ya existe una postulación con ese correo.");
    expect(resultado.errores.email).toBe("Ya existe una postulación con ese correo.");
    expect(resultado.datos).toBeNull();
  });

  it("422: cada mensaje de validación va a su campo", async () => {
    const fetchImpl = vi.fn(async () =>
      respuestaJson(
        {
          message: "El campo name es obligatorio. (and 3 more errors)",
          errors: {
            name: ["El campo name es obligatorio."],
            email: ["El campo email debe ser una dirección de correo válida."],
            phone: [
              "El phone debe ser un número de teléfono válido: entre 8 y 15 dígitos, con prefijo internacional opcional.",
            ],
            team_size: ["El campo team size debe ser al menos 1."],
          },
        },
        422,
      ),
    );

    const resultado = await enviarPostulacion(PAYLOAD, {
      baseUrl: BASE,
      fetchImpl: comoFetch(fetchImpl),
    });

    expect(resultado.estado).toBe("validacion");
    expect(resultado.codigo).toBe(422);
    expect(resultado.errores.name).toBe("El campo name es obligatorio.");
    expect(resultado.errores.email).toBe("El campo email debe ser una dirección de correo válida.");
    expect(resultado.errores.phone).toBe(
      "El phone debe ser un número de teléfono válido: entre 8 y 15 dígitos, con prefijo internacional opcional.",
    );
    expect(resultado.errores.team_size).toBe("El campo team size debe ser al menos 1.");
  });

  it("fallo de red: avisa con honestidad y NO queda en estado de éxito", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });

    const resultado = await enviarPostulacion(PAYLOAD, {
      baseUrl: BASE,
      fetchImpl: comoFetch(fetchImpl),
    });

    expect(resultado.estado).not.toBe("exito");
    expect(resultado.estado).toBe("fallo");
    expect(resultado.codigo).toBeNull();
    // El mensaje dice que NO se envió: no se finge un alta que no ocurrió.
    expect(resultado.mensaje).toMatch(/no se registró/i);
    expect(resultado.mensaje).toMatch(/conectar|conexión/i);
    expect(resultado.errores).toEqual({});
    expect(resultado.datos).toBeNull();
  });

  it("429: límite de altas, con su propio mensaje y sin estado de éxito", async () => {
    const fetchImpl = vi.fn(async () =>
      respuestaJson({ message: "Too Many Attempts." }, 429),
    );

    const resultado = await enviarPostulacion(PAYLOAD, {
      baseUrl: BASE,
      fetchImpl: comoFetch(fetchImpl),
    });

    expect(resultado.estado).toBe("limite");
    expect(resultado.estado).not.toBe("exito");
    expect(resultado.mensaje).toMatch(/demasiadas|demasiados|many/i);
  });

  it("sin URL de API configurada: no hace ninguna petición y lo dice", async () => {
    const fetchImpl = vi.fn();

    const resultado = await enviarPostulacion(PAYLOAD, {
      baseUrl: null,
      fetchImpl: comoFetch(fetchImpl),
    });

    expect(fetchImpl).not.toHaveBeenCalled();
    expect(resultado.estado).toBe("fallo");
    expect(resultado.mensaje).toMatch(/no está configurado|no se pudo enviar/i);
  });
});

describe("waitlistClient · cupos", () => {
  it("devuelve los agregados que publica el panel", async () => {
    const fetchImpl = vi.fn(async () =>
      respuestaJson({ data: { total: 15, used: 3, available: 12 } }, 200),
    );

    const cupos = await consultarCupos({
      baseUrl: BASE,
      fetchImpl: comoFetch(fetchImpl),
    });

    expect(cupos).toEqual({ total: 15, used: 3, available: 12 });
    const [url] = fetchImpl.mock.calls[0] as unknown as [string];
    expect(url).toBe("https://panel.example.test/api/waitlist/cupos");
  });

  it("devuelve null si la API no responde: la sección queda sin inventar cifras", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });

    const cupos = await consultarCupos({
      baseUrl: BASE,
      fetchImpl: comoFetch(fetchImpl),
    });

    expect(cupos).toBeNull();
  });
});

describe("waitlistClient · URL base", () => {
  it("normaliza la URL base venga como venga", () => {
    expect(normalizarBaseApi("https://panel.example.test")).toBe("https://panel.example.test");
    expect(normalizarBaseApi("https://panel.example.test/")).toBe("https://panel.example.test");
    expect(normalizarBaseApi("https://panel.example.test/api")).toBe("https://panel.example.test");
    expect(normalizarBaseApi("https://panel.example.test/api/")).toBe("https://panel.example.test");
    expect(normalizarBaseApi("  ")).toBeNull();
    expect(normalizarBaseApi(null)).toBeNull();
  });
});
