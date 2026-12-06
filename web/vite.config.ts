import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig({
  plugins: [react(), {
    name: 'public-scoring-url',
    configResolved(config) {
      if (config.mode !== 'public') return;
      const value = loadEnv(config.mode, process.cwd(), '').VITE_SCORING_API_URL;
      let url: URL | undefined;
      try { url = new URL(value); } catch { /* Report the configuration error below. */ }
      if (!url || url.protocol !== 'https:' || url.pathname !== '/' || url.username || url.password || url.search || url.hash) {
        throw new Error('Public builds require VITE_SCORING_API_URL set to the HTTPS origin of the scoring server.');
      }
    },
  }],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    fs: { allow: [fileURLToPath(new URL('..', import.meta.url))] },
    proxy: { '/api': 'http://127.0.0.1:8000' },
  },
});
