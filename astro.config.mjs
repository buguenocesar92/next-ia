import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

// La landing es 100 % estática: no hay servidor, no hay render en runtime.
// `site` se toma de `PUBLIC_SITE_URL`; si no está definida o está vacía se usa el dominio provisional (decisión 14-dic-2026) hasta comprar el real.
export default defineConfig({
  site: process.env.PUBLIC_SITE_URL || "https://next.hefesto-studio.cl",
  output: 'static',
  integrations: [react()],
  vite: {
    plugins: [tailwindcss()],
  },
  build: {
    inlineStylesheets: 'auto',
  },
  compressHTML: true,
  devToolbar: { enabled: false },
});
