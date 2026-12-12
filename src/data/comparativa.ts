/**
 * Comparativa «Antes vs. Después».
 *
 * REGLA DE HONESTIDAD: en la columna del medio no hay ningún número que no
 * hayamos medido. Cada fila dice QUÉ se compara y CÓMO se mide; el resultado
 * se escribe en la auditoría del caso, con la línea base de esa empresa.
 * Publicar porcentajes aquí sería inventar una medición.
 */
export interface FilaComparativa {
  dimension: string;
  antes: string;
  despues: string;
  medicion: string;
  etapa: "Audit" | "Transform";
}

export const COMPARATIVA: FilaComparativa[] = [
  {
    dimension: "Visibilidad web",
    antes:
      "Lo que la empresa muestra hoy: pantallas, documentos y datos que solo existen en la cabeza de alguien.",
    despues:
      "El mismo proceso, con la misma información disponible para quien opera, con su origen y su fecha.",
    medicion:
      "En el Audit: se inventarían los accesos y las pantallas existentes y se contrasta con el proceso documentado en el Intake.",
    etapa: "Audit",
  },
  {
    dimension: "Rendimiento",
    antes:
      "Tiempos de carga y de respuesta que nadie ha medido de forma comparable.",
    despues:
      "Tiempos medidos en el mismo punto de la misma manera, en el antes y en el después.",
    medicion:
      "En el Audit: los mismos escenarios, la misma red y la misma hora del día. Sin esa base comparable no hay porcentaje que valga.",
    etapa: "Audit",
  },
  {
    dimension: "TLS y cabeceras",
    antes:
      "Configuración de transporte y cabeceras de seguridad tal como están hoy, con sus brechas anotadas.",
    despues:
      "TLS vigente y cabeceras de seguridad derivadas de la política acordada, verificadas con una herramienta.",
    medicion:
      "En el Audit: escaneo del antes y del después con la misma herramienta, y el informe con la configuración exacta a corregir.",
    etapa: "Audit",
  },
  {
    dimension: "Entregabilidad de correo",
    antes:
      "SPF, DKIM, DMARC, reputación y rebotes, revisados uno por uno.",
    despues:
      "Lo mismo, corregido y verificado: el correo llega a la bandeja y no a la carpeta de spam.",
    medicion:
      "En el Audit: lectura de los registros DNS, prueba de envío y revisión de rebotes. En el Transform: comparación de entregas.",
    etapa: "Audit",
  },
  {
    dimension: "Controles de seguridad",
    antes:
      "Los controles que existen y los que no, con autorización previa para revisar.",
    despues:
      "Aislamiento por empresa, cifrado en reposo y en tránsito, blind indexing y bitácora de auditoría.",
    medicion:
      "En el Audit: se documenta el control actual. Toda revisión de seguridad requiere autorización previa y por escrito.",
    etapa: "Audit",
  },
  {
    dimension: "Trazabilidad",
    antes:
      "El historial suele ser parcial: qué pasó y quién lo hizo se reconstruye a mano.",
    despues:
      "Cada acción queda con autor, hora, contenido y resultado, y se puede reconstruir.",
    medicion:
      "En el Transform: se cuenta cuántas acciones del proceso quedan registradas contra cuántas quedaban antes.",
    etapa: "Transform",
  },
  {
    dimension: "Fricción operativa",
    antes:
      "Pasos, esperas y traslados entre planillas, correos y personas.",
    despues:
      "Los mismos pasos, con el trabajo pesado hecho por la plataforma y la decisión donde corresponde.",
    medicion:
      "En el Transform: recuento de pasos por tarea, con la línea base del Intake como referencia.",
    etapa: "Transform",
  },
  {
    dimension: "Horas de trabajo",
    antes:
      "Horas que el equipo dedica hoy a la tarea, contadas con el cliente.",
    despues:
      "Horas que el equipo dedica después, contadas con el mismo criterio.",
    medicion:
      "En el Transform: la línea base es del cliente, no del sector. No publicamos un promedio que no se pueda auditar.",
    etapa: "Transform",
  },
  {
    dimension: "Integración con otras herramientas",
    antes:
      "Cada sistema se integra a mano, con archivos exportados y copiados.",
    despues:
      "MCP, APIs REST y CLI bajo el mismo control de permisos y el mismo aislamiento multi-tenant.",
    medicion:
      "En el Transform: se cuentan las integraciones que quedaron resueltas por API contra las que siguen siendo manuales.",
    etapa: "Transform",
  },
];

/**
 * Cifras que sí podemos afirmar: son contables y verificables en el código y
 * en la documentación. No hay porcentajes de ahorro ni promesas de ahorro.
 */
export interface CifraDestacada {
  valor: number;
  sufijo: string;
  etiqueta: string;
  detalle: string;
}

export const CIFRAS_DESTACADAS: CifraDestacada[] = [
  {
    valor: 8,
    sufijo: "",
    etiqueta: "capas de arquitectura",
    detalle: "De la experiencia al núcleo, con un límite de confianza en la base.",
  },
  {
    valor: 5,
    sufijo: "",
    etiqueta: "lenguajes en la frontera",
    detalle: "Rust, Go, PHP, Python y TypeScript, cada uno donde rinde.",
  },
  {
    valor: 4,
    sufijo: "",
    etiqueta: "etapas de operación",
    detalle: "Intake, Audit, Rescue y Transform, siempre en ese orden.",
  },
  {
    valor: 15,
    sufijo: "",
    etiqueta: "cupos fundadores",
    detalle: "Acceso anticipado con la lista de espera de este sitio.",
  },
];
