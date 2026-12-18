/**
 * 项目版本号统一出口。
 *
 * `__APP_VERSION__` 是构建期占位符：Vite 在 dev / build / lib / vitest 配置里
 * 从 package.json 的 version 注入，源码和文档中不要再手写具体版本号。
 * 未经过构建（例如直接执行源码）时退回 'dev'，方便本地排查。
 */
declare const __APP_VERSION__: string;

export const APP_VERSION =
  typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev';
