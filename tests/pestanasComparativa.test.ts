/**
 * La comparativa «Antes vs. Después» no puede solapar sus pestañas con el panel.
 * Requiere Chromium local (CHROME_PATH o ~/.cache/ms-playwright) y levanta `astro dev`.
 * Bug: a 390 px las pestañas se parten en dos filas y la lista (alto fijo 32 px
 * por `group-data-horizontal/tabs:h-8`) no las contiene: el panel pisa la tercera.
 */
import { spawn, type ChildProcess } from "node:child_process";
import { createServer } from "node:net";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { chromium, type Page } from "playwright-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const PESTANAS = [
  { nombre: "Antes vs. Después", texto: /Visibilidad web/ },
  { nombre: "Cómo se mide", texto: /En el Audit: se inventarían/ },
  { nombre: "Qué no prometemos", texto: /No hay porcentajes/ },
] as const;
const ANCHOS = [320, 390, 768] as const;

function puertoLibre(): Promise<number> {
  return new Promise((resolve, reject) => {
    const s = createServer();
    s.once("error", reject);
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address() as { port: number };
      s.close(() => resolve(port));
    });
  });
}

function rutaChromium(): string {
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const propio = chromium.executablePath();
  if (existsSync(propio)) return propio;
  throw new Error("No hay Chromium: define CHROME_PATH");
}

let servidor: ChildProcess;
let base = "";
let navegador: Awaited<ReturnType<typeof chromium.launch>>;

beforeAll(async () => {
  const puerto = await puertoLibre();
  base = `http://127.0.0.1:${puerto}`;
  // El servidor de prueba NO puede heredar el entorno del runner de tests:
  // Astro 7 omite el middleware SSR si `process.env.VITEST` está definido
  // (astro/dist/vite-plugin-astro-server/plugin.js:39), y entonces el servidor
  // arranca pero responde 404 a toda página.
  const { VITEST: _vitestDelRunner, ...entornoSinVitest } = process.env;
  const entornoServidor = {
    ...entornoSinVitest,
    PUBLIC_N8N_CHAT_WEBHOOK_URL: "",
    PUBLIC_API_URL: "",
  };
  // `--ignore-lock` tampoco es opcional: Astro 7 detecta el entorno de agente y
  // manda el «dev server» a segundo plano, dejando un daemon que sobrevive al
  // test. Con `--ignore-lock` el servidor queda en primer plano (es lo que ya
  // hace `scripts/verificar-visual.mjs`) y no pisa el bloqueo de otro proceso.
  servidor = spawn("npx", ["astro", "dev", "--host", "127.0.0.1", "--port", String(puerto), "--ignore-lock"], {
    cwd: fileURLToPath(new URL("..", import.meta.url)),
    stdio: "ignore",
    env: entornoServidor,
    detached: true,
  });
  const limite = Date.now() + 90_000;
  for (;;) {
    try {
      if ((await fetch(base)).ok) break;
    } catch {
      /* aún no arranca */
    }
    if (Date.now() > limite) throw new Error("astro dev no arrancó");
    await new Promise((r) => setTimeout(r, 500));
  }
  navegador = await chromium.launch({ executablePath: rutaChromium() });
  // Calentamiento: la primera visita con React hace que Vite re-optimice dependencias y recargue.
  const ctx0 = await contextoLocal(390);
  try {
    const p0 = await ctx0.newPage();
    await p0.goto(base, { waitUntil: "load" });
    await p0.locator('#comparativa [data-slot="tabs-list"]').first().scrollIntoViewIfNeeded();
    await esperarHidratacion(p0);
  } finally {
    await ctx0.close();
  }
}, 180_000);

afterAll(async () => {
  await navegador?.close();
  if (servidor?.pid) {
    try {
      process.kill(-servidor.pid, "SIGTERM");
    } catch {
      /* ya terminó */
    }
  }
});

async function esperarHidratacion(p: Page) {
  await p.locator('#comparativa astro-island:has([data-slot="tabs-list"])').waitFor({ state: "attached", timeout: 15_000 });
  await p.waitForFunction(
    () => !document.querySelector('#comparativa astro-island:has([data-slot="tabs-list"])')?.hasAttribute("ssr"),
    undefined,
    { timeout: 15_000 },
  );
}

async function contextoLocal(ancho: number, extra: Record<string, unknown> = {}) {
  const ctx = await navegador.newContext({ viewport: { width: ancho, height: 844 }, ...extra });
  // Sin salida a la red: solo el origen del servidor de prueba.
  await ctx.route("**/*", (r) =>
    new URL(r.request().url()).origin === new URL(base).origin ? r.continue() : r.abort(),
  );
  return ctx;
}

type Caja = { x: number; y: number; width: number; height: number };
const inter = (a: Caja, b: Caja) =>
  Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));

for (const ancho of ANCHOS) {
    describe(`comparativa a ${ancho}px, modo oscuro`, () => {
      for (const pestana of PESTANAS) {
        it(`«${pestana.nombre}»: las pestañas y el panel no se solapan`, async () => {
          const ctx = await contextoLocal(ancho, { colorScheme: "dark", reducedMotion: "reduce" });
          const p = await ctx.newPage();
          try {
            await p.goto(base, { waitUntil: "load" });
            const lista = p.locator('#comparativa [data-slot="tabs-list"]').first();
            await lista.scrollIntoViewIfNeeded();
            await esperarHidratacion(p);
            const tab = lista.getByRole("tab", { name: pestana.nombre, exact: true });
            await tab.click();

            const panel = p.locator('#comparativa [role="tabpanel"]:not([hidden])').first();
            await expect.poll(() => panel.innerText(), { timeout: 5000 }).toMatch(pestana.texto);

            const cajaLista = (await lista.boundingBox())!;
            const cajaPanel = (await panel.boundingBox())!;
            const cajas: Caja[] = [];
            for (const t of await lista.getByRole("tab").all()) cajas.push((await t.boundingBox())!);
            expect(cajas).toHaveLength(3);

            // 1. Cada pestaña queda dentro de la lista (tolerancia de subpíxel).
            for (const c of cajas) {
              expect(c.y).toBeGreaterThanOrEqual(cajaLista.y - 0.5);
              expect(c.y + c.height).toBeLessThanOrEqual(cajaLista.y + cajaLista.height + 0.5);
              expect(c.x).toBeGreaterThanOrEqual(-0.5);
              expect(c.x + c.width).toBeLessThanOrEqual(ancho + 0.5);
            }
            // 2. Ninguna pestaña pisa al panel visible: el panel empieza bajo la lista.
            for (const c of cajas) expect(inter(c, cajaPanel)).toBe(0);
            expect(cajaPanel.y).toBeGreaterThanOrEqual(cajaLista.y + cajaLista.height - 0.5);
            // 3. Las pestañas no se pisan entre sí.
            for (let i = 0; i < cajas.length; i++)
              for (let j = i + 1; j < cajas.length; j++) expect(inter(cajas[i]!, cajas[j]!)).toBeLessThan(1);
            // 4. Área táctil mínima WCAG 2.2 (2.5.8): 24×24.
            for (const c of cajas) {
              expect(c.width).toBeGreaterThanOrEqual(24);
              expect(c.height).toBeGreaterThanOrEqual(24);
            }
            // 5. Sin desborde horizontal de la lista de pestañas (acotado a lo que el bug afecta).
            expect(await lista.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
          } finally {
            await ctx.close();
          }
        }, 60_000);
      }

      it("el foco por teclado es visible en la pestaña y no queda tapado", async () => {
        const ctx = await contextoLocal(ancho, { colorScheme: "dark", reducedMotion: "reduce" });
        const p = await ctx.newPage();
        try {
          await p.goto(base, { waitUntil: "load" });
          const lista = p.locator('#comparativa [data-slot="tabs-list"]').first();
          const primera = lista.getByRole("tab", { name: PESTANAS[0].nombre, exact: true });
          await primera.scrollIntoViewIfNeeded();
          await esperarHidratacion(p);
          await primera.focus();
          await p.keyboard.press("ArrowRight");
          // Radix mueve el foco dentro de un `setTimeout`: hay que esperar a que
          // aterrice antes de volver a pulsar, como haría una persona con el teclado.
          await expect
            .poll(() =>
              lista
                .getByRole("tab", { name: PESTANAS[1].nombre, exact: true })
                .evaluate((el) => el === document.activeElement),
            )
            .toBe(true);
          await p.keyboard.press("ArrowRight");
          const ultima = lista.getByRole("tab", { name: PESTANAS[2].nombre, exact: true });
          await expect.poll(() => ultima.evaluate((el) => el === document.activeElement)).toBe(true);
          const medir = () =>
            ultima.evaluate((el) => {
              const s = getComputedStyle(el);
              return { estilo: s.outlineStyle, ancho: parseFloat(s.outlineWidth), sombra: s.boxShadow };
            });
          const conFoco = await medir();
          await ultima.evaluate((el) => (el as HTMLElement).blur());
          const sinFoco = await medir();
          // El anillo de foco existe solo con foco: la sombra de la pestaña activa no cuenta.
          expect(conFoco.estilo).not.toBe("none");
          expect(conFoco.ancho).toBeGreaterThan(0);
          expect(`${conFoco.estilo}|${conFoco.ancho}|${conFoco.sombra}`).not.toBe(
            `${sinFoco.estilo}|${sinFoco.ancho}|${sinFoco.sombra}`,
          );
          await ultima.focus();
          await ultima.scrollIntoViewIfNeeded();
          await p.evaluate(() => window.scrollBy(0, -120)); // margen para la cabecera sticky
          const c = (await ultima.boundingBox())!;
          const arriba = await p.evaluate(
            ([x, y]) => document.elementFromPoint(x as number, y as number)?.closest('[role="tab"]')?.textContent,
            [c.x + c.width / 2, c.y + c.height / 2],
          );
          expect(arriba).toContain("Qué no prometemos");
          // Esta comprobación solo vigila que nada (p. ej. la cabecera sticky) tape la pestaña enfocada;
          // la regresión del solape la cubren los asertos 1 y 2 del otro `it`.
        } finally {
          await ctx.close();
        }
      }, 60_000);
    });
}

describe("modo oscuro", () => {
  it("la landing fuerza class=\"dark\" aunque el sistema pida claro (no hay tema claro)", async () => {
    const ctx = await contextoLocal(390, { colorScheme: "light" });
    const p = await ctx.newPage();
    try {
      await p.goto(base, { waitUntil: "load" });
      expect(await p.evaluate(() => document.documentElement.classList.contains("dark"))).toBe(true);
    } finally {
      await ctx.close();
    }
  }, 60_000);
});
