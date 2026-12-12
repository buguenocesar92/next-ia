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
    "La IA lee, extrae y propone. No ejecuta ni publica por su cuenta: eso lo firma una persona.",
  puntos: [
    {
      titulo: "Extracción desde documentos y planillas",
      detalle:
        "Lee PDFs, planillas y archivos, extrae los campos que importan y los deja estructurados, con la referencia al origen de cada dato.",
    },
    {
      titulo: "Propuestas de acción",
      detalle:
        "Con los datos a la vista, propone qué hacer: responder, corregir, emitir, reenviar, actualizar. La propuesta queda registrada con su fundamento.",
    },
    {
      titulo: "Aprobación humana antes de ejecutar o publicar",
      detalle:
        "Human-in-the-Loop: nada llega al cliente ni al sistema contable sin que alguien lo apruebe. La aprobación queda en la bitácora con autor, hora y contenido.",
    },
    {
      titulo: "Trazabilidad de lo automatizado",
      detalle:
        "Se puede reconstruir qué propuso la IA, qué se aprobó y qué se ejecutó. Sin caja negra: la decisión siempre tiene un autor.",
    },
  ],
  limite:
    "La IA no aprueba, no firma y no publica por su cuenta. Si una acción no tiene a alguien detrás que la pueda responder, no sale.",
  acento: "ia",
};

export const FACTURACION: BloqueCapacidad = {
  id: "facturacion",
  eyebrow: "Facturación y cobros",
  titulo: "DTE, cobros y el F29 que se entiende.",
  resumen:
    "Facturación electrónica chilena, cobro por pasarelas y pre-cálculo tributario mensual, todo en el mismo lugar y con la misma trazabilidad.",
  puntos: [
    {
      titulo: "Facturación electrónica SII (DTE)",
      detalle:
        "Emisión de documentos electrónicos con folios y timbres, control de estados y respaldo de lo emitido. El núcleo calcula RUT, IVA, tipos de DTE y cuadratura de totales.",
    },
    {
      titulo: "Cobros con pasarelas chilenas",
      detalle:
        "Webpay, Flow, Khipu y Mercado Pago: generar el cobro, recibir la notificación, conciliar y dar por pagado. Las notificaciones entrantes se validan por firma.",
    },
    {
      titulo: "Conciliación",
      detalle:
        "Cruzar lo cobrado con lo facturado y con lo que dice el banco, para que la diferencia se vea antes de que llegue el mes.",
    },
    {
      titulo: "Pre-cálculo tributario mensual",
      detalle:
        "Proyección de IVA y pre-cálculo del F29 para revisar antes de declarar. Es una ayuda de trabajo: la declaración la hace la persona a cargo.",
    },
  ],
  limite:
    "El pre-cálculo del F29 no declara nada por vos. Es una hoja de trabajo revisable, con la trazabilidad de cómo se calculó cada cifra.",
  acento: "energia",
};

export const OMNICANAL: BloqueCapacidad = {
  id: "omnicanal",
  eyebrow: "Mensajería omnicanal",
  titulo: "Un solo hilo de conversación, por donde venga.",
  resumen:
    "`hefesto-hermes` conversa con tus clientes por WhatsApp y con tu equipo por correo, sin perder el hilo ni el origen del mensaje.",
  puntos: [
    {
      titulo: "WhatsApp Business Cloud API",
      detalle:
        "Plantillas, ventanas de atención y estados de conversación. Las respuestas del cliente vuelven al mismo proceso que las del backoffice.",
    },
    {
      titulo: "Correo transaccional",
      detalle:
        "Avisos, comprobantes y recordatorios con la misma marca y el mismo control de permisos que el resto del sistema.",
    },
    {
      titulo: "Webhooks firmados",
      detalle:
        "Todo lo que entra por webhook se valida por firma antes de interpretarse. Un payload sin firma válida se rechaza y queda registrado.",
    },
    {
      titulo: "Bitácora por WhatsApp en el Intake",
      detalle:
        "El levantamiento de procesos se conversa: la evidencia queda junto al proceso, con fecha y autor, en vez de en un chat perdido.",
    },
  ],
  limite:
    "El webhook de n8n lo define el servidor, no la landing. La URL se configura en el despliegue y nunca la elige el visitante.",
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
  titulo: "MCP, REST y CLI: tres puertas, un mismo permiso.",
  resumen:
    "La plataforma se abre hacia afuera sin abrirse en canal: las tres superficies de integración comparten el mismo control de permisos y el mismo aislamiento por empresa.",
  puntos: [
    {
      titulo: "Servidores MCP",
      detalle:
        "El modelo y los datos de la empresa como herramientas que un asistente puede consultar y sobre las que puede proponer acciones, siempre con aprobación humana.",
    },
    {
      titulo: "APIs REST",
      detalle:
        "Recursos versionados, autenticación explícita y límites por empresa. La API es el contrato, no un efecto del panel.",
    },
    {
      titulo: "CLI",
      detalle:
        "La misma operación desde la terminal, para quien trabaja con las manos en la consola. Comparte la lógica de permisos con la API.",
    },
    {
      titulo: "Un solo control de permisos",
      detalle:
        "Un permiso es un permiso en las tres puertas. No hay un camino alterno que esquive el aislamiento multi-tenant.",
    },
  ],
  limite:
    "Abrir una superficie de integración abre superficie de ataque: por eso las tres comparten el mismo control, no tres controles distintos.",
  acento: "ia",
};

export const SEGURIDAD: BloqueCapacidad = {
  id: "seguridad",
  eyebrow: "Seguridad y privacidad",
  titulo: "Ley 21.719 aplicada, no citada.",
  resumen:
    "Aislamiento real por empresa, cifrado en reposo y en tránsito, y trazabilidad de cada acceso a datos personales.",
  puntos: [
    {
      titulo: "Aislamiento por empresa en PostgreSQL",
      detalle:
        "`FORCE ROW LEVEL SECURITY`: la base impone la separación, no la aplicación. Un error de consulta no cruza clientes.",
    },
    {
      titulo: "Hashing Argon2id y cifrado AES-256-GCM",
      detalle:
        "Contraseñas con Argon2id y datos sensibles con AES-256-GCM, con rotación de claves prevista desde el diseño.",
    },
    {
      titulo: "Blind indexing",
      detalle:
        "Búsqueda sobre datos cifrados mediante índice ciego versionado: se puede encontrar un registro sin exponerlo en claro.",
    },
    {
      titulo: "Trazabilidad y auditoría",
      detalle:
        "Quién pidió qué, cuándo y con qué resultado. La bitácora es la base para responder por una solicitud de acceso.",
    },
    {
      titulo: "Respaldos y agilidad criptográfica",
      detalle:
        "Respaldos probados y recuperación ensayada, más una transición preparada hacia criptografía post-cuántica cuando el estándar lo exija.",
    },
    {
      titulo: "Minimización y base de licitud",
      detalle:
        "Se recoge lo necesario y se explica para qué. Antes de mandar datos a un servicio externo se pseudonimizan, no se copian tal cual.",
    },
  ],
  limite:
    "Cumplir la ley no es un sello: es un proceso. El panel y la trazabilidad permiten demostrarlo, pero la responsabilidad de la base de licitud es de la empresa.",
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
