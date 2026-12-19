# Changelog

## 0.3.9 — 2026-12-19

### Changed — 多层数据联动改由弹窗工作台呈现；演示数据去标识化

- 全功能总览（`?demo=full`）的多层数据联动从主页内嵌区域改为工具栏“多层数据联动（弹窗）”打开的弹窗工作台：`ModalButton.page` 为 `PageConfig[]`（“数据池工作台”与“Tabs 说明”两个页签），工作台页面是父节点并持有 values，内部 GridLayout 两列子页与 NewCollapse 折叠孙页；父写孙、父替换子页 B dataSource、子页 A 写父与孙、孙页回写父审批、子页 B 改成父风险、父级 EffectButton 读取父与孙长链并写回均在弹窗内完成；弹窗打开注册 modal 节点、关闭递归注销，切到第二个 Tabs 再切回时父节点 values 保持、子 / 孙节点重新挂载。全功能总览标题改为“全功能总览”，主页不再内嵌数据池工作台，页面更短。
- `src/demo/demos/full.tsx` 与 `tests/full.e2e.mjs` 相应更新（42 项 PASS 含弹窗 Tabs 切换与编辑器预览中打开弹窗工作台）；编辑器“正在编辑当前 Demo”仍保留完整配置与代码扩展。
- 清理演示中的历史项目标识与客户化命名：移除来源描述与具名数据，`linkage` Demo 改名为“复杂联动”；Demo Gallery / 文档 / README / CHANGELOG / 注释统一为通用表述。`mock.ts`、编辑器示例、README / docs 示例与测试中的具名客户 / 产品数据全部替换为“客户甲 / 客户乙 / 客户丙”“示例台账 / 示例增强”等中性演示数据（文件名“主体列表”等）；gallery 测试注释去除来源字样。仅保留本地 mock 与代码内通用字段名（客户号 / 客户名称等）。
- 版本号升为 0.3.9。

## 0.3.8 — 2026-12-19

### Added — 全功能总览 Demo、当前 Demo 编辑器与表单布局修复

- 新增 `src/demo/demos/full.tsx` 全功能总览（`?demo=full`，Gallery 默认首项）：单页覆盖 SearchForm 可折叠 / ProForm `valueEnum(datas)` / 双向联动 / 动态 options；分页表格、勾选、值枚举、格式化、自定义 render、行内编辑与 BetaSchemaForm 单元格；EffectButton / ModalButton（内嵌 Tabs 页面）/ ModalForm / DownloadExcel / DropdownButton / UploadButton（模板、附加表单、二次确认、进度轮询）/ BatchHandling 七类动作；Descriptions / Divider / GridLayout / NewCollapse / Tabs / 轮询 / 错误条；以及父 / 子 / 孙 / 兄弟 / 弹窗跨层数据池联动（父写孙、父替换子页 `state.dataSource`、子写根、孙回写根审批、弹窗写根并随打开关闭注册 / 注销数据池节点、父级动作读取长链并写回）。`mock.ts` 为 `LedgerRow` 增加可选 `remark` 并新增 `/api/full/cell-change` 供行内编辑与 ProForm 单元格演示。
- 配置式编辑器支持当前 Demo：`?mode=editor&demo=<key>` 直接加载对应 Demo 的 `page` 与 `initialValues`（也支持 `PageConfig[]` Tabs），预览使用 Demo `mockTransport` 并复用真实 `PageView`；Demo Gallery 的“打开配置编辑器”链接自动携带当前 `demo` 参数，编辑器提供返回当前 Demo 与重置当前 Demo。
- 编辑器区分可序列化示例模式与当前 Demo 的代码扩展模式：代码型 Demo 使用完整配置校验，结构树与结构化属性表单直接修改运行配置并保留函数 / JSX / 数据池节点；该模式隐藏节点 JSON、整页 JSON、JSON 下载 / 导入，避免序列化丢失代码；无 `demo` 参数时仍为原可序列化示例，全部 JSON / 导入导出 / 撤销重做行为不变。
- 修复 `useProFormColumns` 在 SearchForm 使用完整 ProForm 列且带 `fieldProps` 时把 `minWidth` 等样式字段加到 DOM 属性导致 React 未知 prop 警告：搜索布局样式只合并进 `fieldProps.style`。
- 新增 `tests/full.e2e.mjs`（`npm run test:e2e:full`）覆盖全功能 Demo 的工具栏动作、表单联动 / 动态 options、父子孙弹窗数据池跨层读写、Tabs 嵌套弹窗、节点注册注销、提交长链回写，以及从当前 Demo 进入编辑器后的保真编辑 / 撤销 / 返回入口；`npm run test:e2e` 现依次包含 Demo / Editor / Gallery / Full 四套。
- 版本号升为 0.3.8。

## 0.3.7 — 2026-12-19

### Changed — 通用化组件命名

- `ReportPage` 重命名为 `PageView`（目录 `src/components/PageView`、类型 `PageViewProps`）；`Report` 重命名为 `PageContent`（目录 `src/components/PageContent`、类型 `PageContentProps`）。源码、Demo、编辑器、测试、文档、README 与 bench 说明统一更新，清除第一版 CRUD 报表页遗留命名。
- 版本号升为 0.3.7。

## 0.3.6 — 2026-12-19

### Added — 第一轮性能基准

- 新增数据层基准 `bench/data-pool.perf.mjs`（`npm run bench`）：小页面树共享值更新、10000 行大表所在树更新无关 values、10000 行原地改单行、整体替换 10000 行 dataSource、100 个订阅者 fan-out；断言 Immer 不可变性 / 结构共享 / state 引用稳定 / 订阅次数。
- 新增浏览器端基准 `tests/perf.html` + `tests/perf-app.tsx` + `tests/perf.e2e.mjs`（`npm run perf:browser` / `npm run perf`）：真实 PageView + AgTable，1000/5000/10000 行下测共享值联动、改一行、批量改 100 行到 React layout effect 的耗时，并做功能与无 console/page error 检查。
- 新增 `docs/performance.md`：环境、口径、实测数据（数据层大表无关更新 p95 0.006–0.01 ms、单行 0.04 ms、整表替换 2.79 ms；浏览器端 10k 行共享值 1.01 ms / 改一行 2.69 ms / 改 100 行 2.60 ms，均为 layout effect 前耗时）、风险与使用建议、未覆盖范围；README 命令区补充 `npm run perf` 指向该文档。
- package scripts 新增 `bench` / `perf:browser` / `perf`；版本号升为 0.3.6（pre-commit 钩子校验）。

## 0.3.5 — 2026-12-19

### Docs

- 新增 `docs/data-pool.md`《PageDataPool 层级数据池设计》：完整说明树形数据模型（`PageDataNode.state / values`、`rootPaths / nodes`、路径约定）、精简公共 API（`getState / subscribe / update / getRuntime` 与三个 hooks）、Immer 写入语义与冻结/结构共享/异步约束、运行时 StoreApi 适配器、节点注册注销与 StrictMode 安全、跨层级长链示例、设计原则（为什么只有这几个 API）、适用前提与边界（依赖 UI 按树形页面节点组合；任意 React 组件树需要额外适配，不自动生效）、实现与测试索引。
- README 数据池章节与 `docs/config.md` 增加指向该设计文档的链接；README 目录补充 `data-pool.md`、`demo.md`。
- 版本号升为 0.3.5（仅文档与版本号，pre-commit 钩子校验）。

## 0.3.4 — 2026-12-19

### Changed — 数据池 API 精简，引入 Immer 自然修改

- 依赖新增 `immer`。`PageDataPool` 公共对象从 20 个 `actions` 方法收敛为 4 个：`getState()`、`subscribe(listener)`、`update(recipe)`、`getRuntime(path)`。
- `update((draft) => { ... })` 基于 Immer `produce`：直接写 `draft.nodes[path].values.customer = ...`、`draft.nodes[path].state.dataSource = ...`、`delete draft.nodes[path].values.x`，Immer 生成不可变新树并保持未修改节点的引用（结构共享）；状态被冻结，所有修改必须放进 update。
- 删除全部 `getNode / getNodeState / getNodeValues / getNodeValue / setNodeValue / updateNodeValue / patchNodeValues / removeNodeValue / setNodeState / patchNodeState / updateNodeState / setNodeDataSource / patchNodeFormData / refreshNode / updateNodeMeta / registerNode / unregisterNode / attachRuntime` 公共方法；页面运行时 `runtime.store` 适配器内部改走 `pool.update`，注册/注销/运行时绑定改为模块内部函数，不再从包入口导出。
- 公共 hooks 收敛为 `usePageDataPool()`、`useDataPoolState(selector)`、`usePageNodePath()`；移除 `useDataPoolActions / useDataNode / useDataNodeState / useDataNodeValue / useOptionalPageDataPool` 的公共导出（Provider/路径上下文仅内部使用）。
- 重写 `?demo=cross-level` 与 `tests/dataPool.test.tsx` 为 `pool.update(draft => ...)` 写法，并增加 Immer 不可变性/结构共享/冻结断言；e2e 跨层级行为不变。
- 版本号升为 0.3.4（pre-commit 钩子校验）。

## 0.3.3 — 2026-12-18

### Changed — 层级数据池取代扁平共享 store

- 移除 0.3.2 的 `PageSharedStore` / `createSharedStore` / `useSharedState` 等旁路公共便签 API，改为整棵 UI 树唯一的 `PageDataPool`（`src/runtime/dataPool.tsx`）：状态 `{ rootPaths, nodes }`，每个 `PageView` 是树上节点，包含 `path / parentPath / children / kind / title / pageName / state`（完整 `PageState`）与任意 `values` 业务扩展区。
- 页面运行时 `runtime.store` 改为数据池节点 `state` 的 StoreApi 适配器：`runtime.actions.setState/setDataSource/...` 直接写入节点；外部 `dataPool.actions.setNodeDataSource(path, ...)` / `patchNodeState` / `updateNodeState` 修改任意节点会立即触发对应页面订阅者重渲染，不再有页面本地 store 与共享 store 两份数据。
- 任意层级可读写任意节点：`PageDataPool.actions` 提供 `getNode / getNodeState / getNodeValues / getNodeValue / setNodeValue / updateNodeValue / patchNodeValues / removeNodeValue / setNodeState / patchNodeState / updateNodeState / setNodeDataSource / patchNodeFormData / refreshNode / getRuntime / updateNodeMeta`；动作上下文 `ctx.dataPool` / `ctx.path`，运行时 `runtime.dataPool` / `runtime.path`。
- 树路径按 UI 嵌套生成：PageContent 内容项 `content[i]`、GridLayout `columns[i]`、NewCollapse `panels[i]`、RowComponents `left[i]/right[i]`、ModalButton `page`、AgTable 行内动作 `rows[rowKey]/columns[c].actions[a]`；根为 `nodeKey ?? 'root'`；节点注册/注销与弹窗打开关闭同步（layout effect 注册，避免 render 阶段 setState；子先注册自动回挂父 children）。
- `PageView` props：`initialValues`（root 节点 values 初始值）、`dataPool`（显式共用树）、`nodeKey`（多根唯一路径）；移除 `sharedState/sharedStore`。新增 hooks：`useDataPoolState / useDataPoolActions / useDataNode / useDataNodeState / useDataNodeValue / usePageNodePath / usePageDataPool / useOptionalPageDataPool / DataPathProvider`。
- 重写 Gallery `?demo=cross-level`（层级数据池联动）：可视化整棵节点树；父级直接写孙页 `values.note`、直接替换子页 B 节点 `state.dataSource`（子页 B 实时重渲染）、子页 A 跨层写孙页与根、孙页写自身 values 并回写 root、弹窗写 root、父级 `EffectButton` 通过 `ctx.dataPool` 按长链读 root+孙页并写回状态；关闭弹窗节点从树注销。
- 测试：`tests/shared.test.tsx` 替换为 `tests/dataPool.test.tsx`（4 tests：树/节点 API、runtime store 适配器+外部改 state+getRuntime/refreshNode、PageView 整树路径与任意层读写 values/state、显式 dataPool 多根）；Gallery e2e 的 cross-level 段按数据池重写。
- 版本号升为 0.3.3（pre-commit 钩子校验）。

## 0.3.2 — 2026-12-18

### Added

- 新增跨层级共享 store（`src/runtime/shared.tsx`）：`createSharedStore` 提供 `get / set / update / patch / remove / reset / subscribe`；根 `PageView` 自动创建，`GridLayout / NewCollapse / ModalButton / Tabs / 更深层 PageView` 自动继承同一个 `PageSharedStore`；`PageView` 新增 `sharedState`（初始值）与 `sharedStore`（显式跨根页面共用）props；`PageRuntime.shared` 与 `ActionRequestContext.shared` 暴露同一实例；新增 `useSharedState` / `useSharedActions` / `useSharedStore` / `useOptionalSharedStore` / `SharedStoreProvider` hooks；页面级 `dataSource / formData / selectedRows` 继续隔离。
- 新增 Gallery 页面 `?demo=cross-level`（跨层级共享联动）：父页面输入、GridLayout 子页 A/B、子页 A 内 NewCollapse 孙页、ModalButton 嵌套弹窗实时读写同一 shared store；父级动作通过 `ctx.shared` 读取草稿并写入提交状态。新增 `tests/shared.test.tsx` 与 Gallery e2e 跨层级检查（父→子孙、子→父/兄弟、孙→父/兄弟、弹窗→父、动作读写）。

### Fixed

- `PageSharedStore.actions.remove` 使用 Zustand replace 更新，删除键后不会因默认合并残留旧值。
- 版本号升级为 0.3.2（按“每次提交必须升版本”的约定，pre-commit 钩子校验通过）。

## 0.3.1 — 2026-12-18

### Changed

- 清理弃用 API：React `MutableRefObject → RefObject`（`PageRuntimeHandles.searchFormRef`、`PageFormRef`）；antd `Space.direction → orientation`、页面错误条 `Alert.onClose → closable.onClose`、`Drawer.width → size`；移除 ag-grid `suppressRowClickSelection`（由 `rowSelection.enableClickSelection: false` 表达）。全仓 TypeScript suggestion diagnostics 重扫为 0 条弃用提示。
- 版本号改为单一来源 + 构建占位符：`package.json.version` 是唯一版本源；Vite dev / build / lib / vitest 通过 `define.__APP_VERSION__` 注入，`src/version.ts` 导出 `APP_VERSION`，Demo 顶栏与编辑器副标题自动显示当前版本。
- 新增 `scripts/version.mjs`（`version:patch/minor/major/set` 同步 package.json 与 package-lock.json）、`scripts/check-version-bump.mjs` 与 `.githooks/pre-commit`；每次提交必须提升版本号，版本未变化会被拦截。
- 为核心模块补充中文维护注释：runtime 类型/请求/store、表单适配、SearchForm/ModalForm、AgTable、批量处理、上传、PageContent/PageView、校验与构建配置。

## 0.3.0 — 2026-12-18

0.3 是一次内核与公共 API 的重建，保留设计思想，不保留 0.2 的组件签名。

### Added

- 页面级 `PageRuntime`：拆分为 `PageState`、`PageActions`、`PageHandles` 与命令方法（`refresh` / `search` / `changePage` / `resetSearch` / `configure`）；`PageView` 为每个页面创建独立运行时，嵌套页面各自独立。
- React hooks：`usePageState(selector)`、`usePageActions()`、`usePageRuntime()`、`useOptionalPageRuntime()`、`useActionContext()`、`ActionScopeProvider`、`PageRuntimeProvider`。
- 统一请求合同 `executeRequest(request, ctx)`：描述对象与函数型请求共用同一个完整 `ActionRequestContext`，统一返回 `{ ok: true, data } | { ok: false, error, message }`；`setRequestTransport` / `getRequestTransport` 可替换传输层。
- 单一动作体系：`ActionRenderer` + `actionRegistry`；工具条（`RowComponents`）与表格行内操作列共用同一个渲染入口，行内只额外提供 `ActionScopeProvider(record, tableKey)`。
- 新动作组件：`EffectButton`、`ModalButton`、`ModalForm`、`DownloadExcel`、`DropdownButton`、`UploadButton`、`BatchHandling`；全部通过 `useActionContext` 取数，不再接收 `formData` / `dataSource` / `gridApi` / `polling` / `formRef` / `onFinish` 等搬运 props。
- 新数据组件：`SearchForm`、`AgTable`（ag-grid 37）、`GridLayout`、`NewCollapse`；`SearchForm` 注册表单实例，`AgTable` 从页面运行时读 `dataSource` / `loading` / `pagination` / `selectedRows` 并注册 `tableKey` 对应的 grid API。
- 新 `validatePageConfig` / `assertValidPageConfig` / `isSerializablePageConfig` 与 Draft 2020-12 JSON Schema（`schema/page-runtime.schema.json`）。
- 新配置式编辑器（结构树、节点 JSON、整页 JSON、实时预览、校验反馈、导入 / 导出 / 重置）。
- Vitest：统一请求、页面运行时、配置校验、动作合同测试；Playwright：Demo 与 Editor e2e。

### Fixed / Improved（发布前加固）

- `PageContent` 顶部展示页面请求错误条；`executeRequest` 支持 `AbortSignal`，页面请求在刷新 / 切页 / 搜索 / 卸载时 abort，列表/轮询增加序列与 abort 保护，旧结果不会覆盖新结果。
- 工具栏动作的 `gridApi` / `selectedRows` 解析到主表格（首个注册的表格）；`AgTable` 省略 `tableKey` 自动用唯一键；勾选状态改为 `selectedRowsByTable` 按表分桶，多张可选表格互不覆盖。
- `ModalButton` 带 `request` 时从嵌套 `PageView` 的运行时 ref 读取最新 `dataSource` 作为 `arg`，不再提交打开时的旧数据。
- 轮询结果 / 运行状态进入可订阅的 `PageState.pollingData` / `pollingRunning`；页面隐藏时暂停，恢复可见时补一次。
- 编辑器增加常见属性结构化表单、撤销/重做、上移/下移/删除节点、添加分隔线 / 列 / 动作、动作后插入；`ModalForm` 的 `options` 支持运行时动态解析；`DropdownButton` item 支持 `arg` 覆盖；新增 `defineAction` / `defineRequest` 类型辅助；新增 Ajv Draft 2020-12 Schema 验证测试。
- 修复 antd 6 `Alert` 的 `message` → `title` 弃用提示。
- 补充加固：`PageView.transport` 页面级传输层（嵌套继承，编辑器预览多实例隔离，不再改全局 transport）；`executeRequest` blob 响应附带 `Content-Disposition` 解析出的 `filename`，`DownloadExcel` / `DropdownButton` 作为文件名回退；`UploadButton` 增加 `maxSizeMB` 与 `templates` 模板下载；动作通知优先使用 antd `<App>` 的 `message` 实例（脱离 App 回退静态 API）。
- 新增配置式 Demo Gallery（`?demo=<key>`）：模块化演示综合台账、SearchForm、分页 AgTable、多表隔离、Descriptions / GridLayout / NewCollapse、Tabs、EffectButton、ModalButton、ModalForm、DownloadExcel / DropdownButton、UploadButton、BatchHandling、轮询与错误条；后续加入表单与表格复杂联动的演示页（双向字段填充、fieldProps(form) 条件联动、setInitialValues 行内编辑回填、下载前表单、ProForm 单元格）。配套 mock 接口和 `tests/gallery.e2e.mjs` 交互检查。
- 恢复 ProComponents：`SearchForm` / `ModalForm` 使用 `BetaSchemaForm`，支持 `FormColumnConfig = FormFieldConfig | ProFormColumnsType`、`onValuesChange` + `formRef.setFieldsValue` 联动、`valueEnum(datas)`、`fieldProps(form)` / `formItemProps(form)`、`setInitialValues`、`onFinish`、`modalProps` / `buttonProps` / `formProps`；`DownloadExcel` 恢复下载前表单 / `beforeDownload` / `getFilename` / `preview` / `disabled(ctx)`；`UploadButton` 恢复 schemaForm、templateList、mimeTypes / maxCount、confirmBeforeUpload、showInfoBox；AgTable 恢复 `cellRenderer: 'BetaSchemaForm'` + `cellRendererParams`；`EffectButton` 恢复 `confirm` / `danger` / `buttonProps` / `disabled(ctx)`。`ActionRequestContext` 补上 `listData`，动态 options 在 `formData` / `listData` 变化时重新解析（修复旧问题）。
- 重要旧功能补齐（保留 0.3 API）：`AgTable` 恢复 `valueEnum` 标签显示、`format`（日期/数值/百分比/货币等）、`request` / `optionRequest` 异步枚举、`editable` + `valueType` 行内编辑、`required`、`onCellChangeRequest` 提交后刷新；`BatchHandling` 恢复 `questionsTitle`、`validate` 警告确认、`polling` 进度轮询（发送/成功/失败/错误列表/完成态）、`onFinish`；`UploadButton` 恢复 `confirmRequest` 二次确认、`polling` 进度轮询；`ModalButton` 恢复 `beforeOpen`、`modalProps` / `buttonProps` / `modalTitle`、`dataSource`、`pageStyle` / `tabProps`、`onFinish`。仍在 0.3 下保留的少数非核心旧流程：上传多标签 `tabs`、`resFileRequest` 错误结果文件下载。
- 修复 Tabs / 页面切换 bug：旧 `PageContent` 的延迟清理会清空并 abort 新页面刚配置的 controller，导致切页签后显示就绪但 0 条数据；`PageRuntime` 新增 `releaseController(controller)` 按身份释放，旧清理不再影响新页面。
- 修复同一页面多个 `ModalForm` 使用重复表单字段 id 的问题：每个 `ModalForm` 用 `useId()` 生成唯一表单 `name`，避免 label / id 冲突（由 Gallery 失败弹窗测试暴露）。

### Changed / Removed

- 组件栈升级：React / React DOM 19.3.1、antd 6.7.4、ag-grid-community / ag-grid-react 37.0.0、Zustand 5.1.0、Vite 8.4.4、TypeScript 7.0.2、Vitest 5.1.2、jsdom 31.3.0、@ant-design/pro-components 3.0.0。ProComponents 不再被移除：`SearchForm` / `ModalForm` / `ProDescriptions` / `PageContainer` / `DownloadExcel` / `UploadButton` / `AgTable` 恢复 ProForm 能力；库构建内联 ProComponents 并修正 `antd/locale/zh_CN`、`dayjs/*` 扩展名，Node 原生 ESM/CJS 仍可加载。
- 命名合同：`dataSource` 只表示页面数据；查询条件统一 `formData`；行记录 `record`；勾选行 `selectedRows`；`requestList` 结果 `listData`；表格列字段 `dataIndex`；切片键 `dataKey`；表格运行时标识 `tableKey`；`type` 仅作判别器；按钮样式统一 `buttonType`，默认 `link`。
- `onFinish` 不再作为通用动作回调：成功副作用用 `onSuccess(result, ctx)`，页面刷新由 `refreshOnSuccess`（默认 `false`）控制并走 `ctx.refresh()`；请求失败不触发成功回调。
- 移除 0.2 的 `RowComponents` / `Operation` 双分发包装、`QuickRequest` / `quickRquest` 旧实现、旧 `parentProps` 传递链、旧 `StoreContext` 以及旧 demo / editor / 文档。
