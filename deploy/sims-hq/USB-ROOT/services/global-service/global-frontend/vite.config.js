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
              // 👇 Pin versions so subpath sharing doesn't try to resolve a package.json
        react: { singleton: true, requiredVersion: false, version: '19.1.1' },
        'react-dom': { singleton: true, requiredVersion: false, version: '19.1.1' },
        'react/jsx-runtime': { singleton: true, requiredVersion: false, version: '19.1.1' },
        'react-router-dom': { singleton: true, requiredVersion: false }, // 👈 add
        'react-router': { singleton: true, requiredVersion: false },     // 👈 add
      },
    }),
  ],
  server: { host: true, port: 5176, strictPort: true },
  build: { target: 'esnext', modulePreload: false, cssCodeSplit: true },
})