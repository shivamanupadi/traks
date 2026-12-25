import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { TanStackRouterVite } from '@tanstack/router-vite-plugin';
import path from 'path';

export default defineConfig({
  // Each route's component is its own chunk, so a screen downloads only itself.
  plugins: [TanStackRouterVite({ autoCodeSplitting: true }), react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  // No manualChunks: the object form once pulled React into a forced chunk that
  // every page then preloaded. Rollup's own splitting follows the lazy routes.
  server: {
    port: 5012,
    // Mirror prod topology (traks.dev/api/* -> API worker): same-origin /api.
    // Host must be preserved (changeOrigin: false): the API derives Better
    // Auth's trustedOrigins from the request URL, so rewriting Host to :5011
    // makes every browser login fail the origin check with INVALID_ORIGIN.
    proxy: {
      // ws: the realtime dashboard socket (/api/analytics/:id/stats/realtime/ws).
      '/api': { target: 'http://localhost:5011', changeOrigin: false, ws: true },
    },
  },
});
