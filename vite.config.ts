import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function normalizeBase(value: string | undefined): string {
  const raw = (value ?? '').trim();
  if (!raw || raw === '/') return '/';
  return `/${raw.replace(/^\/+|\/+$/g, '')}/`;
}

export default defineConfig(() => ({
  // GitHub Pages serves project sites under /<repository-name>/.
  // The workflow sets VITE_BASE_PATH; local development keeps "/".
  base: normalizeBase(process.env.VITE_BASE_PATH),
  plugins: [react(), tailwindcss()],
}));
