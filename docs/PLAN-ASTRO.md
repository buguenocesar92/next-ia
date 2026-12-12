# Plan — Landing comercial Next-IA (Astro)

Alcance: `astro-front/` únicamente. Encargo de producto (no viene de un plan sellado):
no se usa `claude-arquitecto.sh`. Idioma del contenido: español. Código, nombres y commits: inglés/español según
regla del proyecto.

## Reglas transversales del encargo

- Identidad literal: `Next-IA` (con guion, "IA" mayúscula) + sello `Powered by Hefesto`.
- Paleta obligatoria: fondo `#0F172A` · superficies `#1E293B` · acento energía `#F97316` · acento IA `#06B6D4` ·
  texto `#F8FAFC` · texto secundario `#94A3B8`.
- Honestidad comercial: distinguir **arquitectura** / **hoja de ruta** / **acceso anticipado (15 Cupos Fundadores)** /
  **operación por etapas**. Cero métricas inventadas, cero promesas que el código no sostenga.
- WCAG 2.2 AA, darkened real, sin peticiones a terceros, sin frameworks de UI.

## Tareas

### T1 · Scaffold Astro + Tailwind v4 + TS estricto
- `package.json`, `astro.config.mjs`, `tsconfig.json`, `tsconfig.typecheck.json`, `src/styles/global.css`.
- Criterio de aceptación: `npm run build` en 0 y `npm run typecheck` en 0.

### T2 · Layout base, identidad y paleta
- `src/layouts/BaseLayout.astro`, `src/components/Monograma.astro` (SVG en línea), `src/components/Encabezado.astro`,
  `src/components/PieDePagina.astro`.
- Criterio: skip link, `lang="es"`, `color-scheme: dark`, foco visible, sin scroll horizontal.

### T3 · Hero
- `src/components/Hero.astro`: monograma, H1 `Next-IA`, sello `Powered by Hefesto`, subtítulo PyME, CTA a whitelist
  y CTA al chatbot, retícula/luz sutiles en CSS (sin imágenes).
- Criterio: LCP sin peticiones de terceros; CTA del chatbot abre el panel.

### T4 · Arquitectura de 8 capas
- `src/data/capas.ts` + `src/components/Arquitectura.astro`.
- Criterio: las 8 capas cubren núcleo Rust+wasm, `services-rs`, `gateway-go`, Laravel+Filament 5, Python,
  Astro+React+Tauri v2, canales/correo y confianza (seguridad + conectividad abierta).

### T5 · Intake / Audit / Rescue / Transform
- `src/components/CicloMigracion.astro` + `src/data/ciclo.ts`.
- Criterio: las 4 etapas con su alcance exacto; Audit y Rescue declaran autorización previa y no exigencia de
  contraseñas maestras.

### T6 · Capacidades operativas
- `src/components/IAOperativa.astro`, `Facturacion.astro`, `Omnicanal.astro`, `CorreoCorporativo.astro`,
  `Conectividad.astro`, `Seguridad.astro`.
- Criterio: HITL explícito, DTE/cobros/pre-cálculo F29, webhooks firmados, DNS MX/SPF/DKIM/DMARC, MCP/REST/CLI,
  Ley 21.719 con RLS + Argon2id + AES-256-GCM + blind index + agilidad post-cuántica.

### T7 · Comparativa Antes vs. Después
- `src/components/AntesDespues.astro` + `src/data/comparativa.ts`.
- Criterio: cada fila dice **cómo se mide**; si no hay dato medido, se dice el criterio, no un número.

### T8 · 15 Cupos Fundadores + formulario whitelist
- `src/components/CuposFundadores.astro`, `src/scripts/whitelist.ts`.
- Criterio: validación en cliente con error **descrito en texto** (`aria-invalid` + `aria-describedby`),
  foco al primer error, estados *enviando / éxito / error* en región `role="status"`, envío simulado local
  (nunca a un sitio real), confirmación explícita.

### T9 · Chatbot
- `src/data/preguntas.ts` (preguntas + respuestas + matcher localizable), `src/lib/chatbotClient.ts`
  (modos `hardcoded` / `n8n` / `n8n_with_fallback`, timeout acotado, payload y contrato documentados),
  `src/components/Chatbot.astro`, `src/scripts/chatbot.ts`.
- Criterio: `role="dialog"` + `aria-modal` + nombre; foco entra al panel y vuelve al botón; `Esc` cierra;
  fondo `inert` con el overlay **fuera** del contenedor inert; `prefers-reduced-motion` respetado.

### T10 · Test del cliente del chatbot
- `tests/chatbotClient.test.ts` (Vitest).
- Criterio: 3 casos — modo `hardcoded` (sin red), modo `n8n` (payload y respuesta) y **fallback** con webhook que
  no responde.

### T11 · Contraste medido
- `scripts/contrast.mjs` + `docs/CONTRASTE.md`.
- Criterio: pares de la paleta con ratio WCAG 2.x calculado por herramienta; texto ≥ 4.5:1, UI ≥ 3:1.

### T12 · Verificación visual en navegador real
- Playwright: capturas en claro y oscuro, chatbot abierto con foco dentro, formulario con errores, móvil 390×844
  sin scroll horizontal.
- Criterio: capturas en `~/Dev/reports/personal/capturas/next-ia-*`.

### T13 · Cierre
- `README.md` del front con stack, scripts, contrato del chatbot, modo por defecto y limitaciones.
- Criterio: `npm run build` + `npm run typecheck` + `npm test` en 0 en el commit final.

## Fuera de alcance

- Panel Filament (`filament-admin/`), backend, envío real del formulario a la whitelist, despliegue, push/PR/merge.
- Métricas de ahorro de horas sin medición: la comparativa explica el criterio de medición, no el resultado.
- Fuentes de terceros, analytics, cookies de terceros, CDN externo.

---

# Ampliación del encargo (César: «que sea espectacular»)

Sin romper lo anterior: WCAG 2.2 AA, rendimiento y cero peticiones a terceros
siguen siendo la ley. Los assets se **generan en este host** (ffmpeg +
ImageMagick + numpy); ninguna API externa.

### T14 · Assets locales generados aquí
- `scripts/generar-video.py`: loop de 8 s con numpy → ffmpeg (H.264 + VP9) y
  póster con ImageMagick. `public/video/`.
- `scripts/og.html` → `public/og-image.png` (1200×630) renderizado con el
  Chromium local. `public/favicon.svg` con el monograma.
- SVG vectoriales en línea para las 8 capas; `width`/`height` y `aspect-ratio`
  en todo.
- Criterio: `npm run build` en 0, loop < 2 MB, cero peticiones a terceros.

### T15 · GSAP + ScrollTrigger
- Entrada del hero, revelado por scroll de secciones y capas, contadores
  animados y transiciones de tarjetas.
- `import()` dinámico, `gsap.context()` con cleanup, sólo `transform`/`opacity`.
- Bajo `prefers-reduced-motion`: nada se importa y todo se ve estático.
- Red de seguridad: si el foco llega por teclado a un bloque no revelado, o si
  el trigger no dispara, el bloque se muestra. El contenido nunca depende de
  una animación para existir.
- Criterio: GSAP fuera del bundle inicial; LCP sin esperar a la animación.

### T16 · Escena Three.js
- Una escena: la frontera políglota (núcleo + 5 lenguajes).
- `import()` dinámico tras `load`; sólo si hay WebGL y sin ahorro de energía;
  `requestAnimationFrame` pausado con la pestaña oculta; `devicePixelRatio` ≤ 2.
- Fallback: SVG estático equivalente, siempre en el DOM.
- Criterio: `aria-hidden` en el canvas y la misma información en texto.

### T17 · Acciones reactivas al mouse
- Botones magnéticos, tilt de tarjetas, parallax y cursor propio.
- Desactivadas en `pointer: coarse` y con `prefers-reduced-motion`.
- Criterio: teclado y móvil obtienen todo el contenido y todas las acciones.

### T18 · Tailwind v4 + shadcn por CLI
- Tokens en CSS (`@theme`), sin `tailwind.config.js`.
- Componentes generados con el CLI oficial (`--template astro --base radix`).
- Criterio: los componentes se llevan la marca de Next-IA por tokens, no por
  color literal.

### T19 · Verificación visual y cierre
- Capturas en claro y oscuro, con la animación en curso, la escena 3D, el
  chatbot con el foco dentro, el formulario con errores y móvil 390×844.
- Si una captura delata un defecto, se corrige y se vuelve a capturar.
- Marcador de cierre en `~/Dev/reports/next-ia-astro.done`.
