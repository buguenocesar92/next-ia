/**
 * El núcleo del hero: la pieza «Instrumento» del rediseño de diciembre de 2026.
 *
 * Un plano con el vídeo del núcleo (difuminado en círculo por un shader), un
 * disco de 1.400 partículas y tres anillos, con una entrada de cámara en GSAP,
 * inclinación que sigue al puntero y un leve desplazamiento con el scroll.
 *
 * Reglas, las mismas que el resto del movimiento del sitio:
 *  · `three` y `gsap` entran por `import()` dinámico, en chunks aparte;
 *  · con `prefers-reduced-motion: reduce` no se reproduce nada: queda el póster;
 *  · sin WebGL (o en ahorro de datos) queda el vídeo tal cual, sin la escena;
 *  · el bucle de render y el vídeo se pausan cuando la figura sale de la vista
 *    y cuando el visitante pulsa «Pausar» (WCAG 2.2.2);
 *  · `devicePixelRatio` acotado a 2. El canvas es decorativo (`aria-hidden`):
 *    la información está en el `<figcaption>`.
 */
import { hayWebGL } from "./escena3d";

function enAhorroDeDatos(): boolean {
  const conexion = (navigator as Navigator & { connection?: { saveData?: boolean } })
    .connection;
  return Boolean(conexion?.saveData);
}

export async function iniciarNucleo(): Promise<void> {
  const marco = document.querySelector<HTMLElement>("[data-nucleo]");
  const video = marco?.querySelector<HTMLVideoElement>("video");
  const canvas = marco?.querySelector<HTMLCanvasElement>("canvas");
  const boton = document.querySelector<HTMLButtonElement>("[data-pausa-nucleo]");
  if (!marco || !video || !canvas) return;

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    // Sólo el póster: se retiran las fuentes para que el vídeo no se descargue.
    video.querySelectorAll("source").forEach((fuente) => fuente.remove());
    marco.dataset.nucleo = "reducido";
    return;
  }

  video.muted = true;
  let pausado = false;
  let visible = true;
  let correr: () => void = () => {};

  const reproducir = () => {
    void video.play().catch(() => {
      // Si el navegador bloquea la reproducción, el póster queda a la vista.
    });
  };

  if (boton) {
    boton.hidden = false;
    boton.addEventListener("click", () => {
      pausado = !pausado;
      boton.textContent = pausado ? "Reanudar" : "Pausar";
      if (pausado) video.pause();
      else if (visible) reproducir();
      correr();
    });
  }

  const observador = new IntersectionObserver(([entrada]) => {
    visible = Boolean(entrada?.isIntersecting);
    if (visible && !pausado) reproducir();
    else video.pause();
    correr();
  });
  observador.observe(marco);

  if (!hayWebGL() || enAhorroDeDatos()) {
    // Sin escena: el vídeo se ve tal cual, con la misma pausa y el mismo
    // observador.
    marco.dataset.nucleo = "video";
    return;
  }

  const [
    {
      AdditiveBlending,
      BufferAttribute,
      BufferGeometry,
      Color,
      Group,
      LineBasicMaterial,
      LineLoop,
      Mesh,
      PerspectiveCamera,
      PlaneGeometry,
      Points,
      PointsMaterial,
      SRGBColorSpace,
      Scene,
      ShaderMaterial,
      Vector3,
      VideoTexture,
      WebGLRenderer,
    },
    { gsap },
  ] = await Promise.all([import("three"), import("gsap")]);

  let renderer: InstanceType<typeof WebGLRenderer>;
  try {
    renderer = new WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
  } catch {
    marco.dataset.nucleo = "video";
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const escena = new Scene();
  const camara = new PerspectiveCamera(32, 1, 0.1, 100);
  camara.position.set(0, 0, 7.2);
  const grupo = new Group();
  escena.add(grupo);

  /* El vídeo, como textura de un plano que se funde en círculo. */
  const textura = new VideoTexture(video);
  textura.colorSpace = SRGBColorSpace;
  const fundido = { value: 0 };
  const materialVideo = new ShaderMaterial({
    transparent: true,
    uniforms: { map: { value: textura }, uFade: fundido },
    vertexShader:
      "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader:
      "uniform sampler2D map; uniform float uFade; varying vec2 vUv; void main(){ vec4 c = texture2D(map, vUv); float d = distance(vUv, vec2(0.5)); float m = smoothstep(0.5, 0.3, d); gl_FragColor = vec4(c.rgb, m * uFade);\n#include <colorspace_fragment>\n}",
  });
  const plano = new Mesh(new PlaneGeometry(2.7, 2.7), materialVideo);
  grupo.add(plano);

  /* El disco de partículas: cian, con un 10 % naranja y un 30 % apagado. */
  const N = 1400;
  const posiciones = new Float32Array(N * 3);
  const colores = new Float32Array(N * 3);
  const cian = new Color("#22D3EE");
  const naranja = new Color("#F97316");
  const tenue = new Color("#64748B");
  for (let i = 0; i < N; i++) {
    const angulo = Math.random() * Math.PI * 2;
    const radio = 1.45 + Math.pow(Math.random(), 1.6) * 1.05;
    const altura = (Math.random() - 0.5) * 0.45 * (radio - 1.2);
    posiciones[i * 3] = Math.cos(angulo) * radio;
    posiciones[i * 3 + 1] = altura;
    posiciones[i * 3 + 2] = Math.sin(angulo) * radio;
    const color = Math.random() < 0.1 ? naranja : Math.random() < 0.3 ? tenue : cian;
    colores[i * 3] = color.r;
    colores[i * 3 + 1] = color.g;
    colores[i * 3 + 2] = color.b;
  }
  const geometriaDisco = new BufferGeometry();
  geometriaDisco.setAttribute("position", new BufferAttribute(posiciones, 3));
  geometriaDisco.setAttribute("color", new BufferAttribute(colores, 3));
  const materialDisco = new PointsMaterial({
    size: 0.028,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const disco = new Points(geometriaDisco, materialDisco);
  disco.rotation.x = 0.42;
  grupo.add(disco);

  /* Tres anillos: cian, naranja y pizarra, cada uno con su inclinación. */
  const anillos: InstanceType<typeof LineLoop>[] = [];
  const definiciones: [number, string, number, number, number][] = [
    [1.55, "#06B6D4", 0.45, 0.5, 0.2],
    [1.82, "#F97316", 0.6, -0.35, 0.9],
    [2.08, "#64748B", 0.35, 0.9, -0.4],
  ];
  for (const [radio, color, opacidad, rx, rz] of definiciones) {
    const puntos = [];
    for (let i = 0; i <= 160; i++) {
      const a = (i / 160) * Math.PI * 2;
      puntos.push(new Vector3(Math.cos(a) * radio, Math.sin(a) * radio, 0));
    }
    const linea = new LineLoop(
      new BufferGeometry().setFromPoints(puntos),
      new LineBasicMaterial({ color, transparent: true, opacity: 0 }),
    );
    linea.rotation.set(rx, 0, rz);
    linea.userData.opacidad = opacidad;
    grupo.add(linea);
    anillos.push(linea);
  }

  const ajustar = () => {
    const ancho = marco.clientWidth;
    const alto = Math.max(1, marco.clientHeight);
    renderer.setSize(ancho, alto, false);
    camara.aspect = ancho / alto;
    camara.updateProjectionMatrix();
  };
  ajustar();
  const redimension = new ResizeObserver(ajustar);
  redimension.observe(marco);

  /* Entrada: la cámara se acerca, el vídeo aparece y el disco se abre. */
  const linea = gsap.timeline({ defaults: { ease: "expo.out" } });
  linea
    .from(camara.position, { z: 12, duration: 2.2 }, 0)
    .to(fundido, { value: 1, duration: 1.6, ease: "power2.out" }, 0.2)
    .to(materialDisco, { opacity: 0.9, duration: 1.8 }, 0.3)
    .from(disco.scale, { x: 0.4, y: 0.4, z: 0.4, duration: 2.4 }, 0.3);
  anillos.forEach((anillo, i) => {
    const material = anillo.material as InstanceType<typeof LineBasicMaterial>;
    linea
      .to(material, { opacity: anillo.userData.opacidad as number, duration: 1.2 }, 0.6 + i * 0.15)
      .from(anillo.scale, { x: 0.6, y: 0.6, z: 0.6, duration: 1.6 }, 0.6 + i * 0.15);
  });
  marco.dataset.nucleo = "webgl";

  /* Inclinación con el puntero y desplazamiento suave con el scroll. */
  const rotY = gsap.quickTo(grupo.rotation, "y", { duration: 1.2, ease: "power3.out" });
  const rotX = gsap.quickTo(grupo.rotation, "x", { duration: 1.2, ease: "power3.out" });
  const posY = gsap.quickTo(grupo.position, "y", { duration: 0.8, ease: "power2.out" });
  marco.addEventListener(
    "pointermove",
    (evento) => {
      const caja = marco.getBoundingClientRect();
      rotY(((evento.clientX - caja.left) / caja.width - 0.5) * 0.5);
      rotX(((evento.clientY - caja.top) / caja.height - 0.5) * 0.3);
    },
    { passive: true },
  );
  marco.addEventListener(
    "pointerleave",
    () => {
      rotY(0);
      rotX(0);
    },
    { passive: true },
  );
  window.addEventListener("scroll", () => posY(Math.min(window.scrollY, 900) * 0.0012), {
    passive: true,
  });

  const inicio = performance.now();
  const cuadro = () => {
    const t = (performance.now() - inicio) / 1000;
    disco.rotation.y = t * 0.08;
    anillos.forEach((anillo, i) => {
      anillo.rotation.z += 0.0015 * (i % 2 ? -1 : 1);
    });
    plano.lookAt(camara.position);
    renderer.render(escena, camara);
  };

  correr = () => {
    renderer.setAnimationLoop(visible && !pausado ? cuadro : null);
    if (pausado) linea.pause();
    else linea.resume();
  };
  correr();
}
