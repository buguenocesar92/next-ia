/**
 * Los loops de vídeo de la página (el del núcleo, enmarcado en el hero).
 *
 * · con `prefers-reduced-motion: reduce` NO se reproduce: se retiran las
 *   fuentes y queda el póster, que es la misma escena quieta;
 * · sin movimiento reducido, el vídeo se reproduce sólo cuando su sección está
 *   a la vista y se pausa al salir: `preload="none"` evita descargar el
 *   archivo si el visitante nunca llega hasta ahí;
 * · se atienden TODAS las cintas marcadas (`data-loop-cine`), no sólo una.
 */
export function iniciarVideo(): void {
  const videos = Array.from(
    document.querySelectorAll<HTMLVideoElement>(
      "video[data-loop-cine], video#loop-cine",
    ),
  );
  if (videos.length === 0) return;

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    for (const video of videos) {
      video.querySelectorAll("source").forEach((fuente) => fuente.remove());
      video.removeAttribute("autoplay");
      video.setAttribute("data-movimiento", "reducido");
    }
    return;
  }

  for (const video of videos) {
    video.setAttribute("data-movimiento", "completo");

    // Se observa la sección que lo contiene: entra y sale junto con ella.
    const seccion =
      typeof video.closest === "function" ? video.closest("section") : null;
    const objetivo = seccion ?? video;

    const observador = new IntersectionObserver(
      (entradas) => {
        for (const entrada of entradas) {
          if (entrada.isIntersecting) {
            // Pausado por el visitante (`pausa-video.ts`): no se reanuda solo.
            if (video.dataset.pausado === "true") continue;
            void video.play().catch(() => {
              // Si el navegador bloquea la reproducción, el póster queda de fondo.
            });
          } else {
            video.pause();
          }
        }
      },
      { threshold: 0.15 },
    );

    observador.observe(objetivo);
  }
}
