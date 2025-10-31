// vite.config.js (sales MF)
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import federation from '@originjs/vite-plugin-federation';

export default defineConfig({
  plugins: [
    react(),
    federation({
      name: 'sales',
      filename: 'remoteEntry.js',
      exposes: {
        './SalesPage': './src/remote/sales.remote.jsx',
        './DashboardPage': './src/remote/dashboard.remote.jsx',
      },
      shared: {
        // Keep these singletons to avoid duplicate Reacts across host/remotes.
        // If your host pins specific versions (e.g., 19.1.1), you can add `version: '19.1.1'`.
        react: { singleton: true, requiredVersion: false },
        'react-dom': { singleton: true, requiredVersion: false },
        'react/jsx-runtime': { singleton: true, requiredVersion: false },
        'react-router-dom': { singleton: true, requiredVersion: false },
        'react-router': { singleton: true, requiredVersion: false },
      },
    }),
  ],
  build: {
    target: 'esnext',
    minify: false,
    modulePreload: false,
    cssCodeSplit: true,
  },
  server: {
    host: true,
    port: 5183,
    proxy: {
      // ---- SALES (this service) ----
      '/api/sales': {
        target: 'http://localhost:40001',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api\/sales/, '/sales'),
      },
      // (Optional) future sales media
      '/api/sales/media': {
        target: 'http://localhost:40001',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api\/sales\/media/, '/sales/media'),
      },

      // ---- PRODUCT ----
      '/api/product': {
        target: 'http://localhost:40001',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api\/product/, '/product'),
      },

      // ---- PURCHASE (PO/GRN + media) ----
      '/api/purchase': {
        target: 'http://localhost:40001',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api\/purchase/, '/purchase'),
      },
      '/api/purchase/media': {
        target: 'http://localhost:40001',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api\/purchase\/media/, '/purchase/media'),
      },
      '/api/purchase/media-po': {
        target: 'http://localhost:40001',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api\/purchase\/media-po/, '/purchase/media-po'),
      },

      // ---- INVENTORY ----
      '/api/inventory': {
        target: 'http://localhost:40001',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api\/inventory/, '/inventory'),
      },

      // ---- SETTINGS / COMPANY (incl. logo media) ----
      '/api/settings': {
        target: 'http://localhost:40001',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api\/settings/, '/settings'),
      },
      '/api/settings/media-logo': {
        target: 'http://localhost:40001',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api\/settings\/media-logo/, '/settings/media-logo'),
      },            
      '/api/supplier': {
        target: 'http://localhost:40001',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api\/supplier/, '/supplier'),
      },
    },
  },
});