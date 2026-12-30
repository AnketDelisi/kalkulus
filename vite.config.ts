import { existsSync } from 'fs';
import { resolve } from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command }) => ({
  plugins: [
    react(),
    {
      name: 'kktc-trailing-slash',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (
            req.url === '/kktc' ||
            req.url === '/kalkulus/kktc' ||
            req.url === '/anket' ||
            req.url === '/kalkulus/anket'
          ) {
            res.statusCode = 302;
            res.setHeader('Location', `${req.url}/`);
            res.end();
            return;
          }
          next();
        });
      },
    },
  ],
  base: '/',
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        kktc: resolve(__dirname, 'kktc/index.html'),
        ...((command === 'serve' || process.env.BUILD_ANKET === '1') &&
        existsSync(resolve(__dirname, 'anket/index.html'))
          ? { anket: resolve(__dirname, 'anket/index.html') }
          : {}),
      },
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('polygon-clipping')) {
              return 'vendor-polyclip';
            }
            if (id.includes('d3-') || id.includes('topojson-client')) {
              return 'vendor-geo';
            }
            if (id.includes('lucide-react')) {
              return 'vendor-icons';
            }
            if (id.includes('react') || id.includes('zustand')) {
              return 'vendor-react';
            }
          }
          if (id.includes('/src/data/historicalElectoralRegions')) {
            return 'data-historical-regions';
          }
          if (id.includes('/src/data/archiveRegistry')) {
            return 'data-archive-registry';
          }
          if (id.includes('/src/data/localDefections')) {
            return 'data-local-defections';
          }
          return undefined;
        },
      },
    },
  },
}));
