// supplier-frontend/vite.config.js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import federation from '@originjs/vite-plugin-federation';

export default defineConfig({
  plugins: [
    react(),
    federation({
      name: 'supplier_app',
      filename: 'remoteEntry.js',
      exposes: { './SuppliersPage': './src/pages/suppliers.jsx' },
      shared: {
        react: { singleton: true, requiredVersion: false },
        'react-dom': { singleton: true, requiredVersion: false },
        // DO NOT share react-router-dom (supplier can keep its own v6)
      },
    }),
  ],
  build: { target: 'esnext', minify: false, modulePreload: false, cssCodeSplit: true },
  server: {
    host: true,
    port: 5177,
    proxy: {
      '/api/supplier': {
        target: 'http://localhost:40001',
        changeOrigin: true,
        rewrite: p => p.replace(/^\/api\/supplier/, '/supplier'),
      },
    },
  },
});