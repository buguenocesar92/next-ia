/**
 * Pausa de los vídeos de fondo en bucle (WCAG 2.2.2, «Pausar, detener,
 * ocultar»). Cada `button[data-pausa-video]` controla el vídeo de su
 * `aria-controls` y comunica el estado solo con `aria-pressed` (botón
 * conmutador de la WAI-ARIA APG): el texto no cambia.
 *
 * El botón nace `hidden` y solo se muestra si el vídeo existe y se va a
 * mover: con `prefers-reduced-motion: reduce` el vídeo queda quieto en su
 * póster y no hay nada que pausar. `data-pausado` lo lee `video.ts` para no
 * reanudar un vídeo que el visitante pausó.
 */
export function iniciarPausaVideo(
  doc: Document = document,
  mm: (consulta: string) => MediaQueryList = (consulta) => window.matchMedia(consulta),
): void {
  const reducido = (): boolean => mm("(prefers-reduced-motion: reduce)").matches;

  doc.querySelectorAll<HTMLButtonElement>("button[data-pausa-video]").forEach((boton) => {
    const id = boton.getAttribute("aria-controls");
    const objetivo = id ? doc.getElementById(id) : null;
    if (objetivo === null || objetivo.tagName !== "VIDEO") return;
    if (reducido()) return;

    const video = objetivo as HTMLVideoElement;
    boton.hidden = false;
    boton.addEventListener("click", () => {
      if (boton.getAttribute("aria-pressed") === "true") {
        delete video.dataset.pausado;
        boton.setAttribute("aria-pressed", "false");
        void video.play().catch(() => {
          // Si el navegador bloquea la reproducción, el póster queda de fondo.
        });
      } else {
        video.pause();
        video.dataset.pausado = "true";
        boton.setAttribute("aria-pressed", "true");
      }
    });
  });
}
