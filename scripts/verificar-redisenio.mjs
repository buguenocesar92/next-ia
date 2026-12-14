#!/usr/bin/env node
/**
 * Verificación visual del rediseño de la landing (artifact «Next-IA · landing rediseño», 14-dic-2026).
 *
 * Uso: node scripts/verificar-redisenio.mjs <url|dist> <carpeta-capturas>
 *   · Si el primer argumento es una carpeta (p. ej. `dist`), la sirve en un puerto libre de 127.0.0.1.
 *   · Si es una URL https, mide esa URL (producción).
 *
 * Mide, en escritorio (1440×900) y móvil (390×844), con esquema claro y oscuro:
 *   1. Red: ninguna petición fuera del propio origen (sin CDN ni fuentes de terceros).
 *   2. Sin desborde horizontal.
 *   3. Tipografía: el h1 usa Bricolage Grotesque y el cuerpo DM Sans, cargadas de verdad.
 *   4. Textos de producción visibles.
 *   5. Contraste WCAG 2.2 AA de cada texto contra su fondo compuesto (4,5:1; 3:1 si es grande).
 *   6. Foco visible al tabular.
 *   7. Área táctil mínima de 24×24 en enlaces y botones que no van dentro de un párrafo.
 *   8. Menú: en móvil se abre, muestra las secciones y se cierra con Esc devolviendo el foco;
 *      en escritorio las secciones se ven sin abrir nada.
 *   9. El sitio es oscuro por diseño: el fondo es el mismo en claro y en oscuro (no queda a medias).
 *  10. Movimiento reducido: todo el contenido visible sin desplazarse.
 * Y deja una captura de página completa por combinación en <carpeta-capturas>.
 * Sale 0 si todo pasa, 1 si algo falla, 2 si no puede medir.
 */
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { chromium } from "playwright";

const [, , objetivo, carpeta] = process.argv;
if (!objetivo || !carpeta) {
  console.error("uso: node scripts/verificar-redisenio.mjs <url|dist> <carpeta-capturas>");
  process.exit(2);
}
mkdirSync(carpeta, { recursive: true });

const TIPOS = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".json": "application/json",
  ".ico": "image/x-icon",
  ".txt": "text/plain",
  ".xml": "application/xml",
};

async function servir(raiz) {
  const base = path.resolve(raiz);
  const servidor = createServer((req, res) => {
    let ruta;
    try {
      ruta = decodeURIComponent(new URL(req.url, "http://x").pathname);
    } catch {
      res.writeHead(400).end();
      return;
    }
    let archivo = path.resolve(base, "." + ruta);
    if (archivo !== base && !archivo.startsWith(base + path.sep)) {
      res.writeHead(403).end();
      return;
    }
    if (existsSync(archivo) && statSync(archivo).isDirectory()) archivo = path.join(archivo, "index.html");
    if (!existsSync(archivo)) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { "content-type": TIPOS[path.extname(archivo)] ?? "application/octet-stream" });
    res.end(readFileSync(archivo));
  });
  await new Promise((ok) => servidor.listen(0, "127.0.0.1", ok));
  return { servidor, url: `http://127.0.0.1:${servidor.address().port}/` };
}

const TEXTOS = ["De PyME a empresa sin fricción", "Inscripciones pronto", "15 Cupos Fundadores", "@next_ia.cl"];
const VISTAS = [
  { nombre: "escritorio", width: 1440, height: 900 },
  { nombre: "movil", width: 390, height: 844 },
];

let fallos = 0;
const informe = (ok, que, detalle = "") => {
  if (!ok) fallos += 1;
  console.log(`${ok ? "PASS" : "FAIL"} ${que}${detalle ? ` · ${detalle}` : ""}`);
};

/** Se ejecuta en la página: contraste de cada texto contra su fondo compuesto. */
function medirContraste() {
  const rgba = (c) => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const sobre = (arriba, abajo) => ({
    r: arriba.r * arriba.a + abajo.r * (1 - arriba.a),
    g: arriba.g * arriba.a + abajo.g * (1 - arriba.a),
    b: arriba.b * arriba.a + abajo.b * (1 - arriba.a),
    a: 1,
  });
  const lum = ({ r, g, b }) => {
    const f = (v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const razon = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
    return (x + 0.05) / (y + 0.05);
  };
  const fondo = (el) => {
    const capas = [];
    for (let n = el; n; n = n.parentElement) {
      const c = rgba(getComputedStyle(n).backgroundColor);
      if (c && c.a > 0) {
        capas.push(c);
        if (c.a >= 1) break;
      }
    }
    let total = rgba(getComputedStyle(document.body).backgroundColor) ?? { r: 255, g: 255, b: 255, a: 1 };
    if (total.a < 1) total = sobre(total, { r: 255, g: 255, b: 255, a: 1 });
    for (const c of capas.reverse()) total = sobre(c, total);
    return total;
  };
  const visible = (el) => {
    for (let n = el; n; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) === 0) return false;
    }
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  };
  const malos = [];
  for (const el of document.querySelectorAll("body *")) {
    if (["SCRIPT", "STYLE", "SVG", "PATH", "VIDEO", "CANVAS", "NOSCRIPT"].includes(el.tagName.toUpperCase())) continue;
    const propio = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 0);
    if (!propio || !visible(el)) continue;
    const s = getComputedStyle(el);
    const color = rgba(s.color);
    if (!color) continue;
    const bajo = fondo(el);
    const valor = razon(color.a < 1 ? sobre(color, bajo) : color, bajo);
    const px = parseFloat(s.fontSize);
    const grande = px >= 24 || (px >= 18.66 && Number(s.fontWeight) >= 700);
    const minimo = grande ? 3 : 4.5;
    if (valor < minimo) {
      malos.push(`${el.tagName.toLowerCase()} «${el.textContent.trim().slice(0, 40)}» ${valor.toFixed(2)}:1 < ${minimo}`);
    }
  }
  return malos;
}

async function bajarYSubir(pagina) {
  await pagina.evaluate(async () => {
    const paso = 600;
    for (let y = 0; y < document.documentElement.scrollHeight; y += paso) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 120));
    }
    window.scrollTo(0, 0);
  });
  await pagina.waitForTimeout(1500);
}

async function main() {
  let servidor = null;
  let url = objetivo;
  if (!/^https?:\/\//.test(objetivo)) {
    if (!existsSync(path.join(objetivo, "index.html"))) {
      console.error(`no existe ${objetivo}/index.html: correr npm run build`);
      process.exit(2);
    }
    ({ servidor, url } = await servir(objetivo));
  }
  const origen = new URL(url).origin;
  const navegador = await chromium.launch();
  const fondos = {};
  try {
    for (const vista of VISTAS) {
      for (const esquema of ["light", "dark"]) {
        const combo = `${vista.nombre}-${esquema === "light" ? "claro" : "oscuro"}`;
        const contexto = await navegador.newContext({
          viewport: { width: vista.width, height: vista.height },
          colorScheme: esquema,
          reducedMotion: "no-preference",
        });
        const pagina = await contexto.newPage();
        const externas = [];
        pagina.on("request", (req) => {
          const u = req.url();
          if (/^(data|blob):/.test(u)) return;
          if (new URL(u).origin !== origen) externas.push(u);
        });
        await pagina.goto(url, { waitUntil: "networkidle" });
        await pagina.evaluate(() => document.fonts.ready);
        await bajarYSubir(pagina);

        informe(externas.length === 0, `${combo} red solo al propio origen`, externas.slice(0, 3).join(" "));

        const ancho = await pagina.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
        informe(ancho[0] <= ancho[1], `${combo} sin desborde horizontal`, `${ancho[0]} <= ${ancho[1]}`);

        const tipo = await pagina.evaluate(() => ({
          h1: getComputedStyle(document.querySelector("h1")).fontFamily,
          cuerpo: getComputedStyle(document.body).fontFamily,
          display: document.fonts.check('800 64px "Bricolage Grotesque Variable"'),
          sans: document.fonts.check('400 16px "DM Sans Variable"'),
          cargadas: [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family),
        }));
        informe(/Bricolage Grotesque/.test(tipo.h1), `${combo} h1 en Bricolage Grotesque`, tipo.h1);
        informe(/DM Sans/.test(tipo.cuerpo), `${combo} cuerpo en DM Sans`, tipo.cuerpo);
        informe(
          tipo.cargadas.some((f) => /Bricolage/.test(f)) && tipo.cargadas.some((f) => /DM Sans/.test(f)),
          `${combo} fuentes del diseño cargadas`,
          [...new Set(tipo.cargadas)].join(", "),
        );

        const cuerpo = await pagina.evaluate(() => document.body.innerText.replace(/\s+/g, " "));
        const faltan = TEXTOS.filter((t) => !cuerpo.includes(t));
        informe(faltan.length === 0, `${combo} textos de producción visibles`, faltan.join(" | "));

        const contraste = await pagina.evaluate(medirContraste);
        informe(contraste.length === 0, `${combo} contraste AA`, contraste.slice(0, 6).join(" ; "));

        await pagina.evaluate(() => window.scrollTo(0, 0));
        await pagina.keyboard.press("Tab");
        const foco1 = await pagina.evaluate(() => {
          const el = document.activeElement;
          const s = getComputedStyle(el);
          return { texto: el.textContent.trim(), estilo: s.outlineStyle, ancho: parseFloat(s.outlineWidth), sombra: s.boxShadow };
        });
        informe(
          foco1.texto === "Saltar al contenido principal" &&
            ((foco1.estilo !== "none" && foco1.ancho >= 2) || foco1.sombra !== "none"),
          `${combo} foco visible en el primer Tab`,
          JSON.stringify(foco1),
        );
        await pagina.keyboard.press("Tab");
        const foco2 = await pagina.evaluate(() => {
          const s = getComputedStyle(document.activeElement);
          return { estilo: s.outlineStyle, ancho: parseFloat(s.outlineWidth), sombra: s.boxShadow };
        });
        informe(
          (foco2.estilo !== "none" && foco2.ancho >= 2) || foco2.sombra !== "none",
          `${combo} foco visible en el segundo Tab`,
          JSON.stringify(foco2),
        );

        const chicos = await pagina.evaluate(() =>
          [...document.querySelectorAll("a, button")]
            .filter((el) => {
              const r = el.getBoundingClientRect();
              const s = getComputedStyle(el);
              return r.width > 1 && r.height > 1 && s.visibility !== "hidden" && !el.closest("p") && !el.classList.contains("skip-link");
            })
            .filter((el) => {
              const r = el.getBoundingClientRect();
              return r.width < 24 || r.height < 24;
            })
            .map((el) => `${el.tagName.toLowerCase()} «${el.textContent.trim().slice(0, 30)}»`),
        );
        informe(chicos.length === 0, `${combo} área táctil >= 24×24`, chicos.slice(0, 5).join(" ; "));

        const nav = 'header nav[aria-label="Secciones"] a[href="#arquitectura"]';
        if (vista.nombre === "movil") {
          const boton = pagina.locator("header button[aria-controls][aria-expanded]");
          if ((await boton.count()) !== 1) {
            informe(false, `${combo} menú móvil abre, muestra secciones y cierra con Esc`, "no hay un único botón de menú en la cabecera");
          } else {
          const antes = await pagina.locator(nav).first().isVisible();
          await boton.click();
          const abierto = await boton.getAttribute("aria-expanded");
          const ahora = await pagina.locator(`#${await boton.getAttribute("aria-controls")} a[href="#arquitectura"]`).isVisible();
          await pagina.keyboard.press("Escape");
          const cerrado = await boton.getAttribute("aria-expanded");
          const devuelto = await boton.evaluate((b) => document.activeElement === b);
          informe(
            !antes && abierto === "true" && ahora && cerrado === "false" && devuelto,
            `${combo} menú móvil abre, muestra secciones y cierra con Esc`,
            JSON.stringify({ antes, abierto, ahora, cerrado, devuelto }),
          );
          }
        } else {
          informe(await pagina.locator(nav).first().isVisible(), `${combo} secciones visibles en la cabecera`);
        }

        fondos[`${vista.nombre}-${esquema}`] = await pagina.evaluate(() => getComputedStyle(document.body).backgroundColor);
        await pagina.screenshot({ path: path.join(carpeta, `${combo}.png`), fullPage: true });
        console.log(`CAPTURA ${path.join(carpeta, `${combo}.png`)}`);
        await contexto.close();
      }
      informe(
        fondos[`${vista.nombre}-light`] === fondos[`${vista.nombre}-dark`],
        `${vista.nombre} mismo fondo en claro y oscuro (sitio oscuro por diseño)`,
        `${fondos[`${vista.nombre}-light`]} / ${fondos[`${vista.nombre}-dark`]}`,
      );
    }

    const reducido = await navegador.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    const pr = await reducido.newPage();
    await pr.goto(url, { waitUntil: "networkidle" });
    await pr.waitForTimeout(800);
    const ocultos = await pr.evaluate(() =>
      [...document.querySelectorAll("[data-reveal], [data-hero]")].filter((el) => Number(getComputedStyle(el).opacity) < 1).length,
    );
    informe(ocultos === 0, "movimiento reducido: nada queda oculto", `${ocultos} ocultos`);
    await reducido.close();
  } finally {
    await navegador.close();
    if (servidor) servidor.close();
  }
  console.log(fallos === 0 ? "RESULTADO: OK" : `RESULTADO: ${fallos} FALLOS`);
  process.exit(fallos === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});
