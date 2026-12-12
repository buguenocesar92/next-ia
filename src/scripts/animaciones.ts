/**
 * Animaciones con GSAP + ScrollTrigger.
 *
 * Reglas:
 *  · sólo `transform` y `opacity`: nada de `top/left/width`, nada de
 *    *layout thrash*;
 *  · `gsap.context()` para que todo se pueda desmontar limpio (y no queden
 *    triggers vivos en el hot reload);
 *  · bajo `prefers-reduced-motion: reduce` no se importa GSAP: el contenido
 *    queda estático y completo.
 *
 * El LCP no espera a nada de esto: el titular del hero se pinta en el HTML,
 * sin depender de la animación. La entrada del hero mueve sólo elementos
 * decorativos y los que no son el LCP.
 */

export async function iniciarAnimaciones(): Promise<void> {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    document.documentElement.classList.remove("js-anim");
    return;
  }

  const { gsap } = await import("gsap");
  const { ScrollTrigger } = await import("gsap/ScrollTrigger");
  gsap.registerPlugin(ScrollTrigger);

  const contexto = gsap.context(() => {
    /* ── Entrada del hero ──────────────────────────────────────────────── */
    const elementosHero = gsap.utils.toArray<HTMLElement>("[data-hero]");
    if (elementosHero.length > 0) {
      gsap.from(elementosHero, {
        opacity: 0,
        y: 18,
        duration: 0.7,
        ease: "power3.out",
        stagger: 0.08,
        clearProps: "transform",
      });
    }

    /* ── Revelado por scroll ──────────────────────────────────────────── */
    const bloques = gsap.utils.toArray<HTMLElement>("[data-reveal]");
    for (const bloque of bloques) {
      gsap.fromTo(
        bloque,
        { opacity: 0, y: 14 },
        {
          opacity: 1,
          y: 0,
          duration: 0.6,
          ease: "power2.out",
          scrollTrigger: {
            trigger: bloque,
            start: "top 88%",
            once: true,
          },
        },
      );
    }

    /* ── Red de seguridad ────────────────────────────────────────────────
       Dos casos en que un bloque con `data-reveal` podría quedar invisible:
       a) el foco llega por teclado a un bloque que aún no se ha revelado;
       b) el trigger no llega a dispararse (impresión, restauración de
          scroll, navegador raro). En ambos casos lo mostramos: el contenido
          nunca depende de una animación para existir. */
    const mostrar = (elemento: HTMLElement) => {
      if (Number.parseFloat(getComputedStyle(elemento).opacity) < 1) {
        gsap.set(elemento, { opacity: 1, y: 0 });
      }
    };

    document.addEventListener("focusin", (evento) => {
      const objetivo = evento.target as HTMLElement | null;
      if (!objetivo) return;
      const bloque = objetivo.closest<HTMLElement>("[data-reveal]");
      if (bloque) mostrar(bloque);
    });

    window.setTimeout(() => {
      ScrollTrigger.refresh();
      for (const bloque of bloques) {
        const rect = bloque.getBoundingClientRect();
        if (rect.top < window.innerHeight && rect.bottom > 0) {
          mostrar(bloque);
        }
      }
    }, 4000);

    /* ── Cifras ──────────────────────────────────────────────────────────
       El número final ya está en el HTML: sin JavaScript se lee tal cual.
       Con JavaScript, GSAP lo cuenta desde cero cuando el bloque entra a la
       vista. El trigger se dispara una vez, así que el número no vuelve a
       cero al volver hacia arriba. */
    const cifras = gsap.utils.toArray<HTMLElement>(
      "[data-cifra], [data-contador]",
    );
    for (const cifra of cifras) {
      const destino = Number(
        cifra.dataset.valor ?? cifra.dataset.contador ?? "0",
      );
      if (!Number.isFinite(destino) || destino === 0) continue;

      const objeto = { valor: 0 };
      gsap.to(objeto, {
        valor: destino,
        duration: 1.1,
        ease: "power2.out",
        scrollTrigger: { trigger: cifra, start: "top 92%", once: true },
        onUpdate: () => {
          cifra.textContent = String(Math.round(objeto.valor));
        },
      });
    }

    /* ── Parallax suave de las capas del hero (scrub) ───────────────────
       Sólo `transform`: nada de `top/left`. `scrub` corto para que la capa
       siga al scroll con un retraso suave en vez de quedar pegada, y sin
       `pin`: el hero nunca queda fijado. */
    const capasHero = gsap.utils.toArray<HTMLElement>("[data-parallax]");
    if (capasHero.length > 0) {
      gsap.set(capasHero, { willChange: "transform" });
      for (const capa of capasHero) {
        const fuerza = Number(capa.dataset.parallax ?? "0.08");
        if (!Number.isFinite(fuerza) || fuerza === 0) continue;
        gsap.to(capa, {
          yPercent: -fuerza * 100,
          ease: "none",
          scrollTrigger: {
            trigger: "#hero",
            start: "top top",
            end: "bottom top",
            scrub: 0.35,
            invalidateOnRefresh: true,
          },
        });
      }
    }
  });

  // Contexto guardado para poder desmontarlo: sin esto, el hot reload deja
  // triggers duplicados y la página termina animando dos veces.
  (window as unknown as { __hfGsapContext?: unknown }).__hfGsapContext = contexto;
}
