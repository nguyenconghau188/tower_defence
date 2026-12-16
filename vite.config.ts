import { defineConfig } from 'vite';

export default defineConfig({
  // Prebundle both pages together so Babylon side effects share one engine instance.
  optimizeDeps: { entries: ['index.html','src/bench/towers.html'], force: true },
  server: {
    port: 3000,
    strictPort: false,
  },
  build: {
    target: 'es2022',
    rolldownOptions: { input: ['index.html', 'src/bench/towers.html'] },
  },
});
