import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// The production build is written straight into Spring Boot's static folder (or into BUILD_OUT, which the
// Dockerfile uses). assetsInlineLimit 0: no data: URIs, because the app's Content-Security-Policy only allows 'self'.
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: process.env.BUILD_OUT || '../src/main/resources/static',
    emptyOutDir: true,
    assetsInlineLimit: 0,
  },
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:8080', '/actuator': 'http://localhost:8080' },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test-setup.js',
    css: false,
  },
});
