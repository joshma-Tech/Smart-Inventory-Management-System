import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import federation from '@originjs/vite-plugin-federation';

export default defineConfig({
  plugins: [
    react(),
    federation({
      name: 'settings',
      filename: 'remoteEntry.js',
      exposes: {
         './CompanyPage': './src/remote/settings.company.jsx'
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
    port: 5181, // distinct dev port for settings
    proxy: {
      '/api/settings': {
        target: 'http://localhost:40001',
        changeOrigin: true,
        rewrite: p => p.replace(/^\/api\/settings/, '/settings'),
      },
    },
  },
});