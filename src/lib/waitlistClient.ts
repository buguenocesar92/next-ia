/**
 * Cliente de la API del panel: la whitelist de los Cupos Fundadores.
 *
 * Desacoplado del resto de la landing: no sabe nada de React ni del DOM, sólo
 * del contrato HTTP. El contrato vive en `docs/CONTRATO-WAITLIST.md` y en el
 * panel (`filament-admin/routes/api.php`).
 *
 * ── Endpoints ─────────────────────────────────────────────────────────────
 *  `POST /api/waitlist`          → alta de postulante.
 *  `GET  /api/waitlist/cupos`    → agregados `{ total, used, available }`.
 *
 * ── Configuración ─────────────────────────────────────────────────────────
 *  `PUBLIC_API_URL`: URL pública del panel. La landing es estática, así que
 *  la URL se fija **en el build** (Astro la inyecta en el bundle) y nunca la
 *  elige el visitante: el cliente no puede cambiar de destino en runtime.
 *  Se acepta con o sin `/api` al final: `https://panel.cl` y
 *  `https://panel.cl/api` equivalen. Vacía = la landing no manda nada.
 *
 *  La API es stateless (sin sesión, sin cookies, sin CSRF) y responde JSON
 *  también en error. Como la landing se sirve en otro dominio que el panel,
 *  el panel tiene que permitir el origen de la landing (CORS): eso lo
 *  configura quien despliega el panel, no este archivo.
 */

export const CAMPOS_WAITLIST = [
  "name",
  "company",
  "email",
  "phone",
  "team_size",
  "main_need",
  "referral_code",
] as const;

export type CampoWaitlist = (typeof CAMPOS_WAITLIST)[number];

export type ErroresWaitlist = Partial<Record<CampoWaitlist, string>>;

/** Cuerpo del alta: exactamente los campos que acepta `POST /api/waitlist`. */
export interface PayloadWaitlist {
  name: string;
  company: string;
  email: string;
  phone: string;
  team_size: number;
  main_need: string;
  referral_code: string;
  /** Trampa anti-bot: tiene que viajar vacía. */
  website: string;
}

/** Lo que devuelve el panel al dar de alta un postulante. */
export interface AltaWaitlist {
  id: number | null;
  status: string | null;
  slot_type: string | null;
  referral_code: string | null;
  created_at: string | null;
}

export interface CuposWaitlist {
  total: number;
  used: number;
  available: number;
}

export type EstadoPostulacion =
  | "exito"
  | "duplicado"
  | "validacion"
  | "limite"
  | "fallo";

export interface ResultadoPostulacion {
  /** `exito` es el único estado en el que la solicitud quedó registrada. */
  estado: EstadoPostulacion;
  /** Código HTTP de la respuesta, o `null` si no hubo respuesta. */
  codigo: number | null;
  /** Texto para la persona, en español. */
  mensaje: string;
  /** Mensaje por campo: lo que va bajo cada input. */
  errores: ErroresWaitlist;
  /** Datos del alta, si la hubo. */
  datos: AltaWaitlist | null;
}

export interface WaitlistConfig {
  /** URL base del panel (`https://panel.cl`). `null` = sin destino configurado. */
  baseUrl: string | null;
  timeoutMs: number;
  fetchImpl: typeof fetch;
}

export const TIMEOUT_POR_DEFECTO_MS = 10000;

const MENSAJE_SIN_CONFIGURACION =
  "El formulario no está configurado en este sitio, así que no se pudo enviar la solicitud. Escríbenos por el canal habitual de Hefesto.";

const MENSAJE_SIN_CONEXION =
  "No pudimos enviar tu solicitud: no se pudo conectar con el sitio. Tu información no se registró. Inténtalo de nuevo en un momento.";

const MENSAJE_LIMITE =
  "Demasiadas solicitudes desde esta conexión. Espera un minuto e inténtalo otra vez: tu solicitud no se registró.";

const MENSAJE_VALIDACION =
  "Revisa los campos marcados: el detalle está escrito bajo cada uno.";

const MENSAJE_DUPLICADO = "Ya existe una postulación con ese correo.";

const MENSAJE_EXITO = "Solicitud registrada.";

/* ─────────────────────────  Configuración  ───────────────────────── */

function leerEnv(nombre: string): string | undefined {
  const env = (import.meta as ImportMeta & { env?: Record<string, string | undefined> })
    .env;
  const valor = env?.[nombre];
  return typeof valor === "string" && valor.trim() !== "" ? valor.trim() : undefined;
}

/**
 * Normaliza la URL base: sin barras al final y sin el `/api` de cola (la
 * ruta la agrega el cliente). `null` cuando no hay destino configurado.
 */
export function normalizarBaseApi(base: string | null | undefined): string | null {
  if (typeof base !== "string") return null;

  let limpia = base.trim();
  if (limpia === "") return null;

  limpia = limpia.replace(/\/+$/, "");
  if (/\/api$/i.test(limpia)) {
    limpia = limpia.slice(0, -"/api".length);
  }

  return limpia === "" ? null : limpia;
}

export function resolverConfig(overrides: Partial<WaitlistConfig> = {}): WaitlistConfig {
  return {
    baseUrl:
      overrides.baseUrl !== undefined
        ? overrides.baseUrl
        : (leerEnv("PUBLIC_API_URL") ?? null),
    timeoutMs: overrides.timeoutMs ?? TIMEOUT_POR_DEFECTO_MS,
    fetchImpl: overrides.fetchImpl ?? ((...args) => globalThis.fetch(...args)),
  };
}

/* ─────────────────────────  Lectura de respuestas  ───────────────────────── */

async function leerJson(respuesta: Response): Promise<unknown> {
  try {
    return (await respuesta.json()) as unknown;
  } catch {
    // El cuerpo no es JSON: no es un error de la persona, es una respuesta
    // que no se entiende. Se trata como cuerpo vacío.
    return null;
  }
}

function leerMensaje(cuerpo: unknown): string | null {
  if (typeof cuerpo !== "object" || cuerpo === null) return null;
  const mensaje = (cuerpo as Record<string, unknown>).message;
  if (typeof mensaje !== "string") return null;
  const limpio = mensaje.trim();
  return limpio === "" ? null : limpio;
}

function primerMensaje(valor: unknown): string | null {
  if (typeof valor === "string") {
    const limpio = valor.trim();
    return limpio === "" ? null : limpio;
  }
  if (Array.isArray(valor)) {
    for (const item of valor) {
      const mensaje = primerMensaje(item);
      if (mensaje) return mensaje;
    }
  }
  return null;
}

/**
 * Traduce el `errors` del panel (un mensaje en español por campo) al mapa que
 * el formulario usa. Los campos que el formulario no conoce (la trampa
 * anti-bot, por ejemplo) se devuelven aparte: se muestran como aviso general.
 */
function mapearErrores(cuerpo: unknown): { errores: ErroresWaitlist; general: string | null } {
  const errores: ErroresWaitlist = {};
  let general: string | null = null;

  if (typeof cuerpo !== "object" || cuerpo === null) {
    return { errores, general };
  }

  const crudos = (cuerpo as Record<string, unknown>).errors;
  if (typeof crudos !== "object" || crudos === null) {
    return { errores, general };
  }

  for (const [campo, valor] of Object.entries(crudos as Record<string, unknown>)) {
    const mensaje = primerMensaje(valor);
    if (!mensaje) continue;

    if ((CAMPOS_WAITLIST as readonly string[]).includes(campo)) {
      errores[campo as CampoWaitlist] = mensaje;
    } else if (general === null) {
      general = mensaje;
    }
  }

  return { errores, general };
}

function leerAlta(cuerpo: unknown): AltaWaitlist | null {
  if (typeof cuerpo !== "object" || cuerpo === null) return null;
  const data = (cuerpo as Record<string, unknown>).data;
  if (typeof data !== "object" || data === null) return null;

  const registro = data as Record<string, unknown>;
  const numero = (valor: unknown): number | null =>
    typeof valor === "number" && Number.isFinite(valor) ? valor : null;
  const texto = (valor: unknown): string | null =>
    typeof valor === "string" ? valor : null;

  return {
    id: numero(registro.id),
    status: texto(registro.status),
    slot_type: texto(registro.slot_type),
    referral_code: texto(registro.referral_code),
    created_at: texto(registro.created_at),
  };
}

/* ─────────────────────────  Alta  ───────────────────────── */

async function interpretarRespuesta(respuesta: Response): Promise<ResultadoPostulacion> {
  const codigo = respuesta.status;
  const cuerpo = await leerJson(respuesta);

  if (codigo === 201) {
    return {
      estado: "exito",
      codigo,
      mensaje: MENSAJE_EXITO,
      errores: {},
      datos: leerAlta(cuerpo),
    };
  }

  if (codigo === 409) {
    // El correo ya está en la whitelist: no es un dato inválido, es un correo
    // que ya postuló. El mensaje del panel es el que va al campo del correo.
    const mensaje = leerMensaje(cuerpo) ?? MENSAJE_DUPLICADO;
    return {
      estado: "duplicado",
      codigo,
      mensaje,
      errores: { email: mensaje },
      datos: null,
    };
  }

  if (codigo === 422) {
    const { errores, general } = mapearErrores(cuerpo);
    return {
      estado: "validacion",
      codigo,
      mensaje: general ?? MENSAJE_VALIDACION,
      errores,
      datos: null,
    };
  }

  if (codigo === 429) {
    return {
      estado: "limite",
      codigo,
      mensaje: MENSAJE_LIMITE,
      errores: {},
      datos: null,
    };
  }

  return {
    estado: "fallo",
    codigo,
    mensaje: `El sitio respondió de forma inesperada (${codigo}). Tu solicitud no se registró: inténtalo más tarde.`,
    errores: {},
    datos: null,
  };
}

/**
 * Da de alta un postulante.
 *
 * Devuelve siempre un resultado: nunca lanza por un error de red o por una
 * respuesta inesperada. El único estado en el que la solicitud quedó
 * registrada es `exito` (HTTP 201); todos los demás son, por definición, un
 * envío que **no** ocurrió.
 */
export async function enviarPostulacion(
  payload: PayloadWaitlist,
  overrides: Partial<WaitlistConfig> = {},
): Promise<ResultadoPostulacion> {
  const config = resolverConfig(overrides);
  const base = normalizarBaseApi(config.baseUrl);

  if (!base) {
    return {
      estado: "fallo",
      codigo: null,
      mensaje: MENSAJE_SIN_CONFIGURACION,
      errores: {},
      datos: null,
    };
  }

  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), config.timeoutMs);

  try {
    const respuesta = await config.fetchImpl(`${base}/api/waitlist`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
      signal: controlador.signal,
    });

    return await interpretarRespuesta(respuesta);
  } catch {
    // Sin red, con tiempo agotado o con una respuesta ilegible: no se envió.
    return {
      estado: "fallo",
      codigo: null,
      mensaje: MENSAJE_SIN_CONEXION,
      errores: {},
      datos: null,
    };
  } finally {
    clearTimeout(temporizador);
  }
}

/* ─────────────────────────  Cupos  ───────────────────────── */

/**
 * Cuántos cupos quedan.
 *
 * Sólo agregados: ningún dato personal sale por acá. Devuelve `null` cuando no
 * hay destino configurado o la API no responde, para que la landing no
 * invente cifras: sin respuesta, la sección se queda como estaba.
 */
export async function consultarCupos(
  overrides: Partial<WaitlistConfig> = {},
): Promise<CuposWaitlist | null> {
  const config = resolverConfig(overrides);
  const base = normalizarBaseApi(config.baseUrl);

  if (!base) return null;

  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), config.timeoutMs);

  try {
    const respuesta = await config.fetchImpl(`${base}/api/waitlist/cupos`, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controlador.signal,
    });

    if (!respuesta.ok) return null;

    const cuerpo = await leerJson(respuesta);
    if (typeof cuerpo !== "object" || cuerpo === null) return null;

    const data = (cuerpo as Record<string, unknown>).data;
    if (typeof data !== "object" || data === null) return null;

    const registro = data as Record<string, unknown>;
    const total = registro.total;
    const used = registro.used;
    const available = registro.available;

    if (
      typeof total !== "number" ||
      typeof used !== "number" ||
      typeof available !== "number"
    ) {
      return null;
    }

    return { total, used, available };
  } catch {
    return null;
  } finally {
    clearTimeout(temporizador);
  }
}
