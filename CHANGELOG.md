# Changelog

## 0.3.0 — 2026-12-18

0.3 是一次内核与公共 API 的重建，保留设计思想，不保留 0.2 的组件签名。

### Added

- 页面级 `PageRuntime`：拆分为 `PageState`、`PageActions`、`PageHandles` 与命令方法（`refresh` / `search` / `changePage` / `resetSearch` / `configure`）；`ReportPage` 为每个页面创建独立运行时，嵌套页面各自独立。
- React hooks：`usePageState(selector)`、`usePageActions()`、`usePageRuntime()`、`useOptionalPageRuntime()`、`useActionContext()`、`ActionScopeProvider`、`PageRuntimeProvider`。
- 统一请求合同 `executeRequest(request, ctx)`：描述对象与函数型请求共用同一个完整 `ActionRequestContext`，统一返回 `{ ok: true, data } | { ok: false, error, message }`；`setRequestTransport` / `getRequestTransport` 可替换传输层。
- 单一动作体系：`ActionRenderer` + `actionRegistry`；工具条（`RowComponents`）与表格行内操作列共用同一个渲染入口，行内只额外提供 `ActionScopeProvider(record, tableKey)`。
- 新动作组件：`EffectButton`、`ModalButton`、`ModalForm`、`DownloadExcel`、`DropdownButton`、`UploadButton`、`BatchHandling`；全部通过 `useActionContext` 取数，不再接收 `formData` / `dataSource` / `gridApi` / `polling` / `formRef` / `onFinish` 等搬运 props。
- 新数据组件：`SearchForm`、`AgTable`（ag-grid 37）、`GridLayout`、`NewCollapse`；`SearchForm` 注册表单实例，`AgTable` 从页面运行时读 `dataSource` / `loading` / `pagination` / `selectedRows` 并注册 `tableKey` 对应的 grid API。
- 新 `validatePageConfig` / `assertValidPageConfig` / `isSerializablePageConfig` 与 Draft 2020-12 JSON Schema（`schema/page-runtime.schema.json`）。
- 新配置式编辑器（结构树、节点 JSON、整页 JSON、实时预览、校验反馈、导入 / 导出 / 重置）。
- Vitest：统一请求、页面运行时、配置校验、动作合同测试；Playwright：Demo 与 Editor e2e。

### Changed / Removed

- 组件栈升级：React / React DOM 19.3.1、antd 6.7.4、ag-grid-community / ag-grid-react 37.0.0、Zustand 5.1.0、Vite 8.4.4、TypeScript 7.0.2、Vitest 5.1.2、jsdom 31.3.0。基线验证发现 @ant-design/pro-components 3.0.0 的 ESM 入口在 Node 原生 ESM 下无扩展名导入 `antd/locale/zh_CN` 失败；页面头改用 antd 原生 Breadcrumb / Typography，不再依赖 ProComponents。
- 命名合同：`dataSource` 只表示页面数据；查询条件统一 `formData`；行记录 `record`；勾选行 `selectedRows`；`requestList` 结果 `listData`；表格列字段 `dataIndex`；切片键 `dataKey`；表格运行时标识 `tableKey`；`type` 仅作判别器；按钮样式统一 `buttonType`，默认 `link`。
- `onFinish` 不再作为通用动作回调：成功副作用用 `onSuccess(result, ctx)`，页面刷新由 `refreshOnSuccess`（默认 `false`）控制并走 `ctx.refresh()`；请求失败不触发成功回调。
- 移除 0.2 的 `RowComponents` / `Operation` 双分发包装、`QuickRequest` / `quickRquest` 旧实现、旧 `parentProps` 传递链、旧 `StoreContext` 以及旧 demo / editor / 文档。
