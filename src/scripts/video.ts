/**
 * El loop cinemático de la banda de proceso.
 *
 * · con `prefers-reduced-motion: reduce` NO se reproduce: se retiran las
 *   fuentes y queda el póster, que es la misma escena quieta;
 * · sin movimiento reducido, el vídeo se reproduce sólo cuando la sección está
 *   a la vista y se pausa al salir: `preload="none"` evita descargar el
 *   archivo si el visitante nunca llega hasta ahí. La observación es sobre la
 *   sección, no sobre el vídeo, porque el fondo del hero está fijado a la
 *   ventana y el vídeo siempre estaría «a la vista»;
 * · se atienden TODAS las cintas marcadas (`data-loop-cine`), no sólo una: la
 *   cinta nueva y la anterior se comportan igual sin tocar este archivo otra
 *   vez.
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

    // Se observa la SECCIÓN, no el vídeo: el fondo del hero está fijado a la
    // ventana (`position: fixed`), así que el vídeo siempre está "a la vista"
    // y se reproduciría aunque el visitante ya haya pasado el hero. Mirando
    // la sección, el bucle se para cuando el hero sale de la pantalla.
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
