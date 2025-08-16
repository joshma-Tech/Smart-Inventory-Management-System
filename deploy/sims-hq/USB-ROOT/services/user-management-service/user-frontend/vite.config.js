// user-frontend/vite.config.js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import federation from '@originjs/vite-plugin-federation';

export default defineConfig({
  plugins: [
    react(),
    federation({
      name: 'user_app',
      filename: 'remoteEntry.js',
      exposes: { './UsersPage': './src/remote/users.remote.jsx',
      './DesignationsPage': './src/remote/designations.remote.jsx', 
     './PermissionsPage': './src/remote/permissions.remote.jsx',
    },
      shared: {
        react: { singleton: true, requiredVersion: false },
        'react-dom': { singleton: true, requiredVersion: false },
        // do NOT share 'react-router-dom'
      },
    }),
  ],
  build: { target: 'esnext', minify: false, modulePreload: false, cssCodeSplit: true },
  server: {
    host: true,
    port: 5173,
    // (optional for local dev only) if you prefer using /api while running dev:
    // proxy: { '/api': { target: 'http://localhost:40001/usermanagement', changeOrigin: true, rewrite: p => p.replace(/^\/api/, '') } }
  },
});