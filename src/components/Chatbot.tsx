import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2, MessageCircle, Send, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Input } from "@/components/ui/input";
import { askChatbot, crearSessionId } from "@/lib/chatbotClient";
import { CATEGORIAS, PREGUNTAS } from "@/data/preguntas";

type Mensaje = {
  id: string;
  rol: "asistente" | "persona";
  texto: string;
};

const SALUDO =
  "Hola. Soy el asistente de Next-IA (Powered by Hefesto). Respondo con la documentación de la plataforma; si tu caso no está aquí, escríbenos por Instagram @next_ia.cl.";

export default function Chatbot() {
  const [abierto, setAbierto] = useState(false);
  const [mensajes, setMensajes] = useState<Mensaje[]>([
    { id: "saludo", rol: "asistente", texto: SALUDO },
  ]);
  const [borrador, setBorrador] = useState("");
  const [pensando, setPensando] = useState(false);
  const [categoriaAbierta, setCategoriaAbierta] = useState(CATEGORIAS[0] ?? "");

  const entradaRef = useRef<HTMLInputElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const sessionId = useRef<string>(crearSessionId());
  /* El elemento que abrio el panel: al cerrar, el foco vuelve a el. Los CTA
     del hero abren el asistente desde fuera de la isla, asi que no siempre es
     el boton flotante (el disparador de Radix). */
  const disparadorRef = useRef<HTMLElement | null>(null);

  const porCategoria = useMemo(() => {
    const mapa = new Map<string, typeof PREGUNTAS>();
    for (const pregunta of PREGUNTAS) {
      const lista = mapa.get(pregunta.categoria) ?? [];
      lista.push(pregunta);
      mapa.set(pregunta.categoria, lista);
    }
    return mapa;
  }, []);

  /* El fondo de la página se vuelve `inert` mientras el panel está abierto: el
     foco no puede escaparse al contenido de atrás. El overlay del diálogo vive
     en un portal fuera de ese contenedor, así que no se queda sin foco. */
  useEffect(() => {
    const contenido = document.getElementById("contenido-pagina");
    if (!contenido) return;
    if (abierto) {
      contenido.setAttribute("inert", "");
    } else {
      contenido.removeAttribute("inert");
    }
    return () => contenido.removeAttribute("inert");
  }, [abierto]);

  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [mensajes, pensando]);

  /* Los CTA del hero abren el asistente desde fuera de la isla. */
  useEffect(() => {
    const abrir = () => {
      disparadorRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setAbierto(true);
    };
    window.addEventListener("hf:abrir-chat", abrir);
    return () => window.removeEventListener("hf:abrir-chat", abrir);
  }, []);

  /* Abrir y cerrar el panel.

     Al abrir se recuerda quién lo abrió (el botón flotante o el CTA del hero):
     Radix sólo conoce su propio disparador, y el hero abre el asistente desde
     fuera de la isla.

     Al cerrar, el `inert` del fondo se quita ANTES de que Radix devuelva el
     foco: si el disparador sigue `inert`, el foco no puede volver a él y se
     queda dentro del diálogo ya cerrado. */
  const cambiar = (abierto: boolean) => {
    if (abierto) {
      disparadorRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
    } else {
      document.getElementById("contenido-pagina")?.removeAttribute("inert");
    }
    setAbierto(abierto);
  };

  const enviar = useCallback(async (texto: string) => {
    const limpio = texto.trim();
    if (!limpio) return;

    setBorrador("");
    setMensajes((previos) => [
      ...previos,
      { id: `p-${Date.now()}`, rol: "persona", texto: limpio },
    ]);
    setPensando(true);

    try {
      const respuesta = await askChatbot(limpio, { sessionId: sessionId.current });
      setMensajes((previos) => [
        ...previos,
        { id: `a-${Date.now()}`, rol: "asistente", texto: respuesta.reply },
      ]);
    } catch {
      setMensajes((previos) => [
        ...previos,
        {
          id: `a-${Date.now()}`,
          rol: "asistente",
          texto: "No pude responder en este momento. Prueba con una de las preguntas sugeridas o escríbenos por Instagram @next_ia.cl.",
        },
      ]);
    } finally {
      setPensando(false);
    }
  }, []);

  return (
    <Dialog open={abierto} onOpenChange={cambiar} modal={false}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="default"
          size="icon-lg"
          aria-label="Abrir el asistente de Next-IA"
          className="hf-cursor-magnetic fixed right-4 bottom-4 z-[60] size-14 rounded-full bg-hf-accent text-hf-on-accent shadow-[0_10px_30px_-8px_rgba(249,115,22,0.6)] hover:bg-hf-accent-strong sm:right-6 sm:bottom-6"
        >
          <MessageCircle className="size-6" aria-hidden="true" />
        </Button>
      </DialogTrigger>

      <DialogContent
        aria-modal="true"
        className="flex max-h-[85vh] flex-col gap-0 overflow-hidden border-hf-border bg-hf-surface p-0 text-hf-text sm:max-w-md"
        onOpenAutoFocus={(evento) => {
          evento.preventDefault();
          entradaRef.current?.focus();
        }}
        onCloseAutoFocus={(evento) => {
          /* Sin esto Radix devuelve el foco a su propio disparador (el boton
             flotante), que no es el elemento que abrio el panel cuando se
             abre desde un CTA del hero. Si no hay disparador propio, se deja
             que Radix haga su trabajo: si no, el foco se pierde. */
          const destino = disparadorRef.current;
          if (destino && destino.isConnected) {
            evento.preventDefault();
            destino.focus();
          }
        }}
      >
        <DialogHeader className="gap-1 border-b border-hf-border px-5 py-4">
          <DialogTitle className="flex items-center gap-2 text-base font-bold">
            <Sparkles className="size-4 text-hf-ia" aria-hidden="true" />
            Asistente Next-IA
          </DialogTitle>
          <DialogDescription className="text-[13px] text-hf-muted">
            Respuestas sobre la plataforma, sin salir de este sitio.
          </DialogDescription>
        </DialogHeader>

        <div
          ref={logRef}
          role="log"
          aria-live="polite"
          aria-label="Conversación con el asistente"
          className="flex-1 space-y-3 overflow-y-auto px-5 py-4"
        >
          {mensajes.map((mensaje) => (
            <p
              key={mensaje.id}
              className={
                mensaje.rol === "persona"
                  ? "ml-auto max-w-[85%] rounded-[var(--hf-radius)] rounded-br-sm bg-hf-accent px-3.5 py-2 text-[13.5px] leading-relaxed text-hf-on-accent"
                  : "max-w-[92%] rounded-[var(--hf-radius)] rounded-bl-sm border border-hf-border bg-hf-bg px-3.5 py-2 text-[13.5px] leading-relaxed text-hf-text"
              }
            >
              {mensaje.texto}
            </p>
          ))}
          {pensando && (
            <p className="flex items-center gap-2 text-[13px] text-hf-muted">
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              Buscando la respuesta…
            </p>
          )}
        </div>

        <div className="border-t border-hf-border px-5 py-3">
          <Accordion
            type="single"
            collapsible
            value={categoriaAbierta}
            onValueChange={setCategoriaAbierta}
            className="mb-3"
          >
            {[...porCategoria.entries()].map(([categoria, preguntas]) => (
              <AccordionItem key={categoria} value={categoria}>
                <AccordionTrigger className="min-h-[36px] py-1.5 text-[13px] hover:no-underline">
                  {categoria}
                </AccordionTrigger>
                <AccordionContent>
                  <ul className="flex flex-wrap gap-2 pb-1">
                    {preguntas.map((pregunta) => (
                      <li key={pregunta.id}>
                        <button
                          type="button"
                          onClick={() => void enviar(pregunta.pregunta)}
                          className="min-h-[36px] rounded-full border border-hf-border-3 bg-hf-bg px-3 py-1.5 text-left text-[12.5px] leading-snug text-hf-text transition-colors duration-[var(--hf-dur)] hover:border-hf-accent hover:text-hf-text"
                        >
                          {pregunta.pregunta}
                        </button>
                      </li>
                    ))}
                  </ul>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>

          <form
            className="flex items-end gap-2"
            onSubmit={(evento) => {
              evento.preventDefault();
              void enviar(borrador);
            }}
          >
            <div className="flex-1">
              <label
                htmlFor="chatbot-consulta"
                className="mb-1 block text-[12px] font-medium text-hf-muted"
              >
                Escribe tu consulta
              </label>
              <Input
                id="chatbot-consulta"
                ref={entradaRef}
                value={borrador}
                onChange={(evento) => setBorrador(evento.target.value)}
                placeholder="Por ejemplo: ¿cómo migran sin pedir claves?"
                autoComplete="off"
                className="border-hf-border-3 bg-hf-bg text-hf-text placeholder:text-hf-muted"
              />
            </div>
            <Button
              type="submit"
              size="icon"
              aria-label="Enviar la consulta al asistente"
              disabled={pensando || borrador.trim() === ""}
              className="size-10 shrink-0 bg-hf-accent text-hf-on-accent hover:bg-hf-accent-strong"
            >
              <Send className="size-4" aria-hidden="true" />
            </Button>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
