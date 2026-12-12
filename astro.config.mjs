import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

// La landing es 100 % estática: no hay servidor, no hay render en runtime.
// `site` se define por entorno (`PUBLIC_SITE_URL`) para no fijar un dominio inventado:
// mientras no exista, las URLs canónicas y og:image se resuelven relativas al host real.
export default defineConfig({
  site: process.env.PUBLIC_SITE_URL,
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
