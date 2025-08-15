import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/auth': {
        target: 'http://localhost:40001', // API Gateway
        changeOrigin: true,               // keep cookies working in dev
        // ❌ remove rewrite
      },
    },
  },
});