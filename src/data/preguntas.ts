/**
 * Preguntas y respuestas predefinidas del chatbot.
 *
 * Este archivo es la FUENTE LOCALIZABLE del chatbot: para cambiar el copy del
 * asistente hay que tocar acá y nada más. Las respuestas son deliberadamente
 * conservadoras: describen lo que la plataforma es y lo que hace hoy, sin
 * prometer plazos, precios ni resultados que el código no sostenga.
 *
 * `palabrasClave` alimentan el matcher local (`encuentraRespuesta`): frases o
 * palabras que, si aparecen en la pregunta del visitante, apuntan a esa
 * respuesta. Se puntúa por cantidad de coincidencias y, a igual cantidad, gana
 * la coincidencia más específica (la frase más larga).
 */
export interface PreguntaPredefinida {
  id: string;
  categoria: string;
  pregunta: string;
  respuesta: string;
  palabrasClave: string[];
}

export const PREGUNTAS: PreguntaPredefinida[] = [
  {
    id: "que-es",
    categoria: "Plataforma",
    pregunta: "¿Qué es Next-IA y qué significa «Powered by Hefesto»?",
    respuesta:
      "Next-IA es la plataforma comercial que Hefesto ofrece a PyMEs: una base de operación para sistemas internos, con backoffice, automatización con aprobación humana y una plataforma de datos. «Powered by Hefesto» quiere decir exactamente eso: la arquitectura y el equipo de Hefesto están detrás, y la marca propia es Next-IA.",
    palabrasClave: [
      "que es next ia",
      "next-ia",
      "next ia",
      "powered by hefesto",
      "hefesto",
      "que es",
      "que hace",
      "plataforma",
    ],
  },
  {
    id: "cupos",
    categoria: "Acceso",
    pregunta: "¿Cómo funcionan los 15 Cupos Fundadores y la lista de espera?",
    respuesta:
      "Son 15 cupos de acceso anticipado, con implementación asistida, tarifa congelada, acceso directo al equipo de arquitectura y una auditoría inicial de procesos. Cuando la lista de espera esté activa, el equipo de Hefesto revisará cada solicitud a mano y, si hay cupo, el primer paso es un diagnóstico de 15 minutos para definir el alcance y empezar desde el Intake. El formulario de esta página es una demostración local: no envía datos a ningún servidor todavía, así que hay que contactarnos por el canal habitual.",
    palabrasClave: [
      "cupos",
      "fundadores",
      "whitelist",
      "lista de espera",
      "acceso anticipado",
      "como entrar",
      "precio",
      "cuanto cuesta",
      "cuanto vale",
    ],
  },
  {
    id: "migracion",
    categoria: "Migración",
    pregunta: "¿Cómo migran sistemas antiguos sin pedir claves del proveedor?",
    respuesta:
      "La migración es el Rescue, y su regla es simple: no pedimos la contraseña maestra del proveedor ni acceso invasivo. Se migra con lo que la empresa ya puede entregar, con plan de reversa, validación de cuadratura (los totales de partida y de llegada tienen que calzar) y transición gradual: el sistema viejo y el nuevo conviven mientras el nuevo gana terreno.",
    palabrasClave: [
      "migracion",
      "migrar",
      "sistema antiguo",
      "sistema viejo",
      "password",
      "contrasena",
      "clave",
      "claves",
      "acceso al proveedor",
      "rescate",
      "rescue",
    ],
  },
  {
    id: "mcp",
    categoria: "Conectividad",
    pregunta: "¿Qué ofrecen con MCP, APIs y CLI?",
    respuesta:
      "Tres superficies de integración sobre la misma plataforma: servidores MCP para que un asistente consulte los datos y proponga acciones (siempre con aprobación humana), APIs REST versionadas con autenticación explícita y límites por empresa, y una CLI para operar desde la terminal. Las tres comparten el mismo control de permisos y el mismo aislamiento multi-tenant: un permiso es un permiso en las tres puertas.",
    palabrasClave: [
      "mcp",
      "api",
      "apis",
      "rest",
      "cli",
      "integracion",
      "integrar",
      "conectar",
      "interoperabilidad",
    ],
  },
  {
    id: "facturacion",
    categoria: "Operación",
    pregunta: "¿Cómo manejan DTE/SII, cobros y el pre-cálculo del F29?",
    respuesta:
      "La facturación electrónica SII (DTE) se emite con folios y timbres, y el núcleo calcula RUT, IVA, tipos de documento y cuadratura de totales. Los cobros se hacen por Webpay, Flow, Khipu y Mercado Pago, con conciliación contra lo facturado. El pre-cálculo mensual de IVA y del F29 es una ayuda de trabajo revisable, con la trazabilidad de cómo se calculó cada cifra: la declaración la hace la persona a cargo, no el sistema.",
    palabrasClave: [
      "dte",
      "sii",
      "facturacion",
      "facturar",
      "f29",
      "iva",
      "cobro",
      "cobrar",
      "webpay",
      "flow",
      "khipu",
      "mercado pago",
      "tributario",
      "impuestos",
    ],
  },
  {
    id: "seguridad",
    categoria: "Confianza",
    pregunta: "¿Cómo protegen los datos y el aislamiento por empresa?",
    respuesta:
      "El aislamiento por empresa se impone en la base, no en la aplicación: PostgreSQL con FORCE ROW LEVEL SECURITY, de modo que un error de consulta no cruza datos entre clientes. Encima van Argon2id para contraseñas, AES-256-GCM para datos sensibles, blind indexing para buscar sin exponer en claro, bitácora de auditoría de cada acceso y respaldos probados. La Ley 21.719 se aplica de verdad: minimización, base de licitud y pseudonimización antes de mandar algo a un servicio externo.",
    palabrasClave: [
      "seguridad",
      "datos",
      "privacidad",
      "ley 21.719",
      "21.719",
      "aislamiento",
      "multi tenant",
      "multitenant",
      "encriptar",
      "cifrado",
      "argon2",
      "rls",
      "row level security",
      "habeas",
    ],
  },
  {
    id: "aprobacion",
    categoria: "IA",
    pregunta: "¿Cómo funciona la aprobación humana en las automatizaciones?",
    respuesta:
      "La IA extrae datos de documentos y planillas, propone qué hacer y se detiene. Un humano aprueba antes de ejecutar o publicar, y esa aprobación queda registrada con autor, hora y contenido. La IA no firma, no publica y no manda respuestas a tus clientes por su cuenta. Si una acción no tiene a alguien detrás que la pueda responder, no sale.",
    palabrasClave: [
      "aprobacion",
      "aprobacion humana",
      "human in the loop",
      "hitl",
      "revisar",
      "revision humana",
      "ia",
      "inteligencia artificial",
      "automatizar",
      "automatizacion",
      "control",
      "supervision",
    ],
  },
  {
    id: "etapas",
    categoria: "Operación",
    pregunta: "¿Cuánto tarda una puesta en marcha y en qué etapas se entrega?",
    respuesta:
      "El trabajo tiene cuatro etapas, siempre en el mismo orden: Intake (levantar el proceso real), Audit (comparar antes y después, con autorización previa), Rescue (migrar sin romper, con validación de cuadratura) y Transform (operar, medir y recomendar módulos). La duración depende del tamaño del proceso y de qué tan accesible está la información de partida, así que no prometemos una fecha cerrada antes del Intake.",
    palabrasClave: [
      "cuanto tarda",
      "tiempo",
      "plazo",
      "etapas",
      "puesta en marcha",
      "implementacion",
      "onboarding",
      "inicio",
      "intake",
      "audit",
      "transform",
    ],
  },
  {
    id: "intake",
    categoria: "Operación",
    pregunta: "¿Cómo se levanta un proceso? (Intake)",
    respuesta:
      "Por captura guiada: se conversa con el equipo, se ingieren las planillas y documentos que ya usan (Excel, CSV, PDF) y se levanta una bitácora por WhatsApp que queda versionada junto al proceso. De ahí salen especificaciones y esquemas de datos, que se revisan con el cliente antes de programar una línea.",
    palabrasClave: [
      "intake",
      "levantar",
      "levantamiento",
      "captura guiada",
      "proceso",
      "excel",
      "csv",
      "pdf",
      "planilla",
      "bitacora",
      "whatsapp",
      "especificacion",
    ],
  },
  {
    id: "audit",
    categoria: "Operación",
    pregunta: "¿Qué revisa el Audit y qué necesita autorización?",
    respuesta:
      "El Audit compara el estado actual con el estado sostenible y lo deja por escrito: visibilidad web, rendimiento, TLS y cabeceras, entregabilidad de correo (SPF, DKIM, DMARC) y controles de seguridad. Todo lo que sea revisión de seguridad o de correo requiere autorización previa y por escrito: sin autorización no se toca nada.",
    palabrasClave: [
      "audit",
      "auditoria",
      "revision",
      "comparativa",
      "antes y despues",
      "autorizacion",
      "tls",
      "cabeceras",
      "entregabilidad",
      "spf",
      "dkim",
      "dmarc",
    ],
  },
  {
    id: "correo",
    categoria: "Operación",
    pregunta: "¿Cómo manejan el correo corporativo (MX, SPF, DKIM, DMARC)?",
    respuesta:
      "Primero se diagnostica: se revisan MX, SPF, DKIM y DMARC uno por uno, y se entrega el valor exacto a corregir con el motivo. Después se recomienda proveedor según cuentas y volumen real, y si toca migrar, la migración se hace en la ventana que la empresa defina, con verificación de integridad para no perder historial. La entregabilidad entra al Audit como criterio de comparación.",
    palabrasClave: [
      "correo",
      "correo corporativo",
      "email",
      "mx",
      "spf",
      "dkim",
      "dmarc",
      "proveedor de correo",
      "migrar correo",
      "spam",
      "entregabilidad",
    ],
  },
  {
    id: "nucleo",
    categoria: "Plataforma",
    pregunta: "¿Qué aporta el núcleo en Rust y WebAssembly?",
    respuesta:
      "hefesto-core-rs es el núcleo soberano: se compila a nativo, se expone por FFI a PHP y por WebAssembly al navegador, sin Electron y sin interpretadores. El mismo cálculo de RUT, IVA, tipos de DTE y cuadratura corre en el servidor y en el cliente con los mismos vectores de prueba en los dos lados. Garantías de memoria donde antes había un lenguaje dinámico: es la diferencia entre un cálculo que no puede corromper memoria y uno que sí puede.",
    palabrasClave: [
      "nucleo",
      "rust",
      "webassembly",
      "wasm",
      "memory safe",
      "ffi",
      "electron",
      "compilacion nativa",
      "poliglota",
      "lenguajes",
    ],
  },
  {
    id: "canales",
    categoria: "Conectividad",
    pregunta: "¿Cómo funciona la mensajería omnicanal y el backoffice?",
    respuesta:
      "hefesto-hermes conversa con tus clientes por WhatsApp Business Cloud API y con tu equipo por correo transaccional, con webhooks firmados en la entrada: un payload sin firma válida se rechaza. El backoffice es Filament 5 sobre Laravel, que es donde el equipo opera: altas, permisos, catálogos, revisión de propuestas de la IA y trazabilidad.",
    palabrasClave: [
      "omnicanal",
      "mensajeria",
      "whatsapp business",
      "webhook",
      "correo transaccional",
      "backoffice",
      "filament",
      "laravel",
      "panel",
    ],
  },
  {
    id: "pequena",
    categoria: "Acceso",
    pregunta: "¿Sirve para una PyME pequeña?",
    respuesta:
      "Sí, y el punto de entrada es el Intake: se levanta el proceso real, con lo que la empresa ya usa. No se vende una suite completa de entrada: se empieza por el proceso que más cuesta y se crece desde ahí. Los 15 Cupos Fundadores son el acceso anticipado para empresas que quieran acompañar el desarrollo de la plataforma de cerca.",
    palabrasClave: [
      "pyme",
      "empresa pequena",
      "pequena",
      "chico",
      "mediana",
      "tengo una empresa",
      "para que sirve",
      "me sirve",
    ],
  },
];

/* ──────────────────────────  Matcher local  ────────────────────────── */

/** Quita acentos y baja a minúsculas: "¿Cuánto TARDO?" y "cuanto tardo" son lo mismo. */
export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[¿?¡!.,;:()"«»]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Busca la respuesta predefinida que mejor calza con la pregunta del visitante.
 * `null` significa "no hay coincidencia suficiente": en ese caso el chatbot
 * ofrece las preguntas sugeridas en vez de inventar una respuesta.
 */
export function encuentraRespuesta(
  mensaje: string,
  preguntas: PreguntaPredefinida[] = PREGUNTAS,
): PreguntaPredefinida | null {
  const texto = normalizar(mensaje);
  if (!texto) return null;

  let mejor: PreguntaPredefinida | null = null;
  let mejorPuntaje = 0;
  let mejorEspecificidad = 0;

  for (const pregunta of preguntas) {
    let puntaje = 0;
    let especificidad = 0;

    for (const clave of pregunta.palabrasClave) {
      const claveNormalizada = normalizar(clave);
      if (!claveNormalizada) continue;
      if (texto.includes(claveNormalizada)) {
        puntaje += 1;
        especificidad = Math.max(especificidad, claveNormalizada.length);
      }
    }

    if (puntaje > mejorPuntaje || (puntaje === mejorPuntaje && especificidad > mejorEspecificidad)) {
      mejor = pregunta;
      mejorPuntaje = puntaje;
      mejorEspecificidad = especificidad;
    }
  }

  return mejorPuntaje > 0 ? mejor : null;
}

/** Respuesta para cuando no hay coincidencia: honesta, y con opciones. */
export const RESPUESTA_SIN_COINCIDENCIA =
  "No encontré una respuesta exacta a eso. Estas son las preguntas que mejor puedo responder ahora mismo; si tu caso es otro, contáctanos por el canal habitual y lo revisamos a mano.";

/** Categorías disponibles, en el orden en que se agrupan los chips rápidos. */
export const CATEGORIAS: string[] = [...new Set(PREGUNTAS.map((p) => p.categoria))];
