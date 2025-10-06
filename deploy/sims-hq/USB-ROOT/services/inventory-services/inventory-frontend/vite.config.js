import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import federation from '@originjs/vite-plugin-federation';

export default defineConfig({
  plugins: [
    react(),
    federation({
      name: 'inventory',
      filename: 'remoteEntry.js',
      exposes: {
         './LocationsPage': './src/remote/settings.locations.jsx',
         './PutAwayPage':   './src/remote/operations.putaway.jsx',
         './InventoryManagementPage': './src/remote/operations.inventorymanagement.jsx',
          './InventoryRulesPage': './src/remote/operations.inventoryrules.jsx',
          './InventoryLedgerPage': './src/remote/operations.inventoryledger.jsx',
          './InventoryInsightsPage': './src/remote/operations.inventoryinsights.jsx',
      },
      shared: {
        react: { singleton: true, requiredVersion: false, version: '19.1.1' },
        'react-dom': { singleton: true, requiredVersion: false, version: '19.1.1' },
        'react/jsx-runtime': { singleton: true, requiredVersion: false, version: '19.1.1' },
        'react-router-dom': { singleton: true, requiredVersion: false },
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
    port: 5180,
    proxy: {
      // inventory → gateway
      '/api/inventory': {
        target: 'http://localhost:40001',
        changeOrigin: true,
        rewrite: p => p.replace(/^\/api\/inventory/, '/inventory'),
      },
      // product (for future lookups)
      '/api/product': {
        target: 'http://localhost:40001',
        changeOrigin: true,
        rewrite: p => p.replace(/^\/api\/product/, '/product'),
      },
      // purchase (for future receiving page)
      '/api/purchase': {
        target: 'http://localhost:40001',
        changeOrigin: true,
        rewrite: p => p.replace(/^\/api\/purchase/, '/purchase'),
      },
      // optional (kept for parity)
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
      '/api/supplier': {
        target: 'http://localhost:40001',
        changeOrigin: true,
        rewrite: p => p.replace(/^\/api\/supplier/, '/supplier'),
      },
    },
  },
});