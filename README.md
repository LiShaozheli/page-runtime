# PageRuntime

把页面写成一份数据：查询表单、表格、操作和弹窗由同一个运行时渲染；页面状态放进**页面级**响应式 store，动作组件通过统一上下文取数，不再层层传 `formData` / `dataSource` / `gridApi` / `polling` / `formRef` / `onFinish`。

当前版本以 `package.json` 的 `version` 为唯一来源；Demo 顶栏、编辑器副标题、库导出的 `APP_VERSION` 都通过构建占位符 `__APP_VERSION__` 自动读取，源码里不再手写具体版本号。

## 设计思想

1. **页面是递归的可序列化配置**，运行时负责把配置渲染成 React 视图并执行交互。
2. **每个 `PageView` 拥有独立运行时**：`PageState`（数据）+ `PageActions`（写状态）+ `PageHandles`（表单 / 表格 / 轮询句柄）。嵌套页面各自持有 store，只通过显式 `dataSource` / `dataKey` 和回调协作。
3. **请求、分页、查询状态、选择、弹窗、上传下载、刷新由运行时负责**，配置只描述业务。
4. **可序列化优先**，函数式请求 / `render` / `descriptions.value` 等作为明确的运行时逃生口。
5. **TypeScript 类型、运行时校验、JSON Schema 使用同一套词汇表**。

更完整的设计说明见 [docs/rebuild-design.md](docs/rebuild-design.md)，配置参考见 [docs/config.md](docs/config.md)，编辑器见 [docs/editor.md](docs/editor.md)。

## 安装

```bash
npm install page-runtime react react-dom
```

```tsx
import 'page-runtime/style.css';
import { PageView } from 'page-runtime';
import type { PageConfig } from 'page-runtime';
```

`react` / `react-dom` 是 peerDependencies（`^19`）。发布包提供 ESM（`lib/index.js`）、CJS（`lib/index.cjs`）、类型声明（`lib/index.d.ts`）与样式（`lib/style.css`）；JSON Schema 通过 `page-runtime/schema/page-runtime.schema.json` 读取。

## 快速开始

```tsx
import { PageView, setRequestTransport } from 'page-runtime';
import type { PageConfig } from 'page-runtime';

setRequestTransport(async (url, options) => {
  // 这里接自己的 fetch / axios / tRPC；默认实现直接调用 fetch。
  const response = await fetch(url, { ...options, body: options.body as BodyInit });
  return response;
});

const config: PageConfig = {
  name: 'ledger',
  title: '台账列表',
  request: {
    url: '/api/ledger',
    method: 'GET',
    query: (ctx) => ctx.arg as Record<string, unknown>,
  },
  content: [
    {
      type: 'form',
      columns: [
        { name: 'keyword', label: '关键字', placeholder: '名称或编码' },
        { name: 'status', label: '状态', valueType: 'select', options: [
          { label: '存续', value: 'active' },
          { label: '已了结', value: 'closed' },
        ] },
      ],
    },
    {
      type: 'rowComponents',
      left: [
        {
          type: 'EffectButton',
          text: '核对选中行',
          request: async (ctx) => {
            const rows = ctx.selectedRows as unknown[];
            if (!rows.length) return { ok: false, error: null, message: '请先勾选数据' };
            return { ok: true, data: { checked: rows.length } };
          },
        },
      ],
      right: [
        {
          type: 'ModalForm',
          text: '新建台账',
          columns: [{ name: 'name', label: '台账名称', required: true }],
          request: {
            url: '/api/ledger',
            method: 'POST',
            body: (ctx) => ctx.arg,
          },
          refreshOnSuccess: true,
        },
      ],
    },
    {
      type: 'table',
      tableKey: 'ledger',
      dataKey: 'rows',
      selectable: true,
      columns: [
        { dataIndex: 'code', title: '编码', width: 90 },
        { dataIndex: 'name', title: '台账名称' },
        { dataIndex: 'amount', title: '金额' },
        {
          dataIndex: '__actions',
          title: '操作',
          actions: [
            { type: 'EffectButton', text: '核对', request: async (ctx) => ({ ok: true, data: ctx.record }) },
          ],
        },
      ],
    },
  ],
};

export function LedgerPage() {
  return <PageView title={['PageRuntime', '台账列表']} page={config} />;
}
```

页面请求的返回值可以是数组，或 `{ rows, totalCount }`；`totalCount` 也可用 `total` / `totalElements`。`AgTable` 从页面 `dataSource` 取数据，配置 `dataKey` 时取 `dataSource[dataKey]`。

## 状态、动作与数据合同

### Hooks

- `usePageState(selector)`：按 selector 订阅 `PageState`；
- `usePageActions()`：写状态，如 `setPagination`、`setSelectedRows(tableKey, rows)`、`resetPageData`；
- `usePageRuntime()` / `useOptionalPageRuntime()`：拿到当前页面运行时（`refresh`、`search`、`changePage`、`resetSearch`、`handles`）；
- `useActionContext()`：动作组件统一上下文；行内动作外层由 `ActionScopeProvider` 提供 `record` / `tableKey`。

`PageState` 字段：

| 字段 | 含义 |
|---|---|
| `activeTabKey` | 当前 Tabs 页签 |
| `loading` / `error` | 请求状态 |
| `dataSource` | 页面数据（通常是表格行数据，或 `{ rows, totalCount, ... }`） |
| `listData` | `requestList` 的结果数组 |
| `totalCount` | 分页总数 |
| `pagination` | `{ page, pageSize }`（`page` 从 0 开始） |
| `formData` | 仅页面查询条件 |
| `selectedRowsByTable` | 按 `tableKey` 分桶的勾选行；`ActionContext.selectedRows` 按当前 `ActionScope` / 主表格解析 |
| `pollingData` / `pollingRunning` | 轮询最新结果与运行状态（可订阅的 state，页面隐藏时暂停） |

### ActionRequestContext

函数型请求 `request(ctx)`、描述对象的 `url / headers / query / body / transform` 回调和动作的 `onSuccess` 都收到同一个完整上下文：

| 字段 | 含义 |
|---|---|
| `arg` | 动作自己的主参数：行内动作是 `record`，`ModalForm` 是提交值，`BatchHandling` 是 `selectedRows` |
| `formData` | 仅页面查询条件 |
| `dataSource` | 仅页面数据 |
| `record` | 仅行内动作有，当前行记录 |
| `selectedRows` | 当前 `ActionScope` 对应表格的勾选行；工具栏动作取主表格 |
| `tableKey` | 行内动作所在表格的运行时键 |
| `gridApi` / `formRef` / `polling` | 按需惰性读取的运行时句柄 |
| `signal` | 页面 / 列表 / 轮询请求的取消信号；可传给 fetch 或第三方客户端 |
| `refresh(options?)` | 刷新页面数据；`refreshOnSuccess` 为 true 时由动作自动调用 |
| `runtime` | 当前 `PageRuntime` |

请求结果统一为 `{ ok: true, data } | { ok: false, error, message? }`；函数可以返回原始值，运行时包装为 `{ ok: true, data }`。异常与 HTTP 失败都会被归一化，不向外抛出。

动作的 `onSuccess(result, ctx)` **只在成功后调用**；`refreshOnSuccess` 默认 `false`，需要刷新的动作显式设为 `true`。

页面请求失败会显示在 `PageContent` 顶部的错误条（可关闭）；连续刷新 / 切页 / 搜索会 abort 上一个页面请求，列表与轮询也有序列保护，旧结果不会覆盖新结果。`PageView` 支持 `transport` prop：为当前页面指定独立传输层，嵌套页面自动继承，不修改全局 transport（编辑器预览即用此方式隔离）。

### 命名约定

- `dataSource`：页面数据；`rows`：表格行；`record`：当前行；`selectedRows`：勾选行；`formData`：页面查询条件；`listData`：`requestList` 结果；
- `dataIndex`：只用于表格列字段；`dataKey`：从页面数据切片的键；`tableKey`：表格运行时标识；
- `type`：只作配置判别器；按钮样式统一叫 `buttonType`，默认 `link`；
- 0.3 不再通过 props 搬运 `formData` / `dataSource` / `gridApi` / `polling` / `formRef` / `onFinish`，统一从 `ActionRequestContext` 读取；但 ProForm 的 schema 回调（`fieldProps(form)`、`formItemProps(form)`、`valueEnum(datas)`、`onValuesChange`、`setInitialValues`）和旧 `onFinish` 曾提供的表单能力已通过 ProComponents 恢复为表单/动作配置能力（见组件章节）。

## 组件

| 组件 | 作用 |
|---|---|
| `PageView` | 创建页面级运行时，使用 ProComponents `PageContainer` 渲染面包屑 / 标题、Tabs / 当前页面；`ref` 可获得 `PageRuntime` |
| `SearchForm` | ProComponents `BetaSchemaForm` 查询表单，支持完整 `ProFormColumnsType`（`fieldProps(form)`、`formItemProps(form)`、`valueEnum(datas)`、字段 `request`、`onValuesChange`、`formRef`）以及 0.3 简写字段；提交 / 重置走 `runtime.search` / `resetSearch` |
| `AgTable` | ag-grid 37 表格，读取 `dataSource` / `loading` / `pagination` / `selectedRows`，注册 `tableKey` 对应 grid API；支持 `actions`、`cellRenderer: 'BetaSchemaForm'` 单元格，以及旧版表格的 `valueEnum`、`format`（date/time/dateTime/N2/N2%100/NK2CNY 等）、`request` / `optionRequest` 异步枚举、`editable` + `valueType`（text/select/number/date）行内编辑和 `onCellChangeRequest` 更新请求 |
| `RowComponents` | 工具条动作布局，只渲染 `ActionRenderer` |
| `GridLayout` / `NewCollapse` | 嵌套页面布局，给子页面显式传 `dataSource` / `dataKey` |
| `EffectButton` / `ModalButton` / `ModalForm` / `DownloadExcel` / `DropdownButton` / `UploadButton` / `BatchHandling` | 动作组件，全部通过 `useActionContext` + `executeRequest` 工作 |

新增一个动作只需要：在 `src/components/actions/types.ts` 的 `ActionConfig` 注册类型、实现组件、在 `src/components/actions/ActionRenderer.tsx` 的 `actionRegistry` 加一行。工具条和表格行内共用同一个 `ActionRenderer`。

ProComponents 能力（3.0.0）已恢复并保持 0.3 运行时为新架构：

- `SearchForm` / `ModalForm` / `DownloadExcel` 下载前表单 / `UploadButton` 的 `schemaForm` / `AgTable` 的 ProForm 单元格都跑在 `BetaSchemaForm` 上，支持完整 `ProFormColumnsType`（`date` / `dateRange` / `digit` / `textarea` / `select` / 自定义字段 `request` 等）。
- `ModalForm` 恢复 `onValuesChange(changed, values, formRef, datas, ctx)`、`setFieldsValue` 联动、`valueEnum(datas)`（`datas` 默认取 `ctx.listData`）、`setInitialValues` 异步回填、`fieldProps(form)` / `formItemProps(form)`、`disabled(ctx)`、`modalProps` / `buttonProps`、`onFinish`；`onFinish` 与 0.3 的 `onSuccess` / `refreshOnSuccess` 可同时使用。
- `Descriptions` 使用 `ProDescriptions`（可传 `columns` 或简写 `fields`）；`SearchForm` 恢复折叠 4 个字段后隐藏、图标与 `Space.Compact` 按钮组，并修复动态 options 不随 `ctx.formData` / `ctx.listData` 刷新以及标题+输入框被换行的问题。
- `DownloadExcel`：支持 `columns` / `formProps` / `mode: 'ModalForm'` 下载前 ProForm 表单、`beforeDownload`、`getFilename`、`preview`、`disabled(ctx)`；`fileName` 函数收到 `ctx`（`ctx.arg` 是本次提交的表单值或传入 arg）。
- `UploadButton`：在 0.3 的上传流程上恢复 `schemaForm`（ProForm 附加表单，提交时 `ctx.arg` 为 `{ file, files, fieldsValue, ...fieldsValue }`）、`templateList`、`mimeTypes`、`maxCount`、`confirmBeforeUpload`、`showInfoBox`、`uploadTitle` / `modalTitle` / `trigger` / `buttonProps` / `modalProps`。
- `EffectButton` 恢复 `confirm` 布尔开关、`danger`、`buttonProps`、`disabled(ctx)`。动作通知优先使用 antd `<App>` 的 `message` 实例，脱离 App 时回退静态 API。
- `BatchHandling`：恢复 `questionsTitle`、`validate` 前置校验/警告确认、`polling` 轮询进度（发送/成功/失败条数、错误列表、完成态）及 `onFinish`；未配置轮询时保持“一次请求 + onSuccess/refreshOnSuccess”的原行为。
- `UploadButton` 进一步恢复 `confirmRequest` 异步二次确认（可展示服务端返回的 ReactNode 内容并禁用确认按钮）、`polling` 上传任务进度轮询（成功/失败/总条数、错误列表）；`ModalButton` 恢复 `beforeOpen(ctx)`、`modalProps`、`buttonProps`、`modalTitle`、`pageStyle`、`tabProps`、`dataSource`、`onFinish`。
- 仍按 0.3 架构保留的简化：旧 0.2 `pageModel` / `quickRquest` 配置格式不复活；旧 `UploadButton` 的多标签 `tabs` 上传与 `resFileRequest` 错误结果文件下载尚未移植（单标签上传已覆盖 schemaForm、模板、二次确认、进度轮询、失败信息框）。
- 依赖处理：`@ant-design/pro-components@^3.0.0` 是正式依赖；库构建时把 ProComponents 的 ESM 代码内联进 `lib`（只内联它，不重复打包 antd / React），避免其 `antd/locale/zh_CN` 与 `dayjs/*` 无扩展名导入在 Node 原生 ESM 下解析失败。

需要强类型 `arg` / 结果时可以用 `defineAction<EffectButtonConfig<Result>>({...})` 与 `defineRequest<Arg, Result>((ctx) => ...)`，减少业务侧 `as`（示例见 `tests/consumer-types.tsx`）。

## 层级数据池 PageDataPool

整棵页面 UI 树只有一份 `PageDataPool`，不是挂在页面旁边的公共便签：

- **树节点**：每个 `PageView` 对应树上一个节点，节点 `state` 就是该页面的完整 `PageState`（`dataSource / formData / listData / pagination / selectedRowsByTable / pollingData / error / loading ...`），不再另存一份页面 store；节点 `values` 是该层可放任意业务数据的扩展区。
- **路径即 UI 树路径**：`root`、`root/content[3]/columns[0]`、`root/content[3]/columns[0]/content[1]/panels[0]`、`root/content[2]/left[1]/page`。节点带 `parentPath / children / kind / title / pageName`，可遍历、可订阅。
- **任意层读写任意节点**：只有读和写两件事——读用 `useDataPoolState(selector)` / `pool.getState()`；写用 `pool.update((draft) => { ... })`，里面像改普通对象一样直接改任意节点的 `state / values`（Immer 负责输出不可变新树 + 结构共享）。例如 `draft.nodes[childBPath].state.dataSource = { rows: [] }` 直接替换别的页面的数据源并立即重渲染。
- **根与嵌套**：根 `PageView` 自动创建数据池（`initialValues` 写入 root 节点 `values`）；`GridLayout / NewCollapse / ModalButton / 更深层 PageView` 自动继承同一数据池并按父级 UI 路径注册成子节点。多个根页面要共用一个池时显式传 `dataPool={createPageDataPool()}` 并为每个根传唯一 `nodeKey`。
- **公共 API 只有 4 个**：`pool.getState()`、`pool.subscribe(listener)`、`pool.update(recipe)`、`pool.getRuntime(path)`；组件里用 `useDataPoolState((state) => ...)` 订阅整棵树任意切片、`usePageDataPool()` 拿 pool、`usePageNodePath()` 拿当前页面节点路径。`getRuntime(path)` 可调任意页面的 `refresh / search / changePage / handles` 等完整运行时。注册/注销/运行时绑定是内部实现，不在公共 API 里。
- **为什么用 Immer**：Zustand 订阅仍是通知层，Immer 只负责把“直接改 draft”变成不可变快照；不需要 `setNodeValue / patchNodeState / setNodeDataSource` 等包装方法。旧快照不会被修改；未改动的节点保持原引用。注意 Immer 会冻结状态（不能直接改 `pool.getState()` 返回值，所有修改都必须放进 `pool.update` 的回调里）；异步逻辑先 `await`，再调用 `update`。
- **数据链**：长链读写在业务函数里按路径组合即可，池不限制层级数、方向、键名或值类型；`values` 属于运行时数据，不参与可序列化 PageConfig 校验，持久化由业务层负责。

完整设计、适用前提（依赖 UI 按树形页面节点组合）、生命周期、Immer 约束与边界见 **[docs/data-pool.md](docs/data-pool.md)**。

```tsx
<PageView initialValues={{ customer: '示例一号', status: '草稿' }} page={page} />

function Summary() {
  const customer = useDataPoolState((s) => String(s.nodes.root?.values.customer ?? ''));
  const pool = usePageDataPool();
  return (
    <button
      onClick={() => {
        pool.update((draft) => {
          draft.nodes.root.values.customer = '客户乙';
          draft.nodes['root/content[3]/columns[1]'].state.dataSource = { rows: [] };
        });
      }}
    >
      {customer}
    </button>
  );
}
```

## 运行时、编辑器与构建

```bash
npm run dev            # Demo + Editor（?mode=editor[&demo=<key>] 或 #editor）
npm run typecheck      # tsc --noEmit（strict + noUnused*）
npm test               # Vitest：runtime / request / validation / action 合同
npm run test:e2e       # Playwright：Demo + Editor + Gallery + 全功能总览 / 当前 Demo 编辑器
npm run build          # Demo 构建到 dist/
npm run build:lib      # npm 库构建到 lib/（ESM / CJS / .d.ts / style.css）
npm run perf           # 性能基准：数据层 bench + 浏览器端 1000/5000 行联动（见 docs/performance.md）
```

### 版本与提交约定

- **每次提交都必须提升版本号**，至少升一个 patch；不要提交“只改代码不改版本”的 commit。
- 唯一版本源是 `package.json` 的 `version`；`scripts/version.mjs` 会同步更新 `package-lock.json` 的根版本。
- 升级命令：`npm run version:patch` / `npm run version:minor` / `npm run version:major`，或指定版本 `node scripts/version.mjs 1.2.3`。
- 源码显示版本用 `APP_VERSION`（`src/version.ts`）或构建占位符 `__APP_VERSION__`；Vite dev / build / lib / vitest 配置都从 `package.json` 注入，禁止在页面上写死版本号。
- 钩子：`.githooks/pre-commit` 调用 `scripts/check-version-bump.mjs`，版本未变化会拦截提交；新环境执行一次 `npm run hooks:install` 启用。
- 每次升版本时在 `CHANGELOG.md` 顶部补一条对应版本记录。

Demo 使用本地 mock transport（`src/demo/mock.ts`）。默认入口是配置式 Demo Gallery（左侧导航切换各模块，`?demo=<key>` 可直达）：全功能总览（默认首项，串联表单联动 / 动态 options、分页表格与行内编辑 / ProForm 单元格、七类动作、轮询与错误条；点击“多层数据联动（弹窗）”打开 Tabs 工作台，在父子孙与兄弟页之间体验层级数据池联动）、综合台账、复杂联动、层级数据池联动、查询表单、分页表格、多表隔离、布局与嵌套、Tabs 页签、EffectButton、ModalButton、ModalForm、导出与下拉菜单、UploadButton、BatchHandling、轮询与错误态；每个模块是独立的 `PageConfig` 演示页，详见 `docs/demo.md`。编辑器入口为 `?mode=editor`，是配置式 MVP：递归结构树、常见属性结构化表单（页面 / 表单 / 表格 / 列 / 动作）、节点 JSON、整页 JSON、基于真实 `PageView` 的实时预览（通过 `PageView.transport` 注入 preview transport，不改全局）、可序列化校验、撤销 / 重做、添加 / 删除 / 上下移动节点、导入 / 导出 / 重置；从 Demo Gallery 进入时自动带上 `&demo=<key>`，编辑器加载当前 Demo 的完整配置并保留函数、JSX、数据池节点等代码扩展（该模式隐藏 JSON / 导入导出，仅做保真结构化编辑与预览）；仍不包含画布拖拽、后端保存 / 版本管理。多实例 / 多标签页预览互不干扰。

## 目录

```
src/
  runtime/        类型、统一请求、页面级 store / context / hooks、校验
  components/     PageView、PageContent、SearchForm、AgTable、布局、actions
  editor/         配置式编辑器
  demo/           离线 Demo 与 mock transport
schema/           Draft 2020-12 JSON Schema（可序列化子集）
docs/             rebuild-design.md / config.md / data-pool.md / editor.md / demo.md
tests/            单元测试、动作合同测试、Playwright e2e
```

## License

MIT
