#!/usr/bin/env node
/**
 * Arnés de verificación visual de la landing de Next-IA (Astro).
 *
 * Reproducible: levanta su propio servidor de desarrollo en un puerto libre,
 * mide con un navegador real y se apaga al terminar sin dejar procesos ni
 * archivos temporales (salvo las capturas, que son entregables).
 *
 * Comprobaciones (cada una imprime PASS / FAIL / NO VERIFICABLE con el
 * número medido):
 *
 *   1. Arranque      · el servidor responde 200 en su propio puerto.
 *   2. Rendimiento   · LCP, CLS y latencia de interacción observada
 *                      (Event Timing). Se afirma la mediana de 3 repeticiones.
 *   3. Contraste     · los tokens de `scripts/contrast.mjs` y, además, el
 *                      contraste real medido en el navegador: el glifo
 *                      renderizado contra el fondo compuesto que hay detrás.
 *   4. Red           · en el build sin configurar, ninguna petición fuera
 *                      del propio origen; en el build configurado, sólo las
 *                      dos integraciones permitidas (chatbot n8n y API del
 *                      panel) y sólo por HTTPS.
 *   5. WCAG 2.2 AA   · foco atrapado en el diálogo y devuelto al
 *                      disparador, `inert` en el contenido, foco visible y no
 *                      tapado por la cabecera sticky, área táctil mínima y
 *                      formulario con etiqueta y error descrito en texto.
 *   6. Movimiento    · con `prefers-reduced-motion: reduce` nada queda
 *                      oculto ni se animan las animaciones.
 *   7. Sin JS        · el contenido, la navegación y las cifras siguen ahí.
 *   8. Secretos      · en el bundle construido no hay variables que no sean
 *                      `PUBLIC_*` con valor.
 *   9. Capturas      · escritorio (1440×900) y móvil (390×844).
 *
 * La landing no tiene tema claro (`BaseLayout.astro` fuerza `class="dark"`):
 * todo lo que se mide y se captura es del tema oscuro, el único que hay.
 *
 * Uso:   node scripts/verificar-visual.mjs
 * Sale:  1 si alguna comprobación falla; 0 si no falla ninguna.
 */

import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { anotarExterna, clasificarUrl, destinosInesperados } from "./politica-red.mjs";
import { desvioFondo, decidirMedicion, razonEfectiva } from "./tolerancia-fondo.mjs";
import { puntosMuestreo } from "./puntos-muestreo.mjs";
import { ENV_API, ENV_CHATBOT, ENV_MODO_CHATBOT, entornoDeCorrida } from "./politica-entorno.mjs";
import {
  escanearSecretos,
  redactar,
  redactarUrl,
  resumenSecretos,
} from "./politica-secretos.mjs";

/* ─────────────────────────── Constantes ─────────────────────────── */

const DIR_SCRIPT = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(DIR_SCRIPT, "..");
const DIR_CAPTURAS = path.join(RAIZ, "docs", "capturas");

/** Umbrales de rendimiento (los del plan, en milisegundos salvo CLS). */
const UMBRAL_LCP = 2500;
const UMBRAL_LATENCIA = 200;
const UMBRAL_CLS = 0.1;
const REPETICIONES = 3;

/** Puertos que este arnés puede usar: 4399 + PID. */
const PUERTO_BASE = 4399;

/**
 * Destinos de ejemplo para el caso "configurado". Se usan dominios
 * `.invalid` (reservados por el RFC 2606): nunca resuelven, así que la
 * petición falla en DNS y no sale ningún dato a ningún lado. Lo que se
 * comprueba es el DESTINO que el navegador intenta, no el resultado.
 */
const URL_WEBHOOK_EJEMPLO = "https://n8n-ejemplo.invalid/webhook/next-ia";
const URL_API_EJEMPLO = "https://panel-ejemplo.invalid";

/** Puntos de muestreo del píxel, en coordenadas relativas a la caja. */
const PUNTOS = [
  { x: 0.5, y: 0.5 },
  { x: 0.12, y: 0.25 },
  { x: 0.88, y: 0.25 },
  { x: 0.12, y: 0.75 },
  { x: 0.88, y: 0.75 },
];

/* ─────────────────────────── Utilidades ──────────────────────────── */

const dormir = (ms) => new Promise((resolver) => setTimeout(resolver, ms));

/** Número con coma decimal (es-CL) y decimales fijos. */
function num(valor, decimales = 0) {
  if (typeof valor !== "number" || !Number.isFinite(valor)) return "n/d";
  return valor.toLocaleString("es-CL", {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  });
}

/** Convierte "rgb(a, b, c)" o "rgba(...)" a un objeto de color. */
function rgb(cadena) {
  if (typeof cadena !== "string") return null;
  const encontrado = cadena.match(/rgba?\(([^)]+)\)/);
  if (!encontrado) return null;
  const partes = encontrado[1].split(",").map((parte) => Number.parseFloat(parte.trim()));
  if (partes.length < 3) return null;
  const [r, g, b] = partes;
  if (![r, g, b].every((valor) => Number.isFinite(valor))) return null;
  const alfa = partes.length > 3 && Number.isFinite(partes[3]) ? partes[3] : 1;
  return { r, g, b, a: alfa };
}

/** Color a hexadecimal, para poder usar la función de `contrast.mjs`. */
function hex(color) {
  const canal = (v) =>
    Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${canal(color.r)}${canal(color.g)}${canal(color.b)}`;
}

/** Luminancia relativa (WCAG 2.x). */
function luminancia(color) {
  const canal = (v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return (
    0.2126 * canal(color.r) + 0.7152 * canal(color.g) + 0.0722 * canal(color.b)
  );
}

/** Razón de contraste (la misma fórmula que usa `scripts/contrast.mjs`). */
function contrasteLocal(a, b) {
  const la = luminancia(a);
  const lb = luminancia(b);
  const claro = Math.max(la, lb);
  const oscuro = Math.min(la, lb);
  return (claro + 0.05) / (oscuro + 0.05);
}

/**
 * La función real del repo: `scripts/contrast.mjs`.
 *
 * El módulo imprime su propia tabla al cargarse (no está protegido con un
 * `import.meta.url` check), así que se importa en silencio: lo que se quiere
 * de él es su función de contraste, no su reporte.
 */
let contrasteDelRepo = null;
{
  const escribirOriginal = process.stdout.write.bind(process.stdout);
  process.stdout.write = () => true;
  try {
    const modulo = await import(
      pathToFileURL(path.join(DIR_SCRIPT, "contrast.mjs")).href
    );
    if (typeof modulo.contraste === "function") contrasteDelRepo = modulo.contraste;
  } catch {
    contrasteDelRepo = null;
  } finally {
    process.stdout.write = escribirOriginal;
  }
}

/**
 * Razón de contraste entre dos colores rgb. Si `scripts/contrast.mjs` se puede
 * importar se usa SU implementación (la del repo); si no, la fórmula local
 * de WCAG, que es la misma.
 */
function razon(a, b) {
  if (contrasteDelRepo) {
    try {
      return contrasteDelRepo(hex(a), hex(b));
    } catch {
      /* cae a la fórmula local */
    }
  }
  return contrasteLocal(a, b);
}

function formatoRazon(valor) {
  return typeof valor === "number" && Number.isFinite(valor)
    ? `${num(valor, 2)}:1`
    : "n/d";
}

/* ─────────────────────── Registro de resultados ──────────────────── */

const resultados = [];

/**
 * Registra una comprobación: "PASS", "FAIL" o "NO VERIFICABLE".
 *
 * El detalle pasa por `redactar`: nada de lo que se registra puede llevar un
 * secreto (un token en una URL, un valor en un mensaje de consola).
 */
function registrar(id, nombre, estado, detalle) {
  const limpio = redactar(detalle);
  resultados.push({ id, nombre, estado, detalle: limpio });
  console.log(`${estado.padEnd(14)} [${id}] ${nombre} — ${limpio}`);
}

function contar(estado) {
  return resultados.filter((r) => r.estado === estado).length;
}

/* ───────────────────────── Playwright ────────────────────────────── */

/**
 * Busca un Playwright usable sin instalar nada.
 *
 * Se prueban, en orden: el módulo del proyecto, el global de npm y la caché
 * de `npx` (de donde sale `npx playwright --version`). De cada candidato se
 * exige que el navegador esté realmente en disco, y se prefiere la revisión
 * que el propio módulo pide.
 */
async function resolverPlaywright() {
  const motivos = [];
  const candidatos = [];

  for (const nombre of ["playwright", "playwright-core"]) {
    try {
      const modulo = await import(nombre);
      candidatos.push({ cronologia: modulo.chromium, nombre, directorio: null });
    } catch (error) {
      motivos.push(`${nombre}: ${error.code ?? error.message}`);
    }
  }

  const directorios = new Set();
  if (process.env.PLAYWRIGHT_MODULE) directorios.add(process.env.PLAYWRIGHT_MODULE);
  const cacheNpx = path.join(os.homedir(), ".npm", "_npx");
  try {
    for (const entrada of await fs.readdir(cacheNpx, { withFileTypes: true })) {
      if (!entrada.isDirectory()) continue;
      const modulo = path.join(cacheNpx, entrada.name, "node_modules");
      try {
        await fs.access(modulo);
        directorios.add(modulo);
      } catch {
        /* sin módulos aquí */
      }
    }
  } catch {
    /* no hay caché de npx */
  }

  for (const directorio of directorios) {
    for (const nombre of ["playwright", "playwright-core"]) {
      try {
        const requerir = createRequire(path.join(directorio, "arnes.mjs"));
        candidatos.push({
          cronologia: requerir(nombre).chromium,
          nombre,
          directorio,
        });
      } catch (error) {
        motivos.push(`${path.basename(directorio)}/${nombre}: ${error.code ?? error.message}`);
      }
    }
  }

  // Primera pasada: sólo un módulo cuyo Chromium coincide con el suyo.
  for (const candidato of candidatos) {
    const navegador = await prepararNavegador(
      candidato.cronologia,
      candidato.nombre,
      candidato.directorio,
      true,
    );
    if (navegador) return navegador;
  }

  // Segunda pasada: el Chromium que haya, aunque no sea la revisión exacta.
  for (const candidato of candidatos) {
    const navegador = await prepararNavegador(
      candidato.cronologia,
      candidato.nombre,
      candidato.directorio,
      false,
    );
    if (navegador) return navegador;
  }

  return { error: motivos.slice(0, 6).join(" | ") };
}

/**
 * Devuelve un lanzador de Chromium si el navegador está en disco.
 *
 * Con `exacto` se exige que el navegador sea el que el propio módulo pide
 * (`executablePath()` o la revisión de su `browsers.json`); si no, se
 * acepta cualquier Chromium instalado.
 */
async function prepararNavegador(cronologia, nombre, directorio, exacto) {
  if (!cronologia || typeof cronologia.launch !== "function") return null;

  const origen = `${nombre}${directorio ? ` (${directorio})` : " (resolución del proyecto)"}`;

  if (typeof cronologia.executablePath === "function") {
    try {
      const ejecutable = cronologia.executablePath();
      await fs.access(ejecutable);
      return { cronologia, ejecutable, origen };
    } catch {
      /* sigue buscando */
    }
  }

  const cache = path.join(os.homedir(), ".cache", "ms-playwright");
  const exactas = [];
  if (directorio) {
    try {
      const requerir = createRequire(path.join(directorio, "arnes.mjs"));
      const navegadores = requerir("playwright-core/browsers.json").browsers;
      const cian = navegadores.find((b) => b.name === "chromium");
      if (cian) exactas.push(`chromium-${cian.revision}`);
    } catch {
      /* sin browsers.json */
    }
  }

  const candidatas = [...exactas];
  if (!exacto) {
    try {
      const carpetas = (await fs.readdir(cache)).filter((c) => c.startsWith("chromium-"));
      carpetas.sort().reverse();
      for (const carpeta of carpetas) {
        if (!candidatas.includes(carpeta)) candidatas.push(carpeta);
      }
    } catch {
      /* sin caché de navegadores */
    }
  }

  for (const carpeta of candidatas) {
    for (const ejecutable of [
      path.join(cache, carpeta, "chrome-linux64", "chrome"),
      path.join(cache, carpeta, "chrome-linux", "chrome"),
    ]) {
      try {
        await fs.access(ejecutable);
        return { cronologia, ejecutable, origen };
      } catch {
        /* siguiente */
      }
    }
  }
  return null;
}

/* ───────────────────── Servidor de desarrollo ────────────────────── */

/** ¿El puerto está libre en 127.0.0.1? */
function puertoLibre(puerto) {
  return new Promise((resolver) => {
    const servidor = createServer();
    servidor.once("error", () => resolver(false));
    servidor.once("listening", () => servidor.close(() => resolver(true)));
    servidor.listen(puerto, "127.0.0.1");
  });
}

/** Primer puerto libre a partir del inicial. */
async function elegirPuerto(inicial) {
  for (let puerto = inicial; puerto < inicial + 400; puerto += 1) {
    if (await puertoLibre(puerto)) return puerto;
  }
  throw new Error(`No hay puerto libre entre ${inicial} y ${inicial + 399}`);
}

/**
 * Levanta `npm run dev` con su propio puerto.
 *
 * Se usa `--ignore-lock` porque Astro 7 lleva un servidor de desarrollo en
 * segundo plano con un archivo de bloqueo: sin esa bandera, el arranque
 * detecta el servidor de otra sesión y NO levanta nada (y `astro dev stop`
 * mataría el de otro, que no es nuestro).
 */
async function arrancarServidor(puerto, variables = {}) {
  const hijo = spawn(
    "npm",
    [
      "run",
      "dev",
      "--",
      "--port",
      String(puerto),
      "--host",
      "127.0.0.1",
      "--ignore-lock",
    ],
    {
      cwd: RAIZ,
      detached: true,
      stdio: ["ignore", "pipe", "pipe"],
      env: entornoDeCorrida(variables),
    },
  );

  let salida = "";
  const acumular = (datos) => {
    salida += String(datos);
  };
  hijo.stdout.on("data", acumular);
  hijo.stderr.on("data", acumular);

  const url = `http://127.0.0.1:${puerto}/`;
  const limite = Date.now() + 120_000;
  while (Date.now() < limite) {
    if (hijo.exitCode !== null) {
      throw new Error(
        `el servidor de desarrollo terminó con código ${hijo.exitCode}: ${salida.slice(-600)}`,
      );
    }
    try {
      const respuesta = await fetch(url, { redirect: "follow" });
      if (respuesta.status === 200) return { hijo, puerto, url, salida };
    } catch {
      /* todavía no responde */
    }
    await dormir(400);
  }
  throw new Error(`el servidor de desarrollo no respondió 200 en ${url}`);
}

/** Apaga el servidor: sólo el grupo de procesos que este arnés levantó. */
async function detenerServidor(servidor) {
  if (!servidor) return;
  const { hijo, puerto } = servidor;
  try {
    process.kill(-hijo.pid, "SIGTERM");
  } catch {
    try {
      hijo.kill("SIGTERM");
    } catch {
      /* ya estaba muerto */
    }
  }
  // Se espera a que el puerto quede libre: prueba de que no queda ningún
  // proceso colgando.
  const limite = Date.now() + 15_000;
  while (Date.now() < limite) {
    if (await puertoLibre(puerto)) return;
    await dormir(200);
  }
  try {
    process.kill(-hijo.pid, "SIGKILL");
  } catch {
    /* nada que matar */
  }
  await dormir(300);
}

/* ─────────────────────── Instrumentación ────────────────────────── */

/**
 * Se inyecta antes de navegar: guarda LCP, CLS y la latencia de interacción
 * observada (Event Timing), el retardo real hasta el siguiente pintado como
 * medida de apoyo, y el INP de la sesión si el navegador lo expone.
 */
function instrumento() {
  const estado = {
    lcp: 0,
    cls: 0,
    latencia: 0,
    interacciones: [],
    pintado: null,
    inpSesion: null,
    errores: [],
  };
  window.__hf = estado;

  try {
    new PerformanceObserver((lista) => {
      for (const entrada of lista.getEntries()) {
        if (entrada.startTime > estado.lcp) estado.lcp = entrada.startTime;
      }
    }).observe({ type: "largest-contentful-paint", buffered: true });
  } catch (error) {
    estado.errores.push(`lcp: ${error}`);
  }

  try {
    new PerformanceObserver((lista) => {
      for (const entrada of lista.getEntries()) {
        if (!entrada.hadRecentInput) estado.cls += entrada.value;
      }
    }).observe({ type: "layout-shift", buffered: true });
  } catch (error) {
    estado.errores.push(`cls: ${error}`);
  }

  try {
    new PerformanceObserver((lista) => {
      for (const entrada of lista.getEntries()) {
        if (!entrada.interactionId) continue;
        estado.interacciones.push({
          nombre: entrada.name,
          duracion: entrada.duration,
          id: entrada.interactionId,
        });
        if (entrada.duration > estado.latencia) estado.latencia = entrada.duration;
      }
    }).observe({ type: "event", buffered: true, durationThreshold: 40 });
  } catch (error) {
    estado.errores.push(`event: ${error}`);
  }

  // INP real de la sesión: sólo algunos navegadores exponen este tipo de
  // entrada. Si está, se informa como dato (no como veredicto).
  try {
    new PerformanceObserver((lista) => {
      for (const entrada of lista.getEntries()) {
        if (entrada.duration > (estado.inpSesion ?? 0)) estado.inpSesion = entrada.duration;
      }
    }).observe({ type: "interaction", buffered: true });
  } catch {
    estado.inpSesion = null;
  }

  document.addEventListener(
    "click",
    () => {
      const t0 = performance.now();
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          estado.pintado = performance.now() - t0;
        }),
      );
    },
    true,
  );
}

/**
 * Se evalúa en la página antes de cada interacción medida: cada interacción se
 * mide por separado, sin arrastrar la peor duración de la anterior.
 */
function reiniciarInteraccion() {
  if (window.__hf) {
    window.__hf.interacciones.length = 0;
    window.__hf.latencia = 0;
  }
}

/* ───────────────────────── Comprobaciones ────────────────────────── */

/** 1. Arranque del servidor. */
function comprobarArranque(servidor, arranqueMs) {
  registrar(
    "1",
    "Arranque del servidor",
    "PASS",
    `200 OK en ${servidor.url} (puerto ${servidor.puerto}, ${num(arranqueMs / 1000, 1)} s)`,
  );
}

/**
 * 2. Rendimiento: LCP, CLS y latencia de interacción (Event Timing).
 * Tres repeticiones; se afirma la mediana.
 */
async function comprobarRendimiento(navegadorReal, url) {
  const repeticiones = [];

  for (let vuelta = 0; vuelta < REPETICIONES; vuelta += 1) {
    const ctx = await navegadorReal.newContext({ viewport: { width: 1440, height: 900 } });
    try {
      const pagina = await ctx.newPage();
      await pagina.addInitScript(instrumento);
      await pagina.goto(url, { waitUntil: "load" });
      await dormir(1800);

      const porInteraccion = [];

      // Interacción 1: el CTA del hero.
      await pagina.evaluate(reiniciarInteraccion);
      const cta = pagina.getByRole("link", { name: "Quiero un cupo fundador" }).first();
      await cta.click({ timeout: 15_000 });
      await dormir(1500);
      porInteraccion.push({
        nombre: "CTA «Quiero un cupo fundador»",
        ...(await pagina.evaluate(() => ({
          latencia: window.__hf?.latencia ?? 0,
          entradas: window.__hf?.interacciones ?? [],
          hash: window.location.hash,
        }))),
      });

      // Interacción 2: el panel de pestañas.
      await pagina.evaluate(reiniciarInteraccion);
      const pestana = pagina.getByRole("tab", { name: "Cómo se mide" }).first();
      await pestana.scrollIntoViewIfNeeded({ timeout: 15_000 });
      await dormir(700);
      await pestana.click({ timeout: 15_000 });
      await dormir(1500);
      porInteraccion.push({
        nombre: "pestaña «Cómo se mide»",
        ...(await pagina.evaluate(() => ({
          latencia: window.__hf?.latencia ?? 0,
          entradas: window.__hf?.interacciones ?? [],
        }))),
      });

      const datos = await pagina.evaluate(() => ({
        lcp: window.__hf?.lcp ?? null,
        cls: window.__hf?.cls ?? null,
        pintado: window.__hf?.pintado ?? null,
        inpSesion: window.__hf?.inpSesion ?? null,
        errores: window.__hf?.errores ?? [],
      }));
      repeticiones.push({ ...datos, porInteraccion });
    } finally {
      await ctx.close();
    }
  }

  const valores = (clave) =>
    repeticiones
      .map((r) => r[clave])
      .filter((v) => typeof v === "number" && Number.isFinite(v))
      .sort((a, b) => a - b);

  const mediana = (clave) => {
    const ordenados = valores(clave);
    if (ordenados.length === 0) return null;
    const medio = Math.floor(ordenados.length / 2);
    return ordenados.length % 2 === 0
      ? (ordenados[medio - 1] + ordenados[medio]) / 2
      : ordenados[medio];
  };

  const lcp = mediana("lcp");
  const cls = mediana("cls");
  const latencias = repeticiones.map((r) => {
    const deEsta = r.porInteraccion.map((i) => i.latencia).filter((v) => v > 0);
    return deEsta.length > 0 ? Math.max(...deEsta) : 0;
  });
  const latencia = (() => {
    const ordenadas = [...latencias].sort((a, b) => a - b);
    if (ordenadas.length === 0) return null;
    const medio = Math.floor(ordenadas.length / 2);
    return ordenadas.length % 2 === 0
      ? (ordenadas[medio - 1] + ordenadas[medio]) / 2
      : ordenadas[medio];
  })();

  const inpSesion = repeticiones
    .map((r) => r.inpSesion)
    .filter((v) => typeof v === "number" && Number.isFinite(v))
    .sort((a, b) => a - b);

  const contexto = `Chromium · ventana 1440×900 · sin throttling de red · ${REPETICIONES} repeticiones`;

  if (lcp === null) {
    registrar("2a", "LCP", "NO VERIFICABLE", `no se pudo leer el LCP (${contexto})`);
  } else {
    registrar(
      "2a",
      "LCP",
      lcp < UMBRAL_LCP ? "PASS" : "FAIL",
      `mediana ${num(lcp)} ms (límite ${UMBRAL_LCP} ms · ${contexto})`,
    );
  }

  if (cls === null) {
    registrar("2b", "CLS", "NO VERIFICABLE", `no se pudo leer el CLS (${contexto})`);
  } else {
    registrar(
      "2b",
      "CLS",
      cls < UMBRAL_CLS ? "PASS" : "FAIL",
      `mediana ${num(cls, 4)} (límite ${num(UMBRAL_CLS, 2)} · ${contexto})`,
    );
  }

  const detalleInteracciones = repeticiones[0]?.porInteraccion
    ?.map((i) => `${i.nombre}: ${num(i.latencia)} ms`)
    .join(" · ");

  if (latencia === null || latencia === 0) {
    const pintados = valores("pintado");
    const apoyo = pintados.length > 0 ? pintados[Math.floor(pintados.length / 2)] : null;
    registrar(
      "2c",
      "Latencia de interacción observada (Event Timing)",
      apoyo !== null ? "PASS" : "NO VERIFICABLE",
      `ninguna interacción alcanzó el umbral de 40 ms` +
        (apoyo !== null ? `; apoyo: retardo hasta el siguiente pintado ${num(apoyo)} ms` : "") +
        ` · ${contexto}`,
    );
  } else {
    registrar(
      "2c",
      "Latencia de interacción observada (Event Timing)",
      latencia < UMBRAL_LATENCIA ? "PASS" : "FAIL",
      `mediana ${num(latencia)} ms (umbral 40 ms, límite ${UMBRAL_LATENCIA} ms · ${contexto})` +
        (detalleInteracciones ? ` · por interacción: ${detalleInteracciones}` : "") +
        (inpSesion.length > 0
          ? ` · INP de la sesión (dato): ${num(inpSesion[inpSesion.length - 1])} ms`
          : " · INP de la sesión: este navegador no expone el tipo de entrada «interaction»"),
    );
    console.log(
      "      · No se afirma un INP de campo: el INP de campo se calcula sobre al menos 50 interacciones " +
        "de usuarios reales y con el percentil 98; aquí hay " +
        `${REPETICIONES} interacciones medidas en un servidor de desarrollo.`,
    );
  }
}

/* ────────────────────────── Contraste ────────────────────────────── */

/** 3a. Los tokens de `scripts/contrast.mjs`. */
async function comprobarContrasteTokens() {
  const proceso = spawn(process.execPath, ["scripts/contrast.mjs"], {
    cwd: RAIZ,
    stdio: ["ignore", "pipe", "pipe"],
  });
  let salida = "";
  proceso.stdout.on("data", (datos) => {
    salida += String(datos);
  });
  proceso.stderr.on("data", (datos) => {
    salida += String(datos);
  });
  const codigo = await new Promise((resolver) => {
    proceso.on("close", resolver);
  });

  const lineas = salida.split("\n").filter((linea) => linea.trim().length > 0);
  const falladas = lineas.filter((linea) => linea.trim().startsWith("FALLA"));
  const resumen = lineas.find((linea) => linea.includes("pares cumplen"));

  if (lineas.length === 0) {
    registrar(
      "3a",
      "Contraste de la paleta (scripts/contrast.mjs)",
      "NO VERIFICABLE",
      `el script no produjo salida (código ${codigo})`,
    );
    return;
  }

  // De cada par se toma la razón medida; se ignoran los pares informativos
  // o decorativos (los que el propio script marca como "NO SE USA").
  const razones = [];
  for (const linea of lineas) {
    if (!/^\s*(OK|FALLA)/.test(linea)) continue;
    if (linea.includes("NO SE USA")) continue;
    const razonMedida = linea.match(/(\d+[.,]\d+):1/);
    const minimo = linea.match(/mín\.\s*(\d+[.,]\d+):1/);
    if (!razonMedida || !minimo) continue;
    const valorMinimo = Number.parseFloat(minimo[1].replace(",", "."));
    if (valorMinimo <= 0) continue;
    razones.push({
      valor: Number.parseFloat(razonMedida[1].replace(",", ".")),
      minimo: valorMinimo,
      uso: linea.split("—").slice(1).join("—").trim().slice(0, 60),
    });
  }

  const peor = razones.reduce(
    (acumulado, r) =>
      r.valor / r.minimo < acumulado.valor / acumulado.minimo ? r : acumulado,
    razones[0] ?? { valor: 0, minimo: 1, uso: "n/d" },
  );

  registrar(
    "3a",
    "Contraste de la paleta (scripts/contrast.mjs)",
    falladas.length === 0 ? "PASS" : "FAIL",
    falladas.length === 0
      ? `${resumen ? resumen.trim() : "sin pares que fallar"}; peor margen ${formatoRazon(peor.valor)} sobre un mínimo de ${num(peor.minimo, 1)}:1 (${peor.uso})`
      : `${resumen ? resumen.trim() : ""} · fallan ${falladas.length}: ${falladas
          .map((linea) => linea.trim().replace(/^FALLA\s*/, "").split(":")[0])
          .join(", ")}`,
  );
}

/**
 * 3b. El contraste real, medido en el navegador.
 *
 * Para cada sección se toman sus textos principales. De cada uno:
 *   · se mide el fondo REAL (con el texto transparente, el píxel es el fondo
 *     compuesto: gradiente, imagen y capas encima ya aplicadas);
 *   · se mide el glifo REAL (con el texto visible, el píxel más cercano al
 *     fondo dentro de un radio es el núcleo del glifo);
 *   · la razón es la de esos dos píxeles: el contraste que ve la persona.
 *
 * Si el texto no se puede medir, la comprobación FALLA: o se comprueba, o
 * falla. No se marca verde una comprobación saltada.
 */
async function comprobarContrasteNavegador(navegadorReal, url) {
  const ctx = await navegadorReal.newContext({ viewport: { width: 1440, height: 900 } });
  try {
    const pagina = await ctx.newPage();
    await pagina.goto(url, { waitUntil: "load" });
    await dormir(1500);

    const secciones = await pagina.evaluate(() => {
      const salida = [];
      let indice = 0;

      /** Fondo compuesto de la cadena de ancestros (de dentro hacia fuera). */
      const fondoDeLaCadena = (elemento) => {
        let acumulado = { r: 255, g: 255, b: 255, a: 1 };
        for (let nodo = elemento; nodo; nodo = nodo.parentElement) {
          const estilo = getComputedStyle(nodo);
          const color = estilo.backgroundColor.match(/rgba?\(([^)]+)\)/);
          if (!color) continue;
          const partes = color[1].split(",").map((p) => Number.parseFloat(p.trim()));
          const alfa = partes.length > 3 ? partes[3] : 1;
          if (alfa <= 0) continue;
          acumulado = {
            r: partes[0] * alfa + acumulado.r * (1 - alfa),
            g: partes[1] * alfa + acumulado.g * (1 - alfa),
            b: partes[2] * alfa + acumulado.b * (1 - alfa),
            a: 1,
          };
        }
        return acumulado;
      };

      /** ¿La capa queda por ENCIMA del texto? */
      const encimaDe = (capa, texto) => {
        for (let nodo = capa; nodo && nodo !== document.body; nodo = nodo.parentElement) {
          const estilo = getComputedStyle(nodo);
          const z = Number.parseInt(estilo.zIndex, 10);
          if (Number.isFinite(z) && z < 0) return false;
          if (Number.isFinite(z) && z > 0) return !nodo.contains(texto);
        }
        return false;
      };

      /** Capas con gradiente, imagen o vídeo que solapan el texto. */
      const capasSobre = (elemento) => {
        const caja = elemento.getBoundingClientRect();
        const capas = [];
        for (const otro of document.querySelectorAll("*")) {
          const estilo = getComputedStyle(otro);
          const tieneFondo = Boolean(estilo.backgroundImage && estilo.backgroundImage !== "none");
          const esMedio =
            otro instanceof HTMLVideoElement ||
            otro instanceof HTMLImageElement ||
            otro instanceof HTMLCanvasElement;
          if (!tieneFondo && !esMedio) continue;
          if (otro === elemento || otro.contains(elemento) || elemento.contains(otro)) continue;
          if (otro.tagName === "SVG" || otro.closest("svg")) continue;
          const otra = otro.getBoundingClientRect();
          if (otra.width === 0 || otra.height === 0) continue;
          const solapa = !(
            otra.right < caja.left ||
            otra.left > caja.right ||
            otra.bottom < caja.top ||
            otra.top > caja.bottom
          );
          if (!solapa) continue;
          capas.push({
            etiqueta: otro.tagName.toLowerCase(),
            clase: String(otro.className || "").split(/\s+/).slice(-1)[0] || "",
            medio: esMedio ? otro.tagName.toLowerCase() : null,
            encima: encimaDe(otro, elemento),
            posicion: estilo.position,
            opacidad: estilo.opacity,
          });
        }
        return capas;
      };

      for (const seccion of document.querySelectorAll("section")) {
        indice += 1;
        const candidatos = Array.from(
          seccion.querySelectorAll("h1,h2,h3,p,dt,dd,li,figcaption"),
        ).filter((elemento) => {
          if (elemento.querySelector("h1,h2,h3,p,li")) return false;
          const texto = (elemento.textContent || "").trim();
          if (texto.length < 3) return false;
          const estilo = getComputedStyle(elemento);
          if (estilo.display === "none" || estilo.visibility === "hidden") return false;
          const caja = elemento.getBoundingClientRect();
          return caja.width > 0 && caja.height > 0;
        });

        const titulo = candidatos.find((el) => /^H[1-3]$/.test(el.tagName));
        const parrafo = candidatos.find((el) => el.tagName === "P");
        const lista = candidatos.find((el) => el.tagName === "LI" || el.tagName === "DT");
        const elegidos = [titulo, parrafo, lista].filter(Boolean).slice(0, 3);

        const muestras = elegidos.map((elemento, orden) => {
          const marca = `m${indice}-${orden}`;
          elemento.setAttribute("data-hf-muestra", marca);
          const estilo = getComputedStyle(elemento);
          const tamano = Number.parseFloat(estilo.fontSize) || 0;
          const peso = Number.parseInt(estilo.fontWeight, 10) || 400;
          const grande = tamano >= 24 || (tamano >= 18.66 && peso >= 700);
          return {
            marca,
            texto: (elemento.textContent || "").trim().slice(0, 48),
            color: estilo.color,
            tamano,
            peso,
            minimo: grande ? 3 : 4.5,
            fondo: fondoDeLaCadena(elemento),
          };
        });

        salida.push({
          indice,
          id: seccion.id || `seccion-${indice}`,
          titulo:
            (seccion.querySelector("h1,h2,h3")?.textContent || "").trim().slice(0, 48) ||
            seccion.id ||
            `sección ${indice}`,
          muestras,
        });
      }
      return salida;
    });

    for (const seccion of secciones) {
      for (const muestra of seccion.muestras) {
        try {
          const localizador = pagina.locator(`[data-hf-muestra="${muestra.marca}"]`);
          await localizador.scrollIntoViewIfNeeded({ timeout: 8000 });
          await dormir(700);

          // Las capas se detectan con el texto ya en la ventana: si no, las
          // capas fijas (el fondo de página) no solaparían con el texto.
          muestra.capas = await pagina.evaluate((marca) => {
            const elemento = document.querySelector(`[data-hf-muestra="${marca}"]`);
            if (!elemento) return [];
            const caja = elemento.getBoundingClientRect();
            const capas = [];
            const encimaDe = (capa) => {
              for (let nodo = capa; nodo && nodo !== document.body; nodo = nodo.parentElement) {
                const estilo = getComputedStyle(nodo);
                const z = Number.parseInt(estilo.zIndex, 10);
                if (Number.isFinite(z) && z < 0) return false;
                if (Number.isFinite(z) && z > 0) return !nodo.contains(elemento);
              }
              return false;
            };
            for (const otro of document.querySelectorAll("*")) {
              const estilo = getComputedStyle(otro);
              const tieneFondo = Boolean(
                estilo.backgroundImage && estilo.backgroundImage !== "none",
              );
              const esMedio =
                otro instanceof HTMLVideoElement ||
                otro instanceof HTMLImageElement ||
                otro instanceof HTMLCanvasElement;
              if (!tieneFondo && !esMedio) continue;
              if (otro === elemento || otro.contains(elemento) || elemento.contains(otro)) continue;
              if (otro.tagName === "SVG" || otro.closest("svg")) continue;
              const otra = otro.getBoundingClientRect();
              if (otra.width === 0 || otra.height === 0) continue;
              const solapa = !(
                otra.right < caja.left ||
                otra.left > caja.right ||
                otra.bottom < caja.top ||
                otra.top > caja.bottom
              );
              if (!solapa) continue;
              capas.push({
                etiqueta: otro.tagName.toLowerCase(),
                clase: String(otro.className || "").split(/\s+/).slice(-1)[0] || "",
                medio: esMedio ? otro.tagName.toLowerCase() : null,
                encima: encimaDe(otro),
                posicion: estilo.position,
                opacidad: estilo.opacity,
              });
            }
            return capas;
          }, muestra.marca);

          // Tinta del texto: los puntos se toman dentro de los rectángulos de
          // sus nodos de texto, no en toda la caja (ver puntos-muestreo.mjs).
          const geometria = await pagina.evaluate((marca) => {
            const elemento = document.querySelector(`[data-hf-muestra="${marca}"]`);
            if (!elemento) return { caja: null, rects: [] };
            const c = elemento.getBoundingClientRect();
            const rects = [];
            const recorrido = document.createTreeWalker(elemento, NodeFilter.SHOW_TEXT);
            for (let nodo = recorrido.nextNode(); nodo; nodo = recorrido.nextNode()) {
              if (!(nodo.textContent || "").trim()) continue;
              const padre = nodo.parentElement;
              if (padre) {
                const estilo = getComputedStyle(padre);
                if (estilo.display === "none" || estilo.visibility === "hidden") continue;
              }
              const rango = document.createRange();
              rango.selectNodeContents(nodo);
              for (const r of rango.getClientRects()) {
                if (r.width > 0 && r.height > 0) {
                  rects.push({ x: r.x, y: r.y, width: r.width, height: r.height });
                }
              }
            }
            return { caja: { x: c.x, y: c.y, width: c.width, height: c.height }, rects };
          }, muestra.marca);
          const puntosTinta = puntosMuestreo(geometria.caja, geometria.rects, PUNTOS);

          // Captura con el texto transparente: el fondo real.
          await pagina.evaluate(() => {
            let estilo = document.getElementById("hf-muestreo");
            if (!estilo) {
              estilo = document.createElement("style");
              estilo.id = "hf-muestreo";
              document.head.appendChild(estilo);
            }
            estilo.textContent =
              "[data-hf-muestra], [data-hf-muestra] * { color: transparent !important; }";
          });
          const capturaFondo = await localizador.screenshot({ animations: "disabled" });

          // Captura con el texto visible: el glifo real.
          await pagina.evaluate(() => {
            document.getElementById("hf-muestreo")?.remove();
          });
          const capturaTexto = await localizador.screenshot({ animations: "disabled" });

          muestra.muestras = await pagina.evaluate(
            async ({ fondoB64, textoB64, puntos }) => {
              const cargar = async (b64) => {
                const imagen = new Image();
                imagen.src = `data:image/png;base64,${b64}`;
                await imagen.decode();
                const lienzo = document.createElement("canvas");
                lienzo.width = imagen.naturalWidth;
                lienzo.height = imagen.naturalHeight;
                const contexto = lienzo.getContext("2d");
                contexto.drawImage(imagen, 0, 0);
                return { lienzo, contexto };
              };
              const fondo = await cargar(fondoB64);
              const texto = await cargar(textoB64);
              const salida = [];
              const radio = 9;
              for (const punto of puntos) {
                const x = Math.round(punto.x * fondo.lienzo.width);
                const y = Math.round(punto.y * fondo.lienzo.height);
                if (x < 0 || y < 0 || x >= fondo.lienzo.width || y >= fondo.lienzo.height) continue;
                const dFondo = fondo.contexto.getImageData(x, y, 1, 1).data;
                const izquierda = Math.max(0, x - radio);
                const arriba = Math.max(0, y - radio);
                const ancho = Math.min(texto.lienzo.width - izquierda, radio * 2);
                const alto = Math.min(texto.lienzo.height - arriba, radio * 2);
                if (ancho <= 0 || alto <= 0) continue;
                const ventana = texto.contexto.getImageData(izquierda, arriba, ancho, alto).data;
                let glifo = null;
                let mejorDistancia = -1;
                for (let i = 0; i < ventana.length; i += 4) {
                  const distancia =
                    Math.abs(ventana[i] - dFondo[0]) +
                    Math.abs(ventana[i + 1] - dFondo[1]) +
                    Math.abs(ventana[i + 2] - dFondo[2]);
                  if (distancia > mejorDistancia) {
                    mejorDistancia = distancia;
                    glifo = [ventana[i], ventana[i + 1], ventana[i + 2]];
                  }
                }
                salida.push({
                  fondo: [dFondo[0], dFondo[1], dFondo[2]],
                  glifo,
                  distancia: mejorDistancia,
                });
              }
              return salida;
            },
            {
              fondoB64: capturaFondo.toString("base64"),
              textoB64: capturaTexto.toString("base64"),
              puntos: puntosTinta,
            },
          );
        } catch (error) {
          muestra.muestras = [];
          muestra.errorMuestreo = String(error).slice(0, 120);
        }
      }
    }

    await pagina.evaluate(() => {
      document.getElementById("hf-muestreo")?.remove();
      for (const elemento of document.querySelectorAll("[data-hf-muestra]")) {
        elemento.removeAttribute("data-hf-muestra");
      }
    });

    let ok = 0;
    let fallan = 0;

    for (const seccion of secciones) {
      let peor = null;
      const noMedibles = [];
      const capasDetras = new Set();
      const capasEncima = new Set();

      for (const muestra of seccion.muestras) {
        const colorTexto = rgb(muestra.color);
        const puntos = (muestra.muestras ?? []).filter((p) => p.glifo && p.distancia > 40);

        for (const capa of muestra.capas ?? []) {
          const nombre = `${capa.etiqueta}${capa.medio ? `(${capa.medio})` : ""}${
            capa.clase ? ` ${capa.clase}` : ""
          }`;
          if (capa.encima) capasEncima.add(nombre);
          else capasDetras.add(nombre);
        }

        // Razón de contraste por punto: glifo renderizado contra fondo
        // renderizado. Es el contraste que ve la persona.
        const razones = puntos.map((punto) =>
          razon(
            { r: punto.glifo[0], g: punto.glifo[1], b: punto.glifo[2], a: 1 },
            { r: punto.fondo[0], g: punto.fondo[1], b: punto.fondo[2], a: 1 },
          ),
        );
        const razonMedia = razones.length > 0 ? Math.min(...razones) : null;

        // Si no se pudo encontrar glifo (texto muy pequeño o caja vacía), se
        // usa el color calculado del texto contra el fondo medido.
        const razonToken = colorTexto
          ? razon(colorTexto, { r: puntoFondo(muestra).r, g: puntoFondo(muestra).g, b: puntoFondo(muestra).b, a: 1 })
          : null;

        // La tolerancia decide con qué razón se mide: si el fondo real se
        // aparta del sólido, sólo vale el render (ver tolerancia-fondo.mjs).
        const desvio = desvioFondo(muestra.muestras ?? [], muestra.fondo);
        const decision = decidirMedicion({ desvio });
        const razonMuestra = razonEfectiva({ decision, razonMedia, razonToken });
        if (razonMuestra === null) {
          noMedibles.push(muestra.texto);
          continue;
        }
        const detalle = {
          texto: muestra.texto,
          razonMedia,
          razonToken,
          minimo: muestra.minimo,
          fondo: muestra.fondo,
          desvio,
          decision,
        };
        if (!peor || razonMuestra < peor.razon) {
          peor = { ...detalle, razon: razonMuestra };
        }
      }

      const nombre = `Contraste real · ${seccion.id}`;
      if (noMedibles.length > 0) {
        // Un texto visible que no se pudo medir: se mide o falla.
        registrar(
          "3b",
          nombre,
          "FAIL",
          `no se pudo medir el contraste de ${noMedibles.length} texto(s) ("${noMedibles[0]}"): ` +
            "el fondo no es uniforme y el glifo no se pudo aislar del render",
        );
        fallan += 1;
        continue;
      }
      if (!peor) {
        // Sin texto visible no hay nada que medir; con texto visible que no
        // se pudo aislar, la comprobación falla: o se comprueba, o falla.
        const sinTextos = seccion.muestras.length === 0;
        registrar(
          "3b",
          nombre,
          sinTextos ? "NO VERIFICABLE" : "FAIL",
          sinTextos
            ? "la sección no tiene texto visible que medir"
            : "no se pudo medir el contraste: el texto no se pudo aislar ni el fondo se pudo muestrear",
        );
        if (!sinTextos) fallan += 1;
        continue;
      }

      const metodo = peor.razonMedia !== null ? "render real" : "color del texto contra el fondo medido";
      const capas = [...capasDetras, ...capasEncima];
      const cumple = peor.razon >= peor.minimo;

      registrar(
        "3b",
        nombre,
        cumple ? "PASS" : "FAIL",
        `peor caso ${formatoRazon(peor.razon)} con mínimo ${num(peor.minimo, 1)}:1 ("${peor.texto}")` +
          `; método: ${metodo}` +
          (peor.razonToken !== null && peor.razonMedia !== null
            ? `; contra el color de token ${formatoRazon(peor.razonToken)}`
            : "") +
          (capas.length > 0
            ? `; capas compuestas: ${capas.join(", ")}`
            : "") +
          (peor.desvio !== null ? `; desvío del fondo sólido ${num(peor.desvio)}` : ""),
      );
      if (cumple) ok += 1;
      else fallan += 1;
    }

    console.log(
      `      · Secciones medidas: ${ok} cumplen, ${fallan} fallan (contraste del render real, tema oscuro).`,
    );
  } finally {
    await ctx.close();
  }
}

/** Fondo medido de una muestra (el primero con glifo, si lo hay). */
function puntoFondo(muestra) {
  const conGlifo = (muestra.muestras ?? []).find((p) => p.glifo);
  const punto = conGlifo ?? (muestra.muestras ?? [])[0];
  if (punto) return { r: punto.fondo[0], g: punto.fondo[1], b: punto.fondo[2] };
  return muestra.fondo;
}

/* ───────────────────────────── Red ──────────────────────────────── */

/**
 * 4. Red. Se observan las peticiones del navegador.
 *
 * `permitidos` es la lista de orígenes externos autorizados (vacía en el
 * build sin configurar). Cualquier destino fuera del propio origen que no
 * esté en la lista es FAIL.
 */
async function comprobarRed(navegadorReal, url, permitidos, etiquetaCaso, enviarFormulario) {
  const ctx = await navegadorReal.newContext({ viewport: { width: 1440, height: 900 } });
  const externas = new Map();
  const fallidas = [];

  try {
    const pagina = await ctx.newPage();
    pagina.on("request", (peticion) => anotarExterna(externas, peticion, url));
    pagina.on("requestfailed", (peticion) => {
      fallidas.push(
        `${redactarUrl(peticion.url())} (${peticion.failure()?.errorText ?? "sin motivo"})`,
      );
    });

    await pagina.goto(url, { waitUntil: "load" });
    await dormir(1500);

    // El chatbot: si el webhook está configurado, tiene que salir esa
    // petición y ninguna otra.
    try {
      const disparador = pagina.getByRole("button", {
        name: "Abrir el asistente de Next-IA",
      });
      await disparador.click({ timeout: 10_000 });
      await pagina.waitForSelector('[role="dialog"]', { timeout: 10_000 });
      await dormir(800);
      const entrada = pagina.locator("#chatbot-consulta");
      if (await entrada.count()) {
        await entrada.fill("¿Cómo migran sin pedir claves?");
        await entrada.press("Enter");
        await dormir(3000);
      }
    } catch (error) {
      fallidas.push(`(interacción con el chatbot: ${String(error).slice(0, 100)})`);
    }

    // El formulario: si la API del panel está configurada, tiene que salir
    // esa petición y ninguna otra.
    if (enviarFormulario) {
      try {
        const nombre = pagina.locator("#wl-name");
        await nombre.scrollIntoViewIfNeeded({ timeout: 10_000 });
        await dormir(900);
        await nombre.fill("Prueba del arnés");
        await pagina.locator("#wl-email").fill("arnes@ejemplo.invalid");
        await pagina.locator("#wl-phone").fill("+56900000000");
        await pagina.locator("#wl-team_size").fill("3");
        await pagina
          .locator("#wl-main_need")
          .fill("Comprobación del arnés de verificación visual; no es una postulación real.");
        await pagina.getByRole("button", { name: "Solicitar un cupo fundador" }).click({
          timeout: 10_000,
        });
        await dormir(3000);
      } catch (error) {
        fallidas.push(`(interacción con el formulario: ${String(error).slice(0, 100)})`);
      }
    }

    const destinos = [...externas.entries()].map(([destino, veces]) => ({ destino, veces }));
    // La comparación es por ORIGEN, no por prefijo: `https://api.ejemplo.cl`
    // no autoriza `https://api.ejemplo.cl.otro.tld`.
    const inesperados = destinosInesperados(destinos, permitidos);

    const detalle = [];
    detalle.push(
      destinos.length === 0
        ? "0 peticiones fuera del propio origen"
        : `${destinos.length} destinos externos: ${destinos
            .map((d) => `${redactarUrl(d.destino)} (${d.veces}×)`)
            .join(", ")}`,
    );
    if (permitidos.length > 0) {
      detalle.push(`permitidos: ${permitidos.map(redactarUrl).join(", ")}`);
    }
    if (fallidas.length > 0) {
      detalle.push(`peticiones fallidas: ${fallidas.length}`);
    }

    registrar(
      "4",
      `Red · ${etiquetaCaso}`,
      inesperados.length === 0 ? "PASS" : "FAIL",
      `${detalle.join(" · ")}${
        inesperados.length > 0
          ? ` · destinos NO permitidos: ${inesperados.map((d) => redactarUrl(d.destino)).join(", ")}`
          : ""
      }`,
    );

    return { destinos, inesperados, fallidas };
  } finally {
    await ctx.close();
  }
}

/* ─────────────────────────── WCAG 2.2 AA ─────────────────────────── */

/** 5. Comprobaciones de accesibilidad con aserciones concretas. */
async function comprobarWcag(navegadorReal, url) {
  const ctx = await navegadorReal.newContext({ viewport: { width: 1440, height: 900 } });
  try {
    const pagina = await ctx.newPage();
    await pagina.goto(url, { waitUntil: "load" });
    await dormir(1500);

    /* ── (a) foco atrapado en el diálogo ─────────────────────────────── */
    const disparador = pagina.getByRole("button", { name: "Abrir el asistente de Next-IA" });
    await disparador.click({ timeout: 10_000 });
    await pagina.waitForSelector('[role="dialog"]', { timeout: 10_000 });
    await dormir(700);

    const recorrido = [];
    for (let paso = 0; paso < 14; paso += 1) {
      await pagina.keyboard.press("Tab");
      const estado = await pagina.evaluate(() => {
        const activo = document.activeElement;
        const dialogo = document.querySelector('[role="dialog"]');
        return {
          dentro: Boolean(dialogo && activo && dialogo.contains(activo)),
          etiqueta: activo
            ? `${activo.tagName.toLowerCase()}${
                activo.getAttribute("aria-label")
                  ? `[${activo.getAttribute("aria-label")}]`
                  : ""
              }`
            : "n/d",
        };
      });
      recorrido.push(estado);
    }
    const fuera = recorrido.filter((r) => !r.dentro);
    registrar(
      "5a",
      "Foco atrapado en el diálogo",
      fuera.length === 0 ? "PASS" : "FAIL",
      `${recorrido.length} pulsaciones de Tab; ${recorrido.length - fuera.length} dentro del diálogo` +
        (fuera.length > 0
          ? `; ${fuera.length} se escaparon (${fuera[0].etiqueta})`
          : ""),
    );

    /* ── (b) el contenido queda inert ────────────────────────────────── */
    const inerte = await pagina.evaluate(() => {
      const contenido = document.getElementById("contenido-pagina");
      return contenido ? contenido.hasAttribute("inert") : null;
    });
    registrar(
      "5b",
      "El contenido de la página queda inert con el chatbot abierto",
      inerte === true ? "PASS" : "FAIL",
      `#contenido-pagina inert = ${String(inerte)}`,
    );

    /* ── (c) Esc devuelve el foco al disparador (tres intentos) ──────── */
    const intentos = [];
    for (let vuelta = 0; vuelta < 3; vuelta += 1) {
      const cerrado = await pagina.evaluate(() => {
        const dialogo = document.querySelector('[role="dialog"]');
        return dialogo ? dialogo.getAttribute("data-state") : "ausente";
      });
      if (cerrado === "open") {
        await pagina.keyboard.press("Escape");
        await dormir(900);
      }
      const estado = await pagina.evaluate(() => {
        const dialogo = document.querySelector('[role="dialog"]');
        const activo = document.activeElement;
        return {
          dataState: dialogo ? dialogo.getAttribute("data-state") : "ausente",
          nodoEnDom: Boolean(dialogo),
          foco: activo?.getAttribute("aria-label") ?? activo?.tagName?.toLowerCase() ?? "n/d",
          focoEsDisparador: Boolean(
            activo && activo.getAttribute("aria-label") === "Abrir el asistente de Next-IA",
          ),
          focoDentroDelDialogo: Boolean(dialogo && activo && dialogo.contains(activo)),
        };
      });
      intentos.push(estado);
      if (estado.focoEsDisparador) break;
      // Se reabre para el siguiente intento.
      await pagina.getByRole("button", { name: "Abrir el asistente de Next-IA" }).click({
        timeout: 10_000,
      });
      await pagina.waitForSelector('[role="dialog"]', { timeout: 10_000 });
      await dormir(700);
    }

    const devueltos = intentos.filter((i) => i.focoEsDisparador).length;
    const conNodo = intentos.filter((i) => i.nodoEnDom).length;
    registrar(
      "5c",
      "El foco vuelve al disparador al cerrar con Esc",
      devueltos === intentos.length ? "PASS" : "FAIL",
      `${devueltos} de ${intentos.length} intentos devolvieron el foco al disparador` +
        (conNodo > 0
          ? `; en ${conNodo} el nodo del diálogo quedó en el DOM (data-state="closed") y el foco siguió dentro`
          : ""),
    );

    /* ── (d) foco visible y no tapado por la cabecera sticky ─────────── */
    await pagina.evaluate(() => {
      document.activeElement?.blur?.();
      // Scroll instantáneo: con `scroll-behavior: smooth` el desplazamiento
      // sigue corriendo y las cajas se medirían a medio camino.
      window.scrollTo({ top: 0, behavior: "instant" });
    });
    await dormir(700);
    const pasosFoco = [];
    for (let paso = 0; paso < 18; paso += 1) {
      await pagina.keyboard.press("Tab");
      const info = await pagina.evaluate(() => {
        const activo = document.activeElement;
        if (!activo || activo === document.body) return null;
        const estilo = getComputedStyle(activo);
        const caja = activo.getBoundingClientRect();
        const cabecera = document.querySelector("header");
        const cajaCabecera = cabecera ? cabecera.getBoundingClientRect() : null;
        // Un elemento DENTRO de la cabecera no está tapado por ella: la
        // cabecera es su contenedor. Sólo cuenta el contenido que queda
        // por debajo de la franja de la cabecera.
        const dentroDeLaCabecera = Boolean(cabecera && cabecera.contains(activo));
        const solapa = cajaCabecera && !dentroDeLaCabecera
          ? !(
              cajaCabecera.right < caja.left ||
              cajaCabecera.left > caja.right ||
              cajaCabecera.bottom < caja.top ||
              cajaCabecera.top > caja.bottom
            )
          : false;
        return {
          etiqueta: `${activo.tagName.toLowerCase()}${
            activo.getAttribute("aria-label")
              ? `[${activo.getAttribute("aria-label")}]`
              : activo.textContent
                ? `[${activo.textContent.trim().slice(0, 24)}]`
                : ""
          }`,
          dentroDeLaCabecera,
          focoVisible:
            typeof activo.matches === "function" ? activo.matches(":focus-visible") : false,
          outline: `${estilo.outlineStyle} ${estilo.outlineWidth}`,
          grosor: Number.parseFloat(estilo.outlineWidth) || 0,
          solapa,
        };
      });
      if (info) pasosFoco.push(info);
    }
    const sinIndicador = pasosFoco.filter((p) => !p.focoVisible || p.grosor < 2);
    const tapados = pasosFoco.filter((p) => p.solapa);
    registrar(
      "5d",
      "Foco visible",
      sinIndicador.length === 0 ? "PASS" : "FAIL",
      `${pasosFoco.length} elementos enfocados por teclado; ${pasosFoco.length - sinIndicador.length} con indicador visible (outline ≥ 2 px)` +
        (sinIndicador.length > 0
          ? `; sin indicador: ${sinIndicador[0].etiqueta} (${sinIndicador[0].outline})`
          : ""),
    );
    registrar(
      "5e",
      "El foco no queda tapado por la cabecera sticky",
      tapados.length === 0 ? "PASS" : "FAIL",
      `${pasosFoco.length} elementos enfocados (${pasosFoco.filter((p) => p.dentroDeLaCabecera).length} dentro de la cabecera, que no cuentan); ` +
        `${tapados.length} quedan bajo la cabecera` +
        (tapados.length > 0 ? ` (${tapados[0].etiqueta})` : ""),
    );

    /* ── (e) área táctil mínima ───────────────────────────────────────── */
    const objetivos = await pagina.evaluate(() => {
      const salida = [];
      const selector =
        'a[href], button, [role="button"], input:not([type="hidden"]), select, textarea, [tabindex]:not([tabindex="-1"])';
      for (const elemento of document.querySelectorAll(selector)) {
        if (elemento.closest('[aria-hidden="true"]')) continue;
        const estilo = getComputedStyle(elemento);
        if (estilo.display === "none" || estilo.visibility === "hidden") continue;
        const caja = elemento.getBoundingClientRect();
        if (caja.width === 0 || caja.height === 0) continue;
        const texto = (elemento.textContent || elemento.getAttribute("aria-label") || "")
          .trim()
          .slice(0, 28);
        salida.push({
          etiqueta: `${elemento.tagName.toLowerCase()}[${texto}]`,
          ancho: caja.width,
          alto: caja.height,
          enLinea: estilo.display === "inline",
        });
      }
      return salida;
    });
    const enLinea = objetivos.filter((o) => o.enLinea);
    const enBloque = objetivos.filter((o) => !o.enLinea);
    const pequenos = enBloque.filter((o) => o.ancho < 24 || o.alto < 24);
    const avisos = enBloque.filter(
      (o) => (o.ancho < 24 || o.alto < 24 ? false : o.ancho < 44 || o.alto < 44),
    );
    registrar(
      "5f",
      "Área táctil mínima (24×24)",
      pequenos.length === 0 ? "PASS" : "FAIL",
      `${enBloque.length} controles fuera de línea; ${pequenos.length} por debajo de 24×24` +
        (pequenos.length > 0
          ? ` (${pequenos
              .slice(0, 3)
              .map((p) => `${p.etiqueta} ${num(p.ancho)}×${num(p.alto)}`)
              .join(", ")})`
          : "") +
        ` · AVISO: ${avisos.length} entre 24×24 y 44×44 (${avisos
          .slice(0, 3)
          .map((p) => `${p.etiqueta} ${num(p.ancho)}×${num(p.alto)}`)
          .join(", ")}${avisos.length > 3 ? ", …" : ""})` +
        ` · ${enLinea.length} enlaces en línea dentro de texto (exentos por WCAG 2.5.8)`,
    );

    /* ── (f) formulario: etiquetas y errores descritos ─────────────────── */
    const formulario = await pagina.evaluate(() => {
      const campos = Array.from(
        document.querySelectorAll("#cupos input, #cupos textarea, #cupos select"),
      );
      return campos.map((campo) => ({
        id: campo.id,
        trampa: campo.id === "wl-website",
        etiqueta: Boolean(campo.labels && campo.labels.length > 0),
        ariaLabel: Boolean(campo.getAttribute("aria-label")),
      }));
    });
    const utiles = formulario.filter((c) => !c.trampa);
    const sinEtiqueta = utiles.filter((c) => !c.etiqueta && !c.ariaLabel);
    registrar(
      "5g",
      "Campos del formulario con etiqueta asociada",
      sinEtiqueta.length === 0 ? "PASS" : "FAIL",
      `${utiles.length} campos (${formulario.length - utiles.length} trampa anti-bot excluida); ${sinEtiqueta.length} sin etiqueta` +
        (sinEtiqueta.length > 0 ? ` (${sinEtiqueta.map((c) => c.id).join(", ")})` : ""),
    );

    // Se provoca un error real: se envía el formulario vacío.
    const enviar = pagina.getByRole("button", { name: "Solicitar un cupo fundador" });
    await enviar.scrollIntoViewIfNeeded({ timeout: 10_000 });
    await dormir(900);
    await enviar.click({ timeout: 10_000 });
    const aparecio = await pagina
      .waitForSelector('#cupos [aria-invalid="true"]', { timeout: 6000 })
      .then(() => true)
      .catch(() => false);
    if (!aparecio) {
      await enviar.click({ timeout: 10_000 });
      await pagina
        .waitForSelector('#cupos [aria-invalid="true"]', { timeout: 6000 })
        .catch(() => null);
    }
    await dormir(900);

    const errores = await pagina.evaluate(() => {
      const invalidos = Array.from(
        document.querySelectorAll('#cupos [aria-invalid="true"]'),
      );
      return invalidos.map((campo) => {
        const descritos = (campo.getAttribute("aria-describedby") || "")
          .split(/\s+/)
          .filter(Boolean)
          .map((id) => {
            const nodo = document.getElementById(id);
            return nodo ? nodo.textContent.trim() : null;
          })
          .filter((texto) => typeof texto === "string" && texto.length > 0);
        return {
          id: campo.id,
          descritos: descritos.length,
          texto: descritos[0]?.slice(0, 70) ?? null,
        };
      });
    });
    const sinDescripcion = errores.filter((e) => e.descritos === 0);
    registrar(
      "5h",
      "Errores del formulario descritos en texto",
      errores.length > 0 && sinDescripcion.length === 0 ? "PASS" : "FAIL",
      `${errores.length} campos marcados como inválidos; ${errores.length - sinDescripcion.length} con texto en aria-describedby` +
        (errores.length > 0
          ? ` (ej.: "${errores[0].texto}")`
          : " · ningún campo quedó marcado como inválido"),
    );

    /* ── (g) los cupos no se inventan sin API ─────────────────────────── */
    const cupos = await pagina.evaluate(() => {
      const definiciones = Array.from(document.querySelectorAll("dt"));
      const total = definiciones.find((dt) => dt.textContent.trim() === "Cupos");
      if (!total) return null;
      const lista = total.closest("dl");
      return Array.from(lista.querySelectorAll("dd")).map((dd) => dd.textContent.trim());
    });
    if (!cupos) {
      registrar(
        "5i",
        "El bloque de cupos no inventa cifras sin API",
        "FAIL",
        "no se encontró el bloque «Estado de la lista»: no se puede comprobar que no invente cifras",
      );
    } else {
      const inventados = cupos.slice(1).filter((valor) => /^\d+$/.test(valor));
      registrar(
        "5i",
        "El bloque de cupos no inventa cifras sin API",
        inventados.length === 0 ? "PASS" : "FAIL",
        `valores mostrados: ${cupos.join(" | ")} · sin API no se inventan cifras` +
          (inventados.length > 0 ? ` · inventados: ${inventados.join(", ")}` : ""),
      );
    }
  } finally {
    await ctx.close();
  }
}

/* ───────────────────── prefers-reduced-motion ────────────────────── */

/** 6. Con movimiento reducido no se oculta nada ni se anima. */
async function comprobarMovimientoReducido(navegadorReal, url) {
  const ctx = await navegadorReal.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  const peticiones = [];
  try {
    const pagina = await ctx.newPage();
    pagina.on("request", (peticion) => peticiones.push(peticion.url()));
    await pagina.goto(url, { waitUntil: "load" });
    await dormir(4500);

    const estado = await pagina.evaluate(() => {
      const revelados = Array.from(document.querySelectorAll("[data-reveal]")).slice(0, 12);
      return {
        coincide: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        claseJsAnim: document.documentElement.classList.contains("js-anim"),
        revelados: revelados.map((elemento) => ({
          opacidad: Number.parseFloat(getComputedStyle(elemento).opacity) || 0,
        })),
      };
    });

    const opacidades = estado.revelados.map((r) => r.opacidad);
    const ocultos = opacidades.filter((o) => o < 1);
    const conGsap = peticiones.filter((u) => /gsap/i.test(u));

    registrar(
      "6a",
      "La preferencia de movimiento reducido se aplica",
      estado.coincide ? "PASS" : "FAIL",
      `matchMedia('(prefers-reduced-motion: reduce)').matches = ${estado.coincide}`,
    );
    registrar(
      "6b",
      "La clase js-anim no se queda puesta",
      estado.claseJsAnim ? "FAIL" : "PASS",
      `html.js-anim = ${estado.claseJsAnim}`,
    );
    registrar(
      "6c",
      "El contenido revelado no queda oculto",
      ocultos.length === 0 ? "PASS" : "FAIL",
      `${opacidades.length} bloques [data-reveal]; ${ocultos.length} con opacidad distinta de 1` +
        (opacidades.length > 0 ? ` (mínimo ${num(Math.min(...opacidades), 2)})` : "") +
        ")",
    );
    registrar(
      "6d",
      "No se carga GSAP con movimiento reducido",
      conGsap.length === 0 ? "PASS" : "FAIL",
      conGsap.length === 0
        ? `0 peticiones a chunks de GSAP (${peticiones.length} peticiones en total)`
        : `peticiones: ${conGsap.join(", ")}`,
    );
  } finally {
    await ctx.close();
  }
}

/* ────────────────────────── Sin JavaScript ───────────────────────── */

/** Quita el marcado y devuelve el texto. */
function textoSinMarcado(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&[a-z]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * 7. Sin JS: el contenido, la navegación y las cifras siguen ahí.
 *
 * Con `javaScriptEnabled: false` el navegador no ejecuta nada, así que la
 * página se lee del HTML servido (el mismo que se despliega).
 */
async function comprobarSinJs(navegadorReal, url) {
  const ctx = await navegadorReal.newContext({
    viewport: { width: 1440, height: 900 },
    javaScriptEnabled: false,
  });
  try {
    const pagina = await ctx.newPage();
    const respuesta = await pagina.goto(url, { waitUntil: "load" });
    await dormir(500);
    const html = await pagina.content();

    const ids = new Set();
    for (const encontrado of html.matchAll(/\sid=["']([^"']+)["']/g)) {
      ids.add(encontrado[1]);
    }

    const h1 = (html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? "").replace(
      /<[^>]+>/g,
      "",
    );
    const texto = textoSinMarcado(html);

    const enlaces = [];
    for (const encontrado of html.matchAll(
      /<a\b[^>]*href=["']?([^"'\s>]+)["']?[^>]*>([\s\S]*?)<\/a>/gi,
    )) {
      enlaces.push({
        href: encontrado[1],
        texto: textoSinMarcado(encontrado[2]).slice(0, 30),
      });
    }

    const cifras = [];
    for (const encontrado of html.matchAll(
      /<span([^>]*\sdata-(?:cifra|contador)[^>]*)>([\s\S]*?)<\/span>/gi,
    )) {
      const atributos = encontrado[1];
      const esperado =
        atributos.match(/data-valor=["']?(\d+)/i)?.[1] ??
        atributos.match(/data-contador=["']?(\d+)/i)?.[1] ??
        null;
      cifras.push({
        valor: textoSinMarcado(encontrado[2]).trim(),
        esperado,
      });
    }

    registrar(
      "7a",
      "Sin JS: el contenido principal sigue presente",
      h1.length > 0 && texto.length > 800 ? "PASS" : "FAIL",
      `h1 "${h1.trim()}"; ${texto.length} caracteres de texto servido; estado HTTP ${respuesta?.status() ?? "n/d"}`,
    );

    const internos = enlaces.filter((e) => e.href.startsWith("#") && e.href.length > 1);
    const conDestino = internos.filter((e) => ids.has(e.href.slice(1)));
    const sinDestino = internos.filter((e) => !ids.has(e.href.slice(1)));
    registrar(
      "7b",
      "Sin JS: los enlaces del menú siguen y son válidos",
      internos.length > 0 && conDestino.length > 0 ? "PASS" : "FAIL",
      `${enlaces.length} enlaces en la página; ${internos.length} internos (#...), ` +
        `${conDestino.length} con ancla existente en el HTML` +
        (sinDestino.length > 0
          ? `; ${sinDestino.length} sin ancla: ${sinDestino.map((e) => redactarUrl(e.href)).join(", ")}`
          : ""),
    );

    const cifrasVacias = cifras.filter((c) => c.valor === "" || c.valor === "0");
    const cifrasCorrectas = cifras.filter(
      (c) => c.valor !== "" && c.valor !== "0" && c.valor === c.esperado,
    );
    registrar(
      "7c",
      "Sin JS: los contadores muestran su valor final",
      cifras.length > 0 &&
        cifrasVacias.length === 0 &&
        cifrasCorrectas.length === cifras.length
        ? "PASS"
        : "FAIL",
      `${cifras.length} cifras en el HTML: ${cifras.map((c) => `${c.valor}`).join(", ")} ` +
        `(esperadas: ${cifras.map((c) => `${c.esperado}`).join(", ")})`,
    );

    console.log(
      "      · Sin JavaScript NO se comprueba: el chatbot, el formulario de la lista de espera, " +
        "el bloque de cupos y las pestañas comparativas: son islas `client:*` y sin JS no hay hidratación.",
    );
  } finally {
    await ctx.close();
  }
}

/* ───────────────────────── Secretos en el bundle ──────────────────── */

/**
 * 8. Escanea el bundle construido: ninguna variable que no sea `PUBLIC_*`
 * puede viajar con valor. Las `PUBLIC_*` sí: es lo que hacen por diseño, y
 * se documentan como dato.
 *
 * El resumen dice QUÉ fichero y QUÉ patrón, nunca el valor: un escáner que
 * imprime el secreto deja el secreto en la consola y en el informe.
 */
async function comprobarSecretos(directorio, etiqueta) {
  const { archivos, hallazgos, publics, noInspeccionados, binarios } =
    await escanearSecretos(directorio, RAIZ);

  registrar(
    "8",
    `Secretos en el bundle (${etiqueta})`,
    hallazgos.length === 0 && noInspeccionados.length === 0 ? "PASS" : "FAIL",
    resumenSecretos({ archivos, hallazgos, publics, noInspeccionados, binarios }),
  );

  return { hallazgos, publics, noInspeccionados, binarios };
}

/* ─────────────────────────── Capturas ────────────────────────────── */

async function comprobarCapturas(navegadorReal, url) {
  await fs.mkdir(DIR_CAPTURAS, { recursive: true });

  const casos = [
    { nombre: "escritorio", ancho: 1440, alto: 900 },
    { nombre: "movil", ancho: 390, alto: 844 },
  ];

  const rutas = [];
  const problemas = [];

  for (const caso of casos) {
    const ctx = await navegadorReal.newContext({
      viewport: { width: caso.ancho, height: caso.alto },
    });
    const erroresConsola = [];
    try {
      const pagina = await ctx.newPage();
      pagina.on("console", (mensaje) => {
        if (mensaje.type() === "error") erroresConsola.push(mensaje.text().slice(0, 160));
      });
      pagina.on("pageerror", (error) => {
        erroresConsola.push(String(error).slice(0, 160));
      });
      await pagina.goto(url, { waitUntil: "load" });
      await dormir(2200);
      const ruta = path.join(DIR_CAPTURAS, `landing-${caso.nombre}.png`);
      await pagina.screenshot({ path: ruta, fullPage: false });
      rutas.push(ruta);

      // La misma escena con el asistente abierto: evidencia del diálogo.
      try {
        const disparador = pagina.getByRole("button", {
          name: "Abrir el asistente de Next-IA",
        });
        await disparador.click({ timeout: 8000 });
        await pagina.waitForSelector('[role="dialog"]', { timeout: 8000 });
        await dormir(800);
        const rutaChat = path.join(DIR_CAPTURAS, `landing-${caso.nombre}-chatbot.png`);
        await pagina.screenshot({ path: rutaChat, fullPage: false });
        rutas.push(rutaChat);
      } catch (error) {
        problemas.push(
          `${caso.nombre}: el chatbot no abrió para la captura (${String(error).slice(0, 90)})`,
        );
      }

      if (erroresConsola.length > 0) {
        problemas.push(
          `${caso.nombre}: ${erroresConsola.length} errores de consola (${erroresConsola[0]})`,
        );
      }
    } finally {
      await ctx.close();
    }
  }

  registrar(
    "9",
    "Capturas de escritorio y móvil (tema oscuro, el único del producto)",
    problemas.length === 0 ? "PASS" : "FAIL",
    problemas.length === 0
      ? `${rutas.map((ruta) => path.relative(RAIZ, ruta)).join(", ")}`
      : `${problemas.join(" · ")} · ${rutas.map((ruta) => path.relative(RAIZ, ruta)).join(", ")}`,
  );

  return rutas;
}

/* ────────────────────────────── main ─────────────────────────────── */

async function main() {
  console.log("Verificación visual de la landing de Next-IA (Astro)\n");

  const modulo = await resolverPlaywright();
  if (modulo.error) {
    registrar(
      "0",
      "Playwright",
      "NO VERIFICABLE",
      `no se encontró un Playwright usable (${modulo.error})`,
    );
    console.log("\nResumen: 1 comprobación · 0 PASS · 0 FAIL · 1 NO VERIFICABLE");
    process.exitCode = 1;
    return;
  }
  console.log(`Navegador: ${modulo.origen}\n`);

  let navegadorReal = null;
  let servidor = null;
  let servidorConfigurado = null;
  const directoriosTemporales = [];

  try {
    navegadorReal = await modulo.cronologia.launch({
      executablePath: modulo.ejecutable,
      args: ["--no-sandbox", "--disable-dev-shm-usage"],
    });

    /* ── 1. Arranque ─────────────────────────────────────────────────── */
    const puerto = await elegirPuerto(PUERTO_BASE + (process.pid % 400));
    const arranque = Date.now();
    try {
      servidor = await arrancarServidor(puerto);
      comprobarArranque(servidor, Date.now() - arranque);
    } catch (error) {
      registrar(
        "1",
        "Arranque del servidor",
        "FAIL",
        String(error.message ?? error).slice(0, 300),
      );
      console.log("\nResumen: el servidor no arrancó; no se puede seguir.");
      process.exitCode = 1;
      return;
    }

    /* ── 2. Rendimiento ──────────────────────────────────────────────── */
    await comprobarRendimiento(navegadorReal, servidor.url);

    /* ── 3. Contraste ─────────────────────────────────────────────────── */
    await comprobarContrasteTokens();
    await comprobarContrasteNavegador(navegadorReal, servidor.url);

    /* ── 4. Red: caso sin configurar ─────────────────────────────────── */
    console.log(
      `      · Integraciones por diseño: el chatbot (${ENV_CHATBOT}) y el formulario ` +
        `(${ENV_API}) salen del origen cuando están configuradas. En este build no lo ` +
        `están: no puede haber ninguna petición externa.`,
    );
    await comprobarRed(navegadorReal, servidor.url, [], "build sin configurar", false);

    /* ── 5. WCAG ──────────────────────────────────────────────────────── */
    await comprobarWcag(navegadorReal, servidor.url);

    /* ── 6. Movement o reducido ──────────────────────────────────────── */
    await comprobarMovimientoReducido(navegadorReal, servidor.url);

    /* ── 7. Sin JavaScript ────────────────────────────────────────────── */
    await comprobarSinJs(navegadorReal, servidor.url);

    /* ── 8. Bundle y secretos ────────────────────────────────────────── */
    // El directorio de salida va dentro del proyecto: Astro mueve los
    // recursos con `rename`, y entre sistemas de archivos distintos falla.
    const binarioAstro = path.join(RAIZ, "node_modules", ".bin", "astro");
    const compilar = async (destino, variables) =>
      new Promise((resolver) => {
        const proceso = spawn(binarioAstro, ["build", "--outDir", destino], {
          cwd: RAIZ,
          stdio: ["ignore", "pipe", "pipe"],
          env: entornoDeCorrida(variables),
        });
        let salida = "";
        const acumular = (datos) => {
          salida += String(datos);
        };
        proceso.stdout.on("data", acumular);
        proceso.stderr.on("data", acumular);
        proceso.on("close", (codigo) => resolver({ codigo, salida }));
        proceso.on("error", (error) => resolver({ codigo: -1, salida: String(error) }));
      });

    const temporalPorDefecto = path.join(RAIZ, `.verif-build-${process.pid}-a`);
    directoriosTemporales.push(temporalPorDefecto);
    const compilacionPorDefecto = await compilar(temporalPorDefecto, {});
    if (compilacionPorDefecto.codigo === 0) {
      await comprobarSecretos(temporalPorDefecto, "build por defecto");
    } else {
      registrar(
        "8",
        "Secretos en el bundle (build por defecto)",
        "NO VERIFICABLE",
        `la compilación falló (código ${compilacionPorDefecto.codigo}): ${compilacionPorDefecto.salida.slice(-200)}`,
      );
    }

    const variables = {
      [ENV_CHATBOT]: URL_WEBHOOK_EJEMPLO,
      [ENV_API]: URL_API_EJEMPLO,
      [ENV_MODO_CHATBOT]: "n8n",
    };
    const temporalConfigurado = path.join(RAIZ, `.verif-build-${process.pid}-b`);
    directoriosTemporales.push(temporalConfigurado);
    const compilacionConfigurada = await compilar(temporalConfigurado, variables);
    if (compilacionConfigurada.codigo === 0) {
      await comprobarSecretos(temporalConfigurado, "build configurado");
    } else {
      registrar(
        "8b",
        "Secretos en el bundle (build configurado)",
        "NO VERIFICABLE",
        `la compilación con las variables configuradas falló (código ${compilacionConfigurada.codigo}): ${compilacionConfigurada.salida.slice(-200)}`,
      );
    }

    /* ── 4b. Red: caso configurado ───────────────────────────────────── */
    try {
      const puertoConfigurado = await elegirPuerto(
        PUERTO_BASE + 300 + (process.pid % 300),
      );
      servidorConfigurado = await arrancarServidor(puertoConfigurado, variables);
      const permitidos = [
        new URL(URL_WEBHOOK_EJEMPLO).origin,
        new URL(URL_API_EJEMPLO).origin,
      ];
      const https = permitidos.every((origen) => origen.startsWith("https://"));
      registrar(
        "4b",
        "Los destinos configurados son HTTPS",
        https ? "PASS" : "FAIL",
        `${ENV_CHATBOT}=${URL_WEBHOOK_EJEMPLO} · ${ENV_API}=${URL_API_EJEMPLO} · HTTPS: ${https}`,
      );
      await comprobarRed(
        navegadorReal,
        servidorConfigurado.url,
        permitidos,
        "build configurado",
        true,
      );
    } catch (error) {
      registrar(
        "4b",
        "Red · build configurado",
        "NO VERIFICABLE",
        `no se pudo arrancar el servidor con las variables configuradas: ${String(error.message ?? error).slice(0, 200)}`,
      );
    }

    /* ── 9. Capturas ──────────────────────────────────────────────────── */
    await comprobarCapturas(navegadorReal, servidor.url);
  } catch (error) {
    registrar(
      "X",
      "Ejecución del arnés",
      "FAIL",
      String(error?.stack ?? error).slice(0, 400),
    );
  } finally {
    await detenerServidor(servidorConfigurado);
    await detenerServidor(servidor);
    for (const directorio of directoriosTemporales) {
      await fs.rm(directorio, { recursive: true, force: true }).catch(() => null);
    }
    if (navegadorReal) await navegadorReal.close().catch(() => null);
  }

  const pass = contar("PASS");
  const fail = contar("FAIL");
  const noVerificables = contar("NO VERIFICABLE");
  console.log(
    `\nResumen: ${resultados.length} comprobaciones · ${pass} PASS · ${fail} FAIL · ${noVerificables} NO VERIFICABLE`,
  );
  if (fail > 0) {
    console.log("Fallas:");
    for (const resultado of resultados.filter((r) => r.estado === "FAIL")) {
      console.log(`  · [${resultado.id}] ${resultado.nombre} — ${resultado.detalle}`);
    }
  }
  process.exitCode = fail > 0 ? 1 : 0;
}

await main();
