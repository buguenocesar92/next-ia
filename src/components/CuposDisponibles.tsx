import { useEffect, useState } from "react";

import { consultarCupos, type CuposWaitlist } from "@/lib/waitlistClient";

/**
 * Estado de la lista de espera: los agregados que publica el panel
 * (`GET /api/waitlist/cupos`: total, confirmados y disponibles).
 *
 * Si la API no está configurada o no responde, el bloque se queda con «—»:
 * no se inventa ninguna cifra. El total de la tanda (15) sí es un dato
 * declarado del producto — es el titular de la sección — y por eso es el
 * único número que se muestra sin API.
 */
export default function CuposDisponibles() {
  const [cupos, setCupos] = useState<CuposWaitlist | null>(null);

  useEffect(() => {
    let vigente = true;

    consultarCupos().then((datos) => {
      if (vigente) {
        setCupos(datos);
      }
    });

    return () => {
      vigente = false;
    };
  }, []);

  return (
    <dl className="mt-3 grid grid-cols-3 gap-4 text-center">
      <div>
        <dt className="text-[13px] text-hf-muted">Cupos</dt>
        <dd className="mt-1 font-mono text-[22px] tabular-nums text-hf-text">
          {cupos?.total ?? 15}
        </dd>
      </div>
      <div>
        <dt className="text-[13px] text-hf-muted">Confirmados</dt>
        <dd className="mt-1 font-mono text-[22px] tabular-nums text-hf-text">
          {cupos?.used ?? "—"}
        </dd>
      </div>
      <div>
        <dt className="text-[13px] text-hf-muted">Disponibles</dt>
        <dd className="mt-1 font-mono text-[22px] tabular-nums text-hf-text">
          {cupos?.available ?? "—"}
        </dd>
      </div>
    </dl>
  );
}
