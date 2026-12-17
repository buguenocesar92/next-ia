/**
 * Orquestador de movimiento.
 *
 * Se carga con `import()` diferido desde el layout, después de `load`. Aquí no
 * hay GSAP ni Three.js en el bundle inicial: ambos entran por `import()`
 * dinámico, en chunks aparte, y sólo cuando hacen falta.
 *
 * Reglas que este archivo garantiza:
 *  · con `prefers-reduced-motion: reduce` no se carga nada de esto y todo el
 *    contenido queda visible y quieto;
 *  · si cualquier módulo falla, se saca la clase `js-anim` y la página se ve
 *    completa de todas formas.
 */

const consultaMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)");

export async function iniciarMovimiento(): Promise<void> {
  if (consultaMovimiento.matches) {
    document.documentElement.classList.remove("js-anim");
    return;
  }

  /* El núcleo del hero va por su cuenta: si otra pieza falla, el núcleo
     sigue. Si falla él, el póster queda a la vista. */
  void import("./nucleo3d")
    .then((nucleo) => nucleo.iniciarNucleo())
    .catch((error: unknown) => {
      console.warn("[next-ia] el núcleo del hero no se pudo iniciar:", error);
    });

  try {
    const [animaciones, interacciones, escena, video] = await Promise.all([
      import("./animaciones"),
      import("./interacciones"),
      import("./escena3d"),
      import("./video"),
    ]);

    animaciones.iniciarAnimaciones();
    interacciones.iniciarInteracciones();
    video.iniciarVideo();
    await escena.iniciarEscena();

    /* ── Fondo (decoración pura) ────────────────────────────────────────
       Entra por `requestIdleCallback`, el mismo patrón diferido que usa el
       layout: el fondo nunca compite con el LCP ni con las animaciones de
       contenido. Si falla, la página sigue igual: el fondo es decoración. */
    const alTurno = () => {
      void import("./fondo")
        .then((fondo) => fondo.iniciarFondo())
        .catch((error: unknown) => {
          console.warn("[next-ia] el fondo no se pudo iniciar:", error);
        });
    };
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(alTurno, { timeout: 2000 });
    } else {
      globalThis.setTimeout(alTurno, 600);
    }
  } catch (error) {
    console.warn("[next-ia] el movimiento no se pudo iniciar:", error);
    document.documentElement.classList.remove("js-anim");
  }
}

void iniciarMovimiento();
