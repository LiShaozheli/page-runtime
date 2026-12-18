import { isAbsolute, resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// ProComponents ESM has an extensionless `antd/locale/zh_CN` import that Node
// native ESM cannot resolve when left external. Bundle only the ProComponents
// ESM files + that locale module; keep all of their dependencies external
// (they are installed transitively with @ant-design/pro-components).
const isProComponents = (id: string) =>
  id === '@ant-design/pro-components' ||
  id.startsWith('@ant-design/pro-components/');

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      { find: /^antd\/locale\/zh_CN$/, replacement: 'antd/locale/zh_CN.js' },
      {
        find: /^dayjs\/locale\/zh-cn$/,
        replacement: 'dayjs/locale/zh-cn.js',
      },
      {
        find: /^dayjs\/plugin\/([a-zA-Z]+)$/,
        replacement: 'dayjs/plugin/$1.js',
      },
    ],
  },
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
        if (
          !id ||
          id.startsWith('.') ||
          id.startsWith('/') ||
          id.startsWith('\0') ||
          isAbsolute(id)
        ) {
          return false;
        }
        if (/\.(css|less|sass|scss)$/.test(id)) return false;
        if (id === 'antd/locale/zh_CN') return false;
        if (
          /^dayjs\/(locale|plugin)\//.test(id) &&
          !id.endsWith('.js')
        ) {
          return false;
        }
        if (isProComponents(id)) return false;
        return true;
      },
    },
  },
});
