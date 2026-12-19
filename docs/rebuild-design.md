# PageRuntime 0.3 架构设计说明（当前包版本以 package.json 为准）

0.3 是一次内核与公共 API 的重建，保留的是设计思想，不是 0.2 的组件签名。

## 设计不变量

1. 页面是递归的可序列化配置，运行时把配置渲染成 React 视图并执行交互。
2. 每个 `PageView` 拥有一个独立的页面级响应式运行时；嵌套页面拥有自己的运行时，只通过显式的 `dataSource` / props、各自请求与回调协作。
3. 请求、分页、查询状态、选择、弹窗、上传下载、刷新等生命周期由运行时负责，页面配置只描述业务。
4. 可序列化优先；`node`、函数式请求等运行时扩展点明确标注为代码内联扩展。
5. TypeScript 类型、运行时校验与 JSON Schema 共用同一套词汇表。

## 运行时边界

```
PageRuntime
├── store        PageState：activeTabKey / loading / dataSource / listData / totalCount /
│                pagination / formData / selectedRowsByTable / pollingData / pollingRunning / error
├── actions      纯状态写操作：setLoading / setDataSource / setListData / setTotalCount /
│                setPagination / setFormData / setSelectedRows / setActiveTabKey /
│                setError / resetPageData / setState
├── handles      表单实例、按 tableKey 注册的 grid API、轮询句柄
└── commands     refresh / search / changePage / resetSearch / configure(controller)
```

组件不接收 `formData`、`dataSource`、`gridApi`、`polling`、`formRef`、`onFinish` 这些搬运参数。

- `usePageState(selector)`：按 selector 订阅状态；
- `usePageActions()`：写状态；
- `usePageRuntime()` / `useOptionalPageRuntime()`：读取上下文中的运行时；
- `useActionContext()` / `ActionScopeProvider`：动作组件统一取数入口。

## 统一动作合同

```ts
type RequestResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: unknown; message?: string };

type ActionRequest<T> =
  | RequestDescriptor
  | ((ctx: ActionRequestContext) => Promise<RequestResult<T>>);

type ActionRequestContext = {
  arg?: unknown;                       // 动作自己的主参数：行记录 / 表单值 / 选中行
  formData: Record<string, unknown>;  // 仅页面查询条件
  dataSource: unknown;                 // 仅页面数据
  record?: unknown;                    // 仅行内动作有
  selectedRows: unknown[];
  tableKey?: string;
  gridApi?: GridApi;
  formRef?: FormInstance;
  polling?: PollingHandle;
  refresh: (options?: RefreshOptions) => Promise<void>;
  runtime: PageRuntime;
};
```

- 函数型与对象型请求都由 `executeRequest(request, ctx)` 执行，函数型请求永远收到同一个完整上下文。
- 动作成功后才允许调用 `onSuccess(result, ctx)`；失败不触发任何成功回调。
- 是否刷新由动作的 `refreshOnSuccess` 显式控制，默认 `false`，刷新统一走 `ctx.refresh()`；不再有语义混杂的 `onFinish`。
- 请求取消：`executeRequest(request, ctx, { signal })` 把 signal 透传给 transport 与 `ctx.signal`；页面请求在刷新 / 切页 / 搜索 / 卸载时 abort，列表与轮询有序列保护。页面请求失败显示在 `PageContent` 顶部错误条。
- 多表隔离：`selectedRowsByTable` 按 `tableKey` 分桶，`tableApis` 按 `tableKey` 注册；工具栏无 scope 时解析到主表格（首个注册的表格），行内动作用 `ActionScope` 的 `tableKey`。`AgTable` 省略 `tableKey` 时用 `useId()` 自动生成唯一键。
- 传输层隔离：`PageView.transport` 为当前页面运行时指定 transport，嵌套页面自动继承；编辑器预览不再替换模块级全局 transport。`DownloadExcel` / `DropdownButton` 在未显式给 `fileName` 时回退到 `Content-Disposition` 解析出的文件名。动作组件通知优先走 antd `<App>` 的 message 实例。
- Controller 生命周期：`PageContent` 卸载时调用 `runtime.releaseController(controller)`，只有仍是当前 controller 才清理 / abort；避免切换 Tabs 或替换页面时旧 `PageContent` 的延迟 passive cleanup 清掉新页面 controller（表现为新页签“就绪但 0 条数据”）。多个 `ModalForm` 用 `useId()` 生成唯一表单 `name`，避免重复字段 id。
- 演示工程：默认入口为配置式 Demo Gallery（`src/demo/demos/`，`?demo=<key>` 直达模块；`docs/demo.md` 列全模块；含旧 yhdr 项目移植的复杂联动页），编辑器入口为 `?mode=editor`；Gallery / 综合台账 / 编辑器各有独立 Playwright e2e。
- ProForm 恢复（2026-12-18）：`FormColumnConfig = FormFieldConfig | ProFormColumnsType`；`SearchForm` / `ModalForm` 使用 `BetaSchemaForm`；恢复 `onValuesChange` + `formRef.setFieldsValue` 字段联动、`valueEnum(datas)`、`fieldProps(form)`、`formItemProps(form)`、`setInitialValues`、`onFinish` 等；`PageContainer` / `ProDescriptions` 替换手写 antd 页面壳和描述列表。`ctx.listData` 也补进了 `ActionRequestContext`，动态 options 在 `ctx.formData` / `ctx.listData` 变化时重新解析。
- 跨层级共享 store（0.3.2）：新增 `src/runtime/shared.tsx` 的 `PageSharedStore`（独立 Zustand store + `get/set/update/patch/remove/reset/subscribe`）；根 PageView 创建，`GridLayout` / `NewCollapse` / `ModalButton` / 更深层 PageView 通过 `SharedStoreProvider` 自动继承；`useSharedState` / `useSharedActions` 供自定义节点订阅写入，`ctx.shared` 供动作读取/回写，`runtime.shared` 暴露同一实例，`PageView sharedStore` 可跨根页面共用。页面级 `dataSource / formData / selectedRows` 仍隔离不变。
- 层级数据池（0.3.3，取代 0.3.2 扁平共享 store）：新增 `src/runtime/dataPool.tsx` 的 `PageDataPool`，状态为 `{ rootPaths, nodes }`，每个 `PageView` 是 UI 树上的节点（`path / parentPath / children / kind / title / pageName / state: PageState / values`）；页面运行时 `runtime.store` 变为节点 state 的 StoreApi 适配器，不再有第二份页面状态；任意层级通过 `dataPool.actions` 按路径读写任意节点 state/values、`setNodeDataSource` 改别的页面数据源、`getRuntime/refreshNode` 调别的页面运行时；`ctx.dataPool / ctx.path`、`runtime.dataPool / runtime.path`；React hooks `useDataPoolState / useDataPoolActions / useDataNode / useDataNodeState / useDataNodeValue / usePageNodePath`；根 PageView 创建，GridLayout / NewCollapse / ModalButton / 更深层嵌套按 UI 路径自动注册（路径上下文 `DataPathProvider`），`dataPool + nodeKey` 支持多根共用。节点注册从 createPageRuntime 拆到 PageView layout effect，避免 render 阶段更新数据池触发 React 警告；子先于父注册时 registerNode 自动回挂 children。
- 数据池 API 精简 + Immer（0.3.4）：引入 `immer`；`PageDataPool` 公共只留 `getState / subscribe / update(draft => ...) / getRuntime`，`update` 用 `produce` 把直接修改草稿变为不可变快照（冻结状态，未改节点结构共享）；删除所有 `setNodeXxx / getNodeXxx / patchNodeXxx / refreshNode / updateNodeMeta` 包装与 actions 对象；注册/注销/运行时绑定改为模块内部函数；公共 hooks 只留 `usePageDataPool / useDataPoolState / usePageNodePath`；runtime.store 适配器内部通过 `pool.update(draft => ...)` 写节点 state；跨页运行时命令用 `pool.getRuntime(path)`。
- `loading` / `disabled` 只接受由运行时算好的布尔值（或统一接收 `ActionContext` 的谓词），不再出现不同组件收到不同参数的情况。

## 命名合同

| 概念 | 名称 |
|---|---|
| 页面数据 | `dataSource` |
| `requestList` 结果 | `listData` |
| 页面查询条件 | `formData` |
| 表格行 | `rows`（由 `AgTable` 从 `dataSource` 或 `dataKey` 派生） |
| 行内动作当前行 | `record` |
| 勾选行 | `selectedRows` |
| 表格列字段 | `dataIndex` |
| 从页面数据切片的键 | `dataKey` |
| 表格运行时标识 | `tableKey` |
| 协议判别器 | `type` |
| 按钮样式 | `buttonType`，所有动作组件默认 `link` |
| 弹窗 / 抽屉 | `shellType: 'modal' \| 'drawer'` |

`type` 只表示配置类型；`dataIndex` 只表示列字段；`onFinish`、`Operation` 的两套包装、`quickRquest` / `DowlondRequestType` 等旧名称不再出现在新公共 API 中。

## 单一动作体系

`ActionRenderer` 是唯一的动作渲染入口，注册表按 `type` 映射组件。工具栏（`RowComponents`）、表格行内（`AgTable` 的操作列）与 `ModalButton` 等容器都使用它；行内场景只额外包一层 `ActionScopeProvider(record, tableKey)`。

新增一个动作需要：

1. 在 `src/components/actions/types.ts` 的 `ActionConfig` 联合类型中登记；
2. 实现组件，从 `useActionContext()` 取数，用 `executeRequest` 执行请求；
3. 在 `src/components/actions/registry.ts` 注册一行。

不再修改 `PageContent`、`RowComponents` 或 `Operation` 的传参代码。

## 组件栈（Phase 0 实测后锁定）

- React / React DOM 19.3.1
- Ant Design 6.7.4
- ag-grid-community / ag-grid-react 37.0.0
- Zustand 5.1.0
- Vite 8.4.4 / TypeScript 7.0.2 / Vitest 5.1.2 / jsdom 31.3.0

### Phase 0 实测结论

- 全部包可安装，React 19.3.1 / antd 6.7.4 / ag-grid 37.0.0 / Zustand 5.1.0 组合通过 typecheck、单测、e2e 与 Demo 构建。
- @ant-design/pro-components 3.0.0 的 ESM 入口直接 `import 'antd/locale/zh_CN'`（缺少 `.js` 扩展名），在 Node 原生 ESM 下解析失败。**最终处理**：保留并恢复 ProComponents 3.0（SearchForm / ModalForm / ProDescriptions / PageContainer / DownloadExcel 下载前表单 / UploadButton schemaForm / AgTable BetaSchemaForm 单元格），库构建时只内联 ProComponents 的 ESM 文件，第三方依赖保持外部化；并把 `antd/locale/zh_CN`、`dayjs/locale/zh-cn`、`dayjs/plugin/*` 规范为带 `.js` 的导入，库的 ESM / CJS 仍可直接在 Node 中加载。

## 测试与验收

- `tsc --noEmit --noUnusedLocals --noUnusedParameters` 0 诊断；
- 运行时单测：store 状态转换、嵌套页面隔离、函数 / 对象请求合同一致、失败不触发成功回调、`refreshOnSuccess` 开关；
- 组件契约测试：同一份动作配置放在工具栏、表格行内、独立 `PageRuntimeProvider` 下，`formData` / `record` / `selectedRows` / `gridApi` / `arg` 语义一致；
- Demo + Editor 端到端；
- 库构建（ESM / CJS / 类型 / 样式）与 Demo 构建；
- 发布准备完成后才动 npm；旧 main / v0.2.0 / npm 0.2.0 保持不动。
