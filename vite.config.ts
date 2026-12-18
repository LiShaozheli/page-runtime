import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import pkg from './package.json' with { type: 'json' };

export default defineConfig({
  base: './',
  // 版本占位符：只在 package.json 维护版本，构建时注入到源码与 Demo。
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  plugins: [react()],
  server: { host: '127.0.0.1', port: 5188 },
  build: { outDir: 'dist', sourcemap: false },
});
