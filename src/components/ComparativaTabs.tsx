import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { COMPARATIVA } from "@/data/comparativa";

/**
 * Comparativa «Antes vs. Después».
 *
 * Las pestañas existen para que la tabla se lea en móvil sin scroll horizontal
 * y para separar lo que comparamos de cómo lo medimos. El servidor renderiza
 * este componente en el HTML estático: la tabla está en el código de la página
 * aunque el JavaScript no llegue a cargar.
 */
export default function ComparativaTabs() {
  return (
    <Tabs defaultValue="comparativa" className="w-full">
      <TabsList className="group-data-horizontal/tabs:h-auto h-auto w-full flex-wrap justify-start gap-1 rounded-[var(--hf-radius-sm)] border border-hf-border bg-hf-surface p-1">
        <TabsTrigger
          value="comparativa"
          className="min-h-[40px] rounded-[6px] px-3 py-2 text-[13px] data-[state=active]:bg-hf-accent data-[state=active]:text-hf-on-accent"
        >
          Antes vs. Después
        </TabsTrigger>
        <TabsTrigger
          value="medicion"
          className="min-h-[40px] rounded-[6px] px-3 py-2 text-[13px] data-[state=active]:bg-hf-accent data-[state=active]:text-hf-on-accent"
        >
          Cómo se mide
        </TabsTrigger>
        <TabsTrigger
          value="limites"
          className="min-h-[40px] rounded-[6px] px-3 py-2 text-[13px] data-[state=active]:bg-hf-accent data-[state=active]:text-hf-on-accent"
        >
          Qué no prometemos
        </TabsTrigger>
      </TabsList>

      <TabsContent value="comparativa" className="mt-6">
        {/* Tabla en escritorio */}
        <div className="hidden overflow-hidden rounded-[var(--hf-radius-lg)] border border-hf-border md:block">
          <table className="w-full border-collapse text-left text-[13.5px]">
            <caption className="sr-only">
              Comparativa entre el estado actual auditado y el estado después de
              la transformación, por dimensión.
            </caption>
            <thead>
              <tr className="bg-hf-surface-2">
                <th scope="col" className="px-4 py-3 text-[12px] font-bold tracking-wide text-hf-text uppercase">
                  Dimensión
                </th>
                <th scope="col" className="px-4 py-3 text-[12px] font-bold tracking-wide text-hf-muted uppercase">
                  Antes (lo que se audita)
                </th>
                <th scope="col" className="px-4 py-3 text-[12px] font-bold tracking-wide text-hf-text uppercase">
                  Después (lo que queda)
                </th>
              </tr>
            </thead>
            <tbody>
              {COMPARATIVA.map((fila) => (
                <tr key={fila.dimension} className="border-t border-hf-border align-top">
                  <th scope="row" className="px-4 py-3.5 font-semibold text-hf-text">
                    {fila.dimension}
                  </th>
                  <td className="px-4 py-3.5 leading-relaxed text-hf-muted">{fila.antes}</td>
                  <td className="px-4 py-3.5 leading-relaxed text-hf-text">{fila.despues}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mismo contenido en tarjetas para móvil */}
        <ul className="space-y-3 md:hidden">
          {COMPARATIVA.map((fila) => (
            <li
              key={fila.dimension}
              className="rounded-[var(--hf-radius-lg)] border border-hf-border bg-hf-surface p-4"
            >
              <h3 className="text-[14px] font-bold text-hf-text">{fila.dimension}</h3>
              <p className="mt-3 text-[12px] font-bold tracking-wide text-hf-muted uppercase">
                Antes
              </p>
              <p className="mt-1 text-[13.5px] leading-relaxed text-hf-muted">{fila.antes}</p>
              <p className="mt-3 text-[12px] font-bold tracking-wide text-hf-accent uppercase">
                Después
              </p>
              <p className="mt-1 text-[13.5px] leading-relaxed text-hf-text">{fila.despues}</p>
            </li>
          ))}
        </ul>
      </TabsContent>

      <TabsContent value="medicion" className="mt-6">
        <ul className="grid gap-4 md:grid-cols-2">
          {COMPARATIVA.map((fila) => (
            <li
              key={fila.dimension}
              className="rounded-[var(--hf-radius-lg)] border border-hf-border bg-hf-surface p-4"
            >
              <p className="flex items-center gap-2 text-[13.5px] font-bold text-hf-text">
                <span className="rounded-full border border-hf-ia px-2 py-0.5 text-[11px] font-bold text-hf-ia">
                  {fila.etapa}
                </span>
                {fila.dimension}
              </p>
              <p className="mt-2 text-[13.5px] leading-relaxed text-hf-muted">{fila.medicion}</p>
            </li>
          ))}
        </ul>
      </TabsContent>

      <TabsContent value="limites" className="mt-6">
        <div className="grid gap-4 md:grid-cols-3">
          <article className="rounded-[var(--hf-radius-lg)] border border-hf-border bg-hf-surface p-5">
            <h3 className="text-[14px] font-bold text-hf-text">No hay porcentajes</h3>
            <p className="mt-2 text-[13.5px] leading-relaxed text-hf-muted">
              Un «-70 % de horas» sin medición propia es marketing. Publicamos el
              criterio de medición y el resultado de cada auditoría, caso por
              caso.
            </p>
          </article>
          <article className="rounded-[var(--hf-radius-lg)] border border-hf-border bg-hf-surface p-5">
            <h3 className="text-[14px] font-bold text-hf-text">Sin promesas de plazo</h3>
            <p className="mt-2 text-[13.5px] leading-relaxed text-hf-muted">
              La duración depende del proceso y de qué tan accesible está la
              información de partida. Se define después del Intake, con los
              números a la vista.
            </p>
          </article>
          <article className="rounded-[var(--hf-radius-lg)] border border-hf-border bg-hf-surface p-5">
            <h3 className="text-[14px] font-bold text-hf-text">Arquitectura ≠ producto listo</h3>
            <p className="mt-2 text-[13.5px] leading-relaxed text-hf-muted">
              La arquitectura es el diseño de la plataforma. Lo que opera hoy en
              tu empresa se construye en el Intake, en etapas, sobre tus
              procesos.
            </p>
          </article>
        </div>
      </TabsContent>
    </Tabs>
  );
}
