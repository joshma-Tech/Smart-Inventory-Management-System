import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'
import federation from '@originjs/vite-plugin-federation'

export default defineConfig({
  plugins: [
    react(),
    federation({
      name: 'global_shell',
      remotes: {
        user_app: '/remotes/user_app.js',
        supplier_app: '/remotes/supplier_app.js',
        product_app: '/remotes/product_app.js',
        purchase: '/remotes/purchase_app.js',
      },
      shared: {
        react: { singleton: true, requiredVersion: false },
        'react-dom': { singleton: true, requiredVersion: false },
      },
    }),
  ],
  server: { host: true, port: 5176, strictPort: true },
  build: { target: 'esnext', modulePreload: false, cssCodeSplit: true },
})