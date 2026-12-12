/**
 * Fondo de página: la aurora, el grano y las dos manchas de luz.
 *
 * Reglas:
 *  · sólo `transform` y `opacity`: nada de `top/left`, nada de *layout thrash*;
 *  · `will-change` acotado a las dos manchas, no a toda la página;
 *  · `gsap.context()` con limpieza: tras el hot reload no queda ningún tween
 *    vivo ni ningún listener colgado;
 *  · no arranca con `prefers-reduced-motion: reduce`: el fondo queda quieto y
 *    la página sigue igual;
 *  · se pausa cuando la pestaña queda oculta (patrón de `escena3d.ts`): fuera
 *    de pantalla no se gasta hilo principal.
 *
 * El módulo no arranca nada al importarse: lo llama el orquestador
 * (`motion.ts`).
 */

/** Recorrido de cada mancha: sólo `transform` y `opacity`. */
const RECORRIDO = [
  { selector: '[data-mancha="naranja"]', x: 46, y: -22, duracion: 21 },
  { selector: '[data-mancha="cian"]', x: -40, y: 26, duracion: 21 },
] as const;

/** Tipo del motor, sin importarlo en el bundle inicial. */
type MotorGsap = (typeof import("gsap"))["gsap"];
type LineaTiempo = ReturnType<MotorGsap["timeline"]>;

export async function iniciarFondo(): Promise<void> {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const manchas = Array.from(
    document.querySelectorAll<HTMLElement>("[data-mancha]"),
  );
  if (manchas.length === 0) return;

  let motor: MotorGsap;
  try {
    ({ gsap: motor } = await import("gsap"));
  } catch (error) {
    console.warn("[next-ia] el fondo no se pudo iniciar:", error);
    return;
  }

  let linea: LineaTiempo | null = null;

  const contexto = motor.context(() => {
    motor.set(manchas, { willChange: "transform" });

    const tiempos = motor.timeline({
      repeat: -1,
      yoyo: true,
      defaults: { ease: "sine.inOut" },
    });

    for (const paso of RECORRIDO) {
      const mancha = document.querySelector<HTMLElement>(paso.selector);
      if (!mancha) continue;

      const opacidad = Number.parseFloat(
        window.getComputedStyle(mancha).opacity,
      );
      if (!Number.isFinite(opacidad)) continue;

      /* La opacidad del markup es el punto de partida: la mancha respira
         apenas, pero nunca desaparece. */
      tiempos.fromTo(
        mancha,
        { x: 0, y: 0, opacity: opacidad },
        {
          x: paso.x,
          y: paso.y,
          opacity: opacidad * 0.55,
          duration: paso.duracion,
        },
        0,
      );
    }

    linea = tiempos;
  });

  /* ── Pausa con la pestaña oculta ─────────────────────────────────────── */
  const alCambiarVisibilidad = () => {
    if (!linea) return;
    if (document.hidden) linea.pause();
    else linea.resume();
  };
  document.addEventListener("visibilitychange", alCambiarVisibilidad);

  /* La limpieza va con el contexto: al revertirlo se sueltan el listener y
     el `will-change`.
     OJO con la API de GSAP: `ctx.add(fn)` EJECUTA `fn` de inmediato y
     registra la función que devuelve para la reversión. Por eso el `return`. */
  contexto.add(() => {
    return () => {
      document.removeEventListener("visibilitychange", alCambiarVisibilidad);
      motor.set(manchas, { clearProps: "willChange" });
    };
  });

  (window as unknown as { __hfFondo?: unknown }).__hfFondo = { contexto, linea };
}
