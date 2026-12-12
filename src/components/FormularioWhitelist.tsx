import { useRef, useState } from "react";
import { CircleCheck, Loader2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Toaster } from "@/components/ui/sonner";
import {
  enviarPostulacion,
  type AltaWaitlist,
  type PayloadWaitlist,
} from "@/lib/waitlistClient";

/**
 * Formulario de la lista de espera de los 15 Cupos Fundadores.
 *
 * Los nombres de campo y las reglas siguen el contrato del panel
 * (`docs/CONTRATO-WAITLIST.md`, `POST /api/waitlist`): `name`, `company`,
 * `email`, `phone`, `team_size`, `main_need`, `referral_code` y `website`
 * (trampa anti-bot, que tiene que ir vacía). La front NO manda `status` ni
 * `slot_type`: el estado de revisión lo decide el panel.
 *
 * El envío lo hace `src/lib/waitlistClient.ts` contra la API del panel. La
 * URL sale de `PUBLIC_API_URL` (la fija quien despliega, en el build): el
 * visitante no puede cambiarla. La landing es estática, así que la llamada
 * viaja por CORS: el panel tiene que permitir el origen de la landing.
 *
 * Sólo hay un camino de éxito: la API responde 201. Todo lo demás (409,
 * 422, 429, fallo de red) se muestra como lo que es — un envío que no
 * ocurrió — y nunca como una solicitud registrada.
 */

type Campo =
  | "name"
  | "company"
  | "email"
  | "phone"
  | "team_size"
  | "main_need"
  | "referral_code";

type Errores = Partial<Record<Campo, string>>;

/** Orden en que se busca el campo al que llevar el foco cuando hay errores. */
const CAMPOS_CON_ERROR: Campo[] = [
  "name",
  "email",
  "phone",
  "team_size",
  "main_need",
  "referral_code",
  "company",
];

const AYUDA_TELEFONO = "Entre 8 y 15 dígitos. Se acepta el prefijo internacional.";

export default function FormularioWhitelist() {
  const [errores, setErrores] = useState<Errores>({});
  const [estado, setEstado] = useState<"inactivo" | "enviando" | "exito" | "error">(
    "inactivo",
  );
  const [mensaje, setMensaje] = useState("");
  const [referido, setReferido] = useState("");
  const [confirmado, setConfirmado] = useState(false);
  const [alta, setAlta] = useState<AltaWaitlist | null>(null);

  const referencias = useRef<
    Partial<Record<Campo, HTMLInputElement | HTMLTextAreaElement | null>>
  >({});

  function registrar(campo: Campo) {
    return (nodo: HTMLInputElement | HTMLTextAreaElement | null) => {
      referencias.current[campo] = nodo;
    };
  }

  function construirPayload(datos: Record<string, string>): PayloadWaitlist {
    return {
      name: datos.name?.trim() ?? "",
      company: datos.company?.trim() ?? "",
      email: datos.email?.trim().toLowerCase() ?? "",
      phone: datos.phone?.trim() ?? "",
      team_size: Number.parseInt(datos.team_size ?? "", 10),
      main_need: datos.main_need?.trim() ?? "",
      referral_code: datos.referral_code?.trim() ?? "",
      website: datos.website ?? "",
    };
  }

  /** Mismas reglas que el servidor: la landing no acepta lo que la API rechazaría. */
  function validar(payload: PayloadWaitlist): Errores {
    const nuevos: Errores = {};

    if (payload.name.length < 2 || payload.name.length > 160) {
      nuevos.name = "Escribe tu nombre completo (entre 2 y 160 caracteres).";
    }
    if (payload.company.length > 160) {
      nuevos.company = "La empresa o el rubro no puede pasar de 160 caracteres.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(payload.email)) {
      nuevos.email = "Escribe un correo válido, por ejemplo nombre@empresa.cl.";
    }
    const digitos = payload.phone.replace(/\D/g, "");
    if (digitos.length < 8 || digitos.length > 15) {
      nuevos.phone = `El teléfono debe tener entre 8 y 15 dígitos. ${AYUDA_TELEFONO}`;
    }
    if (!Number.isFinite(payload.team_size) || payload.team_size < 1 || payload.team_size > 10000) {
      nuevos.team_size = "Escribe cuántas personas trabajan en el equipo (de 1 a 10000).";
    }
    if (payload.main_need.length < 10 || payload.main_need.length > 2000) {
      nuevos.main_need =
        "Cuéntanos qué te duele hoy, entre 10 y 2000 caracteres. Mientras más concreto, antes te respondemos.";
    }

    return nuevos;
  }

  function llevarElFocoAlPrimerError(errores: Errores) {
    const primero = CAMPOS_CON_ERROR.find((campo) => errores[campo]);
    if (primero) {
      referencias.current[primero]?.focus();
    }
  }

  async function manejarEnvio(evento: React.SyntheticEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (estado === "enviando") return;

    const formulario = evento.currentTarget;
    const datos = Object.fromEntries(new FormData(formulario).entries());
    const payload = construirPayload(datos as Record<string, string>);

    // Trampa anti-bot: si alguien la llenó, no se manda nada y no se explica por qué.
    if (payload.website !== "") {
      setEstado("error");
      setErrores({});
      setMensaje("");
      return;
    }

    const nuevos = validar(payload);
    setErrores(nuevos);

    if (Object.keys(nuevos).length > 0) {
      setEstado("error");
      setMensaje("Revisa los campos marcados: el detalle está escrito bajo cada uno.");
      llevarElFocoAlPrimerError(nuevos);
      toast.error("Faltan datos por completar", {
        description: "Revisa los campos marcados: el detalle está escrito bajo cada uno.",
      });
      return;
    }

    setEstado("enviando");
    setMensaje("");
    // Un intento nuevo invalida la confirmación del anterior: si este falla,
    // la página no puede seguir diciendo que la solicitud quedó registrada.
    setConfirmado(false);
    setAlta(null);
    toast.info("Enviando tu solicitud…", {
      description: "Se está mandando al sitio de Hefesto.",
    });

    const resultado = await enviarPostulacion(payload);

    if (resultado.estado === "exito") {
      setEstado("exito");
      setErrores({});
      setConfirmado(true);
      setAlta(resultado.datos);
      setReferido("");
      formulario.reset();
      toast.success("Solicitud registrada", {
        description: "Quedó anotada. Te contactamos si hay cupo.",
      });
      return;
    }

    // Todo lo que no sea 201 es un envío que no ocurrió: se dice tal cual.
    setEstado("error");
    setErrores(resultado.errores);
    setMensaje(resultado.mensaje);
    llevarElFocoAlPrimerError(resultado.errores);
    toast.error("No pudimos registrar la solicitud", {
      description: resultado.mensaje,
    });
  }

  const hayErrores = Object.keys(errores).length > 0;

  return (
    <>
      <form
        noValidate
        onSubmit={manejarEnvio}
        aria-describedby="whitelist-estado"
        className="rounded-[var(--hf-radius-lg)] border border-hf-border bg-hf-surface p-5 shadow-[0_18px_50px_-30px_rgba(2,6,23,0.9)] sm:p-7"
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-1">
            <Label htmlFor="wl-name" className="mb-1.5 text-[13px] text-hf-text">
              Nombre y apellido <span className="text-hf-accent">*</span>
            </Label>
            <Input
              id="wl-name"
              name="name"
              ref={registrar("name") as never}
              aria-invalid={errores.name ? true : undefined}
              aria-describedby={errores.name ? "wl-name-error" : undefined}
              className="h-11 border-hf-border-3 bg-hf-bg text-hf-text"
              placeholder="Ana Pérez"
              autoComplete="name"
            />
            {errores.name && (
              <p id="wl-name-error" className="mt-1.5 text-[12.5px] text-[#FCA5A5]">
                {errores.name}
              </p>
            )}
          </div>

          <div className="sm:col-span-1">
            <Label htmlFor="wl-company" className="mb-1.5 text-[13px] text-hf-text">
              Empresa o rubro <span className="text-hf-muted">(opcional)</span>
            </Label>
            <Input
              id="wl-company"
              name="company"
              ref={registrar("company") as never}
              aria-invalid={errores.company ? true : undefined}
              aria-describedby={errores.company ? "wl-company-error" : undefined}
              className="h-11 border-hf-border-3 bg-hf-bg text-hf-text"
              placeholder="Comercial Los Andes"
              autoComplete="organization"
            />
            {errores.company && (
              <p id="wl-company-error" className="mt-1.5 text-[12.5px] text-[#FCA5A5]">
                {errores.company}
              </p>
            )}
          </div>

          <div className="sm:col-span-1">
            <Label htmlFor="wl-email" className="mb-1.5 text-[13px] text-hf-text">
              Correo de trabajo <span className="text-hf-accent">*</span>
            </Label>
            <Input
              id="wl-email"
              name="email"
              type="email"
              inputMode="email"
              ref={registrar("email") as never}
              aria-invalid={errores.email ? true : undefined}
              aria-describedby={
                errores.email ? "wl-email-error" : "wl-email-ayuda"
              }
              className="h-11 border-hf-border-3 bg-hf-bg text-hf-text"
              placeholder="ana@empresa.cl"
              autoComplete="email"
            />
            {errores.email ? (
              <p id="wl-email-error" className="mt-1.5 text-[12.5px] text-[#FCA5A5]">
                {errores.email}
              </p>
            ) : (
              <p id="wl-email-ayuda" className="mt-1.5 text-[12.5px] text-hf-muted">
                Un solo correo por postulación: es el que identifica tu lugar.
              </p>
            )}
          </div>

          <div className="sm:col-span-1">
            <Label htmlFor="wl-phone" className="mb-1.5 text-[13px] text-hf-text">
              WhatsApp o teléfono <span className="text-hf-accent">*</span>
            </Label>
            <Input
              id="wl-phone"
              name="phone"
              type="tel"
              inputMode="tel"
              ref={registrar("phone") as never}
              aria-invalid={errores.phone ? true : undefined}
              aria-describedby={errores.phone ? "wl-phone-error" : undefined}
              className="h-11 border-hf-border-3 bg-hf-bg text-hf-text"
              placeholder="+56 9 1234 5678"
              autoComplete="tel"
            />
            {errores.phone && (
              <p id="wl-phone-error" className="mt-1.5 text-[12.5px] text-[#FCA5A5]">
                {errores.phone}
              </p>
            )}
          </div>

          <div className="sm:col-span-1">
            <Label htmlFor="wl-team_size" className="mb-1.5 text-[13px] text-hf-text">
              Tamaño del equipo <span className="text-hf-accent">*</span>
            </Label>
            <Input
              id="wl-team_size"
              name="team_size"
              type="number"
              inputMode="numeric"
              min={1}
              max={10000}
              step={1}
              ref={registrar("team_size") as never}
              aria-invalid={errores.team_size ? true : undefined}
              aria-describedby={
                errores.team_size ? "wl-team_size-error" : "wl-team_size-ayuda"
              }
              className="h-11 border-hf-border-3 bg-hf-bg text-hf-text"
              placeholder="8"
            />
            {errores.team_size ? (
              <p id="wl-team_size-error" className="mt-1.5 text-[12.5px] text-[#FCA5A5]">
                {errores.team_size}
              </p>
            ) : (
              <p id="wl-team_size-ayuda" className="mt-1.5 text-[12.5px] text-hf-muted">
                Cuántas personas trabajan en la empresa.
              </p>
            )}
          </div>

          <div className="sm:col-span-1">
            <Label htmlFor="wl-referral_code" className="mb-1.5 text-[13px] text-hf-text">
              Código de referido <span className="text-hf-muted">(opcional)</span>
            </Label>
            <Input
              id="wl-referral_code"
              name="referral_code"
              value={referido}
              onChange={(evento) => setReferido(evento.target.value)}
              ref={registrar("referral_code") as never}
              aria-invalid={errores.referral_code ? true : undefined}
              aria-describedby={errores.referral_code ? "wl-referral_code-error" : undefined}
              className="h-11 border-hf-border-3 bg-hf-bg text-hf-text"
              placeholder="NEXTIA-XXXX"
            />
            {errores.referral_code && (
              <p
                id="wl-referral_code-error"
                className="mt-1.5 text-[12.5px] text-[#FCA5A5]"
              >
                {errores.referral_code}
              </p>
            )}
          </div>

          <div className="sm:col-span-2">
            <Label htmlFor="wl-main_need" className="mb-1.5 text-[13px] text-hf-text">
              Necesidad principal <span className="text-hf-accent">*</span>
            </Label>
            <Textarea
              id="wl-main_need"
              name="main_need"
              rows={4}
              maxLength={2000}
              ref={registrar("main_need") as never}
              aria-invalid={errores.main_need ? true : undefined}
              aria-describedby={
                errores.main_need ? "wl-main_need-error" : "wl-main_need-ayuda"
              }
              className="min-h-[104px] border-hf-border-3 bg-hf-bg text-hf-text"
              placeholder="Ejemplo: carries las boletas en Excel y las pierde una por una; necesito factura, cobro y que me avise por WhatsApp."
            />
            {errores.main_need ? (
              <p id="wl-main_need-error" className="mt-1.5 text-[12.5px] text-[#FCA5A5]">
                {errores.main_need}
              </p>
            ) : (
              <p id="wl-main_need-ayuda" className="mt-1.5 text-[12.5px] text-hf-muted">
                Mientras más concreto, antes te respondemos.
              </p>
            )}
          </div>

          {/*
            Trampa anti-bot: tiene que viajar vacía. Va fuera de pantalla y
            fuera del recorrido del teclado: si alguien la llena, el envío se
            descarta sin explicar por qué.
          */}
          <div className="hidden" aria-hidden="true">
            <label htmlFor="wl-website">Sitio web</label>
            <input
              id="wl-website"
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              defaultValue=""
            />
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Button
            type="submit"
            disabled={estado === "enviando"}
            className="h-11 bg-hf-accent px-5 font-bold text-hf-on-accent hover:bg-hf-accent-strong"
          >
            {estado === "enviando" ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Enviando…
              </>
            ) : (
              "Solicitar un cupo fundador"
            )}
          </Button>
          <p className="text-[12px] text-hf-muted">
            Los campos con <span className="text-hf-accent">*</span> son obligatorios.
          </p>
        </div>

        <p
          id="whitelist-estado"
          role="status"
          aria-live="polite"
          className="mt-4 flex items-start gap-2 rounded-[var(--hf-radius-sm)] border border-hf-border bg-hf-bg px-3.5 py-3 text-[13px] text-hf-muted"
        >
          {estado === "exito" ? (
            <CircleCheck className="mt-0.5 size-4 shrink-0 text-hf-ia" aria-hidden="true" />
          ) : estado === "error" && hayErrores ? (
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-hf-accent" aria-hidden="true" />
          ) : null}
          <span>
            {estado === "exito"
              ? "Solicitud registrada: tus datos se enviaron al sitio de Hefesto para gestionar la postulación. El equipo revisa la lista de espera y te contacta si hay cupo."
              : estado === "enviando"
                ? "Enviando tu solicitud…"
                : estado === "error"
                  ? (mensaje ||
                    "No pudimos registrar la solicitud: revisa los campos marcados arriba.")
                  : "Este formulario envía tus datos al sitio de Hefesto para gestionar la solicitud. El equipo revisa la lista de espera y te contacta si hay cupo."}
          </span>
        </p>
      </form>

      {confirmado && (
        <p className="mt-4 text-[12.5px] text-hf-muted">
          Estado de la solicitud:{" "}
          <span className="font-semibold text-hf-ia">recibida</span>.
          {alta?.slot_type === "founder"
            ? " Quedó anotada como cupo fundador."
            : alta?.slot_type === "waitlist"
              ? " Quedó en la lista de espera: los quince cupos ya estaban tomados."
              : ""}
        </p>
      )}

      <Toaster theme="dark" position="bottom-center" richColors closeButton />
    </>
  );
}
