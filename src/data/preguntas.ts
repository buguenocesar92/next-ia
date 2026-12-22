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
      "Next-IA es la marca con la que Hefesto trabaja con PyMEs: sistemas internos a la medida del proceso real de cada empresa, con un backoffice para operar. Las automatizaciones se construyen por proyecto y una persona las aprueba. El trabajo avanza por etapas junto con cada cliente. «Powered by Hefesto» quiere decir que la arquitectura y el equipo de Hefesto están detrás.",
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
      "Son 15 cupos de acceso anticipado, con implementación asistida, tarifa congelada, acceso directo al equipo de arquitectura y una auditoría inicial de procesos. Las inscripciones desde esta página abren pronto. Por ahora escríbenos por Instagram @next_ia.cl: el equipo de Hefesto revisa cada solicitud a mano y, si hay cupo, el primer paso es un diagnóstico de 15 minutos para definir el alcance y empezar desde el Intake.",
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
      "Próximamente: hoy Next-IA no ofrece servidores MCP, una API para clientes ni una CLI. Si tu proceso necesita conversar con otro sistema, la integración se evalúa y se cotiza dentro del proyecto. La regla de diseño ya está definida: cualquier puerta que se abra usará el mismo control de permisos que el panel.",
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
      "Próximamente. Hoy Next-IA no emite boletas ni facturas electrónicas, no procesa cobros y no calcula el F29. La facturación electrónica está en desarrollo y todavía no está disponible. Mientras tanto, se emiten en el SII o en el sistema de facturación que ya usas, y conectar un medio de pago como Flow o Webpay se cotiza como integración a medida. La declaración de impuestos la hace siempre la persona a cargo.",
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
      "Al postular pedimos solo lo necesario para responderte y registramos tu consentimiento con su fecha. El panel donde se revisan las postulaciones no está abierto a internet: se entra por una red privada, con cuenta y permisos por rol. Las notas de seguimiento se guardan cifradas y la postulación no guarda tu dirección IP. En los sistemas que construimos, el aislamiento, el cifrado y la trazabilidad se definen con cada empresa según sus datos y la Ley 21.719.",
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
      "Es una regla de diseño de lo que construimos: la IA puede leer documentos y proponer qué hacer, pero una persona aprueba antes de ejecutar o publicar. La IA no firma, no publica y no responde a tus clientes por su cuenta. Qué se propone, quién aprueba y qué queda registrado se define con cada empresa antes de automatizar.",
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
      "Por captura guiada: se conversa con el equipo y se revisan las planillas y documentos que ya usan (Excel, CSV, PDF). De ahí salen especificaciones y esquemas de datos, que se revisan con el cliente antes de programar una línea.",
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
      "Es la biblioteca de Hefesto para cálculos de RUT, IVA, tipos de documento y cuadratura. Está escrita en Rust; una parte, que incluye RUT e IVA, también se compila a WebAssembly para el navegador. Tiene casos de prueba compartidos entre Rust, WebAssembly y PHP. Próximamente en Next-IA: hoy todavía no lo usa en ejecución y se incorpora a un proyecto cuando el proceso lo necesita.",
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
      "El backoffice es un panel en Filament 5 sobre Laravel, donde el equipo opera con permisos por rol. La mensajería viene próximamente: Next-IA todavía no envía ni recibe mensajes de clientes: la conexión con WhatsApp Business y el correo se construye por proyecto, y los avisos entrantes de WhatsApp tendrán que traer una firma válida para aceptarse.",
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
  "No encontré una respuesta exacta a eso. Estas son las preguntas que mejor puedo responder ahora mismo; si tu caso es otro, por ahora escríbenos por Instagram @next_ia.cl y lo revisamos a mano.";

/** Categorías disponibles, en el orden en que se agrupan los chips rápidos. */
export const CATEGORIAS: string[] = [...new Set(PREGUNTAS.map((p) => p.categoria))];
