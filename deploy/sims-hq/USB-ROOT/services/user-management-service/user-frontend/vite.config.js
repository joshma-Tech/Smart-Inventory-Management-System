import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import federation from '@originjs/vite-plugin-federation';

export default defineConfig({
  plugins: [
    react(),
    federation({
      name: 'user_app',
      filename: 'remoteEntry.js',
      exposes: {
        './UsersPage': './src/pages/user-dashboard.jsx', // 👈 expose this file
      },
      shared: ['react', 'react-dom', 'react-router-dom'],
    }),
  ],
  // build settings that work well with federation
  build: {
    target: 'esnext',
    minify: false,
    modulePreload: false,
    cssCodeSplit: true,
  },
  server: {
    host: true,
    port: 5173,
  },
});