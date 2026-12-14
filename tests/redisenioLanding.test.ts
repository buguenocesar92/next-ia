/**
 * Rediseño de la landing (artifact «Next-IA · landing rediseño», decisión de César, 14-dic-2026).
 *
 * Lee el BUILD (`dist/`): antes hay que correr `npm run build` sin PUBLIC_SITE_URL.
 * Fija dos cosas:
 *   1) que no se pierde nada de lo que ya está en producción (textos, canonical, Instagram, 15 cupos
 *      y todo el contenido que sale de `src/data/`);
 *   2) que la página trae la estructura y la tipografía del diseño, sin recursos de terceros.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { CAPAS, ETIQUETAS_ESTADO } from "../src/data/capas";
import { CICLO } from "../src/data/ciclo";
import { CIFRAS_DESTACADAS, COMPARATIVA } from "../src/data/comparativa";
import {
  CONECTIVIDAD,
  CORREO_CORPORATIVO,
  FACTURACION,
  IA_OPERATIVA,
  OMNICANAL,
  SEGURIDAD,
} from "../src/data/capacidades";

const RAIZ = resolve(fileURLToPath(new URL("..", import.meta.url)));
const DIST = resolve(RAIZ, "dist");
const INDICE = resolve(DIST, "index.html");

if (!existsSync(INDICE)) {
  throw new Error("Falta dist/index.html: correr `npm run build` antes de este test.");
}

const html = readFileSync(INDICE, "utf8");

const decodificar = (s: string): string =>
  s
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

const normalizar = (s: string): string => s.replace(/[\s\u00a0]+/g, " ").trim();

function textoVisible(fragmento: string): string {
  return normalizar(
    decodificar(
      fragmento
        .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
        .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
        .replace(/<!--[\s\S]*?-->/g, " ")
        .replace(/<[^>]+>/g, " "),
    ),
  );
}

const texto = textoVisible(html);

/** Devuelve el HTML de la sección con ese id (de su `<section` a su `</section>`). */
function seccion(id: string): string {
  const inicio = html.search(new RegExp(`<section\\b[^>]*\\bid="${id}"`));
  expect(inicio, `no existe <section id="${id}">`).toBeGreaterThanOrEqual(0);
  let profundidad = 0;
  const re = /<section\b|<\/section>/g;
  re.lastIndex = inicio;
  for (let m = re.exec(html); m; m = re.exec(html)) {
    profundidad += m[0] === "</section>" ? -1 : 1;
    if (profundidad === 0) return html.slice(inicio, m.index + m[0].length);
  }
  throw new Error(`<section id="${id}"> no se cierra`);
}

/** Frases que hoy están en producción y no pueden desaparecer. */
const FRASES_PRODUCCION = [
  "Saltar al contenido principal",
  "Powered by Hefesto",
  "Arquitectura",
  "Método",
  "Antes vs. Después",
  "Seguridad",
  "Solicitar un cupo",
  "Quiero un cupo fundador",
  "Hablar con el asistente",
  "De PyME a empresa sin fricción: un solo núcleo operativo con IA nativa",
  "privacidad por diseño (Ley 21.719)",
  "Sin compromiso y sin llamadas de venta: primero levantamos tu proceso y te decimos si Next-IA te sirve.",
  "No hay porcentajes de ahorro ni plazos publicados.",
  "Ocho capas, una sola frontera",
  "Seis capas de código y dos de confianza.",
  "Un solo núcleo, cinco idiomas alrededor",
  "Cada lenguaje habla con el núcleo por contratos explícitos",
  "Intake, Audit, Rescue, Transform",
  "No se vende una plataforma. Se construye sobre la tuya.",
  "La plataforma entra por el Intake y se arma alrededor de eso.",
  "Ver las cuatro etapas",
  "Qué cambia, y cómo lo comprobamos",
  "Cómo se mide",
  "Qué no prometemos",
  "15 Cupos Fundadores",
  "Implementación asistida",
  "Tarifa congelada",
  "Acceso directo al equipo de arquitectura",
  "Auditoría inicial de procesos",
  "diagnóstico de 15 minutos",
  "Estado de la lista",
  "Confirmados",
  "Disponibles",
  "Inscripciones pronto",
  "Esta página todavía no recibe solicitudes.",
  "@next_ia.cl",
  "(se abre en una pestaña nueva)",
  "Arquitectura de 8 capas",
  "IA con aprobación humana",
  "Facturación y cobros",
  "Seguridad y Ley 21.719",
  "MCP, APIs y CLI",
  "Lista de espera",
  "Comparativa",
  "Next-IA es un proyecto de Hefesto.",
  "no carga recursos de terceros",
  "Las inscripciones desde esta página abren pronto.",
];

const BLOQUES = [IA_OPERATIVA, FACTURACION, OMNICANAL, CORREO_CORPORATIVO, CONECTIVIDAD, SEGURIDAD];

describe("rediseño · no se pierde nada de producción", () => {
  it("las frases vigentes de producción siguen en la página", () => {
    const faltan = FRASES_PRODUCCION.filter((f) => !texto.includes(normalizar(f)));
    expect(faltan, "frases de producción que desaparecieron").toEqual([]);
  });

  it("todo el contenido de src/data sigue visible", () => {
    const esperadas: string[] = [];
    for (const capa of CAPAS) {
      esperadas.push(capa.nombre, capa.resumen, capa.detalle, ETIQUETAS_ESTADO[capa.estado], ...capa.stack);
    }
    for (const etapa of CICLO) {
      esperadas.push(etapa.nombre, etapa.etiqueta, etapa.resumen, etapa.garantia, ...etapa.pasos);
    }
    for (const bloque of BLOQUES) {
      esperadas.push(bloque.eyebrow, bloque.titulo, bloque.resumen, bloque.limite);
      for (const punto of bloque.puntos) esperadas.push(punto.titulo, punto.detalle);
    }
    for (const fila of COMPARATIVA) esperadas.push(fila.dimension, fila.antes, fila.despues);
    for (const cifra of CIFRAS_DESTACADAS) esperadas.push(String(cifra.valor), cifra.etiqueta, cifra.detalle);
    const faltan = esperadas.filter((f) => !texto.includes(normalizar(f)));
    expect(faltan, "contenido de src/data que ya no se ve").toEqual([]);
  });

  it("canonical, meta descripción e Instagram quedan como en producción", () => {
    expect(html).toContain('<link rel="canonical" href="https://next.hefesto-studio.cl/">');
    const meta = html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? "";
    expect(decodificar(meta)).toContain("De PyME a empresa sin fricción");
    expect(decodificar(meta)).toContain("15 Cupos Fundadores");
    const enlaces = [...html.matchAll(/<a\b[^>]*>/g)].map((m) => m[0]);
    const insta = enlaces.filter((a) => a.includes('href="https://www.instagram.com/next_ia.cl/"'));
    expect(insta.length, "falta el enlace al perfil de Instagram").toBeGreaterThan(0);
    for (const a of insta) {
      expect(a).toContain('target="_blank"');
      expect(a).toContain('rel="noopener noreferrer"');
    }
    expect(html).not.toContain("@nextia.cl");
    expect(html).not.toContain("instagram.com/nextia.cl");
  });

  it("sin backend de inscripciones no hay formulario en la página", () => {
    expect(seccion("cupos")).not.toMatch(/<form\b/);
  });
});

describe("rediseño · estructura del diseño", () => {
  it("un solo h1 y dice Next-IA", () => {
    const h1s = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/g)];
    expect(h1s).toHaveLength(1);
    const [primero] = h1s;
    expect(primero).toBeDefined();
    expect(textoVisible(primero?.[1] ?? "").replace(/\u2011/g, "-")).toBe("Next-IA");
  });

  it("franja de marca de cinco bandas con los colores del diseño, en orden", () => {
    const franjas = [...html.matchAll(/<div\b[^>]*aria-hidden="true"[^>]*>\s*(?:<i\b[^>]*>\s*<\/i>\s*){5}<\/div>/g)].map(
      (m) => m[0].toUpperCase(),
    );
    expect(franjas.length, "no hay franja de cinco bandas").toBeGreaterThanOrEqual(2);
    for (const franja of franjas) {
      const pos = ["#F97316", "#FDBA74", "#06B6D4", "#0E7490", "#64748B"].map((c) => franja.indexOf(c));
      expect(pos.every((p) => p >= 0), "falta un color de la franja").toBe(true);
      expect([...pos].sort((a, b) => a - b)).toEqual(pos);
    }
  });

  it("cabecera: navegación de secciones y menú móvil con aria-expanded y aria-controls válido", () => {
    const cabecera = html.match(/<header\b[\s\S]*?<\/header>/)?.[0] ?? "";
    expect(cabecera).toMatch(/<nav\b[^>]*aria-label="Secciones"/);
    for (const destino of ["#arquitectura", "#metodo", "#comparativa", "#seguridad"]) {
      expect(cabecera).toContain(`href="${destino}"`);
    }
    const boton = cabecera.match(/<button\b[^>]*aria-expanded="false"[^>]*>/)?.[0] ?? "";
    expect(boton, "falta el botón del menú móvil").not.toBe("");
    expect(boton).toMatch(/aria-label="[^"]+"/);
    const controla = boton.match(/aria-controls="([^"]+)"/)?.[1] ?? "";
    expect(controla, "el botón del menú no tiene aria-controls").not.toBe("");
    expect(html).toContain(`id="${controla}"`);
  });

  it("hero: insignia, propuesta, figura con el vídeo del núcleo, pie y botón de pausa", () => {
    const hero = seccion("hero");
    expect(textoVisible(hero)).toContain("Acceso anticipado: 15 cupos fundadores");
    expect(textoVisible(hero)).toContain("De PyME a empresa sin fricción");
    const figura = [...hero.matchAll(/<figure\b[\s\S]*?<\/figure>/g)].map((m) => m[0]).find((f) => f.includes("hero-loop"));
    expect(figura, "el vídeo del hero no está dentro de una <figure>").toBeTruthy();
    const f = figura ?? "";
    expect(f).toMatch(/<video\b[^>]*\bposter="[^"]+"/);
    expect(f).toMatch(/<video\b[^>]*\bpreload="none"/);
    expect(f).toMatch(/<video\b[^>]*\bwidth="\d+"[^>]*\bheight="\d+"|<video\b[^>]*\bheight="\d+"[^>]*\bwidth="\d+"/);
    const pie = textoVisible(f.match(/<figcaption\b[\s\S]*?<\/figcaption>/)?.[0] ?? "");
    expect(pie).toContain("Capa 05 · Núcleo");
    expect(pie).toContain("Rust, WebAssembly y FFI");
    expect(f).toMatch(/<button\b[^>]*data-pausa-video/);
    const boton = f.match(/<button\b[^>]*data-pausa-video[^>]*>/)?.[0] ?? "";
    expect(boton).toContain('aria-pressed="false"');
    const video = f.match(/<video\b[^>]*\bid="([^"]+)"/)?.[1] ?? "";
    expect(boton).toContain(`aria-controls="${video}"`);
  });

  it("hero: las cuatro cifras en una lista de definiciones", () => {
    const listas = [...seccion("hero").matchAll(/<dl\b[\s\S]*?<\/dl>/g)].map((m) => textoVisible(m[0]));
    const conCifras = listas.find((l) => CIFRAS_DESTACADAS.every((c) => l.includes(c.etiqueta)));
    expect(conCifras, "las cifras no están en un <dl> del hero").toBeTruthy();
  });

  it("arquitectura: tabla con caption, cuatro columnas, ocho filas y leyenda de estados", () => {
    const arq = seccion("arquitectura");
    const tabla = arq.match(/<table\b[\s\S]*?<\/table>/)?.[0] ?? "";
    expect(tabla).toMatch(/<caption\b/);
    expect((tabla.match(/<th\b[^>]*scope="col"/g) ?? []).length).toBe(4);
    expect((tabla.match(/<th\b[^>]*scope="row"/g) ?? []).length).toBe(8);
    const leyenda = arq.match(/<ul\b[^>]*aria-label="[^"]*estado[^"]*"[\s\S]*?<\/ul>/i)?.[0] ?? "";
    for (const estado of Object.values(ETIQUETAS_ESTADO)) expect(textoVisible(leyenda)).toContain(estado);
  });

  it("método: lista ordenada de cuatro etapas, cada una con su garantía", () => {
    const metodo = seccion("metodo");
    expect(metodo).toMatch(/<ol\b/);
    expect((textoVisible(metodo).match(/Garantía:/g) ?? []).length).toBeGreaterThanOrEqual(4);
  });

  it("capacidades: una sección con seis artículos, uno por bloque, con su id", () => {
    const cap = seccion("capacidades");
    expect((cap.match(/<article\b/g) ?? []).length).toBe(6);
    for (const bloque of BLOQUES) expect(cap).toMatch(new RegExp(`<article\\b[^>]*\\bid="${bloque.id}"`));
  });

  it("proceso: banda naranja con los dos llamados", () => {
    const proceso = seccion("proceso");
    const apertura = proceso.match(/<section\b[^>]*>/)?.[0] ?? "";
    expect(apertura).toMatch(/\bbg-hf-accent\b/);
    expect(proceso).toContain('href="#metodo"');
    expect(proceso).toContain('href="#cupos"');
  });

  it("comparativa y cupos conservan su forma", () => {
    expect(seccion("comparativa")).toMatch(/role="tablist"/);
    const h2 = textoVisible(seccion("cupos").match(/<h2\b[\s\S]*?<\/h2>/)?.[0] ?? "");
    expect(h2).toBe("15 Cupos Fundadores");
  });

  it("toda ancla interna apunta a un id que existe", () => {
    const anclas = [...new Set([...html.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]))];
    const rotas = anclas.filter((a) => !html.includes(`id="${a}"`));
    expect(rotas, "anclas sin destino").toEqual([]);
  });
});

describe("rediseño · tipografía del diseño, autoalojada", () => {
  const css = readdirSync(resolve(DIST, "_astro"))
    .filter((f) => f.endsWith(".css"))
    .map((f) => readFileSync(resolve(DIST, "_astro", f), "utf8"))
    .join("\n");

  it("el CSS declara Bricolage Grotesque, DM Sans y DM Mono", () => {
    for (const familia of ["Bricolage Grotesque Variable", "DM Sans Variable", "DM Mono"]) {
      expect(css, `falta @font-face de ${familia}`).toMatch(
        new RegExp(`@font-face\\s*{[^}]*font-family:\\s*["']?${familia}["']?`),
      );
    }
    const fuente = readFileSync(resolve(RAIZ, "src/styles/global.css"), "utf8");
    expect(fuente).toMatch(/--hf-font-display:\s*"Bricolage Grotesque Variable"/);
    expect(fuente).toMatch(/--hf-font-sans:\s*"DM Sans Variable"/);
    expect(fuente).toMatch(/--hf-font-mono:\s*"DM Mono"/);
  });

  it("las fuentes se sirven desde el propio sitio y no hay CDN de fuentes", () => {
    const urls = [...css.matchAll(/@font-face\s*{[^}]*}/g)].flatMap((m) =>
      [...m[0].matchAll(/url\(([^)]+)\)/g)].map((u) => u[1] ?? ""),
    );
    expect(urls.length).toBeGreaterThan(0);
    expect(urls.filter((u) => /^["']?(https?:)?\/\//.test(u)), "fuente servida desde otro origen").toEqual([]);
    const todo = [html, css].join("\n");
    expect(todo).not.toMatch(/fonts\.googleapis\.com|fonts\.gstatic\.com/);
  });
});
