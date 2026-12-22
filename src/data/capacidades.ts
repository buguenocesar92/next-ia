/**
 * Bloques de capacidad operativa. Cada uno dice qué hace, cómo lo hace y
 * dónde está el límite. Los límites son la parte comercialmente importante:
 * sin ellos, una landing de plataforma dice cualquier cosa.
 */
export interface PuntoCapacidad {
  titulo: string;
  detalle: string;
}

export interface BloqueCapacidad {
  id: string;
  eyebrow: string;
  titulo: string;
  resumen: string;
  puntos: PuntoCapacidad[];
  limite: string;
  acento: "energia" | "ia";
}

export const IA_OPERATIVA: BloqueCapacidad = {
  id: "ia-operativa",
  eyebrow: "IA operativa",
  titulo: "IA que propone. Personas que deciden.",
  resumen:
    "Es la regla de diseño de lo que construimos: la IA propone y una persona firma. Hoy cada automatización se construye por proyecto; próximamente, como parte de la plataforma.",
  puntos: [
    {
      titulo: "Extracción desde documentos y planillas",
      detalle:
        "Leerá PDFs, planillas y archivos, extraerá los campos que importan y los dejará estructurados, con la referencia al origen de cada dato.",
    },
    {
      titulo: "Propuestas de acción",
      detalle:
        "Con los datos a la vista, propondrá qué hacer: responder, corregir, reenviar, actualizar. La propuesta quedará registrada con su fundamento.",
    },
    {
      titulo: "Aprobación humana antes de ejecutar o publicar",
      detalle:
        "Human-in-the-Loop: nada llega al cliente ni al sistema contable sin que alguien lo apruebe. Qué queda registrado de cada aprobación se define con la empresa antes de automatizar.",
    },
    {
      titulo: "Trazabilidad de lo automatizado",
      detalle:
        "Se podrá reconstruir qué propuso la IA, qué se aprobó y qué se ejecutó. Sin caja negra: la decisión siempre tendrá un autor.",
    },
  ],
  limite:
    "La IA no aprueba, no firma y no publica por su cuenta. Si una acción no tiene a alguien detrás que la pueda responder, no sale.",
  acento: "ia",
};

export const FACTURACION: BloqueCapacidad = {
  id: "facturacion",
  eyebrow: "Facturación y cobros",
  titulo: "Próximamente: DTE, cobros y el F29 que se entiende.",
  resumen:
    "Hoy Next-IA no emite documentos, no procesa cobros y no calcula el F29. Mientras tanto, las boletas y facturas se emiten en el SII o en el sistema de facturación que ya usas.",
  puntos: [
    {
      titulo: "Facturación electrónica SII (DTE)",
      detalle:
        "Next-IA emitirá boletas y facturas electrónicas. La función está en desarrollo y todavía no está disponible.",
    },
    {
      titulo: "Cobros con pasarelas chilenas",
      detalle:
        "Generar el cobro, recibir la notificación y dar por pagado. Hoy, conectar un medio de pago como Flow o Webpay se cotiza como integración a medida.",
    },
    {
      titulo: "Conciliación",
      detalle:
        "Cruzará lo cobrado con lo facturado y con lo que dice el banco, para que la diferencia se vea antes de que llegue el mes.",
    },
    {
      titulo: "Pre-cálculo tributario mensual",
      detalle:
        "Proyección de IVA y pre-cálculo del F29 para revisar antes de declarar. Será una ayuda de trabajo: la declaración la hace la persona a cargo.",
    },
  ],
  limite:
    "El pre-cálculo del F29 no declarará nada por ti. Será una hoja de trabajo revisable, con la trazabilidad de cómo se calculó cada cifra.",
  acento: "energia",
};

export const OMNICANAL: BloqueCapacidad = {
  id: "omnicanal",
  eyebrow: "Mensajería omnicanal",
  titulo: "Próximamente: un solo hilo de conversación, por donde venga.",
  resumen:
    "Hoy Next-IA no envía ni recibe mensajes de clientes. La conexión con WhatsApp Business y el correo se construye por proyecto.",
  puntos: [
    {
      titulo: "WhatsApp Business Cloud API",
      detalle:
        "Plantillas, ventanas de atención y estados de conversación. Las respuestas del cliente volverán al mismo proceso que las del backoffice.",
    },
    {
      titulo: "Correo transaccional",
      detalle:
        "Avisos, comprobantes y recordatorios, que saldrán con tu marca y con el mismo control de permisos que el resto del sistema.",
    },
    {
      titulo: "Webhooks firmados",
      detalle:
        "Todo lo que entre por webhook se validará por firma antes de interpretarse. Un mensaje sin firma válida se rechazará.",
    },
    {
      titulo: "Bitácora por WhatsApp en el Intake",
      detalle:
        "El levantamiento de procesos se podrá conversar por WhatsApp: la evidencia quedará junto al proceso, en vez de en un chat perdido.",
    },
  ],
  limite:
    "Ninguna conexión se activa sola: cada canal se acuerda contigo y se cotiza dentro del proyecto.",
  acento: "ia",
};

export const CORREO_CORPORATIVO: BloqueCapacidad = {
  id: "correo",
  eyebrow: "Correo corporativo",
  titulo: "Correo que llega, y que se puede hacer llegar a otro proveedor.",
  resumen:
    "Diagnóstico del estado real del correo de la empresa y migración sin perder historial ni romper la entrega.",
  puntos: [
    {
      titulo: "Diagnóstico de DNS",
      detalle:
        "MX, SPF, DKIM y DMARC revisados uno por uno, con el valor exacto que hay que corregir y el motivo de cada corrección.",
    },
    {
      titulo: "Recomendación de proveedor",
      detalle:
        "Cuántas cuentas y qué volumen justifican cada opción, con los límites de envío reales de cada proveedor a la vista.",
    },
    {
      titulo: "Migración sin pérdida",
      detalle:
        "Traslado de buzones y carpetas con verificación de integridad, para no perder histórico ni correos en tránsito durante el cambio.",
    },
    {
      titulo: "Entregabilidad después",
      detalle:
        "La entregabilidad entra al Audit como criterio de comparación: SPF, DKIM, DMARC y reputación, antes y después.",
    },
  ],
  limite:
    "La migración de correo se hace en la ventana que la empresa defina. No hay migración de madrugada sin acuerdo previo.",
  acento: "energia",
};

export const CONECTIVIDAD: BloqueCapacidad = {
  id: "conectividad",
  eyebrow: "Conectividad abierta",
  titulo: "Próximamente: MCP, REST y CLI. Tres puertas, un mismo permiso.",
  resumen:
    "Hoy Next-IA no ofrece servidores MCP, una API para clientes ni una CLI. Si tu proceso necesita conversar con otro sistema, la integración se evalúa y se cotiza dentro del proyecto.",
  puntos: [
    {
      titulo: "Servidores MCP",
      detalle:
        "Los datos de la empresa como herramientas que un asistente podrá consultar y sobre las que podrá proponer acciones, siempre con aprobación humana.",
    },
    {
      titulo: "APIs REST",
      detalle:
        "Recursos versionados, autenticación explícita y límites por empresa. La API será el contrato, no un efecto del panel.",
    },
    {
      titulo: "CLI",
      detalle:
        "La misma operación desde la terminal, para quien trabaja con las manos en la consola. Compartirá la lógica de permisos con la API.",
    },
    {
      titulo: "Un solo control de permisos",
      detalle:
        "La regla ya está definida: cualquier puerta que se abra usará el mismo control de permisos que el panel.",
    },
  ],
  limite:
    "Abrir una superficie de integración abre superficie de ataque: por eso las tres compartirán el mismo control, no tres controles distintos.",
  acento: "ia",
};

export const SEGURIDAD: BloqueCapacidad = {
  id: "seguridad",
  eyebrow: "Seguridad y privacidad",
  titulo: "Ley 21.719 aplicada, no citada.",
  resumen:
    "Hoy: pedimos solo lo necesario, registramos tu consentimiento y el panel está en una red privada, con permisos por rol. Próximamente, lo que sigue; en cada proyecto se define según tus datos.",
  puntos: [
    {
      titulo: "Aislamiento por empresa en PostgreSQL",
      detalle:
        "Próximamente: la base impondrá la separación, no la aplicación, para que un error de consulta no cruce clientes.",
    },
    {
      titulo: "Cifrado de datos sensibles",
      detalle:
        "Hoy las notas de seguimiento de cada postulación se guardan cifradas. Próximamente, el resto de los datos sensibles, con rotación de claves.",
    },
    {
      titulo: "Búsqueda sobre datos cifrados",
      detalle:
        "Próximamente: se podrá encontrar un registro sin exponerlo en claro.",
    },
    {
      titulo: "Trazabilidad y auditoría",
      detalle:
        "Próximamente: quién pidió qué, cuándo y con qué resultado, para poder responder por una solicitud de acceso.",
    },
    {
      titulo: "Respaldos y criptografía",
      detalle:
        "Próximamente: respaldos con recuperación comprobada y una transición hacia criptografía post-cuántica cuando el estándar lo exija.",
    },
    {
      titulo: "Minimización y base de licitud",
      detalle:
        "Hoy se recoge lo necesario y se explica para qué. En cada proyecto, los datos que vayan a un servicio externo se pseudonimizarán antes de salir.",
    },
  ],
  limite:
    "Cumplir la ley no es un sello: es un proceso. La trazabilidad ayudará a demostrarlo, pero la responsabilidad de la base de licitud es de la empresa.",
  acento: "energia",
};

export const BLOQUES_CAPACIDAD: BloqueCapacidad[] = [
  IA_OPERATIVA,
  FACTURACION,
  OMNICANAL,
  CORREO_CORPORATIVO,
  CONECTIVIDAD,
  SEGURIDAD,
];
