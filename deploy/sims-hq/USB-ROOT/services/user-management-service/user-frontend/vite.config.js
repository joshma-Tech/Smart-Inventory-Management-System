import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';

export default defineConfig({
  plugins: [react()],
  server: {
    host: true, // 👈 allow external access (0.0.0.0)
    port: 5173, // must match EXPOSE port in Dockerfile & docker-compose
    strictPort: true,
    hmr: {
      protocol: 'ws',
      host: 'localhost', // 👈 change this to Docker host machine IP when testing on LAN
      port: 5173,
    },
  },
});