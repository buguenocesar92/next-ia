/**
 * Las 8 capas de la arquitectura de Next-IA (Biblia V6.7 de Hefesto).
 *
 * `estado` es deliberado: la landing distingue siempre entre lo que la
 * arquitectura ES (diseño cerrado), lo que está en CONSTRUCCIÓN (hoja de ruta,
 * sin fecha prometida) y lo que se ENTREGA por etapas (depende del caso de cada
 * empresa). No hay un cuarto estado que sea "prometido para tal fecha".
 */
export type EstadoCapa = "arquitectura" | "hoja-de-ruta" | "por-etapas";

export interface Capa {
  id: string;
  numero: string;
  nombre: string;
  stack: string[];
  resumen: string;
  detalle: string;
  estado: EstadoCapa;
}

export const ETIQUETAS_ESTADO: Record<EstadoCapa, string> = {
  arquitectura: "Arquitectura",
  "hoja-de-ruta": "Hoja de ruta",
  "por-etapas": "Por etapas",
};

export const CAPAS: Capa[] = [
  {
    id: "experiencia",
    numero: "01",
    nombre: "Experiencia",
    stack: ["Astro 7", "React 19", "Tauri v2"],
    resumen: "Web rápida y clientes nativos de escritorio.",
    detalle:
      "Astro entrega la web en HTML y CSS, con JavaScript solo donde hace falta. React queda reservado para las islas que de verdad lo necesitan (chatbot, estado de los cupos, comparativa). Tauri v2 empaqueta la misma aplicación como cliente nativo, sin Electron: el binario pesa una fracción y no lleva un navegador entero adentro.",
    estado: "arquitectura",
  },
  {
    id: "operacion",
    numero: "02",
    nombre: "Operación",
    stack: ["Laravel", "PHP", "Filament 5"],
    resumen: "El backoffice donde tu equipo trabaja todos los días.",
    detalle:
      "Panel de gestión con Filament 5 sobre Laravel. Es donde vive la operación: altas, permisos, catálogos, configuración, revisión de propuestas de la IA y trazabilidad de cada acción. El equipo no aprende una interfaz nueva: usa el backoffice de siempre.",
    estado: "arquitectura",
  },
  {
    id: "datos",
    numero: "03",
    nombre: "Datos",
    stack: ["Python", "ETL", "scraping"],
    resumen: "ETL, scraping y automatizaciones por lotes.",
    detalle:
      "La capa de trabajo pesado: extracción desde planillas y portales, limpieza, normalización e integración. Corre por lotes y fuera del camino crítico, así que un proceso largo nunca se interpone en la respuesta de una factura o un cobro.",
    estado: "arquitectura",
  },
  {
    id: "servicios",
    numero: "04",
    nombre: "Servicios",
    stack: ["Rust", "Axum", "Tokio", "Durable Workflows"],
    resumen: "Servicios que sobreviven a reinicios y a la concurrencia.",
    detalle:
      "Laravel Rust (`services-rs`): HTTP con Axum, concurrencia con Tokio, procesos de larga duración con Durable Workflows y tiempo real con Reverb Rust. Si el proceso se corta a mitad, el flujo continúa donde estaba en vez de empezar de cero.",
    estado: "hoja-de-ruta",
  },
  {
    id: "nucleo",
    numero: "05",
    nombre: "Núcleo",
    stack: ["Rust", "WebAssembly", "FFI"],
    resumen: "Memory-Safe: la lógica que todos comparten, en un solo lugar.",
    detalle:
      "`hefesto-core-rs` es el núcleo soberano: se compila a nativo, se expone por FFI a PHP y por WebAssembly al navegador. Sin Electron y sin interpretadores. El mismo cálculo de RUT, IVA, tipos de DTE y cuadratura corre en el servidor y en el cliente, con los mismos vectores de prueba en los dos lados.",
    estado: "arquitectura",
  },
  {
    id: "borde",
    numero: "06",
    nombre: "Borde",
    stack: ["Go", "gateway-go", "outbox"],
    resumen: "Control plane, gateway y outbox en la puerta de entrada.",
    detalle:
      "`gateway-go` es el borde: el control plane, el gateway que autentica y aplica límites, y el patrón outbox para que un evento publicado llegue a destino sin perderse entre servicios. Go es el lenguaje adecuado en la puerta: coste predecible, despliegue trivial y un binario que arranca en milisegundos.",
    estado: "arquitectura",
  },
  {
    id: "canales",
    numero: "07",
    nombre: "Canales",
    stack: ["hefesto-hermes", "WhatsApp Cloud API", "correo"],
    resumen: "Mensajería omnicanal y correo corporativo que sí llega.",
    detalle:
      "`hefesto-hermes` habla con tu cliente por WhatsApp Business Cloud API y con tu equipo por correo transaccional, con webhooks firmados en la entrada. Incluye el diagnóstico del correo corporativo (MX, SPF, DKIM, DMARC), la recomendación de proveedor y la migración sin pérdida de correo.",
    estado: "por-etapas",
  },
  {
    id: "confianza",
    numero: "08",
    nombre: "Confianza",
    stack: ["PostgreSQL", "RLS", "Argon2id", "AES-256-GCM"],
    resumen: "Aislamiento, cifrado, trazabilidad y conectividad abierta.",
    detalle:
      "Cada empresa es una frontera: aislamiento con `FORCE ROW LEVEL SECURITY` en PostgreSQL, hash Argon2id, cifrado AES-256-GCM, blind indexing y bitácora de auditoría. Y la misma plataforma se abre hacia afuera con servidores MCP, APIs REST y CLI, siempre bajo el mismo control de permisos y el mismo aislamiento multi-tenant.",
    estado: "por-etapas",
  },
];
