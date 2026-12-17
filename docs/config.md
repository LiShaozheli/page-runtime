# 页面配置协议（PageModel）

PageRuntime 的页面是一份普通 JS/JSON 对象：`PageModelType` → `PageType` → `content` 数组。运行时根据 `type` 把配置映射为表单、表格、操作按钮、嵌套页面等组件，业务代码不直接操作 UI。

本文档描述当前 0.2.0 已实现的协议，以及面向“后端存储 / AI 生成配置”的**可序列化子集**。当前的配置式编辑器 MVP（`?mode=editor`，见 [`editor.md`](editor.md)）只编辑这一可序列化子集；完整画布拖拽、撤销重做、后端保存/版本管理尚未实现。

## 1. 根配置：PageModelType

```ts
const pageModel = {
  title: ['PageRuntime', '交易台账示例'],
  page: listPage, // PageType 或 PageType[]（数组时渲染成 Tabs）
  // 可选：tabProps、pageStyle、dataSource、dataIndex、key
};
```

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `page` | `PageType \| PageType[]` | 必填。单个页面或 Tabs 页面数组（不能为空数组） |
| `title` | `string[]` | 面包屑标题 |
| `tabProps` | `TabsProps` | `page` 为数组时传给 Tabs |
| `pageStyle` | `CSSProperties` | 页面容器样式 |
| `dataSource` | `object \| any[]` | 初始外部数据 |
| `dataIndex` / `key` | `string \| number` | 外部数据切片键 / 容器 key |

## 2. 页面：PageType

| 字段 | 说明 |
| --- | --- |
| `name` | 页面名称（列配置等按它重置） |
| `title` | Tab 标题，字符串或函数（函数仅限代码内联配置） |
| `content` | 必填的内容项数组 |
| `request` | 页面加载/查询请求：函数或请求描述对象 |
| `requestList` | 并行请求数组，结果放进页面 store 的 `datas` |
| `pollingrequest` | 轮询请求：`{ request, pollingInterval, pollingWhenHidden, pollingErrorRetryCount, manual, onChange }` |
| `dataIndex` | 主表格数据从响应对象中取哪个字段 |
| `dataSource` | 页面级外部数据 |

### 请求描述对象

```ts
{ url: '/api/ledger', method: 'GET', headers: { 'x-source': 'ai' } }
```

- 函数形式：`(params, options?) => Promise<{ error: boolean; data?: any }>`，用于代码内联页面；
- 对象形式：至少包含非空 `url`；默认 `POST`，`POST` 发 `data`，其它方法走 `params` 查询串；
- 支持 `pathParams`、`requestPreProcess`、`requestPostProcess` 钩子；这些钩子是函数，**只允许出现在代码内联配置中**，可序列化配置不能包含；
- `setRequestTransport()` 可替换默认 fetch 传输层；`quickRquest` 保留原拼写，`quickRequest` 为正确拼写别名；
- 请求头会合并：默认 `Content-Type: application/json`，随后是调用选项 `options.headers`，最后是请求描述里的 `headers`。

## 3. content 内容项

| `type` | 关键字段 | 说明 |
| --- | --- | --- |
| `form` | `columns[]`、`defaultExtend?` | 查询表单（ProForm）；查询时自动携带分页并回到第一页 |
| `table` | `columns[]`、`defaultPageSize?`、`tableHeight?`、`selectTable?`、`dataIndex?` | ag-Grid 表格；响应 `data.page` / `data.content` / 数组均可 |
| `descriptions` | `column?`、`dataIndex?` 等 ProDescriptions 属性 | 描述列表 |
| `rowComponents` | `left[]`、`right[]` | 操作按钮/动作行，见下节 |
| `gridLayout` | `colGroup[{ col?, page }]`、`columnCount?`、`gutter?` | 栅格；每个 `page` 可以是 `PageType` 或 `PageType[]`，内部可继续嵌套页面 |
| `newCollapse` | `data[{ title, page, defaultActive? }]`、`dataIndex?` | 折叠面板；每个面板的 `page` 递归支持 `PageType \| PageType[]` |
| `UploadButton` | 上传组件属性 | 上传按钮 |
| `divider` | - | 分割线 |
| `node` | `node: ReactNode \| ((dataSource) => ReactNode)` | 代码内联扩展点；函数/ReactNode **不可序列化**，AI/JSON 配置中应使用上述结构化内容替代 |

## 4. 动作：rowComponents 项

`left` / `right` 的每一项必须有 `type`：

| `type` | 关键字段 | 说明 |
| --- | --- | --- |
| `EffectButton` | `text`、`request`、`confirm?`、`disabled?`、`loading?` | 异步按钮；`request` 成功后调用页面刷新（`onFinish`） |
| `ModalButton` | `text`、`shellType:'modal'\|'drawer'`、`page`、`request?`、`beforeOpen?` | 打开弹窗/抽屉；`page` 继续渲染嵌套 `PageModel`，`request` 成功后可刷新父页面 |
| `ModalForm` | `text`、`columns[]`、`request?` | Schema 表单；提交成功刷新页面 |
| `UploadButton` | 上传属性 | 上传 |
| `ModalForm` / `ModalButton` / `EffectButton` / `Switch` 的 `request` | 函数或请求描述对象 | 可序列化动作请使用 `{ url, method }` 描述对象 |
| `dropdownButton` | 菜单项等 | 下拉按钮 |
| `BatchHandling` | `gridApi` 等运行时上下文 | 批量处理按钮 |
| `downloadExcel` | 下载属性 | 导出 Excel |
| `Checkbox` / `Switch` | 展示项；`Switch` 可带 `request`、`dataIndex` | 行内选择控件；`Switch` 变更后触发请求并刷新 |
| `alert` | `alertType`、`message` 等 | 提示条 |
| `ReactNode` | `node` | 代码内联节点/函数，**不可序列化** |

> 可序列化配置不能出现 `ReactNode` 动作、函数请求、`ModalButton.beforeOpen` 等运行时函数；请在宿主层封装或改为受控组件。

## 5. 页面级共享 Store

Store 内部基于 Zustand 5 的 vanilla `createStore`，React 侧通过 Zustand 的 `useStore` 与 `useShallow` 订阅；`PageStoreProvider` 只负责把当前页面的 store 实例放进 Context。每个 `ReportPage` 创建自己的页面级 store，并通过 `PageStoreProvider` 提供给该页面的整棵内容树；`ModalButton` / `GridLayout` 里嵌套的 `ReportPage` 也会各自创建独立 store，内层 `usePageStore` 读取的是内层 store，不会隐式读写外层。跨页面数据通过显式 props / `dataSource`、各自请求和 `onFinish` 等回调协作；旧的 `parentProps` 透传以及 `StoreProvider` / `useStore` / `useStoreDispatch` 导出已移除。页面内节点可以用 selector 订阅共享状态、用 actions 修改状态，不需要层层传 props：

```tsx
import { usePageStore, usePageStoreActions } from 'page-runtime';

function StoreStatus() {
  const loading = usePageStore((s) => s.loading);
  const total = usePageStore((s) => s.totalCount);
  const keyword = usePageStore((s) => s.searchFormData.keyword);
  const page = usePageStore((s) => s.paginationParams);
  return <span>{loading ? '加载中' : '已就绪'} · {total} 条 · 第 {(page?.page ?? 0) + 1} 页 · {keyword || '全部'}</span>;
}

function RefreshButton() {
  const actions = usePageStoreActions();
  return <button onClick={() => actions.setState({ loading: false })}>标记完成</button>;
}
```

`PageStoreState` 常用字段：

| 字段 | 说明 |
| --- | --- |
| `loading` | 当前页面请求/刷新状态 |
| `dataSource` | 页面响应数据（对象或数组） |
| `datas` | `requestList` 并行请求结果 |
| `totalCount` | 当前列表总数（兼容 `totalCount` / `totalElements`） |
| `paginationParams` | `{ page, pageSize }`，`page` 从 0 开始 |
| `searchFormData` | 当前查询表单值 |
| `gridApi` / `polling` | 当前页面运行时句柄；纯展示组件通常不需要订阅 |
| `activeTabKey` | 当前 Tabs 激活键 |

API：

- `createPageStore(initial?)`：基于 Zustand vanilla store 创建页面级 store（对外为 `getState()` / `getInitialState()` / `subscribe(listener)` / `actions`），不依赖 React，可直接单测或在宿主中使用；
- `PageStoreProvider({ store?, initialState?, children })`：向组件树注入 store；不传 `store` 时内部创建；
- `usePageStore(selector)`：按 selector 订阅（无 Provider 时抛错）；`useOptionalPageStoreSelector(selector)` 在 Provider 外返回 `undefined`；
- `usePageStoreActions()`：`setState` / `resetPageData` / `setLoading` / `setDataSource` / `setDatas` / `setTotalCount` / `setPagination` / `setSearchFormData` / `setGridApi` / `setPolling` / `setActiveTabKey`；
- `usePageStoreApi()`：拿到底层 store 实例。

`RowComponents` 会优先使用外部传入的 props，否则从最近的 page store 读取 `dataSource`、`formData`（分页 + 查询条件）、`gridApi`、`polling`、`datas`。切换 Tab 时 `ReportPage` 会保留当前 `activeTabKey` 并清理上一页的请求数据。

## 6. 可序列化配置与校验

面向后端存储、AI 生成或编辑器，请只使用上面的 JSON 子集（不允许函数、React 元素、`pageRef`、`node`、运行时 request 钩子）。

### 运行时校验

```ts
import { validatePageConfig, assertValidPageConfig, isSerializablePageConfig } from 'page-runtime';

const result = validatePageConfig(config, { serializableOnly: true });
if (!result.valid) {
  console.error(result.errors); // [{ path, code, message, severity }]
}

assertValidPageConfig(config, { serializableOnly: true }); // 不合法时抛出 PageConfigValidationError
isSerializablePageConfig(config); // boolean
```

校验覆盖：根结构、`page` 必填/非空、未知 `content` 类型、`form` / `table` 的 `columns`、`gridLayout.colGroup[].page`、`newCollapse.data[].page`、`ModalButton.page` / `ModalForm.columns`、请求描述对象与 URL、运行时函数/ReactNode/循环引用/`pageRef` 等不可序列化内容。返回结果同时包含 `warnings`（例如空内容、缺少 `node` 的运行时警告）。

### JSON Schema

[`schema/page-runtime.schema.json`](../schema/page-runtime.schema.json) 是 Draft 2020-12 JSON Schema，描述可序列化子集，可直接交给支持 JSON Schema 的编辑器、网关或 AI 工具做前置校验；运行时校验器与它保持同一套类型约定，并对 AI 拼错字段/使用函数的情况给出具体路径。

### 最小可序列化示例

```json
{
  "title": ["示例", "台账"],
  "page": {
    "name": "ledger",
    "request": { "url": "/api/ledger", "method": "GET" },
    "content": [
      {
        "type": "form",
        "columns": [{ "title": "关键字", "dataIndex": "keyword", "valueType": "text" }]
      },
      {
        "type": "rowComponents",
        "left": [
          {
            "type": "EffectButton",
            "text": "核对",
            "request": { "url": "/api/ledger/check", "method": "POST" }
          }
        ]
      },
      {
        "type": "table",
        "columns": [{ "title": "编号", "dataIndex": "id" }]
      }
    ]
  }
}
```

## 7. 当前边界

- 已提供配置式编辑器 MVP（入口 `?mode=editor`，说明见 [`editor.md`](editor.md)），只编辑可序列化子集；完整画布拖拽、撤销重做、后端保存/版本管理尚未实现；页面配置目前也可由 TS/JS 或 JSON 手写、由宿主/AI 生成后交给运行时；
- `node` / 函数请求 / `requestPreProcess` 等扩展点适合代码内联页面，不进入可序列化 JSON Schema；
- 页面 store 的 `gridApi` / `polling` 是运行时句柄，不属于业务数据导出内容；搜索表单实例仍可通过 `ReportPage` 的 ref（`formRef`）访问；
- 嵌套页面各自持有独立 store；跨页面共享数据请显式传 `dataSource` / props、由子页面自行请求，或通过 `onFinish` 等回调通知父页面刷新。
