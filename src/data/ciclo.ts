/**
 * El ciclo de trabajo con una PyME: Intake → Audit → Rescue → Transform.
 *
 * Las cuatro etapas son las que usa el equipo de Hefesto en cada despliegue.
 * `garantia` es lo que la empresa puede exigir en cada una: es la parte
 * honesta del contrato, la que evita vender una promesa.
 */
export interface EtapaCiclo {
  id: string;
  nombre: string;
  etiqueta: string;
  resumen: string;
  pasos: string[];
  garantia: string;
}

export const CICLO: EtapaCiclo[] = [
  {
    id: "intake",
    nombre: "Intake",
    etiqueta: "Levantar el proceso real",
    resumen:
      "Antes de tocar una línea de código hay que saber qué hace la empresa de verdad. El Intake levanta los procesos tal como son hoy, no como suenan en el organigrama.",
    pasos: [
      "Captura guiada de los procesos: quién hace qué, con qué planilla y en qué orden.",
      "Ingesta de Excel, CSV y PDF para reconstruir esquemas y catálogos existentes.",
      "Bitácora por WhatsApp: las respuestas del equipo quedan versionadas junto al proceso.",
      "Salida: especificaciones y esquemas de datos, revisados con el cliente antes de seguir.",
    ],
    garantia:
      "No se empieza a programar hasta que la especificación está escrita y aprobada por quien conoce el proceso.",
  },
  {
    id: "audit",
    nombre: "Audit",
    etiqueta: "Comparar antes y después",
    resumen:
      "El Audit compara el estado actual con el estado que se puede sostener, y lo deja por escrito. Nada se audita sin autorización previa.",
    pasos: [
      "Visibilidad web: qué se ve hoy desde afuera y qué se vería después.",
      "Rendimiento: tiempos de carga y de respuesta por pantalla y por endpoint.",
      "TLS y cabeceras: configuración real de transporte y cabeceras de seguridad.",
      "Entregabilidad de correo: SPF, DKIM, DMARC, reputación y rebotes.",
      "Controles de seguridad: los que existen hoy y los que quedarían después.",
    ],
    garantia:
      "Cada revisión de seguridad o de correo requiere autorización previa y por escrito. Sin autorización, no se toca.",
  },
  {
    id: "rescue",
    nombre: "Rescue",
    etiqueta: "Migrar sin romper",
    resumen:
      "El Rescue saca un sistema antiguo de servicio sin exigir la llave de la caja fuerte ni meterse donde no lo llamaron.",
    pasos: [
      "Migración ordenada, con plan de reversa y ventana acordada.",
      "Sin exigir contraseñas maestras ni acceso invasivo: se usa lo que la empresa ya puede entregar.",
      "Validación de cuadratura: los totales de partida y de llegada tienen que calzar.",
      "Transición gradual: los dos sistemas conviven mientras la operación nueva gana terreno.",
    ],
    garantia:
      "No pedimos la contraseña maestra del proveedor. Si una migración exige ese tipo de acceso, se replantea la migración.",
  },
  {
    id: "transform",
    nombre: "Transform",
    etiqueta: "Operar y medir",
    resumen:
      "El Transform es donde el sistema empieza a trabajar: aquí se ve si la operación mejoró de verdad, y con qué costo.",
    pasos: [
      "Comparativa de operación: qué cambió en el trabajo diario de cada rol.",
      "Fricción: cuántos pasos, esperas y traslados quitó cada cambio.",
      "Trazabilidad: qué acción quedó registrada, quién la aprobó y cuándo.",
      "Ahorro de horas: se cuantifica con la línea base del cliente, no con un promedio de marketing.",
      "Recomendación de módulos: qué conviene construir después, con datos a la vista.",
    ],
    garantia:
      "Las horas ahorradas se miden en el Transform, con la línea base del propio cliente. No publicamos un promedio que no podemos demostrar.",
  },
];
