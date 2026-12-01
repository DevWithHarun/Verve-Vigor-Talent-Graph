import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

const r = (p: string) => path.resolve(__dirname, p);

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [
      // stand-ins so the landing page runs without Firebase / the rest of the app
      { find: '@/components/landing/support-bot', replacement: r('src/stubs/support-bot.tsx') },
      { find: '@/components/landing/auth-modal', replacement: r('src/stubs/auth-modal.tsx') },
      { find: '@', replacement: r('src') },
    ],
  },
  server: { port: 5173 },
});
