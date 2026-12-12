export {};

declare global {
  interface Window {
    /** Temporizador de seguridad: si GSAP no carga, se saca la clase `js-anim`
     *  y todo el contenido de la página queda visible. */
    __hfAnimFailsafe?: number;
  }
}
