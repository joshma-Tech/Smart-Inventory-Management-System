import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'
import federation from '@originjs/vite-plugin-federation'

export default defineConfig({
  plugins: [
    react(),
    federation({
      name: 'global_shell',
      remotes: {
  user_app: 'http://localhost:5174/assets/remoteEntry.js',
  supplier_app: 'http://localhost:5177/assets/remoteEntry.js',
  product_app: 'http://localhost:5178/assets/remoteEntry.js',
  purchase: 'http://localhost:5179/assets/remoteEntry.js',
  inventory: 'http://localhost:5180/assets/remoteEntry.js',
  settings: 'http://localhost:5181/assets/remoteEntry.js',  
  customer: 'http://localhost:5182/assets/remoteEntry.js',
  sales: 'http://localhost:5183/assets/remoteEntry.js',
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