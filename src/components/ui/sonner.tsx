import type React from "react"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"

// Adaptación del componente generado por el CLI de shadcn: la landing es
// oscura por diseño (una sola superficie, no dos temas), así que el aviso se
// fija en `dark` en vez de consultar `next-themes`. Se ahorra la dependencia
// `next-themes`, que no aporta nada en una página sin selector de tema.
const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="dark"
      className="toaster group"
      icons={{
        success: (
          <CircleCheckIcon className="size-4" />
        ),
        info: (
          <InfoIcon className="size-4" />
        ),
        warning: (
          <TriangleAlertIcon className="size-4" />
        ),
        error: (
          <OctagonXIcon className="size-4" />
        ),
        loading: (
          <Loader2Icon className="size-4 animate-spin" />
        ),
      }}
      style={
        {
          "--normal-bg": "var(--hf-surface)",
          "--normal-text": "var(--hf-text)",
          "--normal-border": "var(--hf-border)",
          "--border-radius": "var(--hf-radius)",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "cn-toast border-hf-border bg-hf-surface text-hf-text",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
