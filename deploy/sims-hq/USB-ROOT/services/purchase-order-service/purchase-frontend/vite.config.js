// vite.config.js (purchase MF)
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import federation from '@originjs/vite-plugin-federation';

export default defineConfig({
  plugins: [
    react(),
    federation({
      // Must match the key used by the host (global shell) remotes config
      name: 'purchase',
      filename: 'remoteEntry.js',
      exposes: {
        './PurchaseOrdersPage': './src/remote/purchaseOrders.remote.jsx',
        // './QcTemplatesPage': './src/remote/qcTemplates.remote.jsx',
      },
      shared: {
        react: { singleton: true, requiredVersion: false },
        'react-dom': { singleton: true, requiredVersion: false },
        // do NOT share react-router-dom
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
    port: 5179, // must match shell redirect for /remotes/purchase_app.js
    // Optional: only if you want same-origin API in dev via /api/purchase
    // If you keep this, point API_BASE to `${proto}//${host}/api/purchase`
    // proxy: {
    //   '/api/purchase': {
    //     target: 'http://localhost:40001',
    //     changeOrigin: true,
    //     rewrite: p => p.replace(/^\/api\/purchase/, '/purchase'),
    //   },
    // },
  },
});