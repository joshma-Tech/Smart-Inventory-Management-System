// vite.config.js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import federation from '@originjs/vite-plugin-federation';

export default defineConfig({
  plugins: [
    react(),
    federation({
      name: 'customer',
      filename: 'remoteEntry.js',
      exposes: {
        // create this file when you build the page
        './CustomerPage': './src/remote/customer.page.jsx',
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
    port: 5182, // customer dev port
    proxy: {
      // dev-time convenience: call gateway with same-origin path
      '/api/customer': {
        target: 'http://localhost:40001',
        changeOrigin: true,
        rewrite: p => p.replace(/^\/api\/customer/, '/customer'),
      },
    },
  },
});