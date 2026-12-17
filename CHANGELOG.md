# Changelog

## Unreleased

### Removed

- 清理运行时代码中的死代码：删除 `ReportPage` 中只写不读的 `voidFormdatas` 状态及 effect、未使用的 `setCusCols` 函数，删除 `PageStoreState` 中只写不读的 `formRef` 字段与 `setFormRef` action；搜索表单实例仍通过 `ReportPage` 的 ref 访问。
- 删除未使用的局部实现与符号（`validation.ts` 的 `isSerializableValue`、`AgTable` 未使用的事件参数、`UploadButton` 未使用的 `React` 默认导入等），以及无人引用的孤立类型导出（`quickRquestType`、`RequestType` / `ReturnValueType` / `HeaderTitleType`、`downloadTemplatesType`）。

## 0.2.0 — 2026-12-17

### Added

- 页面级共享 Store：基于 Zustand 5 vanilla `createStore` 的 `createPageStore()`，`PageStoreProvider`、`usePageStore(selector)`、`useOptionalPageStoreSelector`、`usePageStoreActions()`、`usePageStoreApi()`；`ReportPage` / `Report` / `RowComponents` 接入，demo 新增无 props 的 `LedgerStoreStatus`。
- 可序列化配置校验：`validatePageConfig(config, { serializableOnly })`、`assertValidPageConfig`、`isSerializablePageConfig`、`PageConfigValidationError`、`PAGE_CONTENT_TYPES` / `ROW_ACTION_TYPES`；配套 `schema/page-runtime.schema.json`（Draft 2020-12）。
- 配置式编辑器 MVP：入口 `?mode=editor`，递归结构树、属性表单、本地 mock transport 实时预览、可序列化校验、整页 / 单节点 JSON 编辑、下载 / 导入 / 重置；说明见 `docs/editor.md`。
- 正式文档：`docs/config.md`（配置协议）、`docs/editor.md`（编辑器使用与边界）；`schema/page-runtime.schema.json`。
- 自动化测试：Vitest 覆盖请求双通道、PageStore 与 hooks、配置校验、编辑器辅助（4 个文件 / 28 个测试）；Playwright e2e 覆盖 Demo 全流程与 Editor MVP。
- `getRequestTransport()` 读取当前传输层，编辑器预览在挂载期间临时替换并在卸载时恢复。
- npm 发布准备：`vite.lib.config.ts` 输出 ESM `lib/index.js`、CJS `lib/index.cjs` 与样式 `lib/style.css`；`tsconfig.lib.json` 生成 `lib/index.d.ts` 及组件类型声明；`package.json` 增加 `main` / `module` / `types` / `exports` / `files` / `sideEffects`，`react` / `react-dom` 改为 peerDependencies；`npm run build:lib` 构建库产物。

### Changed

- 页面数据流从 `parentProps` / ref 手工透传迁移到页面级 Store；`RowComponents` 优先读 store，显式 props 仍可覆盖。
- 旧兼容层彻底移除：`StoreProvider` / `useStore` / `useStoreDispatch`、`ParentPropsType` / `parentProps`、`gridLayoutApi` 透传。
- 嵌套 `ReportPage` 各自持有独立 Store；跨页面数据通过显式 props / `dataSource`、各自请求和 `onFinish` 等回调协作。
- 工具链升级：Node 22.22.2（Volta 默认）、Vite 8.4.4、TypeScript 7.0.2、Vitest 5.1.2、@vitejs/plugin-react 6.3.1、jsdom 31.3.0；@testing-library/dom 10.4.2、@testing-library/react 16.3.3、playwright-core 1.66.0。
- `QuickRequest` 请求头合并顺序：默认 `Content-Type` → 调用选项 headers → 请求描述 headers。

### Fixed

- 修复 `Report` 内容分发在开发模式下的 React key 警告（table / divider / node 分支）。
- 修复 `RowComponents` 对象 selector 在 Zustand `useShallow` 下因嵌套 `formData` 新引用导致的 `getSnapshot` 无限更新问题：拆成稳定切片 selector，`formData` 在 hooks 外派生。
- 编辑器预览请求首次发出时会漏过 mock transport（父 `useEffect` 晚于子 `Report` 的取数 effect），改用 `useLayoutEffect` 在子 effect 前安装 mock transport。

## 0.1.0

- 从内部页面引擎 PageComponent / ReportPage 抽出的通用内核首次开源：页面协议、请求双通道、AgTable 封装、动作组件与递归嵌套页面示例。
