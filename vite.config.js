import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/* Konfigurasi Vite untuk proyek Rispicy. */
/* Plugin React dipakai agar file JSX dapat diproses saat pengembangan dan saat build. */
export default defineConfig({
  plugins: [react()],
});
