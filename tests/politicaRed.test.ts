/**
 * La lista blanca de destinos externos no se puede saltar por prefijo.
 *
 * El arnés (`scripts/verificar-visual.mjs`) falla cuando el navegador pide
 * algo que no sea a los destinos que el diseño autoriza. La comparación tiene
 * que ser de ORIGEN, no de prefijo: `startsWith("https://api.ejemplo.cl")`
 * también acepta `https://api.ejemplo.cl.otro.tld`, que es otro dominio (y
 * otro dueño), y por ahí se colaría una fuga de datos a un tercero.
 *
 * Lo que se comprueba:
 *
 *  1. El destino del origen permitido exacto se acepta.
 *  2. Un destino que sólo EMPIEZA por el origen permitido se rechaza.
 *  3. Una URL que no parsea se rechaza (fail closed).
 *  4. Una regla con ruta sólo acepta esa ruta exacta, nunca un prefijo.
 *  5. Una regla de origen acepta cualquier ruta de ese origen.
 */
import { describe, expect, it, vi } from "vitest";

import { anotarExterna, clasificarUrl, destinosInesperados } from "../scripts/politica-red.mjs";

interface Destino {
  destino: string;
  veces: number;
}

/** Los destinos observados, con la forma que usa el arnés. */
const observados = (...destinos: string[]): Destino[] =>
  destinos.map((destino) => ({ destino, veces: 1 }));

describe("política de red · los destinos permitidos se comparan por origen", () => {
  it("acepta el destino del origen permitido", () => {
    const inesperados = destinosInesperados(observados("https://api.ejemplo.cl/hola"), [
      "https://api.ejemplo.cl",
    ]);

    expect(inesperados).toEqual([]);
  });

  it("rechaza un destino que sólo empieza por el origen permitido", () => {
    const inesperados = destinosInesperados(
      observados("https://api.ejemplo.cl.otro.tld/hola"),
      ["https://api.ejemplo.cl"],
    );

    expect(inesperados.map((d) => d.destino)).toEqual([
      "https://api.ejemplo.cl.otro.tld/hola",
    ]);
  });

  it("rechaza una URL que no parsea", () => {
    const inesperados = destinosInesperados(observados("no-es-una-url"), [
      "https://api.ejemplo.cl",
    ]);

    expect(inesperados).toHaveLength(1);
  });

  it("una regla con ruta sólo acepta esa ruta exacta", () => {
    const permitidos = ["https://api.ejemplo.cl/webhook/next-ia"];

    expect(
      destinosInesperados(observados("https://api.ejemplo.cl/webhook/next-ia"), permitidos),
    ).toEqual([]);
    expect(
      destinosInesperados(
        observados("https://api.ejemplo.cl/webhook/next-ia/otro"),
        permitidos,
      ),
    ).toHaveLength(1);
    expect(destinosInesperados(observados("https://api.ejemplo.cl/otra"), permitidos)).toHaveLength(
      1,
    );
  });

  it("una regla de origen acepta cualquier ruta de ese origen", () => {
    const inesperados = destinosInesperados(
      observados("https://api.ejemplo.cl/lo/que/sea", "https://api.ejemplo.cl"),
      ["https://api.ejemplo.cl"],
    );

    expect(inesperados).toEqual([]);
  });

  it("el usuario y el puerto no se cuelan en la comparación", () => {
    const inesperados = destinosInesperados(
      observados(
        "https://api.ejemplo.cl@otro.tld/hola",
        "https://otro.tld/?origen=https://api.ejemplo.cl",
      ),
      ["https://api.ejemplo.cl"],
    );

    expect(inesperados).toHaveLength(2);
  });
});

/**
 * `[4]` del arnés: la clave del mapa de destinos externos tiene que ser la URL
 * (cadena), no el método `url` de la petición de Playwright. Con el método como
 * clave todas las peticiones caían en una sola entrada «(url no parseable)».
 */
describe("anotarExterna", () => {
  const base = "http://127.0.0.1:4321/";

  it("anota la URL como cadena, una vez, llamando a url() una sola vez", () => {
    const mapa = new Map();
    const peticion = { url: vi.fn(() => "https://externo.test/a.js") };
    anotarExterna(mapa, peticion, base);
    expect([...mapa.keys()]).toEqual(["https://externo.test/a.js"]);
    for (const clave of mapa.keys()) {
      expect(typeof clave).toBe("string");
      expect(typeof clave).not.toBe("function");
    }
    expect(mapa.get("https://externo.test/a.js")).toBe(1);
    expect(peticion.url).toHaveBeenCalledTimes(1);
  });

  it("cuenta repeticiones y no anota lo propio ni lo especial", () => {
    const mapa = new Map();
    const peticion = { url: vi.fn(() => "https://externo.test/a.js") };
    anotarExterna(mapa, peticion, base);
    anotarExterna(mapa, peticion, base);
    expect(mapa.get("https://externo.test/a.js")).toBe(2);
    expect(peticion.url).toHaveBeenCalledTimes(2);

    anotarExterna(mapa, { url: () => "http://127.0.0.1:4321/x.css" }, base);
    anotarExterna(mapa, { url: () => "data:image/png;base64,AAAA" }, base);
    expect(mapa.size).toBe(1);
  });

  it("una URL que no parsea se clasifica como externa (fail closed)", () => {
    expect(clasificarUrl("no es url", base).tipo).toBe("externo");
  });
});
