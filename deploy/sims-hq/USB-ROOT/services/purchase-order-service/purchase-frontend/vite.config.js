// vite.config.js (purchase MF)
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import federation from '@originjs/vite-plugin-federation';

export default defineConfig({
  plugins: [
    react(),
    federation({
      name: 'purchase',
      filename: 'remoteEntry.js',
      exposes: {
        './PurchaseOrdersPage': './src/remote/purchaseOrders.remote.jsx',
        './GrnPage': './src/remote/grn.remote.jsx',
      },
      shared: {
       // 👇 Must match the host exactly
        react: { singleton: true, requiredVersion: false, version: '19.1.1' },
        'react-dom': { singleton: true, requiredVersion: false, version: '19.1.1' },
        'react/jsx-runtime': { singleton: true, requiredVersion: false, version: '19.1.1' },
         'react-router-dom': { singleton: true, requiredVersion: false }, // 👈 add
         'react-router': { singleton: true, requiredVersion: false },     // 👈 add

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
    port: 5179,
    proxy: {
      '/api/purchase': {
        target: 'http://localhost:40001',
        changeOrigin: true,
        rewrite: p => p.replace(/^\/api\/purchase/, '/purchase'),
      },
      '/api/purchase/media': {
        target: 'http://localhost:40001',
        changeOrigin: true,
        rewrite: p => p.replace(/^\/api\/purchase\/media/, '/purchase/media'),
      },
      '/api/purchase/media-po': {
        target: 'http://localhost:40001',
        changeOrigin: true,
        rewrite: p => p.replace(/^\/api\/purchase\/media-po/, '/purchase/media-po'),
      },
      '/api/product': {
        target: 'http://localhost:40001',
        changeOrigin: true,
        rewrite: p => p.replace(/^\/api\/product/, '/product'),
      },
      '/api/supplier': {
        target: 'http://localhost:40001',
        changeOrigin: true,
        rewrite: p => p.replace(/^\/api\/supplier/, '/supplier'),
      },
    },
  },
});