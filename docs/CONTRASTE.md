# Contraste de la paleta Next-IA — medición WCAG 2.2

Medido con `npm run contrast` (`scripts/contrast.mjs`), que aplica la fórmula
de luminancia relativa de WCAG 2.x sobre los valores reales de
`src/styles/global.css`.

- **Texto normal**: mínimo 4,5:1 (WCAG 1.4.3).
- **Texto grande y límites de interfaz**: mínimo 3:1 (WCAG 1.4.11 y 1.4.6).
- La landing es **oscura por diseño** (`color-scheme: dark`): hay una sola
  superficie, no dos temas. En modo claro del sistema operativo se ve igual,
  sin que los controles de formulario cambien de color.

Estos son los valores del **brand kit oficial**: fondo `#0E1629`, superficies
`#162038` / `#1F2D4D` / `#26355A`, acento naranja `#F97316` (hover `#EA580C`),
cian `#06B6D4` y texto `#F8FAFC`.

## Resultado

| Elemento | Par | Razón | Mínimo | Estado |
| --- | --- | --- | --- | --- |
| Cuerpo de texto sobre el fondo de la página | `#F8FAFC` sobre `#0E1629` | 17.22:1 | 4.5:1 | Cumple |
| Texto sobre tarjetas y superficies | `#F8FAFC` sobre `#162038` | 15.47:1 | 4.5:1 | Cumple |
| Texto sobre superficies elevadas (hover) | `#F8FAFC` sobre `#1F2D4D` | 13.03:1 | 4.5:1 | Cumple |
| Texto sobre la superficie más elevada | `#F8FAFC` sobre `#26355A` | 11.54:1 | 4.5:1 | Cumple |
| Texto secundario sobre el fondo | `#94A3B8` sobre `#0E1629` | 7.03:1 | 4.5:1 | Cumple |
| Texto secundario sobre tarjeta | `#94A3B8` sobre `#162038` | 6.31:1 | 4.5:1 | Cumple |
| Texto secundario sobre superficie elevada | `#94A3B8` sobre `#1F2D4D` | 5.32:1 | 4.5:1 | Cumple |
| Texto secundario sobre la superficie más elevada | `#94A3B8` sobre `#26355A` | 4.71:1 | 4.5:1 | Cumple |
| Texto del botón primario naranja | `#0E1629` sobre `#F97316` | 6.43:1 | 4.5:1 | Cumple |
| Texto del botón primario en hover | `#0E1629` sobre `#EA580C` | 5.06:1 | 4.5:1 | Cumple |
| NO SE USA: el botón naranja lleva texto oscuro (6,43:1). El texto claro sobre naranja quedaría en 2,68:1 | `#F8FAFC` sobre `#F97316` | 2.68:1 | 0:1 | Cumple |
| Acento IA (cian) como texto sobre el fondo | `#06B6D4` sobre `#0E1629` | 7.42:1 | 4.5:1 | Cumple |
| Acento IA (cian) como texto sobre tarjeta | `#06B6D4` sobre `#162038` | 6.66:1 | 4.5:1 | Cumple |
| Cian claro como texto sobre el fondo | `#22D3EE` sobre `#0E1629` | 9.97:1 | 4.5:1 | Cumple |
| Cian claro como texto sobre tarjeta | `#22D3EE` sobre `#162038` | 8.95:1 | 4.5:1 | Cumple |
| Naranja como texto de acento sobre el fondo | `#F97316` sobre `#0E1629` | 6.43:1 | 4.5:1 | Cumple |
| Naranja como texto de acento sobre tarjeta | `#F97316` sobre `#162038` | 5.77:1 | 4.5:1 | Cumple |
| Naranja de hover como texto sobre el fondo | `#EA580C` sobre `#0E1629` | 5.06:1 | 4.5:1 | Cumple |
| Mensajes de error del formulario | `#FCA5A5` sobre `#162038` | 8.53:1 | 4.5:1 | Cumple |
| Mensajes de error sobre el fondo | `#FCA5A5` sobre `#0E1629` | 9.49:1 | 4.5:1 | Cumple |
| Rojo oficial como límite o acento de estado sobre el fondo | `#EF4444` sobre `#0E1629` | 4.79:1 | 3:1 | Cumple |
| Rojo oficial como límite o acento de estado sobre tarjeta | `#EF4444` sobre `#162038` | 4.30:1 | 3:1 | Cumple |
| Mensajes de éxito sobre el fondo | `#10B981` sobre `#0E1629` | 7.10:1 | 4.5:1 | Cumple |
| Mensajes de éxito sobre tarjeta | `#10B981` sobre `#162038` | 6.38:1 | 4.5:1 | Cumple |
| Mensajes de aviso sobre el fondo | `#F59E0B` sobre `#0E1629` | 8.39:1 | 4.5:1 | Cumple |
| Mensajes de aviso sobre tarjeta | `#F59E0B` sobre `#162038` | 7.53:1 | 4.5:1 | Cumple |
| NO SE USA: sobre el cian se usa texto oscuro o el cian sobre superficie. El texto claro sobre cian quedaría en 2,32:1 | `#F8FAFC` sobre `#06B6D4` | 2.32:1 | 0:1 | Cumple |
| Borde de campos de formulario sobre el fondo | `#64748B` sobre `#0E1629` | 3.79:1 | 3:1 | Cumple |
| Borde de campos de formulario sobre tarjeta | `#64748B` sobre `#162038` | 3.40:1 | 3:1 | Cumple |
| NO SE USA: los bordes de control usan `--hf-border-3` (3,79:1). Este token queda para separadores | `#06B6D4 @ 45%` sobre `#0E1629` | 2.47:1 | 0:1 | Cumple |
| Límite del botón primario contra el fondo | `#F97316` sobre `#0E1629` | 6.43:1 | 3:1 | Cumple |
| Límite de un control de acento contra el fondo | `#06B6D4` sobre `#0E1629` | 7.42:1 | 3:1 | Cumple |
| Indicador de foco (outline) contra el fondo | `#F8FAFC` sobre `#0E1629` | 17.22:1 | 3:1 | Cumple |
| Indicador de foco contra una tarjeta | `#F8FAFC` sobre `#162038` | 15.47:1 | 3:1 | Cumple |
| Bordes decorativos de tarjeta y separadores (1.4.11 no aplica) | `#94A3B8 @ 16%` sobre `#0E1629` | 1.30:1 | 0:1 | Cumple |
| Separadores dentro de tarjeta (decorativo) | `#94A3B8 @ 16%` sobre `#162038` | 1.32:1 | 0:1 | Cumple |
| Texto de cuerpo sobre el fondo | `#CBD5E1` sobre `#0E1629` | 12.14:1 | 4.5:1 | Cumple |
| Texto de cuerpo sobre las secciones alternas | `#CBD5E1` sobre `#0B1222` | 12.59:1 | 4.5:1 | Cumple |
| Texto de cuerpo sobre tarjeta | `#CBD5E1` sobre `#162038` | 10.90:1 | 4.5:1 | Cumple |
| Texto secundario sobre las secciones alternas | `#94A3B8` sobre `#0B1222` | 7.29:1 | 4.5:1 | Cumple |
| Naranja como texto sobre las secciones alternas | `#F97316` sobre `#0B1222` | 6.67:1 | 4.5:1 | Cumple |
| Foco y borde oscuros en la banda naranja | `#0E1629` sobre `#F97316` | 6.43:1 | 3:1 | Cumple |
| Naranja claro como texto sobre el fondo | `#FDBA74` sobre `#0E1629` | 10.68:1 | 4.5:1 | Cumple |
| Naranja claro como texto sobre tarjeta | `#FDBA74` sobre `#162038` | 9.59:1 | 4.5:1 | Cumple |
| Naranja claro como texto sobre las secciones alternas | `#FDBA74` sobre `#0B1222` | 11.08:1 | 4.5:1 | Cumple |

## Notas

- El botón primario lleva **texto oscuro** (`#0E1629`, el fondo de marca) sobre
  el naranja (`#F97316`): 6,43:1. El **blanco** sobre naranja da 2,80:1, así
  que no se usa: el token `--hf-on-accent` queda en `#0E1629`.
- Los bordes de campo usan `--hf-border-3` (`#64748B`): 3,79:1 contra el
  fondo y 3,40:1 contra la tarjeta. Los otros dos bordes son translúcidos y
  decorativos: `--hf-border` (`rgba(148, 163, 184, 0.16)`) queda en 1,30:1
  contra el fondo y `--hf-border-2` (`rgba(6, 182, 212, 0.45)`) en 2,47:1;
  1.4.11 no aplica porque no son el portador de información.
- `--hf-surface-2` y `--hf-surface-3` son `#162038` aclarados (`#1F2D4D` y
  `#26355A`), para dar profundidad sobria sin inventar un color nuevo.
- El **rojo oficial** del kit (`#EF4444`) da 4,79:1 contra el fondo y 4,30:1
  contra la tarjeta: sirve para bordes y acentos de estado (3:1), pero no
  como texto sobre una tarjeta. Por eso el texto de error va con
  `--hf-danger-text` (`#FCA5A5`): 8,53:1 sobre la tarjeta y 9,49:1 sobre el
  fondo. Es el mismo color que ya pintaba el formulario, ahora con token.
- El indicador de foco es un `outline` de 3 px en `#F8FAFC`: 17,22:1 sobre el
  fondo y 15,47:1 sobre una tarjeta. Sobre el fondo nuevo sigue siendo el
  indicador más contrastado de la paleta.

## Verificación en el navegador

Los valores anteriores son los calculados por la herramienta. Además se
verificó en Chromium (Playwright) que los controles de formulario computan
`background-color: rgb(15, 23, 42)` y `border-color: rgb(100, 116, 139)`, que
es el par medido arriba — con el fondo translúcido por defecto de shadcn, el
borde habría quedado en 2,17:1. Con el brand kit nuevo el fondo del control
pasa a `rgb(14, 22, 41)` y el borde sigue en `rgb(100, 116, 139)`.
