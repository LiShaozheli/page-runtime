import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import pkg from './package.json' with { type: 'json' };

const externalDeps = [
  ...Object.keys(pkg.dependencies || {}),
  ...Object.keys((pkg as any).peerDependencies || {}),
  'react',
  'react-dom',
  'react/jsx-runtime',
  'react/jsx-dev-runtime',
];

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'lib',
    emptyOutDir: true,
    sourcemap: false,
    cssCodeSplit: false,
    lib: {
      entry: resolve(import.meta.dirname, 'src/index.ts'),
      name: 'PageRuntime',
      formats: ['es', 'cjs'],
      fileName: (format) => (format === 'es' ? 'index.js' : 'index.cjs'),
      cssFileName: 'style',
    },
    rollupOptions: {
      external: (id) => {
        if (!id || id.startsWith('.') || id.startsWith('/') || id.startsWith('\0')) {
          return false;
        }
        if (/\.(css|less|sass|scss)$/.test(id)) return false;
        return externalDeps.some((dep) => id === dep || id.startsWith(`${dep}/`));
      },
    },
  },
});
