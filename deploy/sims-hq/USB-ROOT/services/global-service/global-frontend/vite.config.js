import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'
import federation from '@originjs/vite-plugin-federation'

export default defineConfig({
  plugins: [
    react(),
    federation({
      name: 'global_shell',
      remotes: {
        // A local path—our server will redirect this to the right host:port
        user_app: '/remotes/user_app.js',
      },
      shared: ['react', 'react-dom'],
    }),
  ],
  server: { host: true, port: 5176, strictPort: true },
  build: { target: 'esnext', modulePreload: false, cssCodeSplit: true },
})