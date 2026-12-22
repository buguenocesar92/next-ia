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
    resumen: "Web rápida y, próximamente, clientes nativos de escritorio.",
    detalle:
      "Astro entrega la web en HTML y CSS, con JavaScript solo donde hace falta. React queda reservado para las islas que de verdad lo necesitan (chatbot, estado de los cupos, comparativa). Próximamente, Tauri v2 empaquetará la misma aplicación como cliente nativo de escritorio, sin Electron.",
    estado: "arquitectura",
  },
  {
    id: "operacion",
    numero: "02",
    nombre: "Operación",
    stack: ["Laravel", "PHP", "Filament 5"],
    resumen: "El backoffice donde tu equipo trabajará todos los días.",
    detalle:
      "Panel de gestión con Filament 5 sobre Laravel, con permisos por rol. Hoy se usa para postulaciones, solicitudes y cotizaciones; la operación de cada empresa se construye sobre esa base, por proyecto. La revisión de propuestas de la IA viene próximamente.",
    estado: "arquitectura",
  },
  {
    id: "datos",
    numero: "03",
    nombre: "Datos",
    stack: ["Python", "ETL", "scraping"],
    resumen: "ETL, scraping y automatizaciones por lotes.",
    detalle:
      "Próximamente. La capa de trabajo pesado: extracción desde planillas y portales, limpieza, normalización e integración. Correrá por lotes y fuera del camino crítico, para que un proceso largo no se interponga en la operación diaria. Hoy estas automatizaciones se construyen por proyecto.",
    estado: "hoja-de-ruta",
  },
  {
    id: "servicios",
    numero: "04",
    nombre: "Servicios",
    stack: ["Rust", "Axum", "Tokio", "Durable Workflows"],
    resumen: "Servicios que sobrevivirán a reinicios y a la concurrencia.",
    detalle:
      "Próximamente. Laravel Rust (`services-rs`): HTTP con Axum, concurrencia con Tokio, procesos de larga duración con Durable Workflows y tiempo real con Reverb Rust. Si un proceso se corta a mitad, el flujo continuará donde estaba en vez de empezar de cero.",
    estado: "hoja-de-ruta",
  },
  {
    id: "nucleo",
    numero: "05",
    nombre: "Núcleo",
    stack: ["Rust", "WebAssembly"],
    resumen: "Memory-Safe: la lógica que todos compartirán, en un solo lugar.",
    detalle:
      "Próximamente en Next-IA. `hefesto-core-rs` es la biblioteca de Hefesto para cálculos de RUT, IVA, tipos de documento y cuadratura. Está escrita en Rust; una parte también se compila a WebAssembly para el navegador. Tiene casos de prueba compartidos entre Rust, WebAssembly y PHP.",
    estado: "hoja-de-ruta",
  },
  {
    id: "borde",
    numero: "06",
    nombre: "Borde",
    stack: ["Go", "gateway-go", "outbox"],
    resumen: "Control plane, gateway y outbox en la puerta de entrada.",
    detalle:
      "Próximamente. `gateway-go` será el borde: el control plane, el gateway que autentica y aplica límites, y el patrón outbox para que un evento publicado llegue a destino sin perderse entre servicios.",
    estado: "hoja-de-ruta",
  },
  {
    id: "canales",
    numero: "07",
    nombre: "Canales",
    stack: ["WhatsApp Cloud API", "correo"],
    resumen: "Correo corporativo que sí llega y, próximamente, mensajería omnicanal.",
    detalle:
      "Próximamente, mensajería con tus clientes por WhatsApp Business Cloud API y con tu equipo por correo: hoy se construye por proyecto. El diagnóstico del correo corporativo (MX, SPF, DKIM, DMARC), la recomendación de proveedor y la migración ya se hacen como servicio.",
    estado: "por-etapas",
  },
  {
    id: "confianza",
    numero: "08",
    nombre: "Confianza",
    stack: ["PostgreSQL", "Laravel"],
    resumen: "Permisos y red privada hoy; aislamiento, auditoría y conectividad, próximamente.",
    detalle:
      "Hoy: panel en red privada, permisos por rol y registro del consentimiento. Próximamente, cada empresa será una frontera en la base de datos, con cifrado de datos sensibles y bitácora de auditoría, y la plataforma se abrirá con servidores MCP, APIs REST y CLI bajo el mismo control de permisos. En cada proyecto se define según tus datos.",
    estado: "por-etapas",
  },
];
