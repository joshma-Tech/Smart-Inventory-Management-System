// services/purchase-order-service/purchase-frontend/vite.config.js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import federation from '@originjs/vite-plugin-federation';

export default defineConfig({
  plugins: [
    react(),
    federation({
      name: 'purchase',
      filename: 'remoteEntry.js',
      exposes: {
        './App': './src/App.jsx',
        './pages': './src/remote/index.js',
      },
      // only share react libs; DO NOT share react-router-dom
      shared: {
        react: { singleton: true, requiredVersion: false },
        'react-dom': { singleton: true, requiredVersion: false },
      },
    }),
  ],
  build: {
    target: 'esnext',
    minify: false,
    modulePreload: false,
  },
  // (optional now) add API proxy later when your backend is ready
  // server: { proxy: { '/api/purchase': { target:'http://localhost:40001', changeOrigin:true } } }
});