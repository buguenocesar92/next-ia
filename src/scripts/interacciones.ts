/**
 * Acciones que reaccionan al mouse: botones magnéticos, tilt de tarjetas,
 * parallax y cursor propio.
 *
 * Restricciones que este archivo respeta:
 *  · nada de esto es imprescindible: teclado y móvil obtienen TODOS los
 *    contenidos y TODAS las acciones sin hover;
 *  · se desactiva entero en puntero grueso (`pointer: coarse`) y con
 *    `prefers-reduced-motion: reduce`;
 *  · sólo `transform` y `opacity`: no hay `top/left`, no hay *layout thrash*;
 *  · el foco visible nunca se tapa: los transforms son pequeños y el
 *    `outline` va con `outline-offset`, no se recorta.
 */

const FUERZA_MAGNETICA = 0.22;
const FUERZA_TILT = 6;
const TRANSICION = "transform 180ms cubic-bezier(0.4, 0, 0.2, 1)";

function esFino(): boolean {
  return window.matchMedia("(pointer: fine)").matches;
}

function sinMovimiento(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function iniciarInteracciones(): void {
  if (!esFino() || sinMovimiento()) return;

  /* ── Cursor propio ──────────────────────────────────────────────────── */
  const anillo = document.createElement("div");
  anillo.className = "hf-cursor";
  anillo.setAttribute("aria-hidden", "true");
  const punto = document.createElement("div");
  punto.className = "hf-cursor-dot";
  punto.setAttribute("aria-hidden", "true");
  document.body.append(anillo);
  document.body.append(punto);

  let x = window.innerWidth / 2;
  let y = window.innerHeight / 2;
  let px = x;
  let py = y;
  let visible = false;
  let animando = false;
  let id = 0;

  /* El cursor sigue al mouse con un `requestAnimationFrame`, pero el bucle sólo
     corre mientras el puntero se mueve: un rAF permanente es trabajo de hilo
     principal para nada, y el INP se paga ahí. */
  const mover = () => {
    px += (x - px) * 0.22;
    py += (y - py) * 0.22;
    anillo.style.transform = `translate3d(${px}px, ${py}px, 0)`;
    punto.style.transform = `translate3d(${x}px, ${y}px, 0)`;

    const cerca = Math.abs(x - px) > 0.4 || Math.abs(y - py) > 0.4;
    if (cerca) {
      id = window.requestAnimationFrame(mover);
    } else {
      animando = false;
    }
  };

  const despertar = () => {
    if (!animando) {
      animando = true;
      id = window.requestAnimationFrame(mover);
    }
  };

  window.addEventListener(
    "pointermove",
    (evento) => {
      if (evento.pointerType !== "mouse") return;
      x = evento.clientX;
      y = evento.clientY;
      if (!visible) {
        visible = true;
        px = x;
        py = y;
        anillo.style.opacity = "1";
        punto.style.opacity = "1";
      }
      const destino = evento.target as Element | null;
      const interactivo = destino?.closest(
        "a, button, [role='button'], input, textarea, select",
      );
      anillo.dataset.state = interactivo ? "hover" : "idle";
      despertar();
    },
    { passive: true },
  );

  window.addEventListener("pointerleave", () => {
    visible = false;
    anillo.style.opacity = "0";
    punto.style.opacity = "0";
  });


  /* ── Botones magnéticos ─────────────────────────────────────────────── */
  const magneticos = Array.from(
    document.querySelectorAll<HTMLElement>(".hf-cursor-magnetic"),
  );

  for (const elemento of magneticos) {
    let pendiente = 0;
    let raf = 0;

    const aplicar = () => {
      raf = 0;
      if (pendiente === 0) {
        elemento.style.transform = "";
        return;
      }
      const x = pendiente;
      const y = pendienteY;
      pendiente = 0;
      pendienteY = 0;
      elemento.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    };

    let pendienteY = 0;

    elemento.addEventListener(
      "pointermove",
      (evento) => {
        const rect = elemento.getBoundingClientRect();
        const centroX = rect.left + rect.width / 2;
        const centroY = rect.top + rect.height / 2;
        pendiente = (evento.clientX - centroX) * FUERZA_MAGNETICA;
        pendienteY = (evento.clientY - centroY) * FUERZA_MAGNETICA;
        if (!raf) raf = window.requestAnimationFrame(aplicar);
      },
      { passive: true },
    );

    elemento.addEventListener("pointerleave", () => {
      pendiente = 0;
      pendienteY = 0;
      if (!raf) raf = window.requestAnimationFrame(aplicar);
    });
  }

  /* ── Tilt de tarjetas ───────────────────────────────────────────────── */
  const tarjetas = Array.from(document.querySelectorAll<HTMLElement>(".hf-cursor-tilt"));

  for (const tarjeta of tarjetas) {
    tarjeta.style.transformStyle = "preserve-3d";
    tarjeta.style.transition = TRANSICION;

    tarjeta.addEventListener(
      "pointermove",
      (evento) => {
        const rect = tarjeta.getBoundingClientRect();
        const x = (evento.clientX - rect.left) / rect.width - 0.5;
        const y = (evento.clientY - rect.top) / rect.height - 0.5;
        tarjeta.style.transform = `perspective(900px) rotateX(${-y * FUERZA_TILT}deg) rotateY(${x * FUERZA_TILT}deg) translate3d(0,0,0)`;
      },
      { passive: true },
    );

    tarjeta.addEventListener("pointerleave", () => {
      tarjeta.style.transform = "";
    });
  }
}
