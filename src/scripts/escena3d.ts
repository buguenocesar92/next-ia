/**
 * Escena 3D de la frontera políglota (Three.js).
 *
 * Reglas del encargo, una por una:
 *  · carga DINÁMICA: `three` entra por `import()` en un chunk aparte; no está
 *    en el bundle inicial ni bloquea el LCP;
 *  · sólo si existe `WebGLRenderingContext` y el dispositivo no está en ahorro
 *    de energía; si no, el SVG estático del HTML queda tal cual (no hay hueco);
 *  · `requestAnimationFrame` PAUSADO cuando la pestaña no está visible;
 *  · `devicePixelRatio` acotado a 2;
 *  · geometría y materiales reducidos;
 *  · el canvas es decorativo (`aria-hidden`): la información está en texto en
 *    la sección y en el `<figcaption>`.
 */
import type { Mesh, Vector3, WebGLRenderer } from "three";

export function hayWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl2") || canvas.getContext("webgl")),
    );
  } catch {
    return false;
  }
}

function enAhorroDeEnergia(): boolean {
  const conexion = (
    navigator as Navigator & {
      connection?: { saveData?: boolean };
    }
  ).connection;
  return Boolean(conexion?.saveData);
}

export async function iniciarEscena(): Promise<void> {
  const contenedor = document.getElementById("escena-3d");
  if (!contenedor) return;

  if (!hayWebGL() || enAhorroDeEnergia()) {
    // Sin WebGL: el SVG de fallback ya está en el HTML y se queda.
    contenedor.setAttribute("data-escena", "fallback");
    return;
  }

  try {
    /* Importaciones con nombre: el bundler puede descartar el resto de la
       biblioteca. Un `import * as THREE` traería los 700 kB completos. */
    const {
      Scene,
      PerspectiveCamera,
      WebGLRenderer,
      Group,
      Mesh,
      IcosahedronGeometry,
      MeshBasicMaterial,
      SphereGeometry,
      BufferGeometry,
      Float32BufferAttribute,
      LineSegments,
      LineBasicMaterial,
      Vector3,
    } = await import("three");

    const ancho = contenedor.clientWidth || 640;
    const alto = contenedor.clientHeight || 480;

    const renderer = new WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(ancho, alto);
    renderer.domElement.setAttribute("aria-hidden", "true");
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    contenedor.appendChild(renderer.domElement);

    const fallback = document.getElementById("escena-fallback");
    fallback?.setAttribute("hidden", "");

    const escena = new Scene();
    const camara = new PerspectiveCamera(46, ancho / alto, 0.1, 100);
    camara.position.set(0, 0, 7.4);

    const grupo = new Group();
    escena.add(grupo);

    /* Núcleo: icosaedro con aristas marcadas. */
    const nucleo = new Mesh(
      new IcosahedronGeometry(1.15, 0),
      new MeshBasicMaterial({
        color: 0xf97316,
        wireframe: true,
        transparent: true,
        opacity: 0.55,
      }),
    );
    grupo.add(nucleo);

    const nucleoSolido = new Mesh(
      new IcosahedronGeometry(0.42, 0),
      new MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.9 }),
    );
    grupo.add(nucleoSolido);

    /* Cinco nodos: los lenguajes de la frontera. */
    const etiquetas = ["Rust", "Go", "PHP", "Python", "TS"];
    const nodos: Mesh[] = [];
    const posiciones: Vector3[] = [];

    etiquetas.forEach((_etiqueta, indice) => {
      const angulo = (indice / etiquetas.length) * Math.PI * 2;
      const radio = 2.5;
      const posicion = new Vector3(
        Math.cos(angulo) * radio,
        Math.sin(angulo) * radio * 0.72,
        Math.sin(angulo * 2) * 0.5,
      );
      posiciones.push(posicion);

      const nodo = new Mesh(
        new SphereGeometry(0.16, 12, 12),
        new MeshBasicMaterial({ color: 0x06b6d4 }),
      );
      nodo.position.copy(posicion);
      grupo.add(nodo);
      nodos.push(nodo);
    });

    /* Aristas núcleo ↔ nodos. */
    const vertices: number[] = [];
    for (const posicion of posiciones) {
      vertices.push(0, 0, 0, posicion.x, posicion.y, posicion.z);
    }
    const geometria = new BufferGeometry();
    geometria.setAttribute("position", new Float32BufferAttribute(vertices, 3));
    const lineas = new LineSegments(
      geometria,
      new LineBasicMaterial({ color: 0x475569, transparent: true, opacity: 0.85 }),
    );
    grupo.add(lineas);

    let animacion = 0;
    let activo = true;
    let id = 0;

    const render = () => {
      if (!activo) return;
      id = window.requestAnimationFrame(render);
      animacion += 0.0032;

      grupo.rotation.y = animacion;
      grupo.rotation.x = Math.sin(animacion * 0.7) * 0.22;

      nucleo.rotation.x = animacion * 0.9;
      nucleo.rotation.z = animacion * 0.6;
      nucleoSolido.rotation.y = -animacion * 1.2;

      for (let indice = 0; indice < nodos.length; indice += 1) {
        const nodo = nodos[indice];
        if (!nodo) continue;
        const escala = 1 + Math.sin(animacion * 2.4 + indice) * 0.18;
        nodo.scale.setScalar(escala);
      }

      renderer.render(escena, camara);
    };

    const pausar = () => {
      if (activo) {
        activo = false;
        window.cancelAnimationFrame(id);
      }
    };

    const reanudar = () => {
      if (!activo && !document.hidden) {
        activo = true;
        id = window.requestAnimationFrame(render);
      }
    };

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) pausar();
      else reanudar();
    });

    /* La escena sólo dibuja cuando está a la vista. Fuera de pantalla el
       `requestAnimationFrame` se detiene: es batería, y es hilo principal para
       las interacciones del resto de la página. */
    const observador = new IntersectionObserver(
      (entradas) => {
        for (const entrada of entradas) {
          if (entrada.isIntersecting) reanudar();
          else pausar();
        }
      },
      { threshold: 0 },
    );
    observador.observe(contenedor);

    const redimensionar = () => {
      const nuevoAncho = contenedor.clientWidth || ancho;
      const nuevoAlto = contenedor.clientHeight || alto;
      camara.aspect = nuevoAncho / nuevoAlto;
      camara.updateProjectionMatrix();
      renderer.setSize(nuevoAncho, nuevoAlto);
    };

    window.addEventListener("resize", redimensionar);

    contenedor.setAttribute("data-escena", "webgl");
    render();

    (window as unknown as { __hfEscena?: { renderer: WebGLRenderer } }).__hfEscena = {
      renderer,
    };
  } catch (error) {
    console.warn("[next-ia] la escena 3D no se pudo montar:", error);
    contenedor.setAttribute("data-escena", "fallback");
  }
}
