import { isAbsolute, resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import pkg from './package.json' with { type: 'json' };
/**
 * 库构建配置（输出 lib/ 的 ESM、CJS、类型与 style.css）。
 *
 * 注意：@ant-design/pro-components 的 ESM 有未带扩展名的导入（antd/locale/zh_CN、dayjs/*），
 * Node 原生 ESM 直接加载外部包会失败，因此这里只把 ProComponents 自身代码内联进产物，
 * 其余第三方依赖保持外部化；版本号通过 define 注入为常量。
 */
const isProComponents = (id: string) =>
  id === '@ant-design/pro-components' ||
  id.startsWith('@ant-design/pro-components/');

export default defineConfig({
  // 库产物也把版本号编译为常量，消费者无需自行传版本。
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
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
