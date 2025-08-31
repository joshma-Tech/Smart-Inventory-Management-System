import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'
import federation from '@originjs/vite-plugin-federation'

export default defineConfig({
  plugins: [
    react(),
    federation({
      name: 'product_app',
      filename: 'remoteEntry.js',
      exposes: {
        './ProductCataloguePage': './src/remote/productCatalogue.remote.jsx',
        './ProductRegisterPage': './src/remote/productRegister.remote.jsx',
        './ProductHsnPage': './src/remote/hsnGst.remote.jsx',
      },
      shared: {
        react: { singleton: true, requiredVersion: false },
        'react-dom': { singleton: true, requiredVersion: false },
        // don't share react-router-dom to avoid version coupling
      },
    }),
  ],
  build: { target: 'esnext', minify: false, modulePreload: false, cssCodeSplit: true },
  server: {
    host: true,
    port: 5178,
    proxy: {
      '/api/product': {
        target: 'http://localhost:40001',
        changeOrigin: true,
        rewrite: p => p.replace(/^\/api\/product/, '/product'),
      },
      '/api/media': {
        target: 'http://localhost:40001',
        changeOrigin: true,
        rewrite: p => p.replace(/^\/api\/media/, '/product/media'),
      },
      '/api/supplier': {
        target: 'http://localhost:40001',
        changeOrigin: true,
        rewrite: p => p.replace(/^\/api\/supplier/, '/supplier'),
      },
    },
  },
})
