# Next-IA — landing (Astro)

Landing comercial de **Next-IA (Powered by Hefesto)**. Sitio estático: sin
servidor, sin render en runtime y **sin peticiones a terceros** (ni fuentes
externas, ni analítica, ni CDN). Todo lo que se descarga sale de este mismo
dominio.

## Stack

| Qué | Versión | Por qué |
| --- | --- | --- |
| Astro | 7.4 | HTML/CSS por defecto, islas sólo donde hacen falta |
| React | 19 | Runtime de las tres islas (chatbot, formulario, comparativa) |
| Tailwind CSS | 4.3 | Tokens en CSS (`@theme`), sin `tailwind.config.js` |
| shadcn/ui (Radix) | CLI 4.24 | Diálogo, pestañas, acordeón, formulario, avisos |
| GSAP + ScrollTrigger | 3.15 | Entrada del hero, revelado por scroll, contadores |
| Three.js | 0.180 | Escena de la frontera políglota (chunk diferido) |
| Vitest | 5.1 | Test del cliente del chatbot |

Tipografía: **Geist Variable autoalojada** (`@fontsource-variable/geist`), con
`font-display: swap`. No se pide nada a Google Fonts ni a ningún CDN.

## Scripts

```bash
npm install          # dependencias (package-lock.json versionado)
npm run dev          # servidor de desarrollo
npm run build        # astro check + astro build  (typecheck + build en 0)
npm run check        # astro check  (diagnósticos de .astro y .ts/.tsx)
npm run typecheck    # tsc --noEmit sobre src/lib, src/data, src/scripts, tests
npm test             # vitest run (9 tests del chatbot + 10 del cliente de la whitelist)
npm run contrast     # medición de contraste WCAG de la paleta
```

`npm run build` encadena el typecheck: si `astro check` falla, no se construye.

## Estructura

```
astro-front/
├── astro.config.mjs          # estático, React, Tailwind v4 por plugin de Vite
├── components.json           # configuración del CLI de shadcn
├── docs/
│   ├── CONTRASTE.md          # medición de contraste de la paleta
│   └── PLAN-ASTRO.md         # plan de trabajo con criterios de aceptación
├── public/
│   ├── favicon.svg           # monograma
│   ├── og-image.png          # 1200×630, renderizado en local
│   └── video/                # loop cinemático + póster (generados aquí)
├── scripts/
│   ├── contrast.mjs          # medición WCAG de la paleta
│   ├── generar-video.py      # genera el loop con numpy + ffmpeg
│   └── og.html               # fuente de la imagen social
├── src/
│   ├── components/           # secciones Astro (.astro) e islas React (.tsx)
│   │   └── ui/               # componentes shadcn (generados por el CLI)
│   ├── data/                 # contenido: capas, ciclo, capacidades, preguntas
│   ├── layouts/BaseLayout.astro
│   ├── lib/chatbotClient.ts  # cliente del chatbot, desacoplado
│   ├── lib/waitlistClient.ts # cliente de la API del panel (whitelist), desacoplado
│   ├── pages/index.astro
│   ├── scripts/              # movimiento, escena 3D, interacciones, vídeo
│   └── styles/global.css     # tokens + base
└── tests/
    ├── chatbotClient.test.ts
    └── waitlistClient.test.ts
```

## Identidad y tokens

La paleta vive en `src/styles/global.css`, en variables `--hf-*` (el vocabulario
del kit `hefesto-laravel-ui`, con los colores de Next-IA):

| Token | Valor | Uso |
| --- | --- | --- |
| `--hf-bg` | `#0F172A` | Fondo de la página |
| `--hf-surface` | `#1E293B` | Tarjetas y paneles |
| `--hf-surface-2/3` | `#24344A` / `#2B3D55` | Superficies elevadas (derivados) |
| `--hf-text` | `#F8FAFC` | Texto principal |
| `--hf-muted` | `#94A3B8` | Texto secundario |
| `--hf-accent` | `#F97316` | Energía: la acción (CTA) |
| `--hf-ia` | `#06B6D4` | IA y precisión: lo técnico |
| `--hf-border-3` | `#64748B` | Bordes de control (3:1) |
| `--hf-focus` | `#F8FAFC` | Indicador de foco (`outline`, no sombra) |

El monograma (N geométrica con destello diagonal ascendente) es **SVG en línea**
en `src/components/Monograma.astro`: sin peticiones, nítido a cualquier tamaño.

El indicador de foco es un `outline` de 3 px, no una sombra: una `box-shadow`
se pierde sobre superficies planas. Los tokens de movimiento (`--hf-dur`,
`--hf-dur-slow`) bajan a `0 ms` bajo `prefers-reduced-motion`, así que un
componente que respeta el token respeta la preferencia sin media queries.

## shadcn/ui: cómo se generó

El CLI oficial soporta Astro de forma nativa:

```bash
npx shadcn@latest init --template astro --base radix --preset nova --css-variables
npx shadcn@latest add dialog accordion tabs input label textarea select sonner
```

Los componentes quedan en `src/components/ui/`. **Adaptaciones** al tema de
Next-IA (documentadas, no copia a mano del tema por defecto):

- `src/components/ui/sonner.tsx`: se quitó `next-themes` (la landing es oscura
  por diseño, con una sola superficie) y el aviso se fija en `dark`.
- `src/styles/global.css`: los controles de formulario de shadcn vienen con
  fondo translúcido (`dark:bg-input/30`) y `h-8`. Con ese fondo, el borde de
  3:1 del token `--input` queda en 2,17:1 contra el control (no cumple
  1.4.11) y 32 px no es un área táctil válida. Se fijan a fondo de página,
  borde con 3:1 y 44 px de alto.
- El resto del color entra por los tokens: los componentes shadcn no llevan
  colores literales.

## Chatbot: contrato

Cliente desacoplado en `src/lib/chatbotClient.ts`; el copy localizable en
`src/data/preguntas.ts` (preguntas, respuestas y el matcher local).

**Modos** (`PUBLIC_CHATBOT_MODE`):

| Modo | Qué hace |
| --- | --- |
| `hardcoded` | Responde con el catálogo local. **Cero peticiones de red.** |
| `n8n` | Pregunta a n8n; si no responde (timeout, error, cuerpo ilegible), cae al catálogo local y marca `fallback: true`. |
| `n8n_with_fallback` | Igual que `n8n`, y además prefiere la respuesta local cuando la de n8n llega vacía o sin sustento. |

**Payload que se manda a n8n** (POST JSON):

```json
{
  "sessionId": "s-4b1f8c0a7d2e39f6a5b8c1d0e7f2a3b",
  "message": "¿Cómo manejan el F29?",
  "source": "next-ia-landing",
  "timestamp": "2026-12-09T00:00:00.000Z",
  "pageContext": { "path": "/", "locale": "es-CL", "section": null, "referrer": null },
  "predefinedQuestions": ["¿Qué es Next-IA…", "…"]
}
```

**Respuesta esperada de n8n** (JSON):

```json
{ "reply": "…", "suggestedQuestions": ["…"], "sources": ["…"] }
```

`reply` es obligatorio. Se aceptan `output`, `text` y `message` como alias
—un workflow de n8n suele devolver la respuesta con otro nombre—, pero si no
aparece ninguno, la respuesta se considera inválida y entra el fallback.

El timeout está acotado (`PUBLIC_CHATBOT_TIMEOUT_MS`, 8000 ms por defecto) y se
resuelve con `AbortController` **y** con una promesa de rechazo propia: si el
webhook no responde nunca, la espera termina igual.

La URL del webhook la define quien despliega (`PUBLIC_N8N_CHAT_WEBHOOK_URL`),
nunca el visitante. El cliente no puede cambiar de destino en runtime.

## Movimiento

- **GSAP + ScrollTrigger** entran por `import()` dinámico: no están en el
  bundle inicial. El revelado por scroll usa `fromTo` sobre `opacity`/`y`, con
  `once: true`, y todo vive en un `gsap.context()` para poder desmontarlo.
- **Red de seguridad**: si el foco llega por teclado a un bloque que aún no se
  reveló, o si el trigger no llega a dispararse, el bloque se muestra. El
  contenido nunca depende de una animación para existir. Además, si GSAP no
  carga, un temporizador saca la clase `js-anim` y la página se ve completa.
- **Three.js** se carga sólo si existe `WebGLRenderingContext` y el dispositivo
  no está en ahorro de energía; el `requestAnimationFrame` se pausa cuando la
  pestaña no está visible y el `devicePixelRatio` está acotado a 2. Si no hay
  WebGL, queda el **SVG estático** del HTML, que dice lo mismo. El canvas es
  decorativo (`aria-hidden`): la información está en texto.
- **Interacciones de mouse** (botones magnéticos, tilt, parallax, cursor
  propio): se desactivan enteras en puntero grueso (`pointer: coarse`) y con
  `prefers-reduced-motion`. Ningún contenido depende del hover: teclado y móvil
  lo tienen todo.

## Assets (generados aquí, sin APIs externas)

| Asset | Cómo se hizo |
| --- | --- |
| `public/video/hero-loop.mp4` · `.webm` | `python3 scripts/generar-video.py`: campo escalar con numpy, pipes a ffmpeg (H.264 y VP9). 8 s, 211 KB y 82 KB. |
| `public/video/hero-poster.webp` | Primer fotograma del loop, convertido con ImageMagick. |
| `public/og-image.png` | `scripts/og.html` renderizado con el Chromium local de Playwright (1200×630). |
| `public/favicon.svg` | Monograma en SVG, escrito a mano. |
| Ilustraciones de las 8 capas | SVG en línea en `src/components/IlustracionCapa.astro`. |

El vídeo no se reproduce con `prefers-reduced-motion: reduce`: se retiran las
fuentes y queda el póster, que es la misma escena quieta. Con `preload="none"`,
el archivo no se descarga si el visitante nunca llega a la sección.

## Rendimiento

Presupuesto: **JS inicial < 120 KB (gz)** y **nada** de GSAP o Three.js en el
bundle inicial.

**Medido en Chromium headless (Playwright, 1440×900, `localhost`)**:

| Métrica | Valor | Objetivo |
| --- | --- | --- |
| FCP | 308 ms | — |
| LCP | 308 ms | < 2,5 s |
| CLS | 0,0003 | < 0,1 |
| INP (peor interacción) | 176 ms | < 200 ms |
| JS cargado antes del `load` | **76,4 KB gz** | < 120 KB |
| HTML | 21 KB gz | — |
| CSS | 11,3 KB gz | — |
| Fuente (woff2, autoalojada) | 28,7 KB | — |
| Peticiones a terceros | **0** | 0 |

El LCP es un párrafo del hero: el titular está en el HTML y no depende de
ninguna animación. El INP se mide con la API de Event Timing; el control (clic
en un enlace sin JavaScript) da 32 ms en el mismo entorno, así que el 176 ms
del clic que abre el chatbot es trabajo real del montaje del diálogo.

| Chunk | gz | Cuándo se carga |
| --- | --- | --- |
| `client` (React + runtime de islas) | 63 KB | `client:load` del chatbot |
| `Chatbot` + `input` + `dist` (Radix) | 41 KB | con el chatbot |
| `FormularioWhitelist` | ~30 KB | `client:visible` |
| `waitlistClient` (cliente de la API del panel) | 1,6 KB | con el formulario |
| `CuposDisponibles` | 0,5 KB | `client:visible` |
| `ComparativaTabs` | ~6 KB | `client:visible` |
| `gsap` + `ScrollTrigger` | 44 KB | `import()` tras `load` |
| `three` | 116 KB | `import()` tras `load`, sólo con WebGL |

Todo lo demás es HTML y CSS. La primera pintura no espera a ninguna animación.

**Lo que agregó enchufar la API (medido antes/después, mismo arnés: Chromium
headless, 1440×900, `astro preview` sobre el mismo build).** Las dos islas
nuevas son `client:visible`: no entran al bundle inicial.

| Métrica | Antes (HEAD) | Después | Objetivo |
| --- | --- | --- | --- |
| LCP | 296–316 ms | 292–324 ms | < 2,5 s |
| CLS | 0,0006 | 0,0006 | < 0,1 |
| INP (peor interacción: abrir el chatbot y consultar) | 176–208 ms | 200–216 ms | < 200 ms |
| JS cargado antes del `load` | 85–109 KiB | 91–94 KiB | < 120 KB |
| Peticiones a terceros | 0 | 0 | 0 |

El INP y el JS antes del `load` se mueven dentro del ruido del arnés (la misma
build da 176–216 ms de un día a otro). Lo que sí es medible es que la
llamada a la API **no ocurre hasta que la persona llega a la sección**: con
`PUBLIC_API_URL` vacío la landing no hace ninguna petición.

Dos decisiones que se tomaron midiendo, no por gusto:

- **El overlay del diálogo no lleva `backdrop-blur`.** Difuminar el viewport
  entero cuesta una pasada de GPU por fotograma: el INP del clic que abría el
  chatbot bajó de 232 ms a 176 ms al reemplazarlo por un oscurecido.
- **La escena 3D sólo dibuja cuando está a la vista** y el bucle del cursor
  propio sólo corre mientras el puntero se mueve. Con ambos bucles siempre
  activos, el INP de la página estaba en 304 ms.

## Accesibilidad (WCAG 2.2 AA)

- Contraste medido con `npm run contrast` (ver `docs/CONTRASTE.md`): 26 pares,
  23 con exigencia real y 3 documentados como no usados.
- Foco visible (`outline` de 3 px), foco atrapado en el diálogo del chatbot y
  devuelto al botón que lo abrió; `Esc` cierra.
- El fondo de la página se vuelve `inert` con el chatbot abierto. El overlay
  del diálogo vive en un portal **fuera** de ese contenedor: si quedara dentro,
  se iría sin foco.
- Formulario con `label`, `aria-invalid`, `aria-describedby` y el error
  **descrito en texto**; el foco va al primer error.
- `role="dialog"` con `aria-modal="true"` y nombre propio; el registro de
  conversación es `role="log"` con `aria-live="polite"`.
- Área táctil de 44×44 en móvil; sin scroll horizontal a 390 px.
- La landing declara `color-scheme: dark`: es una sola superficie, no dos
  temas. En modo claro del sistema se ve igual, sin controles de formulario
  en blanco.

## Contrato con el panel (`filament-admin/`)

El formulario de la lista de espera sigue el contrato pactado en
`docs/CONTRATO-WAITLIST.md`:

| Campo del formulario | Campo de la API | Obligatorio |
| --- | --- | --- |
| Nombre y apellido | `name` | sí (2–160) |
| Empresa o rubro | `company` | no (≤160) |
| Correo de trabajo | `email` | sí (correo válido, único) |
| WhatsApp o teléfono | `phone` | sí (8–15 dígitos) |
| Tamaño del equipo | `team_size` | sí (entero, 1–10000) |
| Necesidad principal | `main_need` | sí (10–2000) |
| Código de referido | `referral_code` | no |
| Trampa anti-bot | `website` | tiene que ir vacía |

La front **no** manda `status` ni `slot_type`: el estado de revisión lo decide
el panel.

### Envío real: `POST /api/waitlist`

El envío lo hace `src/lib/waitlistClient.ts`, que habla con la API del panel.
La URL base la define **el despliegue**, en el build, por variable de entorno:

```bash
PUBLIC_API_URL=https://panel.next-ia.cl   # se acepta con o sin `/api` al final
```

| Qué | Dónde |
| --- | --- |
| Variable | `PUBLIC_API_URL` (en `astro-front/.env`, leída en tiempo de build) |
| Significado | URL pública de la API del panel |
| Destino | `POST {PUBLIC_API_URL}/api/waitlist` · `GET {PUBLIC_API_URL}/api/waitlist/cupos` |

`PUBLIC_*` viaja en el bundle del navegador: es público por definición (no es
un canal de secretos), pero **el visitante no puede cambiar el destino** en
runtime. Sin `PUBLIC_API_URL`, la landing no hace ninguna petición: el
formulario avisa que no está configurado y los cupos se quedan sin cifras.

**Requisito de CORS.** La landing es estática y se sirve en su propio dominio,
así que el navegador hace la llamada desde otro origen que el panel. El panel
tiene que permitir ese origen. Hoy, el `HandleCors` de Laravel ya cubre la
ruta `api/*` con cualquier origen (`allowed_origins: ['*']`, verificado con un
preflight `OPTIONS` real: `204` + `Access-Control-Allow-Origin: *`); lo
recomendado para producción es restringirlo al dominio de la landing.

### Los cuatro resultados que el formulario distingue

| Respuesta | Qué ve la persona |
| --- | --- |
| **201** | Estado de éxito: la solicitud quedó registrada. |
| **409** | Correo repetido: el mensaje del panel («Ya existe una postulación con ese correo.») va **al campo del correo**. |
| **422** | Cada mensaje de validación va **a su campo**, en español. |
| **429** | Límite de altas: avisa que espere un minuto y que **no** se registró. |
| **fallo de red** | Mensaje honesto: no se pudo conectar y **no se registró**. Nunca se finge un envío. |

Sólo el **201** deja el formulario en estado de éxito. Todo lo demás es, por
definición, un envío que no ocurrió, y se dice así.

El bloque «Estado de la lista» lo alimenta `GET /api/waitlist/cupos`
(`{ total, used, available }`). El panel sólo publica agregados: el número de
postulaciones no se muestra, porque son datos de cada persona.

## Qué NO hace esta landing (a propósito)

- El formulario de cupos **sí** manda los datos al panel: es la única
  petición que la landing hace a un servidor, y sólo a la API de Hefesto.
- El número de postulaciones de la lista de espera no se publica: la API
  entrega agregados, no la lista.
- La comparativa no publica porcentajes: explica el criterio de medición. Las
  cifras que sí se afirman son las contables (8 capas, 5 lenguajes, 4 etapas,
  15 cupos).
- No hay analítica, ni cookies de terceros, ni fuentes externas.
