import { defineConfig } from 'vite';

export default defineConfig(({mode}) => ({
  // Prebundle both pages together so Babylon side effects share one engine instance.
  optimizeDeps: { entries: ['index.html','src/bench/towers.html'], force: true },
  server: {
    port: 3000,
    strictPort: false,
  },
  build: {
    outDir: mode === 'store' ? 'dist-store' : 'dist',
    target: 'es2022',
    rolldownOptions: { input: mode === 'store' ? ['index.html'] : ['index.html', 'src/bench/towers.html'] },
  },
}));
